// 少女藥師的獨語（yakushi）：幕間（卷頭、卷尾、終章、收集獎勵）的規則與實際資料的檢查。
// 前置：py -3 generate.py。執行：node tools/yakushi_check/scenes_check.js
"use strict";
var path = require("path"), assert = require("assert");
var SRC = path.join(__dirname, "..", "..", "static_src"), DIST = path.join(__dirname, "..", "..", "dist", "static");
var Herbs = require(path.join(SRC, "yakushi_herbs.js"));
Herbs.CATS.forEach(function (c) { require(path.join(SRC, "yakushi_herbs_" + c + ".js")); });
var Core = require(path.join(SRC, "yakushi_core.js")), MapR = require(path.join(SRC, "yakushi_map.js"));
["chores", "bonds", "items", "events"].forEach(function (n) { require(path.join(SRC, "yakushi_" + n + ".js")); });
var Sc = require(path.join(SRC, "yakushi_scenes.js"));
Core.CASE_ORDER.forEach(function (id) { require(path.join(DIST, "yakushi_case_" + id.slice(4) + ".js")); });
require(path.join(DIST, "yakushi_calendar.js"));
require(path.join(DIST, "yakushi_world.js"));
var passed = 0;
function test(name, fn) { fn(); passed++; console.log("ok - " + name); }
var DAY = Core.HOURS_PER_DAY, SLOT = Core.HOURS_PER_SLOT;
function save(day, cleared) {
  var s = Core.newSave();
  s.time = (day - 1) * DAY;
  (cleared || []).forEach(function (id) { s.cases[id] = { cleared: true }; });
  return s;
}
function id(s) { var r = Sc.take(s); return r.scene && r.scene.id; }
function firstDay(vol) { return Math.min.apply(null, Core.CASE_ORDER.map(Core.calendarEntry).filter(function (e) { return e && e.volume === vol; }).map(function (e) { return e.day; })); }
var STORY = Sc.list().filter(function (s) { return s.kind !== "collect"; }), COLLECT = Sc.list().filter(function (s) { return s.kind === "collect"; });

test("資料：4 卷各有卷頭與卷尾、最後是終章，收集 10 段；背景地點都存在", function () {
  assert.deepStrictEqual(STORY.map(function (s) { return s.kind + (s.vol || ""); }), ["head1", "tail1", "head2", "tail2", "head3", "tail3", "head4", "tail4", "end"]);
  assert.strictEqual(COLLECT.length, 10);
  Sc.list().forEach(function (s) {
    assert.ok(MapR.place(s.place) && MapR.place(s.place).bg, s.id);
    s.lines.forEach(function (l) { if (l.at) assert.ok(MapR.place(l.at).bg, s.id); });
  });
});

test("照日曆一路玩：每一段剛好播一次，順序正確，沒有錯過", function () {
  var s = save(1), got = [], end = 60;
  var ends = Core.CASE_ORDER.map(function (c) { var e = Core.calendarEntry(c); return { id: c, day: e.day, last: e.day + 1 }; });
  for (var t = 0; t < end * 4; t++) {
    s.time = t * SLOT;
    var day = Math.floor(t / 4) + 1;
    for (var n = 0; n < 5; n++) { var r = Sc.take(s); assert.strictEqual(r.missed, 0, "第 " + day + " 日"); if (!r.scene) break; if (r.scene.kind !== "collect") got.push(r.scene.id); }
    ends.forEach(function (e) { if (e.last === day) s.cases[e.id] = { cleared: true }; });
  }
  assert.deepStrictEqual(got, STORY.map(function (x) { return x.id; }));
});

test("卷頭：第一次開今日就播；播過不再播；不受同時段限制", function () {
  var s = save(1);
  Sc.hold(s);
  assert.strictEqual(id(s), "sc_vol1_head");
  assert.strictEqual(id(s), null);
  assert.strictEqual(id(save(2)), "sc_vol1_head");
});

test("卷尾：要全部通關；餘韻同一個時段不播、下一個時段才播；餘韻還沒播完也不播", function () {
  var s = save(8, ["case0"]);
  s.scenes.sc_vol1_head = true;
  assert.strictEqual(id(s), null, "案 1 還沒辦");
  s.cases.case1 = { cleared: true };
  s.aftermath = [{ id: "x" }];
  assert.strictEqual(id(s), null);
  s.aftermath = []; Sc.hold(s);
  assert.strictEqual(id(s), null);
  s.time += SLOT;
  assert.strictEqual(id(s), "sc_vol1_tail");
});

test("案子拖到隔天就是下一案：餘韻播完，卷尾與下一卷的卷頭接著播，不會錯過", function () {
  [[1, "case1", ["case0", "case1"]], [2, "case2", ["case0", "case1", "case2"]], [3, "case4", ["case0", "case1", "case2", "case3", "case4"]]].forEach(function (a) {
    var s = save(firstDay(a[0] + 1), a[2]);
    STORY.forEach(function (x) { if (x.vol < a[0] || (x.vol === a[0] && x.kind === "head")) s.scenes[x.id] = true; });
    Sc.hold(s); s.aftermath = [{ id: "x" }];
    var r = Sc.take(s);
    assert.strictEqual(r.missed, 0);
    assert.strictEqual(r.scene.id, "sc_vol" + a[0] + "_tail");
    assert.strictEqual(id(s), "sc_vol" + (a[0] + 1) + "_head");
  });
});

test("人在宮外不播，回宮再播", function () {
  var s = save(10, ["case0", "case1"]), city = MapR.getWorld().areas.filter(function (a) { return a.id !== MapR.homeArea(); })[0].id;
  s.outing = 10; s.outArea = city;
  assert.ok(MapR.isOut(s));
  assert.deepStrictEqual(Sc.take(s), { scene: null, gives: [], missed: 0 });
  s.outing = 0; s.outArea = "";
  assert.ok(id(s));
});

test("辦案中不播，也不收", function () {
  var s = save(3, ["case0"]);
  s.unlocked.push("case1");
  assert.ok(!Core.startCase(s, "case1", { world: true }).error);
  assert.ok(Core.activeRun(s));
  assert.deepStrictEqual(Sc.take(s), { scene: null, gives: [], missed: 0 });
  assert.deepStrictEqual(s.scenes, {});
});

test("舊存檔：錯過的卷頭、卷尾直接收進獨語帖，從現在的進度接著播", function () {
  var s = save(firstDay(3), ["case0", "case1", "case2"]), r = Sc.take(s);
  assert.strictEqual(r.missed, 3, "卷 1 頭尾、卷 2 頭");
  assert.strictEqual(r.scene.id, "sc_vol2_tail");
  assert.strictEqual(id(s), "sc_vol3_head");
  assert.ok(Sc.seen(s, "sc_vol1_head"));
  // 全部通關的存檔：只剩最後的卷尾與終章，而且隔一天
  var a = save(45, Core.CASE_ORDER);
  r = Sc.take(a);
  assert.strictEqual(r.missed, 7);
  assert.strictEqual(r.scene.id, "sc_vol4_tail");
  a.time += SLOT;
  var x = id(a);
  assert.ok(x !== "sc_end", "同一天不播終章");
  a.time += DAY;
  assert.strictEqual(id(a), "sc_end");
});

test("收集：差一種不播，夠了才播；門檻與 next 一致；獎勵只給一次", function () {
  var all = Herbs.list().map(function (h) { return h.id; });
  function withHerbs(n) {
    var s = save(2);
    STORY.forEach(function (x) { s.scenes[x.id] = true; });
    COLLECT.forEach(function (x) { if (x.needs.book !== "herb") s.scenes[x.id] = true; });
    s.herbsSeen = {}; all.slice(0, n).forEach(function (h) { s.herbsSeen[h] = true; });
    return s;
  }
  var s = withHerbs(24);
  assert.strictEqual(Sc.next(s, "herb").left, 1);
  assert.strictEqual(id(s), null);
  s = withHerbs(25);
  Core.CASE_ORDER.forEach(function (c) { s.cases[c] = { cleared: true }; });
  assert.deepStrictEqual(Sc.next(s, "herb"), { left: 0, blocked: false });
  var r = Sc.take(s);
  assert.strictEqual(r.scene.id, "sc_herb_25");
  assert.strictEqual(r.gives.length, r.scene.gives.length);
  assert.strictEqual(Sc.next(s, "herb").left, 25);
  s.time += SLOT;
  assert.strictEqual(id(s), null);
  // 一口氣收齊：一個時段一段
  s = withHerbs(100);
  Core.CASE_ORDER.forEach(function (c) { s.cases[c] = { cleared: true }; });
  var got = [];
  for (var i = 0; i < 6; i++) { got.push(id(s)); assert.strictEqual(id(s), null, "同一個時段只播一段"); s.time += SLOT; }
  assert.deepStrictEqual(got, ["sc_herb_25", "sc_herb_50", "sc_herb_75", "sc_herb_100", null, null]);
  assert.strictEqual(Sc.next(s, "herb"), null);
});

test("收集：案件還沒辦到就擋著，圖鑑顯示 blocked；門檻不超過總數", function () {
  COLLECT.forEach(function (x) {
    if (!x.needs.cleared.length) return;
    var s = save(2);
    Sc.list().forEach(function (y) { if (y.id !== x.id) s.scenes[y.id] = true; });
    assert.strictEqual(Sc.next(s, x.needs.book).blocked, true, x.id);
    assert.strictEqual(id(s), null, x.id);
  });
  var W = MapR.getWorld(), total = { herb: Herbs.list().length, formula: W.formulas.length, place: W.places.length, custom: W.codex.length };
  COLLECT.forEach(function (x) { if (total[x.needs.book]) assert.ok(x.needs.n <= total[x.needs.book], x.id); });
});

test("存檔：正規化保留看過的幕間，丟掉壞值；舊存檔補上欄位", function () {
  var s = save(1);
  Sc.take(s);
  var n = Core.normalizeSave(JSON.parse(JSON.stringify(s)));
  assert.deepStrictEqual(n.scenes, { sc_vol1_head: true });
  assert.strictEqual(n.sceneSlot, 1);
  var old = JSON.parse(JSON.stringify(s)); delete old.scenes; delete old.sceneSlot;
  n = Core.normalizeSave(old);
  assert.deepStrictEqual([n.scenes, n.sceneSlot], [{}, 0]);
  old.scenes = { a: 1, b: true }; old.sceneSlot = "x";
  n = Core.normalizeSave(old);
  assert.deepStrictEqual([n.scenes, n.sceneSlot], [{ b: true }, 0]);
});
console.log("\n" + passed + " passed");
