(() => {
  if (window.top !== window.self || window.__COMBINED_BOT_LOADED__) return;
  window.__COMBINED_BOT_LOADED__ = true;


  if (!/\/(dorf[12]\.php|build\.php|resources)/.test(location.pathname)) return;


  // ─── Speed ───
  let SPEED = 7;
  let SPEED_MULT = 1;
  function recalcSpeed() { SPEED_MULT = Math.max(0.001, Math.pow(1.8, 5 - SPEED)); }
  recalcSpeed();


  const sleepRaw = (ms) => new Promise(r => setTimeout(r, ms));
  function getDynamicMult() { return SPEED_MULT * (0.85 + Math.random() * 0.3); }
  const sleep = (ms) => sleepRaw(Math.max(10, Math.round(ms * getDynamicMult())));
  const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const humanDelay = (min, max) => sleep(rand(min, max));
  async function navTo(url) { if (localStorage.getItem("lina_manual_stop") === "1" || localStorage.getItem("lina_stop_now") === "1") { log("🛑 navTo blocked - bot is stopped, staying on this page"); return; } await sleep(150); if (localStorage.getItem("lina_manual_stop") === "1" || localStorage.getItem("lina_stop_now") === "1") { log("🛑 navTo blocked after delay - bot is stopped"); return; } stopWatchdog(); window.location.href = url; }
  const log = (m) => console.log("[LinaBot]", m);
  const isDorf1Page = () => location.pathname.includes("/dorf1.php") || location.pathname === "/resources" || location.pathname.endsWith("/resources");
  const isDorf2Page = () => location.pathname.includes("/dorf2.php");
  const isDorfPage = () => isDorf1Page() || isDorf2Page();
  const getPatternFailed = () => { try { return JSON.parse(localStorage.getItem("lina_pattern_failed") || "{}"); } catch(e) { return {}; } };
  const isPatternFailed = (slot) => { const f = getPatternFailed(); return f[slot] && Date.now() - f[slot] < 10*60*1000; };
  const markPatternFailed = (slot) => { const f = getPatternFailed(); f[slot] = Date.now(); localStorage.setItem("lina_pattern_failed", JSON.stringify(f)); };
  const dorf1Url = (newdid) => { const base = (location.hostname.includes("ttwars") || location.pathname.endsWith("/resources")) ? "/resources" : "/dorf1.php"; return newdid ? base + "?newdid=" + newdid : base; };


  console.log("[LinaBot] Combined bot v4.0 - Fast Upgrade Only");


  window.addEventListener("message", (event) => {
    if (event.source !== window || event.origin !== location.origin || event.data?.type !== "lina-speed") return;
    const value = Number(event.data.speed);
    if (!Number.isInteger(value) || value < 1 || value > 15 || value === SPEED) return;
    SPEED = value;
    recalcSpeed();
    localStorage.setItem("lina_bot_speed", String(value));
    log(`⚡ Speed changed to ${SPEED} (×${SPEED_MULT.toFixed(3)})`);
  });
  document.dispatchEvent(new Event("lina-speed-request"));


  // ─── Constants ───
  const KEY_STATE = "combined_cycle_state";
  const KEY_ACTIVE = "combined_cycle_active";
  const VILLAGE_SETTINGS_KEY = "lina_village_settings";
  const WATCHDOG_MS = 60000;
  const ADVENTURE_INTERVAL = 60000;
  const ADVENTURE_CHECK_KEY = "lina_adventure_last_check";
  let farmSettingsRequestId = 0;
  function getFarmListSettings() {
    return new Promise((resolve, reject) => {
      const requestId = `farm-${Date.now()}-${++farmSettingsRequestId}`;
      const timeout = setTimeout(() => {
        window.removeEventListener("message", onResponse);
        reject(new Error("Farm-list settings bridge did not respond"));
      }, 1500);
      function onResponse(event) {
        if (event.source !== window || event.origin !== location.origin) return;
        if (event.data?.type !== "lina-farm-settings-response" || event.data.requestId !== requestId) return;
        clearTimeout(timeout);
        window.removeEventListener("message", onResponse);
        if (event.data.error) reject(new Error(event.data.error));
        else resolve(event.data.settings);
      }
      window.addEventListener("message", onResponse);
      window.postMessage({ type: "lina-farm-settings-request", requestId }, location.origin);
    });
  }


  // ─── Dorf2 Pattern (U01 - Roman) - ADD-ONLY ───
  const DORF2_PATTERN = {19:24,20:25,21:37,22:13,23:10,24:14,25:11,26:15,27:10,28:28,29:22,30:20,31:19,32:9,33:17,34:11,35:5,36:8,37:7,38:6,39:16,40:31};
  const DORF2_PATTERN_PRIORITY = [26,23,25,27,34,39,31,29,33,21,22,30,20,35,36,38,37,32,24,19,28,40];
  const PATTERN_PENDING_KEY = "lina_pattern_pending";
  function getPatternPending(){ try{ return JSON.parse(localStorage.getItem(PATTERN_PENDING_KEY))||null; }catch{ return null; } }
  function setPatternPending(v){ if(v) localStorage.setItem(PATTERN_PENDING_KEY, JSON.stringify(v)); else localStorage.removeItem(PATTERN_PENDING_KEY); }
  function getPatternAttempted(vid){ try{ return JSON.parse(localStorage.getItem(`lina_pattern_attempted_$${vid}`))||{}; }catch{ return {}; } }
  function markPatternAttempted(vid, slot){ const a=getPatternAttempted(vid); a[String(slot)]=Date.now(); localStorage.setItem(`lina_pattern_attempted_$${vid}`, JSON.stringify(a)); }
  function isPatternAttemptedRecently(vid, slot){ const t=getPatternAttempted(vid)[String(slot)]; return t && (Date.now()-t < 60000); }
  function __slotInfo(el){
    let sid = el.getAttribute ? el.getAttribute('data-aid') : null;
    let gid = el.getAttribute ? el.getAttribute('data-gid') : null;
    let href = (el.getAttribute && el.getAttribute('href')) || "";
    if(!href && el.querySelector){ const ca = el.querySelector('a[href*="build.php?id="]'); if(ca) href = ca.getAttribute('href') || ""; }
    const hm = href.match(/[?&]id=(\d+)/); if(hm) sid = hm[1];
    if(!gid){ const gm = href.match(/[?&]gid=(\d+)/); if(gm) gid = gm[1]; }
    if(!gid){ const cm = (el.className || "").match(/aid(\d+)/); if(cm) gid = cm[1]; }
    if(!sid){ const cm2 = (el.className || "").match(/(?:buildingSlot|aid)(\d+)/); if(cm2) sid = cm2[1]; }
    let lvlEl = el.querySelector ? el.querySelector('a.level') : null;
    let level = lvlEl ? Number(lvlEl.getAttribute('data-level') || 0) : 0;
    let empty = !lvlEl;
    if(!lvlEl){
      const lm = (el.className || "").match(/level(\d+)/);
      if(lm){ level = Number(lm[1]); empty = false; }
      else { const lab = el.querySelector ? el.querySelector('.labelLayer') : null; if(lab){ const n = (lab.textContent || "").match(/(\d+)/); if(n){ level = Number(n[1]); empty = false; } } }
    }
    if((el.className || "").includes("emptyBuildingSlot")) empty = true;
    if(!sid) return null;
    return { sid: String(sid), gid: gid ? String(gid) : null, level, empty, el };
  }
  function __dorfSlotEls(){
    const seen = new Set(); const out = [];
    const cands = [...document.querySelectorAll('.buildingSlot, .emptyBuildingSlot, [class*="aid"], a[href*="build.php?id="]')];
    for(const el of cands){ const info = __slotInfo(el); if(!info) continue; if(seen.has(info.sid)) continue; seen.add(info.sid); out.push(info); }
    return out;
  }
  function findEmptyDorf2Slot(){
    const vid = getCurrentVillageId(); if(!vid) return null;
    const empty = new Set();
    __dorfSlotEls().forEach(({sid, empty})=>{
      const nid = parseInt(sid); if(nid<19||nid>40) return;
      if(!empty) return;
      if(Date.now() < parseInt(localStorage.getItem(`skip_slot_$${vid}_${sid}`)||"0")) return;
      if(isPatternAttemptedRecently(vid, sid)) return;
      empty.add(nid);
    });
    for(const sid of DORF2_PATTERN_PRIORITY){ if(empty.has(sid) && !isPatternFailed(String(sid))) return { id: String(sid), gid: DORF2_PATTERN[sid] }; }
    return null;
  }


  // ─── منطق نهایی قفل‌شده Dorf2: یه اسکن = هر دو لیست ───
  // buildable = اسلات خالی + پیش‌نیاز اوکی (پروکسی گرین ساخت، چون گرین ساخت فقط توی build.php دیده می‌شه)
  // upgradable = اسلات پر + .good.level (گرین آپگرید توی خود Dorf2)
  // قانون: اگه buildable هست -> بساز. اگه نیست -> اونی رو آپگرید کن که پیش‌نیاز یه اسلات قفله.
  // --- گیت تکی ساختمون‌های منبعی Dorf2 روی مزرعه‌های Dorf1 (نه قفل کلی Dorf2) ---
  // چوب‌بری (Sawmill 5) <- Woodcutter 10 | خشت‌سازی (Brickyard 6) <- Clay Pit 10
  // ذوب‌آهن (Iron Foundry 7) <- Iron Mine 10 | آسیاب (Grain Mill 8) <- Cropland 5
  // نانوایی (Bakery 9) <- Cropland 10 + Grain Mill 5
  // لول مزرعه‌ها هر بار که از dorf1.php رد می‌شیم ذخیره می‌شن. بقیهٔ Dorf2 موازی جلو می‌رن،
  // فقط همین ۵ تا منتظر مزرعهٔ خودشون می‌مونن.
  function captureDorf1Fields(vid){
    try{
      const lv = {wood:0, clay:0, iron:0, crop:0};
      __dorfSlotEls().forEach(({sid, gid: g, level: lvl, empty})=>{
        const aid = parseInt(sid||''); if(!aid || aid>18) return;
        if(empty) return;
        if(g==='1') lv.wood = Math.max(lv.wood, lvl);
        if(g==='2') lv.clay = Math.max(lv.clay, lvl);
        if(g==='3') lv.iron = Math.max(lv.iron, lvl);
        if(g==='4') lv.crop = Math.max(lv.crop, lvl);
      });
      if(lv.wood||lv.clay||lv.iron||lv.crop) localStorage.setItem(`dorf1_fields_$${vid}`, JSON.stringify(lv));
      return lv;
    }catch(e){ return null; }
  }
  function getDorf1Fields(vid){
    try{ return JSON.parse(localStorage.getItem(`dorf1_fields_$${vid}`)||'null'); }catch(e){ return null; }
  }
  function getResourceGateMiss(gid, map, vid){
    gid = Number(gid);
    if(![5,6,7,8,9].includes(gid)) return null;
    const f = getDorf1Fields(vid);
    if(!f) return {gid:0, needLvl:0, slot:null, haveLvl:0, reason:'dorf1-unknown'};
    if(gid===5 && f.wood < 10) return {gid:1, needLvl:10, slot:null, haveLvl:f.wood, reason:'woodcutter-10'};
    if(gid===6 && f.clay < 10) return {gid:2, needLvl:10, slot:null, haveLvl:f.clay, reason:'claypit-10'};
    if(gid===7 && f.iron < 10) return {gid:3, needLvl:10, slot:null, haveLvl:f.iron, reason:'ironmine-10'};
    if(gid===8 && f.crop < 5)  return {gid:4, needLvl:5,  slot:null, haveLvl:f.crop, reason:'cropland-5'};
    if(gid===9){
      if(f.crop < 10) return {gid:4, needLvl:10, slot:null, haveLvl:f.crop, reason:'cropland-10'};
      if(!map['8'] || map['8'].level < 5) return {gid:8, needLvl:5, slot:map['8']?.slot||null, haveLvl:map['8']?.level||0, reason:'grainmill-5'};
    }
    return null;
  }
  // --- Auto-complete: دهکده کامل -> تیک‌هاش برداشته می‌شن ---
  function getDorfMaxLevel(gid){ gid = Number(gid); if ([5,6,7,8,9].includes(gid)) return 5; return 20; }
  function scanSideComplete(side, vid){
    const byId = {};
    if (side === 'dorf1'){
      document.querySelectorAll('a[href*="build.php?id="]').forEach(el=>{
        const sid = extractSlotId(el); if(!sid) return;
        const nid = parseInt(sid); if(nid < 1 || nid > 18) return;
        const lvl = extractLevel(el);
      
        if (byId[sid] === undefined || lvl > byId[sid]) byId[sid] = lvl;
      });
      const ids = Object.keys(byId);
      const maxLvl = getResourceMaxLevel(vid || getCurrentVillageId()); const done = ids.filter(id => byId[id] >= maxLvl).length;
      return { complete: ids.length === 18 && done === 18, done, want: 18, slots: ids.map(id => ({ aid: id, lvl: byId[id] })) };
    }
    __dorfSlotEls().forEach(({sid, gid, level: lvl, empty})=>{
      const aid = parseInt(sid || ''); if(!aid) return;
      if (aid < 19 || aid > 40) return;
      byId[String(aid)] = { aid, gid, lvl, ok: !!gid && !empty && lvl >= getDorfMaxLevel(gid) };
    });
    const ids = Object.keys(byId);
    const done = ids.filter(id => byId[id].ok).length;
    return { complete: ids.length === 22 && done === 22, done, want: 22, slots: ids.map(id => byId[id]) };
  }
  async function getCapitalVid(){
    const _ms = getVillageSettings(); for (const _k in _ms) { if (_ms[_k] && _ms[_k].capital) return String(_k); } return null;
    try{
      const cached = JSON.parse(localStorage.getItem('lina_capital_vid')||'null');
      if (cached && cached.vid && Date.now() - cached.ts < 24*60*60*1000) return String(cached.vid);
      const html = await fetch('/spieler.php', { credentials: 'same-origin' }).then(r=>r.text());
      const capIdx = html.indexOf('"typeText":"(Capital)"');
      if (capIdx < 0) return null;
      const before = html.slice(0, capIdx);
      const all = before.match(/"id":(\d+),"name":"([^"]+)"/g);
      if (!all || !all.length) return null;
      const m = /"id":(\d+),"name":"([^"]+)"/.exec(all[all.length-1]);
      if (!m) return null;
      localStorage.setItem('lina_capital_vid', JSON.stringify({ vid: String(m[1]), ts: Date.now() }));
      return String(m[1]);
    }catch(e){ return null; }
  }
  async function checkVillageCompletion(vid, side){
    try{
      vid = String(vid);
      const scan = scanSideComplete(side);
      const flagKey = `lina_complete_${side}_$${vid}`;
      const wasComplete = localStorage.getItem(flagKey) === '1';
      localStorage.setItem(flagKey, scan.complete ? '1' : '0');
      const settings = getVillageSettings();
      const cur = settings[vid] || { dorf1: true, dorf2: true };
      if (scan.complete && cur[side] !== false){
        const d1 = localStorage.getItem(`lina_complete_dorf1_$${vid}`) === '1';
        const d2 = localStorage.getItem(`lina_complete_dorf2_$${vid}`) === '1';
        if (d1 && d2){
          const capital = null; // FIX: پایتخت هم وقتی کامل نیست (مزرعه < 25) باید تیکش برگرده
          if (capital && capital === vid){ log(`👑 ${vid}) -> تیک‌ها می‌مونن`); return; }
          settings[vid] = { ...cur, dorf1: false, dorf2: false }; saveVillageSettings(settings);
          try{ const r = await chrome.storage?.local?.get?.(['villages']); const vs2 = (r?.villages||[]).map(x=> String(x.id)===vid ? { ...x, dorf1:false, dorf2:false } : x); await chrome.storage?.local?.set?.({ villages: vs2 }); }catch(e){}
          log(`✅ دهکده #$${vid} کامل شد (Dorf1 18/18×10 + Dorf2 22/22×سقف) -> تیک منابع + ساختمان برداشته شد`);
        } else {
          const capSingle = await getCapitalVid();
          if (capSingle && capSingle === vid){ log("capital " + side + " complete but capital " + vid + " keep tick"); return; }
          settings[vid] = { ...cur, [side]: false }; saveVillageSettings(settings);
          try{ const r = await chrome.storage?.local?.get?.(['villages']); const vs2 = (r?.villages||[]).map(x=> String(x.id)===vid ? { ...x, [side]:false } : x); await chrome.storage?.local?.set?.({ villages: vs2 }); }catch(e){}
          log(`✅ ${vid} کامل شد (${scan.want}) -> تیک ${side} برداشته شد`);
        }
        return;
      }
      if (!scan.complete && wasComplete && cur[side] === false){
        const capital = null; // FIX: پایتخت هم وقتی کامل نیست (مزرعه < 25) باید تیکش برگرده
        if (capital && capital === vid) return;
        settings[vid] = { ...cur, [side]: true }; saveVillageSettings(settings);
        try{ const r = await chrome.storage?.local?.get?.(['villages']); const vs2 = (r?.villages||[]).map(x=> String(x.id)===vid ? { ...x, [side]:true } : x); await chrome.storage?.local?.set?.({ villages: vs2 }); }catch(e){}
        log(`⚠️ ${vid} دیگه کامل نیست (${scan.want}) -> تیک ${side} برگشت`);
      }
    }catch(e){ log('⚠️ checkVillageCompletion error: ' + e.message); }
  }
    // ─── NAME-BASED SYSTEM v6: همه‌چیز با اسم، نه gid / نه اسلات ───
  // قانون: لول‌ها مهم نیستن. فقط ساختن مهمه. پیش‌نیاز رو خود بازی میگه.
  const normName = (n) => String(n||"").trim().replace(/\s+/g," ");
  const NAME_TO_GID_FULL = {"Hospital":46,"Tournament Square":14,"Hero's Mansion":37,"Smithy":13,"Warehouse":10,"Trade Office":28,"Granary":11,"Main Building":15,"Treasury":27,"Academy":22,"Stable":20,"Barracks":19,"Bakery":9,"Marketplace":17,"Sawmill":5,"Grain Mill":8,"Iron Foundry":7,"Brickyard":6,"Rally Point":16,"Palisade":32,"City Wall":31,"Earth Wall":33,"Town Hall":24,"Residence":25,"Great Barracks":29,"Great Stable":30,"Workshop":21,"Horse Drinking Trough":41,"Embassy":18,"Cranny":23,"Palace":26,"Stonemason":34,"Brewery":35,"Trapper":36,"Great Warehouse":38,"Great Granary":39,"Blacksmith":13,"Armoury":13,"Woodcutter":1,"Clay Pit":2,"Iron Mine":3,"Cropland":4};
  const PATTERNS_BY_NAME = {
    capital: ["Hospital","Tournament Square","Hero's Mansion","Smithy","Warehouse","Trade Office","Granary","Main Building","Warehouse","Treasury","Academy","Stable","Barracks","Bakery","Marketplace","Granary","Sawmill","Grain Mill","Iron Foundry","Brickyard","Rally Point","Palisade"],
    defensive: ["Town Hall","Residence","Hero's Mansion","Smithy","Warehouse","Tournament Square","Granary","Main Building","Warehouse","Hospital","Academy","Great Barracks","Barracks","Bakery","Marketplace","Granary","Sawmill","Grain Mill","Iron Foundry","Brickyard","Rally Point","Palisade"],
    offensive: ["Hospital","Tournament Square","Hero's Mansion","Smithy","Warehouse","Horse Drinking Trough","Granary","Main Building","Workshop","Treasury","Academy","Stable","Barracks","Great Barracks","Marketplace","Warehouse","Great Stable","Grain Mill","Granary","Bakery","Rally Point","City Wall"]
  };
  function getVillagePatternName(vid){
    try{
      const m = JSON.parse(localStorage.getItem("lina_village_pattern")||"{}");
      if(m[String(vid)]) return m[String(vid)];
    }catch(e){}
    const s = getVillageSettings(); const cur = s[String(vid)]||{};
    if(cur.pattern) return cur.pattern;
    if(cur.capital) return "capital";
    return "capital";
  }
  function getPatternForVillage(vid){ const n = getVillagePatternName(vid); return PATTERNS_BY_NAME[n] || PATTERNS_BY_NAME.capital; }
  function getVillageBuildingsByName(){
    const byName = {}; // name -> {count, slots[], minLevel}
    __dorfSlotEls().forEach(({sid, empty})=>{
      if(empty) return;
      const el = document.querySelector('[data-aid="'+sid+'"]');
      let nm = el ? normName(el.getAttribute('data-name')) : "";
      if(!nm){
        const info = __dorfSlotEls().find(x=>x.sid===String(sid));
        if(info && info.gid){ const rev = Object.keys(NAME_TO_GID_FULL).find(k=>NAME_TO_GID_FULL[k]==Number(info.gid)); nm = rev||""; }
      }
      if(!nm) return;
      let lvl = 0; const lvEl = el ? el.querySelector('a.level') : null;
      if(lvEl) lvl = Number(lvEl.getAttribute('data-level')||0);
      if(!byName[nm]) byName[nm] = {count:0, slots:[], minLevel:99};
      byName[nm].count++; byName[nm].slots.push(String(sid)); byName[nm].minLevel = Math.min(byName[nm].minLevel, lvl);
    });
    return byName;
  }
  // پیش‌نیازها با اسم - اول از چیزی که از بازی یاد گرفتیم، بعد جدول قدیمی (ترجمه‌شده به اسم)
  const PATTERN_PREREQ_BY_NAME = {"Hospital":[["Main Building",10],["Academy",15]],"Marketplace":[["Main Building",3],["Warehouse",1],["Granary",1]],"Barracks":[["Main Building",3],["Rally Point",1]],"Hero's Mansion":[["Main Building",3],["Rally Point",1]],"Academy":[["Main Building",3],["Barracks",3]],"Smithy":[["Main Building",3],["Academy",1]],"Stable":[["Smithy",3],["Academy",5]],"Residence":[["Main Building",5]],"Town Hall":[["Main Building",10],["Academy",10]],"Trade Office":[["Marketplace",20],["Stable",10]],"Tournament Square":[["Rally Point",15]],"Sawmill":[["Main Building",5]],"Brickyard":[["Main Building",5]],"Iron Foundry":[["Main Building",5]],"Grain Mill":[["Main Building",1]],"Bakery":[["Main Building",5],["Grain Mill",5]],"Warehouse":[["Main Building",1]],"Granary":[["Main Building",1]],"Great Barracks":[["Barracks",20],["Main Building",10]],"Great Stable":[["Stable",20],["Main Building",10]],"Workshop":[["Main Building",10],["Academy",10]],"Horse Drinking Trough":[["Stable",20],["Rally Point",10]],"Treasury":[["Main Building",10]]};
  function getLearnedPrereqByName(){ try{ return JSON.parse(localStorage.getItem("lina_learned_prereq_name")||"{}"); }catch(e){ return {}; } }
  function saveLearnedPrereqByName(name, reqs){ try{ const a=getLearnedPrereqByName(); a[normName(name)]=reqs; localStorage.setItem("lina_learned_prereq_name", JSON.stringify(a)); }catch(e){} }
  function getMissingPrereqByName(targetName){
    const learned = getLearnedPrereqByName()[normName(targetName)];
    const reqs = learned || PATTERN_PREREQ_BY_NAME[normName(targetName)] || [];
    const byName = getVillageBuildingsByName();
    // گیت منابع Dorf1 برای ۵ تا ساختمون منبعی - با اسم هم چک میشه
    const resGate = {"Sawmill":[["Woodcutter",10],["Main Building",5]],"Brickyard":[["Clay Pit",10],["Main Building",5]],"Iron Foundry":[["Iron Mine",10],["Main Building",5]],"Grain Mill":[["Cropland",5],["Main Building",5]],"Bakery":[["Cropland",10],["Grain Mill",5],["Main Building",5]]}[normName(targetName)];
    const allReqs = [...reqs, ...(resGate||[])];
    for(const [needName, needLvl] of allReqs){
      const isRes = ["Woodcutter","Clay Pit","Iron Mine","Cropland"].includes(needName);
      if(isRes){
        // FIX: مزرعه‌ها توی صفحه Dorf2 نیستن - byName هیچ‌وقت اونا رو نداره، پس اول از حافظه Dorf1 چک می‌شن
        // قبلاً byName اول چک می‌شد و همیشه "نداری" برمی‌گشت -> هر ۵ تا برای همیشه قفل بودن
        const vid = getCurrentVillageId(); const f = getDorf1Fields(vid);
        if(!f) continue; // هنوز از Dorf1 رد نشدیم: بازی خودش توی build.php قفل رو اعمال می‌کنه
        const fieldLvl = needName==="Woodcutter"?f.wood||0:needName==="Clay Pit"?f.clay||0:needName==="Iron Mine"?f.iron||0:f.crop||0;
        if(fieldLvl < needLvl) return {name:needName, needLvl, haveLvl:fieldLvl};
        continue;
      }
      const have = byName[normName(needName)];
      if(!have) return {name:needName, needLvl, haveLvl:0};
      if(have.minLevel < needLvl) return {name:needName, needLvl, haveLvl:have.minLevel};
    }
    return null;
  }
  // ─── SLOT-FREE + NAME-BASED scan ───
  const SLOT_FREE = true;
  function getFirstEmptyDorf2Slot(){
    const vid = getCurrentVillageId(); if(!vid) return null;
    let found = null;
    __dorfSlotEls().forEach(({sid, empty})=>{
      const nid = parseInt(sid); if(nid<19||nid>40) return;
      if(!empty) return;
      if(Date.now() < parseInt(localStorage.getItem(`skip_slot_$${vid}_${sid}`)||"0")) return;
      if(isPatternAttemptedRecently(vid, sid)) return;
      if(!found) found = String(nid);
    });
    return found;
  }
  function scanDorf2Free(){
    const vid = getCurrentVillageId();
    const pattern = getPatternForVillage(vid);
    log("🧩 Pattern for village " + vid + " = " + getVillagePatternName(vid) + " -> next: " + pattern.join(", "));
    const byName = getVillageBuildingsByName();
    const emptySlot = getFirstEmptyDorf2Slot();
    const FIXED_SLOT_BY_NAME = {"Main Building":"26","Rally Point":"39","Palisade":"40","City Wall":"40","Earth Wall":"40"};
    const emptySet = new Set(); __dorfSlotEls().forEach(({sid, empty})=>{ if(parseInt(sid)>=19 && parseInt(sid)<=40 && empty && Date.now() >= parseInt(localStorage.getItem(`skip_slot_$${vid}_${sid}`)||"0") && !isPatternAttemptedRecently(vid, sid)) emptySet.add(String(sid)); });
    const locked = []; const buildable = [];
    if(!emptySlot) return { buildable: [], upgradable: analyzeBuildings(), unlockers: [], locked: [] };
    // شمارش نیاز هر اسم توی الگو (مثلاً Warehouse x2)
    const needCount = {}; pattern.forEach(n=>{ n=normName(n); needCount[n]=(needCount[n]||0)+1; });
    const seenOrder = []; pattern.forEach(n=>{ n=normName(n); if(!seenOrder.includes(n)) seenOrder.push(n); });
    for(const name of seenOrder){
      // FIX: شمارش دیوار هم با نژاد عوض می‌شه - هر سه اسم دیوار یکی حساب می‌شن
      const WALL_SET = ["City Wall","Palisade","Earth Wall"];
      const have = WALL_SET.includes(name) ? WALL_SET.reduce((s,w)=>s+((byName[w]||{}).count||0),0) : (byName[name]||{count:0}).count;
      if(have >= needCount[name]) continue;
      // قانون دوتایی‌ها: Warehouse دوم / Granary دوم فقط وقتی اولی Lv20 شده
      if((name==="Warehouse"||name==="Granary") && have===1 && needCount[name]===2){
        const firstLvl = (byName[name]||{}).minLevel||0;
        if(firstLvl < 20){ locked.push({ id: emptySlot, gid: NAME_TO_GID_FULL[name]||0, name, missing: {name, needLvl:20, haveLvl:firstLvl, reason:"second-copy-needs-first-20"} }); continue; }
      }
      // قانون ۵ تا سقفی: سقف لول ۵، و منبع وابسته توی Dorf1 حتماً Lv10
      const fixedSlot = FIXED_SLOT_BY_NAME[name];
      if(fixedSlot){ if(!emptySet.has(fixedSlot)) continue; const missF = getMissingPrereqByName(name); if(!missF){ buildable.push({ id: fixedSlot, gid: NAME_TO_GID_FULL[name]||0, name }); break; } else { locked.push({ id: fixedSlot, gid: NAME_TO_GID_FULL[name]||0, name, missing: missF }); continue; } }
      const miss = getMissingPrereqByName(name);
      if(!miss){ buildable.push({ id: emptySlot, gid: NAME_TO_GID_FULL[name]||0, name }); break; }
      else locked.push({ id: emptySlot, gid: NAME_TO_GID_FULL[name]||0, name, missing: miss });
    }
    const upgradable = analyzeBuildings();
    // قفل‌گشا = ساختمونی که اسمش پیش‌نیاز یه قفل‌شده‌ست (فقط برای لاگ، آپگرید نمی‌کنیم چون فقط می‌سازیم)
    // FIX: لاگ تشخیصی - دلیل قفل هر ساختمون رو با اسم چاپ می‌کنیم تا معلوم بشه چی جلوش رو گرفته
    if(locked.length) log("🔒 Locked: " + locked.map(l => (l.name || ("gid " + l.gid)) + " @slot " + l.id + " needs " + (l.missing?.name || ("gid " + l.missing?.gid) || "?") + " Lv" + (l.missing?.needLvl ?? "?") + " (have " + (l.missing?.haveLvl ?? 0) + (l.missing?.reason ? " - " + l.missing.reason : "") + ")").join(" | "));
    if(buildable.length) log("✅ Buildable: " + buildable.map(b => (b.name || ("gid " + b.gid)) + " @slot " + b.id).join(", "));
    return { buildable, upgradable, unlockers: [], locked };
  }
  function scanDorf2Once(){
    if(SLOT_FREE) return scanDorf2Free();
    const vid = getCurrentVillageId();
    const map = getVillageBuildingsMap(); // gid -> {slot, level}
    const buildable = [];
    const locked = [];
    __dorfSlotEls().forEach(({sid, empty})=>{
      const nid = parseInt(sid); if(nid<19||nid>40) return;
      if(!empty) return; // پره -> توی لیست خالی نیست
      if(Date.now() < parseInt(localStorage.getItem(`skip_slot_$${vid}_${sid}`)||"0")) return;
      if(isPatternAttemptedRecently(vid, sid)) return;
      const gid = DORF2_PATTERN[nid]; if(!gid) return;
      // قانون دومی‌ها: Warehouse دوم (27) فقط وقتی اولی 20 شده، Granary دوم (34) هم همین‌طور
      if(nid===27 && (!map['10'] || map['10'].level < 20)) { locked.push({id:String(nid),gid,missing:{gid:10,needLvl:20,slot:map['10']?.slot||null,haveLvl:map['10']?.level||0}}); return; }
      if(nid===34 && (!map['11'] || map['11'].level < 20)) { locked.push({id:String(nid),gid,missing:{gid:11,needLvl:20,slot:map['11']?.slot||null,haveLvl:map['11']?.level||0}}); return; }
      const miss = getMissingPrereq(gid) || getResourceGateMiss(gid, map, vid);
      if(!miss) buildable.push({id:String(nid),gid});
      else locked.push({id:String(nid),gid,missing:miss});
    });
    // مرتب‌سازی buildable بر اساس اولویت الگو
    buildable.sort((a,b)=> DORF2_PATTERN_PRIORITY.indexOf(parseInt(a.id)) - DORF2_PATTERN_PRIORITY.indexOf(parseInt(b.id)));
    // upgradable = همون analyzeBuildings (فقط گرین‌ها)
    const upgradable = analyzeBuildings();
    // قفل‌گشا = آپگریدهایی که gidشون پیش‌نیاز یه اسلات قفله
    const unlockerGids = new Set(locked.map(l=>String(l.missing?.gid)));
    const unlockers = upgradable.filter(u=>{
      const g = (__dorfSlotEls().find(s=>s.sid===String(u.id))||{}).gid;


      return g && unlockerGids.has(String(g)) && !['0','1','2','3','4'].includes(String(g));
    });
    return { buildable, upgradable, unlockers, locked };
  }
  function getCategoryForGid(gid){
    gid = Number(gid);
    if ([23,10,11,18,17,25,26,27,24,28,41].includes(gid)) return 1; // Infrastructure
    if ([16,31,32,33,19,37,22,13,20,29,30,21,46,14].includes(gid)) return 2; // Military
    if ([8,5,6,7,9].includes(gid)) return 3; // Resources
    return 0;
  }
  function clickCategoryTab(cat){
    cat = Number(cat);
    if (new URLSearchParams(location.search).get("category") === String(cat)) return false;
    const names = {1:["infrastructure","زیرساخت","infra"], 2:["military","نظامی","milit"], 3:["resources","منابع","resource"]};
    const wants = names[cat] || [];
    const all = [...document.querySelectorAll('a, button, li, div, span')];
    const norm = s => (s||"").trim().toLowerCase();
    let tab = all.find(el => (el.getAttribute('href')||"").includes(`category=${cat}`));
    if (tab) { const href = tab.getAttribute("href") || ""; if (href.includes("category=") && new URLSearchParams(location.search).get("category") === String(cat)) return false; tab.click(); return true; }
    tab = all.find(el => el.getAttribute('data-category') == cat || el.getAttribute('data-cat') == cat || el.getAttribute('data-tab') == cat);
    if (tab) { const href = tab.getAttribute("href") || ""; if (href.includes("category=") && new URLSearchParams(location.search).get("category") === String(cat)) return false; tab.click(); return true; }
    for (const w of wants) {
      tab = all.find(el => norm(el.textContent) === w && el.children.length <= 2);
      if (tab) { const href = tab.getAttribute("href") || ""; if (href.includes("category=") && new URLSearchParams(location.search).get("category") === String(cat)) return false; tab.click(); return true; }
    }
    for (const w of wants) {
      tab = all.find(el => norm(el.textContent).includes(w) && el.children.length <= 2 && norm(el.textContent).length < 40);
      if (tab) { const href = tab.getAttribute("href") || ""; if (href.includes("category=") && new URLSearchParams(location.search).get("category") === String(cat)) return false; tab.click(); return true; }
    }
    tab = all.find(el => ((el.className||"")+" "+(el.id||"")).toLowerCase().includes(wants[0]));
    if (tab) { const href = tab.getAttribute("href") || ""; if (href.includes("category=") && new URLSearchParams(location.search).get("category") === String(cat)) return false; tab.click(); return true; }
    const container = document.querySelector('.buildings, .tabs, .tabContainer, #buildings, .categoryTabs') || document;
    const cands = [...container.querySelectorAll('a, button')].filter(el => /infrastructure|military|resources|نظامی|زیرساخت|منابع/i.test(el.textContent||"") || (el.getAttribute('href')||"").includes('category='));
    if (cands[cat-1]) { const _el = cands[cat-1]; const _href = _el.getAttribute("href") || ""; if (_href.includes("category=") && new URLSearchParams(location.search).get("category") === String(cat)) return false; if ((_el.className||"").includes("active")) return false; _el.click(); return true; }
    return false;
  }
  function findConstructButton(targetGid){
    const gid = String(targetGid);
    // ✅ درست: gid توی onclick هست: dorf2.php?a=<gid>&id=<slot>
    for(const el of [...document.querySelectorAll('button, a')]){
      const onclick = el.getAttribute('onclick') || "";
      const href = el.getAttribute('href') || "";
      const cls = el.className || "";
      if(el.disabled) continue;
      if(cls.includes("gold")) continue;
      if (cls.includes("purple") || onclick.includes("useBuildingVideoFeature")) continue;
      // حالت درست این سرور
      if (onclick.includes(`a=${gid}`) && /(Construct|Build)/i.test(el.textContent || "")) return el;
      if (onclick.includes(`gid=${gid}`) && /(Construct|Build)/i.test(el.textContent || "")) return el;
      // حالت‌های دیگه سرورها (احتیاط)
      if (href.includes(`gid=${gid}`) && /(Construct|Build)/i.test(el.textContent || "")) return el;
      if (el.getAttribute('data-gid') === gid && /(Construct|Build)/i.test(el.textContent || "")) return el;
    }
    return null;
  }
  // ─── Pattern Prerequisites (Roman - U01) ───
  // gid -> لیست پیش‌نیازها [gid موردنیاز, لول موردنیاز]
  const PATTERN_PREREQ = {
    17:[ [15,3],[10,1],[11,1] ], // Marketplace: MB3 + Warehouse1 + Granary1
    19:[ [15,3],[16,1] ],        // Barracks: MB3 + Rally1
    37:[ [15,3],[16,1] ],        // Hero's Mansion: MB3 + Rally1
    22:[ [15,3],[19,3] ],        // Academy: MB3 + Barracks3
    13:[ [15,3],[22,1] ],        // Smithy: MB3 + Academy1
    20:[ [13,3],[22,5] ],        // Stable: Smithy3 + Academy5
    25:[ [15,5] ],               // Residence: MB5
    24:[ [15,10],[22,10] ],      // Town Hall: MB10 + Academy10
    28:[ [17,20],[20,10] ],      // Trade Office: Marketplace20 + Stable10
    14:[ [16,15] ],              // Tournament Square: Rally15
    5:[ [15,5] ], 6:[ [15,5] ], 7:[ [15,5] ], // Sawmill/Brickyard/IronFoundry: MB5 (+ مزرعه 10 که توی Dorf1 هست)
    8:[ [15,1] ],                 // Grain Mill: MB1 (مزرعه گندم 5)
    9:[ [15,5],[8,5] ],          // Bakery: MB5 + GrainMill5
    10:[ [15,1] ], 11:[ [15,1] ], // Warehouse/Granary: MB1
    15:[], 16:[], 31:[]           // Main Building / Rally / Wall: بدون پیش‌نیاز
  };
  function getVillageBuildingsMap(){
    const map = {}; // gid -> {slot, level} - اگه 2 تا بود، کمترین لول رو نگه دار
    __dorfSlotEls().forEach(({sid, gid, level: lvl, empty})=>{
      if(!gid || empty) return;
      if(!map[gid] || lvl < map[gid].level) map[gid] = { slot: sid, level: lvl };
    });
    return map;
  }
  function getLearnedPrereqs(){ try{ return JSON.parse(localStorage.getItem("lina_learned_prereq")||"{}"); }catch(e){ return {}; } }
  function saveLearnedPrereq(gid, reqs){ try{ const all=getLearnedPrereqs(); all[String(gid)]=reqs; localStorage.setItem("lina_learned_prereq", JSON.stringify(all)); }catch(e){} }
  const BUILDING_NAME_TO_GID = {"Main Building":15,"Rally Point":16,"Marketplace":17,"Embassy":18,"Barracks":19,"Stable":20,"Workshop":21,"Academy":22,"Cranny":23,"Town Hall":24,"Residence":25,"Palace":26,"Treasury":27,"Trade Office":28,"Great Barracks":29,"Great Stable":30,"City Wall":31,"Earth Wall":33,"Palisade":32,"Brickyard":6,"Iron Foundry":7,"Grain Mill":8,"Bakery":9,"Sawmill":5,"Warehouse":10,"Granary":11,"Blacksmith":13,"Armoury":13,"Smithy":13,"Tournament Square":14,"Hero's Mansion":37,"Stonemason":34,"Brewery":35,"Trapper":36,"Great Warehouse":38,"Great Granary":39,"Horse Drinking Trough":41};
  function learnPrereqsFromPage(){
    // DISABLED: نسخه قبلی کل صفحه build.php رو اسکن می‌کرد و همه ساختمون‌های لیست رو به‌عنوان پیش‌نیاز یاد می‌گرفت
    // مثلاً برای Warehouse یاد گرفته بود: Granary+MB3+MB5+Embassy+MB10+Academy10+Marketplace20+Stable10+Rally10+Stable20
    // که کاملاً غلطه و باعث می‌شد Hospital / Great Barracks / Palisade برای همیشه قفل بمونن
    // حالا فقط جدول ثابت PATTERN_PREREQ_BY_NAME استفاده می‌شه + پاک کردن یادگیری‌های غلط قبلی
    try{ localStorage.removeItem("lina_learned_prereq_name"); localStorage.removeItem("lina_learned_prereq"); }catch(e){}
    return;
  }
  // FIX: اسلات 40 فقط دیوار می‌شه ساخت - نژاد و اسم مهم نیست، هر دکمه Constructی که اونجا هست یعنی دیوار
  function findAnyConstructButton(){
    for(const b of [...document.querySelectorAll('button, a')]){
      if(!b || b.disabled) continue;
      if(String(b.className||"").includes("gold")) continue;
      const t = (b.textContent||"").trim();
      if(/faster|%/i.test(t)) continue;
      if(/^\s*construct building\s*$/i.test(t)) return b;
    }
    for(const b of [...document.querySelectorAll('button, a')]){
      if(!b || b.disabled) continue;
      if(String(b.className||"").includes("gold")) continue;
      const t = (b.textContent||"").trim();
      if(/faster|%/i.test(t)) continue;
      if(/(construct|build)/i.test(t)) return b;
    }
    return null;
  }
  function findConstructButtonByName(targetName){
    if(!targetName){ const p=getPatternPending(); if(p && p.name) return findConstructButtonByName(p.name); return null; }
    const want = normName(targetName).toLowerCase();
    // FIX: دیوار با نژاد عوض می‌شه (City Wall / Palisade / Earth Wall) - هر سه تا هم‌ارزن
    const WALL_NAMES = ["city wall","palisade","earth wall"];
    const isWall = WALL_NAMES.includes(want);
    // FIX: تیتر کارت‌ها توی این سرور شماره‌دارن: "2. Warehouse" - اول شماره رو پاک می‌کنیم
    // بعد برای هر دکمه Construct، نزدیک‌ترین تیتر قبلش رو چک می‌کنیم که مال همون ساختمون باشه (نه Cranny و نه کارت بعدی)
    // دکمه "Construct 25% faster" (طلایی/پریمیوم) حذف می‌شه - فقط "Construct building" معمولی
    const stripNum = (s) => normName(s).replace(/^\d+\.\s*/, "").toLowerCase();
    const nameMatches = (s) => isWall ? WALL_NAMES.includes(stripNum(s)) : stripNum(s) === want;
    const heads = [...document.querySelectorAll('h1, h2, h3, h4, h5, .title, .name, .buildName, .buildingName, div, li, span, p')].filter(el => nameMatches(el.textContent));
    const isConstructBtn = (b) => {
      if(!b || b.disabled) return false;
      if(String(b.className||"").includes("gold")) return false;
      const t = (b.textContent||"").trim();
      if(/faster|%/i.test(t)) return false;
      return /(construct|build|upgrade)/i.test(t);
    };
    const btns = [...document.querySelectorAll('button, a')].filter(isConstructBtn);
    const nearestHead = (btn) => {
      let best = null;
      for(const h of heads){
        if(h.compareDocumentPosition(btn) & Node.DOCUMENT_POSITION_FOLLOWING) best = h;
        else break;
      }
      return best;
    };
    // پاس ۱: دکمه دقیق "Construct building"
    for(const btn of btns){
      if(!/^\s*construct building\s*$/i.test(btn.textContent||"")) continue;
      const h = nearestHead(btn);
      if(h && nameMatches(h.textContent)) return btn;
    }
    // پاس ۲: هر دکمه Construct/Build/Upgrade دیگه
    for(const btn of btns){
      const h = nearestHead(btn);
      if(h && nameMatches(h.textContent)) return btn;
    }
    return null;
  }
  function getMissingPrereq(targetGid){
    const learned = getLearnedPrereqs()[String(targetGid)];
    const reqs = learned || PATTERN_PREREQ[String(targetGid)] || [];
    const map = getVillageBuildingsMap();
    for(const [needGid, needLvl] of reqs){
      const have = map[String(needGid)];
      if(!have || have.level < needLvl) return { gid: needGid, needLvl, slot: have?.slot || null, haveLvl: have?.level || 0 };
    }
    return null;
  }
  // ─── State ───
  function getState() { try { return JSON.parse(localStorage.getItem(KEY_STATE)) || {}; } catch { return {}; } }
  function setState(s) { localStorage.setItem(KEY_STATE, JSON.stringify(s)); }
  function getVillageSettings() { try { return JSON.parse(localStorage.getItem(VILLAGE_SETTINGS_KEY)) || {}; } catch { return {}; } }
  function saveVillageSettings(s) { localStorage.setItem(VILLAGE_SETTINGS_KEY, JSON.stringify(s)); }
  function isActive() {
    return localStorage.getItem(KEY_ACTIVE) === "1" &&
           localStorage.getItem("lina_stop_now") !== "1" &&
           localStorage.getItem("lina_manual_stop") !== "1";
  }


  // ─── Watchdog ───
  let watchdogTimer = null;
  function startWatchdog() {
    stopWatchdog();
    if (isActive()) {
      watchdogTimer = setTimeout(() => {
        log("⏰ Watchdog triggered! Refreshing...");
        window.location.reload();
      }, WATCHDOG_MS);
    }
  }
  function stopWatchdog() { if (watchdogTimer) { clearTimeout(watchdogTimer); watchdogTimer = null; } }
  startWatchdog();


  // ─── Village helpers ───
  function getCurrentVillageIdFromDOM() {
    const active = document.querySelector('.listEntry.village.active, .village.active');
    return active?.getAttribute('data-did') || null;
  }
  function getCurrentVillageId() {
    return getCurrentVillageIdFromDOM()
        || new URLSearchParams(location.search).get("newdid")
        || getState().villages?.[getState().index]?.id
        || null;
  }


  // ─── Capital detection: کپیتال منابع تا 25 میره، معمولی تا 10 ───
  // منبع اصلی: پروفایل -> <table class="villages"> -> <td class="name"><a href="/karte.php?d=111965"> + <span class="additionalInfo">(Capital)</span>
  function detectCapitalFromDOM(){
    let found = null
    document.querySelectorAll('span.additionalInfo').forEach(sp=>{
      if(!/capital/i.test(sp.textContent || "")) return;
      const scope = sp.closest('tr') || sp.closest('td') || sp.parentElement;
      const a = scope?.querySelector('a[href*="karte.php?d="]');
      const m = a?.getAttribute('href')?.match(/[?&]d=(\d+)/);
      if(m) found = m[1];
    });
    if(found){ localStorage.setItem(`lina_capital_${found}`, "1"); return found; }
    return null;
  }
  let _capitalFetchPromise = null;
  function fetchCapitalFromProfile(){
    if(_capitalFetchPromise) return _capitalFetchPromise;
    _capitalFetchPromise = (async ()=>{
      for(const url of ["/profil", "/profil.php", "/spieler.php"]){
        try{
          const res = await fetch(url, { credentials: "same-origin" });
          if(!res.ok) continue;
          const html = await res.text();
          if(!html.includes('villages')) continue;
          const doc = new DOMParser().parseFromString(html, "text/html");
          let foundAny = false;
          doc.querySelectorAll('table.villages tbody tr').forEach(tr=>{
            const nameTd = tr.querySelector('td.name'); if(!nameTd) return;
            foundAny = true;
            const isCap = /capital/i.test(nameTd.querySelector('span.additionalInfo')?.textContent || "");
            const m = nameTd.querySelector('a[href*="karte.php?d="]')?.getAttribute('href')?.match(/[?&]d=(\d+)/);
            if(!m) return;
            if(isCap){ localStorage.setItem("lina_capital_" + m[1], "1"); } if(false){ localStorage.setItem(`lina_capital_{url}): #${m[1]}`); }
          });
          if(foundAny) break;
        }catch(e){}
      }
    })();
    return _capitalFetchPromise;
  }
  function isCapitalVillage(vid){
    vid = vid || getCurrentVillageId();
    if(!vid) return false;
    if(localStorage.getItem(`lina_capital_$${vid}`) === "1") return true;
    if(detectCapitalFromDOM() === String(vid)) return true;
    if(localStorage.getItem(`lina_capital_$${vid}`) === "1") return true;
    const els = document.querySelectorAll('a[href*="build.php?id="]');
    for(const el of els){
      const sid = extractSlotId(el); if(!sid) continue;
      const nid = parseInt(sid); if(nid < 1 || nid > 18) continue;
      if(extractLevel(el) > 10){ localStorage.setItem(`lina_capital_$${vid}`, "1"); return true; }
    }
    fetchCapitalFromProfile();
    return false;
  }
  function getResourceMaxLevel(vid){ return isCapitalVillage(vid) ? 25 : 10; }
  function syncCapitalFlag(){
    const vid = getCurrentVillageId(); if(!vid) return;
    if(isCapitalVillage(vid)){ try{ window.__lina_capital__ = window.__lina_capital__ || {}; window.__lina_capital__[vid] = true; }catch(e){} }
  }
  function syncIndexWithCurrentVillage() {
    const s = getState();
    if (!s.villages?.length) return;
    const currentId = getCurrentVillageIdFromDOM() || new URLSearchParams(location.search).get("newdid");
    if (!currentId) return;
    const idx = s.villages.findIndex(v => v.id === currentId);
    if (idx >= 0 && idx !== s.index) {
      log(`🔄 Sync index: ${s.index} → ${idx} (current: ${currentId})`);
      s.index = idx;
      setState(s);
    }
  }


  function refreshVillages() {
    let nodes = document.querySelectorAll(".listEntry.village");
    if (!nodes.length) nodes = document.querySelectorAll("[data-did]");
    if (!nodes.length) nodes = document.querySelectorAll(".villageList a, #villageList a, .listEntry");
    if (!nodes.length) return getState().villages || [];
    const list = [];
    const settings = getVillageSettings();
    let changed = false;
    nodes.forEach(n => {
      const id = n.getAttribute("data-did");
      if (!id) return;
      const name = n.querySelector(".name")?.innerText.trim() || "Unknown";
      const active = n.classList.contains("active");
      if (!settings[id]) { settings[id] = { dorf1: true, dorf2: true }; changed = true; }
      list.push({
        id, name, active,
        dorf1: settings[id].dorf1 !== false,
        dorf2: settings[id].dorf2 !== false,
        capital: settings[id].capital === true,
        pattern: settings[id].pattern || (getState().villages||[]).find(v=>String(v.id)===String(id))?.pattern || "capital"
      });
    });
    if (changed) saveVillageSettings(settings);
    const oldState = getState();
    const oldCurrentId = oldState.villages?.[oldState.index]?.id;
    let newIndex = 0;
    if (oldCurrentId) {
      const idx = list.findIndex(v => v.id === oldCurrentId);
      if (idx >= 0) newIndex = idx;
    }
    setState({ villages: list, index: newIndex, currentPage: oldState.currentPage || "dorf1" });
    try { chrome.storage?.local?.set?.({ villages: list }); } catch (e) {}
    log(`Refreshed villages: {newIndex}`);
    return list;
  }


  // ─── Extractors ───
  function extractSlotId(el) {
    if (!el) return null;
    const href = el.getAttribute('href') || "";
    let m = href.match(/[?&]id=(\d+)/);
    if (m) return m[1];
    const aid = el.getAttribute("data-aid");
    if (aid) return aid;
    m = (el.className || "").match(/buildingSlot(\d+)/);
    if (m) return m[1];
    return null;
  }
  function extractLevel(el) {
    if (!el) return 0;
    const dl = el.getAttribute('data-level');
    if (dl && !isNaN(dl)) return parseInt(dl);
    const label = el.querySelector(".labelLayer");
    if (label?.textContent) {
      const l = parseInt(label.textContent.trim());
      if (!isNaN(l)) return l;
    }
    const m = (el.className || "").match(/\blevel(\d+)\b/);
    if (m) return parseInt(m[1]);
    return 0;
  }
  function isGoodLevel(el) {
    return el?.classList?.contains("good") && el.classList.contains("level");
  }


  // ─── Analyzers ───
  function analyzeResources() {
    try{ const _vid = getCurrentVillageId(); if(_vid && isDorf1Page()) captureDorf1Fields(_vid); }catch(e){} // FIX: لول مزرعه‌ها هر بار که از Dorf1 رد می‌شیم ذخیره بشن، تا گیت ۵ تا ساختمون منبعی با عدد واقعی کار کنه
    const all = document.querySelectorAll('a[href*="build.php?id="]');
    const list = [];
    all.forEach(el => {
      const sid = extractSlotId(el);
      if (!sid) return;
      const nid = parseInt(sid);
      if (nid < 1 || nid > 18) return;
      if (!isGoodLevel(el)) return; // فقط گود باشد
      if (Date.now() < parseInt(localStorage.getItem(`skip_slot_${getCurrentVillageId()}_${sid}`) || "0")) return; // چک کردن قفل 10 ثانیه ای
      const lvl = extractLevel(el);
      
      if (lvl >= 0) list.push({ id: sid, level: lvl, element: el });
    });
    return list;
  }


  function analyzeBuildings() {
    const all = __dorfSlotEls();
    const map = new Map();
    all.forEach(({el: slotDiv, gid: _gid}) => {
      const sid = slotDiv.getAttribute('data-aid') || extractSlotId(slotDiv);
      if (!sid) return;
      const nid = parseInt(sid);
      if (nid < 19 || nid > 40) return;
      
      const gid = slotDiv.getAttribute('data-gid') || _gid;
      const href = slotDiv.querySelector('a')?.getAttribute('href') || "";
      
      // فقط سفارت (18) و کرانی (23) ممنوع است
      if (gid === "18" || gid === "23" || href.includes("gid=18") || href.includes("gid=23")) return;
      
      // فقط ساختمانی که نشانگر دقیق ارتقای سبز را دارد باید قبل از اسلات خالی انتخاب شود.
      const innerGood = slotDiv.querySelector('a.level.colorLayer.good');
      if (!innerGood) return; 
      
      if (map.has(sid)) return;
      
      const lvl = extractLevel(innerGood) || extractLevel(slotDiv);
      if (lvl >= 0) map.set(sid, { id: sid, level: lvl, element: slotDiv });
    });
    return Array.from(map.values());
  }


  async function tryUpgradeOneItem(analyzer, pageType) {
    const items = analyzer();
    if (!items.length) return "empty";
    
    // انتخاب کمترین لول
    items.sort((a, b) => a.level - b.level);
    const target = items[0];
    log(`🎯 Selected ${pageType}: slot ${target.id} (lvl ${target.level})`);
    
    if (!isActive()) return "stopped";
    stopWatchdog();
    
    // تاخیر حذف شد - navTo خودش صبر می‌کند
    await sleep(10);
    
    await navTo(`/build.php?id=${target.id}`);
    return "navigated";
  }


  // ─── Build page ───
  function findUpgradeButton() {
    // 1. دقیقا همون دکمه اصلی که تو HTML فرستادی (تگ button با کلاس green و build)
    const exactBtn = document.querySelector('button.green.build, button.green.contractLink');
    if (exactBtn && !exactBtn.disabled && !exactBtn.className.includes("gold")) {
        return exactBtn;
    }


    // 2. اگر نبود، هر تگ button که متن "Upgrade" داشته باشه
    const allBtns = document.querySelectorAll('button');
    for (const b of allBtns) {
      if (b.disabled) continue;
      if (b.className.includes("gold")) continue;
      if ((b.textContent || "").trim().includes("Upgrade")) {
        return b;
      }
    }
    return null;
  }


  async function handleBuildPage() {
    try{ learnPrereqsFromPage(); }catch(e){}
    log(`📄 Build page: waiting for green button...`);
    const start = Date.now();


    if (new URLSearchParams(location.search).get("tt") === "99") {
      log("📋 Farm list page — skipping build handling");
      return "farm-list-page";
    }


    // ADD-ONLY: حالت پر کردن الگو (اومدیم از اسلات خالی Dorf2)
    const pending = getPatternPending();
    const urlParams = new URLSearchParams(location.search);
    if (pending && urlParams.get("id") === String(pending.slot)) {
      let constructBtn = null;
      // FIX: pending گاهی فقط gid داره و name نداره (undefined) -> اسم رو از روی gid دربیار، وگرنه دکمه‌یاب دنبال اسم خالی می‌گرده و هیچی پیدا نمی‌کنه
      const pendingName = pending.name || Object.keys(NAME_TO_GID_FULL).find(k=>NAME_TO_GID_FULL[k]===Number(pending.gid)) || "";
      const pStart = Date.now();
      let triedUrlFallback = false;
      let triedCatClick = false;
      while (Date.now() - pStart < 6000) {
        if (!isActive()) return "stopped";
        const cat = getCategoryForGid(pending.gid);
        constructBtn = (String(pending.slot) === "40") ? findAnyConstructButton() : (findConstructButton(pending.gid) || findConstructButtonByName(pendingName));
        if (constructBtn) break;
        if (cat && !triedCatClick) { triedCatClick = true; clickCategoryTab(cat); }
        await sleep(300);
        constructBtn = (String(pending.slot) === "40") ? findAnyConstructButton() : (findConstructButton(pending.gid) || findConstructButtonByName(pendingName));
        // ⛔ ممنوع: هیچ‌وقت findUpgradeButton / دکمه سبز صفحه رو به‌عنوان fallback نزن!
        // اون دکمه، دکمه اولین ساختمون لیست کتگوریه (مثلاً Stable / Cranny / Embassy) نه ساختمونی که pending می‌گه.
        // اگه دکمه دقیق پیدا نشد -> null -> بات اسلات رو رد می‌کنه، نه اینکه ساختمون اشتباه بسازه.
        if (constructBtn) break;
        if (!triedUrlFallback && Date.now() - pStart > 2500 && cat) {
          triedUrlFallback = true;
          // ⛔ پلن B حذف شد: کلیک روی "دکمه سبز صفحه" دقیقاً همون چیزی بود که Cranny/Embassy/Stable/Workshop اشتباهی ساخت.
          log(`🧩 Pattern: دکمه دقیق ${pendingName} پیدا نشد - ساختمون اشتباه نمی‌سازم، اسلات ${pending.slot} رو ۱۰ دقیقه اسکیپ می‌کنم`);
          try{ if(pending.vid) localStorage.setItem(`skip_slot_${pending.vid}_${pending.slot}`, String(Date.now() + 10*60*1000)); markPatternFailed(String(pending.slot)); }catch(e){}
          setPatternPending(null);
          stopWatchdog();
          await navTo("/dorf2.php");
          return "pattern-direct";
          const u = new URL(location.href);
          if (u.searchParams.get("category") != String(cat)) {
            log(`🧩 Pattern: تب {pending.slot}&category=${cat}`);
            stopWatchdog();
            window.location.href = `/build.php?id={cat}`;
            return "category-retry";
          }
        }
        await sleep(200);
      }
      if (constructBtn) {
        log(`🧩 Pattern: Construct ${pendingName} in slot ${pending.slot} (by NAME)`);
        if (pending.vid) localStorage.setItem(`skip_slot_${pending.vid}_${pending.slot}`, (Date.now() + 10000).toString());
        setPatternPending(null);
        constructBtn.click();
        await sleep(200);
        return "success";
      }
      try{ const btns = [...document.querySelectorAll('button, a')].slice(0,20).map(el=>((el.textContent||"").trim().slice(0,30) + " | " + (el.getAttribute('onclick')||el.getAttribute('href')||"").slice(0,60))); log(`🧩 Pattern: دکمه‌های صفحه 40 = ${JSON.stringify(btns)}`); }catch(e){}
      const hasMasterBuilderOnly = [...document.querySelectorAll('button, a')].some(el => /Construct with master builder/i.test(el.textContent || ""));
      if (hasMasterBuilderOnly) { log(`🧩 Pattern: صف ساخت پره (فقط مستر بیلدر هست) - slot ${pending.slot} رو قفل حساب نمی‌کنم، برمی‌گردم dorf2`); }
      else { log(`🧩 Pattern: gid ${pending.gid} locked in slot ${pending.slot} - skipping 60s`); }
      if (pending.vid && !hasMasterBuilderOnly) { markPatternAttempted(pending.vid, pending.slot); localStorage.setItem(`lina_pattern_just_locked_${pending.vid}`, "1"); }
      setPatternPending(null);
      stopWatchdog();
      await navTo("/dorf2.php");
      return "pattern-locked";
    }
    if (pending) setPatternPending(null);
    let btn = null;
    while (Date.now() - start < 4000) {
      if (!isActive()) return "stopped";
      const url = window.location.href;
      if (url.includes("gid=23") || url.includes("gid=18")) {
        log("⛔ Forbidden building, leaving");
        return "forbidden";
      }
      btn = findUpgradeButton();
      if (btn) break;
      await sleep(50);
    }
    if (!btn) {
      log(`❌ No green button — leaving page`);
      return "failed";
    }
    log(`✅ Clicking upgrade button [${btn.textContent.trim()})`);
    
    // قفل کردن اسلات برای 10 ثانیه تا سرور فرصت کنه وضعیت رو آپدیت کنه و ربات لوپ نشه
    const currentUrl = new URL(location.href);
    const slotId = currentUrl.searchParams.get("id");
    const vid = getCurrentVillageId();
    if (slotId && vid) {
      const skipUntil = (Date.now() + 10000).toString();
      localStorage.setItem(`skip_slot_${vid}_${slotId}`, skipUntil);
      localStorage.setItem(`skip_slot_$${vid}_${slotId}`, skipUntil);
    }
    
    btn.click();
    await sleep(200); // صبر کوتاه بعد از کلیک
    return "success";
  }


  // ─── Village rotation (بدون هیچ استراحتی) ───
  async function goNextVillage() {
    const s = getState();
    if (!s.villages?.length) {
      await navTo(dorf1Url());
      return;
    }
    const settings = getVillageSettings();
    log(`🔀 Rotating from village ${s.villages[s.index]?.id}`);
    // دهکده‌ای که Dorf1ـش کامل شده، مستقیم می‌ره Dorf2 — دیگه صفحه Dorf1 رو باز نمی‌کنه
    const destFor = (v, vs) => (!vs.dorf1 && vs.dorf2) ? "/dorf2.php?newdid=" + v.id : dorf1Url(v.id);
    const pageFor = (vs) => (!vs.dorf1 && vs.dorf2) ? "dorf2" : "dorf1";


    let nextIndex = (s.index + 1) % s.villages.length;


    // اگر فقط یک دهکده داریم
    if (s.villages.length <= 1) {
        const only = s.villages[s.index];
        const vsOnly = settings[only.id] || { dorf1: true, dorf2: true };
        s.currentPage = pageFor(vsOnly);
        setState(s);
        await navTo(destFor(only, vsOnly));
        return;
    }


    let attempts = 0;
    while (attempts < s.villages.length) {
      const next = s.villages[nextIndex];
      const vs = settings[next.id] || { dorf1: true, dorf2: true };
      if (vs.dorf1 || vs.dorf2) {
        // اگر همه دهکده ها رو گشتیم و برگشتیم به خودمان
        if (next.id === s.villages[s.index].id) {
           s.currentPage = pageFor(vs);
           setState(s);
           await navTo(destFor(next, vs));
           return;
        }


        s.index = nextIndex;
        s.currentPage = pageFor(vs);
        setState(s);
        log(`🏘️ → Village "${next.id})`);
        stopWatchdog();
        await navTo(destFor(next, vs));
        return;
      }
      log(`⏭️ Skip "${next.name}" (disabled)`);
      nextIndex = (nextIndex + 1) % s.villages.length;
      attempts++;
    }


    // اگر همه disable بودند
    s.index = 0;
    s.currentPage = "dorf1";
    setState(s);
    await navTo(dorf1Url());
  }


  // ─── ADVENTURE CHECK ───
  function checkAdventureIfNeeded() {
    try {
      if (localStorage.getItem(KEY_ACTIVE) !== "1") return false;
      if (localStorage.getItem("lina_paused_for_adventure") === "1") return false;
      if (localStorage.getItem("lina_manual_stop") === "1") return false;


      if (!document.querySelector("i.heroHome")) return false;


      const now = Date.now();
      const lastCheck = parseInt(localStorage.getItem(ADVENTURE_CHECK_KEY) || "0");
      if (now - lastCheck < ADVENTURE_INTERVAL) return false;


      localStorage.setItem(ADVENTURE_CHECK_KEY, now.toString());


      const adventureBtn = document.querySelector('a.layoutButton.adventure.green, a[href*="/hero/adventures"], a[href*="/hero.php?t=3"]');
      if (!adventureBtn) return false;


      const contentDiv = adventureBtn.querySelector('.content');
      let adventureCount = 0;
      if (contentDiv) adventureCount = parseInt(contentDiv.textContent.trim()) || 0;


      if (adventureCount <= 0) return false;


      log(`🎯 Adventure available: ${adventureCount} → PAUSING bot`);
      const adventureUrl = adventureBtn.getAttribute('href');


      localStorage.setItem("lina_paused_for_adventure", "1");
      localStorage.setItem("lina_previous_url", window.location.href);
      localStorage.removeItem(KEY_ACTIVE);
      stopWatchdog();


      window.location.href = adventureUrl;
      return true;
    } catch (e) {
      return false;
    }
  }


  // ─── Farm List check ───
  async function checkFarmListIfNeeded() {
    try {
      if (localStorage.getItem(KEY_ACTIVE) !== "1") return false;
      if (localStorage.getItem("lina_paused_for_adventure") === "1") return false;
      if (localStorage.getItem("lina_paused_for_farmlist") === "1") return false;
      if (localStorage.getItem("lina_manual_stop") === "1") return false;
      if (!isDorfPage()) return false;

      const forced = localStorage.getItem("lina_farmlist_force_run") === "1";
      const cfg = await getFarmListSettings();
      if (!cfg.farmListEnabled && !forced) {
        localStorage.removeItem("lina_farmlist_next_run");
        return false;
      }
      const min = Math.min(60, Math.max(1, Number(cfg.farmListMinMin) || 2));
      const max = Math.max(min, Math.min(60, Number(cfg.farmListMaxMin) || 3));
      const previousMin = localStorage.getItem("lina_farmlist_min_min");
      const previousMax = localStorage.getItem("lina_farmlist_max_min");
      const rangeChanged = previousMin !== null &&
        (previousMin !== String(min) || previousMax !== String(max));
      localStorage.setItem("lina_farmlist_min_min", String(min));
      localStorage.setItem("lina_farmlist_max_min", String(max));


      let next = parseInt(localStorage.getItem("lina_farmlist_next_run") || "0");
      const staleDeadline = next > Date.now() + max * 60000 + 1000;
      if (forced) {
        localStorage.removeItem("lina_farmlist_force_run");
      } else if (!next || rangeChanged || staleDeadline) {
        const scheduled = Date.now() + (min + Math.random() * (max - min)) * 60000;
        localStorage.setItem("lina_farmlist_next_run", scheduled.toString());
        const reason = rangeChanged
          ? "interval changed"
          : staleDeadline ? "stale deadline reset" : "first run";
        log(`🚜 Farm list ${reason} — next run in ~${Math.round((scheduled - Date.now()) / 60000)} min`);
        return false;
      } else if (Date.now() < next) return false;


      log(`🚜 Farm list due — triggering`);


      localStorage.setItem("lina_paused_for_farmlist", "1");
      localStorage.setItem("lina_farmlist_prev_url", location.href);
      localStorage.removeItem(KEY_ACTIVE);
      stopWatchdog();


      window.location.href = "/build.php?tt=99&id=39";
      return true;
    } catch (e) {
      log(`⚠️ Farm-list check failed: ${e.message}`);
      return false;
    }
  }


  // ─── Main cycle ───
  async function startCycle() {
    try {
      try {
        const r = await chrome.storage?.local?.get?.(["botSpeed"]);
        if (typeof r?.botSpeed === "number" && r.botSpeed !== SPEED) {
          SPEED = r.botSpeed;
          recalcSpeed();
        }
      } catch (e) {}


      if (localStorage.getItem("lina_manual_stop") === "1" || localStorage.getItem("lina_stop_now") === "1") { log("🛑 startCycle blocked - bot is stopped"); return; }
      log(`▶️ startCycle on ${location.pathname} (speed ${SPEED})`);
      localStorage.removeItem("lina_stop_now");
      localStorage.setItem(KEY_ACTIVE, "1");
      startWatchdog();


      if (isDorfPage()) {
        if (checkAdventureIfNeeded()) return;
        if (await checkFarmListIfNeeded()) return;
      }


      let s = getState();
      if (!s.villages?.length) {
        s.villages = refreshVillages();
        setState(s);
      }
      syncIndexWithCurrentVillage();
      s = getState();


      const currentVillage = s.villages[s.index];
      if (!currentVillage) {
        await navTo(dorf1Url());
        return;
      }
      const vid = currentVillage.id;
      let vs = getVillageSettings()[vid] || { dorf1: true, dorf2: true };
      log(`📍 Village "${vid}) | dorf1=${vs.dorf2} | page=${s.currentPage}`);


      // BUILD.PHP
      if (location.pathname.includes("/build.php")) {
        if (new URLSearchParams(location.search).get("tt") === "99") return;
        
        const result = await handleBuildPage();
        if (result === "stopped") return;
        
        const returnTo = s.currentPage === "dorf1" ? dorf1Url() : "/dorf2.php";
        log(`↩️ Returning to ${returnTo}`);
        stopWatchdog();
        await navTo(returnTo);
        return;
      }


      // DORF1
      if (isDorf1Page()) {
        s.currentPage = "dorf1";
        setState(s);
        captureDorf1Fields(vid); // فقط می‌خونیم برای گیت تکی - ترتیب اجباری نیست، Dorf2 موازی جلو می‌ره
        await checkVillageCompletion(vid, "dorf1");
        vs = getVillageSettings()[vid] || vs;
        if (!vs.dorf1) {
          if (vs.dorf2) { await navTo("/dorf2.php"); }
          else { goNextVillage(); }
          return;
        }
        
        const result = await tryUpgradeOneItem(analyzeResources, "resource");
        if (result === "navigated" || result === "stopped") return;
        
        // اگر هیچ منبعی نبود برو دورف 2
        if (vs.dorf2) {
          await navTo("/dorf2.php");
        } else {
          goNextVillage();
        }
        return;
      }


      // DORF2
      if (isDorf2Page()) {
        s.currentPage = "dorf2";
        setState(s);
        await checkVillageCompletion(vid, "dorf2");
        vs = getVillageSettings()[vid] || vs;
        if (!vs.dorf2) {
          goNextVillage();
          return;
        }

        const greenBuildings = [...document.querySelectorAll('a.level.colorLayer.good[href*="build.php?id="]')]
          .map(element => {
            const href = element.getAttribute("href");
            const slotId = new URL(href, location.origin).searchParams.get("id");
            return { id: slotId, level: extractLevel(element), element };
          })
          .filter(building => {
            const slotId = Number(building.id);
            return slotId >= 19 && slotId <= 40 && Number.isFinite(building.level);
          });
        if (greenBuildings.length) {
          greenBuildings.sort((a, b) => a.level - b.level);
          const target = greenBuildings[0];
          log(`🎯 Green upgrade first: slot ${target.id} (lvl ${target.level}; found ${greenBuildings.length})`);
          if (!isActive()) return;
          stopWatchdog();
          await navTo(`/build.php?id=${target.id}`);
          return;
        }
        log("🟢 No green upgrades; checking buildable empty slots");
        
        // ─── منطق نهایی Dorf2 (قفل‌شده): یه اسکن = هر دو لیست ───
        const scan = scanDorf2Once();
        log(`🧩 Dorf2 scan: buildable=[{scan.unlockers.map(u=>u.id).join(',')}] locked=[${scan.locked.map(l=>l.id).join(',')}]`);
        if (scan.buildable.length) {
          const target = scan.buildable[0];
          log(`🧩 Pattern: اسلات خالی قابل ساخت ${target.id} -> gid ${target.gid}`);
          setPatternPending({ vid, slot: target.id, gid: target.gid, ts: Date.now() });
          stopWatchdog();
          await navTo(`/build.php?id=${target.id}`);
          return;
        }
        if (scan.unlockers.length) {
          // اولویت با قفل‌گشایی که کمترین لول رو داره (زودتر باز می‌کنه)
          scan.unlockers.sort((a,b)=>a.level-b.level);
          const target = scan.unlockers[0];
          log(`🧩 Pattern: هیچ اسلات قابل‌ساختی نیست، قفل‌گشا رو آپگرید می‌کنم: اسلات ${target.id} (lvl ${target.level})`);
          stopWatchdog();
          await navTo(`/build.php?id=${target.id}`);
          return;
        }
        // اگر هیچ آپگرید سبز یا اسلات خالیِ قابل‌ساختی نبود، برو دهکده بعد.
        goNextVillage();
        return;
      }


      await navTo(dorf1Url());
    } catch (e) {
      console.error("[LinaBot] Error in startCycle:", e);
    }
  }


  // ─── Public API ───
  window.CombinedBot = {
    isCapitalVillage,
    getResourceMaxLevel,
    refreshVillages,
    startCycle,
    stopCycle: () => {
      localStorage.removeItem(KEY_ACTIVE);
      localStorage.setItem("lina_stop_now", "1");
      localStorage.setItem("lina_manual_stop", "1");
      stopWatchdog();
      log("🛑 Bot stopped");
    },
    goNextVillage,
    getSpeed: () => ({ speed: SPEED, multiplier: SPEED_MULT }),
    getState: () => getState(),
    checkAdventureIfNeeded,
  };


  // ─── RECOVERY ───
  if (localStorage.getItem("lina_paused_for_adventure") === "1" &&
      (isDorfPage() || location.pathname.includes("/build.php"))) {
    localStorage.removeItem("lina_paused_for_adventure");
    localStorage.removeItem("lina_previous_url");
    localStorage.setItem(KEY_ACTIVE, "1");
    localStorage.removeItem("lina_stop_now");
    localStorage.setItem(ADVENTURE_CHECK_KEY, Date.now().toString());
  }


  if (localStorage.getItem("lina_paused_for_farmlist") === "1" &&
      (isDorfPage() ||
       (location.pathname.includes("/build.php") && !location.search.includes("tt=99")))) {
    localStorage.removeItem("lina_paused_for_farmlist");
    localStorage.removeItem("lina_farmlist_prev_url");
    localStorage.removeItem("lina_farmlist_just_clicked");
    localStorage.removeItem("lina_farmlist_attempts");
    localStorage.setItem("lina_farmlist_last_run", Date.now().toString());
    localStorage.setItem(KEY_ACTIVE, "1");
    localStorage.removeItem("lina_stop_now");
    (async () => {
      try {
        const cfg = await chrome.storage?.local?.get?.(["farmListMinMin", "farmListMaxMin"]);
        const min = Number(cfg?.farmListMinMin) || 2;
        const max = Number(cfg?.farmListMaxMin) || 3;
        const next = Date.now() + (min + Math.random() * (max - min)) * 60000;
        localStorage.setItem("lina_farmlist_next_run", next.toString());
      } catch (e) {
        localStorage.setItem("lina_farmlist_next_run", (Date.now() + 3 * 60000).toString());
      }
    })();
  }


  if (localStorage.getItem(KEY_ACTIVE) === "1" && localStorage.getItem("lina_manual_stop") !== "1") {
    setTimeout(() => startCycle(), rand(50, 150));
  }


  log("Ready");
})();




























// ─── CAPITAL PATTERN - by NAME (not gid/slot) - from user's live village ───
// User confirmed: the 22 buildings list IS the capital.
// This is the capital's current state, used as CAPITAL pattern base.
const CAPITAL_PATTERN_NAMES = ["Hospital","Tournament Square","Hero's Mansion","Smithy","Warehouse","Trade Office","Granary","Main Building","Warehouse","Treasury","Academy","Stable","Barracks","Bakery","Marketplace","Granary","Sawmill","Grain Mill","Iron Foundry","Brickyard","Rally Point","Palisade"];
// Note: Warehouse x2, Granary x2 = count by name, not just exists. Hospital name trimmed.
const CAPITAL_MAXED = ["Main Building","Rally Point","Warehouse","Granary","Marketplace","Academy","Stable"]; // Lv20 in capital




// ─── DEFENSIVE PATTERN - by NAME - from user's live defensive village ───
const DEFENSIVE_PATTERN_NAMES = ["Town Hall","Residence","Hero's Mansion","Smithy","Warehouse","Tournament Square","Granary","Main Building","Warehouse","Hospital","Academy","Great Barracks","Barracks","Bakery","Marketplace","Granary","Sawmill","Grain Mill","Iron Foundry","Brickyard","Rally Point","Palisade"];
// Defensive village state: Town Hall Lv20, Residence Lv20, Barracks Lv20, Rally Point Lv20, Warehouse Lv20, Granary Lv20
// Defensive markers vs capital: Town Hall + Residence + Great Barracks present, Treasury / Trade Office / Stable absent
const DEFENSIVE_MAXED = ["Town Hall","Residence","Barracks","Rally Point","Warehouse","Granary"];




// ─── OFFENSIVE PATTERN - by NAME - from user's live offensive village ───
// RULE: Levels are IGNORED. Bot only BUILDS. Prerequisites are LEARNED from game page, not hardcoded.
const OFFENSIVE_PATTERN_NAMES = ["Hospital","Tournament Square","Hero's Mansion","Smithy","Warehouse","Horse Drinking Trough","Granary","Main Building","Workshop","Treasury","Academy","Stable","Barracks","Great Barracks","Marketplace","Warehouse","Great Stable","Grain Mill","Granary","Bakery","Rally Point","City Wall"];
// Offensive markers vs others: Smithy, Workshop, Horse Drinking Trough, Great Barracks, Great Stable, City Wall present
// No Town Hall / Residence here (those were defensive). No Trade Office (that was capital).