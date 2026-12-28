// 少女藥師的獨語（yakushi）地圖規則檢查（M3b）。執行：node tools/yakushi_check/map_check.js
"use strict";
var path = require("path"), assert = require("assert");
var SRC = path.join(__dirname, "..", "..", "static_src");
global.PriTestYakushiHerbs = require(path.join(SRC, "yakushi_herbs.js"));
var Core = require(path.join(SRC, "yakushi_core.js"));
global.PriTestYakushiCore = Core;
var Map = require(path.join(SRC, "yakushi_map.js"));
var passed = 0;
function test(name, fn) { fn(); passed++; console.log("ok - " + name); }
function near(a, b, msg) { assert.ok(Math.abs(a - b) < 0.05, msg + "：" + a + " ≠ " + b); }

var TCASE = {
  id: "case0", title: "測試", hours: 8, startPlace: "p1", cast: [], startCards: [],
  places: [{ id: "p1", name: "某處", spots: [] }],
  cards: { ev_x: { kind: "evidence", name: "X", text: "" }, ev_need: { kind: "evidence", name: "N", text: "" } },
  follows: [
    { id: "f1", title: "跟", npc: "xiaoman", day: 1, slots: ["morning"], requires: [], gives: ["ev_x"], lines: [{ who: null, text: "跟上去了。" }] },
    { id: "f2", title: "跟２", npc: "xiaoman", day: null, slots: [], requires: ["ev_need"], gives: ["ev_x"], lines: [{ who: null, text: "又跟。" }] }
  ]
};
Core.registerCase(TCASE);
Core.registerCase(Object.assign({}, TCASE, { id: "case1", follows: [] }));
Core.registerCalendar({
  volumes: [{ id: 1, title: "一", season: "" }, { id: 2, title: "二", season: "" }],
  entries: [{ caseId: "case0", volume: 1, day: 2, days: 2, place: "a" }, { caseId: "case1", volume: 2, day: 5, days: 3, place: "b" }]
});
Map.registerWorld({
  areas: [{ id: "inner", name: "內廷", bg: null }],
  places: [
    { id: "a", name: "甲", area: "inner", pos: [0, 0, 10, 10], bg: null, open: 1, text: "" },
    { id: "b", name: "乙", area: "inner", pos: [50, 0, 10, 10], bg: null, open: 1, text: "" },
    { id: "c", name: "丙", area: "inner", pos: [0, 50, 10, 10], bg: null, open: 2, text: "" }
  ],
  paths: [{ id: "ab", name: "", from: "a", to: "b", points: [[30, 5]] }],
  walkers: [{ id: "w1", looks: "宦官", routes: [{ from: "a", to: "b", path: "ab", reverse: false }] }],
  people: {
    xiaoman: {
      id: "xiaoman", looks: "辮子", observe: { "default": "皂角味", noon: "麵粉" },
      contact: { first: [{ who: "xiaoman", text: "初次" }], "default": [{ who: "xiaoman", text: "平常" }], night: [{ who: null, text: "睡了" }] },
      schedule: {
        base: { morning: { place: "a", doing: "洗衣" }, noon: { from: "b", to: "a", path: "ab", reverse: true, doing: "走" }, night: { place: "c", doing: "睡" } },
        overrides: [{ "case": "case0", day: 1, slots: { morning: { place: "b", doing: "案件中" } } }]
      }
    }
  }
});

test("scheduleAt：平常的日程與案件日的覆寫", function () {
  assert.strictEqual(Map.scheduleAt("xiaoman", 0).place, "a");            // 第 1 日早
  assert.strictEqual(Map.scheduleAt("xiaoman", 12).place, "b");           // 第 2 日早＝case0 第 1 天 → 覆寫
  assert.strictEqual(Map.scheduleAt("xiaoman", 15).from, "b");            // 第 2 日午：覆寫沒寫午 → 平常的日程
  assert.strictEqual(Map.scheduleAt("xiaoman", 6), null);                 // 暮沒有日程
  assert.strictEqual(Map.scheduleAt("nobody", 0), null);
});
test("positionAt：停留在地點中心；走動照時辰沿路徑前進", function () {
  var p = Map.positionAt("xiaoman", 0);
  assert.strictEqual(p.walking, false); near(p.x, 5, "x"); near(p.y, 5, "y"); assert.strictEqual(p.place, "a");
  // 午 hour 3 → 1/6；路線 b 中心(55,5) → (30,5) → a 中心(5,5)，全長 50
  var w = Map.positionAt("xiaoman", 3);
  assert.strictEqual(w.walking, true); assert.strictEqual(w.place, null); near(w.x, 55 - 50 / 6, "x"); near(w.y, 5, "y");
  near(Map.positionAt("xiaoman", 5).x, 55 - 50 * 5 / 6, "hour 5 → 5/6");
});
test("地點開放：卷 2 的地點在卷 1 不出現，人也不在", function () {
  assert.deepStrictEqual(Map.openPlaces(0).map(function (p) { return p.id; }), ["a", "b"]);
  assert.strictEqual(Map.positionAt("xiaoman", 9), null, "第 1 日夜在丙處，丙處還沒開放");
  assert.strictEqual(Map.positionAt("xiaoman", 4 * 12 + 9).place, "c", "第 5 日（卷 2）夜");
});
test("peopleAt／walkersAt", function () {
  assert.deepStrictEqual(Map.peopleAt(0).map(function (p) { return p.id; }), ["xiaoman"]);
  assert.strictEqual(Map.peopleAt(6).length, 0);
  var w = Map.walkersAt(0);
  assert.strictEqual(w.length, 1); assert.strictEqual(w[0].id, "w1");
});
test("observe：不耗時間、每人每時段一次、依時段換內容", function () {
  var s = Core.newSave();
  assert.deepStrictEqual(Map.observe(s, "xiaoman"), { ok: true, text: "皂角味" });
  assert.strictEqual(s.time, 0);
  assert.deepStrictEqual(Map.observe(s, "xiaoman"), { error: "done" });
  assert.strictEqual(Map.observed(s, "xiaoman"), true);
  s.time = 3;
  assert.deepStrictEqual(Map.observe(s, "xiaoman"), { ok: true, text: "麵粉" });
  s.time = 6;
  assert.deepStrictEqual(Map.observe(s, "xiaoman"), { error: "absent" });
});
test("contact：耗 1 時段；第一次播初次、之後依時段或其他；認識後顯示名字", function () {
  var s = Core.newSave();
  assert.strictEqual(Map.known(s, "xiaoman"), false);
  var r = Map.contact(s, "xiaoman");
  assert.strictEqual(r.ok, true); assert.strictEqual(r.first, true); assert.strictEqual(r.lines[0].text, "初次");
  assert.strictEqual(s.time, 3); assert.strictEqual(Map.known(s, "xiaoman"), true); assert.strictEqual(s.castSeen.xiaoman, true);
  assert.strictEqual(Map.talkedToday(s, "xiaoman"), true);
  r = Map.contact(s, "xiaoman");
  assert.strictEqual(r.first, false); assert.strictEqual(r.lines[0].text, "平常");
  s.time = 4 * 12 + 9;
  assert.strictEqual(Map.contact(s, "xiaoman").lines[0].text, "睡了");
  assert.strictEqual(s.world.talked.xiaoman, 5, "記的是接觸當下那一天");
  assert.strictEqual(Map.talkedToday(s, "xiaoman"), false, "夜裡接觸完已經是隔天早上，不算「今天」談過");
  s.time = 6;
  assert.deepStrictEqual(Map.contact(s, "xiaoman"), { error: "absent" });
});
test("known：在案件裡見過（castSeen）也算認識", function () {
  var s = Core.newSave(); s.castSeen.xiaoman = true;
  assert.strictEqual(Map.known(s, "xiaoman"), true);
});
test("contact：進行中的案件一起扣時辰；推理中不能接觸", function () {
  var s = Core.newSave(), run = Core.startCase(s, "case0", { world: true });   // 第 2 日早上，hours 24
  assert.ok(Map.contact(s, "xiaoman").ok);
  assert.strictEqual(run.hours, 21); assert.strictEqual(s.time, 15);
  run.phase = "board";
  assert.deepStrictEqual(Map.contact(s, "xiaoman"), { error: "busy" });
});
test("followable／follow：案件第 1 天早上、對象在地圖上；拿到卡、耗 1 時段、只能一次", function () {
  var s = Core.newSave(), run = Core.startCase(s, "case0", { world: true });
  assert.strictEqual(Map.followable(s, "xiaoman").id, "f1");
  var r = Map.follow(s, "xiaoman");
  assert.strictEqual(r.ok, true); assert.deepStrictEqual(r.gives, ["ev_x"]); assert.strictEqual(r.lines[0].text, "跟上去了。");
  assert.ok(run.cards.indexOf("ev_x") >= 0); assert.strictEqual(run.followed.f1, true);
  assert.strictEqual(run.hours, 21); assert.strictEqual(s.time, 15);
  assert.strictEqual(Map.followable(s, "xiaoman"), null, "f1 用過了；f2 需要 ev_need");
  run.cards.push("ev_need");
  assert.strictEqual(Map.followable(s, "xiaoman").id, "f2");
  assert.deepStrictEqual(Map.follow(Core.newSave(), "xiaoman"), { error: "none" }, "沒有案件就不能跟");
});
test("followable：時段不對、人不在、推理中都不行", function () {
  var s = Core.newSave(), run = Core.startCase(s, "case0", { world: true });
  s.time = 15;                                  // 午：f1 只在早
  assert.strictEqual(Map.followable(s, "xiaoman"), null);
  s.time = 18;                                  // 暮：人不在
  assert.strictEqual(Map.followable(s, "xiaoman"), null);
  s.time = 12; run.phase = "board";
  assert.strictEqual(Map.followable(s, "xiaoman"), null);
});
test("storyMark：劇情日到了才出現；開始後標成進行中", function () {
  var s = Core.newSave();
  assert.strictEqual(Map.storyMark(s), null, "第 1 日：case0 的劇情日是第 2 日");
  s.time = 12;
  assert.deepStrictEqual(Map.storyMark(s), { caseId: "case0", place: "a", active: false });
  Core.startCase(s, "case0", { world: true });
  assert.deepStrictEqual(Map.storyMark(s), { caseId: "case0", place: "a", active: true });
});

test("晚開始：睡過劇情日才開始，案件第 1 天從實際開始那天算（跟上去、日程覆寫都一起挪）", function () {
  var s = Core.newSave();
  s.time = 2 * 12;                                       // 第 3 日早（case0 的劇情日是第 2 日）
  var run = Core.startCase(s, "case0", { world: true });
  assert.strictEqual(run.startDay, 3);
  assert.strictEqual(Map.scheduleAt("xiaoman", 24, s).place, "b", "覆寫挪到第 3 日");
  assert.strictEqual(Map.scheduleAt("xiaoman", 12, s).place, "a", "第 2 日早不再套用覆寫");
  assert.strictEqual(Map.scheduleAt("xiaoman", 12).place, "b", "沒給 save 時照日曆");
  assert.strictEqual(Map.followable(s, "xiaoman").id, "f1", "f1（案件第 1 天早上）晚開始也跟得到");
});
test("回顧（非 world）沿用 startDay；舊存檔沒有／壞的 startDay 用日曆劇情日", function () {
  var s = Core.newSave();
  s.time = 2 * 12;
  Core.startCase(s, "case0", { world: true });
  s.active = null; s.cases.case0.cleared = true;
  assert.strictEqual(Core.startCase(s, "case0", null).startDay, 3, "回顧沿用第 3 日");
  assert.strictEqual(Map.scheduleAt("xiaoman", 24, s).place, "b");
  [undefined, "3", 0, null].forEach(function (v) {
    s.cases.case0.run.startDay = v;
    assert.strictEqual(Map.scheduleAt("xiaoman", 12, s).place, "b", "startDay=" + v + " → 日曆第 2 日");
  });
});
test("contact：在案件裡見過（castSeen）就不播初次；時段專用的對白優先", function () {
  var s = Core.newSave(); s.castSeen.xiaoman = true;
  var r = Map.contact(s, "xiaoman");
  assert.strictEqual(r.first, false); assert.strictEqual(r.lines[0].text, "平常");
  var s2 = Core.newSave(); s2.time = 4 * 12 + 9;         // 夜：小滿在睡覺
  r = Map.contact(s2, "xiaoman");
  assert.strictEqual(r.first, false); assert.strictEqual(r.lines[0].text, "睡了");
  assert.strictEqual(Map.known(s2, "xiaoman"), false, "睡著的人沒有自我介紹，還是不認識");
});
test("contact：早／午／暮有專用對白的人，第一次見面還是播「初次」、算見過；之後才播時段對白", function () {
  var s = Core.newSave(), p = Map.person("xiaoman"), slot = Core.clockOf(s.time).slot;
  assert.notStrictEqual(slot, "night");
  p.contact[slot] = [{ who: null, text: "時段" }];
  try {
    var r = Map.contact(s, "xiaoman");
    assert.strictEqual(r.first, true); assert.strictEqual(r.lines[0].text, "初次"); assert.strictEqual(Map.known(s, "xiaoman"), true);
    s.time = 0; r = Map.contact(s, "xiaoman");
    assert.strictEqual(r.first, false); assert.strictEqual(r.lines[0].text, "時段");
  } finally { delete p.contact[slot]; }
});
test("相識：是（養父、錦鯉樓的人）：一開始就叫得出名字，但第一次搭話還是「初次」", function () {
  var s = Core.newSave(), p = Map.person("xiaoman"), was = p.acquainted;
  p.acquainted = true;
  try {
    assert.strictEqual(Map.known(s, "xiaoman"), true); assert.ok(!s.castSeen.xiaoman, "人物圖鑑還沒開");
    var r = Map.contact(s, "xiaoman");
    assert.strictEqual(r.ok, true); assert.strictEqual(r.first, true); assert.strictEqual(s.castSeen.xiaoman, true);
    assert.strictEqual(Map.contact(s, "xiaoman").first, false);
    s = Core.newSave(); s.time = 4 * 12 + 9;   // 夜裡有專用對白：相識的人第一次還是先播「初次」，而且算見過
    r = Map.contact(s, "xiaoman");
    assert.strictEqual(r.first, true); assert.strictEqual(r.lines[0].text, "初次"); assert.strictEqual(s.world.met.xiaoman, true);
    s.time = 5 * 12 + 9;
    assert.strictEqual(Map.contact(s, "xiaoman").lines[0].text, "睡了");
    delete p.acquainted; p.awake = true;   // 夜裡醒著的人：夜裡第一次接觸也算見過
    s = Core.newSave(); s.time = 4 * 12 + 9;
    assert.strictEqual(Map.known(s, "xiaoman"), false);
    assert.strictEqual(Map.contact(s, "xiaoman").lines[0].text, "初次"); assert.strictEqual(Map.known(s, "xiaoman"), true);
  } finally { delete p.awake; if (was === undefined) delete p.acquainted; else p.acquainted = was; }
});
test("壞的 save.world：observe／known 照常運作", function () {
  var s = Core.newSave(); s.world = null;
  assert.strictEqual(Map.known(s, "xiaoman"), false);
  assert.ok(Map.observe(s, "xiaoman").ok);
  s.world = { met: "x", observed: 3, talked: null };
  assert.strictEqual(Map.known(s, "xiaoman"), false);
  assert.ok(Map.observe(s, "xiaoman").ok);
});
test("contact：信賴到 N 以上換對白（時段對白 > 初次 > 信賴 > 其他）", function () {
  var p = Map.person("xiaoman");
  p.contact.trust2 = [{ who: "xiaoman", text: "信賴二" }];
  p.contact.trust4 = [{ who: "xiaoman", text: "信賴四" }];
  try {
    var s = Core.newSave(); s.castSeen.xiaoman = true;
    assert.strictEqual(Map.contact(s, "xiaoman").lines[0].text, "平常", "信賴 0");
    s.time = 0; s.trust = { xiaoman: 3 };
    assert.strictEqual(Map.contact(s, "xiaoman").lines[0].text, "信賴二", "信賴 3：用 2 的");
    s.time = 0; s.trust = { xiaoman: 5 };
    assert.strictEqual(Map.contact(s, "xiaoman").lines[0].text, "信賴四", "信賴 5：用最高的 4");
    s.time = 4 * 12 + 9;
    assert.strictEqual(Map.contact(s, "xiaoman").lines[0].text, "睡了", "時段對白優先");
    var s2 = Core.newSave(); s2.trust = { xiaoman: 5 };
    assert.strictEqual(Map.contact(s2, "xiaoman").lines[0].text, "初次", "第一次見面優先");
  } finally { delete p.contact.trust2; delete p.contact.trust4; }
});

test("M6：區域與出宮（許可、時段、夜裡自動回宮、提早回宮）", function () {
  Map.registerWorld({
    areas: [{ id: "inner", name: "內廷", bg: null }, { id: "city", name: "城下", bg: null }],
    places: [
      { id: "a", name: "甲", area: "inner", pos: [0, 0, 10, 10], bg: null, open: 1, text: "", facilities: [] },
      { id: "g", name: "門", area: "inner", pos: [50, 0, 10, 10], bg: null, open: 1, text: "", facilities: ["gate"] },
      { id: "m", name: "市", area: "city", pos: [0, 50, 10, 10], bg: null, open: 2, text: "", facilities: ["market"] }
    ],
    paths: [], walkers: [], people: {}
  });
  assert.strictEqual(Map.homeArea(), "inner"); assert.strictEqual(Map.outsideArea(), "city");
  var s = Core.newSave(); s.time = 0; s.passes = 2;
  assert.deepStrictEqual(Map.canGoOut(s, "g"), { error: "closed" }, "卷一城下還沒開");
  s.time = 4 * 12;   // 第 5 日＝卷 2
  assert.deepStrictEqual(Map.canGoOut(s, "a"), { error: "none" }, "沒有出宮設施");
  assert.strictEqual(Map.reachable(s, "m"), false); assert.strictEqual(Map.reachable(s, "a"), true);
  var r = Map.goOut(s, "g");
  assert.strictEqual(r.ok, true);
  assert.strictEqual(s.passes, 1); assert.strictEqual(s.time, 4 * 12 + 3, "出宮耗 1 時段"); assert.strictEqual(s.outing, 5);
  assert.strictEqual(Map.isOut(s), true); assert.strictEqual(Map.currentArea(s), "city");
  assert.strictEqual(Map.reachable(s, "m"), true); assert.strictEqual(Map.reachable(s, "a"), false, "出宮時宮內的地點用不了");
  assert.deepStrictEqual(Map.areaPlaces(s).map(function (p) { return p.id; }), ["m"]);
  assert.deepStrictEqual(Map.canGoOut(s, "g"), { error: "out" });
  s.time = 4 * 12 + 9;   // 夜：自動回宮
  assert.strictEqual(Map.isOut(s), false); assert.strictEqual(Map.currentArea(s), "inner");
  s.time = 5 * 12 + 6;   // 隔天暮：出去就到夜了
  assert.deepStrictEqual(Map.canGoOut(s, "g"), { error: "slot" });
  s.time = 5 * 12;
  Map.goOut(s, "g");
  assert.strictEqual(s.passes, 0);
  var h = Map.goHome(s);
  assert.strictEqual(h.ok, true); assert.strictEqual(s.outing, 0); assert.strictEqual(s.time, 5 * 12 + 6, "回宮也耗 1 時段");
  assert.deepStrictEqual(Map.goHome(s), { error: "home" });
  s.time = 6 * 12;
  assert.deepStrictEqual(Map.canGoOut(s, "g"), { error: "pass" });
  assert.strictEqual(Map.personArea({ place: null, from: "m" }), "city");
});

test("M6：推理中不能出宮／回宮；不同區域的人碰不到", function () {
  var s = Core.newSave(); s.time = 4 * 12; s.passes = 2;
  s.unlocked.push("case1"); var run = Core.startCase(s, "case1", { world: true }); run.phase = "board";
  assert.deepStrictEqual(Map.canGoOut(s, "g"), { error: "busy" });
  s.outing = 5; assert.deepStrictEqual(Map.goHome(s), { error: "busy" });
  // 宮內的人：出宮時碰不到，回宮後碰得到
  var w = Map.getWorld(), at = { place: "a", doing: "做事" };
  w.people = { aa: { id: "aa", looks: "人", observe: { "default": "看" }, contact: { first: [{ who: null, text: "嗨" }], "default": [{ who: null, text: "嗨" }] },
    schedule: { base: { morning: at, noon: at, dusk: at, night: at }, overrides: [] } } };
  var t = Core.newSave(); t.time = 4 * 12; t.outing = 5;
  assert.strictEqual(Map.isOut(t), true);
  assert.strictEqual(Map.hereNow(t, "aa"), false);
  assert.deepStrictEqual(Map.observe(t, "aa"), { error: "absent" });
  assert.deepStrictEqual(Map.contact(t, "aa"), { error: "absent" });
  t.outing = 0;
  assert.strictEqual(Map.hereNow(t, "aa"), true);
  assert.strictEqual(Map.observe(t, "aa").ok, true);
  w.people = {};
});

test("2026-12-18：宮外有好幾個區域（全景選區域出宮、在宮外換區域、回宮清掉區域）", function () {
  Map.registerWorld({
    pano: { id: "fj", name: "鳳京", bg: null },
    areas: [{ id: "inner", name: "內廷", bg: null, pos: [30, 0, 40, 30] }, { id: "city", name: "南市", bg: null, pos: [40, 60, 20, 20] },
      { id: "hua", name: "花街", bg: null, pos: [0, 60, 20, 20] }, { id: "far", name: "遠處", bg: null, pos: [80, 60, 20, 20] }],
    places: [
      { id: "g", name: "門", area: "inner", pos: [50, 0, 10, 10], bg: null, open: 1, text: "", facilities: ["gate"] },
      { id: "m", name: "市", area: "city", pos: [0, 50, 10, 10], bg: null, open: 2, text: "", facilities: [] },
      { id: "j", name: "樓", area: "hua", pos: [0, 50, 10, 10], bg: null, open: 2, text: "", facilities: [] },
      { id: "f", name: "遠", area: "far", pos: [0, 50, 10, 10], bg: null, open: 3, text: "", facilities: [] }
    ],
    paths: [], walkers: [], people: {}
  });
  assert.deepStrictEqual(Map.outsideAreas(), ["city", "hua", "far"]);
  assert.strictEqual(Map.pano().id, "fj"); assert.strictEqual(Map.areaInfo("hua").name, "花街");
  var s = Core.newSave(); s.time = 4 * 12; s.passes = 3;   // 第 5 日＝卷 2
  assert.strictEqual(s.outArea, "");
  assert.strictEqual(Map.canGoOut(s, "g").ok, true, "不指定區域：有開放的就能出去");
  assert.deepStrictEqual(Map.canGoOut(s, "g", "far"), { error: "closed" }, "卷三才開的區域");
  assert.deepStrictEqual(Map.canGoOut(s, "g", "inner"), { error: "none" }, "宮內不是出宮的目的地");
  assert.deepStrictEqual(Map.canGoOut(s, "g", "nope"), { error: "none" });
  var r = Map.goOut(s, "g", "hua");
  assert.deepStrictEqual(r, { ok: true, area: "hua" });
  assert.strictEqual(s.outArea, "hua"); assert.strictEqual(Map.currentArea(s), "hua");
  assert.strictEqual(Map.reachable(s, "j"), true); assert.strictEqual(Map.reachable(s, "m"), false, "別的宮外區域要先移過去");
  assert.deepStrictEqual(Map.canTravel(s, "hua"), { error: "here" });
  assert.deepStrictEqual(Map.canTravel(s, "inner"), { error: "none" }, "回宮用 goHome");
  assert.deepStrictEqual(Map.canTravel(s, "far"), { error: "closed" });
  var tr = Map.travel(s, "city");   // 午 → 暮
  assert.deepStrictEqual(tr, { ok: true, area: "city" });
  assert.strictEqual(s.time, 4 * 12 + 6, "換區域耗 1 時段"); assert.strictEqual(s.passes, 2, "換區域不用許可");
  assert.strictEqual(Map.currentArea(s), "city"); assert.strictEqual(Map.reachable(s, "m"), true);
  assert.deepStrictEqual(Map.canTravel(s, "hua"), { error: "slot" }, "暮出發就到夜了");
  var h = Map.goHome(s);
  assert.strictEqual(h.ok, true); assert.strictEqual(s.outArea, ""); assert.strictEqual(Map.currentArea(s), "inner");
  assert.deepStrictEqual(Map.canTravel(s, "city"), { error: "home" });
  // 舊存檔：有 outing 沒有 outArea → 當作在第一個宮外區域；outArea 寫壞了也一樣
  var o = Core.newSave(); o.time = 5 * 12; o.outing = 6;
  assert.strictEqual(Map.currentArea(o), "city");
  o.outArea = "gone"; assert.strictEqual(Map.currentArea(o), "city");
  var n = Core.normalizeSave({ v: 2, outing: 6, outArea: "hua" }); assert.strictEqual(n.outArea, "hua");
  var bad = Core.normalizeSave({ v: 2, outing: 6, outArea: "<x>" }); assert.strictEqual(bad.outArea, "");
  // 推理中不能換區域；沒有地點的區域不算宮外區域
  var b = Core.newSave(); b.time = 4 * 12; b.passes = 1; Map.goOut(b, "g", "city");
  b.unlocked.push("case1"); var run = Core.startCase(b, "case1", { world: true }); run.phase = "board";
  assert.deepStrictEqual(Map.canTravel(b, "hua"), { error: "busy" });
  Map.getWorld().areas.push({ id: "empty", name: "空", bg: null, pos: [0, 0, 5, 5] });
  assert.deepStrictEqual(Map.canTravel(b, "empty"), { error: "none" });
});

test("退路：世界檔沒有全景（只有一個宮外區域）時，goOut 不指定區域也出得去", function () {
  Map.registerWorld({
    areas: [{ id: "inner", name: "內廷", bg: null }, { id: "city", name: "城下", bg: null }],
    places: [
      { id: "g", name: "門", area: "inner", pos: [50, 0, 10, 10], bg: null, open: 1, text: "", facilities: ["gate"] },
      { id: "m", name: "市", area: "city", pos: [0, 50, 10, 10], bg: null, open: 1, text: "", facilities: [] }
    ],
    paths: [], walkers: [], people: {}
  });
  assert.strictEqual(Map.pano(), null);
  var s = Core.newSave(); s.time = 0; s.passes = 1;
  assert.deepStrictEqual(Map.goOut(s, "g"), { ok: true, area: "city" });
  assert.strictEqual(s.outArea, "city"); assert.strictEqual(Map.currentArea(s), "city");
});

console.log("\n" + passed + " passed");
