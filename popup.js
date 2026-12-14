// popup.js - v6.0 - SOURCE OF TRUTH in this Doc, BUT Chrome MV3 runs only the LOCAL file
// Local file: Desktop\LinaLoader\popup.js - MUST be synced from this Doc, Doc edits alone do NOT appear in popup
// Sync = 1 PowerShell command (fetch Doc export -> overwrite local popup.js) + Reload extension in chrome://extensions
// This file IS a remote control. Bot logic stays in Docs via background.js loader.
async function initPopup() {
try {
const serverInput = document.getElementById("serverUrl");
const list = document.getElementById("villagesList");
const speedSlider = document.getElementById("speedSlider");
const speedValue = document.getElementById("speedValue");
const speedDesc = document.getElementById("speedDesc");
const speedHint = document.getElementById("speedHint");
console.log("[Popup] initPopup started");
if (!serverInput || !list || !speedSlider) { console.error("[Popup] Missing DOM elements"); return; }
const SPEED_DESCS = { 1: "خیلی کند", 2: "کند", 3: "نسبتا کند", 4: "کمی کند", 5: "متعادل پایین", 6: "متعادل", 7: "متعادل بالا (پیش فرض)", 8: "سریع", 9: "خیلی سریع", 10: "حداکثر", 11: "فوق سریع", 12: "دیوانه", 13: "حالت هجومی", 14: "انفجاری", 15: "حداکثر مطلق" };
function speedMultiplier(speed) { return Math.max(0.001, Math.pow(1.8, 5 - speed)); }
function updateSpeedUI(val) { if (speedValue) speedValue.textContent = val; if (speedDesc) speedDesc.textContent = SPEED_DESCS[val] || "-"; if (speedHint) speedHint.textContent = "تاخیرها × " + speedMultiplier(val).toFixed(3); speedSlider.style.setProperty("--speed-progress", ((val - 1) / 14 * 100) + "%"); }
const stored = await chrome.storage.local.get(["serverUrl", "villages", "botSpeed"]);
if (stored.serverUrl) serverInput.value = stored.serverUrl;
const initialSpeed = (typeof stored.botSpeed === "number" && stored.botSpeed >= 1 && stored.botSpeed <= 15) ? stored.botSpeed : 7;
speedSlider.value = initialSpeed;
updateSpeedUI(initialSpeed);
await renderVillages(stored.villages || []);
let _speedWriteTimer = null;
speedSlider.addEventListener("input", () => {
const val = parseInt(speedSlider.value);
updateSpeedUI(val);
console.log("[Popup] slider input: " + val);
clearTimeout(_speedWriteTimer);
_speedWriteTimer = setTimeout(async () => {
try { await chrome.storage.local.set({ botSpeed: val }); }
catch (e) { console.error("[Popup] speed save error:", e); }
}, 200);
});
speedSlider.addEventListener("change", async () => {
clearTimeout(_speedWriteTimer);
const val = parseInt(speedSlider.value);
try {
await chrome.storage.local.set({ botSpeed: val });
console.log("[Popup] slider change saved: " + val);
} catch (e) {
console.error("[Popup] speed save error:", e);
}
});
async function renderVillages(vs) {
list.innerHTML = "";
if (!vs || !vs.length) { list.innerHTML = "<div style='text-align:center;color:#777;padding:8px'>هنوز دهکده ای ذخیره نشده</div>"; return; }
vs.forEach(v => {
const card = document.createElement("div");
card.className = "villageCard";
card.dataset.id = v.id;
const isDorf1 = v.dorf1 !== false;
const isDorf2 = v.dorf2 !== false;
const isCapital = v.capital === true;
const curPattern = v.pattern || "capital";
card.innerHTML = "<b>" + v.name + "</b><span class='id'>ID: " + v.id + "</span><div style='display:flex;gap:8px;margin-top:8px;justify-content:center;font-size:11px;'><label><input type='checkbox' class='village-check-dorf1' " + (isDorf1 ? "checked" : "") + "> منابع</label><label><input type='checkbox' class='village-check-dorf2' " + (isDorf2 ? "checked" : "") + "> ساختمان ها</label><label><input type='checkbox' class='village-check-capital' " + (isCapital ? "checked" : "") + "> پایتخت</label></div><div style='display:flex;gap:6px;margin-top:8px;justify-content:center;align-items:center;font-size:11px;'><span>الگو:</span><select class='village-pattern' style='font-size:11px;padding:2px 4px;'><option value='capital' " + (curPattern==="capital"?"selected":"") + ">🏛️ پایتخت</option><option value='defensive' " + (curPattern==="defensive"?"selected":"") + ">🛡️ دفاعی</option><option value='offensive' " + (curPattern==="offensive"?"selected":"") + ">⚔️ هجومی</option></select></div>";
list.appendChild(card);
const chkDorf1 = card.querySelector(".village-check-dorf1");
const chkDorf2 = card.querySelector(".village-check-dorf2");
const chkCapital = card.querySelector(".village-check-capital");
const chkPattern = card.querySelector(".village-pattern");
async function saveSettings() {
const id = card.dataset.id;
const newSettings = { dorf1: chkDorf1.checked, dorf2: chkDorf2.checked, capital: chkCapital.checked, pattern: chkPattern ? chkPattern.value : "capital" };
try { const s = await chrome.storage.local.get(["villages"]); if (s.villages) { const updated = s.villages.map(x => String(x.id) === String(id) ? { ...x, ...newSettings } : x); await chrome.storage.local.set({ villages: updated }); } } catch (e) {}
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
if (!tabs.length) return;
chrome.scripting.executeScript({ target: { tabId: tabs[0].id }, world: "MAIN", func: (villageId, settingsData) => { try { const key = "lina_village_settings"; const cur = JSON.parse(localStorage.getItem(key) || "{}"); cur[villageId] = { ...(cur[villageId] || {}), ...settingsData }; localStorage.setItem(key, JSON.stringify(cur)); const pk = "lina_village_pattern"; const pm = JSON.parse(localStorage.getItem(pk) || "{}"); pm[villageId] = settingsData.pattern || "capital"; localStorage.setItem(pk, JSON.stringify(pm)); } catch (e) {} }, args: [id, newSettings] });
});
}
chkDorf1.addEventListener("change", saveSettings);
chkDorf2.addEventListener("change", saveSettings);
chkCapital.addEventListener("change", saveSettings);
if (chkPattern) chkPattern.addEventListener("change", saveSettings);
});
}
const btnSave = document.getElementById("saveServer");
if (btnSave) btnSave.addEventListener("click", () => { console.log("[Popup] saveServer clicked"); const val = serverInput.value.trim(); if (!val) return alert("آدرس سرور را وارد کنید."); chrome.storage.local.set({ serverUrl: val }); });
const btnRefresh = document.getElementById("refresh");
if (btnRefresh) btnRefresh.addEventListener("click", async () => {
console.log("[Popup] refresh clicked");
try {
const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
if (!tabs.length) return;
const results = await chrome.scripting.executeScript({ target: { tabId: tabs[0].id }, world: "MAIN", func: () => { try { if (window.CombinedBot && window.CombinedBot.refreshVillages) { const f = window.CombinedBot.refreshVillages(); if (f && f.length) return f; } if (window.CombinedBot && window.CombinedBot.getState) { const st = window.CombinedBot.getState(); if (st && st.villages && st.villages.length) return st.villages; } const raw = localStorage.getItem("combined_cycle_state"); if (raw) { const s = JSON.parse(raw); if (s && s.villages && s.villages.length) return s.villages; } return []; } catch (e) { return []; } } });
const fresh = results && results[0] && results[0].result ? results[0].result : [];
console.log("[Popup] refresh result: " + fresh.length);
if (fresh && fresh.length) { const old = await chrome.storage.local.get(["villages"]); const oldMap = {}; (old.villages||[]).forEach(x=>{ if(x.pattern) oldMap[String(x.id)] = x.pattern; }); const merged = fresh.map(v=>({ ...v, pattern: v.pattern || oldMap[String(v.id)] || "capital" })); await chrome.storage.local.set({ villages: merged }); await renderVillages(merged); }
else { const s = await chrome.storage.local.get(["villages"]); await renderVillages(s.villages || []); }
} catch (e) { console.error("[Popup] refresh error: " + e.message); }
});
const btnStart = document.getElementById("start");
if (btnStart) btnStart.addEventListener("click", () => {
console.log("[Popup] start clicked");
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
if (!tabs.length) return;
chrome.scripting.executeScript({ target: { tabId: tabs[0].id }, world: "MAIN", func: () => { localStorage.removeItem("lina_manual_stop"); localStorage.removeItem("lina_stop_now"); if (window.CombinedBot && window.CombinedBot.startCycle) { window.CombinedBot.startCycle(); return "started"; } return "no-bot"; } }).then(r => { console.log("[Popup] start result: " + (r && r[0] && r[0].result)); });
});
});
const btnStop = document.getElementById("stop");
if (btnStop) btnStop.addEventListener("click", () => {
console.log("[Popup] stop clicked");
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
if (!tabs.length) return;
chrome.scripting.executeScript({ target: { tabId: tabs[0].id }, world: "MAIN", func: () => { if (window.CombinedBot && window.CombinedBot.stopCycle) { window.CombinedBot.stopCycle(); return "stopped"; } localStorage.setItem("lina_manual_stop", "1"); localStorage.setItem("lina_stop_now", "1"); return "fallback-stop"; } }).then(r => { console.log("[Popup] stop result: " + (r && r[0] && r[0].result)); });
});
});
const farmListToggle = document.getElementById("farmListToggle");
const farmListStatus = document.getElementById("farmListStatus");
const farmListNextRun = document.getElementById("farmListNextRun");
const farmListMin = document.getElementById("farmListMin");
const farmListMax = document.getElementById("farmListMax");
const farmListRunNowBtn = document.getElementById("farmListRunNowBtn");
const farmNatarUrl = document.getElementById("farmNatarUrl");
const farmNatarInjectBtn = document.getElementById("farmNatarInjectBtn");
async function loadFarmListSettings() { try { const cfg = await chrome.storage.local.get(["farmListEnabled", "farmListMinMin", "farmListMaxMin", "farmNatarUrl"]); if (farmListToggle) farmListToggle.checked = !!cfg.farmListEnabled; if (farmListStatus) farmListStatus.textContent = cfg.farmListEnabled ? "فعال" : "غیرفعال"; if (farmListMin) farmListMin.value = cfg.farmListMinMin || 2; if (farmListMax) farmListMax.value = cfg.farmListMaxMin || 3; if (farmNatarUrl) farmNatarUrl.value = cfg.farmNatarUrl || ""; } catch (e) { console.error("[Popup] farm list settings error:", e); } }
function getFarmListRange() {
const min = Math.min(60, Math.max(1, Number.parseInt(farmListMin?.value, 10) || 2));
const max = Math.min(60, Math.max(min, Number.parseInt(farmListMax?.value, 10) || 3));
if (farmListMin) farmListMin.value = min;
if (farmListMax) farmListMax.value = max;
return { min, max };
}
async function saveFarmListSettings() {
const { min, max } = getFarmListRange();
const enabled = !!farmListToggle?.checked;
try {
await chrome.storage.local.set({
farmListEnabled: enabled,
farmListMinMin: min,
farmListMaxMin: max
});
if (farmListStatus) farmListStatus.textContent = enabled ? "فعال" : "غیرفعال";
} catch (e) {
console.error("[Popup] farm list settings save error:", e);
if (farmListStatus) farmListStatus.textContent = "خطا در ذخیره";
throw e;
}
}
if (farmListToggle) farmListToggle.addEventListener("change", saveFarmListSettings);
for (const input of [farmListMin, farmListMax]) {
if (!input) continue;
input.addEventListener("focus", () => input.select());
input.addEventListener("change", () => {
saveFarmListSettings().catch(() => {});
});
}
if (farmNatarUrl) farmNatarUrl.addEventListener("change", async () => {
try {
await chrome.storage.local.set({ farmNatarUrl: farmNatarUrl.value.trim() });
} catch (e) {
console.error("[Popup] Natar farm URL save error:", e);
}
});
if (farmNatarInjectBtn) farmNatarInjectBtn.addEventListener("click", async () => {
const profileUrl = farmNatarUrl?.value.trim();
if (!profileUrl) return alert("اول آدرس صفحه ناتارهای فارم را وارد کنید.");
try {
const parsedProfileUrl = new URL(profileUrl);
const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
if (!tabs[0]?.id || !tabs[0].url) throw new Error("صفحه‌ی بازی باز نیست.");
if (new URL(tabs[0].url).origin !== parsedProfileUrl.origin) {
throw new Error("آدرس پروفایل ناتار باید روی همان سرورِ صفحه‌ی بازی باشد.");
}
if (!confirm("هدف‌های قبلیِ لیست‌های فارم پاک می‌شوند و فارم‌های صفحه‌ی ناتار از نو اضافه می‌شوند. ادامه می‌دهید؟")) return;
await chrome.storage.local.set({ farmNatarUrl: profileUrl });
const result = await chrome.scripting.executeScript({
target: { tabId: tabs[0].id },
world: "MAIN",
args: [profileUrl],
func: (url) => {
localStorage.setItem("lina_farmlist_inject_requested", "1");
localStorage.setItem("lina_farmlist_inject_url", url);
localStorage.setItem("lina_farmlist_inject_prev_url", location.href);
window.location.href = "/build.php?tt=99&id=39";
return true;
}
});
console.log("[Popup] Natar farm injection requested:", result[0]?.result);
} catch (e) {
console.error("[Popup] Natar farm injection error:", e);
alert("تزریق شروع نشد: " + e.message);
}
});
if (farmListRunNowBtn) farmListRunNowBtn.addEventListener("click", async () => { console.log("[Popup] farmListRunNow clicked"); try { await saveFarmListSettings(); const tabs = await chrome.tabs.query({ active: true, currentWindow: true }); if (!tabs.length) return; const r = await chrome.scripting.executeScript({ target: { tabId: tabs[0].id }, world: "MAIN", func: () => { localStorage.setItem("lina_farmlist_force_run", "1"); localStorage.removeItem("lina_manual_stop"); localStorage.removeItem("lina_stop_now"); if (window.CombinedBot && window.CombinedBot.startCycle) { window.CombinedBot.startCycle(); return true; } return false; } }); console.log("[Popup] farm list start result:", r[0]?.result); } catch (e) { console.error("[Popup] farm list start error:", e); } });
await loadFarmListSettings();
console.log("[Popup] initPopup done - buttons wired");
} catch (e) { console.error("[Popup] initPopup error: " + e.message); }
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initPopup);
else initPopup();