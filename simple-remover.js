// حذف‌کننده ساده و مؤثر دهکده‌ها
(function() {
    console.log("🗑️ SimpleRemover فعال شد");


    const REMOVED_KEY = "lina_removed_villages_simple";


    function getRemovedIds() {
        try {
            const data = localStorage.getItem(REMOVED_KEY);
            return data ? JSON.parse(data) : [];
        } catch {
            return [];
        }
    }


    function saveRemovedIds(ids) {
        try {
            localStorage.setItem(REMOVED_KEY, JSON.stringify(ids));
            return true;
        } catch {
            return false;
        }
    }


    if (window.CombinedBot) {
        console.log("✅ SimpleRemover: CombinedBot پیدا شد");


        const originalRefresh = window.CombinedBot.refreshVillages;


        window.CombinedBot.refreshVillages = function() {
            console.log("[SimpleRemover] در حال دریافت لیست...");


            const removedIds = getRemovedIds();
            console.log(`[SimpleRemover] ${removedIds.length} دهکده حذف شده`);


            const allVillages = originalRefresh();


            if (!Array.isArray(allVillages)) return allVillages;


            const filtered = allVillages.filter(v => !removedIds.includes(v.id));
            console.log(`[SimpleRemover] ${allVillages.length} -> ${filtered.length} دهکده`);


            // ✅ state با لیست فیلترشده (چرخه فقط روی این‌ها کار می‌کند)
            try {
                const stateStr = localStorage.getItem("combined_cycle_state");
                if (stateStr) {
                    const state = JSON.parse(stateStr);
                    state.villages = filtered;
                    localStorage.setItem("combined_cycle_state", JSON.stringify(state));
                }
            } catch (e) {
                console.warn("[SimpleRemover] خطا در state:", e);
            }


            // ✅ storage با لیست کامل + فلگ removed (برای نمایش در popup)
            try {
                const allWithFlags = allVillages.map(v => ({
                    ...v,
                    removed: removedIds.includes(v.id)
                }));
                chrome.storage?.local?.set?.({ villages: allWithFlags });
            } catch (e) {
                console.warn("[SimpleRemover] خطا در extension storage:", e);
            }


            return filtered;
        };
    }


    window.SimpleVillageRemover = {
        removeVillage: function(villageId) {
            const removed = getRemovedIds();
            if (!removed.includes(villageId)) {
                removed.push(villageId);
                if (saveRemovedIds(removed)) {
                    console.log(`✅ دهکده ${villageId} حذف شد`);
                    try {
                        const stateStr = localStorage.getItem("combined_cycle_state");
                        if (stateStr) {
                            const state = JSON.parse(stateStr);
                            if (state.villages && Array.isArray(state.villages)) {
                                state.villages = state.villages.filter(v => v.id !== villageId);
                                if (state.index >= state.villages.length) state.index = 0;
                                localStorage.setItem("combined_cycle_state", JSON.stringify(state));
                            }
                        }
                    } catch (e) {
                        console.warn("خطا در به‌روزرسانی state:", e);
                    }
                    return true;
                }
            }
            return false;
        },


        restoreVillage: function(villageId) {
            const removed = getRemovedIds();
            const index = removed.indexOf(villageId);
            if (index > -1) {
                removed.splice(index, 1);
                if (saveRemovedIds(removed)) {
                    console.log(`✅ دهکده ${villageId} بازگردانی شد`);
                    return true;
                }
            }
            return false;
        },


        clearAll: function() {
            localStorage.removeItem(REMOVED_KEY);
            console.log("✅ همه دهکده‌های حذف شده پاک شدند");
            return true;
        },


        getRemoved: getRemovedIds
    };


    console.log("✅ SimpleRemover آماده است");
})();