const state = {
  devices: [],
  serial: null,
  sourceMap: null,
  currentPage: "live",
  selectedNode: null,
  screenshotBusy: false,
  hierarchyBusy: false,
  pollingTimer: null,
  objectUrl: null,
  pointer: null,
  toastTimer: null,
};

const el = {
  deviceSelect: document.querySelector("#device-select"),
  deviceStateDot: document.querySelector("#device-state-dot"),
  deviceStateText: document.querySelector("#device-state-text"),
  connectionNote: document.querySelector("#connection-note"),
  refreshDevices: document.querySelector("#reload-devices"),
  livePage: document.querySelector("#live-page"),
  sourcesPage: document.querySelector("#sources-page"),
  navButtons: Array.from(document.querySelectorAll("[data-page]")),
  screenEmpty: document.querySelector("#screen-empty"),
  deviceFrame: document.querySelector("#device-frame"),
  screen: document.querySelector("#device-screen"),
  screenDimensions: document.querySelector("#screen-dimensions"),
  refreshScreen: document.querySelector("#refresh-screen"),
  refreshLabel: document.querySelector("#refresh-label"),
  refreshLed: document.querySelector("#refresh-led"),
  refreshHierarchy: document.querySelector("#refresh-hierarchy"),
  emptyRetry: document.querySelector("#empty-retry"),
  keyButtons: Array.from(document.querySelectorAll("[data-key]")),
  hierarchyState: document.querySelector("#hierarchy-state"),
  hierarchyCount: document.querySelector("#hierarchy-count"),
  hierarchyEmpty: document.querySelector("#hierarchy-empty"),
  hierarchyTree: document.querySelector("#hierarchy-tree"),
  hierarchyWarning: document.querySelector("#hierarchy-warning"),
  tabButtons: Array.from(document.querySelectorAll("[data-tab]")),
  elementsPanel: document.querySelector("#elements-panel"),
  codePanel: document.querySelector("#code-panel"),
  mappingConfidence: document.querySelector("#mapping-confidence"),
  selectedDetails: document.querySelector("#selected-details"),
  selectedFiles: document.querySelector("#selected-files"),
  sourceFilter: document.querySelector("#source-filter"),
  sourceCount: document.querySelector("#source-count"),
  sourceCatalog: document.querySelector("#source-catalog"),
  toast: document.querySelector("#toast"),
};

function showToast(message, isError = false) {
  window.clearTimeout(state.toastTimer);
  el.toast.textContent = message;
  el.toast.classList.toggle("is-error", Boolean(isError));
  el.toast.classList.add("is-visible");
  state.toastTimer = window.setTimeout(() => el.toast.classList.remove("is-visible"), 3400);
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    cache: "no-store",
    ...options,
    headers: {
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    let message = "Die lokale Studio-Anfrage ist fehlgeschlagen.";
    try {
      const data = await response.json();
      message = data.error && data.error.message ? data.error.message : message;
      if (data.error && data.error.recovery) message += " " + data.error.recovery;
    } catch {
      // Keep the safe fallback when the server response is not JSON.
    }
    throw new Error(message);
  }
  return response;
}

function setConnection(mode, label, note) {
  el.deviceStateText.textContent = label;
  el.connectionNote.textContent = note;
  el.deviceStateDot.classList.toggle("is-online", mode === "online");
  el.refreshLed.classList.toggle("is-live", mode === "online");
  el.refreshLed.classList.toggle("is-error", mode === "error");
  if (mode === "online") {
    el.refreshLabel.textContent = "Live-Aktualisierung aktiv";
  } else if (mode === "error") {
    el.refreshLabel.textContent = "Verbindung prüfen";
  } else {
    el.refreshLabel.textContent = "Warte auf Gerät";
  }
}

function setDeviceControls(enabled) {
  el.refreshScreen.disabled = !enabled;
  el.refreshHierarchy.disabled = !enabled;
  el.deviceSelect.disabled = state.devices.length === 0;
  for (const button of el.keyButtons) button.disabled = !enabled;
}

function clearScreen() {
  if (state.objectUrl) {
    URL.revokeObjectURL(state.objectUrl);
    state.objectUrl = null;
  }
  el.screen.removeAttribute("src");
  el.deviceFrame.hidden = true;
  el.screenEmpty.hidden = false;
  el.screenDimensions.textContent = "– × –";
}

function stopPolling() {
  if (state.pollingTimer) window.clearInterval(state.pollingTimer);
  state.pollingTimer = null;
}

function startPolling() {
  stopPolling();
  if (!state.serial) return;
  state.pollingTimer = window.setInterval(() => {
    if (!document.hidden) loadScreenshot(false);
  }, 2200);
}

function renderDeviceOptions() {
  el.deviceSelect.replaceChildren();
  if (state.devices.length === 0) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "Kein Gerät gefunden";
    el.deviceSelect.append(option);
    el.deviceSelect.disabled = true;
    return;
  }

  for (const device of state.devices) {
    const option = document.createElement("option");
    option.value = device.serial;
    option.textContent = device.model + " · " + device.serial;
    option.disabled = device.status !== "device";
    el.deviceSelect.append(option);
  }

  el.deviceSelect.disabled = false;
}

function getSavedSerial() {
  try {
    return window.localStorage.getItem("launcher-studio-serial");
  } catch {
    return null;
  }
}

function saveSerial(serial) {
  try {
    if (serial) window.localStorage.setItem("launcher-studio-serial", serial);
    else window.localStorage.removeItem("launcher-studio-serial");
  } catch {
    // Storage is optional; device selection still works for this session.
  }
}

async function loadDevices() {
  el.refreshDevices.disabled = true;
  setConnection("checking", "ADB wird geprüft", "Suche nach freigegebenen Android-Geräten und Emulatoren.");
  try {
    const healthResponse = await api("/api/health");
    const health = await healthResponse.json();
    if (!health.adbAvailable) {
      state.devices = [];
      state.serial = null;
      renderDeviceOptions();
      clearScreen();
      setDeviceControls(false);
      setConnection("error", "ADB nicht gefunden", health.adbMessage + " Installiere Android SDK Platform-Tools.");
      showToast("ADB wurde nicht gefunden. Installiere die Android SDK Platform-Tools.", true);
      return;
    }

    const response = await api("/api/devices");
    const data = await response.json();
    state.devices = Array.isArray(data.devices) ? data.devices : [];
    renderDeviceOptions();

    const ready = state.devices.filter((device) => device.status === "device");
    const saved = getSavedSerial();
    const selected = ready.find((device) => device.serial === saved) || ready[0] || null;

    if (!selected) {
      state.serial = null;
      saveSerial(null);
      clearScreen();
      setDeviceControls(false);
      if (state.devices.some((device) => device.status === "unauthorized")) {
        setConnection("error", "USB-Debugging bestätigen", "Bestätige den RSA-Fingerprint-Dialog auf dem Android-Gerät und aktualisiere die Geräteliste.");
      } else if (state.devices.some((device) => device.status === "offline")) {
        setConnection("error", "Gerät offline", "Das Gerät wird erkannt, ist aber offline. Trenne und verbinde ADB erneut.");
      } else {
        setConnection("idle", "Kein Gerät verbunden", "Verbinde ein Gerät mit USB-Debugging oder starte einen Android-Emulator.");
      }
      return;
    }

    state.serial = selected.serial;
    el.deviceSelect.value = state.serial;
    saveSerial(state.serial);
    setConnection("online", "Verbunden · " + selected.model, "ADB ist bereit. Der echte Android-Bildschirm wird angezeigt.");
    setDeviceControls(true);
    await loadScreenshot(true);
    startPolling();
  } catch (error) {
    state.devices = [];
    state.serial = null;
    renderDeviceOptions();
    clearScreen();
    setDeviceControls(false);
    setConnection("error", "ADB-Verbindung fehlgeschlagen", error.message);
    showToast(error.message, true);
  } finally {
    el.refreshDevices.disabled = false;
  }
}

async function loadScreenshot(showErrors = true) {
  if (!state.serial || state.screenshotBusy) return;
  state.screenshotBusy = true;
  try {
    const response = await api("/api/screenshot?serial=" + encodeURIComponent(state.serial));
    const blob = await response.blob();
    const nextUrl = URL.createObjectURL(blob);
    const previousUrl = state.objectUrl;
    state.objectUrl = nextUrl;

    el.screen.onload = () => {
      if (previousUrl) URL.revokeObjectURL(previousUrl);
      el.screenEmpty.hidden = true;
      el.deviceFrame.hidden = false;
      el.screenDimensions.textContent = el.screen.naturalWidth + " × " + el.screen.naturalHeight;
      el.refreshLed.classList.add("is-live");
      el.refreshLed.classList.remove("is-error");
      el.refreshLabel.textContent = "Live-Aktualisierung aktiv";
    };
    el.screen.onerror = () => {
      if (state.objectUrl === nextUrl) {
        URL.revokeObjectURL(nextUrl);
        state.objectUrl = null;
      }
      if (showErrors) showToast("Der empfangene Gerätescreenshot konnte nicht angezeigt werden.", true);
    };
    el.screen.src = nextUrl;
  } catch (error) {
    el.refreshLed.classList.remove("is-live");
    el.refreshLed.classList.add("is-error");
    el.refreshLabel.textContent = "Screenshot nicht verfügbar";
    if (showErrors) showToast(error.message, true);
  } finally {
    state.screenshotBusy = false;
  }
}

function switchTab(tab) {
  const isElements = tab === "elements";
  el.tabButtons.forEach((button) => {
    const active = button.dataset.tab === tab;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-selected", active ? "true" : "false");
  });
  el.elementsPanel.hidden = !isElements;
  el.codePanel.hidden = isElements;
}

function switchPage(page) {
  state.currentPage = page;
  const isLive = page === "live";
  el.livePage.hidden = !isLive;
  el.sourcesPage.hidden = isLive;
  el.navButtons.forEach((button) => {
    const active = button.dataset.page === page;
    button.classList.toggle("is-active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  if (isLive && state.serial) loadScreenshot(false);
}

function mappingForNode(node) {
  if (!state.sourceMap || !node) return null;
  const id = node.getAttribute("resource-id") || "";
  const resourceName = id.split("/").pop();
  if (!resourceName) return null;
  return state.sourceMap.mappings.find((mapping) => mapping.resourceName === resourceName) || null;
}

function renderSourceLink(path) {
  const link = document.createElement("a");
  link.className = "source-file";
  link.href = "https://github.com/timohallerhaemmig-byte/lawnchair/blob/our-launcher-dev/" + path;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = path;
  return link;
}

function showSelectedNode(node) {
  state.selectedNode = node;
  const mapping = mappingForNode(node);
  const resourceId = node.getAttribute("resource-id") || "Keine Ressourcen-ID";
  const className = node.getAttribute("class") || "Unbekannte View-Klasse";
  const content = node.getAttribute("content-desc") || node.getAttribute("text") || "–";

  el.selectedDetails.replaceChildren();
  const title = document.createElement("strong");
  title.textContent = mapping ? mapping.label : className.split(".").pop();
  const details = document.createElement("p");
  details.textContent = "ID: " + resourceId + "\nInhalt: " + content;
  el.selectedDetails.append(title, details);
  el.selectedFiles.replaceChildren();

  if (mapping) {
    el.mappingConfidence.textContent = "EXAKTE ID";
    el.mappingConfidence.classList.add("is-exact");
    const reason = document.createElement("p");
    reason.className = "source-reason";
    reason.textContent = mapping.reason;
    el.selectedFiles.append(reason);

    for (const file of mapping.files) el.selectedFiles.append(renderSourceLink(file));
    if (mapping.layoutFiles && mapping.layoutFiles.length) {
      const label = document.createElement("p");
      label.className = "source-reason";
      label.textContent = "Layout-Deklaration";
      el.selectedFiles.append(label);
      for (const file of mapping.layoutFiles) el.selectedFiles.append(renderSourceLink(file));
    }
  } else {
    el.mappingConfidence.textContent = "KEIN EXAKTER TREFFER";
    el.mappingConfidence.classList.remove("is-exact");
    const explanation = document.createElement("p");
    explanation.className = "source-reason";
    explanation.textContent = "Für dieses UI-Element ist noch keine geprüfte Ressourcen-ID-Zuordnung registriert. Es wird bewusst kein Quellpfad geraten.";
    el.selectedFiles.append(explanation);
    const catalogButton = document.createElement("button");
    catalogButton.className = "button button-secondary";
    catalogButton.type = "button";
    catalogButton.textContent = "Funktionsindex öffnen";
    catalogButton.addEventListener("click", () => switchPage("sources"));
    el.selectedFiles.append(catalogButton);
  }
  switchTab("code");
}

function renderHierarchy(xml) {
  const parser = new DOMParser();
  const documentXml = parser.parseFromString(xml, "application/xml");
  if (documentXml.querySelector("parsererror")) {
    throw new Error("Die Android-UI-Hierarchie enthält ungültiges XML.");
  }
  const root = documentXml.querySelector("hierarchy");
  if (!root) throw new Error("In der Antwort wurde kein Hierarchie-Wurzelelement gefunden.");

  el.hierarchyTree.replaceChildren();
  el.hierarchyEmpty.hidden = true;
  el.hierarchyWarning.hidden = true;
  let count = 0;
  const maxNodes = 450;
  const maxDepth = 12;

  function appendNodes(parentNode, parentElement, depth) {
    const children = Array.from(parentNode.children).filter((child) => child.tagName.toLowerCase() === "node");
    for (const node of children) {
      if (count >= maxNodes) return;
      count += 1;
      const resource = node.getAttribute("resource-id") || "";
      const description = node.getAttribute("content-desc") || "";
      const labelText = node.getAttribute("text") || "";
      const className = node.getAttribute("class") || "View";
      const label = resource.split("/").pop() || description || labelText || className.split(".").pop();

      const row = document.createElement("button");
      row.type = "button";
      row.className = "tree-node";
      row.style.paddingInlineStart = String(6 + depth * 11) + "px";
      row.title = className + (resource ? "\n" + resource : "");
      const kind = document.createElement("span");
      kind.className = "tree-kind";
      kind.textContent = resource ? "ID" : "·";
      const name = document.createElement("span");
      name.className = "tree-label";
      name.textContent = label;
      const level = document.createElement("span");
      level.className = "tree-depth";
      level.textContent = String(depth);
      row.append(kind, name, level);
      row.addEventListener("click", () => {
        el.hierarchyTree.querySelectorAll(".tree-node.is-selected").forEach((item) => item.classList.remove("is-selected"));
        row.classList.add("is-selected");
        showSelectedNode(node);
      });
      parentElement.append(row);

      if (depth < maxDepth) appendNodes(node, parentElement, depth + 1);
    }
  }

  appendNodes(root, el.hierarchyTree, 0);
  el.hierarchyCount.textContent = count + " Knoten";
  el.hierarchyState.textContent = "GELADEN";
  el.hierarchyState.classList.add("is-loaded");
  el.hierarchyState.classList.remove("is-error");
  if (count >= maxNodes) {
    el.hierarchyWarning.hidden = false;
    el.hierarchyWarning.textContent = "Die Anzeige wurde bei 450 Elementen begrenzt, damit der Inspektor flüssig bleibt.";
  }
}

async function loadHierarchy() {
  if (!state.serial || state.hierarchyBusy) return;
  state.hierarchyBusy = true;
  el.refreshHierarchy.disabled = true;
  el.hierarchyState.textContent = "LÄDT …";
  el.hierarchyState.classList.remove("is-error", "is-loaded");
  try {
    const response = await api("/api/hierarchy?serial=" + encodeURIComponent(state.serial));
    const data = await response.json();
    renderHierarchy(data.xml);
    switchTab("elements");
    showToast("UI-Hierarchie des Android-Geräts eingelesen.");
  } catch (error) {
    el.hierarchyState.textContent = "FEHLER";
    el.hierarchyState.classList.add("is-error");
    el.hierarchyEmpty.hidden = false;
    el.hierarchyWarning.hidden = false;
    el.hierarchyWarning.textContent = error.message;
    showToast(error.message, true);
  } finally {
    state.hierarchyBusy = false;
    el.refreshHierarchy.disabled = !state.serial;
  }
}

async function sendInput(payload) {
  if (!state.serial) return;
  try {
    const response = await api("/api/input", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, serial: state.serial }),
    });
    await response.json();
    window.setTimeout(() => loadScreenshot(false), 100);
  } catch (error) {
    showToast(error.message, true);
  }
}

function pointFromEvent(event) {
  const rect = el.screen.getBoundingClientRect();
  if (!el.screen.naturalWidth || !el.screen.naturalHeight || rect.width < 1 || rect.height < 1) return null;
  const x = Math.round((event.clientX - rect.left) * el.screen.naturalWidth / rect.width);
  const y = Math.round((event.clientY - rect.top) * el.screen.naturalHeight / rect.height);
  return {
    x: Math.max(0, Math.min(el.screen.naturalWidth - 1, x)),
    y: Math.max(0, Math.min(el.screen.naturalHeight - 1, y)),
  };
}

el.screen.addEventListener("pointerdown", (event) => {
  if (!state.serial || !el.screen.naturalWidth) return;
  const point = pointFromEvent(event);
  if (!point) return;
  state.pointer = { id: event.pointerId, start: point, latest: point };
  try { el.screen.setPointerCapture(event.pointerId); } catch { /* Capture is best-effort. */ }
  event.preventDefault();
});

el.screen.addEventListener("pointermove", (event) => {
  if (!state.pointer || state.pointer.id !== event.pointerId) return;
  const point = pointFromEvent(event);
  if (point) state.pointer.latest = point;
});

el.screen.addEventListener("pointerup", (event) => {
  if (!state.pointer || state.pointer.id !== event.pointerId) return;
  const pointer = state.pointer;
  const end = pointFromEvent(event) || pointer.latest;
  state.pointer = null;
  const distance = Math.hypot(end.x - pointer.start.x, end.y - pointer.start.y);
  if (distance < 12) {
    sendInput({ action: "tap", x: end.x, y: end.y });
  } else {
    sendInput({
      action: "swipe",
      x1: pointer.start.x,
      y1: pointer.start.y,
      x2: end.x,
      y2: end.y,
      durationMs: 320,
    });
  }
  event.preventDefault();
});

function cancelPointer() {
  state.pointer = null;
}
el.screen.addEventListener("pointercancel", cancelPointer);
el.screen.addEventListener("lostpointercapture", cancelPointer);
window.addEventListener("blur", cancelPointer);

function renderCatalog(filter = "") {
  if (!state.sourceMap) return;
  const query = filter.trim().toLocaleLowerCase("de");
  const features = state.sourceMap.features.filter((feature) => {
    const haystack = [feature.name, feature.summary, feature.reuse, ...feature.files].join(" ").toLocaleLowerCase("de");
    return !query || haystack.includes(query);
  });
  el.sourceCatalog.replaceChildren();
  el.sourceCount.textContent = features.length + " Bereiche";

  if (features.length === 0) {
    const empty = document.createElement("div");
    empty.className = "source-empty";
    empty.textContent = "Keine passende Funktion gefunden.";
    el.sourceCatalog.append(empty);
    return;
  }

  for (const feature of features) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "source-entry";
    const head = document.createElement("div");
    head.className = "source-entry-head";
    const title = document.createElement("h3");
    title.textContent = feature.name;
    const reuse = document.createElement("span");
    reuse.className = "reuse-label";
    reuse.textContent = feature.reuse;
    head.append(title, reuse);

    const summary = document.createElement("p");
    summary.textContent = feature.summary;
    const meta = document.createElement("div");
    meta.className = "source-entry-meta";
    const icon = document.createElement("span");
    icon.textContent = String(feature.files.length) + " geprüfte Einstiegspunkte";
    meta.append(icon);
    button.append(head, summary, meta);
    button.addEventListener("click", () => {
      renderFeatureDetails(feature);
      switchTab("code");
      switchPage("live");
    });
    el.sourceCatalog.append(button);
  }
}

function renderFeatureDetails(feature) {
  el.selectedDetails.replaceChildren();
  const title = document.createElement("strong");
  title.textContent = feature.name;
  const summary = document.createElement("p");
  summary.textContent = feature.summary;
  el.selectedDetails.append(title, summary);
  el.selectedFiles.replaceChildren();

  const reason = document.createElement("p");
  reason.className = "source-reason";
  reason.textContent = "Übernahmeeinschätzung: " + feature.reuse;
  el.selectedFiles.append(reason);
  for (const file of feature.files) el.selectedFiles.append(renderSourceLink(file));
  if (feature.tests && feature.tests.length) {
    const testLabel = document.createElement("p");
    testLabel.className = "source-reason";
    testLabel.textContent = "Vorhandene Tests";
    el.selectedFiles.append(testLabel);
    for (const file of feature.tests) el.selectedFiles.append(renderSourceLink(file));
  }
  el.mappingConfidence.textContent = "FUNKTIONSINDEX";
  el.mappingConfidence.classList.remove("is-exact");
}

async function loadSourceMap() {
  const response = await api("/source-map.json");
  state.sourceMap = await response.json();
  renderCatalog();
}

el.navButtons.forEach((button) => button.addEventListener("click", () => switchPage(button.dataset.page)));
el.tabButtons.forEach((button) => button.addEventListener("click", () => switchTab(button.dataset.tab)));
el.refreshDevices.addEventListener("click", loadDevices);
el.emptyRetry.addEventListener("click", loadDevices);
el.refreshScreen.addEventListener("click", () => loadScreenshot(true));
el.refreshHierarchy.addEventListener("click", loadHierarchy);
el.deviceSelect.addEventListener("change", () => {
  const device = state.devices.find((item) => item.serial === el.deviceSelect.value && item.status === "device");
  state.serial = device ? device.serial : null;
  saveSerial(state.serial);
  clearScreen();
  stopPolling();
  if (!device) {
    setDeviceControls(false);
    setConnection("idle", "Kein aktives Gerät", "Wähle ein Gerät mit dem Status „device“.");
    return;
  }
  setConnection("online", "Verbunden · " + device.model, "ADB ist bereit. Der echte Android-Bildschirm wird angezeigt.");
  setDeviceControls(true);
  loadScreenshot(true).then(startPolling);
});
el.keyButtons.forEach((button) => button.addEventListener("click", () => sendInput({ action: "key", key: button.dataset.key })));
el.sourceFilter.addEventListener("input", () => renderCatalog(el.sourceFilter.value));

async function start() {
  try {
    await loadSourceMap();
  } catch (error) {
    showToast("Der Quellindex konnte nicht geladen werden: " + error.message, true);
  }
  await loadDevices();
}

window.addEventListener("beforeunload", () => {
  stopPolling();
  if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && state.serial) loadScreenshot(false);
});

start();
