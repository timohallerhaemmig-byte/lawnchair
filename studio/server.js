import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = resolve(ROOT, "public");
const BODY_LIMIT = 8 * 1024;
const DEFAULT_OUTPUT_LIMIT = 2 * 1024 * 1024;
const SCREENSHOT_LIMIT = 24 * 1024 * 1024;
const HIERARCHY_LIMIT = 5 * 1024 * 1024;
const HIERARCHY_FILE = "/sdcard/launcher-studio-window.xml";

const STATIC_FILES = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/styles.css", ["styles.css", "text/css; charset=utf-8"]],
  ["/app.js", ["app.js", "text/javascript; charset=utf-8"]],
  ["/source-map.json", ["source-map.json", "application/json; charset=utf-8"]],
]);

const KEY_CODES = new Map([
  ["home", "3"],
  ["back", "4"],
  ["overview", "187"],
  ["enter", "66"],
  ["escape", "111"],
]);

class StudioError extends Error {
  constructor(status, code, message, recovery) {
    super(message);
    this.name = "StudioError";
    this.status = status;
    this.code = code;
    this.recovery = recovery || "";
  }
}

function asBuffer(value) {
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof Uint8Array) return Buffer.from(value);
  return Buffer.from(value == null ? "" : String(value), "utf8");
}

function outputText(result) {
  return asBuffer(result && result.stdout).toString("utf8");
}

export function parseAdbDevices(output) {
  const devices = [];
  const lines = String(output || "").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("List of devices attached")) continue;
    const parts = trimmed.split(/\s+/);
    if (parts.length < 2) continue;
    const attributes = {};
    for (const item of parts.slice(2)) {
      const separator = item.indexOf(":");
      if (separator > 0) {
        attributes[item.slice(0, separator)] = item.slice(separator + 1);
      }
    }
    devices.push({
      serial: parts[0],
      status: parts[1],
      model: (attributes.model || attributes.product || "Android-Gerät").replace(/_/g, " "),
      product: attributes.product || "",
      device: attributes.device || "",
      transportId: attributes.transport_id || "",
    });
  }
  return devices;
}

export function parseDisplaySize(output) {
  const matches = String(output || "").match(/(?:Physical|Override) size:\s*\d+\s*x\s*\d+/g);
  if (!matches || matches.length === 0) {
    throw new StudioError(
      502,
      "DISPLAY_SIZE_UNKNOWN",
      "Die Bildschirmgrösse des Geräts konnte nicht ermittelt werden.",
      "Prüfe, ob das Gerät vollständig gestartet und per ADB erreichbar ist."
    );
  }
  const dimensions = /(\d+)\s*x\s*(\d+)/.exec(matches[matches.length - 1]);
  const width = dimensions ? Number(dimensions[1]) : 0;
  const height = dimensions ? Number(dimensions[2]) : 0;
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) {
    throw new StudioError(502, "DISPLAY_SIZE_INVALID", "Das Gerät meldet eine ungültige Bildschirmgrösse.");
  }
  return { width, height };
}

function readInteger(value, maximum) {
  if (!Number.isSafeInteger(value) || value < 0 || value > maximum) {
    throw new StudioError(400, "INPUT_COORDINATE_INVALID", "Die Eingabekoordinaten sind ungültig.");
  }
  return String(value);
}

export function validateInputCommand(payload, displaySize) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new StudioError(400, "INPUT_INVALID", "Die Eingabe ist ungültig.");
  }
  if (!displaySize || !Number.isSafeInteger(displaySize.width) || !Number.isSafeInteger(displaySize.height)) {
    throw new StudioError(400, "DISPLAY_SIZE_INVALID", "Die Bildschirmgrösse ist nicht bekannt.");
  }

  if (payload.action === "tap") {
    const x = readInteger(payload.x, displaySize.width - 1);
    const y = readInteger(payload.y, displaySize.height - 1);
    return ["shell", "input", "tap", x, y];
  }

  if (payload.action === "swipe") {
    const x1 = readInteger(payload.x1, displaySize.width - 1);
    const y1 = readInteger(payload.y1, displaySize.height - 1);
    const x2 = readInteger(payload.x2, displaySize.width - 1);
    const y2 = readInteger(payload.y2, displaySize.height - 1);
    const duration = payload.durationMs === undefined ? 320 : payload.durationMs;
    if (!Number.isSafeInteger(duration) || duration < 50 || duration > 1500) {
      throw new StudioError(400, "INPUT_DURATION_INVALID", "Die Dauer der Wischbewegung muss zwischen 50 und 1500 ms liegen.");
    }
    return ["shell", "input", "swipe", x1, y1, x2, y2, String(duration)];
  }

  if (payload.action === "key") {
    const key = KEY_CODES.get(String(payload.key || "").toLowerCase());
    if (!key) {
      throw new StudioError(400, "INPUT_KEY_UNSUPPORTED", "Diese Gerätetaste wird nicht unterstützt.");
    }
    return ["shell", "input", "keyevent", key];
  }

  throw new StudioError(400, "INPUT_ACTION_UNSUPPORTED", "Diese Eingabeaktion wird nicht unterstützt.");
}

export function runAdb(args, options = {}) {
  const executable = options.adbPath || process.env.ADB_PATH || "adb";
  const timeoutMs = options.timeoutMs || 15000;
  const maxOutputBytes = options.maxOutputBytes || DEFAULT_OUTPUT_LIMIT;

  return new Promise((resolvePromise, rejectPromise) => {
    let settled = false;
    let timedOut = false;
    let outputTooLarge = false;
    let outputBytes = 0;
    const stdout = [];
    const stderr = [];

    let child;
    try {
      child = spawn(executable, args, {
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch {
      rejectPromise(new StudioError(503, "ADB_START_FAILED", "ADB konnte nicht gestartet werden.", "Prüfe die Android-SDK-Platform-Tools und den ADB-Pfad."));
      return;
    }

    let timer;
    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (error) rejectPromise(error);
      else resolvePromise(result);
    };

    const collect = (target, chunk) => {
      outputBytes += chunk.length;
      if (outputBytes > maxOutputBytes) {
        outputTooLarge = true;
        child.kill();
        return;
      }
      target.push(chunk);
    };

    child.stdout.on("data", (chunk) => collect(stdout, chunk));
    child.stderr.on("data", (chunk) => collect(stderr, chunk));
    child.on("error", (error) => {
      const missing = error && error.code === "ENOENT";
      finish(new StudioError(
        503,
        missing ? "ADB_NOT_FOUND" : "ADB_START_FAILED",
        missing ? "ADB wurde auf diesem Computer nicht gefunden." : "ADB konnte nicht gestartet werden.",
        "Installiere Android SDK Platform-Tools oder setze ADB_PATH auf die adb-Datei."
      ));
    });

    timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);

    child.on("close", (code) => {
      if (timedOut) {
        finish(new StudioError(504, "ADB_TIMEOUT", "ADB hat nicht rechtzeitig geantwortet.", "Prüfe die Geräteverbindung und versuche es erneut."));
        return;
      }
      if (outputTooLarge) {
        finish(new StudioError(502, "ADB_OUTPUT_TOO_LARGE", "ADB hat mehr Daten als erwartet zurückgegeben."));
        return;
      }
      if (code !== 0) {
        const details = Buffer.concat(stderr).toString("utf8").trim().slice(0, 500);
        finish(new StudioError(
          502,
          "ADB_COMMAND_FAILED",
          details || "Der ADB-Befehl ist fehlgeschlagen.",
          "Prüfe den Gerätestatus und die Android-Debugging-Berechtigung."
        ));
        return;
      }
      finish(null, {
        stdout: Buffer.concat(stdout),
        stderr: Buffer.concat(stderr),
      });
    });
  });
}

function setSecurityHeaders(response) {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' blob:; style-src 'self'; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
  );
}

function assertLocalRequest(request) {
  const host = String(request.headers.host || "").toLowerCase();
  if (!/^(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(host)) {
    throw new StudioError(403, "LOCAL_ONLY", "Launcher Studio akzeptiert nur lokale Verbindungen.");
  }
  const origin = request.headers.origin;
  if (origin) {
    let parsed;
    try {
      parsed = new URL(origin);
    } catch {
      throw new StudioError(403, "ORIGIN_INVALID", "Die Anfragequelle ist ungültig.");
    }
    if (parsed.protocol !== "http:" || parsed.host.toLowerCase() !== host) {
      throw new StudioError(403, "ORIGIN_REJECTED", "Die Anfrage stammt nicht von dieser lokalen Studio-Seite.");
    }
  }
}

function sendJson(response, status, value) {
  const body = Buffer.from(JSON.stringify(value), "utf8");
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": String(body.length),
    "Cache-Control": "no-store",
  });
  response.end(body);
}

async function readJson(request) {
  const contentType = String(request.headers["content-type"] || "");
  if (!contentType.toLowerCase().startsWith("application/json")) {
    throw new StudioError(415, "JSON_REQUIRED", "Die Anfrage muss JSON enthalten.");
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > BODY_LIMIT) {
      throw new StudioError(413, "BODY_TOO_LARGE", "Die Anfrage ist zu gross.");
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new StudioError(400, "JSON_INVALID", "Die Anfrage enthält kein gültiges JSON.");
  }
}

async function getOnlineDevice(adbRunner, serial) {
  if (typeof serial !== "string" || serial.length < 1 || serial.length > 256) {
    throw new StudioError(400, "DEVICE_REQUIRED", "Wähle zuerst ein Android-Gerät aus.");
  }
  const result = await adbRunner(["devices", "-l"], { timeoutMs: 8000 });
  const device = parseAdbDevices(outputText(result)).find((item) => item.serial === serial);
  if (!device) {
    throw new StudioError(404, "DEVICE_NOT_FOUND", "Das ausgewählte Gerät ist nicht mehr verbunden.");
  }
  if (device.status !== "device") {
    throw new StudioError(409, "DEVICE_NOT_READY", "Das Gerät ist noch nicht freigegeben oder ist offline.", "Entsperre das Gerät und bestätige gegebenenfalls den RSA-Dialog für USB-Debugging.");
  }
  return device;
}

function sendError(response, error) {
  const known = error instanceof StudioError;
  const status = known ? error.status : 500;
  sendJson(response, status, {
    error: {
      code: known ? error.code : "INTERNAL_ERROR",
      message: known ? error.message : "Ein unerwarteter Studio-Fehler ist aufgetreten.",
      recovery: known ? error.recovery : "Prüfe den Studio-Server und die lokale ADB-Verbindung.",
    },
  });
}

export function createStudioServer(options = {}) {
  const adbRunner = options.adbRunner || runAdb;
  const publicDir = options.publicDir || PUBLIC_DIR;

  return createServer(async (request, response) => {
    setSecurityHeaders(response);
    try {
      assertLocalRequest(request);
      const url = new URL(request.url || "/", "http://127.0.0.1");

      if (request.method === "GET" && url.pathname === "/api/health") {
        try {
          const result = await adbRunner(["version"], { timeoutMs: 5000 });
          const versionLine = outputText(result).split(/\r?\n/)[0] || "ADB verfügbar";
          sendJson(response, 200, { server: "ready", adbAvailable: true, adbVersion: versionLine });
        } catch (error) {
          sendJson(response, 200, {
            server: "ready",
            adbAvailable: false,
            adbMessage: error instanceof StudioError ? error.message : "ADB ist nicht erreichbar.",
          });
        }
        return;
      }

      if (request.method === "GET" && url.pathname === "/api/devices") {
        const result = await adbRunner(["devices", "-l"], { timeoutMs: 8000 });
        sendJson(response, 200, { devices: parseAdbDevices(outputText(result)) });
        return;
      }

      if (request.method === "GET" && url.pathname === "/api/screenshot") {
        const serial = url.searchParams.get("serial");
        await getOnlineDevice(adbRunner, serial);
        const result = await adbRunner(
          ["-s", serial, "exec-out", "screencap", "-p"],
          { timeoutMs: 20000, maxOutputBytes: SCREENSHOT_LIMIT }
        );
        const image = asBuffer(result.stdout);
        const isPng = image.length > 8 && image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
        if (!isPng) {
          throw new StudioError(502, "SCREENSHOT_INVALID", "Das Gerät hat keinen gültigen PNG-Screenshot geliefert.");
        }
        response.writeHead(200, {
          "Content-Type": "image/png",
          "Content-Length": String(image.length),
          "Cache-Control": "no-store",
        });
        response.end(image);
        return;
      }

      if (request.method === "GET" && url.pathname === "/api/hierarchy") {
        const serial = url.searchParams.get("serial");
        await getOnlineDevice(adbRunner, serial);
        await adbRunner(
          ["-s", serial, "shell", "uiautomator", "dump", HIERARCHY_FILE],
          { timeoutMs: 25000, maxOutputBytes: 256 * 1024 }
        );
        const result = await adbRunner(
          ["-s", serial, "shell", "cat", HIERARCHY_FILE],
          { timeoutMs: 10000, maxOutputBytes: HIERARCHY_LIMIT }
        );
        const xml = outputText(result).trim();
        if (!xml.includes("<hierarchy")) {
          throw new StudioError(
            502,
            "HIERARCHY_UNAVAILABLE",
            "Android hat keine auswertbare UI-Hierarchie geliefert.",
            "Einige Hersteller oder Compose-Oberflächen stellen nicht alle Elemente über UIAutomator bereit. Der Live-Screenshot bleibt davon unabhängig."
          );
        }
        sendJson(response, 200, { xml });
        return;
      }

      if (request.method === "POST" && url.pathname === "/api/input") {
        const payload = await readJson(request);
        await getOnlineDevice(adbRunner, payload.serial);
        const sizeResult = await adbRunner(
          ["-s", payload.serial, "shell", "wm", "size"],
          { timeoutMs: 8000 }
        );
        const size = parseDisplaySize(outputText(sizeResult));
        const command = validateInputCommand(payload, size);
        await adbRunner(
          ["-s", payload.serial, ...command],
          { timeoutMs: 8000 }
        );
        sendJson(response, 200, { ok: true, action: payload.action });
        return;
      }

      if ((request.method === "GET" || request.method === "HEAD") && STATIC_FILES.has(url.pathname)) {
        const entry = STATIC_FILES.get(url.pathname);
        const file = await readFile(resolve(publicDir, entry[0]));
        response.writeHead(200, {
          "Content-Type": entry[1],
          "Content-Length": String(file.length),
          "Cache-Control": "no-cache",
        });
        response.end(request.method === "HEAD" ? undefined : file);
        return;
      }

      throw new StudioError(404, "NOT_FOUND", "Diese Studio-Adresse existiert nicht.");
    } catch (error) {
      sendError(response, error);
    }
  });
}

function start() {
  const port = Number(process.env.PORT || 4177);
  if (!Number.isSafeInteger(port) || port < 1024 || port > 65535) {
    throw new Error("PORT muss eine Zahl zwischen 1024 und 65535 sein.");
  }
  const server = createStudioServer();
  server.listen(port, "127.0.0.1", () => {
    process.stdout.write("Launcher Studio läuft lokal auf http://127.0.0.1:" + port + "\n");
    process.stdout.write("ADB-Befehle werden nur an ausdrücklich ausgewählte, verbundene Geräte gesendet.\n");
  });
  server.on("error", (error) => {
    if (error && error.code === "EADDRINUSE") {
      process.stderr.write("Port " + port + " ist bereits belegt. Beende den anderen Studio-Prozess oder setze PORT.\n");
    } else {
      process.stderr.write("Launcher Studio konnte nicht gestartet werden: " + error.message + "\n");
    }
    process.exitCode = 1;
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  start();
}
