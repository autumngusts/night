// 少女藥師的獨語（yakushi）日課規則檢查（M3c）。執行：node tools/yakushi_check/chores_check.js
"use strict";
var path = require("path"), assert = require("assert");
var SRC = path.join(__dirname, "..", "..", "static_src");
global.PriTestYakushiHerbs = require(path.join(SRC, "yakushi_herbs.js"));
var Core = require(path.join(SRC, "yakushi_core.js"));
global.PriTestYakushiCore = Core;
var Ch = require(path.join(SRC, "yakushi_chores.js"));
var passed = 0;
function test(name, fn) { fn(); passed++; console.log("ok - " + name); }

function q(id, gives) {
  return { id: id, title: id, lines: [{ who: null, text: "演出" }], ask: "問？", options: ["甲", "乙", "丙"], answer: 1,
    gives: gives || [], right: [{ who: null, text: "對" }], wrong: [{ who: null, text: "錯" }] };
}
Ch.registerChores({ types: [
  { id: "laundry", name: "洗衣", place: "a", questions: [q("l1", [{ kind: "money", n: 2 }, { kind: "pass", n: 1 }, { kind: "herb", id: "gancao" }]), q("l2"), q("l3")] },
  { id: "carry", name: "搬藥", place: "b", questions: [q("c1"), q("c2"), q("c3")] }
] });
Core.registerCase({ id: "case0", title: "測", hours: 6, startPlace: "p", cast: [], startCards: [], places: [{ id: "p", name: "p", spots: [] }], cards: {}, follows: [] });
Core.registerCalendar({ volumes: [{ id: 1, title: "一", season: "" }], entries: [{ caseId: "case0", volume: 1, day: 1, days: 2 }] });

test("typeAt／type", function () {
  assert.strictEqual(Ch.typeAt("a").id, "laundry");
  assert.strictEqual(Ch.typeAt("zz"), null);
  assert.strictEqual(Ch.type("carry").name, "搬藥");
});
test("available：只有早上、一天一次", function () {
  var s = Core.newSave();
  assert.deepStrictEqual(Ch.available(s), { ok: true });
  s.time = 3;
  assert.deepStrictEqual(Ch.available(s), { error: "slot" });
  s.time = 12; s.chores.day = 2;
  assert.deepStrictEqual(Ch.available(s), { error: "done" });
  assert.strictEqual(Ch.doneToday(s), true);
});
test("questionFor：同一天出同一題；先出還沒答對過的", function () {
  var s = Core.newSave(), a = Ch.questionFor(s, "laundry").id;
  assert.strictEqual(Ch.questionFor(s, "laundry").id, a, "同一天同一題");
  s.chores.done = { l1: 1, l2: 1 };
  assert.strictEqual(Ch.questionFor(s, "laundry").id, "l3", "只剩 l3 沒答對過");
  s.chores.done = { l1: 1, l2: 1, l3: 1 };
  assert.ok(["l1", "l2", "l3"].indexOf(Ch.questionFor(s, "laundry").id) >= 0, "全答對過就從全部選");
  assert.strictEqual(Ch.questionFor(s, "zz"), null);
});
test("answer 答對：工錢＋獲得、耗 1 時段、記錄", function () {
  var s = Core.newSave();
  var r = Ch.answer(s, "laundry", "l1", 1);
  assert.strictEqual(r.ok, true); assert.strictEqual(r.correct, true); assert.strictEqual(r.lines[0].text, "對");
  assert.strictEqual(r.pay, Ch.CHORE_BASE_PAY);
  assert.strictEqual(s.money, Ch.CHORE_BASE_PAY + 2); assert.strictEqual(s.passes, 1); assert.strictEqual(s.herbsSeen.gancao, true);
  assert.strictEqual(r.gives[2].fresh, true, "第一次認得的藥材");
  assert.strictEqual(s.satchel.gancao, 1, "M5：藥材也放進藥箱"); assert.strictEqual(r.gives[2].stored, true);
  assert.strictEqual(s.time, 3); assert.strictEqual(s.chores.day, 1); assert.strictEqual(s.chores.done.l1, 1);
  assert.deepStrictEqual(Ch.answer(s, "laundry", "l2", 1), { error: "slot" }, "已經不是早上");
  s.time = 12;
  assert.ok(Ch.answer(s, "carry", "c1", 1).ok, "隔天早上可以再做");
});
test("answer 答錯：只有工錢；已答對過的題不會被改成 0", function () {
  var s = Core.newSave();
  var r = Ch.answer(s, "laundry", "l1", 0);
  assert.strictEqual(r.correct, false); assert.strictEqual(r.lines[0].text, "錯"); assert.deepStrictEqual(r.gives, []);
  assert.strictEqual(s.money, Ch.CHORE_BASE_PAY); assert.strictEqual(s.passes, 0); assert.strictEqual(s.herbsSeen.gancao, undefined);
  assert.strictEqual(s.chores.done.l1, 0);
  s.time = 12; s.chores.done.l2 = 1;
  Ch.answer(s, "laundry", "l2", 0);
  assert.strictEqual(s.chores.done.l2, 1);
});
test("answer：壞參數；推理中不能做；案件中做會扣案件時辰", function () {
  var s = Core.newSave();
  assert.deepStrictEqual(Ch.answer(s, "zz", "l1", 1), { error: "bad" });
  assert.deepStrictEqual(Ch.answer(s, "laundry", "c1", 1), { error: "bad" }, "別種日課的題");
  assert.deepStrictEqual(Ch.answer(s, "laundry", "l1", 9), { error: "bad" });
  var run = Core.startCase(s, "case0", { world: true });
  var h = run.hours;
  assert.ok(Ch.answer(s, "laundry", "l1", 1).ok);
  assert.strictEqual(run.hours, h - 3);
  var s2 = Core.newSave(), run2 = Core.startCase(s2, "case0", { world: true });
  run2.phase = "board";
  assert.deepStrictEqual(Ch.available(s2), { error: "busy" });
  assert.deepStrictEqual(Ch.answer(s2, "laundry", "l1", 1), { error: "busy" });
  assert.strictEqual(s2.money, 0);
});

test("answer：已經認得的藥材 fresh 是 false；題庫資料不被改到", function () {
  var s = Core.newSave(); s.herbsSeen.gancao = true;
  var r = Ch.answer(s, "laundry", "l1", 1);
  assert.strictEqual(r.gives[2].fresh, false);
  assert.strictEqual(Ch.type("laundry").questions[0].gives[2].fresh, undefined);
});
test("questionFor：出題不受日課在清單中的位置影響", function () {
  var s = Core.newSave(), before = Ch.questionFor(s, "carry").id, def = Ch.getChores();
  Ch.registerChores({ types: [def.types[1], def.types[0]] });
  assert.strictEqual(Ch.questionFor(s, "carry").id, before);
  Ch.registerChores(def);
});

console.log("\n" + passed + " passed");
