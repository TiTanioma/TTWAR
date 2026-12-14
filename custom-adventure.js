// Adventure handler v3.5 — Original polling + proper resume
console.log("🔥 [custom-adventure.js] Loaded");


(async () => {
    if (window.__ADVENTURE_HANDLER_LOADED__) return;
    window.__ADVENTURE_HANDLER_LOADED__ = true;


    const isAdventurePage =
        location.pathname === "/hero/adventures" ||
        (location.pathname === "/hero.php" && location.search.includes("t=3")) ||
        location.pathname.startsWith("/hero/");


    if (!isAdventurePage) return;


    const isPausedForAdventure = localStorage.getItem("lina_paused_for_adventure") === "1";
    const isManuallyStopped = localStorage.getItem("lina_manual_stop") === "1";


    if (isManuallyStopped && !isPausedForAdventure) {
        console.log("[Adventure] Bot manually stopped, ignoring.");
        return;
    }


    console.log("[Adventure] Handler started on", location.href);


    let SPEED_MULT = 1;
    try {
        const r = await chrome.storage?.local?.get?.(["botSpeed"]);
        if (r && typeof r.botSpeed === "number") {
            SPEED_MULT = Math.max(0.01, Math.pow(1.5, 5 - r.botSpeed));
            console.log("[Adventure] Speed init: mult=" + SPEED_MULT.toFixed(3));
        }
    } catch (e) {}


    // Live speed listener
    try {
        chrome.storage?.onChanged?.addListener?.((changes) => {
            if (typeof changes?.botSpeed?.newValue === "number") {
                SPEED_MULT = Math.max(0.01, Math.pow(1.5, 5 - changes.botSpeed.newValue));
                console.log("[Adventure] Speed updated → mult=" + SPEED_MULT.toFixed(3));
            }
        });
    } catch (e) {}


    const sleep = (ms) => new Promise(r => setTimeout(r, Math.max(15, Math.round(ms * SPEED_MULT))));


    let isExploreClicked = false;
    let checkCount = 0;
    let errorDismissCount = 0; // چند بار دیالوگ خطای بازی رو بستیم
    let triedExploreIdx = new Set(); // ایندکس دکمه‌های Explore که زدیم و خطا دادن - دوباره نمی‌زنیم


    // 🆕 بازگردانی مطمئن — همیشه ربات رو فعال می‌کنه
    function restoreBotState() {
        // احترام به توقف دستی: اگه کاربر خودش توقف زده، ماجراجویی حق نداره ربات رو دوباره روشن کنه
        if (localStorage.getItem("lina_manual_stop") === "1") { console.log("[Adventure] Manual stop active - NOT resuming bot"); localStorage.removeItem("lina_paused_for_adventure"); return; }
        localStorage.setItem("combined_cycle_active", "1");
        localStorage.removeItem("lina_stop_now");
        localStorage.removeItem("lina_paused_for_adventure");
        // اگه قبلاً cooldown آینده تنظیم شده (همه ماجراجویی‌ها خطا دادن)، دستش نزن
        const prevCheck = parseInt(localStorage.getItem("lina_adventure_last_check") || "0", 10);
        if (prevCheck <= Date.now()) localStorage.setItem("lina_adventure_last_check", Date.now().toString());
        console.log("[Adventure] ✅ Bot state restored (active)");
    }


    function returnToBase() {
        const prevUrl = localStorage.getItem("lina_previous_url") || (location.hostname.includes("ttwars") ? "/resources" : "/dorf1.php");
        console.log("[Adventure] Returning to base:", prevUrl);
        localStorage.removeItem("lina_previous_url");
        restoreBotState();
        window.location.href = prevUrl;
    }


    // FIX: دکمه تأیید ارسال قهرمان توی این سرور لزوماً "Continue" نیست - Send / Start / Begin / Go و فارسی‌هاش هم قبول می‌شن
    function findContinueButton() {
        const SEND_WORDS = ["continue", "send hero", "start adventure", "send", "start", "begin", "go", "ادامه", "ارسال", "فرستادن", "شروع", "اعزام", "بفرست"];
        const cands = Array.from(document.querySelectorAll('button, a'));
        for (const btn of cands) {
            if (btn.disabled || btn.classList.contains('disabled')) continue;
            if (String(btn.className || "").includes("gold")) continue;
            const t = (btn.textContent || "").trim().toLowerCase();
            if (/faster|%/.test(t)) continue;
            if (SEND_WORDS.some(w => w.includes(" ") ? t.includes(w) : t === w)) return btn;
        }
        return (
            document.querySelector('button.continue') ||
            document.querySelector('button.green.continue') ||
            document.querySelector('button[class*="continue"]') ||
            null
        );
    }


    function findExploreButtons() {
        const candidates = Array.from(document.querySelectorAll(
            'button.textButtonV2, button.green, a.green, button[class*="explore"], a[class*="explore"], button'
        ));
        return candidates.filter(btn => {
            if (btn.disabled || btn.classList.contains('disabled')) return false;
            const txt = (btn.textContent || "").trim().toLowerCase();
            return txt === "explore" ||
                   txt === "کاوش" ||
                   txt.includes("explore") ||
                   txt.includes("کاوش");
        });
    }


    async function pollPage() {
        // 0️⃣ دیالوگ خطای خود بازی (Cannot read properties...) - اول ببندش، وگرنه همه کلیک‌ها پشت مودال گیر می‌کنن
        const errDlg = document.querySelector('#dialogContent, .dialogV1 .content, .dialogContents .content');
        const errTxt = errDlg ? (errDlg.textContent || "").trim() : "";
        if (errTxt && /cannot|undefined|error|failed|خطا/i.test(errTxt)) {
            errorDismissCount++;
            console.log("[Adventure] ⚠️ Game error dialog: " + errTxt.slice(0, 120));
            if (errorDismissCount > 4) {
                console.log("[Adventure] Too many game errors - cooldown 30 min, back to building");
                localStorage.setItem("lina_adventure_last_check", (Date.now() + 30 * 60 * 1000).toString());
                returnToBase();
                return;
            }
            const okBtn = document.querySelector('button.dialogButtonOk, .dialogV1 button[type="submit"], button.ok');
            if (okBtn && !okBtn.disabled) { okBtn.click(); await sleep(800); }
            // اون ماجراجویی که زدیم خراب بود - دفعه بعد سراغ ماجراجویی قبلی می‌ریم، نه همون
            isExploreClicked = false;
        }
        if (checkCount++ > 80) {
            // FIX: موقع Timeout همه دکمه‌های قابل‌مشاهده رو چاپ می‌کنیم تا معلوم بشه دکمه تأیید واقعاً چی نوشته
            try {
                const allBtns = Array.from(document.querySelectorAll('button, a')).map(b => (b.textContent || "").trim().replace(/\s+/g, " ")).filter(Boolean).slice(0, 30);
                console.log("[Adventure] Timeout - visible buttons: " + JSON.stringify(allBtns));
            } catch (e) {}
            console.log("[Adventure] Timeout. Returning...");
            returnToBase();
            return;
        }


        // 1️⃣ اولویت Continue (تایید نهایی ارسال قهرمان)
        const continueBtn = findContinueButton();
        if (continueBtn && !continueBtn.disabled) {
            console.log("🖱️ [Adventure] Clicking Continue (sending hero)");
            // ✅ state رو قبل از کلیک restore کن (اگر ناوبری JS رو کشت، صفحه بعد resume بشه)
            restoreBotState();
            continueBtn.scrollIntoView({ behavior: "instant", block: "center" });
            continueBtn.click();
            await sleep(1500);
            // اگر کلیک خودش ناوبری نکرد، دستی برگرد
            if (location.pathname.startsWith("/hero/") || location.pathname === "/hero.php") {
                returnToBase();
            }
            return;
        }


        // 2️⃣ بعد Explore (اگر هنوز کلیک نشده)
        if (!isExploreClicked) {
            const exploreButtons = findExploreButtons();
            // آخرین دکمه‌ای که هنوز امتحان نشده - اگه آخری خراب بود، سراغ قبلی می‌ریم
            let idx = exploreButtons.length - 1;
            while (idx >= 0 && triedExploreIdx.has(idx)) idx--;
            if (exploreButtons.length > 0 && idx < 0) {
                console.log("[Adventure] All adventures errored - cooldown 30 min");
                localStorage.setItem("lina_adventure_last_check", (Date.now() + 30 * 60 * 1000).toString());
                returnToBase();
                return;
            }
            if (exploreButtons.length > 0) {
                isExploreClicked = true;
                triedExploreIdx.add(idx);
                console.log("[Adventure] ✅ Found " + exploreButtons.length + " Explore buttons, clicking #" + (idx + 1));
                const targetBtn = exploreButtons[idx];
                targetBtn.scrollIntoView({ behavior: "instant", block: "center" });
                await sleep(250);
                targetBtn.click();
            } else {
                if (checkCount % 10 === 0) {
                    console.log("[Adventure] Waiting for Explore buttons...");
                }
            }
        }


        await sleep(400);
        pollPage();
    }


    await sleep(600);
    pollPage();


    // Watchdog: اگر 25 ثانیه چیزی پیدا نکرد
    setTimeout(() => {
        if (!isExploreClicked) {
            console.log("[Adventure] Watchdog: no Explore after 25s → reload");
            window.location.reload();
        }
    }, 25000);


})();