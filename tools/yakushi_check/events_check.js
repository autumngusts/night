// 少女藥師的獨語（yakushi）：小事件的規則與實際資料的檢查。
// 前置：py -3 generate.py。執行：node tools/yakushi_check/events_check.js
"use strict";
var path = require("path"), assert = require("assert");
var SRC = path.join(__dirname, "..", "..", "static_src"), DIST = path.join(__dirname, "..", "..", "dist", "static");
var Herbs = require(path.join(SRC, "yakushi_herbs.js"));
Herbs.CATS.forEach(function (c) { require(path.join(SRC, "yakushi_herbs_" + c + ".js")); });
var Core = require(path.join(SRC, "yakushi_core.js")), MapR = require(path.join(SRC, "yakushi_map.js"));
var Items = require(path.join(SRC, "yakushi_items.js")), Ev = require(path.join(SRC, "yakushi_events.js"));
Core.CASE_ORDER.forEach(function (id) { require(path.join(DIST, "yakushi_case_" + id.slice(4) + ".js")); });
require(path.join(DIST, "yakushi_calendar.js"));
require(path.join(DIST, "yakushi_world.js"));
var passed = 0;
function test(name, fn) { fn(); passed++; console.log("ok - " + name); }

// 這件小事件剛好可以做的存檔；宮外的地點就直接站在那個區域
function ready(e) {
  var s = Core.newSave();
  e.cleared.forEach(function (id) { s.cases[id] = { cleared: true }; });
  s.time = (e.day - 1) * Core.HOURS_PER_DAY + ["morning", "noon", "dusk", "night"].indexOf(e.slots[0]) * Core.HOURS_PER_SLOT;
  if (MapR.areaOf(e.place) !== MapR.homeArea()) { s.outing = e.day; s.outArea = MapR.areaOf(e.place); }
  return s;
}
function seeAll(s, e) { e.looks.forEach(function (l) { assert.ok(Ev.look(s, e.id, l.id).ok); }); }
var M = Ev.get("se_mantou"), T = Ev.get("se_thief");

test("每一件：第一次就答對，花 1 時段，拿到獎勵與額外獎勵，之後不再出現", function () {
  assert.strictEqual(Ev.list().length, 8);
  Ev.list().forEach(function (e) {
    var s = ready(e), t0 = s.time;
    assert.deepStrictEqual(Ev.marks(s).filter(function (m) { return m.id === e.id; }), [{ id: e.id, place: e.place, open: true }], e.id);
    assert.strictEqual(Ev.start(s, e.id).fresh, true);
    assert.strictEqual(Ev.start(s, e.id).fresh, false, "接著查：不重播開場");
    assert.deepStrictEqual(Ev.answer(s, e.id, e.answer), { error: "look" }, "沒看完不能答");
    seeAll(s, e);
    assert.strictEqual(s.time, t0, "查看不花時間");
    var r = Ev.answer(s, e.id, e.answer);
    assert.ok(r.ok && r.correct && r.first);
    assert.strictEqual(r.gives.length, e.gives.length + e.bonus.length);
    assert.strictEqual(s.time, t0 + Core.HOURS_PER_SLOT);
    assert.strictEqual(Ev.at(s, e.place), null);
    assert.ok(Ev.look(s, e.id, e.looks[0].id).error, "結束後不能再拿一次");
    assert.ok(Ev.answer(s, e.id, e.answer).error);
  });
});
test("答錯：不花時間、可以重選、同一個不能再選，額外獎勵沒了", function () {
  var s = ready(M), t0 = s.time, bad = M.answer === 0 ? 1 : 0;
  Ev.start(s, M.id); seeAll(s, M);
  var r = Ev.answer(s, M.id, bad);
  assert.ok(r.ok && !r.correct && r.lines.length && s.time === t0 && s.money === 0);
  assert.deepStrictEqual(Ev.answer(s, M.id, bad), { error: "bad" });
  r = Ev.answer(s, M.id, M.answer);
  assert.ok(r.correct && !r.first);
  assert.strictEqual(r.gives.length, M.gives.length);
  [-1, 9, NaN, "0"].forEach(function (x) { var q = ready(M); seeAll(q, M); assert.ok(Ev.answer(q, M.id, x).error); });
});
test("出現條件：日子、通關、大案件進行中不出現、時段、宮外；錯過也一直留著", function () {
  var s = ready(M); s.time = 0;
  assert.strictEqual(Ev.at(s, M.place), null, "日子還沒到");
  s = ready(M); s.cases = {};
  assert.strictEqual(Ev.at(s, M.place), null, "還沒通關序章");
  s = ready(M); s.time += 200 * Core.HOURS_PER_DAY;
  assert.ok(Ev.at(s, M.place).open, "錯過不消失");
  s.time += 3 * Core.HOURS_PER_SLOT;
  assert.strictEqual(Ev.at(s, M.place).open, false, "夜裡：看得到「？」但做不了");
  assert.deepStrictEqual(Ev.start(s, M.id), { error: "slot" });
  s = ready(M); s.unlocked = ["case0", "case1"];
  assert.ok(!Core.startCase(s, "case1", { world: true }).error);
  assert.strictEqual(Ev.marks(s).length, 0, "大案件進行中");
  s = ready(T); s.outing = 0; s.outArea = "";
  assert.ok(Ev.at(s, T.place), "人在宮裡也看得到提示");
  assert.deepStrictEqual(Ev.start(s, T.id), { error: "away" });
});
test("查到一半開始大案件：先收起來，結案後接著查", function () {
  var s = ready(M); s.unlocked = ["case0", "case1"];
  Ev.start(s, M.id); Ev.look(s, M.id, M.looks[0].id);
  Core.startCase(s, "case1", { world: true });
  assert.strictEqual(Ev.at(s, M.place), null);
  assert.ok(Ev.look(s, M.id, M.looks[1].id).error);
  s.active = null; s.cases.case1 = { cleared: true };
  assert.strictEqual(Ev.start(s, M.id).fresh, false);
  assert.strictEqual(Ev.left(s, M.id), M.looks.length - 1);
});
test("同一個地點有兩件：先給現在做得了的那件，做完才換下一件", function () {
  var g = Ev.get("se_guest"), p = Ev.get("se_poem"), s = ready(p);
  s.cases.case2 = { cleared: true };
  assert.strictEqual(g.place, p.place);
  assert.strictEqual(Ev.marks(s).filter(function (m) { return m.place === g.place; }).length, 2);
  Ev.start(s, g.id); seeAll(s, g); assert.ok(Ev.answer(s, g.id, g.answer).correct);
  assert.strictEqual(Ev.at(s, g.place).id, p.id);
  s = ready(p); s.cases.case2 = { cleared: true }; s.time -= Core.HOURS_PER_SLOT;
  assert.strictEqual(Ev.at(s, g.place).id, g.id, "午：只有客人那件做得了");
});
test("宮外：暮答對之後到了夜裡，自動回宮", function () {
  var s = ready(T); s.time = (T.day - 1) * Core.HOURS_PER_DAY + 2 * Core.HOURS_PER_SLOT;
  assert.ok(MapR.isOut(s)); Ev.start(s, T.id); seeAll(s, T);
  assert.ok(Ev.answer(s, T.id, T.answer).correct);
  assert.ok(!MapR.isOut(s) && Core.clockOf(s.time).slot === "night");
});
test("存檔：進度留得住；舊存檔、壞資料不會出錯", function () {
  var s = ready(M);
  Ev.start(s, M.id); Ev.look(s, M.id, M.looks[0].id);
  var n = Core.normalizeSave(JSON.parse(JSON.stringify(s)));
  assert.deepStrictEqual(n.events, s.events);
  var old = JSON.parse(JSON.stringify(s)); delete old.events;
  assert.deepStrictEqual(Core.normalizeSave(old).events, {});
  old.events = { se_mantou: { seen: "x", tried: [M.answer, "a", M.answer], done: "yes" }, b: null, c: 3 };
  n = Core.normalizeSave(old);
  assert.deepStrictEqual(n.events, { se_mantou: { open: false, seen: [], tried: [M.answer], done: false } });
  seeAll(n, M);
  var r = Ev.answer(n, M.id, M.answer);
  assert.ok(r.correct && !r.first, "壞存檔也答得了正解，但沒有額外獎勵");
});
test("風物冊：結束後打開", function () {
  Ev.list().forEach(function (e) {
    var x = Items.codex().filter(function (c) { return c.unlock.kind === "event" && c.unlock.id === e.id; })[0], s = ready(e);
    assert.ok(x, e.id + " 沒有風物");
    assert.strictEqual(Items.codexOpen(s, x), false);
    Ev.start(s, e.id); seeAll(s, e);
    assert.strictEqual(Items.codexOpen(s, x), false);
    Ev.answer(s, e.id, e.answer);
    assert.strictEqual(Items.codexOpen(s, x), true);
  });
});
test("資料：每個錯選項都有回應；毒物不能當獎勵", function () {
  Ev.list().forEach(function (e) {
    e.options.forEach(function (o, i) { assert.strictEqual(!!e.wrong[i], i !== e.answer, e.id + " " + o); });
    e.gives.concat(e.bonus).forEach(function (g) {
      if (g.kind !== "herb") return;
      var h = Herbs.get(g.id);
      assert.ok(h.cat !== "poison" && h.cat !== "mineral" && !(h.danger >= 2), e.id + " " + h.name);
    });
  });
});
console.log("\n" + passed + " passed");
