// 少女藥師的獨語（yakushi）：規則核心。不碰 DOM、不讀寫 localStorage；畫面（yakushi.js）只呼叫這裡。
// 規則依據 docs/yakushi_game_design.md。案件資料由 yakushi_case_*.js（建置時從 site_src/yakushi_story/*.txt 劇本檔產生）用 registerCase() 登記。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  function H() { return root.PriTestYakushiHerbs; }

  // ---- 暫定數值（§5～§7） ----
  var START_STAMINA = 3;      // 體力：嚐 danger≥2 的藥材 -1，歸零強制休息
  var COLLAPSE_HOURS = 2;     // 體力歸零休息消耗的時辰
  var START_TRUST = 3;        // 指認時的信任
  // 時辰用完時還缺關鍵線索、而且還有路可查：卯卯自己覺得看得不夠仔細，追加時辰繼續調查（2026-12-30 使用者指定，每次用完都重新判斷）
  var EXTRA_HOURS = 3;
  var REMEDY_MAX_LEVEL = 3;   // 調藥錯誤惡化到這一級就被太醫接手
  var CASE_ORDER = ["case0", "case1", "case2", "case3", "case4", "case5", "case6"];
  var SLOTS = ["who", "what", "how", "why"];

  // ---- 日與時段（擴張計畫 M3a，2026-12-16 定案：一日 12 時辰，早午暮夜各 3）----
  var HOURS_PER_DAY = 12;
  var HOURS_PER_SLOT = 3;
  var SLOT_KEYS = ["morning", "noon", "dusk", "night"];
  var CASE_SLACK_DAYS = 1;    // 暫定：日曆沒寫「期限」時，比需要的時辰多給幾天（與 yakushi_script.py 一致）

  // 用沒有原型的物件，"__proto__"、"toString" 之類的鍵永遠查不到東西
  var cases = Object.create(null);
  function own(o, k) { return !!o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k); }
  function registerCase(def) { cases[def.id] = def; }
  function getCase(id) { return (typeof id === "string" && cases[id]) || null; }
  function cardDef(def, id) { return def && own(def.cards, id) ? def.cards[id] : null; }

  // ---- 日曆（yakushi_calendar.js 用 registerCalendar 登記）----
  var calendar = { volumes: [], entries: [] };
  function registerCalendar(cal) {
    calendar = cal && Array.isArray(cal.entries) && Array.isArray(cal.volumes) ? cal : { volumes: [], entries: [] };
  }
  function calendarEntry(caseId) {
    for (var i = 0; i < calendar.entries.length; i++) if (calendar.entries[i].caseId === caseId) return calendar.entries[i];
    return null;
  }
  function caseDays(caseId) {
    var e = calendarEntry(caseId), def = getCase(caseId);
    if (e && e.days > 0) return e.days;
    return Math.max(1, Math.ceil(((def && def.hours) || HOURS_PER_DAY) / HOURS_PER_DAY)) + CASE_SLACK_DAYS;
  }
  function storyStart(e) { return (e.day - 1) * HOURS_PER_DAY; }
  function clockOf(time) {
    var t = Math.max(0, Math.floor(Number(time)) || 0), h = t % HOURS_PER_DAY;
    return { day: Math.floor(t / HOURS_PER_DAY) + 1, slot: SLOT_KEYS[Math.floor(h / HOURS_PER_SLOT)], hour: h };
  }
  function volumeAt(day) {
    var v = calendar.entries.length ? calendar.entries[0].volume : null;
    calendar.entries.forEach(function (e) { if (e.day <= day) v = e.volume; });
    for (var i = 0; i < calendar.volumes.length; i++) if (calendar.volumes[i].id === v) return calendar.volumes[i];
    return null;
  }

  // ---- 信賴（M4，擴張計畫 §4.3）----
  var TRUST_MAX = 5;
  function trustOf(save, id) {
    var t = save && save.trust, n = t && typeof t === "object" && own(t, id) ? Math.floor(Number(t[id])) : 0;
    return isFinite(n) ? Math.max(0, Math.min(TRUST_MAX, n)) : 0;
  }
  function addTrust(save, id, n) {
    if (!save.trust || typeof save.trust !== "object" || Array.isArray(save.trust)) save.trust = {};
    var v = Math.max(0, Math.min(TRUST_MAX, trustOf(save, id) + (Math.floor(Number(n)) || 0)));
    save.trust[id] = v;
    return v;
  }

  // ---- 藥箱（M5，擴張計畫 §4.4）：物品＝藥材 id 或方劑 id（fm_ 開頭），值＝個數；總個數上限 SATCHEL_MAX ----
  var SATCHEL_MAX = 12;   // 暫定
  function sat(save) {
    if (!save.satchel || typeof save.satchel !== "object" || Array.isArray(save.satchel)) save.satchel = {};
    return save.satchel;
  }
  function satchelOf(save, id) { var s = sat(save), n = own(s, id) ? Math.floor(Number(s[id])) : 0; return isFinite(n) && n > 0 ? n : 0; }
  function satchelCount(save) { var s = sat(save), n = 0; Object.keys(s).forEach(function (k) { n += satchelOf(save, k); }); return n; }
  function satchelHas(save, id, n) { return satchelOf(save, id) >= (n == null ? 1 : n); }
  // 放得下幾個放幾個，回傳實際放進去的個數
  function satchelAdd(save, id, n) {
    n = n == null ? 1 : Math.max(0, Math.floor(Number(n)) || 0);
    var k = Math.min(n, Math.max(0, SATCHEL_MAX - satchelCount(save)));
    if (k > 0) sat(save)[id] = satchelOf(save, id) + k;
    return k;
  }
  function satchelTake(save, id, n) {
    n = n == null ? 1 : n;
    if (!(n > 0) || !satchelHas(save, id, n)) return false;
    var left = satchelOf(save, id) - n, s = sat(save);
    if (left > 0) s[id] = left; else delete s[id];
    return true;
  }
  // 拿到一味藥材：記進藥材冊，放得下就放進藥箱。fresh＝第一次認得；stored＝有放進藥箱
  function gainHerb(save, id) {
    var fresh = learnHerb(save, id);
    return { fresh: fresh, stored: satchelAdd(save, id, 1) === 1 };
  }
  // 只是認得（看過標本、別人教的）：記進藥材冊，不放進藥箱。回傳是不是第一次認得
  function learnHerb(save, id) {
    if (!save.herbsSeen || typeof save.herbsSeen !== "object") save.herbsSeen = {};
    var fresh = !(own(save.herbsSeen, id) && save.herbsSeen[id] === true);
    save.herbsSeen[id] = true;
    return fresh;
  }
  // 發獎勵（日課、支線、委託、餘韻共用）：錢、許可、藥材、見識、信賴。who：信賴沒寫對象時算誰的。回傳畫面要顯示的內容
  function grant(save, gives, who) {
    return (gives || []).map(function (g) {
      var o = { kind: g.kind };
      if (g.kind === "herb") { var h = gainHerb(save, g.id); o.id = g.id; o.fresh = h.fresh; o.stored = h.stored; }
      else if (g.kind === "learn") { o.id = g.id; o.fresh = learnHerb(save, g.id); }
      else {
        if (g.who) o.who = g.who;
        o.n = g.n;
        if (g.kind === "trust") o.total = addTrust(save, g.who || who, g.n);
        else if (g.kind === "money") save.money = (save.money || 0) + g.n;
        else if (g.kind === "pass") save.passes = (save.passes || 0) + g.n;
      }
      return o;
    });
  }

  function newSave() { return { v: 2, time: 0, active: null, unlocked: ["case0"], cases: {}, herbsSeen: {}, monologues: {}, castSeen: {},
      world: { met: {}, observed: {}, talked: {} }, money: 0, passes: 0, chores: { day: 0, done: {} }, trust: {}, quests: {},
      satchel: {}, gathered: {}, formulas: {}, requests: {}, reqDay: {}, placesSeen: {}, aftermath: [], outing: 0, outArea: "", dayLog: [], bookRead: {}, events: {}, scenes: {}, sceneSlot: 0, tips: {} }; }
  // v1 沒有日曆：時間放到「第一件還沒通關的案件」的劇情日早上；那案有進行中的 run，就接成日曆上的案件
  function migrateV1(s) {
    for (var i = 0; i < calendar.entries.length; i++) {
      var e = calendar.entries[i], c = own(s.cases, e.caseId) ? s.cases[e.caseId] : null;
      if (c && typeof c === "object" && c.cleared === true) { s.time = storyStart(e) + caseDays(e.caseId) * HOURS_PER_DAY; continue; }
      s.time = Math.max(s.time, storyStart(e));
      var run = c && typeof c === "object" ? c.run : null;
      if (run && typeof run === "object" && !Array.isArray(run) && run.phase !== "done") {
        run.world = true; run.spent = 0; run.synced = 0; s.active = e.caseId;
      }
      return;
    }
  }
  function normalizeSave(raw) {
    var s = newSave();
    if (!raw || typeof raw !== "object") return s;
    if (Array.isArray(raw.unlocked) && raw.unlocked.length) s.unlocked = raw.unlocked.slice();
    ["cases", "herbsSeen", "monologues", "castSeen"].forEach(function (k) {
      if (raw[k] && typeof raw[k] === "object" && !Array.isArray(raw[k])) s[k] = raw[k];
    });
    if (raw.world && typeof raw.world === "object" && !Array.isArray(raw.world)) {   // M3b：地圖上的人物狀態
      ["met", "observed", "talked"].forEach(function (k) {
        var v = raw.world[k];
        if (v && typeof v === "object" && !Array.isArray(v)) s.world[k] = v;
      });
    }
    ["money", "passes"].forEach(function (k) {   // M3c：錢、出宮許可
      var n = Math.floor(Number(raw[k]));
      if (isFinite(n) && n > 0) s[k] = n;
    });
    if (raw.chores && typeof raw.chores === "object" && !Array.isArray(raw.chores)) {
      var cd = Math.floor(Number(raw.chores.day));
      if (isFinite(cd) && cd > 0) s.chores.day = cd;
      if (raw.chores.done && typeof raw.chores.done === "object" && !Array.isArray(raw.chores.done)) s.chores.done = raw.chores.done;
    }
    if (raw.trust && typeof raw.trust === "object" && !Array.isArray(raw.trust)) {   // M4：信賴
      Object.keys(raw.trust).forEach(function (k) {
        var n = Math.floor(Number(raw.trust[k]));
        if (isFinite(n) && n > 0) s.trust[k] = Math.min(TRUST_MAX, n);
      });
    }
    if (raw.quests && typeof raw.quests === "object" && !Array.isArray(raw.quests)) {   // M4：支線步驟
      Object.keys(raw.quests).forEach(function (k) {
        if (raw.quests[k] === "open" || raw.quests[k] === "done") s.quests[k] = raw.quests[k];
      });
    }
    // M5～M6：值是正整數的物件（藥箱、採藥日、委託完成次數、委託板出題日）／值是 true 的物件（方劑冊、場所冊）
    ["satchel", "gathered", "requests", "reqDay", "bookRead"].forEach(function (key) {   // bookRead：圖鑑手記讀到第幾段（2026-12-27）
      var v = raw[key];
      if (!v || typeof v !== "object" || Array.isArray(v)) return;
      Object.keys(v).forEach(function (k) { var n = Math.floor(Number(v[k])); if (isFinite(n) && n > 0) s[key][k] = n; });
    });
    if (raw.events && typeof raw.events === "object" && !Array.isArray(raw.events)) {   // 小事件的進度（2026-12-27，yakushi_events.js）
      Object.keys(raw.events).forEach(function (k) {
        var e = raw.events[k];
        if (!e || typeof e !== "object") return;
        function arr(v, type) { return Array.isArray(v) ? v.filter(function (x, i) { return typeof x === type && v.indexOf(x) === i; }) : []; }
        s.events[k] = { open: e.open === true, seen: arr(e.seen, "string"), tried: arr(e.tried, "number"), done: e.done === true };
      });
    }
    var room = SATCHEL_MAX;   // 藥箱：總數超過上限的部分丟掉（手改或壞掉的存檔）
    Object.keys(s.satchel).forEach(function (k) {
      var n = Math.min(s.satchel[k], room);
      room -= n;
      if (n > 0) s.satchel[k] = n; else delete s.satchel[k];
    });
    ["formulas", "placesSeen", "scenes"].forEach(function (key) {   // scenes：播過的幕間（2026-12-28，yakushi_scenes.js）
      var v = raw[key];
      if (!v || typeof v !== "object" || Array.isArray(v)) return;
      Object.keys(v).forEach(function (k) { if (v[k] === true) s[key][k] = true; });
    });
    // 畫面教學（2026-12-28，yakushi_guide.js）：看過的主題；all＝不再自動出現。教學之前的舊存檔，序章已通關就不再教
    if (raw.tips && typeof raw.tips === "object" && !Array.isArray(raw.tips)) Object.keys(raw.tips).forEach(function (k) { if (raw.tips[k] === true) s.tips[k] = true; });
    else if (own(s.cases, "case0") && s.cases.case0 && s.cases.case0.cleared === true) s.tips.all = true;
    if (Array.isArray(raw.aftermath)) s.aftermath = raw.aftermath.filter(function (a) { return a && typeof a === "object" && typeof a.caseId === "string" && typeof a.day === "number"; })
      .map(function (a) {
        var o = { caseId: a.caseId, day: a.day };
        if (Array.isArray(a.gives)) o.gives = a.gives.filter(function (g) { return g && typeof g.who === "string" && typeof g.n === "number"; });
        return o;
      });
    if (Array.isArray(raw.dayLog)) s.dayLog = raw.dayLog;   // 文本回顧（內容由畫面用 yakushi_log.js 整理）
    var sl = Math.floor(Number(raw.sceneSlot));
    if (isFinite(sl) && sl > 0) s.sceneSlot = sl;
    var od = Math.floor(Number(raw.outing));
    if (isFinite(od) && od > 0) s.outing = od;
    if (typeof raw.outArea === "string" && /^[a-z0-9_]{1,40}$/.test(raw.outArea)) s.outArea = raw.outArea;   // 在哪個宮外區域（2026-12-18）
    // 新增案件後，舊存檔已通關前一案的，補解鎖下一案（finish() 只在結案當下解鎖）
    for (var i = 1; i < CASE_ORDER.length; i++) {
      var prev = s.cases[CASE_ORDER[i - 1]];
      if (prev && typeof prev === "object" && prev.cleared === true && s.unlocked.indexOf(CASE_ORDER[i]) < 0) s.unlocked.push(CASE_ORDER[i]);
    }
    if (!(typeof raw.v === "number" && raw.v >= 2)) { migrateV1(s); return s; }   // 只有 v1（或沒有版本）才升級
    if (typeof raw.time === "number" && raw.time >= 0 && isFinite(raw.time)) s.time = Math.floor(raw.time);
    if (typeof raw.active === "string" && own(s.cases, raw.active)) {
      var c = s.cases[raw.active];
      if (c && typeof c === "object" && c.run && typeof c.run === "object" && c.run.world === true) s.active = raw.active;
    }
    return s;
  }

  function has(run, cardId) { return run.cards.indexOf(cardId) >= 0; }
  function addCard(run, id) { if (!has(run, id)) run.cards.push(id); }
  function spend(run, n) {
    var used = Math.min(run.hours, Math.max(0, n));
    run.hours -= used;
    run.spent = (run.spent || 0) + used;
    if (run.hours === 0 && run.phase === "investigate") run.phase = "board";
  }
  function findPlace(def, id) {
    for (var i = 0; i < def.places.length; i++) if (def.places[i].id === id) return def.places[i];
    return null;
  }
  function findSpot(def, spotId) {
    for (var i = 0; i < def.places.length; i++) {
      var sp = def.places[i].spots;
      for (var j = 0; j < sp.length; j++) if (sp[j].id === spotId) return { place: def.places[i], spot: sp[j] };
    }
    return null;
  }

  // startCase(save, caseId, opts) → run|{error}
  //   opts.world：日曆模式（M3a）。時間跳到劇情日早上（已過就從現在），期限＝從現在起算 caseDays 天（2026-12-22：原本從今天早上起算，午後才開始或當天重新調查會少掉已過的時辰）；save.active 設為這一案。
  //   沒有 opts：回顧模式，不動日曆；時辰和日曆模式一樣是期限天數（2026-12-22：只給劇本的時辰時，回顧比第一次玩還難湊齊證據）。
  function startCase(save, caseId, opts) {
    var def = getCase(caseId);
    if (!def) return { error: "case" };
    if (save.unlocked.indexOf(caseId) < 0) return { error: "locked" };
    var world = !!(opts && opts.world), hours = Math.max(def.hours, caseDays(caseId) * HOURS_PER_DAY);
    if (world) {
      if (save.active && save.active !== caseId) return { error: "busy" };
      syncTime(save);   // 重新調查時，舊 run 用掉還沒記上的時辰先記到日曆
      var e = calendarEntry(caseId);
      if (e && save.time < storyStart(e)) save.time = storyStart(e);
    }
    var run = {
      caseId: caseId, hours: hours, stamina: START_STAMINA, trust: START_TRUST, place: def.startPlace,
      cards: (def.startCards || []).slice(), done: {}, identified: {}, tested: {}, patients: {},
      board: { who: null, what: null, how: null, why: null, deep: null },
      solved: {}, qtries: {}, qx: {}, amiss: {}, ahit: {}, skits: {}, pressed: {},
      submits: 0, mispresent: 0, accuseFails: 0, accuseStep: 0, phase: "investigate", result: null,
      world: world, spent: 0, synced: 0, followed: {},
      // M3b：實際開始的日子（晚開始時，案件第 N 天從這天算）。回顧模式沿用上一次的，地圖上的日程覆寫才不會跳回日曆日
      startDay: world ? Math.floor(save.time / HOURS_PER_DAY) + 1
        : (save.cases[caseId] && save.cases[caseId].run && typeof save.cases[caseId].run.startDay === "number" ? save.cases[caseId].run.startDay : null)
    };
    // M5e：開始的時刻。案件內的時刻＝t0＋spent（調查點的時段／日、小劇場的「日 N 時段」用）
    var ce = calendarEntry(caseId);
    run.t0 = world ? save.time : run.startDay ? (run.startDay - 1) * HOURS_PER_DAY : ce ? storyStart(ce) : 0;
    (def.patients || []).forEach(function (p) { run.patients[p.id] = { level: 0, cured: false, lost: false }; });
    save.cases[caseId] = save.cases[caseId] || {};
    save.cases[caseId].run = run;
    if (world) save.active = caseId;
    return run;
  }

  function cardInfo(def, id) {
    if (typeof id !== "string") return null;
    if (id.indexOf("herb:") === 0) {
      var h = H().get(id.slice(5));
      return h ? { id: id, kind: "herb", name: h.name, text: h.lore, tags: H().tagsOf(h), of: null, herb: h.id } : null;
    }
    var c = cardDef(def, id);
    if (!c) return null;
    return { id: id, kind: c.kind, name: c.name, text: c.text || "", tags: c.tags || [], of: c.of || null, herb: c.herb || null };
  }

  // M5e：案件內的時刻與第幾天（第 1 天＝開始的那天）
  function runClock(run) {
    var t0 = typeof run.t0 === "number" ? run.t0 : 0, c = clockOf(t0 + (run.spent || 0));
    return { day: c.day - clockOf(t0).day + 1, slot: c.slot, abs: c.day };
  }
  // 調查點出現的條件：需要的卡、時段、第幾天起、信賴（save 沒給時，有信賴條件的一律不開）
  function spotOpen(run, spot, save) {
    if (!(spot.requires || []).every(function (c) { return has(run, c); })) return false;
    if ((spot.slots && spot.slots.length) || spot.day) {
      var rc = runClock(run);
      if (spot.slots && spot.slots.length && spot.slots.indexOf(rc.slot) < 0) return false;
      if (spot.day && rc.day < spot.day) return false;
    }
    if (spot.trust) return !!save && trustOf(save, spot.trust.who) >= spot.trust.n;
    return true;
  }
  function move(run, placeId) {
    if (run.phase !== "investigate") return { error: "phase" };
    if (!findPlace(getCase(run.caseId), placeId)) return { error: "place" };
    if (run.place === placeId) return { ok: true, cost: 0 };
    run.place = placeId; spend(run, 1);
    return { ok: true, cost: 1 };
  }
  function visit(run, spotId, save) {
    if (run.phase !== "investigate") return { error: "phase" };
    var def = getCase(run.caseId), f = findSpot(def, spotId);
    if (!f) return { error: "spot" };
    if (f.place.id !== run.place) return { error: "place" };
    if (run.done[spotId]) return { error: "done" };
    if (!spotOpen(run, f.spot, save)) return { error: "locked" };
    run.done[spotId] = true;
    // 時機「查看 X 前」的小劇場：在描述之前播（畫面負責播放順序）
    var before = (def.skits || []).filter(function (sk) { return sk.when.type === "spot" && sk.when.ref === spotId && !run.skits[sk.id]; });
    before.forEach(function (sk) { run.skits[sk.id] = true; });
    f.spot.gives.forEach(function (c) { addCard(run, c); });
    spend(run, f.spot.cost == null ? 1 : f.spot.cost);
    return { ok: true, text: f.spot.text, gives: f.spot.gives.slice(), skits: before };
  }

  // ---- 疑點、推論卡（擴張計畫 M1，docs/yakushi_expansion_plan.md §3.3）----
  //   疑點＝「哪幾張卡對不上／連起來」：玩家從手上的卡選出答案（順序不拘），對了得到「獲得」的卡（通常是推論卡）。
  //   答錯不扣時辰、不影響評價（只記次數）。調查中與推理板上都能作答（時辰用完被迫進推理板時也不會卡死）。
  //   案件的 requiredPuzzles 全部解開前，不能「自願」進推理板（時辰用完仍會強制進入）。
  function findPuzzle(def, id) {
    var list = (def && def.puzzles) || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  // 劃叉的卡一律排除正解：以後劇本改了正解，舊存檔劃叉過的卡也不會卡關
  function crossedOf(run, q) { return (run.qx[q.id] || []).filter(function (c) { return q.answer.indexOf(c) < 0; }); }
  function puzzleVisible(run, q) { return (q.requires || []).every(function (c) { return has(run, c); }); }
  // puzzleList(run) → [{id, question, hint, slots, required, solved, tries, gives}]（只列已出現的）
  function puzzleList(run) {
    var def = getCase(run.caseId), req = def.requiredPuzzles || [];
    return (def.puzzles || []).filter(function (q) { return puzzleVisible(run, q); }).map(function (q) {
      return { id: q.id, question: q.question, hint: q.hint || "", slots: q.answer.length, required: req.indexOf(q.id) >= 0,
        solved: !!run.solved[q.id], tries: run.qtries[q.id] || 0, crossed: crossedOf(run, q), answer: run.solved[q.id] ? q.answer.slice() : null, gives: q.gives.slice() };
    });
  }
  function requiredLeft(run) {
    var def = getCase(run.caseId);
    return (def.requiredPuzzles || []).filter(function (id) { return !run.solved[id]; });
  }
  // answerPuzzle(run, qid, cardIds) → {ok, hit, gives, lines} | {ok, hit:false, miss} | {error}
  function answerPuzzle(run, qid, cardIds) {
    if (run.phase !== "investigate" && run.phase !== "board") return { error: "phase" };
    var q = findPuzzle(getCase(run.caseId), qid);
    if (!q || !puzzleVisible(run, q)) return { error: "puzzle" };
    if (run.solved[qid]) return { error: "done" };
    if (!Array.isArray(cardIds) || cardIds.length !== q.answer.length) return { error: "count" };
    if (cardIds.some(function (c, i) { return !has(run, c) || cardIds.indexOf(c) !== i; })) return { error: "card" };
    var crossed = crossedOf(run, q);
    if (sameSet(cardIds, q.answer)) {
      run.solved[qid] = true;
      q.gives.forEach(function (c) { addCard(run, c); });
      return { ok: true, hit: true, gives: q.gives.slice(), lines: q.lines || [] };
    }
    run.qtries[qid] = (run.qtries[qid] || 0) + 1;
    // 答錯時，選的卡裡不在正解中的「絕對不是」：記下來，之後劃叉、不能再選；選對的那張維持原樣，不洩漏答案（2026-12-30 使用者指定）
    var wrong = cardIds.filter(function (c) { return q.answer.indexOf(c) < 0 && crossed.indexOf(c) < 0; });
    run.qx[qid] = crossed.concat(wrong);
    return { ok: true, hit: false, miss: q.miss || null, crossed: wrong };
  }

  // ---- 小劇場（§3.4）：條件成立就播一次。「查看 X 前」由 visit() 回傳，其餘由畫面在每次重繪前呼叫 takeSkits() ----
  function skitDue(run, sk) {
    var w = sk.when;
    switch (w.type) {
      case "start": return true;
      case "card": return has(run, w.ref);
      case "solved": return !!run.solved[w.ref];
      case "missed": return (run.qtries[w.ref] || 0) > 0;
      case "board": return run.phase !== "investigate";
      case "time": {   // M5e：「日 N 時段」＝案件第 N 日的那個時段（或之後）
        var rc = runClock(run);
        return rc.day > w.day || (rc.day === w.day && SLOT_KEYS.indexOf(rc.slot) >= SLOT_KEYS.indexOf(w.slot));
      }
      default: return false;
    }
  }
  function takeSkits(run) {
    if (run.phase !== "investigate" && run.phase !== "board") return [];
    var out = [];
    (getCase(run.caseId).skits || []).forEach(function (sk) {
      if (sk.when.type === "spot" || run.skits[sk.id] || !skitDue(run, sk)) return;
      run.skits[sk.id] = true;
      out.push(sk);
    });
    return out;
  }

  // ---- 追問（§3.5）：問過的人，出示手上的卡再問一次 ----
  function pressList(def, spotId) { return ((def && def.presses) || []).filter(function (p) { return p.spot === spotId; }); }
  function canPress(run, spotId) {
    var def = getCase(run.caseId), f = findSpot(def, spotId);
    return !!f && run.phase === "investigate" && f.place.id === run.place && !!run.done[spotId] && pressList(def, spotId).some(function (p) { return p.card; });
  }
  // press(run, spotId, cardId) → {ok, hit, repeat, lines, gives} | {error}
  //   出示對的卡：得到「獲得」、花「時辰」（不寫＝0）；同一張再出示只重播對白。
  //   出示其他卡：播【追問 X】其他 的對白（沒寫就沒有對白），花它的時辰（不寫＝1）。
  function press(run, spotId, cardId) {
    if (run.phase !== "investigate") return { error: "phase" };
    if (!canPress(run, spotId)) return { error: "spot" };
    if (!has(run, cardId)) return { error: "card" };
    var list = pressList(getCase(run.caseId), spotId), key = spotId + "|" + cardId;
    var hit = list.filter(function (p) { return p.card === cardId; })[0];
    if (hit) {
      if (run.pressed[key]) return { ok: true, hit: true, repeat: true, lines: hit.lines, gives: [] };
      run.pressed[key] = true;
      hit.gives.forEach(function (c) { addCard(run, c); });
      spend(run, hit.cost == null ? 0 : hit.cost);
      return { ok: true, hit: true, repeat: false, lines: hit.lines, gives: hit.gives.slice() };
    }
    var other = list.filter(function (p) { return p.card === null; })[0];
    spend(run, other ? (other.cost == null ? 1 : other.cost) : 1);
    return { ok: true, hit: false, repeat: false, lines: other ? other.lines : null, gives: [] };
  }

  // toBoard(run) → {ok:true} | {error:"phase"} | {error:"puzzles", left:[疑點id]}
  function toBoard(run) {
    if (run.phase !== "investigate") return { error: "phase" };
    var left = requiredLeft(run);
    if (left.length) return { error: "puzzles", left: left };
    run.phase = "board";
    return { ok: true };
  }
  // backToInvestigate(run) → {ok:true}|{error:"phase"|"hours"}
  //   指認中只有一種情況能回去：時辰還有剩、但手上缺了可反駁的卡（boardShort），不然會卡在指認。那次提交不算次數（2026-12-22）
  //   自願進推理板（phase "board"）且時辰還沒用完（hours>0）才能回去調查；時辰用完、結案都不行，指認中只有上面那種例外。
  function backToInvestigate(run) {
    var stuck = run.phase === "accuse" && boardShort(run);
    if (run.phase !== "board" && !stuck) return { error: "phase" };
    if (!(run.hours > 0)) return { error: "hours" };
    if (stuck) { run.submits = Math.max(0, run.submits - 1); run.accuseStep = 0; run.trust = START_TRUST; }
    run.phase = "investigate";
    run.returned = true;   // 進過推理板：提示維持開放
    return { ok: true };
  }

  // ---- 鑑定、試藥、調藥（Task 6） ----
  function evidenceTags(run, evidenceId) {
    var def = getCase(run.caseId), out = [];
    function push(tags) { (tags || []).forEach(function (t) { if (out.indexOf(t) < 0) out.push(t); }); }
    var ev = cardDef(def, evidenceId);
    if (ev) push(ev.tags);
    run.cards.forEach(function (cid) {
      var c = cardDef(def, cid);
      if (c && c.of === evidenceId) push(c.tags);
    });
    return out;
  }
  function candidates(tags) { return H().filter(tags); }

  // 推理板上不留手上已經沒有的卡（重新鑑定會換掉藥材卡；qa 2026-12-22）
  function dropLostBoard(run) {
    SLOTS.concat(["deep"]).forEach(function (k) { if (run.board[k] && !has(run, run.board[k])) run.board[k] = null; });
  }
  function identify(run, evidenceId, herbId) {
    if (run.phase !== "investigate") return { error: "phase" };
    var c = cardDef(getCase(run.caseId), evidenceId);
    if (!c || !c.herb) return { error: "evidence" };
    if (!has(run, evidenceId)) return { error: "missing" };
    if (!H().get(herbId)) return { error: "herb" };
    var prev = run.identified[evidenceId];
    run.identified[evidenceId] = herbId;
    if (prev && prev !== herbId) {
      var still = Object.keys(run.identified).some(function (e) { return run.identified[e] === prev; });
      if (!still) {
        run.cards = run.cards.filter(function (x) { return x !== "herb:" + prev; });
        dropLostBoard(run);
      }
    }
    addCard(run, "herb:" + herbId);
    if (herbId !== c.herb && prev !== herbId) spend(run, 1);     // §5.1：錯誤不公開，只多扣 1 時辰（重選同一味不再扣）
    return { ok: true };
  }

  function testable(def, evidenceId) { return (def.tests || []).some(function (t) { return t.evidence === evidenceId; }); }
  function runTest(run, evidenceId, method) {
    if (run.phase !== "investigate") return { error: "phase" };
    if (H().METHODS.indexOf(method) < 0) return { error: "method" };
    var def = getCase(run.caseId), c = cardDef(def, evidenceId);
    // 能試藥的證物：有「藥材」的，或劇本為它寫了專屬【試藥】結果的（例：驗證一杯茶其實無毒，2026-12-11）
    if (!c || !(c.herb || testable(def, evidenceId))) return { error: "evidence" };
    if (!has(run, evidenceId)) return { error: "missing" };
    var key = evidenceId + "|" + method;
    if (key in run.tested) return { ok: true, text: run.tested[key], gives: null, collapsed: false, repeat: true };
    var entry = (def.tests || []).filter(function (t) { return t.evidence === evidenceId && t.method === method; })[0];
    var herb = c.herb ? H().get(c.herb) : null;
    var text = entry ? entry.text : (herb && herb.tests && herb.tests[method]) || null;
    run.tested[key] = text;
    spend(run, 1);
    var collapsed = false;
    if (method === "taste" && herb && herb.danger >= 2) {
      run.stamina -= 1;
      if (run.stamina <= 0) { run.stamina = START_STAMINA; spend(run, COLLAPSE_HOURS); collapsed = true; }
    }
    var gives = entry && entry.gives ? entry.gives : null;
    if (gives) addCard(run, gives);
    return { ok: true, text: text, gives: gives, collapsed: collapsed, repeat: false };
  }

  function sameSet(a, b) {
    if (a.length !== b.length) return false;
    var x = a.slice().sort(), y = b.slice().sort();
    for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  }
  // 調藥能用的藥材：案件的藥箱；日曆模式（M5）再加上自己藥箱裡的藥材（不消耗）
  function remedyBox(save, run) {
    var def = getCase(run.caseId), box = ((def && def.medicineBox) || []).slice();
    if (run.world && save) Object.keys(sat(save)).forEach(function (k) {
      if (k.indexOf("fm_") !== 0 && satchelOf(save, k) > 0 && box.indexOf(k) < 0 && H() && H().get(k)) box.push(k);
    });
    return box;
  }
  // extra：案件藥箱以外也能用的藥材（畫面傳 remedyBox 的結果）
  function giveRemedy(run, patientId, herbIds, extra) {
    if (run.phase !== "investigate") return { error: "phase" };
    var def = getCase(run.caseId);
    var p = (def.patients || []).filter(function (x) { return x.id === patientId; })[0];
    if (!p) return { error: "patient" };
    var st = run.patients[patientId];
    if (st.cured || st.lost) return { error: "done" };
    if (!herbIds || herbIds.length < 1 || herbIds.length > 3) return { error: "count" };
    var box = def.medicineBox.concat(extra || []);
    if (!herbIds.every(function (h) { return box.indexOf(h) >= 0; })) return { error: "box" };
    if (sameSet(herbIds, p.remedy)) { st.cured = true; addCard(run, p.gives); return { ok: true, cured: true, lost: false }; }
    st.level += 1;
    if (st.level >= REMEDY_MAX_LEVEL) st.lost = true;
    spend(run, 1);
    return { ok: true, cured: false, lost: st.lost };
  }

  // ---- 推理板、指認、評價、結案（Task 7） ----

  function placeCard(run, slot, cardId) {
    if (run.phase !== "board" && !(slot === "deep" && run.phase === "accuse")) return { error: "phase" };
    if (SLOTS.indexOf(slot) < 0 && slot !== "deep") return { error: "slot" };
    if (cardId !== null && !has(run, cardId)) return { error: "card" };
    run.board[slot] = cardId;
    return { ok: true };
  }
  // 手上的卡（加上還能想通的疑點）夠不夠指認：正解 4 張、每段辯解至少 1 張可反駁的卡。
  // 不夠就怎麼填都過不了，畫面要提示回去調查或重新調查（2026-12-22）
  function boardShort(run) {
    var def = getCase(run.caseId), got = run.cards.slice(), again = true;
    function ok(c) { return got.indexOf(c) >= 0; }
    while (again) {
      again = false;
      (def.puzzles || []).forEach(function (q) {
        if (run.solved[q.id] || !(q.requires || []).every(ok) || !q.answer.every(ok)) return;
        q.gives.forEach(function (c) { if (!ok(c)) { got.push(c); again = true; } });
      });
    }
    return !SLOTS.every(function (s) { return ok(def.solution[s]); }) || !(def.rebuttals || []).every(function (r) { return r.accepts.some(ok); });
  }
  // extendTime(run) → {ok:true, hours} | {error:"phase"}
  //   時辰用完被強制送進推理板（phase "board"、hours 0）時，改回調查並追加 EXTRA_HOURS。
  //   要不要追加由呼叫端判斷（boardShort 且提示模組找得到還能做的步驟，見 PriTestYakushiHint.canRecover）。
  //   追加過的案件 run.extended 記次數；追加要玩家同意（2026-12-30），評價每追加一次扣 1 分，也不算「剩餘時辰」加分。
  function extendTime(run) {
    if (run.phase !== "board" || run.hours !== 0) return { error: "phase" };
    run.phase = "investigate";
    run.hours = EXTRA_HOURS;
    run.extended = (run.extended || 0) + 1;
    run.returned = true;   // 提示維持開放
    return { ok: true, hours: run.hours };
  }
  function submit(run) {
    if (run.phase !== "board") return { error: "phase" };
    if (SLOTS.some(function (s) { return !run.board[s]; })) return { error: "empty" };
    var sol = getCase(run.caseId).solution, n = 0;
    SLOTS.forEach(function (s) { if (run.board[s] === sol[s]) n++; });
    run.submits += 1;
    if (n === 4) { run.phase = "accuse"; run.accuseStep = 0; run.trust = START_TRUST; }
    return { correct: n };
  }
  function currentRebuttal(run) {
    if (run.phase !== "accuse") return null;
    return getCase(run.caseId).rebuttals[run.accuseStep] || null;
  }
  // 指認每一輪出示過的卡：錯的記 amiss[輪]、對的記 ahit[輪]。信任全失過一次後，畫面依此打 ✕／○（2026-12-30 使用者指定）
  function accuseMarks(run) {
    var r = currentRebuttal(run), k = String(run.accuseStep);
    if (!r || !(run.accuseFails > 0 || run.accuseLost === true)) return { crossed: [], circled: null };   // accuseLost：重新調查前這章信任全失過
    var hit = run.ahit[k];
    return { crossed: (run.amiss[k] || []).filter(function (c) { return r.accepts.indexOf(c) < 0; }),
      circled: typeof hit === "string" && r.accepts.indexOf(hit) >= 0 ? hit : null };
  }
  function present(run, cardId) {
    var r = currentRebuttal(run);
    if (!r) return { error: "phase" };
    var k = String(run.accuseStep);
    if (has(run, cardId) && r.accepts.indexOf(cardId) >= 0) {
      run.ahit[k] = cardId;
      run.accuseStep += 1;
      if (run.accuseStep >= getCase(run.caseId).rebuttals.length) run.phase = "done";
      return { ok: true, hit: true, reply: r.reply, done: run.phase === "done", reset: false, trust: run.trust };
    }
    if (has(run, cardId) && (run.amiss[k] || []).indexOf(cardId) < 0) run.amiss[k] = (run.amiss[k] || []).concat([cardId]);
    run.mispresent += 1; run.trust -= 1;
    if (run.trust <= 0) {
      run.accuseFails += 1; run.trust = START_TRUST; run.accuseStep = 0;
      return { ok: true, hit: false, reply: null, done: false, reset: true, trust: run.trust };
    }
    return { ok: true, hit: false, reply: null, done: false, reset: false, trust: run.trust };
  }
  function rating(run) {
    var pts = 10 - Math.max(0, run.submits - 1) - run.mispresent - 2 * run.accuseFails - (run.extended || 0) + (run.hours >= 3 && !run.extended ? 1 : 0);
    return pts >= 10 ? "S" : pts >= 8 ? "A" : pts >= 5 ? "B" : "C";
  }
  function deepOption(def, run) {
    if (!def.deep) return null;
    var id = run.board.deep;
    for (var i = 0; i < def.deep.options.length; i++) if (id && def.deep.options[i].card === id) return def.deep.options[i];
    return { key: "none", card: null, monologue: def.deep.none };
  }
  // ---- 時間推進（M3a）：規則函式只動 run；畫面每次存檔前呼叫 syncTime，把用掉的時辰記到日曆 ----
  function activeRun(save) {
    var c = save.active && own(save.cases, save.active) ? save.cases[save.active] : null;
    return c && c.run && c.run.world === true ? c.run : null;
  }
  function syncTime(save) {
    var run = activeRun(save); if (!run) return 0;
    var d = (run.spent || 0) - (run.synced || 0);
    if (!(d > 0)) return 0;
    save.time += d; run.synced = run.spent;
    return d;
  }
  function passTime(save, n) {
    n = Math.max(0, Math.floor(Number(n)) || 0);
    syncTime(save);
    var run = activeRun(save);
    if (run && run.phase !== "investigate") return { error: "busy" };
    var used = 0;
    if (run) { var before = run.spent; spend(run, n); used = run.spent - before; syncTime(save); }
    save.time += n - used;
    return { ok: true, clock: clockOf(save.time) };
  }
  function restSlot(save) { return passTime(save, HOURS_PER_SLOT - (save.time % HOURS_PER_SLOT)); }
  function sleep(save) { return passTime(save, HOURS_PER_DAY - (save.time % HOURS_PER_DAY)); }
  function deadlineOf(save) {
    var run = activeRun(save);
    return run && run.hours > 0 ? clockOf(save.time + run.hours - 1) : null;
  }
  function nextStory(save) {
    for (var i = 0; i < calendar.entries.length; i++) {
      var e = calendar.entries[i], c = own(save.cases, e.caseId) ? save.cases[e.caseId] : null;
      if (c && c.cleared === true) continue;
      return { caseId: e.caseId, day: e.day, due: clockOf(save.time).day >= e.day };
    }
    return null;
  }

  // 賞錢、餘韻各記一個「給過了」的旗標（entry.paid／entry.after），重玩不會再給
  function payBounty(save, entry, def) {
    if (!def.bounty || entry.paid === true) return 0;
    entry.paid = true;
    save.money = (save.money || 0) + def.bounty;
    return def.bounty;
  }
  function queueAftermath(save, entry, def, day) {
    if (!def.aftermath || entry.after === true) return false;
    entry.after = true;
    if (!Array.isArray(save.aftermath)) save.aftermath = [];
    save.aftermath.push({ caseId: def.id, day: day,
      gives: (def.aftermath.trust || []).map(function (x) { return { who: x.who, n: x.n, total: addTrust(save, x.who, x.n) }; }) });
    return true;
  }
  // 舊存檔：賞錢、餘韻寫好之前就通關的案件補發（餘韻從今天起一天一案）。回傳 {money, stories}
  function backfill(save) {
    var out = { money: 0, stories: 0 }, day = clockOf(save.time).day;
    CASE_ORDER.forEach(function (id) {
      var def = getCase(id), entry = own(save.cases, id) ? save.cases[id] : null;
      if (!def || !entry || typeof entry !== "object" || entry.cleared !== true) return;
      out.money += payBounty(save, entry, def);
      if (queueAftermath(save, entry, def, day + out.stories)) out.stories++;
    });
    return out;
  }
  function finish(save, run) {
    if (run.phase !== "done") return { error: "phase" };
    var def = getCase(run.caseId), entry = save.cases[run.caseId] || (save.cases[run.caseId] = {});
    var r = rating(run), order = "SABC";
    if (!entry.best || order.indexOf(r) < order.indexOf(entry.best)) entry.best = r;
    if (save.active === run.caseId) { syncTime(save); save.active = null; }
    // 第一次結案才有：賞錢（當場進錢袋）、【餘韻】（M5e：信賴當場給，後日談排到隔天早上在今日畫面播）
    var bounty = 0, after = false;
    if (entry.cleared !== true) {
      bounty = payBounty(save, entry, def);
      after = queueAftermath(save, entry, def, clockOf(save.time).day + 1);
    }
    entry.cleared = true;
    var herbs = [];   // 這一案鑑定對的藥材：結算畫面可以直接翻到那一頁
    Object.keys(run.identified).forEach(function (e) {
      var c = cardDef(def, e);
      if (c && c.herb === run.identified[e]) { learnHerb(save, c.herb); if (herbs.indexOf(c.herb) < 0) herbs.push(c.herb); }
    });
    var monos = [run.caseId + ":main"];
    var opt = deepOption(def, run);
    if (opt) monos.push(run.caseId + ":" + opt.key);
    monos.forEach(function (k) { save.monologues[k] = true; });
    (def.cast || []).forEach(function (c) { save.castSeen[c] = true; });
    var next = CASE_ORDER[CASE_ORDER.indexOf(run.caseId) + 1];
    if (next && save.unlocked.indexOf(next) < 0) save.unlocked.push(next);
    run.result = { rating: r, monologues: monos, aftermath: after, bounty: bounty, herbs: herbs };
    entry.last = run.result;
    // 文本回顧：結案後留著讀過的文字；重玩讀得比較少時，保留原本那份
    if (Array.isArray(run.log) && !(Array.isArray(entry.log) && entry.log.length > run.log.length)) entry.log = run.log;
    entry.run = null;
    return run.result;
  }


  // 到了日子的餘韻：從佇列拿出來（畫面播完就不再播）。推理中不播
  function takeAftermath(save) {
    var run = activeRun(save);
    if (run && run.phase !== "investigate") return [];
    if (!Array.isArray(save.aftermath) || !save.aftermath.length) return [];
    var today = clockOf(save.time).day, due = [], left = [];
    save.aftermath.forEach(function (a) {
      var def = getCase(a.caseId);
      if (a.day <= today && def && def.aftermath) {
        due.push({ caseId: a.caseId, title: def.title, lines: def.aftermath.lines, gives: a.gives || [], extras: grant(save, def.aftermath.gives) });
      }
      else if (def && def.aftermath) left.push(a);
    });
    save.aftermath = left;
    return due;
  }

  // normalizeRun(def, run) → run|null
  //   讀檔時把 run 與案件資料對齊：caseId 不符（或不是物件）→ null（丟棄）；
  //   缺少或欄位不全的病人補成 {level:0,cured:false,lost:false}；推理板補齊 who/what/how/why/deep。
  //   形狀檢查（cards 是陣列、phase 合法等）仍由畫面端 validRun() 負責。
  function normalizeRun(def, run, save) {
    if (!def || !run || typeof run !== "object" || Array.isArray(run) || run.caseId !== def.id) return null;
    if (!run.patients || typeof run.patients !== "object" || Array.isArray(run.patients)) run.patients = {};
    (def.patients || []).forEach(function (p) {
      var st = own(run.patients, p.id) ? run.patients[p.id] : null;
      if (!st || typeof st !== "object" || Array.isArray(st)) { run.patients[p.id] = { level: 0, cured: false, lost: false }; return; }
      if (typeof st.level !== "number" || !(st.level >= 0)) st.level = 0;
      st.cured = st.cured === true; st.lost = st.lost === true;
    });
    ["solved", "qtries", "qx", "amiss", "ahit", "skits", "pressed", "followed"].forEach(function (k) {   // qx：疑點答錯劃叉的卡（2026-12-30）   // M1（followed 是 M3b） 以前的存檔沒有這些欄位
      if (!run[k] || typeof run[k] !== "object" || Array.isArray(run[k])) run[k] = {};
    });
    Object.keys(run.qx).forEach(function (k) {
      var q = findPuzzle(def, k);
      run.qx[k] = q && Array.isArray(run.qx[k]) ? run.qx[k].filter(function (c, i, a) { return typeof c === "string" && a.indexOf(c) === i && q.answer.indexOf(c) < 0; }) : [];
    });
    Object.keys(run.amiss).forEach(function (k) {   // 指認的 ✕／○（2026-12-30）
      run.amiss[k] = Array.isArray(run.amiss[k]) ? run.amiss[k].filter(function (c, i, a) { return typeof c === "string" && a.indexOf(c) === i; }) : [];
    });
    Object.keys(run.ahit).forEach(function (k) { if (typeof run.ahit[k] !== "string") delete run.ahit[k]; });
    if (run.accuseLost !== undefined) run.accuseLost = run.accuseLost === true;
    run.world = run.world === true;                                  // M3a 以前的存檔沒有這些欄位
    if (typeof run.spent !== "number" || !(run.spent >= 0)) run.spent = 0;
    if (run.extended !== undefined && !(typeof run.extended === "number" && run.extended >= 0 && isFinite(run.extended))) run.extended = 0;   // 時辰追加次數（2026-12-30）
    if (typeof run.synced !== "number" || !(run.synced >= 0) || run.synced > run.spent) run.synced = run.spent;
    if (typeof run.t0 !== "number" || !(run.t0 >= 0)) {   // M5e 以前的存檔
      // 日曆模式：記上的時辰都在 save.time 裡，開始時刻＝save.time－synced（qa 2026-12-17：午後開始的也對）
      if (run.world && save && typeof save.time === "number" && save.time - run.synced >= 0) run.t0 = save.time - run.synced;
      else run.t0 = typeof run.startDay === "number" ? (run.startDay - 1) * HOURS_PER_DAY : 0;
    }
    if (!run.board || typeof run.board !== "object" || Array.isArray(run.board)) run.board = {};
    SLOTS.concat(["deep"]).forEach(function (k) { if (!own(run.board, k) || run.board[k] === undefined) run.board[k] = null; });
    if (Array.isArray(run.cards) && run.phase !== "done") dropLostBoard(run);
    return run;
  }

  var api = {
    CASE_ORDER: CASE_ORDER, SLOTS: SLOTS,
    HOURS_PER_DAY: HOURS_PER_DAY, HOURS_PER_SLOT: HOURS_PER_SLOT, SLOT_KEYS: SLOT_KEYS,
    TRUST_MAX: TRUST_MAX, trustOf: trustOf, addTrust: addTrust,
    SATCHEL_MAX: SATCHEL_MAX, satchelOf: satchelOf, satchelCount: satchelCount, satchelHas: satchelHas,
    satchelAdd: satchelAdd, satchelTake: satchelTake, gainHerb: gainHerb, learnHerb: learnHerb, grant: grant,
    registerCalendar: registerCalendar, calendarEntry: calendarEntry, caseDays: caseDays, clockOf: clockOf, volumeAt: volumeAt,
    activeRun: activeRun, syncTime: syncTime, passTime: passTime, restSlot: restSlot, sleep: sleep,
    deadlineOf: deadlineOf, nextStory: nextStory,
    registerCase: registerCase, addCard: addCard, getCase: getCase, newSave: newSave, normalizeSave: normalizeSave,
    startCase: startCase, normalizeRun: normalizeRun, accuseMarks: accuseMarks, skitDue: skitDue, cardInfo: cardInfo, spotOpen: spotOpen, move: move, visit: visit,
    toBoard: toBoard, backToInvestigate: backToInvestigate,
    puzzleList: puzzleList, requiredLeft: requiredLeft, answerPuzzle: answerPuzzle, takeSkits: takeSkits,
    canPress: canPress, press: press,
    evidenceTags: evidenceTags, testable: testable, candidates: candidates, identify: identify, runTest: runTest, giveRemedy: giveRemedy, remedyBox: remedyBox,
    placeCard: placeCard, boardShort: boardShort, extendTime: extendTime, EXTRA_HOURS: EXTRA_HOURS, submit: submit, currentRebuttal: currentRebuttal, present: present,
    rating: rating, deepOption: deepOption, finish: finish, takeAftermath: takeAftermath, backfill: backfill, runClock: runClock
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PriTestYakushiCore = api;
})();
