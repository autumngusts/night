// 少女藥師的獨語（yakushi）支線規則檢查（M4）。執行：node tools/yakushi_check/bonds_check.js
"use strict";
var path = require("path"), assert = require("assert");
var SRC = path.join(__dirname, "..", "..", "static_src");
global.PriTestYakushiHerbs = require(path.join(SRC, "yakushi_herbs.js"));
var Core = require(path.join(SRC, "yakushi_core.js"));
global.PriTestYakushiCore = Core;
var MapR = require(path.join(SRC, "yakushi_map.js"));
global.PriTestYakushiMap = MapR;
var B = require(path.join(SRC, "yakushi_bonds.js"));
var passed = 0;
function test(name, fn) { fn(); passed++; console.log("ok - " + name); }
function L(t) { return [{ who: null, text: t }]; }

Core.registerCase({ id: "case0", title: "測", hours: 6, startPlace: "p", cast: [], startCards: [], places: [{ id: "p", name: "p", spots: [] }], cards: {}, follows: [] });
Core.registerCalendar({ volumes: [{ id: 1, title: "一", season: "" }], entries: [{ caseId: "case0", volume: 1, day: 1, days: 2, place: "a" }] });
MapR.registerWorld({
  areas: [{ id: "inner", name: "內廷", bg: null }],
  places: [
    { id: "a", name: "甲", area: "inner", pos: [0, 0, 10, 10], bg: null, open: 1, text: "" },
    { id: "b", name: "乙", area: "inner", pos: [50, 0, 10, 10], bg: null, open: 1, text: "" }
  ],
  paths: [], walkers: [],
  people: {
    xiaoman: {
      id: "xiaoman", looks: "辮子", observe: {}, contact: { first: L("初次"), "default": L("平常") },
      schedule: { base: { morning: { place: "a", doing: "洗衣" }, noon: { place: "b", doing: "吃" }, dusk: { place: "a", doing: "坐" } }, overrides: [] },
      quests: [
        { id: "xiaoman_1", title: "家書", hint: "湊錢", place: "a", needs: { day: 2, trust: 0, cleared: [] },
          finish: { kind: "money", n: 2 }, gives: [{ kind: "trust", n: 1 }, { kind: "pass", n: 1 }], ask: L("請託一"), done: L("完成一") },
        { id: "xiaoman_2", title: "咳嗽", hint: "桔梗", place: null, needs: { day: 0, trust: 1, cleared: ["case0"] },
          finish: { kind: "herb", id: "jiegeng" }, gives: [{ kind: "trust", n: 1 }, { kind: "herb", id: "gancao" }], ask: L("請託二"), done: L("完成二") },
        { id: "xiaoman_3", title: "回信", hint: "說話", place: null, needs: { day: 0, trust: 2, cleared: [] },
          finish: { kind: "talk" }, gives: [{ kind: "money", n: 3 }], ask: L("請託三"), done: L("完成三") }
      ],
      pages: [
        { id: "xiaoman_p1", title: "一", text: "一", unlock: { kind: "met" } },
        { id: "xiaoman_p2", title: "二", text: "二", unlock: { kind: "quest", id: "xiaoman_1" } },
        { id: "xiaoman_p3", title: "三", text: "三", unlock: { kind: "trust", n: 2 } },
        { id: "xiaoman_p4", title: "四", text: "四", unlock: { kind: "case", id: "case0" } }
      ]
    },
    qin: { id: "qin", looks: "女官", observe: {}, contact: { first: L("初"), "default": L("常") },
      schedule: { base: { morning: { place: "b", doing: "巡" } }, overrides: [] } }
  }
});
var DAY2_MORNING = 12;
function fresh() { var s = Core.newSave(); s.time = DAY2_MORNING; s.castSeen.xiaoman = true; return s; }

test("沒有 quests／pages 欄位的人物：當成空的", function () {
  var s = fresh();
  assert.deepStrictEqual(B.quests("qin"), []); assert.deepStrictEqual(B.pagesOf("qin"), []);
  assert.strictEqual(B.current(s, "qin"), null); assert.strictEqual(B.offer(s, "qin"), null);
  assert.deepStrictEqual(B.progress(s, "qin"), { done: 0, total: 0 });
  assert.deepStrictEqual(B.quests("nobody"), []);
});
test("offer：要認識、條件達到、人在指定地點", function () {
  var s = fresh();
  assert.strictEqual(B.offer(s, "xiaoman").id, "xiaoman_1");
  s.castSeen = {};
  assert.strictEqual(B.offer(s, "xiaoman"), null, "還沒認識");
  s = fresh(); s.time = 0;
  assert.strictEqual(B.offer(s, "xiaoman"), null, "第 1 日：還沒到「日 2」");
  s = fresh(); s.time = DAY2_MORNING + 3;
  assert.strictEqual(B.offer(s, "xiaoman"), null, "午在乙處，不在指定的甲處");
  s.time = DAY2_MORNING + 9;
  assert.strictEqual(B.offer(s, "xiaoman"), null, "夜沒有日程＝不在地圖上");
});
test("條件 needs.quests：別人的支線完成才輪到（只接下不算）", function () {
  var q = B.quests("xiaoman")[0], s = fresh();
  q.needs.quests = ["other_1"];
  assert.strictEqual(B.offer(s, "xiaoman"), null, "還沒開始");
  s.quests = { other_1: "open" };
  assert.strictEqual(B.offer(s, "xiaoman"), null, "只有接下");
  s.quests = { other_1: "done" };
  assert.strictEqual(B.offer(s, "xiaoman").id, "xiaoman_1");
  delete q.needs.quests;
});
test("accept：耗 1 時段、記成 open；再 offer 就沒有了", function () {
  var s = fresh();
  var r = B.accept(s, "xiaoman");
  assert.strictEqual(r.ok, true); assert.strictEqual(r.finished, false);
  assert.strictEqual(r.lines[0].text, "請託一"); assert.deepStrictEqual(r.gives, []);
  assert.strictEqual(s.time, DAY2_MORNING + 3);
  assert.strictEqual(B.stateOf(s, "xiaoman_1"), "open");
  assert.strictEqual(B.openQuest(s, "xiaoman").id, "xiaoman_1");
  s.time = DAY2_MORNING;
  assert.strictEqual(B.offer(s, "xiaoman"), null, "已經接了");
  assert.deepStrictEqual(B.accept(s, "xiaoman"), { error: "none" });
});
test("deliver：完成條件（錢）不夠不能交；夠了扣錢、給獎勵、記 done", function () {
  var s = fresh();
  B.accept(s, "xiaoman"); s.time = DAY2_MORNING + 12;   // 隔天早上，人又在甲處
  s.money = 1;
  assert.strictEqual(B.deliverable(s, "xiaoman"), null, "錢不夠");
  s.money = 5;
  var r = B.deliver(s, "xiaoman");
  assert.strictEqual(r.ok, true); assert.strictEqual(r.finished, true); assert.strictEqual(r.paid, 2);
  assert.strictEqual(r.lines[0].text, "完成一");
  assert.deepStrictEqual(r.gives, [{ kind: "trust", n: 1, total: 1 }, { kind: "pass", n: 1 }]);
  assert.strictEqual(s.money, 3); assert.strictEqual(s.passes, 1); assert.strictEqual(Core.trustOf(s, "xiaoman"), 1);
  assert.strictEqual(B.stateOf(s, "xiaoman_1"), "done"); assert.strictEqual(s.time, DAY2_MORNING + 15);
  assert.strictEqual(B.current(s, "xiaoman").id, "xiaoman_2", "做完輪到下一步");
  assert.deepStrictEqual(B.progress(s, "xiaoman"), { done: 1, total: 3 });
});
test("下一步：信賴與通關條件；交藥材＝從藥箱交出 1 個（M5）；藥材獎勵記 fresh／stored", function () {
  var s = fresh(); s.quests = { xiaoman_1: "done" }; s.trust = { xiaoman: 1 };
  assert.strictEqual(B.offer(s, "xiaoman"), null, "case0 還沒通關");
  s.cases.case0 = { cleared: true };
  s.time = DAY2_MORNING + 3;
  assert.strictEqual(B.offer(s, "xiaoman").id, "xiaoman_2", "沒指定地點：人在哪都行");
  B.accept(s, "xiaoman");
  s.herbsSeen.jiegeng = true;
  assert.strictEqual(B.deliverable(s, "xiaoman"), null, "只認得、藥箱裡沒有桔梗");
  s.satchel = { jiegeng: 2 };
  var r = B.deliver(s, "xiaoman");
  assert.strictEqual(r.ok, true); assert.strictEqual(r.paid, 0);
  assert.deepStrictEqual(r.gives, [{ kind: "trust", n: 1, total: 2 }, { kind: "herb", id: "gancao", fresh: true, stored: true }]);
  assert.deepStrictEqual(s.satchel, { jiegeng: 1, gancao: 1 }, "交出 1 個桔梗、甘草放進藥箱");
  assert.strictEqual(s.herbsSeen.gancao, true);
});
test("完成：談話 → 接下當下就完成（只耗 1 時段）", function () {
  var s = fresh(); s.quests = { xiaoman_1: "done", xiaoman_2: "done" }; s.trust = { xiaoman: 2 };
  var r = B.accept(s, "xiaoman");
  assert.strictEqual(r.ok, true); assert.strictEqual(r.finished, true);
  assert.deepStrictEqual(r.lines.map(function (x) { return x.text; }), ["請託三", "完成三"]);
  assert.deepStrictEqual(r.gives, [{ kind: "money", n: 3 }]);
  assert.strictEqual(s.money, 3); assert.strictEqual(s.time, DAY2_MORNING + 3);
  assert.strictEqual(B.stateOf(s, "xiaoman_3"), "done"); assert.strictEqual(B.current(s, "xiaoman"), null);
  assert.deepStrictEqual(B.progress(s, "xiaoman"), { done: 3, total: 3 });
});
test("推理中（run.phase 不是 investigate）不能接、不能交", function () {
  var s = fresh();
  Core.startCase(s, "case0", { world: true });
  Core.activeRun(s).phase = "board";
  assert.deepStrictEqual(B.accept(s, "xiaoman"), { error: "busy" });
  assert.strictEqual(B.stateOf(s, "xiaoman_1"), "none", "失敗時不改狀態");
});
test("pages：認識／支線完成／信賴／通關", function () {
  var s = fresh(); s.castSeen = {};
  assert.deepStrictEqual(B.pages(s, "xiaoman"), [], "還沒認識，一頁都沒有");
  s.castSeen.xiaoman = true;
  assert.deepStrictEqual(B.pages(s, "xiaoman").map(function (p) { return p.id; }), ["xiaoman_p1"]);
  s.quests = { xiaoman_1: "done" }; s.trust = { xiaoman: 2 }; s.cases.case0 = { cleared: true };
  assert.deepStrictEqual(B.pages(s, "xiaoman").map(function (p) { return p.id; }), ["xiaoman_p1", "xiaoman_p2", "xiaoman_p3", "xiaoman_p4"]);
});

console.log("\n" + passed + " passed");
