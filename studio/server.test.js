import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import {
  createStudioServer,
  parseAdbDevices,
  parseDisplaySize,
  validateInputCommand,
} from "./server.js";

test("parseAdbDevices erkennt verbundene, offline und nicht autorisierte Geräte", () => {
  const devices = parseAdbDevices(
    "List of devices attached\n" +
    "emulator-5554 device product:sdk_gphone64_x86_64 model:Pixel_8_API_35 device:emu64x64 transport_id:1\n" +
    "R58M123 unauthorized usb:1-1\n" +
    "192.0.2.10:5555 offline product:phone model:Test_Phone\n"
  );

  assert.equal(devices.length, 3);
  assert.equal(devices[0].serial, "emulator-5554");
  assert.equal(devices[0].model, "Pixel 8 API 35");
  assert.equal(devices[0].status, "device");
  assert.equal(devices[1].status, "unauthorized");
  assert.equal(devices[2].status, "offline");
});

test("parseDisplaySize verwendet die zuletzt gemeldete Override-Grösse", () => {
  assert.deepEqual(
    parseDisplaySize("Physical size: 1080x2400\nOverride size: 900x2000\n"),
    { width: 900, height: 2000 }
  );
});

test("parseDisplaySize lehnt fehlende Dimensionen ab", () => {
  assert.throws(
    () => parseDisplaySize("wm size: unknown"),
    (error) => error.code === "DISPLAY_SIZE_UNKNOWN"
  );
});

test("validateInputCommand erstellt ausschliesslich geprüfte Tap-Befehle", () => {
  assert.deepEqual(
    validateInputCommand({ action: "tap", x: 120, y: 540 }, { width: 1080, height: 2400 }),
    ["shell", "input", "tap", "120", "540"]
  );
});

test("validateInputCommand lehnt Koordinaten ausserhalb des Displays ab", () => {
  assert.throws(
    () => validateInputCommand({ action: "tap", x: 1080, y: 10 }, { width: 1080, height: 2400 }),
    (error) => error.code === "INPUT_COORDINATE_INVALID"
  );
});

test("validateInputCommand begrenzt Dauer und Art der Wischbewegung", () => {
  assert.deepEqual(
    validateInputCommand(
      { action: "swipe", x1: 100, y1: 900, x2: 100, y2: 200, durationMs: 450 },
      { width: 1080, height: 2400 }
    ),
    ["shell", "input", "swipe", "100", "900", "100", "200", "450"]
  );
  assert.throws(
    () => validateInputCommand(
      { action: "swipe", x1: 100, y1: 900, x2: 100, y2: 200, durationMs: 5000 },
      { width: 1080, height: 2400 }
    ),
    (error) => error.code === "INPUT_DURATION_INVALID"
  );
});

test("validateInputCommand übersetzt nur freigegebene Gerätetasten", () => {
  assert.deepEqual(
    validateInputCommand({ action: "key", key: "home" }, { width: 1080, height: 2400 }),
    ["shell", "input", "keyevent", "3"]
  );
  assert.throws(
    () => validateInputCommand({ action: "key", key: "rm -rf /" }, { width: 1080, height: 2400 }),
    (error) => error.code === "INPUT_KEY_UNSUPPORTED"
  );
});

test("API liefert Geräteliste über den injizierten ADB-Runner", async () => {
  const fakeAdb = async (args) => {
    if (args[0] === "devices") {
      return { stdout: Buffer.from("List of devices attached\nemulator-5554 device model:Pixel_8\n") };
    }
    return { stdout: Buffer.from("Android Debug Bridge version 1.0.41\n") };
  };
  const server = createStudioServer({ adbRunner: fakeAdb });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();

  try {
    const response = await fetch("http://127.0.0.1:" + address.port + "/api/devices");
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.devices.length, 1);
    assert.equal(data.devices[0].serial, "emulator-5554");
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("API blockiert Cross-Origin-Anfragen", async () => {
  const fakeAdb = async () => {
    throw new Error("Der ADB-Runner darf nicht aufgerufen werden.");
  };
  const server = createStudioServer({ adbRunner: fakeAdb });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();

  try {
    const response = await fetch("http://127.0.0.1:" + address.port + "/api/devices", {
      headers: { Origin: "http://example.com" },
    });
    assert.equal(response.status, 403);
    const data = await response.json();
    assert.equal(data.error.code, "ORIGIN_REJECTED");
  } finally {
    server.close();
    await once(server, "close");
  }
});


async function openTestServer(adbRunner) {
  const server = createStudioServer({ adbRunner });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  return {
    server,
    baseUrl: "http://127.0.0.1:" + address.port,
    async close() {
      server.close();
      await once(server, "close");
    },
  };
}

test("Screenshot-Endpunkt liefert nur ein geprüftes PNG eines verbundenen Geräts", async () => {
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
  const fakeAdb = async (args) => {
    if (args[0] === "devices") return { stdout: Buffer.from("List of devices attached\nemulator-5554 device model:Pixel_8\n") };
    if (args.includes("screencap")) return { stdout: png };
    throw new Error("Unexpected ADB command: " + args.join(" "));
  };
  const app = await openTestServer(fakeAdb);
  try {
    const response = await fetch(app.baseUrl + "/api/screenshot?serial=emulator-5554");
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/png");
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), png);
  } finally {
    await app.close();
  }
});

test("Screenshot-Endpunkt weist Geräte zurück, die nicht freigegeben sind", async () => {
  const fakeAdb = async (args) => {
    if (args[0] === "devices") return { stdout: Buffer.from("List of devices attached\nemulator-5554 unauthorized\n") };
    throw new Error("Screenshot darf bei unauthorized nicht ausgeführt werden.");
  };
  const app = await openTestServer(fakeAdb);
  try {
    const response = await fetch(app.baseUrl + "/api/screenshot?serial=emulator-5554");
    assert.equal(response.status, 409);
    const data = await response.json();
    assert.equal(data.error.code, "DEVICE_NOT_READY");
  } finally {
    await app.close();
  }
});

test("Hierarchie-Endpunkt liest XML nur vom ausgewählten Gerät", async () => {
  const calls = [];
  const xml = '<?xml version="1.0"?><hierarchy><node class="android.widget.FrameLayout" resource-id="com.android.launcher3:id/launcher"/></hierarchy>';
  const fakeAdb = async (args) => {
    calls.push(args);
    if (args[0] === "devices") return { stdout: Buffer.from("List of devices attached\nemulator-5554 device\n") };
    if (args.includes("dump")) return { stdout: Buffer.from("UI hierchary dumped") };
    if (args.includes("cat")) return { stdout: Buffer.from(xml) };
    throw new Error("Unexpected ADB command: " + args.join(" "));
  };
  const app = await openTestServer(fakeAdb);
  try {
    const response = await fetch(app.baseUrl + "/api/hierarchy?serial=emulator-5554");
    assert.equal(response.status, 200);
    assert.equal((await response.json()).xml, xml);
    assert.ok(calls.some((args) => args.includes("uiautomator")));
  } finally {
    await app.close();
  }
});

test("Input-Endpunkt sendet nur geprüfte Tap-Koordinaten an das Gerät", async () => {
  const calls = [];
  const fakeAdb = async (args) => {
    calls.push(args);
    if (args[0] === "devices") return { stdout: Buffer.from("List of devices attached\nemulator-5554 device\n") };
    if (args.includes("size")) return { stdout: Buffer.from("Physical size: 1080x2400\n") };
    return { stdout: Buffer.alloc(0) };
  };
  const app = await openTestServer(fakeAdb);
  try {
    const response = await fetch(app.baseUrl + "/api/input", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serial: "emulator-5554", action: "tap", x: 120, y: 540 }),
    });
    assert.equal(response.status, 200);
    assert.ok(calls.some((args) => args.join(" ") === "-s emulator-5554 shell input tap 120 540"));
  } finally {
    await app.close();
  }
});

test("Input-Endpunkt akzeptiert keine freien Shell-Kommandos", async () => {
  const calls = [];
  const fakeAdb = async (args) => {
    calls.push(args);
    if (args[0] === "devices") return { stdout: Buffer.from("List of devices attached\nemulator-5554 device\n") };
    if (args.includes("size")) return { stdout: Buffer.from("Physical size: 1080x2400\n") };
    throw new Error("Es darf kein Eingabekommando ausgeführt werden.");
  };
  const app = await openTestServer(fakeAdb);
  try {
    const response = await fetch(app.baseUrl + "/api/input", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serial: "emulator-5554", action: "shell", command: "rm -rf /" }),
    });
    assert.equal(response.status, 400);
    const data = await response.json();
    assert.equal(data.error.code, "INPUT_ACTION_UNSUPPORTED");
    assert.equal(calls.some((args) => args.includes("input")), false);
  } finally {
    await app.close();
  }
});
