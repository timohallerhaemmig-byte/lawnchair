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
