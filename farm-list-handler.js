// farm-list-handler.js - Farm List auto-start executor (v1.1)
// Improved button detection based on exact HTML structure
console.log("🚜 [farm-list-handler.js] Loaded (v1.1)");


(() => {
  if (window.__FARMLIST_HANDLER_LOADED__) return;
  window.__FARMLIST_HANDLER_LOADED__ = true;

  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  const params = new URLSearchParams(location.search);
  const isFarmListPage = location.pathname.includes("/build.php") && params.get("tt") === "99";
  const isInjectionRequested = localStorage.getItem("lina_farmlist_inject_requested") === "1";
  const requestedProfileUrl = new URL(
    localStorage.getItem("lina_farmlist_inject_url") || "",
    location.origin
  );

  if (
    isInjectionRequested &&
    !isFarmListPage &&
    location.origin === requestedProfileUrl.origin &&
    location.pathname === requestedProfileUrl.pathname
  ) {
    runNatarProfileExtraction();
    return;
  }

  if (!isFarmListPage) return;

  if (isInjectionRequested) {
    localStorage.removeItem("lina_farmlist_inject_requested");
    runNatarInjection();
    return;
  }

  if (localStorage.getItem("lina_paused_for_farmlist") !== "1") {
    console.log("[FarmList] Not triggered by bot — ignoring");
    return;
  }


  console.log("[FarmList] 🎯 Activated on farm list page:", location.href);

  async function waitFor(getValue, timeoutMs = 10000, timeoutMessage = "Timed out waiting for the farm-list page.") {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const value = getValue();
      if (value) return value;
      await sleep(100);
    }
    throw new Error(timeoutMessage);
  }

  async function runNatarProfileExtraction() {
    try {
      const farms = await waitFor(() => {
        const found = extractNatarFarms(document);
        return found.length ? found : null;
      }, 20000, "Timed out waiting for Farm villages to render on the Natar profile.");
      localStorage.setItem("lina_console_natar_farms", JSON.stringify(farms));
      console.log(`[FarmList] Extracted ${farms.length} farms from the current Natar profile.`);
      window.location.href = "/build.php?tt=99&id=39";
    } catch (error) {
      const previousUrl = localStorage.getItem("lina_farmlist_inject_prev_url") || "/resources";
      localStorage.removeItem("lina_farmlist_inject_requested");
      localStorage.removeItem("lina_farmlist_inject_url");
      localStorage.removeItem("lina_farmlist_inject_prev_url");
      console.error("[FarmList] Could not extract the current Natar profile:", error);
      alert(`استخراج از صفحه ناتار انجام نشد: ${error.message}`);
      window.location.href = previousUrl;
    }
  }

  function extractNatarFarms(profile) {
    const farms = [];
    const seen = new Set();
    for (const row of profile.querySelectorAll("tr")) {
      const text = (row.textContent || "")
        .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "")
        .replace(/\u2212/g, "-")
        .replace(/\s+/g, " ")
        .trim();
      const name = text.match(/\bFarm\s*[-–—]\s*\d+\b/i)?.[0];
      const coords = text.match(/\(\s*(-?\d+)\s*\|\s*(-?\d+)\s*\)/);
      if (!name || !coords) continue;
      const key = `${coords[1]}|${coords[2]}`;
      if (seen.has(key)) continue;
      seen.add(key);
      farms.push({ name, x: coords[1], y: coords[2] });
    }
    return farms;
  }

  function parseNatarFarms(html) {
    const profile = new DOMParser().parseFromString(html, "text/html");
    const farms = extractNatarFarms(profile);
    if (!farms.length) throw new Error("No Farm villages with coordinates were found on the Natar profile.");
    return farms;
  }

  function getFarmLists() {
    return Array.from(document.querySelectorAll("#rallyPointFarmList .farmListWrapper"))
      .map((wrapper) => {
        const drag = wrapper.querySelector(".farmListHeader .dragAndDrop[data-list]");
        const id = drag?.getAttribute("data-list");
        const name = wrapper.querySelector(".farmListName .name")?.textContent.trim();
        if (!id || !name) return null;
        return { id, name };
      })
      .filter(Boolean);
  }

  function getFarmListWrapper(listId) {
    const drag = document.querySelector(`#rallyPointFarmList .dragAndDrop[data-list="${listId}"]`);
    return drag?.closest(".farmListWrapper") || null;
  }

  function getFarmTargetCount(wrapper) {
    const counter = wrapper.querySelector("td.addTarget")?.textContent
      .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "")
      .match(/(\d+)\s*\/\s*100/);
    return counter ? Number(counter[1]) : wrapper.querySelectorAll("tbody tr.slot").length;
  }

  async function expandFarmList(list) {
    const wrapper = getFarmListWrapper(list.id);
    if (!wrapper) throw new Error(`Could not find farm list "${list.name}".`);
    if (!wrapper.classList.contains("collapsed")) return;
    const toggle = wrapper.querySelector(".farmListHeader a.expandCollapse");
    if (!toggle) throw new Error(`Could not expand farm list "${list.name}".`);
    toggle.click();
    await waitFor(() => !getFarmListWrapper(list.id)?.classList.contains("collapsed"));
  }

  async function clearFarmList(list) {
    await expandFarmList(list);
    let wrapper = getFarmListWrapper(list.id);
    let rows = getFarmTargetCount(wrapper);
    if (!rows) return;
    await waitFor(() => {
      wrapper = getFarmListWrapper(list.id);
      return wrapper?.querySelectorAll("tbody tr.slot").length === rows;
    });

    const selectAll = wrapper.querySelector(`input[data-farm-list-id="${list.id}"][data-check-all="true"]`);
    if (!selectAll) throw new Error(`Could not select targets in "${list.name}".`);
    if (!selectAll.checked) selectAll.click();

    const menuButton = wrapper.querySelector(".farmListFooter .openContextMenu");
    if (!menuButton) throw new Error(`Could not open the target menu in "${list.name}".`);
    menuButton.click();
    const deleteButton = await waitFor(() =>
      document.querySelector('button.entry.delete[title="Delete selected target(s)"]')
    );
    deleteButton.click();

    const confirmButton = await new Promise((resolve) => {
      const started = Date.now();
      const check = () => {
        const dialog = document.querySelector(".dialogWrapper #dialogContent");
        const button = dialog && Array.from(dialog.querySelectorAll("button"))
          .find((candidate) => /^delete\b/i.test(candidate.textContent.trim()));
        if (button) return resolve(button);
        if (Date.now() - started >= 700) return resolve(null);
        setTimeout(check, 50);
      };
      check();
    });
    if (confirmButton) confirmButton.click();

    await waitFor(() => {
      wrapper = getFarmListWrapper(list.id);
      return wrapper && getFarmTargetCount(wrapper) === 0 &&
        wrapper.querySelectorAll("tbody tr.slot").length === 0;
    }, 15000);
    console.log(`[FarmList] Cleared ${list.name}`);
  }

  function getCachedNatarFarms() {
    const raw = localStorage.getItem("lina_console_natar_farms");
    if (!raw) return null;

    let farms;
    try {
      farms = JSON.parse(raw);
    } catch {
      throw new Error("Saved Natar farm data is invalid. Extract the profile again.");
    }

    if (!Array.isArray(farms) || !farms.length || farms.some((farm) =>
      !farm || typeof farm.name !== "string" ||
      !/^-?\d+$/.test(String(farm.x)) || !/^-?\d+$/.test(String(farm.y))
    )) {
      throw new Error("Saved Natar farm data is invalid. Extract the profile again.");
    }
    return farms;
  }

  async function runNatarInjection() {
    const previousUrl = localStorage.getItem("lina_farmlist_inject_prev_url") ||
      (location.hostname.includes("ttwars") ? "/resources" : "/dorf1.php");
    let injectedCount = 0;
    try {
      const profileUrl = new URL(localStorage.getItem("lina_farmlist_inject_url") || "", location.origin);
      if (profileUrl.origin !== location.origin) {
        throw new Error("The Natar profile must be on the current game server.");
      }

      let farms = getCachedNatarFarms();
      if (farms) {
        console.log(`[FarmList] Using ${farms.length} farms extracted from the rendered profile.`);
      } else {
        console.log("[FarmList] Fetching Natar profile:", profileUrl.href);
        const response = await fetch(profileUrl.href, { credentials: "same-origin" });
        if (!response.ok) throw new Error(`Natar profile request failed (${response.status}).`);
        farms = parseNatarFarms(await response.text());
      }
      const lists = await waitFor(() => {
        const farmLists = getFarmLists();
        return farmLists.length ? farmLists : null;
      }, 15000).catch(() => {
        throw new Error("No farm lists appeared on the page. Make sure the Farm List tab is open and try again.");
      });
      if (lists.length * 100 < farms.length) {
        throw new Error(`There are ${farms.length} farms but only ${lists.length} lists. Create at least ${Math.ceil(farms.length / 100)} lists, then retry.`);
      }

      console.log(`[FarmList] Found ${farms.length} farms and ${lists.length} lists.`);
      const slots = farms.map((farm, index) => {
        const list = lists[Math.floor(index / 100)];
        const listId = Number.parseInt(list.id, 10);
        if (!Number.isSafeInteger(listId) || listId <= 0) {
          throw new Error(`Invalid farm-list ID for "${list.name}".`);
        }
        return {
          listId,
          x: Number(farm.x),
          y: Number(farm.y),
          units: { t1: 10, t2: 0, t3: 0, t4: 0, t5: 0, t6: 0, t7: 0, t8: 0, t9: 0, t10: 0 },
          active: true,
          abandoned: false
        };
      });

      for (const list of lists) await clearFarmList(list);

      const apiUrl = new URL("/api/v1/farm-list/slot", location.origin).href;
      const batchSize = 20;
      const totalBatches = Math.ceil(slots.length / batchSize);
      for (let offset = 0; offset < slots.length; offset += batchSize) {
        const batch = slots.slice(offset, offset + batchSize);
        const response = await fetch(apiUrl, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ slots: batch }),
          credentials: "include"
        });
        if (!response.ok) {
          const details = await response.text().catch(() => "");
          throw new Error(`Farm-list API rejected batch ${Math.floor(offset / batchSize) + 1}/${totalBatches} (HTTP ${response.status})${details ? `: ${details.slice(0, 300)}` : ""}.`);
        }
        injectedCount += batch.length;
        console.log(`[FarmList] API batch ${Math.floor(offset / batchSize) + 1}/${totalBatches} added ${injectedCount}/${slots.length}`);
        if (offset + batchSize < slots.length) await sleep(1500);
      }
      localStorage.removeItem("lina_console_natar_farms");
      alert(`تزریق کامل شد: ${injectedCount} فارم در ${Math.ceil(injectedCount / 100)} لیست.`);
    } catch (error) {
      const details = error instanceof Error ? (error.message || error.stack || error.name) : String(error);
      console.error("[FarmList] Natar injection failed:", error);
      const progress = injectedCount ? ` (تا اینجا ${injectedCount} فارم ثبت شده)` : "";
      alert(`تزریق کامل نشد${progress}: ${details}`);
    } finally {
      localStorage.removeItem("lina_farmlist_inject_url");
      localStorage.removeItem("lina_farmlist_inject_prev_url");
      window.location.href = previousUrl;
    }
  }


  async function scheduleNextRun() {
    const min = Math.min(60, Math.max(1, Number(localStorage.getItem("lina_farmlist_min_min")) || 2));
    const max = Math.max(min, Math.min(60, Number(localStorage.getItem("lina_farmlist_max_min")) || 3));
    const next = Date.now() + (min + Math.random() * (max - min)) * 60000;
    localStorage.setItem("lina_farmlist_next_run", next.toString());
    console.log("[FarmList] Next run at", new Date(next).toLocaleTimeString());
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


      startBtn.click();
      await sleep(2200);
    } catch (e) {
      console.error("[FarmList] Click error:", e);
    }


    await restoreAndReturn();
  })();
})();