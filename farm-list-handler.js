// farm-list-handler.js - Farm List auto-start executor (v1.1)
// Improved button detection based on exact HTML structure
console.log("🚜 [farm-list-handler.js] Loaded (v1.1)");


(() => {
  if (window.__FARMLIST_HANDLER_LOADED__) return;
  window.__FARMLIST_HANDLER_LOADED__ = true;


  const params = new URLSearchParams(location.search);
  const isFarmListPage = location.pathname.includes("/build.php") && params.get("tt") === "99";
  if (!isFarmListPage) return;


  if (localStorage.getItem("lina_paused_for_farmlist") !== "1") {
    console.log("[FarmList] Not triggered by bot — ignoring");
    return;
  }


  console.log("[FarmList] 🎯 Activated on farm list page:", location.href);
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));


  async function scheduleNextRun() {
    try {
      const cfg = await chrome.storage?.local?.get?.(["farmListMinMin", "farmListMaxMin"]);
      const min = Number(cfg?.farmListMinMin) || 2;
      const max = Number(cfg?.farmListMaxMin) || 3;
      const next = Date.now() + (min + Math.random() * (max - min)) * 60000;
      localStorage.setItem("lina_farmlist_next_run", next.toString());
      console.log("[FarmList] Next run at", new Date(next).toLocaleTimeString());
    } catch (e) {
      localStorage.setItem("lina_farmlist_next_run", (Date.now() + 3 * 60000).toString());
    }
  }


  async function restoreAndReturn() {
    localStorage.removeItem("lina_farmlist_just_clicked");
    localStorage.removeItem("lina_paused_for_farmlist");
    localStorage.removeItem("lina_farmlist_attempts");
    localStorage.setItem("lina_farmlist_last_run", Date.now().toString());
    await scheduleNextRun();


    if (localStorage.getItem("lina_manual_stop") !== "1") {
      localStorage.setItem("combined_cycle_active", "1");
      localStorage.removeItem("lina_stop_now");
    }


    const prevUrl = localStorage.getItem("lina_farmlist_prev_url") || (location.hostname.includes("ttwars") ? "/resources" : "/dorf1.php");
    localStorage.removeItem("lina_farmlist_prev_url");
    console.log("[FarmList] Returning to", prevUrl);
    window.location.href = prevUrl;
  }


  // پیدا کردن دقیق دکمه Start all farm lists
  function findStartAllButton() {
    // ۱. دقیق‌ترین سلکتور بر اساس HTML واقعی
    let btn = document.querySelector('button.startAllFarmLists');
    if (btn && !btn.disabled) {
      console.log("[FarmList] Found by .startAllFarmLists");
      return btn;
    }


    // ۲. سلکتورهای ترکیبی کلاس
    const selectors = [
      'button.textButtonV2.startAllFarmLists',
      'button.buttonFramed.startAllFarmLists',
      'button.green.startAllFarmLists',
      'button[class*="startAllFarmLists"]',
      'button[class*="startAllFarmList"]',
      '.startAllFarmLists',
      'button.textButtonV2.buttonFramed.green'
    ];
    for (const sel of selectors) {
      btn = document.querySelector(sel);
      if (btn && !btn.disabled) {
        const txt = (btn.textContent || "").trim().toLowerCase();
        if (txt.includes("start all") || txt.includes("farm list") || 
            txt.includes("شروع همه") || txt.includes("شروع تمام") || txt.includes("فارم")) {
          console.log("[FarmList] Found by selector:", sel);
          return btn;
        }
      }
    }


    // ۳. جستجوی متنی روی همه دکمه‌ها
    const allButtons = Array.from(document.querySelectorAll("button, a, div[role='button']"));
    for (const b of allButtons) {
      if (b.disabled || b.classList.contains("disabled")) continue;
      const t = (b.textContent || "").trim().toLowerCase();
      if (
        t === "start all farm lists" ||
        t.includes("start all farm") ||
        t === "start all" ||
        t.includes("شروع همه") ||
        t.includes("شروع تمام") ||
        t.includes("شروع همه لیست") ||
        (t.includes("start") && t.includes("farm"))
      ) {
        console.log("[FarmList] Found by text:", t.substring(0, 40));
        return b;
      }
    }


    // ۴. اگر متن داخل div داخل دکمه باشه
    const innerDivs = document.querySelectorAll("button div, a div");
    for (const div of innerDivs) {
      const t = (div.textContent || "").trim().toLowerCase();
      if (t.includes("start all farm") || t === "start all farm lists" || t.includes("شروع همه")) {
        const parentBtn = div.closest("button, a");
        if (parentBtn && !parentBtn.disabled) {
          console.log("[FarmList] Found via inner div text");
          return parentBtn;
        }
      }
    }


    return null;
  }


  (async () => {
    await sleep(800);


    if (localStorage.getItem("lina_farmlist_just_clicked") === "1") {
      console.log("[FarmList] ✅ Already clicked — returning");
      await restoreAndReturn();
      return;
    }


    const attempts = parseInt(localStorage.getItem("lina_farmlist_attempts") || "0");
    if (attempts >= 4) {
      console.log("[FarmList] ⚠️ Too many attempts — giving up");
      await restoreAndReturn();
      return;
    }
    localStorage.setItem("lina_farmlist_attempts", (attempts + 1).toString());


    let startBtn = null;
    // تا حدود ۵ ثانیه صبر کن
    for (let i = 0; i < 25; i++) {
      startBtn = findStartAllButton();
      if (startBtn) break;
      if (i % 5 === 0) console.log(`[FarmList] Waiting for button... (${i * 200}ms)`);
      await sleep(200);
    }


    if (!startBtn) {
      console.log("[FarmList] ⚠️ Start button not found after waiting — returning");
      console.log("[FarmList] Available buttons:", 
        Array.from(document.querySelectorAll("button")).map(b => ({
          class: b.className,
          text: (b.textContent || "").trim().substring(0, 50),
          disabled: b.disabled
        }))
      );
      await restoreAndReturn();
      return;
    }


    if (startBtn.disabled) {
      console.log("[FarmList] ⚠️ Start button is disabled — returning");
      await restoreAndReturn();
      return;
    }


    console.log("[FarmList] 🚀 Clicking Start all farm lists");
    console.log("[FarmList] Button classes:", startBtn.className);
    console.log("[FarmList] Button text:", (startBtn.textContent || "").trim());


    localStorage.setItem("lina_farmlist_just_clicked", "1");


    try {
      startBtn.scrollIntoView({ behavior: "instant", block: "center" });
      await sleep(250);


      // کلیک معمولی
      startBtn.click();


      // کلیک با event واقعی (بعضی سرورها بهتر جواب می‌دن)
      startBtn.dispatchEvent(new MouseEvent("click", { 
        bubbles: true, 
        cancelable: true, 
        view: window 
      }));


      await sleep(2200);
    } catch (e) {
      console.error("[FarmList] Click error:", e);
    }


    await restoreAndReturn();
  })();
})();