// 少女藥師的獨語（yakushi）：畫面、存檔、操作。
// 結構：ui 狀態物件 → render() 依 ui.screen 分派 → #ys-app 上單一委派 click handler（依 data-ys-* 分派）。
// Task 11 加實驗室／圖鑑、Task 12 加推理板／指認／結局／獨語帖／人物：
//   在 SCREENS 加畫面函式、在 ACTIONS 加 data-ys-act 處理器、在 onClick 的 switch 加按鈕 id 即可。
(function () {
  "use strict";
  var KEY = "pritest-yakushi-save";
  var Core = window.PriTestYakushiCore, Cast = window.PriTestYakushiCast;
  var Chores = window.PriTestYakushiChores;   // 日課規則（M3c）
  var MapR = window.PriTestYakushiMap;   // 地圖規則（M3b）。不叫 Map，免得蓋掉 ES6 的全域 Map
  var Bonds = window.PriTestYakushiBonds;   // 支線規則（M4）
  var Events = window.PriTestYakushiEvents;   // 小事件（2026-12-27）
  var Items = window.PriTestYakushiItems;   // 採藥、市集、調製、委託、風物（M5～M6）

  var Basics = window.PriTestYakushiBasics;   // 藥性、用途
  var Hint = window.PriTestYakushiHint;   // 提示：推算下一步
  var Log = window.PriTestYakushiLog;   // 文本回顧
  var Bgm = window.PriTestYakushiBgm;   // 背景音樂
  var Scenes = window.PriTestYakushiScenes;   // 幕間：卷頭、卷尾、終章、圖鑑的收集獎勵
  var Guide = window.PriTestYakushiGuide;   // 畫面教學：哪個畫面教什麼、看過沒有
  var Notes = window.PriTestYakushiHerbNotes, HerbArt = window.PriTestYakushiHerbArt;   // 圖鑑的手記、小圖

  function t(k, p) { return window.I18N ? window.I18N.t(k, p) : k; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  // ===== 存檔 =====
  var state = load();
  function load() {
    var s;
    try { s = Core.normalizeSave(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return Core.newSave(); }
    try {
      Object.keys(s.cases).forEach(function (id) {
        var c = s.cases[id];
        if (!c || typeof c !== "object") { delete s.cases[id]; return; }
        if (c.run == null) return;
        var ok = false;
        try { ok = validRun(id, c.run) && !!Core.normalizeRun(Core.getCase(id), c.run, s.active === id ? s : null); } catch (e) { ok = false; }
        if (!ok) delete c.run;
      });
      if (s.active && !(s.cases[s.active] && s.cases[s.active].run)) s.active = null;   // 壞 run 被丟掉時，進行中的案件也一起清
    } catch (e) { return Core.newSave(); }
    s.dayLog = Log.clean(s.dayLog);
    Object.keys(s.cases).forEach(function (id) {
      var c = s.cases[id];
      c.log = Log.clean(c.log);
      if (!c.log.length) delete c.log;   // 沒有或壞掉：之後從劇本、進度補
      if (c.run) { c.run.log = Log.clean(c.run.log, c.run.phase === "done"); if (!c.run.log.length) delete c.run.log; }
    });
    return s;
  }
  // 壞檔／手改檔的 run 一律丟棄，避免畫面整個壞掉
  function isObj(o) { return !!o && typeof o === "object" && !Array.isArray(o); }
  function validRun(id, r) {
    var def = Core.getCase(id);
    if (!def || !isObj(r)) return false;
    if (!Array.isArray(r.cards) || !isObj(r.done) || !isObj(r.identified) || !isObj(r.tested) || !isObj(r.patients) || !isObj(r.board)) return false;
    if (typeof r.hours !== "number" || typeof r.stamina !== "number" || typeof r.trust !== "number") return false;
    if (["investigate", "board", "accuse", "done"].indexOf(r.phase) < 0) return false;
    return def.places.some(function (p) { return p.id === r.place; });
  }
  function save() {
    Core.syncTime(state);   // 案件內用掉的時辰記到日曆上（M3a）
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  // ===== UI 狀態（不存檔）=====
  // screen: title | story | investigate | board | lab | book | day（今日，M3a）
  var ui = { screen: "title", caseId: null, story: null, spotText: "", spotId: null, spotGain: "", cardsOpen: false, placesOpen: false, hoursOutShown: false,
    lab: "identify", evidence: null, tagsOff: {}, pickHerb: null, testResult: null, patient: null, meds: [], remedyResult: "",
    bookCat: "poison", bookQ: "", bookHerb: null,
    selCard: null, boardFeedback: "", accuseReply: "", ending: null,
    notesFrom: "investigate", q: null, qPick: [], qFeedback: null, pressSpot: null, dayNote: "", bootNote: "", mplace: null, look: null, npc: null, npcNote: "", chore: null, event: null,
    pano: false, gate: null, parea: null, panoTime: -1,
    brewPlace: null, brewPick: [], brewNote: "", codexTab: "herb", sheet: null, logTab: "" };
  var appEl = null;

  function curRun() { return ui.caseId && state.cases[ui.caseId] ? state.cases[ui.caseId].run || null : null; }
  function curDef() { return ui.caseId ? Core.getCase(ui.caseId) : null; }
  function done() { save(); render(); }

  // 說話者名稱：主要人物（yakushi_cast.js）或該案劇本宣告的本案配角（def.people）；都不是就回空字串（顯示旁白），絕不外露 id
  function personName(id, def) {
    if (!id) return "";
    var c = Cast.get(id);
    if (c) return c.name;
    def = def || curDef();
    var pp = def && def.people;
    return pp && Object.prototype.hasOwnProperty.call(pp, id) && pp[id] ? pp[id].name : "";
  }

  // ===== 插圖（2026-12-18，docs/yakushi_art_fix_v1.md）=====
  // yakushi_art.js（建置時掃描 static_src/images/yakushi 產生）列出有哪些底圖、時段差分與立繪。
  var Art = window.PriTestYakushiArt || {};
  Art.scenes = Art.scenes || {}; Art.portraits = Art.portraits || []; Art.sprites = Art.sprites || []; Art.herbs = Art.herbs || [];
  Art.formulas = Art.formulas || []; Art.customs = Art.customs || [];
  var ART_BASE = "../static/images/yakushi/";
  var Cutout = window.PriTestYakushiCutout || { peek: function () { return null; }, apply: function () {}, prefetch: function () {} };
  function hasOwn(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  // 立繪檔名：主要人物 char_<id>（跨案共用）；本案配角 <案件id>_<id>。沒有圖就回空字串
  // faces：表情差分代號（依序試，docs/yakushi_art_expressions.md）；都沒有圖就用底圖。only：沒有差分時回空字串
  // def＝EVENT_CAST：小事件的配角 event_<代號>（劇本寫「配角：小順子＝event xiaoshunzi」）
  var EVENT_CAST = {};
  function portraitOf(id, def, faces, only) {
    if (!id) return "";
    var key = "";
    if (def === EVENT_CAST) key = "event_" + id;
    else if (Cast.get(id)) key = "char_" + id;
    else {
      def = def || curDef();
      if (def && hasOwn(def.people, id)) key = def.id + "_" + id;
    }
    if (!key) return "";
    faces = faces || [];
    for (var i = 0; i < faces.length; i++) {
      if (faces[i] && Art.portraits.indexOf(key + "_" + faces[i]) >= 0) return ART_BASE + "portraits/" + key + "_" + faces[i] + ".webp";
    }
    return !only && Art.portraits.indexOf(key) >= 0 ? ART_BASE + "portraits/" + key + ".webp" : "";
  }
  // 節慶期間（日曆「節日：」）的案件劇情，卯卯一律用節日化妝：fest_<節日>，台詞標的表情不換
  // （表情差分是平常的衣服，換了會像突然換裝）。日常劇情（ui.story.daily）不套，照台詞的表情
  // 該節日的圖還沒畫好時，照平常的表情（不混用別的節日的衣服）
  function festFaces(id, plain) { return Art.portraits.indexOf("char_maomao_fest_" + id) >= 0 ? ["fest_" + id] : plain; }
  function storyFaces(ln) {
    if (ln.who === "maomao" && !(ui.story && ui.story.daily)) {
      var run = curRun(), e = run && Core.calendarEntry(run.caseId);
      if (e && e.festival) return festFaces(e.festival.id, ln.face ? [ln.face] : []);
    }
    return ln.face ? [ln.face] : [];
  }
  function portraitHtml(src, cls, eager) {
    return src ? '<img class="ys-portrait' + (cls ? " " + cls : "") + '" src="' + esc(src) + '" alt=""' + (eager ? "" : ' loading="lazy"') + ' decoding="async">' : "";
  }
  // 場景／地圖／地點插圖依時段換圖：暮、夜有差分圖（<key>_dusk／_night）就換；
  // 早、以及沒有差分圖的暮夜，在底圖上疊色（ys-tod-*）。slot：案件場景傳 caseLight(run)
  function artBg(key, slot) {
    if (!key) return { style: "", cls: "" };
    slot = slot || Core.clockOf(state.time).slot;
    var vars = hasOwn(Art.scenes, key) ? Art.scenes[key] : [];
    var file = key, tint = "";
    if (slot === "dusk" || slot === "night") { if (vars.indexOf(slot) >= 0) file = key + "_" + slot; else tint = slot; }
    else if (slot === "morning") tint = "morning";
    return { style: ' style="background-image:url(' + esc(SCENE_BASE + file + ".webp") + ')"', cls: " ys-scene-art" + (tint ? " ys-tod-" + tint : "") };
  }

  // ===== 劇情播放器 =====
  // daily：日常劇情（日課、委託、人物對話、支線），不套節日化妝（見 storyFaces）
  // caseBg：背景用案件場景（見 storyBg）。日常劇情、或從地圖畫面（day）開始的劇情用地圖區域；
  // 離開案件回地圖後 ui.caseId 還留著，不能只看 curRun()（qa 2026-12-21）
  // head：文本回顧的段落標題（不寫就用 title）；false＝不記進回顧
  // stage：幕間固定的背景 { place, light }
  function playLines(lines, doneCb, title, daily, caseBg, head, stage) {
    if (!lines || !lines.length) { doneCb(); return; }
    ui.story = { lines: lines, i: 0, done: doneCb, title: title || "", daily: !!daily, stage: stage || null,
      caseBg: caseBg === undefined ? !daily && ui.screen !== "day" && ui.screen !== "title" : !!caseBg };
    if (head !== false) {
      // 整段先記下來（略過、中途關掉都還讀得到）；正在播的這一段，回顧只顯示到目前這一句
      var o = logOpen(ui.story.caseBg ? curRun() : null, head || title || "", lines);
      if (o && (o.fresh || o.blk.r)) { ui.story.block = o.blk; ui.story.off = o.off; markRead(); save(); }
    }
    ui.screen = "story";
    render();
  }
  // 小劇場：一段一段播，每段開頭顯示標題
  function playSkits(list, doneCb) {
    if (!list || !list.length) { doneCb(); return; }
    var sk = list[0];
    playLines(sk.lines, function () { playSkits(list.slice(1), doneCb); }, t("ys_skit", { title: sk.title }));
  }
  function storyAdvance() {
    var s = ui.story; if (!s) return;
    s.i++;
    if (s.i >= s.lines.length) storyFinish(); else { markRead(); render(); }
  }
  // ===== 文本回顧（2026-12-23）=====
  // run：記進這一案；null：記進地圖上的日常。lines：[{who, name, text}]
  function logAdd(run, head, lines) { var o = logOpen(run, head, lines); return o && o.fresh ? o.blk : null; }
  function logOpen(run, head, lines) {
    var def = run && Core.getCase(run.caseId);
    var ls = lines.map(function (ln) { return { w: ln.name || personName(ln.who, def || undefined), t: ln.text }; });
    if (!run) return Log.open(state.dayLog, head, ls, Log.DAY_MAX);
    return Log.open(runLog(run), head, ls);
  }
  function markRead() { var s = ui.story; if (s && s.block) s.block.r = Math.max(s.block.r || 0, s.off + s.i + 1); }
  function logText(run, head, text) { if (text) logAdd(run, head, [{ who: null, text: text }]); }
  function spotOf(def, id) {
    var out = null;
    def.places.forEach(function (p) { p.spots.forEach(function (s) { if (s.id === id) out = { place: p, spot: s }; }); });
    return out;
  }
  function spotHead(def, id) { var f = spotOf(def, id); return f ? f.place.name + "・" + f.spot.label : ""; }
  // 加上這個功能以前的存檔沒有紀錄：從進度補出讀過的內容（順序照劇本，不是當時的順序）
  function runLog(run) {
    if (Array.isArray(run.log)) return run.log;
    run.log = [];
    var def = Core.getCase(run.caseId);
    logAdd(run, t("ys_log_intro"), (def.story && def.story.intro) || []);
    def.places.forEach(function (p) { p.spots.forEach(function (s) { if (run.done[s.id]) logText(run, spotHead(def, s.id), s.text); }); });
    (def.presses || []).forEach(function (p) { if (p.card && run.pressed[p.spot + "|" + p.card]) logAdd(run, pressHead(def, p.spot, p.card), p.lines || []); });
    (def.puzzles || []).forEach(function (q) { if (run.solved[q.id]) logAdd(run, t("ys_log_puzzle", { q: q.question }), q.lines || []); });
    (def.skits || []).forEach(function (s) { if (run.skits[s.id]) logAdd(run, t("ys_skit", { title: s.title }), s.lines); });
    Object.keys(run.tested).forEach(function (k) { var x = k.split("|"); if (run.tested[k]) logText(run, testHead(def, x[0], x[1]), run.tested[k]); });
    return run.log;
  }
  // 這一章讀過的內容。now：這次（重玩）的進度；不寫：通關時留下的整章，沒通關過才用進度
  function caseLog(id, now) {
    var c = state.cases[id], def = Core.getCase(id);
    if (!c || !def) return [];
    if (now || (c.run && c.cleared !== true)) return c.run ? runLog(c.run) : [];
    if (!c.log && c.cleared === true) {   // 以前就通關的案件：至少讀得到主線劇情
      var st = def.story || {}, fake = { caseId: id, log: [] };
      logAdd(fake, t("ys_log_intro"), st.intro || []);
      logAdd(fake, t("ys_log_ending"), (st.truth || []).concat(st.outro || [], def.monologue || []));
      return fake.log;
    }
    return c.log || [];
  }
  function pressHead(def, spot, card) { var f = spotOf(def, spot); return t("ys_log_press", { name: f ? f.spot.label : "", card: cardName(def, card) }); }
  function testHead(def, ev, m) { return t("ys_log_test", { name: cardName(def, ev), method: t("ys_m_" + m) }); }
  function storyFinish() {
    var s = ui.story; ui.story = null;
    if (s && s.block) { delete s.block.r; save(); }   // 播完或略過：整段都能回顧
    if (s) s.done();
  }

  // ===== 畫面 =====
  function bestOf(id) { var c = state.cases[id]; return c && c.best ? c.best : null; }

  // ===== 日與時段（M3a）=====
  var VOL_NUM = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
  function clockText(time) {
    var c = Core.clockOf(time), v = Core.volumeAt(c.day), slot = t("ys_slot_" + c.slot);
    return v ? t("ys_clock", { vol: VOL_NUM[v.id] || String(v.id), vtitle: v.title, day: c.day, slot: slot })
      : t("ys_clock_novol", { day: c.day, slot: slot });
  }
  function clockBar() {
    var dl = Core.deadlineOf(state);
    return '<div class="ys-clock-bar"><span id="ys-clock">' + esc(clockText(state.time)) + "</span>" +
      (dl ? '<span id="ys-deadline">' + esc(t("ys_deadline", { day: dl.day, slot: t("ys_slot_" + dl.slot) })) + "</span>" : "") + "</div>";
  }
  // 休息／睡覺把案件的期限用完時，提示「時辰到了」；還缺線索又查得到時，回案件會問要不要追加時辰（openCase → extendIfShort），改說可以追加
  function dayNoteAfter(key) {
    var ar = Core.activeRun(state);
    if (!(ar && ar.phase === "board" && ar.hours === 0)) return t(key);
    return t(key) + " " + t(Hint.canRecover(state, ar) ? "ys_hours_out_extend" : "ys_hours_out");
  }
  // ===== 內廷地圖（M3b）=====
  // 人偶：先畫在上一次的位置，下一個影格再移到新位置，靠 CSS transition 補間；減少動態時直接放到新位置
  var REDUCED = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var lastPos = {}, lastDir = {}, lastMoved = {};
  function tokenPos(key, x, y) {
    var from = !REDUCED && lastPos[key] ? lastPos[key] : [x, y];
    lastPos[key] = [x, y];
    if (x !== from[0]) lastDir[key] = x < from[0] ? -1 : 1;
    lastMoved[key] = x !== from[0] || y !== from[1];
    return 'style="left:' + from[0] + "%;top:" + from[1] + '%" data-ys-x="' + x + '" data-ys-y="' + y + '"';
  }
  // Q 版地圖人偶（docs/yakushi_art_sprites.md）：有 sprite_<id>.webp 才用；第 1 格站立，第 2～5 格往右走，往左時左右翻轉。
  // 要在 tokenPos 之後呼叫（才知道這次有沒有移動、往哪邊）
  // 暮、夜時有 <name>_glow（例：跑堂的燈籠光暈）就疊在人偶上，格子與動作同步
  function spriteHtml(key, name) {
    if (Art.sprites.indexOf(name) < 0) return "";
    var moving = !REDUCED && lastMoved[key] === true, slot = Core.clockOf(state.time).slot;
    var cls = "ys-sprite" + (moving ? " ys-sprite-walk" : "") + (lastDir[key] < 0 ? " ys-sprite-left" : "");
    var h = '<span class="' + cls + '" style="background-image:url(' + ART_BASE + "sprites/" + name + '.webp)"></span>';
    if ((slot === "dusk" || slot === "night") && Art.sprites.indexOf(name + "_glow") >= 0) {
      h += '<span class="' + cls + ' ys-sprite-glow" style="background-image:url(' + ART_BASE + "sprites/" + name + '_glow.webp)"></span>';
    }
    return h;
  }
  function animateTokens() {
    var els = appEl.querySelectorAll("[data-ys-x]");
    if (!els.length) return;
    function go() {
      for (var i = 0; i < els.length; i++) {
        els[i].style.left = els[i].getAttribute("data-ys-x") + "%";
        els[i].style.top = els[i].getAttribute("data-ys-y") + "%";
      }
    }
    if (REDUCED || !window.requestAnimationFrame) go();
    else window.requestAnimationFrame(function () { window.requestAnimationFrame(go); });
    // 走到了就停下來（站立格）：移動的 transition 是 1.2s（css .ys-npc／.ys-walker）
    var walking = appEl.querySelectorAll(".ys-sprite-walk");
    if (walking.length) setTimeout(function () {
      for (var i = 0; i < walking.length; i++) walking[i].className = walking[i].className.replace(" ys-sprite-walk", "");
    }, 1250);
  }
  // ===== 人偶閒晃（2026-12-21）=====
  // 走到定點後，在原地附近（左右 ±IDLE_DX%、上下 ±IDLE_DY%）每隔幾秒隨機走幾步，增加生活感。
  // 只改畫面上的 left／top，不動存檔；下次重繪就從 data-ys-x／y 的定點重來。減少動態、編輯模式不晃
  var IDLE_DX = 2.5, IDLE_DY = 0.8;
  var IDLE_ATTR = REDUCED || /[?&]ysedit=1\b/.test(location.search) ? "" : ' data-ys-idle="1"';   // EDIT 在後面才宣告，這裡直接看網址
  function idleTick() {
    if (!appEl || ui.screen !== "day" || document.hidden) return;
    var els = appEl.querySelectorAll("[data-ys-idle]"), now = Date.now();
    for (var i = 0; i < els.length; i++) {
      var el = els[i], next = Number(el.getAttribute("data-ys-next")) || 0;
      // 剛畫出來：等到達定點的移動（1.2s）走完再開始晃
      if (!next) { el.setAttribute("data-ys-next", String(now + 1600 + Math.random() * 3000)); continue; }
      if (now < next) continue;
      var bx = Number(el.getAttribute("data-ys-x")), by = Number(el.getAttribute("data-ys-y"));
      var cur = parseFloat(el.style.left); if (isNaN(cur)) cur = bx;
      // 三成機率走回定點，其他隨機挑附近一點
      var nx = Math.random() < 0.3 ? bx : bx + (Math.random() * 2 - 1) * IDLE_DX, ny = by + (Math.random() * 2 - 1) * IDLE_DY;
      nx = Math.min(99, Math.max(1, Math.round(nx * 100) / 100)); ny = Math.min(99, Math.max(1, Math.round(ny * 100) / 100));
      var dur = Math.max(0.7, Math.abs(nx - cur) * 0.6);
      var sps = el.querySelectorAll(".ys-sprite");
      for (var j = 0; j < sps.length; j++) {
        if (nx < cur) sps[j].classList.add("ys-sprite-left"); else if (nx > cur) sps[j].classList.remove("ys-sprite-left");
        sps[j].classList.add("ys-sprite-walk");
      }
      el.style.transitionDuration = dur + "s";
      el.style.transitionTimingFunction = "linear";
      el.style.left = nx + "%"; el.style.top = ny + "%";
      stopWalkLater(sps, dur);
      el.setAttribute("data-ys-next", String(now + dur * 1000 + 2000 + Math.random() * 4500));
    }
  }
  function stopWalkLater(sps, dur) {
    setTimeout(function () { for (var j = 0; j < sps.length; j++) sps[j].classList.remove("ys-sprite-walk"); }, dur * 1000);
  }
  // 獎勵一行（日課、支線、委託共用）。who：信賴獎勵沒寫對象時的人物
  function giveLine(g, who) {
    if (g.kind === "trust") return t("ys_quest_gain_trust", { name: personName(g.who || who), n: g.n, total: g.total, max: Core.TRUST_MAX });
    if (g.kind === "money") return t("ys_chore_gain_money", { n: g.n });
    if (g.kind === "pass") return t("ys_chore_gain_pass", { n: g.n });
    if (g.kind === "learn") return t(g.fresh ? "ys_gain_learn" : "ys_gain_learn_seen", { name: herbName(g.id) });
    return t(g.fresh ? "ys_chore_gain_herb" : "ys_chore_gain_herb_seen", { name: herbName(g.id) }) + (g.stored === false ? t("ys_satchel_full_note") : "");
  }
  function itemName(id) {
    if (String(id).indexOf("fm_") === 0) { var f = Items.formula(id); return f ? f.name : id; }
    return herbName(id);
  }
  function npcLabel(id) { return MapR.known(state, id) ? personName(id) : t("ys_npc_unknown"); }
  function trustMarks(id) {
    var n = Core.trustOf(state, id), s = "";
    for (var i = 0; i < Core.TRUST_MAX; i++) s += i < n ? "●" : "○";
    return t("ys_trust_marks", { marks: s });
  }
  var EVENT_MARK = '<b class="ys-mark ys-mark-event">？</b>';   // 小事件（大案件是「！」）
  function mapHtml() {
    // M6：只畫目前所在的區域（出宮時是城下）
    var time = state.time, mark = MapR.storyMark(state), aid = MapR.currentArea(state), stay = {};
    var area = MapR.getWorld().areas.filter(function (a) { return a.id === aid; })[0] || MapR.getWorld().areas[0];
    var art = artBg(area && area.bg);
    var h = '<div id="ys-scene" class="ys-scene ys-map' + art.cls + (EDIT ? " ys-scene-edit" : "") + '"' + art.style + ">" +
      '<span class="ys-scene-name" aria-hidden="true">' + esc(area ? area.name : "") + "</span>";
    MapR.areaPlaces(state).forEach(function (pl) {
      var p = pl.pos, story = !!mark && mark.place === pl.id, ev = Events.at(state, pl.id);
      h += '<button type="button" class="ys-mplace' + (story ? " ys-mplace-story" : ev ? " ys-mplace-event" : "") + (ui.mplace === pl.id ? " ys-on" : "") +
        '" data-ys-mplace="' + esc(pl.id) + '" style="left:' + p[0] + "%;top:" + p[1] + "%;width:" + p[2] + "%;height:" + p[3] + '%">' +
        '<span class="ys-mplace-name">' + esc(pl.name) + (story ? '<b class="ys-mark">！</b>' : "") + (ev ? EVENT_MARK : "") + (EDIT ? " <code>" + esc(pl.id) + "</code>" : "") + "</span></button>";
    });
    MapR.walkersAt(time).forEach(function (w) {
      if (MapR.areaOf(w.from) !== aid) return;
      var wp = tokenPos("w:" + w.id, w.x, w.y), ws = spriteHtml("w:" + w.id, "sprite_" + w.id);
      h += '<span class="ys-walker' + (ws ? " ys-walker-sprite" : "") + '" aria-hidden="true" ' + wp + IDLE_ATTR + ">" + ws + "</span>";
    });
    MapR.peopleAt(time, state).forEach(function (p) {
      if (MapR.personArea(p) !== aid) return;
      var k = 0;
      if (p.place) { k = stay[p.place] || 0; stay[p.place] = k + 1; }
      // 同一地點的人錯開排（每列 3 人）
      var x = Math.round((p.x + (p.place ? ((k % 3) - 1) * 5 : 0)) * 100) / 100, y = Math.round((p.y + (p.place ? Math.floor(k / 3) * 7 : 0)) * 100) / 100;
      var met = MapR.known(state, p.id), alert = !!MapR.followable(state, p.id), name = npcLabel(p.id);
      // alert：案件的「！」（紅）；quest：有可接／可交的支線（金）
      var quest = !alert && !!(Bonds.offer(state, p.id) || Bonds.deliverable(state, p.id));
      var np = tokenPos("n:" + p.id, x, y), ns = spriteHtml("n:" + p.id, "sprite_" + p.id);
      h += '<button type="button" class="ys-npc' + (met ? "" : " ys-npc-unknown") + (alert ? " ys-npc-alert" : "") + (quest ? " ys-npc-quest" : "") + (ns ? " ys-npc-sprite" : "") +
        '" data-ys-npc="' + esc(p.id) + '" ' +
        np + IDLE_ATTR + ' aria-label="' + esc(name) + '">' + (ns || '<span class="ys-npc-face">' + esc(met ? name.charAt(0) : "？") + "</span>") +
        (alert || quest ? '<b class="ys-mark">！</b>' : "") + "</button>";
    });
    if (EDIT) h += '<span id="ys-edit-box" class="ys-edit-box" hidden></span>';
    h += "</div>";
    if (EDIT) h += '<p id="ys-edit-out" class="ys-edit-out">' + esc(t("ys_edit_hint")) + "</p>";
    return h;
  }
  // 2026-12-18：鳳京全景。站在宮門前按「出宮」、或人在宮外時打開；選區域出宮、換區域、回宮
  function panoOn() {
    if (!ui.pano || !MapR.pano()) return (ui.pano = false);
    if (MapR.isOut(state)) return true;
    // 在宮門打開的全景：時間一過（休息、辦案）就收起，不跨時段留著（qa 2026-12-18）
    if (ui.gate && ui.panoTime === state.time && MapR.reachable(state, ui.gate) && MapR.canGoOut(state, ui.gate).error !== "none") return true;
    ui.pano = false; ui.parea = null;   // 夜裡自動回宮、或離開了宮門
    return false;
  }
  function panoHtml() {
    var pv = MapR.pano(), cur = MapR.currentArea(state), day = Core.clockOf(state.time).day, home = MapR.homeArea();
    var art = artBg(pv.bg);
    var h = '<div id="ys-scene" class="ys-scene ys-map ys-pano' + art.cls + (EDIT ? " ys-scene-edit" : "") + '"' + art.style + ">" +
      '<span class="ys-scene-name" aria-hidden="true">' + esc(pv.name) + "</span>";
    MapR.getWorld().areas.forEach(function (a) {
      if (!a.pos) return;
      var p = a.pos, open = a.id === home || MapR.areaOpen(a.id, day);
      var ev = Events.marks(state).some(function (m) { return MapR.areaOf(m.place) === a.id; });
      h += '<button type="button" class="ys-mplace ys-parea' + (a.id === cur ? " ys-here" : "") + (ui.parea === a.id ? " ys-on" : "") + (open ? "" : " ys-parea-closed") +
        '" data-ys-parea="' + esc(a.id) + '" style="left:' + p[0] + "%;top:" + p[1] + "%;width:" + p[2] + "%;height:" + p[3] + '%">' +
        '<span class="ys-mplace-name">' + esc(a.name) + (a.id === cur ? esc(t("ys_pano_you")) : "") + (ev ? EVENT_MARK : "") + (EDIT ? " <code>" + esc(a.id) + "</code>" : "") + "</span></button>";
    });
    if (EDIT) h += '<span id="ys-edit-box" class="ys-edit-box" hidden></span>';
    h += "</div>";
    if (EDIT) h += '<p id="ys-edit-out" class="ys-edit-out">' + esc(t("ys_edit_hint")) + "</p>";
    return h;
  }
  function panoPanelHtml() {
    var a = ui.parea ? MapR.areaInfo(ui.parea) : null, out = MapR.isOut(state);
    var h = '<div id="ys-pano-panel" class="ys-npc-card ys-panel">';
    if (!a) h += '<p class="ys-day-note">' + esc(t("ys_pano_pick")) + "</p>";
    else {
      h += '<p class="ys-npc-name">' + esc(a.name) + "</p>";
      if (a.id === MapR.currentArea(state)) h += '<p class="ys-day-note" id="ys-pano-note">' + esc(t("ys_pano_here")) + "</p>";
      else if (a.id === MapR.homeArea()) h += '<button type="button" class="ys-btn ys-btn-main" id="ys-go-home">' + esc(t("ys_go_home")) + "</button>";
      else {
        var r = out ? MapR.canTravel(state, a.id) : MapR.canGoOut(state, ui.gate, a.id);
        if (r.ok) h += '<button type="button" class="ys-btn ys-btn-main" id="ys-pano-go">' +
          esc(t(out ? "ys_pano_travel" : "ys_pano_out", { area: a.name, n: state.passes || 0 })) + "</button>";
        else h += '<p class="ys-day-note" id="ys-pano-note">' + esc(r.error === "busy" ? t("ys_npc_busy") : t((out ? "ys_travel_" : "ys_out_") + r.error)) + "</p>";
      }
    }
    return h + smallBtn("ys-pano-close", "ys_pano_close", false, true) + "</div>";
  }
  function smallBtn(id, key, disabled, quiet) {
    return '<button type="button" class="ys-btn' + (quiet ? " ys-btn-quiet" : "") + '" id="' + id + '"' + (disabled ? " disabled" : "") + ">" + esc(t(key)) + "</button>";
  }
  function placePanelHtml() {
    var pl = ui.mplace ? MapR.place(ui.mplace) : null;
    if (!pl || !MapR.reachable(state, pl.id)) { ui.mplace = null; return ""; }   // 夜裡自動回宮後，城下的面板不留（qa 2026-12-17）
    var mark = MapR.storyMark(state), here = MapR.peopleAt(state.time, state).filter(function (p) { return p.place === pl.id; });
    var art = artBg(pl.bg);
    var h = '<div id="ys-place-panel" class="ys-npc-card ys-panel">' +
      (pl.bg ? '<div id="ys-place-art" class="ys-place-art' + art.cls + '"' + art.style + ' role="img" aria-label="' + esc(pl.name) + '"></div>' : "") +
      '<p class="ys-npc-name">' + esc(pl.name) + "</p>";
    if (pl.text) h += '<p class="ys-npc-doing">' + esc(pl.text) + "</p>";
    if (mark && mark.place === pl.id) {
      var def = Core.getCase(mark.caseId);
      h += '<button type="button" class="ys-btn ys-btn-main" id="ys-place-case">' +
        esc(t(mark.active ? "ys_place_case_go" : "ys_place_case_start", { title: def ? def.title : "" })) + "</button>";
    }
    var em = Events.at(state, pl.id);
    if (em) {
      if (em.open) h += '<button type="button" class="ys-btn ys-btn-main" id="ys-place-event">' + esc(t(Events.progress(state, em.id).open ? "ys_event_resume" : "ys_event_btn", { title: Events.get(em.id).title })) + "</button>";
      else h += '<p class="ys-day-note" id="ys-place-event-note">' + esc(t("ys_event_slot", { slots: eventSlots(em.id) })) + "</p>";
    }
    var ct = Chores.typeAt(pl.id);
    if (ct) {
      var av = Chores.available(state);
      if (av.ok) h += '<button type="button" class="ys-btn ys-btn-main" id="ys-place-chore">' + esc(t("ys_chore_btn", { name: ct.name })) + "</button>";
      else if (av.error !== "busy") h += '<p class="ys-day-note" id="ys-place-chore-note">' + esc(t(av.error === "done" ? "ys_chore_done_today" : "ys_chore_morning_only")) + "</p>";
    }
    if ((pl.facilities || []).indexOf("gate") >= 0 && MapR.outsideArea()) {   // M6：出宮
      var go = MapR.canGoOut(state, pl.id);
      if (go.ok) h += '<button type="button" class="ys-btn ys-btn-main" id="ys-place-out">' + esc(t("ys_out_btn", { n: state.passes || 0 })) + "</button>";
      else if (go.error !== "busy") h += '<p class="ys-day-note" id="ys-place-out-note">' + esc(t("ys_out_" + go.error)) + "</p>";
    }
    // 人物與關閉鈕排在市集、標本前面：清單很長，排後面要捲到底才看得到
    h += '<div class="ys-row ys-place-who">';
    here.forEach(function (p) { h += '<button type="button" class="ys-btn" data-ys-npc="' + esc(p.id) + '">' + esc(npcLabel(p.id)) + "</button>"; });
    if (!here.length) h += '<p class="ys-day-note">' + esc(t("ys_place_empty")) + "</p>";
    return h + smallBtn("ys-place-close", "ys_place_close", false, true) + "</div>" + placeItemsHtml(pl) + "</div>";
  }
  // M5～M6：地點的採藥、調製、委託板、市集
  function placeItemsHtml(pl) {
    var h = "", fac = pl.facilities || [], run = Core.activeRun(state), busy = !!run && run.phase !== "investigate";
    if (Items.gatherList(state, pl.id).length) {
      var cg = Items.canGather(state, pl.id);
      if (cg.ok) h += '<button type="button" class="ys-btn ys-btn-main" id="ys-place-gather">' + esc(t("ys_gather_btn")) + "</button>";
      else if (cg.error !== "busy" && cg.error !== "none") h += '<p class="ys-day-note" id="ys-place-gather-note">' + esc(t("ys_gather_" + cg.error)) + "</p>";
    }
    if (fac.indexOf("brew") >= 0 && Items.canBrew(state, pl.id).ok) h += '<button type="button" class="ys-btn" id="ys-place-brew">' + esc(t("ys_brew_btn")) + "</button>";
    if (fac.indexOf("board") >= 0) {
      var reqs = Items.requestsAt(state, pl.id);
      h += '<div id="ys-board" class="ys-board"><p class="ys-npc-tags">' + esc(t("ys_board")) + "</p>";
      reqs.forEach(function (r) {
        var need = itemName(r.item.id) + (r.item.n > 1 ? " ×" + r.item.n : ""), ready = Items.reqReady(state, r);
        h += '<div class="ys-req" data-ys-req-id="' + esc(r.id) + '"><b>' + esc(r.title) + "</b>" +
          r.ask.map(function (ln) { return '<p class="ys-note">' + esc((ln.who ? personName(ln.who) + "：" : "") + ln.text) + "</p>"; }).join("") +
          '<p class="ys-note ys-req-need">' + esc(t("ys_req_need", { item: need })) + "</p>" +
          '<button type="button" class="ys-btn" data-ys-req="' + esc(r.id) + '"' + (ready && !busy ? "" : " disabled") + ">" + esc(t("ys_req_deliver")) + "</button></div>";
      });
      if (!reqs.length) h += '<p class="ys-day-note">' + esc(t("ys_req_board_empty")) + "</p>";
      h += "</div>";
    }
    var mk = Items.marketList(state, pl.id);
    if (mk.length) {
      var full = Core.satchelCount(state) >= Core.SATCHEL_MAX;
      h += '<div id="ys-market" class="ys-board"><p class="ys-npc-tags">' + esc(Items.shopName(pl.id) || t("ys_market")) + '</p><div class="ys-row ys-goods">';
      mk.forEach(function (x) {
        h += '<button type="button" class="ys-btn" data-ys-buy="' + esc(x.id) + '"' + ((state.money || 0) < x.price || full ? " disabled" : "") + ">" +
          herbMini(x.id) + esc(t("ys_buy", { name: herbName(x.id), price: x.price })) +
          (state.herbsSeen[x.id] === true ? "" : ' <small class="ys-new">' + esc(t("ys_new_mark")) + "</small>") + "</button>";
      });
      h += "</div></div>";
    }
    return h + specimenHtml(pl, busy);
  }
  // 標本：沒看過的列成按鈕，看過的只列名字；剛看的那一味把圖鑑的說明攤開
  function specimenHtml(pl, busy) {
    var sp = Items.specimen(state, pl.id);
    if (!sp) return "";
    var seen = sp.list.filter(function (x) { return state.herbsSeen[x.id] === true; }), left = sp.list.filter(function (x) { return state.herbsSeen[x.id] !== true; });
    var x = ui.look && Herbs.get(ui.look);
    var h = '<div id="ys-specimen" class="ys-board"><p class="ys-npc-tags">' + esc(sp.title + "　" + t("ys_codex_count", { n: seen.length, total: sp.list.length })) + "</p>" +
      sp.text.split("\n").map(function (ln) { return '<p class="ys-note">' + esc(ln) + "</p>"; }).join("");
    if (x) h += '<div id="ys-specimen-card" class="ys-req">' + herbFig(x.id, " ys-herb-big") + "<b>" + esc(x.name) + "</b>" + (x.lore ? '<p class="ys-note">' + esc(x.lore) + "</p>" : "") +
      (x.distinguish ? '<p class="ys-note">' + esc(t("ys_book_distinguish") + "：" + x.distinguish) + "</p>" : "") + "</div>";
    h += '<div class="ys-row ys-goods">';
    left.forEach(function (s) {
      h += '<button type="button" class="ys-btn" data-ys-look="' + esc(s.id) + '"' + ((state.money || 0) < s.price || busy ? " disabled" : "") + ">" +
        herbMini(s.id) + esc(t("ys_look", { name: herbName(s.id), price: s.price })) + "</button>";
    });
    return h + "</div>" + (left.length ? "" : '<p class="ys-day-note">' + esc(t("ys_look_all")) + "</p>") + "</div>";
  }
  function npcCardHtml() {
    var id = ui.npc, pos = id && MapR.hereNow(state, id) ? MapR.positionAt(id, state.time, state) : null, p = id ? MapR.person(id) : null;
    if (!pos || !p) return "";
    var met = MapR.known(state, id), c = Cast.get(id), f = MapR.followable(state, id);
    var run = Core.activeRun(state), busy = !!run && run.phase !== "investigate", tags = [];
    var h = '<div id="ys-npc-card" class="ys-npc-card ys-panel">' +
      '<p class="ys-npc-name">' + esc(met && c ? c.name + "・" + c.role : t("ys_npc_unknown")) + "</p>";
    if (!met) h += '<p class="ys-npc-looks">' + esc(p.looks) + "</p>";
    h += '<p class="ys-npc-doing">' + esc(pos.doing) + "</p>";
    if (f) tags.push(t("ys_npc_tag_case"));
    if (MapR.talkedToday(state, id)) tags.push(t("ys_npc_tag_talked"));
    if (tags.length) h += '<p class="ys-npc-tags">' + esc(tags.join("・")) + "</p>";
    var qo = Bonds.offer(state, id), qd = Bonds.deliverable(state, id), qn = Bonds.openQuest(state, id);
    if (met && (Bonds.quests(id).length || Core.trustOf(state, id) > 0)) h += '<p id="ys-npc-trust" class="ys-npc-tags">' + esc(trustMarks(id)) + "</p>";
    if (qn) h += '<p id="ys-npc-quest" class="ys-npc-quest-hint">' + esc(t("ys_quest_open", { title: qn.title, hint: qn.hint })) + "</p>";
    if (ui.npcNote) h += '<p id="ys-npc-note" class="ys-npc-note">' + esc(ui.npcNote) + "</p>";
    return h + '<div class="ys-row">' +
      (qo ? '<button type="button" class="ys-btn ys-btn-main" id="ys-npc-ask"' + (busy ? " disabled" : "") + ">" + esc(t("ys_quest_ask", { title: qo.title })) + "</button>" : "") +
      (qd ? '<button type="button" class="ys-btn ys-btn-main" id="ys-npc-deliver"' + (busy ? " disabled" : "") + ">" + esc(t("ys_quest_deliver", { title: qd.title })) + "</button>" : "") +
      smallBtn("ys-npc-observe", "ys_npc_observe", MapR.observed(state, id)) +
      smallBtn("ys-npc-contact", "ys_npc_contact", busy) + (f ? smallBtn("ys-npc-follow", "ys_npc_follow", false) : "") +
      smallBtn("ys-npc-close", "ys_npc_close", false, true) + "</div></div>";
  }
  function screenDay() {
    var run = Core.activeRun(state), def = run ? Core.getCase(run.caseId) : null, mark = MapR.storyMark(state), busy = !!run && run.phase !== "investigate";
    var pano = panoOn(), scene, panel, notes = [], side = "", actor = "";
    if (pano) { scene = panoHtml(); panel = panoPanelHtml(); }
    else {
      scene = mapHtml(); panel = placePanelHtml() + npcCardHtml();
      // 選了人物：立繪站在地圖上；還沒認識的人只有剪影
      if (ui.npc && MapR.hereNow(state, ui.npc)) actor = actorHtml(portraitOf(ui.npc), MapR.known(state, ui.npc) ? "" : " ys-actor-shadow");
    }
    if (ui.dayNote) notes.push(ui.dayNote);
    if (!(run && def)) {
      var mp = mark ? MapR.place(mark.place) : null;
      notes.push(mp ? t("ys_day_story_at", { place: mp.name }) : t("ys_day_quiet"));
    }
    var evIn = [], evOut = [];   // 小事件會累積好幾件：宮裡、宮外各合成一句
    Events.marks(state).forEach(function (m) {
      var ep = MapR.place(m.place), l = ep.area !== MapR.homeArea() && !MapR.isOut(state) ? evOut : evIn;
      if (l.indexOf(ep.name) < 0) l.push(ep.name);
    });
    if (evIn.length) notes.push(t("ys_event_at", { place: evIn.join("」「") }));
    if (evOut.length) notes.push(t("ys_event_at_out", { place: evOut.join("」「") }));
    if (Chores.available(state).ok && !MapR.isOut(state)) notes.push(t("ys_chore_hint"));
    if (run && def) side += '<button type="button" class="ys-btn ys-btn-main" id="ys-day-case">' +
      esc(t(run.phase === "investigate" ? "ys_day_case" : run.phase === "done" ? "ys_day_ending" : "ys_day_board", { title: def.title })) + "</button>";
    side += '<button type="button" class="ys-btn" id="ys-open-satchel">' + esc(t("ys_satchel", { n: Core.satchelCount(state), max: Core.SATCHEL_MAX })) + "</button>";
    if (!pano && MapR.isOut(state)) side += (MapR.pano() ? smallBtn("ys-open-pano", "ys_pano") : "") + smallBtn("ys-go-home", "ys_go_home");
    side += smallBtn("ys-rest", "ys_rest", busy) + smallBtn("ys-sleep", "ys_sleep", busy) + smallBtn("ys-day-close", "ys_day_close", false, true);
    return playHtml({ id: "ys-day", kind: "day", scene: scene, actor: actor,
      hud: clockBar() + '<p id="ys-wallet" class="ys-wallet">' + esc(t("ys_wallet", { money: state.money || 0, passes: state.passes || 0 })) + "</p>",
      over: panel + '<div class="ys-day-notes">' + notes.map(function (n) { return '<p class="ys-day-note">' + esc(n) + "</p>"; }).join("") + "</div>",
      side: side, keep: "day:" + (pano ? "p" + ui.parea : (ui.mplace || "") + "/" + (ui.npc || "")) });
  }

  // ===== 藥箱、調製（M5）=====
  function satchelKeys() { return Object.keys(state.satchel || {}).filter(function (k) { return Core.satchelOf(state, k) > 0; }); }
  function screenSatchel() {
    var h = '<div id="ys-satchel" class="ys-satchel ys-panel"><h2 class="ys-sub">' + esc(t("ys_satchel", { n: Core.satchelCount(state), max: Core.SATCHEL_MAX })) + "</h2>";
    var keys = satchelKeys();
    keys.forEach(function (k) {
      h += '<div class="ys-satchel-item" data-ys-item="' + esc(k) + '"><span>' + herbMini(k, true) + esc(t("ys_item_n", { name: itemName(k), n: Core.satchelOf(state, k) })) + "</span>" +
        '<button type="button" class="ys-btn ys-btn-quiet" data-ys-drop="' + esc(k) + '">' + esc(t("ys_satchel_drop")) + "</button></div>";
    });
    if (!keys.length) h += '<p class="ys-note">' + esc(t("ys_satchel_empty")) + "</p>";
    return workHtml({ kind: "satchel", face: maomaoFace(), over: h + "</div>", side: smallBtn("ys-satchel-close", "ys_close"), keep: "satchel" });
  }
  function screenBrew() {
    var herbs = satchelKeys().filter(function (k) { return k.indexOf("fm_") !== 0; });
    var h = '<div id="ys-brew" class="ys-satchel ys-panel"><h2 class="ys-sub">' + esc(t("ys_brew_title")) + '</h2><p class="ys-note">' + esc(t("ys_brew_pick")) + '</p><div class="ys-tags">';
    herbs.forEach(function (k) {
      var on = ui.brewPick.indexOf(k) >= 0;
      h += '<button type="button" class="ys-chip' + (on ? " ys-on" : "") + '" aria-pressed="' + on + '" data-ys-brew-herb="' + esc(k) + '">' +
        herbMini(k, true) + esc(t("ys_item_n", { name: herbName(k), n: Core.satchelOf(state, k) })) + "</button>";
    });
    if (!herbs.length) h += '<p class="ys-note">' + esc(t("ys_brew_no_herb")) + "</p>";
    var can = ui.brewPick.length >= 2 && ui.brewPick.length <= 3;
    h += '</div><div class="ys-row"><button type="button" class="ys-btn ys-btn-main" id="ys-brew-go"' + (can ? "" : " disabled") + ">" + esc(t("ys_brew_go")) + "</button></div>";
    if (ui.brewNote) h += '<p id="ys-brew-note" class="ys-spot-text">' + esc(ui.brewNote) + "</p>";
    h += '<h3 class="ys-sub">' + esc(t("ys_codex_formula")) + "</h3>" + formulaBookHtml();
    var bp = ui.brewPlace ? MapR.place(ui.brewPlace) : null;
    return workHtml({ kind: "brew", bg: bp && bp.bg ? sceneBg(bp.bg) : null, face: maomaoFace(["think"]), over: h + "</div>", side: smallBtn("ys-brew-close", "ys_close"), keep: "brew" });
  }
  function formulaBookHtml() {
    var h = "";
    Items.formulaBook(state).forEach(function (x) {
      var f = x.formula;
      if (x.known) {
        h += '<div class="ys-cast-page" data-ys-formula="' + esc(f.id) + '">' + figOf("formulas", f.id, " ys-fig-side") + '<b>' + esc(f.name) + "</b>" +
          '<p class="ys-note">' + f.herbs.map(function (k) { return herbMini(k, true); }).join("") + esc(t("ys_formula_herbs", { list: f.herbs.map(herbName).join("、") })) + "</p>" +
          '<p class="ys-note">' + esc(t("ys_formula_effect", { text: f.effect })) + "</p>" +
          f.text.split("\n").map(function (ln) { return '<p class="ys-note">' + esc(ln) + "</p>"; }).join("") + "</div>";
      } else {
        h += '<div class="ys-cast-page ys-silhouette"><b>' + esc(t("ys_codex_locked")) + '</b><p class="ys-note">' + esc(t("ys_formula_hint", { text: f.hint })) + "</p></div>";
      }
    });
    return h + '<p class="ys-disclaimer">' + esc(t("ys_disclaimer")) + "</p>";
  }
  // ===== 圖鑑大全（M5，擴張計畫 §4.6）=====
  var CODEX_TABS = ["herb", "poison", "formula", "cast", "place", "custom", "journal"];
  function codexCount(tab) {
    var Hs = window.PriTestYakushiHerbs, seen = state.herbsSeen || {};
    function nSeen(list) { return list.filter(function (h) { return seen[h.id] === true; }).length; }
    switch (tab) {
      case "herb": return [nSeen(Hs.list()), Hs.list().length];
      case "poison": return [nSeen(Hs.byCat("poison")), Hs.byCat("poison").length];
      case "formula": { var fb = Items.formulaBook(state); return [fb.filter(function (x) { return x.known; }).length, fb.length]; }
      case "cast": { var cl = Cast.list(); return [cl.filter(function (c) { return state.castSeen[c.id]; }).length, cl.length]; }
      case "place": { var pb = Items.placeBook(state); return [pb.filter(function (x) { return x.open; }).length, pb.length]; }
      case "custom": { var cb = Items.codexBook(state); return [cb.filter(function (x) { return x.open; }).length, cb.length]; }
      default: return [Object.keys(state.monologues || {}).length + Scenes.list().filter(function (s) { return Scenes.seen(state, s.id); }).length, null];
    }
  }
  function screenCodex() {
    var tab = ui.codexTab, book = tab === "herb" ? sheetBook() : "";   // 先產生：翻到的那頁會記成讀過，分頁上的未讀數才是新的
    var h = '<h2 class="ys-sub">' + esc(t("ys_codex")) + '</h2><div class="ys-tabs" id="ys-codex-tabs">';
    CODEX_TABS.forEach(function (k) {
      var c = codexCount(k);
      h += '<button type="button" class="ys-tab' + (ui.codexTab === k ? " ys-on" : "") + '" data-ys-codex-tab="' + k + '">' + esc(t("ys_codex_" + k)) +
        ' <small class="ys-small">' + esc(c[1] == null ? String(c[0]) : t("ys_codex_count", { n: c[0], total: c[1] })) + "</small>" + (k === "herb" && unreadHerbs().length ? newDot(unreadHerbs().length) : "") + "</button>";
    });
    h += "</div>" + nextRewardHtml(tab) + '<div id="ys-codex" class="ys-cast">';
    if (tab === "herb") h += '<div id="ys-codex-book">' + book + "</div>";   // 三冊直接攤開，不用再按一次（2026-12-27）
    else if (tab === "cast") h += castHtml();
    else if (tab === "journal") h += journalHtml();
    else if (tab === "formula") h += formulaBookHtml();
    else if (tab === "poison") h += poisonBookHtml();
    else if (tab === "place") {
      Items.placeBook(state).forEach(function (x) {
        h += x.open ? '<div class="ys-cast-item" data-ys-codex-place="' + esc(x.place.id) + '"><b>' + esc(x.place.name) + '</b><p class="ys-note">' + esc(x.place.text) + "</p></div>"
          : '<div class="ys-cast-item ys-silhouette"><b>' + esc(t("ys_codex_locked")) + "</b></div>";
      });
    } else if (tab === "custom") {
      Items.codexBook(state).forEach(function (x) {
        h += x.open ? '<div class="ys-cast-item" data-ys-custom="' + esc(x.entry.id) + '">' + figOf("customs", x.entry.id, " ys-fig-side") + '<b>' + esc(x.entry.title) + "</b>" +
          x.entry.text.split("\n").map(function (ln) { return '<p class="ys-note">' + esc(ln) + "</p>"; }).join("") + "</div>"
          : '<div class="ys-cast-item ys-silhouette"><b>' + esc(t("ys_codex_locked")) + "</b></div>";
      });
    }
    return h + '</div><div class="ys-row"><button type="button" class="ys-btn" id="ys-codex-close">' + esc(t("ys_close")) + "</button></div>";
  }
  // 這一冊的下一個收集獎勵（幕間）；沒有獎勵的冊不顯示
  function nextRewardHtml(book) {
    if (!Scenes.list().some(function (s) { return s.kind === "collect" && s.needs.book === book; })) return "";
    var n = Scenes.next(state, book);
    return '<p id="ys-codex-next" class="ys-note">' + esc(!n ? t("ys_scene_next_done") : n.left ? t("ys_scene_next", { n: n.left }) : t(n.blocked ? "ys_scene_next_blocked" : "ys_scene_next_ready")) + "</p>";
  }
  // 毒物冊：毒草依易混群組排；名稱與分辨口訣一開始就有（2026-12-23），親手驗過的另外標出（藥材資料的 distinguish）
  function poisonBookHtml() {
    var Hs = window.PriTestYakushiHerbs, seen = state.herbsSeen || {}, groups = [], h = "";
    Hs.byCat("poison").forEach(function (x) { var g = x.group || x.id; if (groups.indexOf(g) < 0) groups.push(g); });
    groups.forEach(function (g) {
      var members = Hs.list().filter(function (x) { return (x.group || x.id) === g; }), poisons = members.filter(function (x) { return x.cat === "poison"; });
      h += '<div class="ys-cast-item" data-ys-poison-group="' + esc(g) + '">';
      poisons.forEach(function (x) { h += '<span class="ys-herb-name">' + herbMini(x.id) + "<b>" + esc(x.name) + "</b>" + (seen[x.id] === true ? ' <small class="ys-small ys-seen">' + esc(t("ys_book_seen")) + "</small>" : "") + "</span>　"; });
      if (members.length > 1) {
        var d = members.filter(function (x) { return x.distinguish; })[0];
        if (d) h += '<p class="ys-note ys-mnemonic">' + esc(t("ys_poison_mnemonic", { text: d.distinguish })) + "</p>";
      }
      h += "</div>";
    });
    return h + '<p class="ys-disclaimer">' + esc(t("ys_disclaimer")) + "</p>";
  }

  function screenChore() {
    var c = ui.chore, ty = c ? Chores.type(c.type) : null, q = null;
    if (ty) ty.questions.forEach(function (x) { if (x.id === c.qid) q = x; });
    if (!q) { ui.screen = "day"; return screenDay(); }
    var h = '<div id="ys-chore" class="ys-chore ys-panel"><p class="ys-npc-name">' + esc(t("ys_chore_title", { name: ty.name, title: q.title })) + "</p>" +
      '<p class="ys-chore-ask">' + esc(q.ask) + '</p><div class="ys-chore-opts">';
    q.options.forEach(function (o, i) { h += '<button type="button" class="ys-btn" data-ys-chore-opt="' + i + '">' + esc(o) + "</button>"; });
    return workHtml({ kind: "chore", face: maomaoFace(["think"]), over: h + "</div></div>", side: smallBtn("ys-chore-back", "ys_chore_back"), keep: "chore:" + c.qid });
  }

  // ===== 小事件（2026-12-27）=====
  function eventSlots(id) { return Events.get(id).slots.map(function (s) { return t("ys_slot_" + s); }).join("、"); }
  function screenEvent() {
    var e = ui.event && Events.get(ui.event);
    if (!e || !Events.available(state, e.id).ok) { ui.event = null; ui.screen = "day"; return screenDay(); }
    var p = Events.progress(state, e.id), left = Events.left(state, e.id);
    var h = '<div id="ys-event" class="ys-chore ys-panel"><p class="ys-npc-name">' + esc(e.title) + '</p><div class="ys-chore-opts" id="ys-event-looks">';
    e.looks.forEach(function (l) {
      var seen = p.seen.indexOf(l.id) >= 0;
      h += '<button type="button" class="ys-btn' + (seen ? " ys-btn-quiet" : "") + '" data-ys-event-look="' + esc(l.id) + '">' + esc(l.label) + (seen ? " <small>" + esc(t("ys_event_seen")) + "</small>" : "") + "</button>";
    });
    h += "</div>";
    if (left) h += '<p class="ys-note" id="ys-event-left">' + esc(t("ys_event_left", { n: left })) + "</p>";
    else {
      h += '<p class="ys-chore-ask">' + esc(e.ask) + '</p><div class="ys-chore-opts" id="ys-event-opts">';
      e.options.forEach(function (o, i) { h += '<button type="button" class="ys-btn ys-btn-main" data-ys-event-opt="' + i + '"' + (i !== e.answer && p.tried.indexOf(i) >= 0 ? " disabled" : "") + ">" + esc(o) + "</button>"; });
      h += '</div><p class="ys-note">' + esc(t("ys_event_cost")) + "</p>";
    }
    return workHtml({ kind: "event", bg: eventBg(), face: maomaoFace(["think"]), over: h + "</div>", side: smallBtn("ys-event-back", "ys_event_back"), keep: "event:" + e.id });
  }
  function eventClick(d) {
    var id = ui.event, e = Events.get(id), back = function () { ui.screen = "event"; render(); }, r;
    if (d.ysEventLook) {
      r = Events.look(state, id, d.ysEventLook);
      if (!r.ok) { back(); return; }
      save();
      playLines(r.look.lines, back, e.title + "・" + r.look.label, true);
      return;
    }
    r = Events.answer(state, id, Number(d.ysEventOpt));
    if (!r.ok) { back(); return; }
    save();
    if (!r.correct) { playLines(r.lines, back, e.title, true); return; }
    playLines(r.lines.concat(r.gives.map(function (g) { return { who: null, text: giveLine(g) }; })),
      function () { ui.event = null; ui.screen = "day"; ui.dayNote = t("ys_event_done", { title: e.title }); render(); }, e.title, true);
  }

  // 下一章（2026-12-30）：沒有進行中的案件時，第一個已解鎖、沒通關、沒開始的案件；它只能從內廷地圖開始，主畫面要明確指路
  function nextChapter() {
    if (Core.activeRun(state)) return null;
    for (var i = 0; i < Core.CASE_ORDER.length; i++) {
      var id = Core.CASE_ORDER[i], c = state.cases[id];
      if (state.unlocked.indexOf(id) < 0 || (c && (c.cleared || c.run)) || !Core.getCase(id)) continue;
      return id;
    }
    return null;
  }
  function nextChapterHtml(id) {
    var def = Core.getCase(id), ce = Core.calendarEntry(id), cp = ce ? MapR.place(ce.place) : null;
    var now = Core.clockOf(state.time).day, place = cp ? cp.name : "";
    var how = !ce ? t("ys_next_chapter_how") : ce.day <= now ? t("ys_next_chapter_today", { place: place })
      : t("ys_next_chapter_on", { day: ce.day, place: place });
    // 一章都還沒通關（新存檔的序章）不叫「下一章」
    var first = !Core.CASE_ORDER.some(function (c) { return !!(state.cases[c] && state.cases[c].cleared); });
    var head = t(first ? "ys_first_chapter" : "ys_next_chapter", { title: def.title });
    return '<section class="ys-next-chapter" id="ys-next-chapter" aria-label="' + esc(head) + '"><p class="ys-next-chapter-title">' +
      esc(head) + '</p><p class="ys-next-chapter-how">' + esc(how) + "</p>" +
      '<button type="button" class="ys-btn ys-btn-main ys-next-chapter-go" id="ys-next-go">' + esc(t("ys_next_chapter_go")) + "</button></section>";
  }

  function screenTitle() {
    var nx = nextChapter();
    var h = '<div class="ys-head"><h2 class="ys-title">' + esc(t("ys_title")) + "</h2></div>" + clockBar() +
      (nx ? nextChapterHtml(nx) : "") + '<div class="ys-cases">';
    Core.CASE_ORDER.forEach(function (id) {
      var def = Core.getCase(id);
      if (!def) return;
      var unlocked = state.unlocked.indexOf(id) >= 0, cleared = !!(state.cases[id] && state.cases[id].cleared);
      var run = state.cases[id] && state.cases[id].run;   // phase "done"＝結局播到一半離開，也算「繼續」
      var hasRun = !!run, canRestart = unlocked && !!run && run.phase !== "done";
      // M3b：沒通關的案件從內廷地圖的地點開始；標題只能回顧（已通關）或繼續（有 run）
      var canOpen = unlocked && (cleared || hasRun), ce = Core.calendarEntry(id), cp = ce ? MapR.place(ce.place) : null;
      var sub = !unlocked ? t("ys_case_locked") : hasRun ? t("ys_continue") : cleared ? t("ys_new")
        : t("ys_case_on_day", { day: ce ? ce.day : "?", place: cp ? cp.name : "" });
      var best = bestOf(id);
      h += '<div class="ys-case-row"><button type="button" class="ys-btn ys-btn-main" data-ys-case="' + esc(id) + '"' + (canOpen ? "" : " disabled") + ">" +
        '<span class="ys-case-name">' + esc(def.title) + "</span>" +
        '<span class="ys-case-sub">' + esc(sub) + "</span></button>" +
        (best ? '<span class="ys-best">' + esc(t("ys_best", { r: best })) + "</span>" : "") +
        (canRestart ? '<button type="button" class="ys-btn ys-btn-quiet ys-restart" data-ys-restart="' + esc(id) + '">' + esc(t("ys_restart")) + "</button>" : "") + "</div>";
    });
    h += '</div><div class="ys-row">' +
      '<button type="button" class="ys-btn ys-btn-main' + (nx ? " ys-cta" : "") + '" id="ys-open-day">' + esc(t("ys_day")) + "</button>" +
      '<button type="button" class="ys-btn" id="ys-open-codex">' + esc(t("ys_codex")) + "</button>" +
      '<button type="button" class="ys-btn" id="ys-open-book">' + esc(t("ys_book")) + "</button>" +
      '<button type="button" class="ys-btn" id="ys-open-journal">' + esc(t("ys_journal")) + "</button>" +
      '<button type="button" class="ys-btn" id="ys-open-cast">' + esc(t("ys_cast")) + "</button>" + guideBtn() + "</div>" +
      '<div class="ys-row"><button type="button" class="ys-btn ys-btn-quiet" id="ys-reset">' + esc(t("ys_reset")) + "</button></div>" +
      '<p class="ys-disclaimer">' + esc(t("ys_disclaimer")) + "</p>";
    return h;
  }

  // 劇情演出的背景（2026-12-21）：辦案中用目前場所的插圖（照辦案的時段），其他時候用地圖所在區域的插圖；都沒有就是水墨底
  // 幕間：劇本寫的地點與時段；台詞中間「轉場」就換
  function sceneStage(s) {
    var at = s.stage;
    for (var i = s.i; i >= 0; i--) if (s.lines[i] && s.lines[i].at) { at = { place: s.lines[i].at, light: s.lines[i].light }; break; }
    return at;
  }
  function storyBg() {
    if (ui.story && ui.story.stage) {
      var at = sceneStage(ui.story), pl = MapR.place(at.place);
      return pl && pl.bg ? sceneBg(pl.bg, at.light) : stageBg(null);
    }
    return ui.event && ui.story && !ui.story.caseBg ? eventBg() : stageBg(ui.story && ui.story.caseBg ? curRun() : null);
  }
  function eventBg() { var e = Events.get(ui.event), pl = e && MapR.place(e.place); return pl && pl.bg ? sceneBg(pl.bg) : stageBg(null); }
  // 案件場景用哪個時段的插圖（2026-12-22）：劇情中途寫的「場景：」 → 日曆的「場景：」（深夜的案件固定夜景） → 辦案的時段
  function caseLight(run) {
    var s = ui.story, e = Core.calendarEntry(run.caseId);
    if (s && s.caseBg) for (var i = s.i; i >= 0; i--) if (s.lines[i] && s.lines[i].light) return s.lines[i].light;
    return (e && e.light) || Core.runClock(run).slot;
  }
  function sceneBg(key, slot) { return key && hasOwn(Art.scenes, key) ? artBg(key, slot) : { style: "", cls: "" }; }
  function stageBg(run) {
    var def = run ? curDef() : null, key = null, slot;
    if (def) def.places.forEach(function (p) { if (p.id === run.place && p.bg) key = p.bg; });
    if (key) slot = caseLight(run);
    else {
      var aid = MapR.currentArea(state), area = MapR.getWorld().areas.filter(function (a) { return a.id === aid; })[0];
      key = area && area.bg;
    }
    return sceneBg(key, slot);
  }

  // ===== 舞台外框（2026-12-22）=====
  // 所有畫面都在插圖上操作：底是模糊放大的插圖，上面是場景（調查點、地圖）、立繪、疊在圖上的面板、狀態與操作列。
  // 橫向（桌機、橫拿的手機）：左邊場景、右邊操作列，面板疊在場景上；直向：由上往下排在同一張底圖上。版面都在 yakushi.css。
  // o：id、kind、bg（{style, cls}，沒給就用目前的場景）、scene（有調查點的場景 HTML；沒給就只畫插圖）、actor、hud、over、side、
  //    keep（重繪後保留捲動位置的鍵）
  var lastSlot = null;
  function playHtml(o) {
    var bg = o.bg || stageBg(o.run || null), c = Core.clockOf(state.time), slot = c.day + "/" + c.slot;
    // 時段換了：畫面中央短暫顯示「第 N 日・時段」
    var flash = lastSlot !== null && lastSlot !== slot ? '<div class="ys-time-flash" aria-hidden="true">' + esc(t("ys_clock_novol", { day: c.day, slot: t("ys_slot_" + c.slot) })) + "</div>" : "";
    lastSlot = slot;
    return "<div" + (o.id ? ' id="' + o.id + '"' : "") + ' class="ys-play ys-play-' + o.kind + (o.actor ? " ys-has-actor" : "") + '">' +
      '<div class="ys-play-bg' + bg.cls + '"' + bg.style + ' aria-hidden="true"></div>' +
      '<div class="ys-hud"><div class="ys-hud-text">' + (o.hud || "") + "</div>" + fullBtn() + "</div>" +
      '<div class="ys-area">' + (o.scene || '<div class="ys-scene ys-scene-plain' + bg.cls + '"' + bg.style + ' aria-hidden="true"></div>') + (o.actor || "") + flash + "</div>" +
      '<div class="ys-over" data-ys-keep="' + esc(o.keep || o.kind) + '">' + (o.over || "") + "</div>" +
      '<div class="ys-side">' + (o.side || "") + guideBtn() + "</div></div>";
  }
  function guideBtn() { return '<button type="button" class="ys-btn ys-btn-quiet" id="ys-open-guide" data-ys-sheet="guide" aria-haspopup="dialog">' + esc(t("ys_guide_btn")) + "</button>"; }
  // 工作類畫面（藥箱、調製、日課、工作台、疑點、推理板、指認）：立繪站在左邊、面板在右邊
  function workHtml(o) {
    o.actor = actorHtml(o.face || "", "");
    o.keep = o.keep || o.kind;
    o.kind = "work ys-play-" + o.kind;
    if (o.hud === undefined) o.hud = clockBar();
    return playHtml(o);
  }
  // 閱讀類畫面（標題、圖鑑、獨語帖、人物、結局）：整頁的紙疊在插圖上
  function readHtml(html) {
    var pv = MapR.pano(), bg = sceneBg(pv && pv.bg);
    return '<div class="ys-play ys-play-read"><div class="ys-play-bg' + bg.cls + '"' + bg.style + ' aria-hidden="true"></div>' +
      '<div class="ys-hud"><div class="ys-hud-text"></div>' + fullBtn() + '</div><div class="ys-over" data-ys-keep="read:' + esc(ui.screen) + '"><div class="ys-panel">' + html + "</div></div></div>";
  }
  function actorHtml(face, cls) {
    if (!face) return "";
    var cut = Cutout.peek(face);
    return '<img class="ys-stage-actor' + (cls || "") + (cut ? " ys-ready" : "") + '" data-ys-face="' + esc(face) + '" ' +
      (cut ? 'src="' + esc(cut) + '"' : 'data-ys-cut="' + esc(face) + '"') + ' alt="" decoding="async">';
  }
  // 卯卯的立繪：節慶案件穿節日的衣服（和劇情一致），其他照指定的表情
  function maomaoFace(faces) {
    var run = ui.screen === "satchel" || ui.screen === "brew" || ui.screen === "chore" || ui.screen === "event" ? null : curRun(), e = run && Core.calendarEntry(run.caseId);
    return portraitOf("maomao", null, e && e.festival ? festFaces(e.festival.id, faces || []) : faces || []);
  }
  // 從文字（調查點、病人的名稱）認出是哪個人物：本案配角或主要人物的名字，取最長的
  function personIn(text, def) {
    var best = "", bl = 0, pp = (def && def.people) || {};
    function hit(id, name) { if (name && name.length > bl && String(text).indexOf(name) >= 0) { best = id; bl = name.length; } }
    Object.keys(pp).forEach(function (id) { if (pp[id]) hit(id, pp[id].name); });
    Cast.list().forEach(function (c) { hit(c.id, c.name); });
    return best;
  }
  // 問話的調查點是在問誰：先看名稱，再看追問對白裡第一個不是卯卯的說話者；都認不出就不顯示立繪
  function spotPerson(def, spotId) {
    var sp = null, who = "";
    def.places.forEach(function (p) { p.spots.forEach(function (x) { if (x.id === spotId) sp = x; }); });
    if (!sp || sp.kind !== "talk") return "";
    who = personIn(sp.label, def);
    if (!who) (def.presses || []).forEach(function (pr) {
      if (pr.spot === spotId) (pr.lines || []).forEach(function (ln) { if (!who && ln.who && ln.who !== "maomao" && personName(ln.who, def)) who = ln.who; });
    });
    return who;
  }
  function lineFace(ln) {
    var named = ln && (ln.name || personName(ln.who));
    return named ? portraitOf(ln.who, ln.of === "event" ? EVENT_CAST : ln.of && Core.getCase(ln.of), storyFaces(ln)) : "";   // ln.of：小事件配角、或借用某案配角的立繪
  }
  // 劇情演出（2026-12-21）：場景插圖上站著說話者的立繪（去背，見 yakushi_cutout.js），台詞框疊在下方。
  // 旁白時留著上一位說話的人（變暗），不會一句旁白就空台。點畫面任何地方＝下一句
  function screenStory() {
    var s = ui.story; if (!s) return "";
    var ln = s.lines[s.i] || {};
    // ln.name：顯示名稱（例如以卡片名稱稱呼的犯人）；否則用人物名；都沒有就是旁白，絕不外露 id
    var named = ln.name || personName(ln.who);
    var who = named || t("ys_narrator"), face = named ? lineFace(ln) : "", dim = false;
    if (!named) {
      for (var k = s.i - 1; k >= 0; k--) {
        var pl = s.lines[k];
        if (pl && (pl.name || personName(pl.who))) { face = lineFace(pl); dim = true; break; }
      }
    }
    // 先處理接下來幾句的立繪，換人時不用等
    var ahead = [];
    for (var j = s.i + 1; j < s.lines.length && j <= s.i + 4; j++) { var f = lineFace(s.lines[j]); if (f) ahead.push(f); }
    Cutout.prefetch(ahead);
    var bg = storyBg(), actor = actorHtml(face, dim ? " ys-stage-dim" : "");
    return '<div class="ys-scene ys-stage' + bg.cls + '"' + bg.style + ' data-ys-stage="1">' + fullBtn() + actor +
      '<div class="ys-story-box ys-stage-box">' + (s.title ? '<p id="ys-skit-title" class="ys-skit-title">' + esc(s.title) + "</p>" : "") +
      '<div id="ys-story"><span class="ys-who' + (named ? "" : " ys-who-narr") + '">' + esc(who) + "</span>" +
      '<p class="ys-line">' + esc(ln.text) + "</p></div>" +
      '<div class="ys-row"><button type="button" class="ys-btn ys-btn-main" id="ys-story-next">' + esc(t("ys_next")) + "</button>" +
      '<button type="button" class="ys-btn ys-btn-quiet" id="ys-story-skip">' + esc(t("ys_skip")) + "</button></div></div></div>";
  }

  // ===== 全畫面（2026-12-21）=====
  // 整個遊戲區塊鋪滿螢幕：支援 Fullscreen API 就順便進入瀏覽器全畫面；iPhone 等不支援時只靠 CSS（#ys-app.ys-full）鋪滿視窗。
  // 切換時只更新按鈕，不重繪（render 有副作用：小劇場、餘韻會被拿出來播）
  function fullOn() { return !!appEl && appEl.classList.contains("ys-full"); }
  // 每個畫面都有一顆：劇情在圖上左上角，其他在狀態列
  function fullBtn() {
    if (EDIT) return "";
    var on = fullOn();
    var run = ctxRun();
    return '<span class="ys-corner">' + cornerBtn("log", "") + cornerBtn("book", "") + (run ? cornerBtn("hint", Hint.available(state, run) ? " ys-ready" : "") : ui.screen === "event" && ui.event ? cornerBtn("hint", Events.left(state, ui.event) ? "" : " ys-ready") : "") +
      cornerBtn("set", "") +
      '<button type="button" class="ys-full-btn" id="ys-full" data-ys-full="icon" aria-pressed="' + on + '" aria-label="' + esc(t("ys_full_on")) + '" title="' + esc(t(on ? "ys_full_off" : "ys_full_on")) + '">' + (on ? "✕" : "⛶") + "</button></span>";
  }
  function cornerBtn(kind, cls) {
    var n = kind === "book" ? unreadHerbs().length : 0;
    return '<button type="button" class="ys-full-btn ys-corner-btn' + cls + '" id="ys-corner-' + kind + '" data-ys-sheet="' + kind + '" aria-haspopup="dialog"' + (n ? ' title="' + esc(t("ys_book_new_n", { n: n })) + '"' : "") + ">" + esc(t("ys_corner_" + kind)) + (n ? newDot(n) : "") + "</button>";
  }
  function syncFullBtn() {
    var on = fullOn(), b = document.getElementById("ys-full");
    if (!b) return;
    b.setAttribute("aria-pressed", String(on));   // aria-label 固定「全畫面」，狀態只看 aria-pressed
    b.title = t(on ? "ys_full_off" : "ys_full_on"); b.textContent = on ? "✕" : "⛶";
  }
  function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function callFs(fn, target) { try { var pr = fn && fn.call(target); if (pr && pr.catch) pr.catch(function () {}); } catch (e) { /* 不支援就只用 CSS */ } }
  // cssOnly：只鋪滿視窗，不叫瀏覽器的全畫面（沒有使用者操作時瀏覽器會拒絕）
  function setFull(on, cssOnly) {
    appEl.classList.toggle("ys-full", on);
    var fe = fsElement();
    if (on && !fe && !cssOnly) callFs(appEl.requestFullscreen || appEl.webkitRequestFullscreen, appEl);
    if (!on && fe) callFs(document.exitFullscreen || document.webkitExitFullscreen, document);
    syncFullBtn(); showCoach();
  }
  function onFsChange() { if (!fsElement() && fullOn()) { appEl.classList.remove("ys-full"); autoFull = false; syncFullBtn(); showCoach(); } }
  // 手機橫拿：自動鋪滿視窗，第一次點畫面時再進瀏覽器的全畫面（藏掉網址列）；轉回直向就恢復。
  // 玩家自己按 ✕ 退出後，這次橫拿就不再自動鋪滿。寬度下限：直拿時鍵盤彈出，視窗也會變成「橫向」，不能算
  var autoFull = false, fsTried = false;
  var LAND = !/[?&]ysedit=1\b/.test(location.search) && window.matchMedia ? window.matchMedia("(orientation: landscape) and (min-width: 560px) and (max-height: 500px) and (pointer: coarse)") : null;
  function syncLand() {
    fsTried = false;
    if (LAND.matches) { if (!fullOn()) { autoFull = true; setFull(true, true); } }
    else if (autoFull) { autoFull = false; setFull(false); }
  }
  function autoFsTry() {
    if (fsTried) return;   // 不支援（iPhone）或被拒絕就不要每次點都試
    fsTried = true;
    callFs(appEl.requestFullscreen || appEl.webkitRequestFullscreen, appEl);
  }

  // ===== 畫面內的確認框（2026-12-22）=====
  // 不用 window.confirm：瀏覽器的對話框會退出全畫面。直接加在 #ys-app 上，不重繪
  var ask = null;
  // opts：{ yesKey, noKey, no }。no 在按「取消」、點背景、按 Esc 時呼叫
  function showAsk(text, yes, opts) {
    opts = opts || {};
    closeAsk();
    ask = { yes: yes, no: opts.no || null, back: document.activeElement };
    var box = document.createElement("div");
    box.id = "ys-ask"; box.className = "ys-ask";
    box.setAttribute("role", "alertdialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "ys-ask-text");
    box.innerHTML = '<div class="ys-panel ys-ask-box"><p id="ys-ask-text">' + esc(text) + '</p><div class="ys-row"><button type="button" class="ys-btn" id="ys-ask-no">' + esc(t(opts.noKey || "ys_ask_no")) +
      '</button><button type="button" class="ys-btn ys-btn-main" id="ys-ask-yes">' + esc(t(opts.yesKey || "ys_ask_yes")) + "</button></div></div>";
    appEl.appendChild(box);
    document.getElementById("ys-ask-no").focus();
  }
  function askNo() { var no = ask && ask.no; closeAsk(); if (no) no(); }
  function closeAsk() {
    var box = document.getElementById("ys-ask"), a = ask;
    ask = null;
    if (box) box.parentNode.removeChild(box);
    if (a && a.back && a.back.focus && appEl.contains(a.back)) a.back.focus();
  }
  // ===== 隨時能打開的一頁：文本回顧、藥材圖鑑、提示（2026-12-23）=====
  // 和確認框一樣直接疊在 #ys-app 上，不重繪底下的畫面（render 有副作用），關掉就回到原處
  var SHEETS = { log: sheetLog, book: sheetBook, hint: sheetHint, guide: sheetGuide, set: sheetSet }, sheetBack = null;
  // 目前在辦哪一案：劇情與辦案的畫面看 ui.caseId，地圖上看日曆進行中的案件；標題、圖鑑大全等沒有
  function ctxRun() {
    var s = ui.screen, run = null;
    if (s === "day" || s === "satchel" || s === "brew" || s === "chore" || s === "event" || (s === "story" && ui.story && !ui.story.caseBg)) run = Core.activeRun(state);
    else if (s === "story" || s === "investigate" || s === "board" || s === "lab" || s === "notes") run = curRun();
    return run && run.phase !== "done" ? run : null;
  }
  function openSheet(kind) {
    closeSheet(); closeAsk();
    // 看過提示（提示已開放、這一案還沒結案）：之後到結案為止，調查場景上能查的地方都標「！」（2026-12-30 使用者指定）
    var hr = kind === "hint" ? ctxRun() : null;
    if (hr && hr.phase !== "done" && hr.hintSeen !== true && Hint.available(state, hr) && Hint.next(state, hr)) { hr.hintSeen = true; ui.hintMarkNew = true; save(); }
    ui.sheet = kind; sheetBack = document.activeElement && document.activeElement.id;
    if (kind === "log") ui.logTab = "";
    var box = document.createElement("div");
    box.id = "ys-sheet"; box.className = "ys-ask ys-sheet";
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "ys-sheet-title");
    box.innerHTML = '<div class="ys-panel ys-sheet-box"><div class="ys-sheet-head"><h2 id="ys-sheet-title" class="ys-sub">' + esc(t("ys_sheet_" + kind)) +
      '</h2><button type="button" class="ys-btn" id="ys-sheet-close">' + esc(t("ys_close")) + '</button></div><div id="ys-sheet-body" class="ys-sheet-body" tabindex="-1"></div></div>';
    appEl.appendChild(box);
    drawSheet();
    document.getElementById("ys-sheet-close").focus();
  }
  function drawSheet() {
    var b = document.getElementById("ys-sheet-body");
    if (!b || !SHEETS[ui.sheet]) return;
    // 重畫後焦點留在剛按的那一顆（鍵盤操作不用從頭 Tab）
    var a = b.contains(document.activeElement) ? document.activeElement : null, key = a && ["data-ys-set", "data-ys-cat", "data-ys-log", "data-ys-book-turn", "data-ys-book-herb"].filter(function (k) { return a.hasAttribute(k); })[0], val = key && a.getAttribute(key);
    b.innerHTML = SHEETS[ui.sheet]();
    if (a) { var same = key && b.querySelector("[" + key + '="' + val + '"]'); (same || b).focus({ preventScroll: true }); }
    b.scrollTop = ui.sheet === "log" && ui.logTab !== "cards" ? b.scrollHeight : 0;   // 回顧從最新的一段看起
  }
  function closeSheet() {
    var box = document.getElementById("ys-sheet"), back = sheetBack && document.getElementById(sheetBack);
    ui.sheet = null; sheetBack = null;
    if (!box) return;
    box.parentNode.removeChild(box);
    if (back && back.focus) back.focus();
    if (ui.hintMarkNew) { ui.hintMarkNew = false; addHintMarks(); }   // 剛看過提示：關掉後馬上標上「！」
  }
  function sheetClick(e, el) {
    if (!el) { if (e.target && e.target.id === "ys-sheet") closeSheet(); return; }
    var d = el.dataset;
    if (el.id === "ys-sheet-close") closeSheet();
    else if (d.ysSet) { if (d.ysSet === "bgm") Bgm.setOn(!Bgm.isOn()); else setView(d.ysSet, !view[d.ysSet]); drawSheet(); }
    else if (d.ysLog) { ui.logTab = d.ysLog; drawSheet(); }
    else if (d.ysHintMore) {
      var run = ctxRun(); if (!run) return;
      if (!isObj(run.hints)) run.hints = {};
      run.hints[d.ysHintMore] = Math.min(3, (Number(run.hints[d.ysHintMore]) || 1) + 1);
      save(); drawSheet();
      var more = appEl.querySelector("[data-ys-hint-more]") || document.getElementById("ys-sheet-close"); if (more) more.focus();
    }
    else if (el.id === "ys-guide-replay") { closeSheet(); startCoach(coachTopic()); }
    else if (el.id === "ys-guide-auto") { Guide.setOff(state, !Guide.isOff(state)); save(); drawSheet(); document.getElementById("ys-guide-auto").focus(); }
    else if (bookClick(d)) { drawSheet(); if (d.ysBookHerb || d.ysBookTurn) showResult("ys-book-detail"); syncBookDot(); }
  }
  // 圖鑑的按鈕（疊上來的一頁、圖鑑大全的藥材冊共用）。有處理到就回 true
  function bookClick(d) {
    if (d.ysCat) { ui.bookCat = d.ysCat; ui.bookQ = ""; ui.bookHerb = null; return true; }
    if (d.ysBookHerb) { pickBook(d.ysBookHerb); return true; }
    if (d.ysBookTurn) {
      var l = bookHerbs(), i = l.map(function (x) { return x.id; }).indexOf(ui.bookHerb);
      if (l.length && i >= 0) pickBook(l[(i + Number(d.ysBookTurn) + l.length) % l.length].id);
      return true;
    }
    return false;
  }
  // ===== 圖鑑的手記（2026-12-27）=====
  function herbNotes(id) {
    return Notes.read(id, state.herbsSeen[id] === true, function (c) { return !!(state.cases[c] && state.cases[c].cleared === true); });
  }
  function isUnread(id) { return herbNotes(id).length > (state.bookRead[id] || 0); }   // 案件的後記出現時，會再標一次「新」
  function unreadHerbs() { return Herbs.list().filter(function (x) { return isUnread(x.id); }); }
  function newDot(n) { return ' <small class="ys-dot">' + n + "</small>"; }
  // 讀完一則：不重繪底下的畫面，只改右上角的數字
  function syncBookDot() {
    var b = document.getElementById("ys-corner-book"), dot = b && b.querySelector(".ys-dot"), n = unreadHerbs().length;
    if (!dot) return;
    if (n) { dot.textContent = n; b.title = t("ys_book_new_n", { n: n }); } else { b.removeChild(dot); b.removeAttribute("title"); }
  }
  // 從「圖鑑」打開時：有沒讀過的手記，就先翻到那一類
  function bookToUnread() {
    var u = unreadHerbs();
    if (u.length && !ui.bookQ && !u.some(function (x) { return x.cat === ui.bookCat; })) { ui.bookCat = u[0].cat; ui.bookHerb = null; }
  }
  function pickBook(id) {
    var x = Herbs.get(id); if (!x) return;
    ui.bookHerb = id;
    if (!ui.bookQ || !Herbs.search(ui.bookQ.trim()).some(function (h) { return h.id === id; })) { ui.bookQ = ""; ui.bookCat = x.cat; }
  }

  // ===== 設定（2026-12-28）=====
  // grid：位置方格線（地圖的地點框、場景上滑過調查點的框）；spots：探索圓點（調查點的圓圈與文字）。預設都不顯示，但一樣點得到。
  // 只換 #ys-app 的 class，不重繪底下的畫面；和音樂一樣記在這台裝置上，不放進遊戲存檔
  function sheetSet() {
    return [["grid", view.grid], ["spots", view.spots], ["bgm", Bgm.isOn()]].map(function (x) {
      return '<div class="ys-set-row"><button type="button" class="ys-btn" id="ys-set-' + x[0] + '" data-ys-set="' + x[0] + '" aria-pressed="' + x[1] + '">' +
        esc(t(x[1] ? "ys_set_on" : "ys_set_off", { name: t("ys_set_" + x[0]) })) + '</button><p class="ys-note">' + esc(t("ys_set_" + x[0] + "_note")) + "</p></div>";
    }).join("");
  }
  function setView(k, on) {
    view[k] = on;
    try { localStorage.setItem(VIEW_KEY, JSON.stringify(view)); } catch (e) { /* 只是記不住 */ }
    applyView();
  }
  function applyView() {
    appEl.classList.toggle("ys-show-grid", view.grid || EDIT);
    appEl.classList.toggle("ys-show-spots", view.spots || EDIT);
    syncHotAria();
  }

  function sheetLog() {
    var run = ctxRun(), def = run && Core.getCase(run.caseId), tabs = [], h = "";
    if (run) { tabs.push([run.caseId, t("ys_log_now")]); tabs.push(["cards", t("ys_cards_n", { n: run.cards.length })]); }
    Core.CASE_ORDER.forEach(function (id) {
      if (run && id === run.caseId) { if ((state.cases[id] || {}).cleared === true) tabs.push([id + ":old", t("ys_log_old")]); }   // 重玩中：上次通關的整章
      else if (caseLog(id).length) tabs.push([id, Core.getCase(id).title]);
    });
    if (state.dayLog.length) tabs.push(["day", t("ys_log_day")]);
    if (!tabs.length) return '<p class="ys-note">' + esc(t("ys_log_empty")) + "</p>";
    // 預設：辦案中看這一章；地圖上看日常；標題看最近的一章
    if (!tabs.some(function (x) { return x[0] === ui.logTab; })) {
      var daily = ui.screen === "day" || ui.screen === "event" || (ui.story && !ui.story.caseBg), done = tabs.filter(function (x) { return x[0].indexOf("case") === 0; });
      ui.logTab = daily && state.dayLog.length ? "day" : run ? run.caseId : done.length ? done[done.length - 1][0] : tabs[0][0];
    }
    h += '<div class="ys-tabs" id="ys-log-tabs">';
    tabs.forEach(function (x) { h += '<button type="button" class="ys-tab' + (x[0] === ui.logTab ? " ys-on" : "") + '" aria-pressed="' + (x[0] === ui.logTab) + '" data-ys-log="' + esc(x[0]) + '">' + esc(x[1]) + "</button>"; });
    h += "</div>";
    if (ui.logTab === "cards") {
      h += '<ul id="ys-log-cards" class="ys-cards">';
      run.cards.forEach(function (c) { h += cardHtml(def, c); });
      return h + "</ul>";
    }
    var list = ui.logTab === "day" ? state.dayLog : caseLog(ui.logTab.replace(":old", ""), !!run && ui.logTab === run.caseId);
    h += '<div id="ys-log">';
    if (!list.length) h += '<p class="ys-note">' + esc(t("ys_log_empty")) + "</p>";
    list.forEach(function (b) {
      h += '<details class="ys-log-blk" open><summary>' + esc(b.h || t("ys_log_story")) + "</summary>";
      (b.r ? b.l.slice(0, b.r) : b.l).forEach(function (ln) {
        h += ln.t.split("\n").map(function (x, i) { return '<p class="ys-line">' + (ln.w && !i ? '<span class="ys-who">' + esc(ln.w) + "</span>　" : "") + esc(x) + "</p>"; }).join("");
      });
      h += "</details>";
    });
    return h + "</div>";
  }

  // ===== 提示 =====
  // 三段文字：方向 → 具體 → 答案。只有一段的（可以整理推理、重新調查…）就回一段
  function hintTexts(run, def, st) {
    function names(list) { return list.map(function (c) { return inner(def, c); }).join("」「"); }
    // 卡名本身有「」時，放進句子裡改用『』
    function inner(d, c) { return cardName(d, c).replace(/「/g, "『").replace(/」/g, "』"); }
    var f = st.spot ? spotOf(def, st.spot) : null, place = f ? f.place.name : "", label = f ? f.spot.label : "";
    var pre = (st.back ? t("ys_hint_back") : "") + (st.goal === "slot" ? t("ys_hint_goal_slot", { slot: t("ys_slot_" + st.slot) }) : st.goal ? t("ys_hint_goal_" + st.goal) : "");
    switch (st.type) {
      case "spot": return [pre, t(f.spot.kind === "talk" ? "ys_hint_ask" : "ys_hint_look", { place: place }), t("ys_hint_spot2", { place: place, label: label }), t("ys_hint_spot3", { cards: names(st.gives) })];
      case "press": return [pre, t("ys_hint_press", { place: place }), t("ys_hint_press2", { label: label }), t("ys_hint_press3", { label: label, card: inner(def, st.card) })];
      case "puzzle": {
        var q = def.puzzles.filter(function (x) { return x.id === st.puzzle; })[0];
        return [pre, t("ys_hint_puzzle"), t("ys_hint_puzzle2", { q: q.question, hint: q.hint || "" }), t("ys_hint_puzzle3", { cards: names(st.answer) })];
      }
      case "test": return [pre, t("ys_hint_test"), t("ys_hint_test2", { name: inner(def, st.evidence) }), t("ys_hint_test3", { name: inner(def, st.evidence), method: t("ys_m_" + st.method) })];
      case "identify": {
        var hb = Herbs.get(st.herb);
        return [pre, t(st.wrong ? "ys_hint_identify_wrong" : "ys_hint_identify"),
          t("ys_hint_identify2", { name: inner(def, st.evidence), tags: Core.evidenceTags(run, st.evidence).map(tagText).join("、") }),
          t("ys_hint_identify3", { name: inner(def, st.evidence), herb: hb.name }) + (hb.distinguish || "")];
      }
      case "patient": {
        var p = def.patients.filter(function (x) { return x.id === st.patient; })[0];
        return [pre, t("ys_hint_patient", { name: p.name }), patientText(p).before.join(""), t("ys_hint_patient3", { herbs: st.remedy.map(herbName).join("」「") })];
      }
      case "slot": case "present": {
        var info = Core.cardInfo(def, st.card), kind = info ? t("ys_kind_" + info.kind) : "";
        return ["", st.type === "slot" ? t("ys_hint_slot", { slot: t("ys_slot_" + st.slot) }) : t("ys_hint_present"), t("ys_hint_kind", { kind: kind }), t("ys_hint_card", { card: inner(def, st.card) })];
      }
      case "wait": return [pre, t("ys_hint_wait", { place: place })];
      case "restart": return ["", t("ys_board_short_out")];
      case "extend": return ["", t("ys_board_short_extend")];
      default: return ["", t("ys_hint_" + st.type)];   // board、submit
    }
  }
  function sheetHint() {
    var run = ctxRun(), def = run && Core.getCase(run.caseId);
    if (!run && ui.event && Events.get(ui.event) && !Events.done(state, ui.event)) return '<p id="ys-hint" class="ys-line" data-ys-hint-key="event">' + esc(Events.left(state, ui.event) ? t("ys_event_left", { n: Events.left(state, ui.event) }) : Events.get(ui.event).hint) + "</p>";
    if (!run) return '<p class="ys-note">' + esc(t("ys_hint_none")) + "</p>";
    if (!Hint.available(state, run)) return '<p id="ys-hint-locked" class="ys-line">' + esc(t("ys_hint_locked")) + "</p>";
    var st = Hint.next(state, run);
    if (!st) return '<p class="ys-note">' + esc(t("ys_hint_none")) + "</p>";
    var tx = hintTexts(run, def, st), max = tx.length - 1, lv = Math.min(max, Math.max(1, Math.floor(Number(isObj(run.hints) && run.hints[st.key]) || 1)));
    var h = '<div id="ys-hint" data-ys-hint-key="' + esc(st.type) + '">' + (tx[0] ? '<p class="ys-note">' + esc(tx[0]) + "</p>" : "");
    for (var i = 1; i <= lv; i++) h += '<p class="ys-line ys-hint-line"><span class="ys-card-kind">' + esc(t("ys_hint_lv" + i)) + "</span>" + esc(tx[i]) + "</p>";
    if (st.tight) h += '<p id="ys-hint-tight" class="ys-note">' + esc(t("ys_hint_tight_" + st.tight, { n: Core.EXTRA_HOURS })) + "</p>";
    if (lv < max) h += '<div class="ys-row"><button type="button" class="ys-btn ys-btn-main" data-ys-hint-more="' + esc(st.key) + '">' + esc(t(lv === 1 ? "ys_hint_more" : "ys_hint_answer")) + "</button></div>";
    return h + '</div><p class="ys-note">' + esc(t("ys_hint_free")) + "</p>";
  }
  // 確認框開著時 Tab 只在兩顆按鈕之間，Esc＝取消；其他時候 Esc 退出全畫面（只靠 CSS 鋪滿的 iPhone 等也能退出）
  // ===== 畫面教學（2026-12-28）=====
  // 第一次到某個畫面：把要按的地方圈起來，一步步說明。疊在 #ys-app 上，不重繪底下的畫面；看完或略過才記成看過
  var coach = null;   // { id, steps: [步驟…], i }
  function coachTopic() {
    var run = curRun();
    return Guide.topicOf({ screen: ui.screen, lab: ui.lab, phase: run && run.phase, pano: ui.screen === "day" && panoOn(), npc: !!document.getElementById("ys-npc-card"), press: !!document.getElementById("ys-press") });
  }
  function shown(el) { var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
  // 這一步要圈的元素：由前往後找第一個看得到的選擇器
  function coachEls(id, step) {
    for (var i = 1; i < step.length; i++) {
      var els = Array.prototype.filter.call(appEl.querySelectorAll(step[i]), shown);
      if (els.length) return Guide.isGroup(id, step[0]) ? els : els.slice(0, 1);
    }
    return [];
  }
  function startCoach(id) {
    var tp = Guide.get(id);
    closeCoach();
    if (!tp || EDIT || !appEl.querySelector(tp.need)) return;
    var steps = tp.steps.filter(function (s) { return coachEls(id, s).length; });
    if (!steps.length) return;
    coach = { id: id, steps: steps, i: 0 };
    drawCoach();
  }
  // 每次重繪後呼叫：換了畫面就收掉，還沒看過的畫面就開始
  function syncCoach() {
    var id = coachTopic();
    if (id === "day" && !Guide.due(state, id)) id = "event";
    if (coach && coach.id === id && coachEls(id, coach.steps[coach.i]).length) { drawCoach(); return; }
    closeCoach();
    if (Guide.due(state, id)) startCoach(id);
  }
  function closeCoach() {
    var box = document.getElementById("ys-coach");
    coach = null;
    if (box) box.parentNode.removeChild(box);
  }
  function endCoach(off) {
    if (!coach) return;
    var id = coach.id, back = appEl.querySelector(".ys-play");
    if (off) Guide.setOff(state, true); else Guide.mark(state, id);
    save(); closeCoach();
    // 焦點回到整個畫面，不放在按鈕上：連按 Enter 關掉教學時，不會接著按到「嚐」「接觸」（qa 2026-12-28）
    if (back) { back.setAttribute("tabindex", "-1"); back.focus({ preventScroll: true }); }
  }
  function guideText(id, step) { return t(Guide.textKey(id, step) + (id === "inv" && step === "spots" && !view.spots && !EDIT ? "_plain" : "")); }
  function drawCoach() {
    var box = document.getElementById("ys-coach"), st = coach.steps[coach.i], last = coach.i === coach.steps.length - 1;
    if (box) box.parentNode.removeChild(box);
    box = document.createElement("div");
    box.id = "ys-coach"; box.className = "ys-coach";
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "ys-coach-title"); box.setAttribute("aria-describedby", "ys-coach-text");
    box.innerHTML = '<div id="ys-coach-ring" class="ys-coach-ring" aria-hidden="true"></div><div id="ys-coach-box" class="ys-panel ys-coach-box"><p id="ys-coach-title" class="ys-coach-title">' +
      esc(t("ys_guide_" + coach.id)) + ' <small class="ys-small">' + (coach.i + 1) + "／" + coach.steps.length + '</small></p><p id="ys-coach-text" class="ys-coach-text">' + esc(guideText(coach.id, st[0])) + '</p><div class="ys-row">' +
      '<button type="button" class="ys-btn ys-btn-main" id="ys-coach-next">' + esc(t(last ? "ys_guide_done" : "ys_guide_next")) + "</button>" +
      (last ? "" : '<button type="button" class="ys-btn" id="ys-coach-skip">' + esc(t("ys_guide_skip")) + "</button>") +
      (Guide.isOff(state) ? "" : '<button type="button" class="ys-btn ys-btn-quiet" id="ys-coach-off">' + esc(t("ys_guide_off")) + "</button>") + "</div></div>";
    appEl.appendChild(box);
    showCoach();
    document.getElementById("ys-coach-next").focus({ preventScroll: true });
  }
  // 捲到看得見再圈（換一步、全畫面與轉向之後）
  function showCoach() {
    var el = coach && coachEls(coach.id, coach.steps[coach.i])[0];
    if (el && el.scrollIntoView) el.scrollIntoView({ block: "center" });
    placeCoach();
  }
  // 圈住目標，說明框放在上下空間較大的一邊，不超出視窗；目標太大時就疊在它的下緣
  function placeCoach() {
    var ring = document.getElementById("ys-coach-ring"), panel = document.getElementById("ys-coach-box");
    if (!coach || !ring || !panel) return;
    var els = coachEls(coach.id, coach.steps[coach.i]), W = window.innerWidth, H = window.innerHeight, l = W, tp = H, r = 0, b = 0;
    if (!els.length) return;
    els.forEach(function (e) { var q = e.getBoundingClientRect(); l = Math.min(l, q.left); tp = Math.min(tp, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); });
    l = Math.max(2, l - 4); tp = Math.max(2, tp - 4); r = Math.min(W - 2, r + 4); b = Math.min(H - 2, b + 4);
    ring.style.cssText = "left:" + l + "px;top:" + tp + "px;width:" + Math.max(0, r - l) + "px;height:" + Math.max(0, b - tp) + "px";
    var pw = panel.offsetWidth, ph = panel.offsetHeight, y = H - b >= tp ? b + 10 : tp - 10 - ph;
    var x = (l + r) / 2 - pw / 2;
    if (y < 8 || y + ph > H - 8) {   // 上下都放不下：左右有空位就放旁邊，沒有就貼著視窗下緣
      y = Math.max(8, Math.min(H - ph - 8, (tp + b) / 2 - ph / 2));
      if (l - 10 - pw >= 8) x = l - 10 - pw; else if (r + 10 + pw <= W - 8) x = r + 10; else { y = Math.max(8, H - ph - 8); x = (l + r) / 2 < W / 2 ? W - pw - 8 : 8; }   // 放不下就靠另一邊，少蓋一點
    }
    panel.style.left = Math.max(8, Math.min(W - pw - 8, x)) + "px"; panel.style.top = y + "px";
  }
  function coachClick(el) {
    if (!el || !coach) return;
    if (el.id === "ys-coach-next") { if (coach.i < coach.steps.length - 1) { coach.i++; drawCoach(); } else endCoach(); }
    else if (el.id === "ys-coach-skip") endCoach();
    else if (el.id === "ys-coach-off") endCoach(true);
  }
  // 「玩法」：全部說明的文字版，現在的畫面可以再圈一次
  function sheetGuide() {
    var id = coachTopic(), tp = Guide.get(id), can = tp && appEl.querySelector(tp.need);
    var h = '<div class="ys-row">' + (can ? '<button type="button" class="ys-btn ys-btn-main" id="ys-guide-replay">' + esc(t("ys_guide_replay", { name: t("ys_guide_" + id) })) + "</button>" : "") +
      '<button type="button" class="ys-btn" id="ys-guide-auto" aria-pressed="' + !Guide.isOff(state) + '">' + esc(t(Guide.isOff(state) ? "ys_guide_auto_off" : "ys_guide_auto_on")) + "</button></div>";
    Guide.TOPICS.forEach(function (x) {
      h += '<details class="ys-guide-topic"' + (x.id === id ? " open" : "") + "><summary>" + esc(t("ys_guide_" + x.id)) + "</summary><ol>" +
        x.steps.map(function (s) { return "<li>" + esc(guideText(x.id, s[0])) + "</li>"; }).join("") + "</ol></details>";
    });
    return h;
  }

  function onKey(e) {
    var isEsc = e.key === "Escape" || e.keyCode === 27;
    if (ask) {
      if (isEsc) { e.preventDefault(); askNo(); }
      else if (e.key === "Tab") {
        e.preventDefault();
        document.getElementById(document.activeElement && document.activeElement.id === "ys-ask-no" ? "ys-ask-yes" : "ys-ask-no").focus();
      }
      return;
    }
    if (ui.sheet) {
      if (isEsc) { e.preventDefault(); closeSheet(); }
      else if (e.key === "Tab") {
        var fs = document.getElementById("ys-sheet").querySelectorAll("button:not([disabled]), input, summary"), a = document.activeElement, end = fs[fs.length - 1];
        if (e.shiftKey ? a === fs[0] || !e.target.closest("#ys-sheet") : a === end || !e.target.closest("#ys-sheet")) { e.preventDefault(); (e.shiftKey ? end : fs[0]).focus(); }
      }
      return;
    }
    if (coach) {
      if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault();   // 按住不放不要一路跳過
      else if (isEsc) { e.preventDefault(); endCoach(); }
      else if (e.key === "Tab") {
        var cs = document.getElementById("ys-coach").querySelectorAll("button"), ci = Array.prototype.indexOf.call(cs, document.activeElement);
        e.preventDefault(); cs[(ci + (e.shiftKey ? cs.length - 1 : 1)) % cs.length].focus();
      }
      return;
    }
    if (isEsc && fullOn()) setFull(false);
  }

  function cardHtml(def, id) {
    var info = Core.cardInfo(def, id); if (!info) return "";
    return '<li class="ys-card ys-card-' + esc(info.kind) + '" data-ys-card="' + esc(id) + '"><span class="ys-card-kind">' +
      esc(t("ys_kind_" + info.kind)) + '</span><b class="ys-card-name">' + esc(info.name) + '</b><span class="ys-card-text">' + esc(info.text) + "</span></li>";
  }

  // ===== 點選式場景（2026-12-08）=====
  // 劇本檔的「位置：左 上 寬 高」（畫面百分比）→ 熱點擺在場景上；沒寫位置的調查點列在場景下方。
  // 「背景：key」→ static/images/yakushi/scenes/<key>.webp；沒有插圖時顯示水墨底色與場所名。
  // 網址加 ?ysedit=1：顯示格線與調查點 id，在場景上拖曳會顯示可貼進劇本的「位置：」。
  var EDIT = /[?&]ysedit=1\b/.test(location.search);
  var VIEW_KEY = "pritest-yakushi-view", view = loadView();   // 設定：方格線、探索圓點（見 sheetSet）
  function loadView() {
    var v = null;
    try { v = JSON.parse(localStorage.getItem(VIEW_KEY)); } catch (e) { /* 壞掉就用預設 */ }
    return { grid: isObj(v) && v.grid === true, spots: isObj(v) && v.spots === true };
  }
  var SCENE_BASE = "../static/images/yakushi/scenes/";
  function spotState(run, sp) { return run.done[sp.id] ? "done" : Core.spotOpen(run, sp, state) ? "open" : "locked"; }
  // 看過提示之後（run.hintSeen）：還沒查、現在能查的地方標「！」，探索圓點關著也顯示；換地點的按鈕也標出還有沒查的地方
  function hintMarks(run) { return !!run && run.hintSeen === true && run.phase !== "done"; }
  function bangHtml(silent) {
    return '<span class="ys-bang" aria-hidden="true">！</span>' + (silent ? "" : '<span class="ys-sr">' + esc(t("ys_spot_unchecked")) + "</span>");
  }
  // 疊層不可重繪底下的畫面（render 有副作用，例：小劇場），所以剛看過提示時直接在現有畫面上補「！」
  function addHintMarks() {
    var run = curRun(), def = run && Core.getCase(run.caseId);
    if (!hintMarks(run) || !def || ui.screen !== "investigate") return;
    function add(el) { if (el && !el.querySelector(".ys-bang")) { var hot = el.classList.contains("ys-hot"); el.insertAdjacentHTML(hot ? "afterbegin" : "beforeend", bangHtml(hot)); } }
    Array.prototype.forEach.call(appEl.querySelectorAll("#ys-scene .ys-hot-open"), function (b) { b.classList.add("ys-hot-bang"); add(b); });
    Array.prototype.forEach.call(appEl.querySelectorAll(".ys-spots .ys-spot:not(.ys-done):not([disabled])"), add);
    def.places.forEach(function (p) {
      if (placeHasOpen(run, p)) add(appEl.querySelector('.ys-places [data-ys-place="' + p.id + '"]'));
    });
    if (otherPlaceOpen(run, def)) add(document.getElementById("ys-places-btn"));
  }
  // 橫拿手機時地點清單收起來，只看得到「移動到…」：別的地點還有沒查的地方就標在它上面
  function otherPlaceOpen(run, def) { return def.places.some(function (p) { return p.id !== run.place && placeHasOpen(run, p); }); }
  function placeHasOpen(run, p) { return (p.spots || []).some(function (sp) { return spotState(run, sp) === "open"; }); }
  // 手機寬時圖下另有文字清單（.ys-spots-narrow）：圖上的記號對讀屏軟體與 Tab 隱藏，免得同一個點念兩次
  // 探索圓點關著時清單也不顯示，圖上的按鈕就要留給讀屏軟體與 Tab
  function narrowView() { return !EDIT && view.spots && !!(window.matchMedia && window.matchMedia("(max-width: 480px)").matches); }
  // 轉向、縮放跨過斷點、改設定時不重繪（render 有副作用），只切換圖上熱點的 aria-hidden／tabindex
  function syncHotAria() {
    var list = document.querySelectorAll("#ys-scene .ys-hot:not([disabled])"), narrow = narrowView();
    for (var i = 0; i < list.length; i++) {
      if (narrow) { list[i].setAttribute("aria-hidden", "true"); list[i].setAttribute("tabindex", "-1"); }
      else { list[i].removeAttribute("aria-hidden"); list[i].removeAttribute("tabindex"); }
    }
  }
  (function () {
    var mq = !EDIT && window.matchMedia ? window.matchMedia("(max-width: 480px)") : null;
    if (!mq) return;
    if (mq.addEventListener) mq.addEventListener("change", syncHotAria); else if (mq.addListener) mq.addListener(syncHotAria);
  })();
  // 問話的對象站在場景上（2026-12-28）：框裡放小立繪，沒有圓點也看得到人。還沒發現的人不畫；正在說話的人已經有大立繪，不重複畫
  function spotFigure(run, sp) {
    if (sp.kind !== "talk") return "";
    var def = Core.getCase(run.caseId), light = caseLight(run), cls = "ys-hot-fig" + (light === "night" || light === "dusk" ? " ys-fig-" + light : "");
    var src = portraitOf(spotPerson(def, sp.id), def), cut = src && Cutout.peek(src);
    if (src && ui.spotId === sp.id && !ui.cardsOpen) return "";
    if (src) return '<img class="' + cls + (cut ? " ys-ready" : "") + '" ' + (cut ? 'src="' + esc(cut) + '"' : 'data-ys-cut="' + esc(src) + '"') + ' alt="" decoding="async">';
    return "";
  }
  function hotspotHtml(run, sp, narrow) {
    var st = spotState(run, sp), p = sp.pos;
    // 靠下緣、右緣的熱點改從下、右定位：手機上熱點有最小尺寸（44px），從上、左長出去會超出畫面被切掉
    var style = (p[0] + p[2] > 90 ? "right:" + (100 - p[0] - p[2]) + "%" : "left:" + p[0] + "%") + ";" +
      (p[1] + p[3] > 85 ? "bottom:" + (100 - p[1] - p[3]) + "%" : "top:" + p[1] + "%") + ";width:" + p[2] + "%;height:" + p[3] + "%";
    var mark = st === "locked" ? "？" : sp.kind === "talk" ? "問" : "看";
    var label = st === "locked" ? t("ys_spot_locked") : sp.label;
    var bang = st === "open" && hintMarks(run);
    return '<button type="button" class="ys-hot ys-hot-' + st + " ys-hot-" + esc(sp.kind) + (bang ? " ys-hot-bang" : "") + '" data-ys-spot="' + esc(sp.id) + '" style="' + style + '"' +
      (st === "locked" ? " disabled" : "") + (narrow && st !== "locked" ? ' aria-hidden="true" tabindex="-1"' : "") + ' aria-label="' + esc(label) + '">' + (st === "locked" ? "" : spotFigure(run, sp)) + (bang ? bangHtml(true) : "") + '<span class="ys-hot-mark">' + mark +
      '</span><span class="ys-hot-label">' + esc(label) + (EDIT ? " <code>" + esc(sp.id) + "</code>" : "") + "</span></button>";
  }
  function sceneHtml(run, place) {
    if (!place) return "";
    var spots = place.spots || [], placed = spots.filter(function (sp) { return sp.pos; });
    var h = "";
    if (placed.length || place.bg) {
      var art = artBg(place.bg, caseLight(run));
      h += '<div id="ys-scene" class="ys-scene' + art.cls + (EDIT ? " ys-scene-edit" : "") + '"' + art.style + ">" +
        '<span class="ys-scene-name" aria-hidden="true">' + esc(place.name) + "</span>";
      var narrow = narrowView();
      placed.forEach(function (sp) { h += hotspotHtml(run, sp, narrow); });
      if (EDIT) h += '<span id="ys-edit-box" class="ys-edit-box" hidden></span>';
      h += "</div>";
      if (EDIT) h += '<p id="ys-edit-out" class="ys-edit-out">' + esc(t("ys_edit_hint")) + "</p>";
    }
    return h || '<div class="ys-scene ys-scene-plain"></div>';
  }
  // 場景下方的清單：手機寬的調查點文字、沒寫位置的調查點
  function spotListHtml(run, place) {
    if (!place) return "";
    var spots = place.spots || [], placed = spots.filter(function (sp) { return sp.pos; }), loose = spots.filter(function (sp) { return !sp.pos; });
    var h = "";
    if (placed.length) {
      // 手機寬（CSS 才顯示）：圖上只留「看／問」記號，文字改列在圖下，避免小圖上的文字互相重疊、被切掉
      var open = placed.filter(function (sp) { return spotState(run, sp) !== "locked"; });
      if (open.length && !EDIT) {
        h += '<div class="ys-spots ys-spots-narrow">';
        open.forEach(function (sp) {
          var done = spotState(run, sp) === "done";
          h += '<button type="button" class="ys-btn ys-spot' + (done ? " ys-done" : "") + '" data-ys-spot="' + esc(sp.id) + '"><span class="ys-spot-mark ys-hot-' + esc(sp.kind) + '">' +
            (sp.kind === "talk" ? "問" : "看") + "</span>" + esc(sp.kind === "talk" ? sp.label.replace(/^問/, "") : sp.label) + (!done && hintMarks(run) ? bangHtml() : "") + "</button>";
        });
        h += "</div>";
      }
    }
    if (loose.length) {
      h += '<div class="ys-spots">';
      loose.forEach(function (sp) {
        var st = spotState(run, sp);
        h += '<button type="button" class="ys-btn ys-spot' + (st === "done" ? " ys-done" : "") + '" data-ys-spot="' + esc(sp.id) + '"' + (st === "locked" ? " disabled" : "") + ">" + esc(sp.label) + (st === "open" && hintMarks(run) ? bangHtml() : "") + "</button>";
      });
      h += "</div>";
    }
    return h;
  }
  // 編輯模式：在場景上拖曳出方框，顯示「位置：左 上 寬 高」
  var drag = null;
  function scenePct(scene, e) {
    var r = scene.getBoundingClientRect();
    return [Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100)), Math.max(0, Math.min(100, (e.clientY - r.top) / r.height * 100))];
  }
  function editRect(a, b) {
    return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])].map(Math.round);
  }
  function bindSceneEdit() {
    if (!EDIT) return;
    appEl.addEventListener("pointerdown", function (e) {
      var scene = e.target && e.target.id === "ys-scene" ? e.target : null;
      if (!scene) return;
      drag = { scene: scene, from: scenePct(scene, e) };
      e.preventDefault();
    });
    window.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var box = document.getElementById("ys-edit-box"), r = editRect(drag.from, scenePct(drag.scene, e));
      if (!box) return;
      box.hidden = false;
      box.style.cssText = "left:" + r[0] + "%;top:" + r[1] + "%;width:" + r[2] + "%;height:" + r[3] + "%";
    });
    window.addEventListener("pointerup", function (e) {
      if (!drag) return;
      var r = editRect(drag.from, scenePct(drag.scene, e)), out = document.getElementById("ys-edit-out");
      drag = null;
      if (out) out.textContent = "位置：" + r.join(" ");
    });
  }

  function hoursBar(run) {
    var goal = "";
    if (run.caseId === Hint.FREE_CASE && !(state.cases[run.caseId] || {}).cleared) {   // 序章兼教學：常駐顯示下一步的方向
      var st = Hint.next(state, run);
      if (st) goal = '<p id="ys-goal" class="ys-goal">' + esc(t("ys_goal", { text: hintTexts(run, Core.getCase(run.caseId), st)[1] })) + "</p>";
    }
    return (run.world ? clockBar() : "") + goal + '<div class="ys-bar"><span id="ys-hours">' + esc(t("ys_hours", { n: run.hours })) + '</span><span id="ys-stamina">' + esc(t("ys_stamina", { n: run.stamina })) + "</span></div>";
  }
  function screenInvestigate() {
    var run = curRun(), def = curDef();
    if (!run || !def) { ui.screen = "title"; return screenTitle(); }
    var place = null, over = "", side, actor = "";
    def.places.forEach(function (p) { if (p.id === run.place) place = p; });
    // 線索（手上的卡）：按「線索」才疊在圖上
    over += '<div id="ys-cards-panel" class="ys-panel"' + (ui.cardsOpen ? "" : " hidden") + '><h3 class="ys-sub">' + esc(t("ys_cards")) + '</h3><ul id="ys-cards" class="ys-cards">';
    run.cards.forEach(function (c) { over += cardHtml(def, c); });
    over += "</ul>" + smallBtn("ys-cards-close", "ys_close", false, true) + "</div>";
    // 查看、問話的描述：像台詞框一樣疊在圖的下方；問話時被問的人站在場景上
    if (!ui.cardsOpen && (ui.spotText || ui.pressSpot)) {
      var who = ui.spotId ? spotPerson(def, ui.spotId) : "";
      if (who) actor = actorHtml(portraitOf(who, def), "");
      over += '<div class="ys-panel ys-caption">' + (who ? '<span class="ys-who">' + esc(personName(who, def)) + "</span>" : "") +
        '<p id="ys-spot-text" class="ys-spot-text">' + esc(ui.spotText) + "</p>" + (ui.spotGain ? '<p id="ys-spot-gain" class="ys-spot-gain">' + esc(ui.spotGain) + "</p>" : "") +
        pressHtml(run, def) + '<div class="ys-row"><button type="button" class="ys-btn ys-btn-quiet" id="ys-spot-close">' + esc(t("ys_close")) + "</button></div></div>";
    }
    over += spotListHtml(run, place);
    side = '<button type="button" class="ys-btn ys-places-btn" id="ys-places-btn" aria-expanded="' + !!ui.placesOpen + '">' + esc(t("ys_move_to", { place: place ? place.name : "" })) + (hintMarks(run) && otherPlaceOpen(run, def) ? bangHtml() : "") + "</button>" +
      '<div class="ys-tabs ys-places' + (ui.placesOpen ? " ys-open" : "") + '">';
    def.places.forEach(function (p) {
      side += '<button type="button" class="ys-tab' + (p.id === run.place ? " ys-on" : "") + '" data-ys-place="' + esc(p.id) + '">' + esc(p.name) + (hintMarks(run) && placeHasOpen(run, p) ? bangHtml() : "") + "</button>";
    });
    side += '</div><button type="button" class="ys-btn" id="ys-cards-btn" aria-expanded="' + !!ui.cardsOpen + '">' + esc(t("ys_cards_n", { n: run.cards.length })) + "</button>" +
      '<button type="button" class="ys-btn" id="ys-open-lab">' + esc(t("ys_lab")) + "</button>" + notesBtn(run, def) +
      '<button type="button" class="ys-btn ys-btn-main" id="ys-to-board">' + esc(t("ys_to_board")) + "</button>" + smallBtn("ys-back-title", "ys_back_title", false, true);
    return playHtml({ kind: "inv", run: run, hud: hoursBar(run), scene: sceneHtml(run, place), actor: actor, over: over, side: side,
      keep: "inv:" + run.place + ":" + (ui.cardsOpen ? "cards" : ui.spotId || "") });
  }

  // ===== 追問（M1）=====
  // 問過的人（問話調查點）有【追問】時，點他之後下方出現「出示卡片追問」。
  function pressHtml(run, def) {
    var sp = ui.pressSpot;
    if (!sp || !Core.canPress(run, sp)) return "";
    var label = "";
    def.places.forEach(function (p) { p.spots.forEach(function (x) { if (x.id === sp) label = x.label; }); });
    var h = '<div id="ys-press" class="ys-press"><p class="ys-note">' + esc(t("ys_press_to", { name: label })) + '</p><div class="ys-tabs">';
    run.cards.forEach(function (c) {
      h += '<button type="button" class="ys-btn ys-board-card' + (run.pressed[sp + "|" + c] ? " ys-used" : "") + '" data-ys-press="' + esc(c) + '">' + esc(cardName(def, c)) + "</button>";
    });
    return h + "</div></div>";
  }

  // ===== 疑點（M1）=====
  function notesBtn(run, def) {
    if (!def.puzzles || !def.puzzles.length) return "";
    var open = Core.puzzleList(run).filter(function (q) { return !q.solved; }).length;
    return '<button type="button" class="ys-btn' + (open ? " ys-btn-notes" : "") + '" id="ys-open-notes">' + esc(t("ys_notes_n", { n: open })) + "</button>";
  }
  function speakerName(ln) { return ln ? personName(ln.who) : ""; }
  function screenNotes() {
    var run = curRun(), def = curDef();
    if (!run || !def || (run.phase !== "investigate" && run.phase !== "board")) { ui.screen = "title"; return screenTitle(); }
    var list = Core.puzzleList(run), left = Core.requiredLeft(run).length;
    var h = '<div class="ys-panel"><h2 class="ys-sub">' + esc(t("ys_notes")) + '</h2><p id="ys-notes-left" class="ys-note">' +
      esc(left ? t("ys_notes_left", { n: left }) : t("ys_notes_clear")) + "</p>";
    if (!list.length) h += '<p class="ys-note">' + esc(t("ys_q_none")) + "</p>";
    h += '<div id="ys-q-list" class="ys-q-list">';
    list.forEach(function (q) {
      h += '<button type="button" class="ys-btn ys-q' + (q.solved ? " ys-done" : "") + (ui.q === q.id ? " ys-on" : "") + '" data-ys-q="' + esc(q.id) + '">' +
        (q.required ? '<span class="ys-q-req">' + esc(t("ys_q_required")) + "</span>" : "") + esc(q.question) +
        (q.solved ? ' <small class="ys-small">' + esc(t("ys_q_solved")) + "</small>" : "") + "</button>";
    });
    h += "</div>";
    var cur = null;
    list.forEach(function (q) { if (q.id === ui.q) cur = q; });
    if (cur) {
      h += '<div id="ys-q-detail" class="ys-q-detail"><p class="ys-line"><b>' + esc(cur.question) + "</b></p>";
      if (cur.hint) h += '<p class="ys-note">' + esc(cur.hint) + "</p>";
      if (cur.solved) {
        h += '<p class="ys-note">' + esc(cur.answer.map(function (c) { return cardName(def, c); }).join(" ＋ ")) + " → " +
          esc(cur.gives.map(function (c) { return cardName(def, c); }).join("、")) + "</p>";
      } else {
        h += '<div class="ys-q-slots">';
        for (var i = 0; i < cur.slots; i++) {
          var c = ui.qPick[i];
          h += '<span class="ys-q-slot' + (c ? " ys-filled" : "") + '">' + esc(c ? cardName(def, c) : "？") + "</span>";
        }
        h += '</div><p class="ys-note">' + esc(t("ys_q_pick", { n: cur.slots })) + '</p><div class="ys-tabs">';
        run.cards.forEach(function (c) {
          // 答錯過、確定不是的卡：劃叉變淡，讓人第一眼不想按；仍然可以選（2026-12-30 使用者指定）
          var x = cur.crossed.indexOf(c) >= 0;
          h += '<button type="button" class="ys-btn ys-board-card' + (x ? " ys-q-crossed" : "") + (ui.qPick.indexOf(c) >= 0 ? " ys-selected" : "") + '" data-ys-q-card="' + esc(c) + '"' +
            (x ? ' aria-label="' + esc(t("ys_q_crossed", { name: cardName(def, c) })) + '"' : "") + ">" + (x ? '<span class="ys-q-x" aria-hidden="true">✕</span>' : "") + esc(cardName(def, c)) + "</button>";
        });
        h += '</div><p id="ys-q-feedback" class="ys-spot-text">' + (ui.qFeedback ? (speakerName(ui.qFeedback) ? "<b>" + esc(speakerName(ui.qFeedback)) + "</b>　" : "") + esc(ui.qFeedback.text) : "") + "</p>" +
          '<div class="ys-row"><button type="button" class="ys-btn ys-btn-main" id="ys-q-submit"' + (ui.qPick.length === cur.slots ? "" : " disabled") + ">" + esc(t("ys_q_submit")) + "</button>" +
          '<button type="button" class="ys-btn ys-btn-quiet" id="ys-q-clear">' + esc(t("ys_q_clear")) + "</button></div>";
      }
      h += "</div>";
    }
    return workHtml({ kind: "notes", run: run, hud: hoursBar(run), face: maomaoFace(["think"]), over: h + "</div>", side: smallBtn("ys-notes-close", "ys_close") });
  }
  function notesClick(d, run, def) {
    if (!run || !def) return false;
    if (d.ysQ) { if (ui.q !== d.ysQ) { ui.qPick = []; ui.qFeedback = null; } ui.q = d.ysQ; render();
      var qd = document.getElementById("ys-q-detail");   // 疑點多的時候，選了之後把內容捲進畫面
      if (qd && qd.scrollIntoView) qd.scrollIntoView({ block: "nearest" });
      return true;
    }
    if (d.ysQCard) {
      var cur = Core.puzzleList(run).filter(function (q) { return q.id === ui.q; })[0];
      if (!cur || cur.solved) return true;
      var i = ui.qPick.indexOf(d.ysQCard);
      if (i >= 0) ui.qPick.splice(i, 1); else if (ui.qPick.length < cur.slots) ui.qPick.push(d.ysQCard);
      ui.qFeedback = null; render(); return true;
    }
    return false;
  }
  function submitPuzzle(run, def) {
    var cardlessQ = def.puzzles.filter(function (q) { return q.id === ui.q; }).map(function (q) { return q.question; })[0] || "";
    var r = Core.answerPuzzle(run, ui.q, ui.qPick.slice());
    if (!r.ok) { render(); return; }
    ui.qPick = [];
    if (r.hit) {
      ui.qFeedback = null; save();
      var gain = r.gives.map(function (c) {
        var info = Core.cardInfo(def, c);
        return { who: null, text: t(info && info.kind === "inference" ? "ys_q_gain" : "ys_q_gain_card", { name: cardName(def, c) }) };
      });
      playLines((r.lines || []).concat(gain), function () { ui.screen = "notes"; render(); }, "", false, true, t("ys_log_puzzle", { q: cardlessQ }));
      return;
    }
    ui.qFeedback = r.miss || { who: null, text: t("ys_q_miss") };
    done();
  }

  // ===== 推理板／指認 =====
  var SLOT_KEYS = ["who", "what", "how", "why"];
  function cardName(def, id) { var i = id && Core.cardInfo(def, id); return i ? i.name : ""; }
  function whoName(def, who) {   // who 可能是人物 id 或卡片 id；都不是就不顯示，絕不外露 id
    if (!who) return "";
    return personName(who, def) || cardName(def, who);
  }
  function slotHtml(def, run, slot, label) {
    var id = run.board[slot];
    return '<button type="button" class="ys-btn ys-slot' + (id ? " ys-filled" : "") + '" data-ys-slot="' + slot + '"><span class="ys-slot-label">' + esc(label) + "</span>" +
      '<b class="ys-slot-card">' + esc(id ? cardName(def, id) : "＋") + "</b></button>";
  }
  // 推理板、指認共用。缺關鍵的卡時怎麼填都過不了：時辰用完就直接提示重新調查；時辰還有剩，提交錯過一次才提示回去調查（不先爆雷）
  function boardShortHtml(run) {
    if (run.phase === "board" && run.hours > 0 && !run.submits) return "";
    if (!Core.boardShort(run)) return "";
    return '<p id="ys-board-short" class="ys-note ys-board-short">' + esc(t(!(run.hours > 0) ? (canExtend(run) ? "ys_board_short_extend" : "ys_board_short_out") : run.phase === "accuse" ? "ys_accuse_short_back" : "ys_board_short_back")) + "</p>";
  }
  function screenBoard() {
    var run = curRun(), def = curDef();
    if (!run || !def || run.phase === "done") { ui.screen = "title"; return screenTitle(); }
    if (run.phase === "accuse") return screenAccuse(run, def);
    var h = '<div id="ys-board" class="ys-panel">' + (ui.boardFeedback ? '<p id="ys-board-feedback" class="ys-spot-text">' + esc(ui.boardFeedback) + "</p>" : "") + boardShortHtml(run) + '<div class="ys-slots">';
    SLOT_KEYS.forEach(function (k) { h += slotHtml(def, run, k, t("ys_slot_" + k)); });
    if (def.deep) h += slotHtml(def, run, "deep", def.deep.label + " " + t("ys_deep_hint"));
    h += '</div><h3 class="ys-sub">' + esc(t("ys_cards")) + '</h3><div class="ys-tabs">';
    run.cards.forEach(function (c) {
      var used = SLOT_KEYS.concat(["deep"]).some(function (k) { return run.board[k] === c; });
      h += '<button type="button" class="ys-btn ys-board-card' + (ui.selCard === c ? " ys-selected" : "") + (used ? " ys-used" : "") + '" data-ys-board-card="' + esc(c) + '">' + esc(cardName(def, c)) + "</button>";
    });
    var side = '<button type="button" class="ys-btn ys-btn-main" id="ys-submit">' + esc(t("ys_submit")) + "</button>" +
      (run.phase === "board" && run.hours > 0 ? smallBtn("ys-board-back", "ys_board_back") : "") +
      (canExtend(run) ? smallBtn("ys-extend", "ys_extend_btn") : "") +
      notesBtn(run, def) + smallBtn("ys-restart", "ys_restart", false, true) + smallBtn("ys-back-title", "ys_back_title", false, true);
    return workHtml({ kind: "board", run: run, hud: hoursBar(run), face: maomaoFace(["think"]), over: h + "</div></div>", side: side });
  }
  function screenAccuse(run, def) {
    var r = Core.currentRebuttal(run), who = r ? whoName(def, r.who) : "";
    var h = '<div id="ys-accuse" class="ys-panel"><h2 class="ys-sub">' + esc(t("ys_accuse")) + '</h2>' + boardShortHtml(run) + '<p id="ys-accuse-claim" class="ys-spot-text">' +
      (who ? "<b>" + esc(who) + "</b>　" : "") + esc(r ? r.claim : "") + '</p><p id="ys-trust" class="ys-note">' + esc(t("ys_trust", { n: run.trust })) +
      '</p><p id="ys-accuse-reply" class="ys-note">' + esc(ui.accuseReply) + '</p><h3 class="ys-sub">' + esc(t("ys_present")) + '</h3><div class="ys-tabs">';
    var mk = Core.accuseMarks(run);   // 信任全失過一次：之前出示錯的打 ✕（仍可選）、出示對的打 ○
    run.cards.forEach(function (c) {
      var x = mk.crossed.indexOf(c) >= 0, o = mk.circled === c;
      h += '<button type="button" class="ys-btn ys-board-card' + (x ? " ys-q-crossed" : "") + (o ? " ys-a-hit" : "") + '" data-ys-present="' + esc(c) + '"' +
        (x ? ' aria-label="' + esc(t("ys_q_crossed", { name: cardName(def, c) })) + '"' : o ? ' aria-label="' + esc(t("ys_a_hit", { name: cardName(def, c) })) + '"' : "") + ">" +
        (x ? '<span class="ys-q-x" aria-hidden="true">✕</span>' : o ? '<span class="ys-a-o" aria-hidden="true">○</span>' : "") + esc(cardName(def, c)) + "</button>";
    });
    h += "</div>";
    if (def.deep) {
      h += '<h3 class="ys-sub">' + esc(def.deep.label) + ' <small class="ys-small">' + esc(t("ys_deep_hint")) + '</small></h3><div class="ys-tabs">';
      def.deep.options.forEach(function (o) {
        if (run.cards.indexOf(o.card) < 0) return;
        h += '<button type="button" class="ys-btn ys-board-card' + (run.board.deep === o.card ? " ys-selected" : "") + '" data-ys-deep-pick="' + esc(o.card) + '">' + esc(cardName(def, o.card)) + "</button>";
      });
      h += '<button type="button" class="ys-btn ys-btn-quiet' + (run.board.deep ? "" : " ys-selected") + '" data-ys-deep-pick="">' + esc(t("ys_deep_none")) + "</button></div>";
    }
    // 正在反駁的人站在台上（who 可能是人物卡，就從卡名認人）
    var face = r ? portraitOf(personName(r.who, def) ? r.who : personIn(who, def), def) : "";
    return workHtml({ kind: "accuse", run: run, hud: hoursBar(run), face: face || maomaoFace(["sharp"]), over: h + "</div>",
      side: (run.hours > 0 && Core.boardShort(run) ? smallBtn("ys-board-back", "ys_board_back") : "") +   // 缺反駁的卡：不讓玩家卡在指認
        smallBtn("ys-restart", "ys_restart", false, true) + smallBtn("ys-back-title", "ys_back_title", false, true) });
  }
  function boardClick(d, run, def) {
    if (!run || !def) return false;
    if (d.ysBoardCard !== undefined) { ui.selCard = ui.selCard === d.ysBoardCard ? null : d.ysBoardCard; render(); return true; }
    if (d.ysSlot) {
      if (ui.selCard && run.cards.indexOf(ui.selCard) >= 0) {
        if (d.ysSlot !== "deep") SLOT_KEYS.forEach(function (k) { if (k !== d.ysSlot && run.board[k] === ui.selCard) Core.placeCard(run, k, null); });
        Core.placeCard(run, d.ysSlot, ui.selCard); ui.selCard = null;
      } else Core.placeCard(run, d.ysSlot, null);
      done(); return true;
    }
    if (d.ysDeepPick !== undefined) { Core.placeCard(run, "deep", d.ysDeepPick || null); done(); return true; }
    if (d.ysPresent) {
      var r = Core.currentRebuttal(run), res = Core.present(run, d.ysPresent);
      if (!res.ok) return true;
      if (res.hit && r) {
        var rw = { who: personName(r.who, def) ? r.who : null, name: whoName(def, r.who) };
        logAdd(run, t("ys_log_accuse"), [{ who: rw.who, name: rw.name, text: r.claim }, { who: "maomao", text: t("ys_log_shown", { card: cardName(def, d.ysPresent) }) }]
          .concat(res.reply ? [{ who: rw.who, name: rw.name, text: res.reply }] : []));
      }
      if (res.hit) {
        ui.accuseReply = res.reply || "";
        if (res.done) {
          save();
          startEnding(res.reply ? [{ who: r && personName(r.who, def) ? r.who : null, name: r ? whoName(def, r.who) : "", text: res.reply }] : []);
          return true;
        }
      } else ui.accuseReply = t(res.reset ? "ys_accuse_reset" : "ys_present_miss");
      done(); showResult("ys-accuse-claim"); return true;
    }
    return false;
  }

  // ===== 結案 =====
  function startEnding(prefix) {
    var def = curDef(), run = curRun(); if (!def || !run) return;
    var st = def.story || {}, opt = Core.deepOption(def, run);
    var lines = (prefix || []).concat(st.truth || [], opt ? opt.monologue || [] : [], st.outro || [], def.monologue || []);
    ui.ending = { rating: null };
    playLines(lines, finishEnding, "", false, true, t("ys_log_ending"));   // caseBg：從標題、今日畫面接著播時也要用案件場景（qa 2026-12-22）
  }
  function finishEnding() {
    var run = curRun();
    if (!run || run.phase !== "done" || !ui.ending || ui.ending.rating) return;   // 只結算一次
    var res = Core.finish(state, run);
    if (res.error) return;
    ui.ending.rating = res.rating; ui.ending.bounty = res.bounty; ui.ending.herbs = res.herbs || [];
    ui.screen = "ending"; done();
  }
  function screenEnding() {
    if (!ui.ending || !ui.ending.rating) { ui.screen = "title"; return screenTitle(); }
    return '<div class="ys-head"><h2 class="ys-title">' + esc(curDef() ? curDef().title : "") + '</h2></div><p id="ys-rating" class="ys-rating">' +
      esc(t("ys_rating", { r: ui.ending.rating })) + "</p>" +
      (ui.ending.bounty ? '<p id="ys-bounty" class="ys-day-note">' + esc(t("ys_bounty", { n: ui.ending.bounty, money: state.money || 0 })) + "</p>" : "") +
      (ui.ending.herbs.length ? '<p class="ys-note">' + esc(t("ys_book_got")) + '</p><div id="ys-ending-herbs" class="ys-row">' + ui.ending.herbs.map(function (id) {
        return '<button type="button" class="ys-btn" data-ys-sheet="book" data-ys-herb-page="' + esc(id) + '">' + esc(t("ys_book_page", { name: herbName(id) })) + "</button>";
      }).join("") + "</div>" : "") + '<div class="ys-row"><button type="button" class="ys-btn ys-btn-main" id="ys-ending-back">' + esc(t("ys_ending_back")) + "</button></div>";
  }

  // ===== 獨語帖／人物圖鑑 =====
  function linesHtml(lines, def) {
    return (lines || []).map(function (ln) {
      var who = ln.name || personName(ln.who, def);
      return '<p class="ys-line">' + (who ? '<span class="ys-who">' + esc(who) + "</span>　" : "") + esc(ln.text) + "</p>";
    }).join("");
  }
  function screenJournal() {
    return '<h2 class="ys-sub">' + esc(t("ys_journal")) + "</h2>" + journalHtml() + '<div class="ys-row"><button type="button" class="ys-btn" id="ys-journal-close">' + esc(t("ys_close")) + "</button></div>";
  }
  function journalHtml() {
    var h = '<div id="ys-journal">', any = false;
    Core.CASE_ORDER.forEach(function (cid) {
      var def = Core.getCase(cid); if (!def) return;
      var body = "";
      Object.keys(state.monologues).forEach(function (k) {
        if (k.indexOf(cid + ":") !== 0) return;
        var sub = k.slice(cid.length + 1), lines = null;
        if (sub === "main") lines = def.monologue;
        else if (def.deep) {
          if (sub === "none") lines = def.deep.none;
          else def.deep.options.forEach(function (o) { if (o.key === sub) lines = o.monologue; });
        }
        if (lines && lines.length) body += '<div class="ys-mono">' + linesHtml(lines, def) + "</div>";
      });
      if (body) { any = true; h += '<h3 class="ys-sub">' + esc(def.title) + "</h3>" + body; }
    });
    // 幕間：卷頭、卷尾、終章一組，收集時想起的事一組
    [["ys_scene_story", false], ["ys_scene_collect", true]].forEach(function (g) {
      var body = Scenes.list().filter(function (s) { return (s.kind === "collect") === g[1] && Scenes.seen(state, s.id); }).map(function (s) {
        return '<details class="ys-mono ys-log-blk" data-ys-scene="' + esc(s.id) + '"><summary>' + esc(s.title) + "</summary>" + linesHtml(s.lines) + "</details>";
      }).join("");
      if (body) { any = true; h += '<h3 class="ys-sub">' + esc(t(g[0])) + "</h3>" + body; }
    });
    if (!any) h += '<p class="ys-note">' + esc(t("ys_journal_empty")) + "</p>";
    return h + "</div>";
  }
  function screenCast() {
    return '<h2 class="ys-sub">' + esc(t("ys_cast")) + "</h2>" + castHtml() + '<div class="ys-row"><button type="button" class="ys-btn" id="ys-cast-close">' + esc(t("ys_close")) + "</button></div>";
  }
  function castHtml() {
    var h = '<div id="ys-cast" class="ys-cast">';
    Cast.list().forEach(function (c) {
      if (!state.castSeen[c.id]) { h += '<div class="ys-cast-item ys-silhouette"><b>' + esc(t("ys_unknown")) + "</b></div>"; return; }
      h += '<div class="ys-cast-item' + (portraitOf(c.id) ? " ys-cast-face" : "") + '">' + portraitHtml(portraitOf(c.id), "ys-portrait-cast") +
        '<b>' + esc(c.name) + '</b> <small class="ys-small">' + esc(c.role) + '</small><p class="ys-note">' + esc(c.desc) + "</p>";
      (c.notes || []).forEach(function (n) {
        if (n.after == null || (state.cases[n.after] && state.cases[n.after].cleared)) h += '<p class="ys-note ys-cast-note">' + esc(n.text) + "</p>";
      });
      if (!Bonds.quests(c.id).length && Core.trustOf(state, c.id) > 0) h += '<p class="ys-note ys-trust">' + esc(trustMarks(c.id)) + "</p>";
      if (Bonds.quests(c.id).length) {   // M4：信賴、支線進度、進行中的提示
        var pr = Bonds.progress(state, c.id), oq = Bonds.openQuest(state, c.id);
        h += '<p class="ys-note ys-trust">' + esc(trustMarks(c.id)) + "　" +
          esc(pr.done >= pr.total ? t("ys_cast_quest_all_done") : t("ys_cast_quest_progress", pr)) + "</p>";
        if (oq) h += '<p class="ys-note ys-cast-quest">' + esc(t("ys_quest_open", { title: oq.title, hint: oq.hint })) + "</p>";
      }
      Bonds.pages(state, c.id).forEach(function (pg) {   // M4：解鎖的人物頁
        h += '<div class="ys-cast-page" data-ys-page="' + esc(pg.id) + '"><b>' + esc(pg.title) + "</b>" +
          pg.text.split("\n").map(function (ln) { return '<p class="ys-note">' + esc(ln) + "</p>"; }).join("") + "</div>";
      });
      h += "</div>";
    });
    return h + "</div>";
  }
  // ===== 工作台（鑑定／試藥／調藥）=====
  var Herbs = window.PriTestYakushiHerbs;
  function herbName(id) { var h = Herbs && Herbs.get(id); return h ? h.name : id; }
  // 鑑定：有「藥材」的證物；試藥：另外加上劇本寫了專屬【試藥】結果的證物（Core.testable）
  function evidenceList() {
    var run = curRun(), def = curDef(), out = [], forTest = ui.lab === "test";
    if (!run || !def) return out;
    run.cards.forEach(function (c) {
      var d = def.cards[c];
      if (d && d.kind === "evidence" && (d.herb || (forTest && Core.testable(def, c)))) out.push(c);
    });
    return out;
  }
  function labEvidence() {
    var list = evidenceList();
    if (list.indexOf(ui.evidence) < 0) ui.evidence = list[0] || null;
    return ui.evidence;
  }
  function checkedTags(ev) {
    var run = curRun(), off = ui.tagsOff[ev] || [];
    return Core.evidenceTags(run, ev).filter(function (x) { return off.indexOf(x) < 0; });
  }
  function evidencePicker() {
    var def = curDef(), cur = labEvidence(), list = evidenceList();
    if (!list.length) return '<p class="ys-note">' + esc(t("ys_no_evidence")) + "</p>";
    var h = '<h3 class="ys-sub">' + esc(t("ys_pick_evidence")) + '</h3><div class="ys-tabs">';
    list.forEach(function (id) {
      h += '<button type="button" class="ys-tab' + (id === cur ? " ys-on" : "") + '" data-ys-evidence="' + esc(id) + '">' + esc(def.cards[id].name) + "</button>";
    });
    return h + "</div>";
  }
  function labIdentify() {
    var run = curRun(), ev = labEvidence(), h = evidencePicker();
    if (!ev) return h;
    var tags = Core.evidenceTags(run, ev), on = checkedTags(ev);
    if (run.identified[ev]) h += '<p id="ys-identified" class="ys-note">' + herbMini(run.identified[ev], true) + esc(t("ys_identified", { name: herbName(run.identified[ev]) })) + '</p><div class="ys-row"><button type="button" class="ys-btn" data-ys-sheet="book" data-ys-herb-page="' + esc(run.identified[ev]) + '">' + esc(t("ys_book_page", { name: herbName(run.identified[ev]) })) + "</button></div>";
    h += '<h3 class="ys-sub">' + esc(t("ys_tags")) + '</h3><div class="ys-tags">';
    tags.forEach(function (tg) {
      var c = on.indexOf(tg) >= 0;
      h += '<button type="button" class="ys-chip' + (c ? " ys-on" : "") + '" aria-pressed="' + c + '" data-ys-tag="' + esc(tg) + '">' + esc(tagText(tg)) + "</button>";
    });
    var cands = Core.candidates(on);
    h += '</div><h3 class="ys-sub">' + esc(t("ys_candidates", { n: cands.length })) + "</h3>";
    var g = cands.length ? cands[0].group : null;
    if (cands.length >= 2 && g && cands.every(function (x) { return x.group === g; })) h += '<p class="ys-note ys-lookalike">' + esc(t("ys_lookalike")) + "</p>";
    h += '<div class="ys-tabs">';
    cands.forEach(function (x) {
      h += '<button type="button" class="ys-tab' + (ui.pickHerb === x.id ? " ys-on" : "") + '" data-ys-herb="' + esc(x.id) + '">' + esc(x.name) + "</button>";
    });
    h += "</div>";
    var pick = cands.filter(function (x) { return x.id === ui.pickHerb; })[0];
    h += '<div class="ys-row">' + (pick ? '<button type="button" class="ys-btn" id="ys-pick-book" data-ys-sheet="book" data-ys-herb-page="' + esc(pick.id) + '">' + esc(t("ys_pick_book", { name: pick.name })) + "</button>" : "") +
      '<button type="button" class="ys-btn ys-btn-main" id="ys-identify-confirm"' + (ui.pickHerb && cands.some(function (x) { return x.id === ui.pickHerb; }) ? "" : " disabled") + ">" + esc(t("ys_identify")) + "</button></div>";
    return h;
  }
  function labTest() {
    var run = curRun(), ev = labEvidence(), h = evidencePicker();
    if (!ev) return h;
    h += '<div class="ys-tabs">';
    Herbs.METHODS.forEach(function (m) {
      h += '<button type="button" class="ys-btn' + ((ev + "|" + m) in run.tested ? " ys-done" : "") + '" data-ys-test="' + esc(m) + '">' + esc(t("ys_m_" + m)) + "</button>";
    });
    h += '</div><div id="ys-test-result" class="ys-spot-text">';
    var tr = ui.testResult;
    if (tr && tr.ev === ev) {
      h += esc(tr.text == null ? t("ys_no_reaction") : tr.text);
      if (tr.collapsed) h += "<br><b>" + esc(t("ys_collapse")) + "</b>";
    }
    return h + "</div>";
  }
  // 病人的說明：最後一段是好轉後的樣子，前面是症狀與配藥的線索（2026-12-23 起才顯示出來）
  function patientText(p) {
    var ps = String(p.text || "").split("\n").filter(function (x) { return x.trim(); });
    return { before: ps.length > 1 ? ps.slice(0, -1) : ps, after: ps.length > 1 ? ps[ps.length - 1] : "" };
  }
  function labRemedy() {
    if (!ui.patient && (curDef().patients || []).length === 1) ui.patient = curDef().patients[0].id;   // 只有一位就不用選
    var run = curRun(), def = curDef(), h = '<h3 class="ys-sub">' + esc(t("ys_patients")) + '</h3><div class="ys-tabs">';
    (def.patients || []).forEach(function (p) {
      var st = run.patients[p.id] || { level: 0 };
      var note = st.cured ? t("ys_patient_cured") : st.lost ? t("ys_patient_lost") : t("ys_patient_state", { lv: st.level });
      h += '<button type="button" class="ys-tab' + (ui.patient === p.id ? " ys-on" : "") + '" data-ys-patient="' + esc(p.id) + '">' + esc(p.name) +
        ' <small class="ys-small">' + esc(note) + "</small></button>";
    });
    h += "</div>";
    (def.patients || []).forEach(function (p) {
      if (p.id !== ui.patient) return;
      var tx = patientText(p), st = run.patients[p.id] || {};
      h += '<div id="ys-patient-text" class="ys-spot-text">' + (st.cured && tx.after ? [tx.after] : tx.before).map(function (x) { return "<p>" + esc(x) + "</p>"; }).join("") + "</div>";
    });
    h += '<h3 class="ys-sub">' + esc(t("ys_medbox")) + '</h3><div class="ys-tags">';
    Core.remedyBox(state, run).forEach(function (id) {   // M5：日曆模式也能用自己藥箱裡的藥材
      var c = ui.meds.indexOf(id) >= 0;
      h += '<button type="button" class="ys-chip' + (c ? " ys-on" : "") + '" aria-pressed="' + c + '" data-ys-med="' + esc(id) + '">' + herbMini(id, true) + esc(herbName(id)) + "</button>";
    });
    var st2 = ui.patient && run.patients[ui.patient], can = st2 && !st2.cured && !st2.lost && ui.meds.length >= 1;
    h += '</div><div class="ys-row"><button type="button" class="ys-btn ys-btn-main" id="ys-remedy-give"' + (can ? "" : " disabled") + ">" + esc(t("ys_remedy_give")) + "</button></div>" +
      '<p id="ys-remedy-result" class="ys-spot-text">' + esc(ui.remedyResult || "") + "</p>" +
      '<p class="ys-disclaimer">' + esc(t("ys_disclaimer")) + "</p>";
    return h;
  }
  function screenLab() {
    var run = curRun();
    if (!run) { ui.screen = "title"; return screenTitle(); }
    var h = '<div class="ys-panel"><div class="ys-tabs">', face = "";
    ["identify", "test", "remedy"].forEach(function (k) {
      h += '<button type="button" class="ys-tab' + (ui.lab === k ? " ys-on" : "") + '" data-ys-lab="' + k + '">' + esc(t("ys_lab_" + k)) + "</button>";
    });
    h += '</div><div id="ys-lab">' + (ui.lab === "test" ? labTest() : ui.lab === "remedy" ? labRemedy() : labIdentify()) +
      "</div></div>";
    // 調藥時選了病人：病人的立繪站在台上（認不出是誰就是卯卯）
    if (ui.lab === "remedy" && ui.patient) (curDef().patients || []).forEach(function (p) {
      var id = p.id === ui.patient ? personIn(p.name, curDef()) : "", ps = run.patients[p.id] || {};
      if (id) face = portraitOf(id, curDef(), ps.cured ? [] : ["sick"]);
    });
    return workHtml({ kind: "lab", run: run, hud: hoursBar(run), face: face || maomaoFace(["think"]), over: h,
      side: smallBtn("ys-lab-close", "ys_close"), keep: "lab:" + ui.lab });
  }

  // ===== 藥材圖鑑 =====
  function groupName(g) {
    if (!g) return "";
    var k = "ys_group_" + g, v = t(k);
    return v && v !== k ? v : "";   // 沒有名稱就不顯示，絕不外露群組 id
  }
  // 2026-12-23：基礎知識（特徵、症狀、辨別、藥性、用途）一開始就查得到——卯卯本來就知道。
  // 親手驗過、看過標本的（state.herbsSeen）才多出試藥的紀錄
  function tagText(x) { return x.indexOf("onset:") === 0 ? t("ys_onset", { t: t("ys_onset_" + x.slice(6)) }) : x; }
  function bookHerbs() { var q = (ui.bookQ || "").trim(); return q ? Herbs.search(q) : Herbs.byCat(ui.bookCat); }
  // 圖卡（2026-12-27）：有插圖用插圖，沒有用內建小圖；還沒驗過的只有剪影
  function herbFig(id, cls, clear) {
    return '<span class="ys-herb-fig' + (cls || "") + (clear || state.herbsSeen[id] === true ? "" : " ys-herb-dim") + '">' +
      (Art.herbs.indexOf(id) >= 0 ? '<img src="' + ART_BASE + "herbs/" + esc(id) + '.webp" alt="" loading="lazy" decoding="async">' : HerbArt.svg(id)) + "</span>";
  }
  // 名字旁邊的小圖（2026-12-27）。clear：已經拿在手上的，不用剪影；方劑（fm_）有圖才顯示
  function herbMini(id, clear) { return Herbs.get(id) ? herbFig(id, " ys-herb-mini", clear) : figOf("formulas", id, " ys-herb-mini"); }
  // 方劑、風物的小圖（images/yakushi/formulas、customs）：有圖才顯示
  function figOf(kind, id, cls) {
    return Art[kind].indexOf(id) < 0 ? "" : '<span class="ys-herb-fig' + (cls || "") + '"><img src="' + ART_BASE + kind + "/" + esc(id) + '.webp" alt="" loading="lazy" decoding="async"></span>';
  }
  function bookList() {
    var herbs = bookHerbs(), h = "";
    if (!herbs.length) return '<p class="ys-note">' + esc(t("ys_book_nohit")) + "</p>";
    herbs.forEach(function (x) {
      h += '<button type="button" class="ys-btn ys-book-item' + (ui.bookHerb === x.id ? " ys-on" : "") + '" aria-pressed="' + (ui.bookHerb === x.id) + '" data-ys-book-herb="' + esc(x.id) + '">' + herbFig(x.id) +
        "<span>" + esc(x.name) + "</span>" + (isUnread(x.id) ? ' <small class="ys-dot">' + esc(t("ys_book_new")) + "</small>" : state.herbsSeen[x.id] === true ? ' <small class="ys-small ys-seen">' + esc(t("ys_book_seen")) + "</small>" : "") + "</button>";
    });
    return h;
  }
  function bookDetail() {
    var x = ui.bookHerb && Herbs.get(ui.bookHerb), b = x && Basics.basics(x.id);
    if (!x) return "";
    var notes = herbNotes(x.id), fresh = isUnread(x.id);
    if (fresh) { state.bookRead[x.id] = notes.length; save(); }   // 翻到這一頁就算讀過
    function row(k, v) { return v ? '<dt>' + esc(t(k)) + "</dt><dd>" + esc(v) + "</dd>" : ""; }
    var tr = x.traits || {}, like = x.group ? Herbs.byGroup(x.group).filter(function (m) { return m.id !== x.id; }) : [];
    var h = '<div class="ys-row ys-book-turn"><button type="button" class="ys-btn" data-ys-book-turn="-1">' + esc(t("ys_book_prev")) + '</button><button type="button" class="ys-btn" data-ys-book-turn="1">' + esc(t("ys_book_next")) + "</button></div>" +
      herbFig(x.id, " ys-herb-big") + '<h3 class="ys-sub">' + esc(x.name) + ' <small class="ys-small ys-danger-' + x.danger + '">' + esc(t("ys_danger_" + x.danger)) + "</small></h3>";
    if (x.alias && x.alias.length) h += '<p class="ys-note">' + esc(t("ys_book_alias")) + "：" + esc(x.alias.join("、")) + "</p>";
    if (notes.length) h += '<div id="ys-book-note" class="ys-book-note"><b>' + esc(t("ys_book_note")) + "</b>" + (fresh ? ' <small class="ys-dot">' + esc(t("ys_book_new")) + "</small>" : "") +
      notes.map(function (n) { return "<p>" + esc(n) + "</p>"; }).join("") + "</div>";
    h += '<dl class="ys-herb-facts">' + row("ys_trait_form", (tr.form || []).join("、")) + row("ys_trait_smell", (tr.smell || []).join("、")) + row("ys_trait_taste", (tr.taste || []).join("、")) +
      row("ys_trait_symptom", (tr.symptom || []).join("、")) + row("ys_trait_onset", tr.onset ? t("ys_onset_" + tr.onset) : "") +
      row("ys_book_nature", b && b.nature) + row("ys_book_use", b && b.use) + row("ys_book_distinguish", x.distinguish) + "</dl>";
    if (like.length) {
      h += '<p class="ys-note">' + esc(t("ys_book_like", { group: groupName(x.group) })) + '</p><div class="ys-tabs">';
      like.forEach(function (m) { h += '<button type="button" class="ys-tab" data-ys-book-herb="' + esc(m.id) + '">' + herbMini(m.id) + esc(m.name) + "</button>"; });
      h += "</div>";
    }
    if (x.lore) h += '<p class="ys-line">' + esc(x.lore) + "</p>";
    if (state.herbsSeen[x.id] !== true) return h + '<p class="ys-note">' + esc(t("ys_book_unseen")) + "</p>";
    h += '<h3 class="ys-sub">' + esc(t("ys_book_tests")) + '</h3><ul id="ys-book-tests" class="ys-cards">';
    Herbs.METHODS.forEach(function (m) {
      if (x.tests && x.tests[m]) h += '<li class="ys-card"><span class="ys-card-kind">' + esc(t("ys_m_" + m)) + '</span><span class="ys-card-text">' + esc(x.tests[m]) + "</span></li>";
    });
    return h + "</ul>";
  }
  // 先畫說明再畫圖卡：翻到這一頁就算讀過，圖卡上的「新」要跟著消掉。說明放在圖卡上面，點了不用往下找
  function bookPages() {
    var dt = bookDetail();
    return '<div id="ys-book-detail">' + dt + '</div><div id="ys-book-list" class="ys-book-list">' + bookList() + "</div>";
  }
  function sheetBook() {
    var h = '<div class="ys-tabs">';
    Herbs.CATS.forEach(function (c) {
      h += '<button type="button" class="ys-tab' + (ui.bookCat === c && !ui.bookQ ? " ys-on" : "") + '" data-ys-cat="' + c + '">' + esc(t("ys_cat_" + c)) + "</button>";
    });
    return h + '</div><input type="search" id="ys-book-search" class="ys-input" aria-label="' + esc(t("ys_search")) + '" placeholder="' + esc(t("ys_search")) + '" value="' + esc(ui.bookQ) + '">' +
      bookPages() +
      '<p class="ys-disclaimer">' + esc(t("ys_disclaimer")) + "</p>";
  }

  var SCREENS = { title: screenTitle, story: screenStory, investigate: screenInvestigate, board: screenBoard, lab: screenLab,
    ending: screenEnding, journal: screenJournal, cast: screenCast, notes: screenNotes, day: screenDay, chore: screenChore, event: screenEvent,
    satchel: screenSatchel, brew: screenBrew, codex: screenCodex };

  // 閱讀類畫面整頁包成一張紙（readHtml）；其他畫面自己用 playHtml／workHtml／ys-stage。
  // 畫面函式可能中途改回標題（例：沒有進行中的案件），所以看產生出來的 HTML 而不是 ui.screen
  function framed(html) { return /^<div[^>]* class="(ys-play|ys-scene ys-stage)/.test(html) ? html : readHtml(html); }
  // ===== 背景音樂（2026-12-26）=====
  // 在宮中、而且劇本會出現玄氏 → golden；其他（標題、宮外、沒有玄氏的劇本）→ jade。
  // 辦案中看案件的「登場」；地圖與日常劇情看進行中的案件，或正在播的劇情裡有沒有玄氏
  function hasXuanshi(def) { return !!def && (def.cast || []).indexOf("xuanshi") >= 0; }
  function bgmTrack() {
    var s = ui.screen === "story" ? ui.story : null;
    if (s ? s.caseBg : ["investigate", "board", "lab", "notes", "ending"].indexOf(ui.screen) >= 0) {
      return Bgm.pick(!!ui.caseId && Bgm.caseInPalace(ui.caseId), hasXuanshi(curDef()));
    }
    if (!s && ["day", "chore", "event", "satchel", "brew"].indexOf(ui.screen) < 0) return Bgm.pick(false, false);
    var here = s && s.lines.some(function (ln) { return ln.who === "xuanshi"; });
    if (s && s.stage) return Bgm.pick(MapR.areaOf(sceneStage(s).place) === MapR.homeArea(), here);
    return Bgm.pick(!MapR.isOut(state), here || hasXuanshi(state.active && Core.getCase(state.active)));
  }
  function render() {
    if (!appEl) return;
    closeAsk(); closeSheet();
    Core.syncTime(state);   // 日期顯示不落後（M3a）
    var run = curRun();
    // 調查中時辰用完 → 還缺關鍵線索又有路可查就追加時辰（卯卯自言自語）；不然先顯示一句再切推理板
    if ((ui.screen === "investigate" || ui.screen === "lab") && run && run.phase === "board") {
      if (run.hours === 0 && !ui.hoursOutShown && extendIfShort(run)) return;
      if (run.hours === 0 && !ui.hoursOutShown) {
        ui.hoursOutShown = true;
        playLines([{ who: null, text: t("ys_hours_out") }], function () { ui.screen = "board"; render(); }, "", false, true, false);
        return;
      }
      ui.screen = "board";
    }
    // 小劇場：條件成立就先播，播完回到原本的畫面
    if ((ui.screen === "investigate" || ui.screen === "board" || ui.screen === "lab" || ui.screen === "notes") && run) {
      var due = Core.takeSkits(run);
      if (due.length) {
        var back = ui.screen;
        save();
        playSkits(due, function () { ui.screen = back; render(); });
        return;
      }
    }
    // 餘韻（M5e）：結案隔天起，進今日畫面時先播
    if (ui.screen === "day") {
      var aft = Core.takeAftermath(state);
      if (aft.length) {
        Scenes.hold(state);   // 幕間不要緊接著餘韻播
        save();
        // 一案一段，各自有標題（qa 2026-12-17）。先從佇列拿出再播：播到一半關掉就不重播（信賴在結案時已給）
        var playAft = function (list) {
          if (!list.length) { ui.screen = "day"; render(); return; }
          var a = list[0];
          playLines(a.lines.concat(a.gives.map(function (g) { return { who: null, text: giveLine({ kind: "trust", who: g.who, n: g.n, total: g.total }) }; }),
            a.extras.map(function (g) { return { who: null, text: giveLine(g) }; })),
            function () { playAft(list.slice(1)); }, t("ys_aftermath", { title: a.title }));
        };
        playAft(aft);
        return;
      }
      // 幕間（2026-12-28）：先記成看過再播，播到一半關掉就到獨語帖看
      var sc = Scenes.take(state);
      if (sc.missed) ui.dayNote = (ui.dayNote ? ui.dayNote + " " : "") + t("ys_scene_missed", { n: sc.missed });
      if (sc.missed || sc.scene) save();
      if (sc.scene) {
        playLines(sc.scene.lines.concat(sc.gives.map(function (g) { return { who: null, text: giveLine(g) }; })),
          function () { ui.screen = "day"; render(); }, sc.scene.title, true, false, undefined, { place: sc.scene.place, light: sc.scene.light });
        return;
      }
    }
    var html;
    try { html = framed((SCREENS[ui.screen] || screenTitle)()); } catch (e) {
      if (window.console && console.warn) console.warn("yakushi render failed", e);
      ui.screen = "title"; ui.story = null; ui.event = null; html = framed(screenTitle());
    }
    // 重繪會換掉面板：同一個面板（data-ys-keep 相同）重繪後捲回原來的位置
    var over = appEl.querySelector(".ys-over"), keep = over && over.getAttribute("data-ys-keep"), top = over ? over.scrollTop : 0;
    // 橫向時捲的是裡面的面板（.ys-over > .ys-panel），直向是整頁：兩層都記（qa 2026-12-22）
    var inner = over && over.querySelector(".ys-panel"), innerTop = inner ? inner.scrollTop : 0;
    appEl.innerHTML = html;
    over = appEl.querySelector(".ys-over");
    if (over && keep !== null && over.getAttribute("data-ys-keep") === keep) {
      over.scrollTop = top;
      inner = over.querySelector(".ys-panel");
      if (inner && innerTop) inner.scrollTop = innerTop;
    }
    else {   // 換了面板：直向時面板接在場景下面，捲過頭就回到場景，才看得到新內容
      var area = appEl.querySelector(".ys-area, .ys-stage, .ys-play");
      if (area && area.scrollIntoView && area.getBoundingClientRect().top < 0) area.scrollIntoView({ block: "start" });
    }
    if (ui.screen === "day") animateTokens();
    syncCoach();
    Bgm.play(bgmTrack());
    Cutout.apply(appEl);
  }

  // ===== 操作 =====
  function spotTextOf(spotId) {
    var def = curDef(), out = "";
    if (def) def.places.forEach(function (p) { p.spots.forEach(function (sp) { if (sp.id === spotId) out = sp.text; }); });
    return out;
  }
  function resetLabUi() {
    ui.lab = "identify"; ui.evidence = null; ui.tagsOff = {}; ui.pickHerb = null; ui.testResult = null;
    ui.patient = null; ui.meds = []; ui.remedyResult = "";
  }
  function resetNotesUi() { ui.q = null; ui.qPick = []; ui.qFeedback = null; ui.pressSpot = null; }
  // 捲動位置會保留（render），結果文字在卡片上方時要捲回來，否則按了像沒反應（qa 2026-12-22）
  function showResult(id) {
    var e = document.getElementById(id);
    if (e && e.textContent && e.scrollIntoView) e.scrollIntoView({ block: "nearest" });
  }
  function clearSpot() { ui.spotText = ""; ui.spotId = null; ui.spotGain = ""; ui.pressSpot = null; ui.placesOpen = false; }
  function openCase(id) {
    ui.caseId = id; clearSpot(); ui.cardsOpen = false; ui.hoursOutShown = false;
    resetNotesUi();
    resetLabUi();
    var c = state.cases[id], run = c && c.run;
    ui.selCard = null; ui.boardFeedback = ""; ui.accuseReply = ""; ui.ending = null;
    if (run && run.phase === "done") { startEnding([]); return; }   // 結案中途離開：回來接著播
    if (run && run.phase !== "done") {
      if (extendIfShort(run)) return;   // 時辰用完停在推理板的存檔（或追加前離開）：一樣判斷要不要追加
      ui.hoursOutShown = run.phase !== "investigate";   // 調查中讀檔：之後時辰用完仍要顯示提示
      ui.screen = run.phase === "investigate" ? "investigate" : "board";
      render(); return;
    }
    beginCase(id);
  }
  // 已通關的案件是回顧（不動日曆）；其他走日曆模式（M3a）
  function beginCase(id) {
    var cleared = !!(state.cases[id] && state.cases[id].cleared);
    var run = Core.startCase(state, id, cleared ? null : { world: true });
    if (run.error) return;
    run.log = [];   // 新的進度從頭記；沒有這個欄位的才是舊存檔（runLog 會補）
    save();
    var def = Core.getCase(id);
    playLines((def.story && def.story.intro) || [], function () { ui.screen = "investigate"; done(); }, "", false, true, t("ys_log_intro"));
  }
  // 重新調查此案：清掉這一案的 run，從頭開始（推理板／指認卡住時的出口）
  function restartCase(id) {
    if (!id || !Core.getCase(id)) return;
    showAsk(t("ys_restart_confirm"), function () { restartNow(id); });
  }
  function restartNow(id) {
    var old = state.cases[id] && state.cases[id].run, seen = !!(old && old.hintSeen === true), qx = old && old.qx ? JSON.parse(JSON.stringify(old.qx)) : null,
      acc = old && (old.accuseFails > 0 || old.accuseLost === true) ? { amiss: JSON.parse(JSON.stringify(old.amiss || {})), ahit: JSON.parse(JSON.stringify(old.ahit || {})) } : null;
    ui.caseId = id; clearSpot(); ui.cardsOpen = false; ui.hoursOutShown = false;
    resetNotesUi();
    resetLabUi();
    ui.selCard = null; ui.boardFeedback = ""; ui.accuseReply = ""; ui.ending = null;
    beginCase(id);
    var run = state.cases[id] && state.cases[id].run;   // 重新調查還在同一章：看過提示的「！」標記、疑點劃叉保留到結案
    // 指認的 ✕／○ 也保留（信任全失過才有）；accuseFails 不帶過去（評價照新的一輪算），改用 accuseLost 記住
    if (run && run.phase !== "done" && (seen || qx || acc)) {
      if (seen) run.hintSeen = true; if (qx) run.qx = qx;
      if (acc) { run.amiss = acc.amiss; run.ahit = acc.ahit; run.accuseLost = true; }
      save();
    }
  }
  // 時辰用完、手上的卡還不夠結案、而且還有路可查：問玩家要不要追加 Core.EXTRA_HOURS 時辰（評價會下降）。
  // 每次時辰用完都重新判斷（2026-12-30 使用者指定）。問了就回傳 true；同意才由 doExtend 播自言自語並回到調查。
  // 時辰用完時先問玩家要不要追加（評價會下降，2026-12-30 使用者指定）；不要就進推理板，推理板上還有「追加時辰」鍵。
  function canExtend(run) { return !!run && run.phase === "board" && run.hours === 0 && Hint.canRecover(state, run); }
  function askExtend(run, back) {
    showAsk(t("ys_extend_ask", { n: Core.EXTRA_HOURS }), function () { doExtend(run, back); },
      { yesKey: "ys_extend_yes", noKey: "ys_extend_no", no: function () { ui.screen = "board"; render(); } });
  }
  function extendIfShort(run) {
    if (!canExtend(run)) return false;
    ui.hoursOutShown = true;   // 不要的話之後不再自動問
    askExtend(run, ui.screen === "lab" ? "lab" : "investigate");
    return true;
  }
  function doExtend(run, back) {
    if (!canExtend(run) || !Core.extendTime(run).ok) { render(); return; }
    ui.hoursOutShown = false;   // 回到調查：下次用完再問
    var line = { who: "maomao", text: t("ys_hours_extend_" + (((run.extended || 1) - 1) % 3 + 1), { n: Core.EXTRA_HOURS }) };
    logAdd(run, t("ys_log_hours_extend"), [line]);
    save();
    playLines([line], function () { ui.screen = back; render(); }, "", false, true, false);
  }
  // 工作台行動用掉最後一個時辰：先讓玩家看到結果，再顯示「時辰到了」
  function labLastHour(run, text) {
    if (!run || run.phase !== "board" || run.hours !== 0) return false;
    save();
    var lines = (Array.isArray(text) ? text : [text]).map(function (x) { return { who: null, text: x }; });
    playLines(lines, function () { ui.screen = "lab"; render(); }, "", false, true, false);   // 內容已由呼叫端記進回顧
    return true;
  }

  // data-ys-act 處理器（Task 11、12 在此追加）
  var ACTIONS = {
    "lab-close": function () { ui.screen = "investigate"; render(); }
  };

  function labClick(d, run) {
    if (!run) return false;
    if (d.ysLab) { ui.lab = d.ysLab; ui.remedyResult = ""; render(); return true; }
    if (d.ysEvidence) {
      if (ui.evidence !== d.ysEvidence) { delete ui.tagsOff[d.ysEvidence]; ui.pickHerb = null; ui.testResult = null; }
      ui.evidence = d.ysEvidence; render(); return true;
    }
    if (d.ysTag && ui.evidence) {
      var off = ui.tagsOff[ui.evidence] = ui.tagsOff[ui.evidence] || [], i = off.indexOf(d.ysTag);
      if (i >= 0) off.splice(i, 1); else off.push(d.ysTag);
      render(); return true;
    }
    if (d.ysHerb) { ui.pickHerb = d.ysHerb; render(); return true; }
    if (d.ysTest && ui.evidence) {
      var r = Core.runTest(run, ui.evidence, d.ysTest);
      if (r.ok && !r.repeat) logText(run, testHead(curDef(), ui.evidence, d.ysTest), r.text == null ? t("ys_no_reaction") : r.text);
      ui.testResult = r.ok ? { ev: ui.evidence, text: r.text, collapsed: r.collapsed } : null;
      if (r.ok && !r.repeat && labLastHour(run, [r.text == null ? t("ys_no_reaction") : r.text].concat(r.collapsed ? [t("ys_collapse")] : []))) return true;
      done(); return true;
    }
    if (d.ysPatient) { ui.patient = d.ysPatient; ui.remedyResult = ""; render(); return true; }
    if (d.ysMed) {
      var j = ui.meds.indexOf(d.ysMed);
      if (j >= 0) ui.meds.splice(j, 1); else if (ui.meds.length < 3) ui.meds.push(d.ysMed);
      render(); return true;
    }
    return false;
  }
  function closePanels() {
    if (ui.screen === "day" && (ui.mplace || ui.npc)) { ui.mplace = null; ui.npc = null; ui.npcNote = ""; }
    else if (ui.screen === "investigate" && (ui.cardsOpen || ui.placesOpen || ui.spotText || ui.pressSpot)) { ui.cardsOpen = false; clearSpot(); }
    else return false;
    render(); return true;
  }
  function onClick(e) {
    var el = e.target && e.target.closest ? e.target.closest("button, [data-ys-act], [data-ys-card]") : null;
    if (el && el.hasAttribute("data-ys-full")) { autoFull = false; setFull(!fullOn()); return; }
    if (autoFull && fullOn() && !fsElement()) autoFsTry();   // 瀏覽器只准在使用者操作中進全畫面
    if (ask) {
      if (el && el.id === "ys-ask-yes") { var yes = ask.yes; closeAsk(); yes(); }
      else if ((el && el.id === "ys-ask-no") || (e.target && e.target.id === "ys-ask")) askNo();
      return;
    }
    if (coach && e.target && e.target.closest && e.target.closest("#ys-coach")) { coachClick(e.target.closest("#ys-coach button")); return; }
    if (ui.sheet) { sheetClick(e, e.target && e.target.closest ? e.target.closest("#ys-sheet button") : null); return; }
    if (el && el.dataset.ysSheet === "book" && ui.screen === "codex") { ui.codexTab = "herb"; bookToUnread(); render(); return; }   // 大全裡本來就有藥材冊，不疊第二份
    if (el && el.dataset.ysSheet && !el.disabled) { if (el.dataset.ysSheet === "book" && !el.dataset.ysHerbPage) bookToUnread(); if (el.dataset.ysHerbPage) { ui.bookQ = ""; pickBook(el.dataset.ysHerbPage); } openSheet(el.dataset.ysSheet); if (el.dataset.ysHerbPage) showResult("ys-book-detail"); return; }
    // 點場景的空白處：收起疊在圖上的面板
    if (!el && !EDIT && e.target.closest && e.target.closest(".ys-area") && closePanels()) return;
    // 劇情演出：點畫面（台詞框以外）＝下一句；台詞框裡的字可以選取，不會誤觸
    if (!el && ui.screen === "story" && e.target.closest && e.target.closest("[data-ys-stage]") && !e.target.closest(".ys-stage-box")) { storyAdvance(); return; }
    if (!el || !appEl.contains(el) || el.disabled) return;
    var d = el.dataset, run = curRun();
    if (d.ysChoreOpt !== undefined && ui.chore) {
      var ch = ui.chore, cty = Chores.type(ch.type), res = Chores.answer(state, ch.type, ch.qid, Number(d.ysChoreOpt));
      ui.chore = null;
      if (!res.ok) { ui.screen = "day"; render(); return; }
      save();
      var out = res.lines.concat([{ who: null, text: t("ys_chore_pay", { n: res.pay }) }]);
      res.gives.forEach(function (g) { out.push({ who: null, text: giveLine(g) }); });
      playLines(out, function () { ui.screen = "day"; ui.dayNote = dayNoteAfter("ys_chore_finished"); render(); }, cty ? cty.name : "", true);
      return;
    }
    if ((d.ysEventLook !== undefined || d.ysEventOpt !== undefined) && ui.event) { eventClick(d); return; }
    if (d.ysParea) { ui.parea = ui.parea === d.ysParea ? null : d.ysParea; render(); return; }
    if (d.ysMplace) {
      ui.mplace = ui.mplace === d.ysMplace ? null : d.ysMplace; ui.npc = null; ui.look = null;
      if (ui.mplace && Items.seePlace(state, ui.mplace)) save();   // 場所冊（M5）
      render(); return;
    }
    if (d.ysReq && ui.mplace) {
      var rq = Items.deliverRequest(state, ui.mplace, d.ysReq);
      if (!rq.ok) { ui.dayNote = rq.error === "busy" ? t("ys_npc_busy") : t("ys_req_fail"); render(); return; }
      ui.mplace = null; save();
      var rout = rq.lines.concat([{ who: null, text: t("ys_req_done", { title: rq.request.title }) }]);
      rq.gives.forEach(function (g) { rout.push({ who: null, text: giveLine(g) }); });
      playLines(rout, function () { ui.screen = "day"; ui.dayNote = dayNoteAfter("ys_req_note"); render(); }, rq.request.title, true);
      return;
    }
    if (d.ysBuy && ui.mplace) {
      var bu = Items.buy(state, ui.mplace, d.ysBuy);
      ui.dayNote = bu.ok ? t("ys_bought", { name: herbName(bu.id), price: bu.price }) : t("ys_buy_" + bu.error);
      if (bu.ok) save();
      render(); return;
    }
    if (d.ysLook && ui.mplace) {
      var lk = Items.look(state, ui.mplace, d.ysLook);
      ui.look = lk.ok ? lk.id : null;
      ui.dayNote = lk.ok ? t("ys_looked", { name: herbName(lk.id), price: lk.price }) : lk.error === "busy" ? t("ys_npc_busy") : t("ys_buy_" + lk.error);
      if (lk.ok) save();
      render(); showResult("ys-specimen-card"); return;
    }
    if (d.ysDrop) { Core.satchelTake(state, d.ysDrop, 1); done(); return; }
    if (d.ysBrewHerb) {
      var bi = ui.brewPick.indexOf(d.ysBrewHerb);
      if (bi >= 0) ui.brewPick.splice(bi, 1); else if (ui.brewPick.length < 3) ui.brewPick.push(d.ysBrewHerb);
      render(); return;
    }
    if (d.ysCodexTab) { ui.codexTab = d.ysCodexTab; if (ui.codexTab === "herb") bookToUnread(); render(); return; }
    if (ui.screen === "codex" && bookClick(d)) {
      render();
      if (d.ysCat || d.ysBookHerb || d.ysBookTurn) {
        if (!d.ysCat) showResult("ys-book-detail");
        var again = d.ysCat ? appEl.querySelector('#ys-codex [data-ys-cat="' + d.ysCat + '"]') : d.ysBookTurn ? appEl.querySelector('[data-ys-book-turn="' + d.ysBookTurn + '"]') : appEl.querySelector('#ys-book-list [data-ys-book-herb="' + d.ysBookHerb + '"]');
        if (again) again.focus({ preventScroll: true });
      }
      return;
    }
    if (d.ysNpc) { ui.npc = d.ysNpc; ui.npcNote = ""; ui.mplace = null; render(); return; }
    if (d.ysCase) { openCase(d.ysCase); return; }
    if (d.ysRestart) { restartCase(d.ysRestart); return; }
    if (d.ysPlace && run) { Core.move(run, d.ysPlace); clearSpot(); ui.cardsOpen = false; done(); return; }
    if (d.ysSpot && run) {
      var r = Core.visit(run, d.ysSpot, state);
      ui.cardsOpen = false; ui.placesOpen = false; ui.spotId = d.ysSpot;
      ui.spotGain = r.ok && r.gives.length ? t("ys_q_gain_card", { name: r.gives.map(function (c) { return cardName(curDef(), c); }).join("、") }) : "";
      if (r.ok) ui.spotText = r.text;
      else if (r.error === "done") ui.spotText = spotTextOf(d.ysSpot);
      ui.pressSpot = (r.ok || r.error === "done") && Core.canPress(run, d.ysSpot) ? d.ysSpot : null;
      var outNow = r.ok && run.phase === "board" && run.hours === 0;
      if (r.ok && (r.skits.length || outNow)) {   // 「查看 X 前」的小劇場 → 描述；用完時辰時先看完描述再顯示時辰到了
        save();
        playSkits(r.skits, function () {
          logText(run, spotHead(curDef(), d.ysSpot), r.text);
          if (outNow) playLines([{ who: null, text: r.text }], function () { ui.screen = "investigate"; render(); }, "", false, true, false);
          else { ui.screen = "investigate"; done(); }
        });
        return;
      }
      if (r.ok || r.error === "done") logText(run, spotHead(curDef(), d.ysSpot), ui.spotText);   // 查過的也記：小劇場途中離開時還沒記到
      done(); return;
    }
    if (d.ysPress && run && ui.pressSpot) {
      var pr = Core.press(run, ui.pressSpot, d.ysPress);
      if (!pr.ok) { render(); return; }
      save();
      var lines = (pr.lines && pr.lines.length ? pr.lines : [{ who: null, text: t("ys_press_miss") }]).concat(
        pr.gives.map(function (c) { return { who: null, text: t("ys_q_gain_card", { name: cardName(curDef(), c) }) }; }));
      playLines(lines, function () { ui.screen = "investigate"; render(); }, "", false, true, pressHead(curDef(), ui.pressSpot, d.ysPress));
      return;
    }
    if (ui.screen === "notes" && notesClick(d, run, curDef())) return;
    if (ui.screen === "lab" && labClick(d, run)) return;
    if (ui.screen === "board" && boardClick(d, run, curDef())) return;
    if (d.ysAct && ACTIONS[d.ysAct]) { ACTIONS[d.ysAct](el); return; }
    switch (el.id) {
      case "ys-story-next": storyAdvance(); break;
      case "ys-story-skip": storyFinish(); break;
      case "ys-open-lab": ui.screen = "lab"; ui.remedyResult = ""; render(); break;
      case "ys-lab-close": ui.screen = "investigate"; render(); break;
      case "ys-open-book": bookToUnread(); openSheet("book"); break;
      case "ys-identify-confirm":
        if (run && ui.evidence && ui.pickHerb) {
          var picked = ui.pickHerb;
          if (Core.identify(run, ui.evidence, picked).ok) {
            ui.pickHerb = null;
            logText(run, t("ys_log_identify", { name: cardName(curDef(), ui.evidence) }), t("ys_identified", { name: herbName(picked) }));
            if (labLastHour(run, t("ys_identified", { name: herbName(picked) }))) break;
          }
        }
        done(); break;
      case "ys-remedy-give":
        if (run && ui.patient) {
          var pdef = curDef().patients.filter(function (x) { return x.id === ui.patient; })[0], given = ui.meds.map(herbName).join("、");
          var rr = Core.giveRemedy(run, ui.patient, ui.meds.slice(), Core.remedyBox(state, run));
          if (rr.ok) {
            ui.remedyResult = t(rr.cured ? "ys_cured" : rr.lost ? "ys_lost" : "ys_worse"); ui.meds = [];
            logAdd(run, t("ys_log_remedy", { name: pdef.name, herbs: given }), [ui.remedyResult].concat(rr.cured && patientText(pdef).after ? [patientText(pdef).after] : []).map(function (x) { return { who: null, text: x }; }));
            if (labLastHour(run, rr.cured && patientText(pdef).after ? [ui.remedyResult, patientText(pdef).after] : ui.remedyResult)) break;
          }
        }
        done(); break;
      case "ys-to-board":
        if (run && Core.requiredLeft(run).length) { clearSpot(); ui.cardsOpen = false; ui.spotText = t("ys_need_puzzles", { n: Core.requiredLeft(run).length }); render(); break; }
        if (run) showAsk(t("ys_to_board_confirm"), function () { if (Core.toBoard(run).ok) { ui.hoursOutShown = true; ui.screen = "board"; done(); } });
        break;
      case "ys-open-notes": ui.notesFrom = ui.screen === "board" ? "board" : "investigate"; ui.screen = "notes"; render(); break;
      case "ys-notes-close": ui.screen = ui.notesFrom; render(); break;
      case "ys-q-clear": ui.qPick = []; ui.qFeedback = null; render(); break;
      case "ys-q-submit": if (run && ui.q) submitPuzzle(run, curDef()); break;
      case "ys-spot-close": clearSpot(); render(); break;
      case "ys-cards-btn": ui.cardsOpen = !ui.cardsOpen; ui.placesOpen = false; render(); break;
      case "ys-cards-close": ui.cardsOpen = false; render(); break;
      case "ys-places-btn": ui.placesOpen = !ui.placesOpen; render(); break;
      case "ys-extend": if (canExtend(run)) askExtend(run, "investigate"); break;
      case "ys-board-back":
        if (run && Core.backToInvestigate(run).ok) {
          ui.screen = "investigate"; ui.selCard = null; ui.boardFeedback = ""; ui.accuseReply = ""; ui.hoursOutShown = false; done();
        }
        break;
      case "ys-restart": restartCase(ui.caseId); break;
      case "ys-submit":
        if (run) {
          var sr = Core.submit(run);
          ui.boardFeedback = sr.error ? t("ys_board_empty") : t("ys_board_result", { n: sr.correct });
          if (!sr.error && sr.correct === 4) ui.accuseReply = "";
        }
        done(); showResult("ys-board-feedback"); break;
      case "ys-ending-back": ui.ending = null; ui.screen = "title"; render(); break;
      case "ys-open-journal": ui.screen = "journal"; render(); break;
      case "ys-open-cast": ui.screen = "cast"; render(); break;
      case "ys-journal-close": case "ys-cast-close": ui.screen = "title"; render(); break;
      case "ys-back-title": ui.story = null; ui.dayNote = ""; ui.mplace = null; ui.npc = null; ui.npcNote = ""; ui.screen = run && run.world ? "day" : "title"; render(); break;
      case "ys-place-chore": {
        var pty = ui.mplace ? Chores.typeAt(ui.mplace) : null, pq = pty ? Chores.questionFor(state, pty.id) : null;
        if (!pty || !pq || !Chores.available(state).ok) { render(); break; }
        ui.mplace = null; ui.chore = { type: pty.id, qid: pq.id };
        playLines(pq.lines, function () { ui.screen = "chore"; render(); }, pty.name, true);
      } break;
      case "ys-place-event": {
        var em = ui.mplace && Events.at(state, ui.mplace), es = em ? Events.start(state, em.id) : null;
        if (!es || !es.ok) { render(); break; }
        ui.mplace = null; ui.event = em.id; save();
        if (es.fresh) playLines(es.lines, function () { ui.screen = "event"; render(); }, Events.get(em.id).title, true);
        else { ui.screen = "event"; render(); }
        break;
      }
      case "ys-event-back": ui.event = null; ui.screen = "day"; render(); break;
      case "ys-chore-back": ui.chore = null; ui.screen = "day"; render(); break;
      case "ys-place-close": ui.mplace = null; render(); break;
      case "ys-place-case": { var mk = MapR.storyMark(state); ui.mplace = null; if (mk) openCase(mk.caseId); } break;
      case "ys-npc-close": ui.npc = null; ui.npcNote = ""; render(); break;
      case "ys-npc-observe":
        if (ui.npc) { var ob = MapR.observe(state, ui.npc); if (ob.ok) ui.npcNote = ob.text || t("ys_npc_observe_none"); done(); }
        break;
      case "ys-npc-contact":
        if (ui.npc) {
          var who = ui.npc, ct = MapR.contact(state, who);
          if (!ct.ok) { ui.npcNote = t(ct.error === "absent" ? "ys_npc_absent" : "ys_npc_busy"); render(); break; }
          ui.npc = null; save();
          playLines(ct.lines.length ? ct.lines : [{ who: who, text: t("ys_npc_contact_default") }],
            function () { ui.screen = "day"; ui.dayNote = dayNoteAfter("ys_npc_contacted"); render(); }, "", true, undefined, personName(who));
        }
        break;
      case "ys-npc-ask": case "ys-npc-deliver":
        if (ui.npc) {
          var qwho = ui.npc, asking = el.id === "ys-npc-ask";
          var qr = asking ? Bonds.accept(state, qwho) : Bonds.deliver(state, qwho);
          if (!qr.ok) { ui.npcNote = qr.error === "busy" ? t("ys_npc_busy") : ""; render(); break; }
          ui.npc = null; save();
          var qout = qr.lines.slice();
          if (!qr.finished) qout.push({ who: null, text: t("ys_quest_started", { title: qr.quest.title, hint: qr.quest.hint }) });
          else {
            if (qr.paid) qout.push({ who: null, text: t("ys_quest_paid", { n: qr.paid }) });
            qout.push({ who: null, text: t("ys_quest_done", { title: qr.quest.title }) });
            qr.gives.forEach(function (g) { qout.push({ who: null, text: giveLine(g, qwho) }); });
          }
          playLines(qout, function () { ui.screen = "day"; ui.dayNote = dayNoteAfter(qr.finished ? "ys_quest_note_done" : "ys_quest_note_started"); render(); }, qr.quest.title, true);
        }
        break;
      case "ys-npc-follow":
        if (ui.npc) {
          var fr = MapR.follow(state, ui.npc), fdef = Core.getCase(state.active);
          if (!fr.ok) { render(); break; }
          ui.npc = null; save();
          playLines(fr.lines.concat(fr.gives.map(function (c) { return { who: null, text: t("ys_q_gain_card", { name: cardName(fdef, c) }) }; })),
            function () { ui.screen = "day"; ui.dayNote = dayNoteAfter("ys_npc_followed"); render(); });
        }
        break;
      case "ys-next-go": case "ys-open-day": ui.dayNote = ui.bootNote; ui.bootNote = ""; ui.mplace = null; ui.npc = null; ui.npcNote = ""; ui.pano = false; ui.parea = null; ui.screen = "day"; render(); break;
      case "ys-place-gather": {
        var gr = ui.mplace ? Items.gather(state, ui.mplace) : { error: "none" };
        if (gr.ok) { ui.dayNote = t("ys_gathered", { name: herbName(gr.id) }) + (gr.stored ? "" : t("ys_satchel_full_note")); save(); }
        render();
      } break;
      case "ys-place-out": {
        if (MapR.pano() && ui.mplace) { ui.pano = true; ui.gate = ui.mplace; ui.panoTime = state.time; ui.parea = null; ui.mplace = null; ui.npc = null; ui.dayNote = ""; render(); break; }
        var gout = ui.mplace ? MapR.goOut(state, ui.mplace) : { error: "none" };   // 沒有全景（只有一個宮外區域）時直接出去
        if (gout.ok) { ui.mplace = null; ui.npc = null; ui.dayNote = t("ys_out_done", { area: (MapR.areaInfo(gout.area) || {}).name || "" }); save(); }
        render();
      } break;
      case "ys-open-pano": ui.pano = true; ui.gate = null; ui.parea = null; ui.mplace = null; ui.npc = null; ui.dayNote = ""; render(); break;
      case "ys-pano-close": ui.pano = false; ui.parea = null; render(); break;
      case "ys-pano-go": {
        var wasOut = MapR.isOut(state), pa = ui.parea;
        var pg = !pa ? { error: "none" } : wasOut ? MapR.travel(state, pa) : MapR.goOut(state, ui.gate, pa);
        if (pg.ok) {
          ui.pano = false; ui.parea = null; ui.gate = null; ui.mplace = null; ui.npc = null;
          ui.dayNote = t(wasOut ? "ys_travel_done" : "ys_out_done", { area: (MapR.areaInfo(pg.area) || {}).name || "" });
          save();
        }
        render();
      } break;
      case "ys-go-home": {
        var gh = MapR.goHome(state);
        ui.mplace = null; ui.npc = null; ui.pano = false; ui.parea = null; ui.gate = null;
        ui.dayNote = gh.ok ? t("ys_home_done") : gh.error === "busy" ? t("ys_npc_busy") : "";
        if (gh.ok) save();
        render();
      } break;
      case "ys-place-brew": ui.brewPlace = ui.mplace; ui.brewPick = []; ui.brewNote = ""; ui.mplace = null; ui.screen = "brew"; render(); break;
      case "ys-brew-go": {
        var br = Items.brew(state, ui.brewPlace, ui.brewPick.slice());
        if (br.ok) {
          ui.brewNote = br.hit ? t("ys_brew_hit", { name: br.formula.name }) + (br.fresh ? t("ys_brew_new") : "") : t("ys_brew_miss");
          ui.brewPick = []; save();
        } else ui.brewNote = br.error === "busy" ? t("ys_npc_busy") : t("ys_brew_fail");
        render();
      } break;
      case "ys-brew-close": case "ys-satchel-close": ui.screen = "day"; ui.dayNote = ""; render(); break;
      case "ys-open-satchel": ui.mplace = null; ui.npc = null; ui.screen = "satchel"; render(); break;
      case "ys-open-codex": bookToUnread(); ui.screen = "codex"; render(); break;
      case "ys-codex-close": ui.screen = "title"; render(); break;
      case "ys-day-close": ui.dayNote = ""; ui.mplace = null; ui.npc = null; ui.npcNote = ""; ui.screen = "title"; render(); break;
      case "ys-rest": if (Core.restSlot(state).ok) { ui.npc = null; ui.npcNote = ""; ui.dayNote = dayNoteAfter("ys_rested"); done(); } break;
      case "ys-sleep": if (Core.sleep(state).ok) { ui.npc = null; ui.npcNote = ""; ui.dayNote = dayNoteAfter("ys_slept"); done(); } break;
      case "ys-day-case": { var ar = Core.activeRun(state); if (ar) openCase(ar.caseId); } break;
      case "ys-reset":
        showAsk(t("ys_reset_confirm"), function () { state = Core.newSave(); lastSlot = null; ui.bootNote = ""; ui.caseId = null; ui.ending = null; resetLabUi(); ui.bookHerb = null; ui.bookQ = ""; save(); render(); });
        break;
      default: break;
    }
  }

  function boot() {
    appEl = document.getElementById("ys-app");
    if (!appEl) return;
    applyView();
    appEl.addEventListener("click", onClick);
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", placeCoach);
    appEl.addEventListener("transitionend", placeCoach);   // 地圖上的人走到定位後再圈一次
    window.addEventListener("scroll", placeCoach, true);
    if (IDLE_ATTR) setInterval(idleTick, 500);
    bindSceneEdit();
    var old = Core.backfill(state);   // 賞錢、餘韻寫好之前就通關的案件（2026-12-22）
    if (old.money || old.stories) { save(); if (old.money) ui.bootNote = t("ys_backfill", { n: old.money }); }
    appEl.addEventListener("input", function (e) {
      if (!e.target || e.target.id !== "ys-book-search") return;
      ui.bookQ = e.target.value; ui.bookHerb = null;
      var l = document.getElementById("ys-book-list"), dt = document.getElementById("ys-book-detail");
      if (l) l.innerHTML = bookList();
      if (dt) dt.innerHTML = "";
    });
    Object.keys(state.cases).forEach(function (id) { var r = state.cases[id].run; if (r && r.phase !== "done") runLog(r); });   // 舊進度：先補好回顧再開始
    render();
    if (LAND) {
      if (LAND.addEventListener) LAND.addEventListener("change", syncLand); else if (LAND.addListener) LAND.addListener(syncLand);
      syncLand();
    }
  }
  window.PriTestYakushi = {
    _debugState: function () { return state; },
    _debugRun: function () { return curRun(); }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
