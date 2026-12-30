// 少女藥師的獨語（yakushi）規則核心檢查。規則依據 docs/yakushi_game_design.md §5～§8。
// 執行：node tools/yakushi_check/core_check.js
"use strict";
var path = require("path"), assert = require("assert");
var SRC = path.join(__dirname, "..", "..", "static_src");
var Herbs = require(path.join(SRC, "yakushi_herbs.js"));
global.PriTestYakushiHerbs = Herbs;
["poison", "mineral", "animal", "tonic", "clear", "boudoir"].forEach(function (c) { require(path.join(SRC, "yakushi_herbs_" + c + ".js")); });
var Core = require(path.join(SRC, "yakushi_core.js"));
var passed = 0;
function test(name, fn) { fn(); passed++; console.log("ok - " + name); }

// 測試專用案件：生半夏混入芋頭（與序章同構，但 id 獨立）
var TCASE = {
  id: "case0", title: "測試", hours: 8, startPlace: "p1", cast: ["maomao"], startCards: [],
  places: [
    { id: "p1", name: "宿舍", spots: [
      { id: "s_sick", kind: "look", label: "看病人", gives: ["sym"], text: "口舌發麻" },
      { id: "s_talk", kind: "talk", label: "問人", requires: ["ev_led"], gives: ["p_eu", "tes_eu"], text: "……" }
    ] },
    { id: "p2", name: "廚房", spots: [
      { id: "s_pot", kind: "look", label: "鍋", gives: ["ev_tu"], text: "芋頭" },
      { id: "s_led", kind: "look", label: "帳", cost: 2, gives: ["ev_led"], text: "帳本" }
    ] }
  ],
  cards: {
    sym: { kind: "symptom", name: "口舌發麻", text: "", tags: [], of: "ev_tu" },
    ev_tu: { kind: "evidence", name: "芋頭", text: "", tags: ["塊莖"], herb: "banxia" },
    ev_led: { kind: "evidence", name: "帳本", text: "" },
    p_eu: { kind: "person", name: "小宦官", text: "" },
    tes_eu: { kind: "testimony", name: "證言", text: "" },
    re_look: { kind: "reaction", name: "細看", text: "", tags: [], of: "ev_tu" },
    tes_pt: { kind: "testimony", name: "病人證言", text: "" }
  },
  tests: [{ evidence: "ev_tu", method: "look", text: "小而圓", gives: "re_look" }],
  patients: [{ id: "pt", name: "阿桃", remedy: ["shengjiang", "gancao"], gives: "tes_pt", text: "" }],
  medicineBox: ["shengjiang", "gancao", "lvdou", "bohe"],
  solution: { who: "p_eu", what: "herb:banxia", how: "tes_eu", why: "ev_led" },
  rebuttals: [
    { who: "eu", claim: "那是芋頭", accepts: ["herb:banxia", "re_look"], reply: "……" },
    { who: "eu", claim: "錢沒少", accepts: ["ev_led"], reply: "……" }
  ],
  deep: { label: "誰教的", options: [{ key: "a", card: "tes_pt", monologue: [{ who: "maomao", text: "A" }] }], none: [{ who: "maomao", text: "N" }] },
  story: { intro: [], truth: [], outro: [] },
  monologue: [{ who: "maomao", text: "M" }]
};
Core.registerCase(TCASE);
Core.registerCase(Object.assign({}, TCASE, { id: "case1" }));   // 只為了測「已登記但未解鎖」→ locked
// 測試用日曆（M3a）：TCASE 的時辰是 8
var TCAL = {
  volumes: [{ id: 1, title: "入宮", season: "春" }],
  entries: [{ caseId: "case0", volume: 1, day: 2, days: 2 }, { caseId: "case1", volume: 1, day: 5, days: 3 }]
};
Core.registerCalendar(TCAL);

test("newSave：只解鎖序章", function () {
  var s = Core.newSave();
  assert.deepStrictEqual(s.unlocked, ["case0"]);
  assert.strictEqual(s.v, 2);   // M3a 起存檔 v2
});
test("normalizeSave：壞資料重建、缺欄位補齊", function () {
  assert.deepStrictEqual(Core.normalizeSave(null), Core.newSave());
  var s = Core.normalizeSave({ unlocked: ["case0", "case1"], herbsSeen: { banxia: true } });
  assert.deepStrictEqual(s.unlocked, ["case0", "case1"]);
  assert.deepStrictEqual(s.monologues, {});
  assert.strictEqual(s.herbsSeen.banxia, true);
});
test("normalizeSave：舊存檔已通關前一案就補解鎖下一案", function () {
  var s = Core.normalizeSave({ unlocked: ["case0", "case1", "case2", "case3", "case4"], cases: { case4: { cleared: true } } });
  assert.ok(s.unlocked.indexOf("case5") >= 0);
  var six = Core.normalizeSave({ unlocked: ["case0", "case5"], cases: { case5: { cleared: true } } });
  assert.ok(six.unlocked.indexOf("case6") >= 0, "已通關案 5 的舊存檔要解鎖案 6");
  var t = Core.normalizeSave({ unlocked: ["case0", "case1"], cases: { case1: { cleared: false } } });
  assert.deepStrictEqual(t.unlocked, ["case0", "case1"]);
  var u = Core.normalizeSave({ unlocked: ["case0", "case1"], cases: { case0: { cleared: true } } });
  assert.deepStrictEqual(u.unlocked, ["case0", "case1"]);   // 已解鎖的不重複加入
  var w = Core.normalizeSave({ unlocked: ["case0"], cases: { case0: null, case1: "x", case2: [1], case3: { cleared: "true" } } });
  assert.deepStrictEqual(w.unlocked, ["case0"]);             // 壞資料不拋例外、不解鎖
});
test("clockOf：一日 12 時辰、早午暮夜各 3", function () {
  assert.deepStrictEqual(Core.clockOf(0), { day: 1, slot: "morning", hour: 0 });
  assert.deepStrictEqual(Core.clockOf(5), { day: 1, slot: "noon", hour: 5 });
  assert.deepStrictEqual(Core.clockOf(11), { day: 1, slot: "night", hour: 11 });
  assert.deepStrictEqual(Core.clockOf(12), { day: 2, slot: "morning", hour: 0 });
  assert.deepStrictEqual(Core.clockOf(-3), { day: 1, slot: "morning", hour: 0 });
});
test("日曆：期限、卷", function () {
  assert.strictEqual(Core.caseDays("case0"), 2);
  assert.strictEqual(Core.calendarEntry("case1").day, 5);
  assert.strictEqual(Core.calendarEntry("nope"), null);
  assert.strictEqual(Core.volumeAt(1).title, "入宮");
});
test("startCase（日曆模式）：跳到劇情日早上，期限＝劇情日起算的天數", function () {
  var s = Core.newSave();
  var run = Core.startCase(s, "case0", { world: true });
  assert.strictEqual(s.time, 12);                 // 第 2 日早上
  assert.strictEqual(run.world, true);
  assert.strictEqual(run.hours, 24);              // 2 天
  assert.strictEqual(s.active, "case0");
  assert.deepStrictEqual(Core.deadlineOf(s), { day: 3, slot: "night", hour: 11 });
});
test("startCase（日曆模式）：別的案件進行中就不能開始；重新調查會先記上已用的時辰", function () {
  var s = Core.newSave();
  s.unlocked = ["case0", "case1"];
  var run = Core.startCase(s, "case0", { world: true });
  assert.deepStrictEqual(Core.startCase(s, "case1", { world: true }), { error: "busy" });
  Core.visit(run, "s_sick");
  var again = Core.startCase(s, "case0", { world: true });
  assert.strictEqual(s.time, 13);
  assert.strictEqual(again.hours, 24, "期限從現在重新算 2 天（2026-12-22 改；舊規格從今天早上算＝23）");
});
test("syncTime：案件內用掉的時辰記到日曆上", function () {
  var s = Core.newSave(), run = Core.startCase(s, "case0", { world: true });
  Core.visit(run, "s_sick");                      // 1 時辰
  assert.strictEqual(s.time, 12, "規則函式不直接動 save");
  assert.strictEqual(Core.syncTime(s), 1);
  assert.strictEqual(s.time, 13);
  assert.strictEqual(Core.syncTime(s), 0, "重複同步不重算");
});
test("passTime：休息會一起扣案件時辰；期限到了強制進推理板，時間照走", function () {
  var s = Core.newSave(), run = Core.startCase(s, "case0", { world: true });
  var r = Core.restSlot(s);
  assert.ok(r.ok); assert.strictEqual(s.time, 15); assert.strictEqual(run.hours, 21);
  Core.sleep(s);                                   // 睡到第 3 日早上
  assert.strictEqual(s.time, 24); assert.strictEqual(run.hours, 12);
  Core.sleep(s);                                   // 第 4 日早上：期限已過
  assert.strictEqual(s.time, 36); assert.strictEqual(run.hours, 0); assert.strictEqual(run.phase, "board");
  assert.deepStrictEqual(Core.passTime(s, 3), { error: "busy" }, "推理中不能休息");
});
test("passTime：期限中途用完，時間仍完整前進 n", function () {
  var s = Core.newSave(), run = Core.startCase(s, "case0", { world: true });
  run.hours = 2;
  assert.ok(Core.passTime(s, 5).ok);
  assert.strictEqual(s.time, 17); assert.strictEqual(run.hours, 0); assert.strictEqual(run.phase, "board");
});
// 2026-12-22：期限從開始的那一刻算。舊規格從今天早上算，夜裡開始序章只剩 1 時辰、只能靠「至少劇本時辰」補
test("startCase（日曆模式）：晚開始也給滿期限天數，且至少劇本時辰", function () {
  [12, 12 + 6, 12 + 11, 35].forEach(function (t) {
    var s = Core.newSave(); s.time = t;
    assert.strictEqual(Core.startCase(s, "case0", { world: true }).hours, 24, "第 " + t + " 時辰開始");
  });
  var def = Core.getCase("case0"), old = def.hours, u = Core.newSave();
  Core.registerCalendar({ volumes: TCAL.volumes, entries: [{ caseId: "case0", volume: 1, day: 2, days: 1 }] });
  def.hours = 15;
  try {
    assert.strictEqual(Core.startCase(u, "case0", { world: true }).hours, 15, "期限 1 天，劇本要 15 時辰 → 15");
  } finally { def.hours = old; Core.registerCalendar(TCAL); }   // 失敗時也換回，避免後面的測試連鎖失敗
});
test("normalizeSave：未來版本（v>2）不會被當成 v1 重算時間", function () {
  var s = Core.normalizeSave({ v: 3, time: 50 });
  assert.strictEqual(s.time, 50);
});
// 2026-12-22：回顧原本只給劇本的時辰（舊期望值 8），比第一次玩的日曆模式還緊、幾乎湊不齊證據；改成和期限一樣長
test("回顧（非日曆模式）：時辰和日曆模式一樣長、不動日曆", function () {
  var s = Core.newSave(), run = Core.startCase(s, "case0");
  assert.strictEqual(run.world, false); assert.strictEqual(run.hours, Math.max(Core.getCase("case0").hours, Core.caseDays("case0") * Core.HOURS_PER_DAY)); assert.strictEqual(s.active, null);
  Core.visit(run, "s_sick"); Core.syncTime(s);
  assert.strictEqual(s.time, 0);
});
test("passTime：沒有案件時只推時間", function () {
  var s = Core.newSave();
  assert.ok(Core.sleep(s).ok); assert.strictEqual(s.time, 12);
  assert.ok(Core.restSlot(s).ok); assert.strictEqual(s.time, 15);
});
test("nextStory：下一件還沒通關的劇情日", function () {
  var s = Core.newSave();
  assert.deepStrictEqual(Core.nextStory(s), { caseId: "case0", day: 2, due: false });
  s.time = 12;
  assert.strictEqual(Core.nextStory(s).due, true);
  s.cases.case0 = { cleared: true };
  assert.deepStrictEqual(Core.nextStory(s), { caseId: "case1", day: 5, due: false });
});
test("normalizeSave：v1 存檔升級成 v2", function () {
  var s = Core.normalizeSave({ v: 1, unlocked: ["case0", "case1"], cases: { case0: { cleared: true, best: "A" } }, herbsSeen: { banxia: true } });
  assert.strictEqual(s.v, 2);
  assert.strictEqual(s.time, 48, "放到下一件（case1）劇情日的早上");
  assert.strictEqual(s.active, null);
  assert.strictEqual(s.cases.case0.best, "A"); assert.strictEqual(s.herbsSeen.banxia, true);
  var run = { caseId: "case0", hours: 5, phase: "investigate", cards: [] };
  var t = Core.normalizeSave({ v: 1, unlocked: ["case0"], cases: { case0: { run: run } } });
  assert.strictEqual(t.active, "case0", "進行中的案件接成日曆上的案件");
  assert.strictEqual(t.time, 12);
  assert.strictEqual(t.cases.case0.run.world, true); assert.strictEqual(t.cases.case0.run.hours, 5);
});
test("normalizeSave：v2 的壞欄位", function () {
  var s = Core.normalizeSave({ v: 2, time: -5, active: "case0", cases: {} });
  assert.strictEqual(s.time, 0); assert.strictEqual(s.active, null, "active 指向沒有 run 的案件 → 清掉");
  var t = Core.normalizeSave({ v: 2, time: "x", active: 3 });
  assert.strictEqual(t.time, 0); assert.strictEqual(t.active, null);
  var u = Core.normalizeSave({ v: 2, time: 30, active: "__proto__", cases: {} });
  assert.strictEqual(u.time, 30); assert.strictEqual(u.active, null);
});
test("finish：日曆上的案件結案後清掉 active，時間保留", function () {
  var s = Core.newSave(), run = Core.startCase(s, "case0", { world: true });
  Core.visit(run, "s_sick");
  run.phase = "done";
  Core.finish(s, run);
  assert.strictEqual(s.active, null); assert.strictEqual(s.time, 13);
});
// 以下測「行動扣幾個時辰」，固定從劇本的時辰（8）開始算（回顧模式實際給的時辰見上面的「回顧」測試）
function start8(save, id) {
  var r = Core.startCase(save, id);
  if (!r.error) r.hours = Core.getCase(id).hours;
  return r;
}
test("startCase：鎖住的案件不能開始", function () {
  var s = Core.newSave();
  assert.deepStrictEqual(Core.startCase(s, "case1"), { error: "locked" });
  assert.deepStrictEqual(Core.startCase(s, "nope"), { error: "case" });
  var r = start8(s, "case0");
  assert.strictEqual(r.hours, 8); assert.strictEqual(r.place, "p1"); assert.strictEqual(r.phase, "investigate");
  assert.strictEqual(s.cases.case0.run, r);
  assert.deepStrictEqual(r.patients.pt, { level: 0, cured: false, lost: false });
});
test("visit：同場所才能查、扣時辰、不能重複、requires 未滿足會鎖", function () {
  var r = start8(Core.newSave(), "case0");
  assert.deepStrictEqual(Core.visit(r, "s_pot"), { error: "place" });
  assert.deepStrictEqual(Core.visit(r, "s_talk"), { error: "locked" });
  var v = Core.visit(r, "s_sick");
  assert.ok(v.ok); assert.deepStrictEqual(v.gives, ["sym"]); assert.strictEqual(r.hours, 7);
  assert.deepStrictEqual(Core.visit(r, "s_sick"), { error: "done" });
});
test("move：換場所扣 1，同場所 0；cost 欄位生效", function () {
  var r = start8(Core.newSave(), "case0");
  assert.deepStrictEqual(Core.move(r, "p1"), { ok: true, cost: 0 });
  assert.deepStrictEqual(Core.move(r, "p2"), { ok: true, cost: 1 });
  Core.visit(r, "s_led");
  assert.strictEqual(r.hours, 5);
  assert.deepStrictEqual(Core.move(r, "zz"), { error: "place" });
});
test("時辰用完強制進入推理板，之後不能調查", function () {
  var r = start8(Core.newSave(), "case0");
  r.hours = 1;
  Core.visit(r, "s_sick");
  assert.strictEqual(r.hours, 0); assert.strictEqual(r.phase, "board");
  assert.deepStrictEqual(Core.move(r, "p2"), { error: "phase" });
});
test("cardInfo：一般卡與 herb: 卡", function () {
  assert.strictEqual(Core.cardInfo(TCASE, "ev_tu").name, "芋頭");
  var h = Core.cardInfo(TCASE, "herb:banxia");
  assert.strictEqual(h.kind, "herb"); assert.strictEqual(h.herb, "banxia"); assert.strictEqual(h.name, "生半夏");
  assert.strictEqual(Core.cardInfo(TCASE, "zz"), null);
});

function ready() {   // 拿到芋頭與病人症狀的 run
  var r = start8(Core.newSave(), "case0");
  Core.visit(r, "s_sick"); Core.move(r, "p2"); Core.visit(r, "s_pot");
  return r;
}
test("evidenceTags：證物本身＋of 指向它的卡", function () {
  var r = ready();
  TCASE.cards.sym.tags = ["口舌發麻"];
  assert.deepStrictEqual(Core.evidenceTags(r, "ev_tu").sort(), ["口舌發麻", "塊莖"].sort());
  TCASE.cards.sym.tags = [];
});
test("candidates：真藥材一定在候選裡", function () {
  var ids = Core.candidates(["塊莖"]).map(function (h) { return h.id; });
  assert.ok(ids.indexOf("banxia") >= 0 && ids.indexOf("tiannanxing") >= 0);
});
test("identify：對的不扣時辰、錯的扣 1，都不公開對錯；重鑑定會換卡", function () {
  var r0 = start8(Core.newSave(), "case0");
  assert.deepStrictEqual(Core.identify(r0, "ev_tu", "banxia"), { error: "missing" });
  assert.deepStrictEqual(Core.identify(r0, "ev_led", "banxia"), { error: "evidence" });
  var r = ready(), h0 = r.hours;
  assert.deepStrictEqual(Core.identify(r, "ev_tu", "zz"), { error: "herb" });
  assert.deepStrictEqual(Core.identify(r, "ev_tu", "tiannanxing"), { ok: true });
  assert.strictEqual(r.hours, h0 - 1);
  assert.ok(r.cards.indexOf("herb:tiannanxing") >= 0);
  assert.deepStrictEqual(Core.identify(r, "ev_tu", "banxia"), { ok: true });
  assert.strictEqual(r.hours, h0 - 1);
  assert.ok(r.cards.indexOf("herb:banxia") >= 0);
  assert.ok(r.cards.indexOf("herb:tiannanxing") < 0);
  assert.strictEqual(r.identified.ev_tu, "banxia");
});
test("runTest：案件指定的結果優先，給反應卡；重複不再扣時辰", function () {
  var r = ready(), h0 = r.hours;
  var t1 = Core.runTest(r, "ev_tu", "look");
  assert.strictEqual(t1.text, "小而圓"); assert.strictEqual(t1.gives, "re_look");
  assert.ok(r.cards.indexOf("re_look") >= 0); assert.strictEqual(r.hours, h0 - 1);
  var t2 = Core.runTest(r, "ev_tu", "look");
  assert.strictEqual(t2.repeat, true); assert.strictEqual(r.hours, h0 - 1);
  assert.deepStrictEqual(Core.runTest(r, "ev_tu", "zz"), { error: "method" });
});
test("runTest：沒有指定就用藥材的 tests；沒有就 null", function () {
  var r = ready();
  var t = Core.runTest(r, "ev_tu", "silver");
  assert.strictEqual(t.text, null);
  var smell = Core.runTest(r, "ev_tu", "smell");
  assert.strictEqual(smell.text, Herbs.get("banxia").tests.smell);
});
test("runTest：嚐 danger≥2 扣體力，歸零休息扣 2 時辰並回滿", function () {
  var r = ready();
  r.stamina = 1; r.hours = 8;
  var t = Core.runTest(r, "ev_tu", "taste");   // 生半夏 danger 2
  assert.strictEqual(t.collapsed, true);
  assert.strictEqual(r.stamina, 3);
  assert.strictEqual(r.hours, 8 - 1 - 2);
});
test("giveRemedy：藥箱限制、1～3 味、對了給證言、錯了惡化並扣時辰、到底就 lost", function () {
  var r = ready();
  assert.deepStrictEqual(Core.giveRemedy(r, "pt", ["renshen"]), { error: "box" });
  assert.deepStrictEqual(Core.giveRemedy(r, "pt", []), { error: "count" });
  var h0 = r.hours;
  var w = Core.giveRemedy(r, "pt", ["lvdou"]);
  assert.deepStrictEqual(w, { ok: true, cured: false, lost: false });
  assert.strictEqual(r.patients.pt.level, 1); assert.strictEqual(r.hours, h0 - 1);
  var ok = Core.giveRemedy(r, "pt", ["gancao", "shengjiang"]);
  assert.deepStrictEqual(ok, { ok: true, cured: true, lost: false });
  assert.ok(r.cards.indexOf("tes_pt") >= 0);
  assert.deepStrictEqual(Core.giveRemedy(r, "pt", ["gancao"]), { error: "done" });
  var r2 = ready(); r2.hours = 8;
  Core.giveRemedy(r2, "pt", ["lvdou"]); Core.giveRemedy(r2, "pt", ["bohe"]);
  assert.strictEqual(Core.giveRemedy(r2, "pt", ["lvdou", "bohe"]).lost, true);
});

function atBoard() {
  var r = ready();
  Core.move(r, "p2"); Core.visit(r, "s_led"); Core.move(r, "p1"); Core.visit(r, "s_talk");
  Core.identify(r, "ev_tu", "banxia");
  Core.toBoard(r);
  return r;
}
test("placeCard：只能放持有的卡、格子要合法", function () {
  var r = atBoard();
  assert.deepStrictEqual(Core.placeCard(r, "who", "zz"), { error: "card" });
  assert.deepStrictEqual(Core.placeCard(r, "when", "p_eu"), { error: "slot" });
  assert.deepStrictEqual(Core.placeCard(r, "who", "p_eu"), { ok: true });
  assert.deepStrictEqual(Core.placeCard(r, "who", null), { ok: true });
  assert.strictEqual(r.board.who, null);
});
test("submit：空格不能交；只回饋對幾格；4 格對進入指認", function () {
  var r = atBoard();
  assert.deepStrictEqual(Core.submit(r), { error: "empty" });
  Core.placeCard(r, "who", "p_eu"); Core.placeCard(r, "what", "herb:banxia");
  Core.placeCard(r, "how", "ev_led"); Core.placeCard(r, "why", "tes_eu");
  assert.deepStrictEqual(Core.submit(r), { correct: 2 });
  assert.strictEqual(r.phase, "board");
  Core.placeCard(r, "how", "tes_eu"); Core.placeCard(r, "why", "ev_led");
  assert.deepStrictEqual(Core.submit(r), { correct: 4 });
  assert.strictEqual(r.phase, "accuse"); assert.strictEqual(r.submits, 2);
});
function atAccuse() {
  var r = atBoard();
  Core.placeCard(r, "who", "p_eu"); Core.placeCard(r, "what", "herb:banxia");
  Core.placeCard(r, "how", "tes_eu"); Core.placeCard(r, "why", "ev_led");
  Core.submit(r);
  return r;
}
test("present：對了往下一輪；錯了扣信任；歸零重來", function () {
  var r = atAccuse();
  assert.strictEqual(Core.currentRebuttal(r).claim, "那是芋頭");
  var miss = Core.present(r, "ev_led");
  assert.strictEqual(miss.hit, false); assert.strictEqual(r.trust, 2); assert.strictEqual(r.mispresent, 1);
  assert.strictEqual(Core.present(r, "herb:banxia").hit, true);
  assert.strictEqual(r.accuseStep, 1);
  Core.present(r, "p_eu"); var last = Core.present(r, "p_eu");
  assert.strictEqual(last.reset, true);
  assert.strictEqual(r.accuseStep, 0); assert.strictEqual(r.trust, 3); assert.strictEqual(r.accuseFails, 1);
  Core.present(r, "herb:banxia");
  var done = Core.present(r, "ev_led");
  assert.strictEqual(done.done, true); assert.strictEqual(r.phase, "done");
});
test("指認 ✕／○：信任全失過一次後，之前出示錯的打 ✕、出示對的打 ○（2026-12-30）", function () {
  var r = atAccuse();
  Core.present(r, "ev_led");                       // 第 1 輪錯
  assert.deepStrictEqual(Core.accuseMarks(r), { crossed: [], circled: null }, "信任全失前不提示");
  Core.present(r, "herb:banxia");                  // 第 1 輪對
  Core.present(r, "p_eu"); Core.present(r, "tes_eu");   // 第 2 輪錯 2 次 → 信任歸零
  assert.strictEqual(r.accuseFails, 1); assert.strictEqual(r.accuseStep, 0);
  assert.deepStrictEqual(Core.accuseMarks(r), { crossed: ["ev_led"], circled: "herb:banxia" }, "第 1 輪");
  assert.strictEqual(Core.present(r, "ev_led").hit, false, "打 ✕ 的卡仍可出示，照樣算錯");
  assert.deepStrictEqual(r.amiss["0"], ["ev_led"], "不重複記");
  Core.present(r, "herb:banxia");
  assert.deepStrictEqual(Core.accuseMarks(r), { crossed: ["p_eu", "tes_eu"], circled: null }, "第 2 輪還沒出示對過");
  var copy = JSON.parse(JSON.stringify(r)); copy.amiss["1"].push("p_eu", 3); copy.ahit["9"] = 5; delete copy.ahit["0"];
  copy.ahit["0"] = "herb:banxia"; Core.normalizeRun(Core.getCase(r.caseId), copy);
  assert.deepStrictEqual(copy.amiss["1"], ["p_eu", "tes_eu"]); assert.strictEqual(copy.ahit["9"], undefined);
  var fresh = atAccuse(); fresh.amiss = { "0": ["ev_led"] }; fresh.ahit = { "0": "herb:banxia" };
  assert.deepStrictEqual(Core.accuseMarks(fresh).crossed, [], "沒全失過不提示");
  fresh.accuseLost = true;   // 重新調查前全失過（restartNow 帶過來）
  assert.deepStrictEqual(Core.accuseMarks(fresh), { crossed: ["ev_led"], circled: "herb:banxia" });
  copy.accuseLost = "x"; Core.normalizeRun(Core.getCase(r.caseId), copy); assert.strictEqual(copy.accuseLost, false);
  delete copy.amiss; delete copy.ahit; Core.normalizeRun(Core.getCase(r.caseId), copy);
  assert.deepStrictEqual(copy.amiss, {}); assert.deepStrictEqual(copy.ahit, {});
});
test("rating：公式（暫定）", function () {
  var base = { submits: 1, mispresent: 0, accuseFails: 0, hours: 3 };
  assert.strictEqual(Core.rating(base), "S");
  assert.strictEqual(Core.rating({ submits: 1, mispresent: 0, accuseFails: 0, hours: 2 }), "S");
  assert.strictEqual(Core.rating({ submits: 2, mispresent: 0, accuseFails: 0, hours: 0 }), "A");
  assert.strictEqual(Core.rating({ submits: 2, mispresent: 1, accuseFails: 1, hours: 0 }), "B");
  assert.strictEqual(Core.rating({ submits: 4, mispresent: 2, accuseFails: 1, hours: 0 }), "C");
});
test("deepOption：放對應卡選該項，沒放選 none", function () {
  var r = atAccuse();
  assert.strictEqual(Core.deepOption(TCASE, r).key, "none");
  Core.placeCard(r, "deep", "tes_eu");
  assert.strictEqual(Core.deepOption(TCASE, r).key, "none");
});
test("finish：記評價、解鎖下一案、記圖鑑與獨語與人物", function () {
  var s = Core.newSave();
  var r = start8(s, "case0");
  Core.visit(r, "s_sick"); Core.move(r, "p2"); Core.visit(r, "s_pot"); Core.visit(r, "s_led");
  Core.move(r, "p1"); Core.visit(r, "s_talk");
  // 病人證言 tes_pt 也拿來放深層臆測
  Core.giveRemedy(r, "pt", ["shengjiang", "gancao"]);
  Core.identify(r, "ev_tu", "banxia");
  assert.deepStrictEqual(Core.finish(s, r), { error: "phase" });
  Core.toBoard(r);
  Core.placeCard(r, "who", "p_eu"); Core.placeCard(r, "what", "herb:banxia");
  Core.placeCard(r, "how", "tes_eu"); Core.placeCard(r, "why", "ev_led"); Core.placeCard(r, "deep", "tes_pt");
  Core.submit(r); Core.present(r, "re_look") ; Core.present(r, "herb:banxia"); Core.present(r, "ev_led");
  var res = Core.finish(s, r);
  assert.strictEqual(res.rating, "A");   // mispresent 1（re_look 沒拿到 → 不持有，算錯）
  assert.deepStrictEqual(res.monologues, ["case0:main", "case0:a"]);
  assert.strictEqual(s.cases.case0.best, "A"); assert.strictEqual(s.cases.case0.cleared, true);
  assert.strictEqual(s.cases.case0.run, null);
  assert.ok(s.unlocked.indexOf("case1") >= 0);
  assert.strictEqual(s.herbsSeen.banxia, true);
  assert.strictEqual(s.monologues["case0:a"], true);
  assert.strictEqual(s.castSeen.maomao, true);
});

// ===== 最終審查修正（2026-11-24）=====
test("backToInvestigate：自願進推理板、時辰有剩才能返回調查", function () {
  var r = start8(Core.newSave(), "case0");
  assert.deepStrictEqual(Core.backToInvestigate(r), { error: "phase" });   // 還在調查
  Core.toBoard(r);
  assert.deepStrictEqual(Core.backToInvestigate(r), { ok: true });
  assert.strictEqual(r.phase, "investigate");
  r.hours = 1; Core.visit(r, "s_sick");                                     // 時辰用完 → 強制推理板
  assert.strictEqual(r.phase, "board");
  assert.deepStrictEqual(Core.backToInvestigate(r), { error: "hours" });
  assert.strictEqual(r.phase, "board");
  var a = atAccuse();
  assert.deepStrictEqual(Core.backToInvestigate(a), { error: "phase" });
});
test("normalizeRun：案件不符丟棄、補齊病人與推理板欄位", function () {
  assert.strictEqual(Core.normalizeRun(TCASE, null), null);
  var r = start8(Core.newSave(), "case0");
  assert.strictEqual(Core.normalizeRun(TCASE, Object.assign({}, r, { caseId: "case1" })), null);
  delete r.patients.pt; delete r.board.deep; delete r.board.why;
  var n = Core.normalizeRun(TCASE, r);
  assert.strictEqual(n, r);
  assert.deepStrictEqual(r.patients.pt, { level: 0, cured: false, lost: false });
  assert.ok("deep" in r.board && "why" in r.board);
  assert.strictEqual(r.board.deep, null);
  r.patients.pt = {};
  Core.normalizeRun(TCASE, r);
  assert.deepStrictEqual(r.patients.pt, { level: 0, cured: false, lost: false });
  r.board = "x";
  Core.normalizeRun(TCASE, r);
  assert.deepStrictEqual(r.board, { who: null, what: null, how: null, why: null, deep: null });
});
test("identify：重選同一味藥材不再扣時辰", function () {
  var r = ready(), h0 = r.hours;
  Core.identify(r, "ev_tu", "tiannanxing");
  assert.strictEqual(r.hours, h0 - 1);
  assert.deepStrictEqual(Core.identify(r, "ev_tu", "tiannanxing"), { ok: true });
  assert.strictEqual(r.hours, h0 - 1);
});
test("原型鍵（__proto__ 等）不會被當成案件、藥材或卡片", function () {
  ["__proto__", "constructor", "toString", "hasOwnProperty"].forEach(function (k) {
    assert.strictEqual(Core.getCase(k), null, "getCase " + k);
    assert.strictEqual(Herbs.get(k), null, "Herbs.get " + k);
    assert.strictEqual(Core.cardInfo(TCASE, k), null, "cardInfo " + k);
  });
});

// ===== 擴張計畫 M1：疑點、推論卡、小劇場、追問 =====
var MCASE = Object.assign({}, TCASE, {
  id: "case_m1",
  places: [
    { id: "p1", name: "宿舍", spots: [
      { id: "s_sick", kind: "look", label: "看病人", gives: ["sym"], text: "口舌發麻" },
      { id: "s_talk", kind: "talk", label: "問人", gives: ["p_eu"], text: "不知道" },
      { id: "s_deep", kind: "look", label: "裡層", requires: ["inf_a"], gives: ["ev_tu"], text: "芋頭" }
    ] },
    { id: "p2", name: "廚房", spots: [{ id: "s_led", kind: "look", label: "帳", gives: ["ev_led"], text: "帳本" }] }
  ],
  cards: Object.assign({}, TCASE.cards, { inf_a: { kind: "inference", name: "推論A", text: "" } }),
  requiredPuzzles: ["q1"],
  puzzles: [
    { id: "q1", question: "哪兩件事連得起來？", requires: ["sym"], answer: ["sym", "p_eu"], gives: ["inf_a"], hint: "", lines: [{ who: "maomao", text: "想通了" }],
      miss: { who: "maomao", text: "不對" } },
    { id: "q2", question: "還沒出現", requires: ["ev_led"], answer: ["ev_led"], gives: ["tes_eu"], lines: [] }
  ],
  skits: [
    { id: "k_start", title: "開場後", when: { type: "start", ref: null }, lines: [{ who: null, text: "a" }] },
    { id: "k_card", title: "取得", when: { type: "card", ref: "inf_a" }, lines: [{ who: null, text: "b" }] },
    { id: "k_miss", title: "答錯", when: { type: "missed", ref: "q1" }, lines: [{ who: null, text: "c" }] },
    { id: "k_spot", title: "查看前", when: { type: "spot", ref: "s_led" }, lines: [{ who: null, text: "d" }] },
    { id: "k_board", title: "推理前", when: { type: "board", ref: null }, lines: [{ who: null, text: "e" }] }
  ],
  presses: [
    { spot: "s_talk", card: "sym", gives: ["tes_eu"], cost: 0, lines: [{ who: null, text: "招了" }] },
    { spot: "s_talk", card: null, gives: [], cost: 1, lines: [{ who: null, text: "走開" }] }
  ]
});
Core.registerCase(MCASE);
function m1Run() { var s = Core.newSave(); s.unlocked.push("case_m1"); return Core.startCase(s, "case_m1"); }

test("疑點答錯：選的卡裡不在正解中的劃叉，選對的那張不劃（2026-12-30）", function () {
  var run = m1Run();
  Core.visit(run, "s_sick"); Core.visit(run, "s_talk"); Core.move(run, "p2"); Core.visit(run, "s_led");
  var wrong = run.cards.filter(function (c) { return c !== "sym" && c !== "p_eu"; })[0];
  assert.ok(wrong, "手上要有一張不是正解的卡");
  var miss = Core.answerPuzzle(run, "q1", ["sym", wrong]);
  assert.strictEqual(miss.hit, false);
  assert.deepStrictEqual(miss.crossed, [wrong]);
  assert.deepStrictEqual(Core.puzzleList(run)[0].crossed, [wrong], "只劃叉確定不是的，選對的 sym 不劃");
  // 劃叉的卡仍可選、可交（只是畫面上變淡），答錯照樣算一次，不重複記
  var again = Core.answerPuzzle(run, "q1", ["p_eu", wrong]);
  assert.strictEqual(again.hit, false); assert.deepStrictEqual(again.crossed, []);
  assert.strictEqual(run.qtries.q1, 2); assert.deepStrictEqual(run.qx.q1, [wrong]);
  var copy = JSON.parse(JSON.stringify(run)); copy.qx.q1.push(wrong, 5); Core.normalizeRun(MCASE, copy);
  assert.deepStrictEqual(copy.qx.q1, [wrong], "存檔正規化：去重、去掉不是字串的");
  copy.qx.q1.push("sym"); Core.normalizeRun(MCASE, copy);
  assert.deepStrictEqual(copy.qx.q1, [wrong], "劇本改了正解時，劃叉過的正解卡要拿掉，不能卡關");
  run.qx.q1.push("p_eu");
  assert.deepStrictEqual(Core.puzzleList(run)[0].crossed, [wrong], "顯示與作答也排除正解");
  run.qx.q1.pop();
  delete copy.qx; Core.normalizeRun(MCASE, copy); assert.deepStrictEqual(copy.qx, {}, "舊存檔沒有 qx");
  assert.strictEqual(Core.answerPuzzle(run, "q1", ["sym", "p_eu"]).hit, true);
});

test("M1 疑點：出現條件、答錯不扣時辰、答對得推論卡並打開裡層調查點", function () {
  var run = m1Run();
  assert.deepStrictEqual(Core.puzzleList(run), [], "還沒有 sym 時不出現");
  Core.visit(run, "s_sick");
  var list = Core.puzzleList(run);
  assert.strictEqual(list.length, 1); assert.strictEqual(list[0].slots, 2); assert.strictEqual(list[0].required, true);
  assert.strictEqual(Core.answerPuzzle(run, "q1", ["sym"]).error, "count");
  assert.strictEqual(Core.answerPuzzle(run, "q1", ["sym", "sym"]).error, "card", "同一張卡不能放兩格");
  assert.strictEqual(Core.answerPuzzle(run, "q1", ["sym", "p_eu"]).error, "card", "沒有的卡");
  Core.visit(run, "s_talk");
  var h = run.hours;
  assert.strictEqual(Core.answerPuzzle(run, "q2", ["ev_led"]).error, "puzzle", "還沒出現的疑點不能答");
  var hit = Core.answerPuzzle(run, "q1", ["p_eu", "sym"]);   // 順序不拘
  assert.strictEqual(hit.hit, true);
  assert.strictEqual(run.hours, h, "作答不花時辰");
  assert.ok(run.cards.indexOf("inf_a") >= 0);
  assert.deepStrictEqual(hit.lines, [{ who: "maomao", text: "想通了" }]);
  assert.strictEqual(Core.answerPuzzle(run, "q1", ["sym", "p_eu"]).error, "done");
  assert.strictEqual(Core.spotOpen(run, MCASE.places[0].spots[2]), true, "推論卡打開裡層");
});

test("M1 疑點：答錯回傳答錯台詞並記次數", function () {
  var run = m1Run();
  Core.visit(run, "s_sick"); Core.visit(run, "s_talk"); Core.move(run, "p2"); Core.visit(run, "s_led");
  var r = Core.answerPuzzle(run, "q1", ["sym", "ev_led"]);
  assert.strictEqual(r.hit, false); assert.deepStrictEqual(r.miss, { who: "maomao", text: "不對" });
  assert.strictEqual(Core.puzzleList(run)[0].tries, 1);
});

test("M1 必要疑點：沒解開不能自願進推理板，解開後可以；時辰用完照樣強制進入", function () {
  var run = m1Run();
  Core.visit(run, "s_sick"); Core.visit(run, "s_talk");
  var r = Core.toBoard(run);
  assert.strictEqual(r.error, "puzzles"); assert.deepStrictEqual(r.left, ["q1"]); assert.strictEqual(run.phase, "investigate");
  Core.answerPuzzle(run, "q1", ["sym", "p_eu"]);
  assert.deepStrictEqual(Core.toBoard(run), { ok: true }); assert.strictEqual(run.phase, "board");
  var run2 = m1Run(); run2.hours = 1; Core.visit(run2, "s_sick");
  assert.strictEqual(run2.phase, "board", "時辰用完不受必要疑點限制");
  Core.visit(run2, "s_talk");
  assert.strictEqual(Core.answerPuzzle(run2, "q1", ["sym", "p_eu"]).error, "card", "推理板上也能答（這裡是因為沒問到人而缺卡）");
});

test("M1 小劇場：條件成立只播一次；查看前由 visit 回傳", function () {
  var run = m1Run();
  assert.deepStrictEqual(Core.takeSkits(run).map(function (k) { return k.id; }), ["k_start"]);
  assert.deepStrictEqual(Core.takeSkits(run), [], "不重播");
  Core.visit(run, "s_sick"); Core.visit(run, "s_talk");
  Core.answerPuzzle(run, "q1", ["p_eu", "sym"]);
  assert.deepStrictEqual(Core.takeSkits(run).map(function (k) { return k.id; }), ["k_card"]);
  Core.move(run, "p2");
  var v = Core.visit(run, "s_led");
  assert.deepStrictEqual(v.skits.map(function (k) { return k.id; }), ["k_spot"]);
  assert.deepStrictEqual(Core.takeSkits(run), [], "查看前的小劇場不會再由 takeSkits 播");
  Core.toBoard(run);
  assert.deepStrictEqual(Core.takeSkits(run).map(function (k) { return k.id; }), ["k_board"]);
  var run3 = m1Run(); Core.visit(run3, "s_sick"); Core.visit(run3, "s_talk"); Core.move(run3, "p2"); Core.visit(run3, "s_led");
  Core.takeSkits(run3);
  Core.answerPuzzle(run3, "q1", ["sym", "ev_led"]);
  assert.deepStrictEqual(Core.takeSkits(run3).map(function (k) { return k.id; }), ["k_miss"]);
});

test("M1 追問：問過才能追問；對的卡得證言（時辰 0）、重複只重播；錯的卡花 1 時辰", function () {
  var run = m1Run();
  assert.strictEqual(Core.canPress(run, "s_talk"), false, "還沒問過");
  Core.visit(run, "s_sick"); Core.visit(run, "s_talk");
  assert.strictEqual(Core.canPress(run, "s_talk"), true);
  assert.strictEqual(Core.canPress(run, "s_sick"), false, "查看點沒有追問");
  var h = run.hours;
  var hit = Core.press(run, "s_talk", "sym");
  assert.strictEqual(hit.hit, true); assert.deepStrictEqual(hit.gives, ["tes_eu"]); assert.strictEqual(run.hours, h);
  assert.ok(run.cards.indexOf("tes_eu") >= 0);
  var again = Core.press(run, "s_talk", "sym");
  assert.strictEqual(again.repeat, true); assert.deepStrictEqual(again.gives, []);
  var miss = Core.press(run, "s_talk", "p_eu");
  assert.strictEqual(miss.hit, false); assert.strictEqual(miss.lines[0].text, "走開"); assert.strictEqual(run.hours, h - 1);
  assert.strictEqual(Core.press(run, "s_talk", "ev_led").error, "card", "沒有的卡");
  Core.move(run, "p2");
  assert.strictEqual(Core.press(run, "s_talk", "sym").error, "spot", "不在同一個場所");
});

test("M1 讀檔：舊存檔的 run 補上 solved／qtries／skits／pressed", function () {
  var run = m1Run();
  delete run.solved; delete run.qtries; run.skits = []; run.pressed = null;
  Core.normalizeRun(MCASE, run);
  ["solved", "qtries", "skits", "pressed", "followed"].forEach(function (k) { assert.deepStrictEqual(run[k], {}, k); });
});

test("M3b：存檔的 world 欄位補齊；壞資料丟掉", function () {
  assert.deepStrictEqual(Core.newSave().world, { met: {}, observed: {}, talked: {} });
  var s = Core.normalizeSave({ v: 2, world: { met: { xiaoman: true }, observed: [1], talked: "x" } });
  assert.deepStrictEqual(s.world, { met: { xiaoman: true }, observed: {}, talked: {} });
  assert.deepStrictEqual(Core.normalizeSave({ v: 2, world: [1] }).world, { met: {}, observed: {}, talked: {} });
});

test("M3c：存檔的 money／passes／chores 補齊；壞資料丟掉", function () {
  var n = Core.newSave();
  assert.strictEqual(n.money, 0); assert.strictEqual(n.passes, 0); assert.deepStrictEqual(n.chores, { day: 0, done: {} });
  var s = Core.normalizeSave({ v: 2, money: 5.7, passes: -2, chores: { day: "3", done: { l1: 1 } } });
  assert.strictEqual(s.money, 5); assert.strictEqual(s.passes, 0); assert.deepStrictEqual(s.chores, { day: 3, done: { l1: 1 } });
  s = Core.normalizeSave({ v: 2, money: "abc", chores: [1] });
  assert.strictEqual(s.money, 0); assert.deepStrictEqual(s.chores, { day: 0, done: {} });
});
test("M4：存檔的 trust／quests 補齊；壞資料丟掉", function () {
  var n = Core.newSave();
  assert.deepStrictEqual(n.trust, {}); assert.deepStrictEqual(n.quests, {});
  var s = Core.normalizeSave({ v: 2, trust: { xiaoman: 2.6, qin: 9, zhou: -1, bad: "x" }, quests: { a_1: "done", a_2: "open", a_3: "maybe", a_4: 1 } });
  assert.deepStrictEqual(s.trust, { xiaoman: 2, qin: 5 }, "取整數、夾在 0～5、0 以下與非數字丟掉");
  assert.deepStrictEqual(s.quests, { a_1: "done", a_2: "open" });
  s = Core.normalizeSave({ v: 2, trust: [1], quests: "x" });
  assert.deepStrictEqual(s.trust, {}); assert.deepStrictEqual(s.quests, {});
});
test("M4：trustOf／addTrust 夾在 0～TRUST_MAX", function () {
  var s = Core.newSave();
  assert.strictEqual(Core.TRUST_MAX, 5);
  assert.strictEqual(Core.trustOf(s, "xiaoman"), 0);
  assert.strictEqual(Core.addTrust(s, "xiaoman", 2), 2);
  assert.strictEqual(Core.addTrust(s, "xiaoman", 9), 5);
  assert.strictEqual(Core.trustOf(s, "xiaoman"), 5);
  assert.strictEqual(Core.addTrust(s, "xiaoman", -9), 0);
  s.trust = null;
  assert.strictEqual(Core.trustOf(s, "xiaoman"), 0, "trust 壞掉時當 0");
  assert.strictEqual(Core.addTrust(s, "qin", 1), 1); assert.deepStrictEqual(s.trust, { qin: 1 });
});
test("M5：藥箱（上限、放進、拿出、gainHerb）", function () {
  var s = Core.newSave();
  assert.strictEqual(Core.SATCHEL_MAX, 12);
  assert.strictEqual(Core.satchelAdd(s, "gancao", 10), 10);
  assert.strictEqual(Core.satchelAdd(s, "bohe", 5), 2, "只放得下 2 個");
  assert.strictEqual(Core.satchelCount(s), 12);
  var g = Core.gainHerb(s, "jiegeng");
  assert.deepStrictEqual(g, { fresh: true, stored: false }, "滿了：只記藥材冊");
  assert.strictEqual(s.herbsSeen.jiegeng, true);
  assert.strictEqual(Core.satchelTake(s, "bohe", 3), false); assert.strictEqual(Core.satchelTake(s, "bohe", 2), true);
  assert.strictEqual(Core.satchelHas(s, "bohe"), false); assert.ok(!("bohe" in s.satchel), "拿光就刪掉");
  assert.deepStrictEqual(Core.gainHerb(s, "jiegeng"), { fresh: false, stored: true });
  s.satchel = null;
  assert.strictEqual(Core.satchelCount(s), 0, "壞掉時當空的");
});
test("M5～M6：存檔新欄位正規化", function () {
  var s = Core.normalizeSave({ v: 2, satchel: { gancao: 2.5, x: -1, y: "a" }, gathered: { garden: 3 }, formulas: { fm_a: true, fm_b: 1 },
    requests: { rq_a: 2 }, reqDay: { dorm: 4 }, placesSeen: { dorm: true }, aftermath: [{ caseId: "case0", day: 2 }, 5, { caseId: 1 }], outing: 3 });
  assert.deepStrictEqual(s.satchel, { gancao: 2 }); assert.deepStrictEqual(s.gathered, { garden: 3 });
  assert.deepStrictEqual(s.formulas, { fm_a: true }); assert.deepStrictEqual(s.requests, { rq_a: 2 });
  assert.deepStrictEqual(s.reqDay, { dorm: 4 }); assert.deepStrictEqual(s.placesSeen, { dorm: true });
  assert.deepStrictEqual(s.aftermath, [{ caseId: "case0", day: 2 }]); assert.strictEqual(s.outing, 3);
  var big = Core.normalizeSave({ v: 2, satchel: { bohe: 10, gancao: 5, juhua: 1 } });
  assert.deepStrictEqual(big.satchel, { bohe: 10, gancao: 2 }, "總數截到上限");
  var n = Core.normalizeSave({ v: 2 });
  assert.deepStrictEqual([n.satchel, n.formulas, n.aftermath, n.outing], [{}, {}, [], 0]);
});

test("M5e：調查點的時段／日／信賴條件、小劇場「日 N 時段」、餘韻", function () {
  var D = JSON.parse(JSON.stringify(TCASE));
  D.id = "case_m5e";
  D.places[0].spots.push(
    { id: "s_night", kind: "look", label: "夜裡看", slots: ["night"], gives: [], text: "" },
    { id: "s_day2", kind: "look", label: "第二天", day: 2, gives: [], text: "" },
    { id: "s_trust", kind: "talk", label: "熟人", trust: { who: "xiaoman", n: 2 }, gives: [], text: "" });
  D.skits = [{ id: "sk_t", title: "時", when: { type: "time", ref: null, day: 1, slot: "dusk" }, lines: [{ who: null, text: "暮" }] }];
  D.aftermath = { trust: [{ who: "xiaoman", n: 1 }], lines: [{ who: null, text: "後來" }] };
  Core.registerCase(D);
  var s = Core.newSave(); s.unlocked.push("case_m5e"); s.time = 0;
  var r = Core.startCase(s, "case_m5e", { world: true });
  assert.strictEqual(r.t0, 0);
  var sp = function (id) { return D.places[0].spots.filter(function (x) { return x.id === id; })[0]; };
  assert.strictEqual(Core.spotOpen(r, sp("s_night"), s), false, "早上看不到夜的調查點");
  assert.strictEqual(Core.spotOpen(r, sp("s_day2"), s), false);
  assert.strictEqual(Core.spotOpen(r, sp("s_trust"), s), false, "信賴不夠");
  assert.strictEqual(Core.spotOpen(r, sp("s_trust")), false, "沒給存檔：信賴調查點一律不開");
  assert.deepStrictEqual(Core.visit(r, "s_trust", s), { error: "locked" });
  Core.addTrust(s, "xiaoman", 2);
  assert.strictEqual(Core.spotOpen(r, sp("s_trust"), s), true);
  assert.strictEqual(Core.skitDue(r, D.skits[0]), false);
  r.spent = 6;   // 暮
  assert.strictEqual(Core.skitDue(r, D.skits[0]), true);
  r.spent = 9;   // 夜
  assert.strictEqual(Core.spotOpen(r, sp("s_night"), s), true);
  r.spent = 12;  // 第二天早上
  assert.strictEqual(Core.spotOpen(r, sp("s_day2"), s), true);
  assert.strictEqual(Core.spotOpen(r, sp("s_night"), s), false);
  assert.strictEqual(Core.runClock(r).day, 2); assert.strictEqual(Core.runClock(r).slot, "morning");
  // 晚開始：t0 以開始的時刻為準
  var s2 = Core.newSave(); s2.unlocked.push("case_m5e"); s2.time = 12 + 3;
  var r2 = Core.startCase(s2, "case_m5e", { world: true });
  assert.strictEqual(r2.t0, 15); assert.strictEqual(Core.runClock(r2).day, 1);
  // 舊存檔沒有 t0：用 startDay 推
  var old = JSON.parse(JSON.stringify(r2)); delete old.t0;
  assert.strictEqual(Core.normalizeRun(D, JSON.parse(JSON.stringify(old))).t0, 12, "沒有存檔：用 startDay 的早上");
  old.spent = 4; old.synced = 4;
  assert.strictEqual(Core.normalizeRun(D, old, { time: 19 }).t0, 15, "日曆模式：save.time－synced");
  // 餘韻：第一次結案給信賴，隔天早上才播
  var s3 = Core.newSave(); s3.unlocked.push("case_m5e"); s3.time = 0;
  var r3 = Core.startCase(s3, "case_m5e", { world: true });
  r3.phase = "done";
  Core.finish(s3, r3);
  assert.strictEqual(Core.trustOf(s3, "xiaoman"), 1);
  assert.strictEqual(s3.aftermath.length, 1);
  s3.active = null;
  var today = Math.floor(s3.time / 12);
  s3.time = today * 12;
  assert.deepStrictEqual(Core.takeAftermath(s3), [], "當天不播");
  s3.time = (today + 1) * 12;
  var due = Core.takeAftermath(s3);
  assert.strictEqual(due.length, 1); assert.strictEqual(due[0].lines[0].text, "後來");
  assert.deepStrictEqual(due[0].gives, [{ who: "xiaoman", n: 1, total: 1 }]);
  assert.deepStrictEqual(s3.aftermath, [], "播過就清掉");
  // 重新結案不再給
  r3.phase = "done"; Core.finish(s3, r3);
  assert.strictEqual(Core.trustOf(s3, "xiaoman"), 1);
  var kept = Core.normalizeSave({ v: 2, aftermath: [{ caseId: "case0", day: 2, gives: [{ who: "zhou", n: 1, total: 1 }, 3] }] });
  assert.deepStrictEqual(kept.aftermath[0].gives, [{ who: "zhou", n: 1, total: 1 }]);
});

test("賞錢、餘韻獎勵：第一次結案給賞錢；餘韻播的時候給獎勵；重玩不再給；舊存檔補發一次", function () {
  var D = JSON.parse(JSON.stringify(TCASE));
  D.id = "case_pay"; D.bounty = 200;
  D.aftermath = { trust: [{ who: "xiaoman", n: 1 }], gives: [{ kind: "money", n: 30 }, { kind: "herb", id: "gancao" }, { kind: "learn", id: "pishuang" }, { kind: "pass", n: 1 }],
    lines: [{ who: null, text: "後來" }] };
  Core.registerCase(D); Core.CASE_ORDER.push("case_pay");
  try {
    var s = Core.newSave(); s.unlocked.push("case_pay");
    var r = Core.startCase(s, "case_pay", { world: true }); r.phase = "done";
    var res = Core.finish(s, r);
    assert.strictEqual(res.bounty, 200); assert.strictEqual(s.money, 200, "賞錢當場進錢袋"); assert.strictEqual(s.passes, 0, "餘韻的獎勵還沒給");
    s.time = 12 * (Math.floor(s.time / 12) + 1);
    var due = Core.takeAftermath(s);
    assert.deepStrictEqual(due[0].extras, [{ kind: "money", n: 30 }, { kind: "herb", id: "gancao", fresh: true, stored: true }, { kind: "learn", id: "pishuang", fresh: true }, { kind: "pass", n: 1 }]);
    assert.strictEqual(s.money, 230); assert.strictEqual(s.passes, 1); assert.strictEqual(s.herbsSeen.pishuang, true);
    assert.strictEqual(Core.satchelOf(s, "gancao"), 1); assert.strictEqual(Core.satchelOf(s, "pishuang"), 0, "見識不進藥箱");
    r = Core.startCase(s, "case_pay"); r.phase = "done";
    assert.strictEqual(Core.finish(s, r).bounty, 0, "重玩沒有賞錢"); assert.strictEqual(s.money, 230); assert.deepStrictEqual(s.aftermath, []);
    assert.deepStrictEqual(Core.backfill(s), { money: 0, stories: 0 }, "給過的不補");
    // 舊存檔：通關時還沒有賞錢與餘韻
    var o = Core.normalizeSave({ v: 2, time: 40, unlocked: ["case0"], cases: { case_pay: { cleared: true, best: "S" } } });
    assert.deepStrictEqual(Core.backfill(o), { money: 200, stories: 1 }); assert.strictEqual(o.money, 200); assert.strictEqual(Core.trustOf(o, "xiaoman"), 1);
    o = Core.normalizeSave(JSON.parse(JSON.stringify(o)));
    assert.deepStrictEqual(Core.backfill(o), { money: 0, stories: 0 }, "存過檔再讀，不會補第二次");
    assert.strictEqual(Core.takeAftermath(o).length, 1);
  } finally { Core.CASE_ORDER.pop(); }
});

test("boardShort：缺正解的卡、或某段辯解沒有卡可反駁，就提示湊不齊；能用疑點補上的不算缺", function () {
  var s = Core.newSave(), r = start8(s, "case0"), d = Core.getCase("case0");
  assert.strictEqual(Core.boardShort(r), true, "什麼都沒查");
  Core.SLOTS.forEach(function (k) { Core.addCard(r, d.solution[k]); });
  d.rebuttals.forEach(function (b) { Core.addCard(r, b.accepts[0]); });
  assert.strictEqual(Core.boardShort(r), false);
  r.cards = r.cards.filter(function (c) { return c !== d.solution.why; });
  assert.strictEqual(Core.boardShort(r), true, "少一張正解");
  // 少的那張能從疑點推出來（連鎖兩段）就不算缺，而且不會真的改到 run
  var old = d.puzzles, before = JSON.stringify(r);
  d.puzzles = [{ id: "t2", question: "", requires: ["t_mid"], answer: ["t_mid"], gives: [d.solution.why] },
    { id: "t1", question: "", requires: [], answer: [d.solution.who], gives: ["t_mid"] }];
  try { assert.strictEqual(Core.boardShort(r), false, "兩段疑點可以補上"); } finally { d.puzzles = old; }
  assert.strictEqual(JSON.stringify(r), before);
});
test("重新鑑定換掉藥材卡時，推理板上的舊卡一起清掉；讀檔時也清", function () {
  var d = Core.getCase("case0"), r = start8(Core.newSave(), "case0"), ev = Object.keys(d.cards).filter(function (k) { return d.cards[k].herb === "banxia"; })[0];
  Core.addCard(r, ev); Core.identify(r, ev, "banxia"); r.phase = "board";
  assert.ok(Core.placeCard(r, "what", "herb:banxia").ok);
  r.phase = "investigate"; Core.identify(r, ev, "tiannanxing");
  assert.strictEqual(r.board.what, null, "手上沒有生半夏了");
  r.board.who = "p_none"; Core.normalizeRun(d, r);
  assert.strictEqual(r.board.who, null);
});
test("指認中缺反駁的卡：時辰還有剩就能回去調查、不多算提交；不缺或時辰用完就不行", function () {
  var d = Core.getCase("case0"), r = start8(Core.newSave(), "case0"), last = d.rebuttals[d.rebuttals.length - 1];
  Core.SLOTS.forEach(function (k) { Core.addCard(r, d.solution[k]); });
  d.rebuttals.forEach(function (b) { Core.addCard(r, b.accepts[0]); });
  r.phase = "accuse"; r.submits = 1;
  assert.deepStrictEqual(Core.backToInvestigate(r), { error: "phase" }, "卡夠用時不能中途離開指認");
  var old = last.accepts;
  last.accepts = ["t_none"];
  try {
    r.hours = 0; assert.deepStrictEqual(Core.backToInvestigate(r), { error: "hours" });
    r.hours = 5; r.trust = 1; assert.ok(Core.backToInvestigate(r).ok);
    assert.strictEqual(r.phase, "investigate"); assert.strictEqual(r.submits, 0); assert.strictEqual(r.trust, 3);
  } finally { last.accepts = old; }
});
test("時辰用完追加：只在被強制送進推理板時，改回調查＋EXTRA_HOURS；每追加一次評價扣 1 分、也不算剩餘時辰加分", function () {
  var r = start8(Core.newSave(), "case0");
  assert.deepStrictEqual(Core.extendTime(r), { error: "phase" }, "調查中不能追加");
  r.phase = "board"; r.hours = 2;
  assert.deepStrictEqual(Core.extendTime(r), { error: "phase" }, "自願進推理板（時辰有剩）不追加");
  r.phase = "investigate"; r.hours = 1; Core.move(r, Core.getCase("case0").places.filter(function (p) { return p.id !== r.place; })[0].id);
  assert.strictEqual(r.phase, "board"); assert.strictEqual(r.hours, 0);
  var res = Core.extendTime(r);
  assert.ok(res.ok); assert.strictEqual(res.hours, Core.EXTRA_HOURS);
  assert.strictEqual(r.phase, "investigate"); assert.strictEqual(r.hours, 3); assert.strictEqual(r.extended, 1); assert.strictEqual(r.returned, true);
  r.hours = 0; r.phase = "board"; assert.ok(Core.extendTime(r).ok); assert.strictEqual(r.extended, 2, "每次用完都可以再判斷追加");
  r.submits = 1; r.mispresent = 0; r.accuseFails = 0; r.hours = 3;
  // 2026-12-30 使用者指定「追加會降低評價」：舊規格只拿不到加分，現在每次再扣 1 分（10 − 2 = 8 → A）
  assert.strictEqual(Core.rating(r), "A", "追加 2 次：10 − 2 ＝ 8 分");
  r.extended = 1; r.submits = 3; assert.strictEqual(Core.rating(r), "B", "追加 1 次＋多提交 2 次：10 − 2 − 1 ＝ 7 分");
  delete r.extended; r.submits = 1; assert.strictEqual(Core.rating(r), "S");
});
test("bookRead：舊存檔沒有欄位、壞資料都能載入", function () {
  [undefined, null, [], "x"].forEach(function (v) {
    var raw = JSON.parse(JSON.stringify(Core.newSave())); if (v === undefined) delete raw.bookRead; else raw.bookRead = v;
    assert.deepStrictEqual(Object.assign({}, Core.normalizeSave(raw).bookRead), {});
  });
  var ok = JSON.parse(JSON.stringify(Core.newSave())); ok.bookRead = { banxia: 2, gancao: "x", caowu: -1 };
  var got = Core.normalizeSave(ok).bookRead;
  assert.strictEqual(got.banxia, 2); assert.ok(!(got.gancao > 0)); assert.ok(!(got.caowu > 0));
});
console.log("\n" + passed + " passed");
