// 少女藥師的獨語（yakushi）藥箱、採藥、市集、調製、委託、風物的規則檢查（M5～M6）。執行：node tools/yakushi_check/items_check.js
"use strict";
var path = require("path"), assert = require("assert");
var SRC = path.join(__dirname, "..", "..", "static_src");
global.PriTestYakushiHerbs = require(path.join(SRC, "yakushi_herbs.js"));
require(path.join(SRC, "yakushi_herbs_clear.js")); require(path.join(SRC, "yakushi_herbs_boudoir.js"));
var Core = require(path.join(SRC, "yakushi_core.js"));
global.PriTestYakushiCore = Core;
var MapR = require(path.join(SRC, "yakushi_map.js"));
global.PriTestYakushiMap = MapR;
var I = require(path.join(SRC, "yakushi_items.js"));
var passed = 0;
function test(name, fn) { fn(); passed++; console.log("ok - " + name); }
function L(t) { return [{ who: null, text: t }]; }

Core.registerCase({ id: "case0", title: "測", hours: 6, startPlace: "p", cast: [], startCards: [], places: [{ id: "p", name: "p", spots: [] }],
  cards: {}, follows: [], medicineBox: ["gancao"], patients: [{ id: "pt", name: "病", remedy: ["bohe"], gives: "tes" }] });
Core.registerCalendar({ volumes: [{ id: 1, title: "一", season: "春" }, { id: 2, title: "二", season: "夏" }],
  entries: [{ caseId: "case0", volume: 1, day: 1, days: 2, place: "a" }, { caseId: "case1", volume: 2, day: 10, days: 2, place: "a" }] });
MapR.registerWorld({
  areas: [{ id: "inner", name: "內廷", bg: null }],
  places: [
    { id: "a", name: "甲", area: "inner", pos: [0, 0, 10, 10], bg: null, open: 1, text: "甲處", facilities: ["brew", "board", "specimen"] },
    { id: "b", name: "乙", area: "inner", pos: [50, 0, 10, 10], bg: null, open: 1, text: "乙處", facilities: ["market"] },
    { id: "c", name: "丙", area: "inner", pos: [50, 50, 10, 10], bg: null, open: 2, text: "丙處", facilities: [] }
  ],
  paths: [], walkers: [],
  people: { xiaoman: { id: "xiaoman", looks: "辮子", observe: {}, contact: {}, schedule: { base: {}, overrides: [] } } },
  gather: { a: { "1": ["bohe", "juhua"], "2": ["jinyinhua"] }, c: { "2": ["bohe"] } },
  market: { b: { "1": [{ id: "gancao", price: 2 }] } }, shopNames: { b: "後門" },
  specimen: { a: { title: "櫃子", text: "只能看", vols: { "1": [{ id: "juhua", price: 3 }], "2": [{ id: "jinyinhua", price: 1 }] } } },
  formulas: [{ id: "fm_tea", name: "薄荷茶", herbs: ["bohe", "gancao"], effect: "清爽", hint: "涼涼的葉子加甜根", text: "說明" }],
  requests: [
    { id: "rq_1", title: "一", place: "a", needs: { day: 0, vol: 0, cleared: [] }, item: { kind: "herb", id: "gancao", n: 2 },
      gives: [{ kind: "money", n: 3 }, { kind: "trust", who: "xiaoman", n: 1 }], repeat: false, ask: L("要甘草"), done: L("謝謝一") },
    { id: "rq_2", title: "二", place: "a", needs: { day: 3, vol: 0, cleared: [] }, item: { kind: "formula", id: "fm_tea", n: 1 },
      gives: [{ kind: "herb", id: "juhua" }], repeat: true, ask: L("要茶"), done: L("謝謝二") },
    { id: "rq_3", title: "三", place: "a", needs: { day: 0, vol: 0, cleared: ["case0"] }, item: { kind: "herb", id: "bohe", n: 1 },
      gives: [{ kind: "pass", n: 1 }], repeat: false, ask: L("要薄荷"), done: L("謝謝三") },
    { id: "rq_4", title: "四", place: "a", needs: { day: 5, vol: 0, cleared: [] }, item: { kind: "herb", id: "bohe", n: 1 },
      gives: [{ kind: "money", n: 1 }], repeat: false, ask: L("四"), done: L("四") },
    { id: "rq_5", title: "五", place: "a", needs: { day: 5, vol: 0, cleared: [] }, item: { kind: "herb", id: "bohe", n: 1 },
      gives: [{ kind: "money", n: 1 }], repeat: false, ask: L("五"), done: L("五") }
  ],
  codex: [
    { id: "cu_a", title: "開", text: "t", unlock: { kind: "start" } },
    { id: "cu_b", title: "卷", text: "t", unlock: { kind: "volume", n: 2 } },
    { id: "cu_c", title: "委", text: "t", unlock: { kind: "request", id: "rq_1" } },
    { id: "cu_d", title: "日", text: "t", unlock: { kind: "chore", id: "l1" } }
  ]
});
function fresh() { var s = Core.newSave(); s.time = 0; return s; }

test("採藥：第 1 卷的清單、確定性、一天一次、耗 1 時段", function () {
  var s = fresh();
  assert.deepStrictEqual(I.gatherList(s, "a"), ["bohe", "juhua"]);
  var r = I.gather(s, "a");
  assert.strictEqual(r.ok, true); assert.ok(["bohe", "juhua"].indexOf(r.id) >= 0);
  assert.strictEqual(r.fresh, true); assert.strictEqual(r.stored, true);
  assert.strictEqual(s.time, 3); assert.strictEqual(Core.satchelOf(s, r.id), 1); assert.strictEqual(s.herbsSeen[r.id], true);
  assert.deepStrictEqual(I.gather(s, "a"), { error: "done" }, "同一天第二次");
  var s2 = fresh(), r2 = I.gather(s2, "a");
  assert.strictEqual(r2.id, r.id, "同一天同一地點同一味");
});
test("採藥：夜不行、沒清單不行、地點沒開不行、藥箱滿不行；第 2 卷換清單", function () {
  var s = fresh(); s.time = 9;
  assert.deepStrictEqual(I.canGather(s, "a"), { error: "slot" });
  s.time = 0;
  assert.deepStrictEqual(I.canGather(s, "b"), { error: "none" });
  assert.deepStrictEqual(I.canGather(s, "c"), { error: "none" }, "丙處第 2 卷才開");
  s.satchel = { gancao: 12 };
  assert.deepStrictEqual(I.canGather(s, "a"), { error: "full" });
  s = fresh(); s.time = 9 * 12;   // 第 10 日＝第 2 卷
  assert.deepStrictEqual(I.gatherList(s, "a"), ["jinyinhua"]);
  assert.strictEqual(I.gather(s, "c").id, "bohe");
});
test("標本：付錢記進藥材冊、不進藥箱、不耗時段；認得的再看不用錢；錢不夠、沒有的味、推理中不行", function () {
  var s = fresh(); s.money = 4;
  assert.deepStrictEqual(I.specimen(s, "a").list.map(function (x) { return x.id; }), ["juhua"], "第 2 卷的還看不到");
  assert.strictEqual(I.specimen(s, "b"), null); assert.strictEqual(I.shopName("b"), "後門"); assert.strictEqual(I.shopName("a"), "");
  assert.deepStrictEqual(I.look(s, "a", "juhua"), { ok: true, id: "juhua", price: 3, fresh: true });
  assert.strictEqual(s.money, 1); assert.strictEqual(s.time, 0); assert.strictEqual(s.herbsSeen.juhua, true); assert.strictEqual(Core.satchelCount(s), 0);
  assert.deepStrictEqual(I.look(s, "a", "juhua"), { ok: true, id: "juhua", price: 0, fresh: false });
  assert.strictEqual(s.money, 1);
  assert.deepStrictEqual(I.look(s, "a", "jinyinhua"), { error: "none" }); assert.deepStrictEqual(I.look(s, "b", "gancao"), { error: "none" });
  s.time = 9 * 12; s.money = 0;   // 第 2 卷：前一卷的還在，後面接新的
  assert.deepStrictEqual(I.specimen(s, "a").list.map(function (x) { return x.id; }), ["juhua", "jinyinhua"]);
  assert.deepStrictEqual(I.look(s, "a", "jinyinhua"), { error: "money" });
  s = fresh(); s.money = 9; s.unlocked = ["case0"];
  Core.startCase(s, "case0", { world: true }); Core.activeRun(s).phase = "board";
  assert.deepStrictEqual(I.look(s, "a", "juhua"), { error: "busy" }); assert.strictEqual(s.money, 9);
});
test("採藥：推理中不行", function () {
  var s = fresh(); s.unlocked = ["case0"];
  Core.startCase(s, "case0", { world: true }); Core.activeRun(s).phase = "board";
  assert.deepStrictEqual(I.canGather(s, "a"), { error: "busy" });
});
test("市集：買 1 個，扣錢、不耗時段；錢不夠、藥箱滿、不在清單", function () {
  var s = fresh(); s.money = 3;
  var r = I.buy(s, "b", "gancao");
  assert.deepStrictEqual(r, { ok: true, id: "gancao", price: 2, fresh: true });
  assert.strictEqual(s.money, 1); assert.strictEqual(s.time, 0); assert.strictEqual(Core.satchelOf(s, "gancao"), 1);
  assert.deepStrictEqual(I.buy(s, "b", "gancao"), { error: "money" });
  assert.deepStrictEqual(I.buy(s, "b", "bohe"), { error: "none" });
  assert.deepStrictEqual(I.buy(s, "a", "gancao"), { error: "none" }, "甲處沒有市集");
  s.money = 9; s.satchel = { bohe: 12 };
  assert.deepStrictEqual(I.buy(s, "b", "gancao"), { error: "full" });
});
test("調製：符合方劑才消耗藥材、方劑進藥箱與方劑冊；不符合只耗時段", function () {
  var s = fresh(); s.satchel = { bohe: 1, gancao: 1, juhua: 1 };
  assert.deepStrictEqual(I.brew(s, "b", ["bohe", "gancao"]), { error: "none" }, "乙處不能調製");
  assert.deepStrictEqual(I.brew(s, "a", ["bohe"]), { error: "count" });
  assert.deepStrictEqual(I.brew(s, "a", ["bohe", "bohe"]), { error: "count" });
  assert.deepStrictEqual(I.brew(s, "a", ["bohe", "jinyinhua"]), { error: "satchel" });
  var miss = I.brew(s, "a", ["bohe", "juhua"]);
  assert.deepStrictEqual(miss, { ok: true, hit: false }); assert.strictEqual(s.time, 3);
  assert.deepStrictEqual(s.satchel, { bohe: 1, gancao: 1, juhua: 1 });
  var hit = I.brew(s, "a", ["gancao", "bohe"]);
  assert.strictEqual(hit.hit, true); assert.strictEqual(hit.formula.id, "fm_tea"); assert.strictEqual(hit.fresh, true);
  assert.deepStrictEqual(s.satchel, { juhua: 1, fm_tea: 1 }); assert.strictEqual(s.formulas.fm_tea, true);
  assert.deepStrictEqual(I.formulaBook(s).map(function (x) { return x.known; }), [true]);
});
test("委託板：條件、每板最多 2 件、交付扣物品給獎勵、不可重複的做完就不見", function () {
  var s = fresh();
  assert.deepStrictEqual(I.requestsAt(s, "a").map(function (r) { return r.id; }), ["rq_1"], "rq_2 要第 3 日、rq_3 要通關");
  assert.deepStrictEqual(I.requestsAt(s, "b"), [], "乙處沒有委託板");
  assert.deepStrictEqual(I.deliverRequest(s, "a", "rq_1"), { error: "item" }, "甘草要 2 個");
  s.satchel = { gancao: 2 };
  var r = I.deliverRequest(s, "a", "rq_1");
  assert.strictEqual(r.ok, true); assert.strictEqual(r.lines[0].text, "謝謝一");
  assert.deepStrictEqual(r.gives, [{ kind: "money", n: 3 }, { kind: "trust", who: "xiaoman", n: 1, total: 1 }]);
  assert.strictEqual(s.money, 3); assert.deepStrictEqual(s.satchel, {}); assert.strictEqual(s.time, 3);
  assert.strictEqual(s.requests.rq_1, 1);
  assert.deepStrictEqual(I.requestsAt(s, "a"), []);
  s.time = 2 * 12; s.cases.case0 = { cleared: true };
  var ids = I.requestsAt(s, "a").map(function (x) { return x.id; });
  assert.strictEqual(ids.length, 2); assert.ok(ids.indexOf("rq_2") >= 0 && ids.indexOf("rq_3") >= 0);
});
test("委託板：只限卷 N 的過了那一卷就不再出現；當季的每天有一件；平常的每一件都輪得到（2026-12-28）", function () {
  var W = MapR.getWorld(), old = W.requests, s = fresh(), seen = {}, i;
  function rq(id, needs) { return { id: id, title: id, place: "a", needs: needs, item: { kind: "herb", id: "gancao", n: 1 }, gives: [], lines: L(id), done: L(id) }; }
  W.requests = [];
  for (i = 0; i < 12; i++) W.requests.push(rq("rq_n" + i, { day: 0, vol: 0, cleared: [] }));
  for (i = 0; i < 12; i++) { s.time = i * 12; I.requestsAt(s, "a").forEach(function (r) { seen[r.id] = 1; }); }
  assert.strictEqual(Object.keys(seen).length, 12, "件數是 3 的倍數時也都要輪到");
  W.requests.push(rq("rq_o1", { day: 0, vol: 0, only: 1, cleared: [] }), rq("rq_o2", { day: 0, vol: 0, only: 2, cleared: [] }));
  s.time = 0;
  var ids = I.requestsAt(s, "a").map(function (r) { return r.id; });
  assert.strictEqual(ids.length, 2); assert.ok(ids.indexOf("rq_o1") >= 0 && ids.indexOf("rq_o2") < 0, ids.join());
  s.time = 10 * 12;
  ids = I.requestsAt(s, "a").map(function (r) { return r.id; });
  assert.ok(ids.indexOf("rq_o2") >= 0 && ids.indexOf("rq_o1") < 0, ids.join());
  W.requests = old;
});
test("委託板：可重複的當天做完就收起來，隔天再出現；方劑也能交", function () {
  var s = fresh(); s.time = 2 * 12; s.satchel = { fm_tea: 1 };
  var r = I.deliverRequest(s, "a", "rq_2");
  assert.strictEqual(r.ok, true); assert.deepStrictEqual(r.gives, [{ kind: "herb", id: "juhua", fresh: true, stored: true }]);
  assert.ok(I.requestsAt(s, "a").every(function (x) { return x.id !== "rq_2"; }), "今天收起來");
  s.time = 3 * 12;
  assert.ok(I.requestsAt(s, "a").some(function (x) { return x.id === "rq_2"; }), "隔天再出現");
});
test("委託板：板上 5 件時，同一天連續交付也最多 2 件（qa 2026-12-17）", function () {
  var s = fresh(); s.time = 4 * 12; s.cases.case0 = { cleared: true };
  s.satchel = { gancao: 4, bohe: 4, fm_tea: 2 };
  var n = 0, guard = 0;
  while (I.requestsAt(s, "a").length && guard++ < 10) {
    var r = I.requestsAt(s, "a")[0];
    assert.strictEqual(I.deliverRequest(s, "a", r.id).ok, true);
    s.time = 4 * 12; n++;
  }
  assert.strictEqual(n, 2);
});
test("風物冊：開始／卷／委託／日課題", function () {
  var s = fresh();
  assert.deepStrictEqual(I.codexBook(s).map(function (x) { return x.open; }), [true, false, false, false]);
  s.time = 9 * 12; s.requests = { rq_1: 1 }; s.chores.done = { l1: 1 };
  assert.deepStrictEqual(I.codexBook(s).map(function (x) { return x.open; }), [true, true, true, true]);
});
test("場所冊：第一次打開地點才記；不存在的地點不記", function () {
  var s = fresh();
  assert.strictEqual(I.seePlace(s, "a"), true); assert.strictEqual(I.seePlace(s, "a"), false);
  I.seePlace(s, "zz");
  assert.deepStrictEqual(s.placesSeen, { a: true });
  assert.deepStrictEqual(I.placeBook(s).map(function (x) { return x.open; }), [true, false, false]);
});
test("調藥：日曆模式可以用自己藥箱的藥材（不消耗）；回顧模式不行", function () {
  var s = fresh(); s.satchel = { bohe: 1, fm_tea: 1 };
  var run = Core.startCase(s, "case0", { world: true });
  assert.deepStrictEqual(Core.remedyBox(s, run), ["gancao", "bohe"], "方劑不算藥材");
  var r = Core.giveRemedy(run, "pt", ["bohe"], Core.remedyBox(s, run));
  assert.strictEqual(r.cured, true); assert.strictEqual(Core.satchelOf(s, "bohe"), 1);
  run.world = false;
  assert.deepStrictEqual(Core.remedyBox(s, run), ["gancao"]);
});

console.log("\n" + passed + " passed");
