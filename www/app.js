"use strict";

const STORAGE_KEY = "mcbe-launcher-data-v1";
const DATABASE_NAME = "mcbe-launcher-files";
const DATABASE_VERSION = 1;
const STORE_NAME = "addons";
const ALLOWED_EXTENSIONS = [".mcpack", ".mcaddon"];
const byId = (id) => document.getElementById(id);
let state;
let dbPromise;

function makeId() {
  return globalThis.crypto?.randomUUID?.() || `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function readState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const first = { id: makeId(), name: "Survival ปกติ", version: "", tag: "Survival", addonIds: [] };
    return { profiles: [first], activeProfileId: first.id, addons: [] };
  }
  const parsed = JSON.parse(raw);
  if (!parsed || !Array.isArray(parsed.profiles) || !Array.isArray(parsed.addons)) {
    throw new Error("ข้อมูลที่บันทึกไว้ไม่อยู่ในรูปแบบที่รองรับ");
  }
  return {
    profiles: parsed.profiles.map((profile) => ({
      id: String(profile.id || makeId()),
      name: String(profile.name || "โปรไฟล์"),
      version: String(profile.version || ""),
      tag: String(profile.tag || ""),
      addonIds: Array.isArray(profile.addonIds) ? profile.addonIds.map(String) : []
    })),
    activeProfileId: String(parsed.activeProfileId || ""),
    addons: parsed.addons.map((addon) => ({
      id: String(addon.id || makeId()),
      name: String(addon.name || "Add-on"),
      size: Number(addon.size) || 0,
      type: String(addon.type || ".mcpack"),
      addedAt: String(addon.addedAt || ""),
      check: String(addon.check || "unchecked"),
      manifestCount: Number(addon.manifestCount) || 0,
      manifestPaths: Array.isArray(addon.manifestPaths) ? addon.manifestPaths.map(String) : [],
      embeddedPackCount: Number(addon.embeddedPackCount) || 0
    }))
  };
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    showToast(`บันทึกการตั้งค่าไม่สำเร็จ: ${error.message}`, true);
    throw error;
  }
}

function openDatabase() {
  if (!("indexedDB" in window)) return Promise.reject(new Error("อุปกรณ์นี้ไม่รองรับ IndexedDB สำหรับเก็บไฟล์แพ็ก"));
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE_NAME)) {
          request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("เปิดคลังไฟล์ไม่สำเร็จ"));
    });
  }
  return dbPromise;
}

async function fileStore(action, recordOrId) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, action === "get" ? "readonly" : "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    let request;
    if (action === "put") request = store.put(recordOrId);
    else if (action === "get") request = store.get(recordOrId);
    else if (action === "delete") request = store.delete(recordOrId);
    else request = store.getAll();
    let result;
    if (request) {
      request.onsuccess = () => { result = request.result; };
      request.onerror = () => reject(request.error || new Error("เข้าถึงไฟล์แพ็กไม่สำเร็จ"));
    }
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(transaction.error || new Error("บันทึกไฟล์แพ็กไม่สำเร็จ"));
    transaction.onabort = () => reject(transaction.error || new Error("บันทึกไฟล์แพ็กไม่สำเร็จ"));
  });
}

function showToast(message, isError = false) {
  const toast = document.createElement("div");
  toast.className = `toast${isError ? " error" : ""}`;
  toast.textContent = message;
  byId("toast-region").append(toast);
  window.setTimeout(() => toast.remove(), 4800);
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function getActiveProfile() {
  return state.profiles.find((profile) => profile.id === state.activeProfileId) || state.profiles[0] || null;
}

function renderAll() {
  renderHome();
  renderProfiles();
  renderAddons();
}

function renderHome() {
  const profile = getActiveProfile();
  byId("profile-count").textContent = String(state.profiles.length);
  byId("addon-count").textContent = String(state.addons.length);
  byId("active-profile-name").textContent = profile?.name || "ยังไม่มี";
  const container = byId("current-profile");
  if (!profile) {
    container.innerHTML = `<span class="muted">ยังไม่มีโปรไฟล์ สร้างโปรไฟล์เพื่อเริ่มต้น</span><button class="button button-primary" data-goto="profiles">สร้างโปรไฟล์</button>`;
  } else {
    const count = profile.addonIds.filter((id) => state.addons.some((addon) => addon.id === id)).length;
    container.innerHTML = `<div><strong>${escapeHtml(profile.name)}</strong><p>${escapeHtml(profile.version || "ไม่ได้ระบุเวอร์ชัน")} · ${count} Add-on${profile.tag ? ` · <span class="tag">${escapeHtml(profile.tag)}</span>` : ""}</p></div><button class="button button-secondary" data-goto="profiles">ดูโปรไฟล์ <span>→</span></button>`;
  }
}

function renderProfiles() {
  const container = byId("profile-list");
  if (state.profiles.length === 0) {
    container.innerHTML = `<div class="empty-state">ยังไม่มีโปรไฟล์ กด “สร้างโปรไฟล์” เพื่อเพิ่มรายการ</div>`;
    return;
  }
  container.innerHTML = state.profiles.map((profile) => {
    const selected = profile.id === getActiveProfile()?.id;
    const count = profile.addonIds.filter((id) => state.addons.some((addon) => addon.id === id)).length;
    return `<article class="profile-card${selected ? " selected" : ""}">
      <div class="profile-top"><div><h3>${escapeHtml(profile.name)}</h3><p>${escapeHtml(profile.version || "ไม่ได้ระบุเวอร์ชัน")} · ${count} Add-on</p></div>${selected ? '<span class="tag">กำลังเลือก</span>' : ""}</div>
      ${profile.tag ? `<span class="tag">${escapeHtml(profile.tag)}</span>` : ""}
      <div class="profile-actions">${selected ? "" : `<button class="small-button" data-action="activate-profile" data-id="${escapeHtml(profile.id)}">เลือกโปรไฟล์</button>`}<button class="small-button" data-action="edit-profile" data-id="${escapeHtml(profile.id)}">แก้ไข</button>${state.profiles.length > 1 ? `<button class="small-button danger" data-action="delete-profile" data-id="${escapeHtml(profile.id)}">ลบ</button>` : ""}</div>
    </article>`;
  }).join("");
}

function statusForAddon(addon) {
  if (addon.check === "unreadable") return { text: "ไม่สามารถตรวจ ZIP ได้", cls: "status-warning" };
  if (addon.check === "missing") return { text: "ไม่พบ manifest.json — ตรวจสอบไฟล์", cls: "status-warning" };
  if (addon.check === "nested") return { text: "พบ manifest ในโฟลเดอร์ย่อย — อาจจัดโครงสร้างผิด", cls: "status-warning" };
  if (addon.check === "embedded") return { text: `พบแพ็กซ้อน ${addon.embeddedPackCount} ไฟล์ — ยังไม่ได้ตรวจ manifest ภายใน`, cls: "status-warning" };
  if (addon.check === "manifest") return { text: `พบ manifest.json ${addon.manifestCount > 1 ? `(${addon.manifestCount} ไฟล์)` : ""}`, cls: "" };
  return { text: "ยังไม่ได้ตรวจสอบโครงสร้าง ZIP", cls: "status-warning" };
}

function renderAddons() {
  const search = byId("addon-search").value.trim().toLocaleLowerCase();
  const addons = state.addons.filter((addon) => addon.name.toLocaleLowerCase().includes(search));
  byId("addon-list-count").textContent = `(${addons.length})`;
  if (addons.length === 0) {
    byId("addon-list").innerHTML = `<div class="empty-state">${state.addons.length ? "ไม่พบแพ็กที่ตรงกับคำค้นหา" : "ยังไม่มี Add-on เพิ่มไฟล์ .mcpack หรือ .mcaddon เพื่อเริ่มต้น"}</div>`;
    return;
  }
  const profile = getActiveProfile();
  byId("addon-list").innerHTML = addons.map((addon) => {
    const status = statusForAddon(addon);
    const attached = Boolean(profile?.addonIds.includes(addon.id));
    return `<article class="addon-card">
      <div class="addon-main"><div class="pack-icon">◇</div><div class="addon-meta"><h3>${escapeHtml(addon.name)}</h3><p>${escapeHtml(addon.type.toUpperCase())} · ${formatSize(addon.size)} · ${new Date(addon.addedAt).toLocaleDateString()}</p><p class="${status.cls}">${escapeHtml(status.text)}</p>${addon.manifestPaths.length && addon.check !== "manifest" ? `<p>${escapeHtml(addon.manifestPaths.slice(0, 3).join(", "))}</p>` : ""}</div></div>
      <div class="addon-actions"><button class="small-button" data-action="toggle-addon" data-id="${escapeHtml(addon.id)}">${attached ? "เอาออกจากโปรไฟล์" : "เพิ่มในโปรไฟล์"}</button><button class="small-button" data-action="share-addon" data-id="${escapeHtml(addon.id)}">ส่งไป Minecraft</button><button class="small-button danger" data-action="delete-addon" data-id="${escapeHtml(addon.id)}">ลบ</button></div>
    </article>`;
  }).join("");
}

async function inspectZip(file, extension) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minOffset = Math.max(0, bytes.length - 65557);
  let eocd = -1;
  for (let offset = bytes.length - 22; offset >= minOffset; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) { eocd = offset; break; }
  }
  if (eocd < 0 || eocd + 22 > bytes.length) return { check: "unreadable", manifestCount: 0, manifestPaths: [] };
  const entryCount = view.getUint16(eocd + 10, true);
  let cursor = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  const manifests = [];
  const embeddedPacks = [];
  let entriesRead = 0;
  while (cursor + 46 <= bytes.length && entriesRead < entryCount) {
    if (view.getUint32(cursor, true) !== 0x02014b50) break;
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const start = cursor + 46;
    const end = start + nameLength;
    if (end > bytes.length) break;
    const path = decoder.decode(bytes.subarray(start, end)).replace(/\\/g, "/").replace(/^\/+/, "");
    if (/manifest\.json$/i.test(path)) manifests.push(path);
    if (/\.mcpack$/i.test(path)) embeddedPacks.push(path);
    cursor = end + extraLength + commentLength;
    entriesRead += 1;
  }
  if (!entriesRead && entryCount) return { check: "unreadable", manifestCount: 0, manifestPaths: [] };
  const rootManifest = manifests.some((path) => path.toLowerCase() === "manifest.json");
  if (rootManifest || (extension === ".mcaddon" && manifests.length > 0)) {
    return { check: "manifest", manifestCount: manifests.length, manifestPaths: manifests, embeddedPackCount: embeddedPacks.length };
  }
  if (extension === ".mcaddon" && embeddedPacks.length) {
    return { check: "embedded", manifestCount: 0, manifestPaths: [], embeddedPackCount: embeddedPacks.length };
  }
  return { check: manifests.length ? "nested" : "missing", manifestCount: manifests.length, manifestPaths: manifests, embeddedPackCount: 0 };
}

function getExtension(name) {
  const lower = name.toLowerCase();
  return ALLOWED_EXTENSIONS.find((extension) => lower.endsWith(extension)) || "";
}

async function addAddonFile(file) {
  const extension = getExtension(file.name);
  if (!extension) throw new Error(`${file.name}: รองรับเฉพาะ .mcpack และ .mcaddon`);
  if (!file.size) throw new Error(`${file.name}: ไฟล์ว่าง`);
  const inspection = await inspectZip(file, extension);
  const id = makeId();
  const record = {
    id, name: file.name, size: file.size, type: extension, addedAt: new Date().toISOString(),
    check: inspection.check, manifestCount: inspection.manifestCount, manifestPaths: inspection.manifestPaths,
    embeddedPackCount: inspection.embeddedPackCount || 0
  };
  await fileStore("put", { id, blob: file, name: file.name, type: file.type || "application/octet-stream" });
  state.addons.push(record);
  const profile = getActiveProfile();
  if (profile && !profile.addonIds.includes(id)) profile.addonIds.push(id);
  saveState();
}

async function handleSelectedFiles(files) {
  for (const file of Array.from(files)) {
    try {
      await addAddonFile(file);
      showToast(`เพิ่ม ${file.name} แล้ว${state.addons.at(-1)?.check === "missing" ? " — ไม่พบ manifest.json" : ""}`);
    } catch (error) {
      showToast(error.message || "เพิ่มไฟล์ไม่สำเร็จ", true);
    }
  }
  renderAll();
}

async function addAddonFromUrl(url) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error("รองรับเฉพาะลิงก์ HTTP หรือ HTTPS");
  const nameFromPath = decodeURIComponent(parsed.pathname.split("/").pop() || "");
  if (!getExtension(nameFromPath)) throw new Error("URL ต้องชี้ไปยังไฟล์ที่ลงท้ายด้วย .mcpack หรือ .mcaddon");
  const response = await fetch(parsed.href);
  if (!response.ok) throw new Error(`ดาวน์โหลดไม่สำเร็จ (HTTP ${response.status})`);
  const blob = await response.blob();
  const file = new File([blob], nameFromPath, { type: blob.type || "application/octet-stream" });
  await addAddonFile(file);
  renderAll();
  showToast(`ดาวน์โหลดและเพิ่ม ${nameFromPath} แล้ว`);
}

async function shareAddon(id) {
  const metadata = state.addons.find((addon) => addon.id === id);
  const stored = await fileStore("get", id);
  if (!metadata || !stored?.blob) throw new Error("ไม่พบไฟล์แพ็กในอุปกรณ์ กรุณาเพิ่มไฟล์อีกครั้ง");
  const file = new File([stored.blob], metadata.name, { type: stored.type || "application/octet-stream" });
  if (navigator.canShare?.({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({ files: [file], title: `เปิด ${metadata.name} ด้วย Minecraft` });
      showToast("ส่งไฟล์ไปยังแอปที่เลือกแล้ว หากเป็น Minecraft ให้ยืนยันการนำเข้าในเกม");
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
      showToast(`แชร์ไฟล์ไม่ได้: ${error.message} — กำลังดาวน์โหลดแทน`, true);
    }
  }
  const objectUrl = URL.createObjectURL(stored.blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = metadata.name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  showToast("ดาวน์โหลดแพ็กแล้ว: เปิดไฟล์จาก Downloads หรือตัวจัดการไฟล์ แล้วเลือก Minecraft");
}

function downloadJson() {
  const payload = {
    format: "mcbe-launcher-settings",
    version: 1,
    exportedAt: new Date().toISOString(),
    profiles: state.profiles,
    activeProfileId: state.activeProfileId,
    addons: state.addons
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "mcbe-launcher-settings.json";
  anchor.click();
  URL.revokeObjectURL(url);
  showToast("ส่งออกการตั้งค่า JSON แล้ว (ไม่รวมไฟล์ Add-on)");
}

function validateImport(data) {
  if (!data || data.format !== "mcbe-launcher-settings" || !Array.isArray(data.profiles) || !Array.isArray(data.addons)) {
    throw new Error("ไฟล์ไม่ใช่ไฟล์ตั้งค่าของ MCBE Launcher");
  }
  const ids = new Set();
  const profiles = data.profiles.map((item) => {
    if (!item || typeof item.name !== "string" || !item.name.trim()) throw new Error("พบโปรไฟล์ที่ไม่มีชื่อ");
    const id = String(item.id || makeId());
    if (ids.has(id)) throw new Error("พบ ID โปรไฟล์ซ้ำในไฟล์");
    ids.add(id);
    return { id, name: item.name.trim().slice(0, 48), version: String(item.version || "").slice(0, 32), tag: String(item.tag || "").slice(0, 24), addonIds: Array.isArray(item.addonIds) ? item.addonIds.map(String) : [] };
  });
  const addons = data.addons.map((item) => {
    if (!item || typeof item.name !== "string" || !getExtension(item.name)) throw new Error("ไฟล์มีข้อมูล Add-on ที่ไม่รองรับ");
    return {
      id: String(item.id || makeId()), name: item.name, size: Number(item.size) || 0,
      type: getExtension(item.name), addedAt: String(item.addedAt || new Date().toISOString()),
      check: String(item.check || "unchecked"), manifestCount: Number(item.manifestCount) || 0,
      manifestPaths: Array.isArray(item.manifestPaths) ? item.manifestPaths.map(String) : [],
      embeddedPackCount: Number(item.embeddedPackCount) || 0
    };
  });
  const addonIds = new Set(addons.map((addon) => addon.id));
  profiles.forEach((profile) => { profile.addonIds = profile.addonIds.filter((id) => addonIds.has(id)); });
  const activeProfileId = profiles.some((profile) => profile.id === data.activeProfileId) ? data.activeProfileId : (profiles[0]?.id || "");
  return { profiles, addons, activeProfileId };
}

function openProfileDialog(profile = null) {
  byId("profile-form").reset();
  byId("profile-dialog-title").textContent = profile ? "แก้ไขโปรไฟล์" : "สร้างโปรไฟล์";
  byId("profile-id").value = profile?.id || "";
  byId("profile-name").value = profile?.name || "";
  byId("profile-version").value = profile?.version || "";
  byId("profile-tag").value = profile?.tag || "";
  byId("profile-dialog").showModal();
}

function navigate(pageName) {
  document.querySelectorAll(".page").forEach((page) => page.classList.toggle("active", page.id === `page-${pageName}`));
  document.querySelectorAll(".nav-link").forEach((button) => button.classList.toggle("active", button.dataset.page === pageName));
  const labels = { home: "ภาพรวม", profiles: "โปรไฟล์", addons: "Add-on", guide: "วิธีใช้งาน" };
  byId("page-title").textContent = labels[pageName] || labels.home;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openMinecraft() {
  if (!/android/i.test(navigator.userAgent)) {
    showToast("เปิด Minecraft ได้จากอุปกรณ์ที่ติดตั้งเกมและรองรับ minecraft://");
    return;
  }
  window.location.href = "minecraft://";
  window.setTimeout(() => showToast("หากเกมไม่เปิด ให้ตรวจสอบการติดตั้ง Minecraft Bedrock บนอุปกรณ์"), 1500);
}

function registerEvents() {
  document.querySelectorAll("[data-page]").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.page)));
  document.addEventListener("click", (event) => {
    const goto = event.target.closest("[data-goto]");
    if (goto) navigate(goto.dataset.goto);
  });
  byId("new-profile-button").addEventListener("click", () => openProfileDialog());
  byId("profile-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const id = byId("profile-id").value;
    const existing = state.profiles.find((profile) => profile.id === id);
    const name = byId("profile-name").value.trim();
    const data = { id: id || makeId(), name, version: byId("profile-version").value.trim(), tag: byId("profile-tag").value.trim(), addonIds: existing?.addonIds || [] };
    if (!name) return;
    if (existing) Object.assign(existing, data);
    else { state.profiles.push(data); state.activeProfileId = data.id; }
    saveState();
    byId("profile-dialog").close();
    renderAll();
  });
  byId("profile-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const profile = state.profiles.find((item) => item.id === button.dataset.id);
    if (!profile) return;
    if (button.dataset.action === "activate-profile") state.activeProfileId = profile.id;
    if (button.dataset.action === "edit-profile") return openProfileDialog(profile);
    if (button.dataset.action === "delete-profile") {
      if (!window.confirm(`ลบโปรไฟล์ “${profile.name}” หรือไม่?`)) return;
      state.profiles = state.profiles.filter((item) => item.id !== profile.id);
      if (state.activeProfileId === profile.id) state.activeProfileId = state.profiles[0]?.id || "";
    }
    saveState();
    renderAll();
  });
  byId("addon-files").addEventListener("change", (event) => { handleSelectedFiles(event.target.files); event.target.value = ""; });
  byId("add-addon-button").addEventListener("click", () => byId("addon-files").click());
  byId("browse-addons").addEventListener("click", () => byId("addon-files").click());
  byId("drop-zone").addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); byId("addon-files").click(); }
  });
  const dropZone = byId("drop-zone");
  ["dragenter", "dragover"].forEach((type) => dropZone.addEventListener(type, (event) => { event.preventDefault(); dropZone.classList.add("dragover"); }));
  ["dragleave", "drop"].forEach((type) => dropZone.addEventListener(type, (event) => { event.preventDefault(); dropZone.classList.remove("dragover"); }));
  dropZone.addEventListener("drop", (event) => handleSelectedFiles(event.dataTransfer.files));
  byId("addon-search").addEventListener("input", renderAddons);
  byId("addon-list").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const { action, id } = button.dataset;
    const addon = state.addons.find((item) => item.id === id);
    if (!addon) return;
    try {
      if (action === "share-addon") await shareAddon(id);
      if (action === "toggle-addon") {
        const profile = getActiveProfile();
        if (!profile) { showToast("สร้างโปรไฟล์ก่อนเพิ่ม Add-on", true); return; }
        profile.addonIds = profile.addonIds.includes(id) ? profile.addonIds.filter((value) => value !== id) : [...profile.addonIds, id];
        saveState();
        renderAll();
      }
      if (action === "delete-addon") {
        if (!window.confirm(`ลบ ${addon.name} และไฟล์ที่เก็บไว้หรือไม่?`)) return;
        await fileStore("delete", id);
        state.addons = state.addons.filter((item) => item.id !== id);
        state.profiles.forEach((profile) => { profile.addonIds = profile.addonIds.filter((value) => value !== id); });
        saveState();
        renderAll();
      }
    } catch (error) {
      showToast(error.message || "ดำเนินการกับ Add-on ไม่สำเร็จ", true);
    }
  });
  byId("export-button").addEventListener("click", downloadJson);
  byId("backup-export-button").addEventListener("click", downloadJson);
  byId("import-button").addEventListener("click", () => byId("import-file").click());
  byId("import-file").addEventListener("change", async (event) => {
    const [file] = event.target.files;
    event.target.value = "";
    if (!file) return;
    try {
      const imported = validateImport(JSON.parse(await file.text()));
      if (!window.confirm("นำเข้าการตั้งค่าจะเขียนทับโปรไฟล์และรายการ Add-on ปัจจุบัน (ไฟล์แพ็กจริงจะไม่ถูกลบ) ดำเนินการหรือไม่?")) return;
      state = imported;
      saveState();
      renderAll();
      showToast("นำเข้าการตั้งค่าแล้ว เพิ่มไฟล์ Add-on ใหม่เพื่อให้ส่งเข้าเกมได้");
    } catch (error) {
      showToast(error.message || "อ่านไฟล์ JSON ไม่สำเร็จ", true);
    }
  });
  byId("play-button").addEventListener("click", openMinecraft);
  byId("url-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = event.submitter;
    button.disabled = true;
    try {
      await addAddonFromUrl(byId("addon-url").value.trim());
      byId("url-dialog").close();
      byId("url-form").reset();
    } catch (error) {
      showToast(error.message || "เพิ่มจาก URL ไม่สำเร็จ", true);
    } finally {
      button.disabled = false;
    }
  });
  document.querySelectorAll("[data-close-dialog]").forEach((button) => button.addEventListener("click", () => button.closest("dialog").close()));
  document.querySelectorAll(".page-intro").forEach((intro) => {
    if (intro.closest("#page-addons")) {
      const urlButton = document.createElement("button");
      urlButton.className = "button button-secondary";
      urlButton.type = "button";
      urlButton.textContent = "เพิ่มจาก URL";
      urlButton.addEventListener("click", () => byId("url-dialog").showModal());
      intro.append(urlButton);
    }
  });
}

function initialize() {
  byId("platform-label").textContent = /android/i.test(navigator.userAgent) ? "ANDROID READY" : "WEB APP";
  state = readState();
  if (!state.profiles.some((profile) => profile.id === state.activeProfileId)) state.activeProfileId = state.profiles[0]?.id || "";
  saveState();
  registerEvents();
  renderAll();
}

try {
  initialize();
} catch (error) {
  console.error("Launcher initialization failed:", error);
  showToast(`เริ่มต้น Launcher ไม่สำเร็จ: ${error.message}`, true);
}
