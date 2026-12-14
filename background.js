// Lina LOCAL background v5.2 - ربات از فایل‌های لوکال میاد، دیگه درایو لازم نیست
console.log("[LinaLoader] LOCAL v5.2 alive - bot files are local in YYYY");
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.cmd === "ping") { sendResponse({ ok: true, v: "5.2-local" }); return false; }
  return false;
});
