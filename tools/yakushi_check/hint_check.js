// 少女藥師的獨語（yakushi）：提示、文本回顧、藥材基礎知識的檢查。
// 前置：py -3 generate.py（案件資料從 dist/static 讀）。執行：node tools/yakushi_check/hint_check.js
"use strict";
var path = require("path"), assert = require("assert");
var SRC = path.join(__dirname, "..", "..", "static_src"), DIST = path.join(__dirname, "..", "..", "dist", "static");
var Herbs = require(path.join(SRC, "yakushi_herbs.js"));
Herbs.CATS.forEach(function (c) { require(path.join(SRC, "yakushi_herbs_" + c + ".js")); });
var Basics = require(path.join(SRC, "yakushi_herbs_basics.js"));
var Core = require(path.join(SRC, "yakushi_core.js")), Hint = require(path.join(SRC, "yakushi_hint.js")), Log = require(path.join(SRC, "yakushi_log.js"));
Core.CASE_ORDER.forEach(function (id) { require(path.join(DIST, "yakushi_case_" + id.slice(4) + ".js")); });
require(path.join(DIST, "yakushi_calendar.js"));
var passed = 0;
function test(name, fn) { fn(); passed++; console.log("ok - " + name); }

function start(id) {
  var s = Core.newSave(); s.unlocked = Core.CASE_ORDER.slice();
  var run = Core.startCase(s, id, { world: true });
  assert.ok(!run.error, id);
  return { s: s, run: run, def: Core.getCase(id) };
}
// 完全照提示的答案做一步
function follow(g, st) {
  var r = g.run;
  switch (st.type) {
    case "spot": Core.move(r, st.place); return Core.visit(r, st.spot, g.s);
    case "press": Core.move(r, st.place); return Core.press(r, st.spot, st.card);
    case "puzzle": return Core.answerPuzzle(r, st.puzzle, st.answer);
    case "test": return Core.runTest(r, st.evidence, st.method);
    case "identify": return Core.identify(r, st.evidence, st.herb);
    case "patient": return Core.giveRemedy(r, st.patient, st.remedy);
    case "board": return Core.toBoard(r);
    case "slot": return Core.placeCard(r, st.slot, st.card);
    case "submit": return Core.submit(r);
    case "present": return Core.present(r, st.card);
    default: return { error: "type " + st.type };
  }
}
test("六個案件：只照提示做就能結案，評價 S，時辰夠用", function () {
  Core.CASE_ORDER.forEach(function (id) {
    var g = start(id), n = 0, st;
    while (g.run.phase !== "done") {
      st = Hint.next(g.s, g.run);
      assert.ok(st, id + " 第 " + n + " 步沒有提示");
      var res = follow(g, st);
      assert.ok(!res.error, id + " " + st.key + " → " + res.error);
      if (st.type === "puzzle" || st.type === "present") assert.strictEqual(res.hit, true, id + " " + st.key);
      if (st.type === "patient") assert.strictEqual(res.cured, true, id);
      assert.ok(++n < 80, id + " 提示繞圈：" + st.key);
    }
    assert.strictEqual(Core.rating(g.run), "S", id);
    g.def.patients.forEach(function (p) { assert.ok(g.run.patients[p.id].cured, id + " 病人也要帶到"); });
  });
});
test("亂做幾步之後，提示仍然帶得到結案", function () {
  var seed = 7;
  function rnd(n) { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; }
  Core.CASE_ORDER.forEach(function (id) {
    for (var k = 0; k < 30; k++) {
      var g = start(id), spots = [];
      g.def.places.forEach(function (p) { p.spots.forEach(function (s) { spots.push([p.id, s.id]); }); });
      for (var i = 0; i < rnd(9); i++) { var x = spots[rnd(spots.length)]; Core.move(g.run, x[0]); Core.visit(g.run, x[1], g.s); }
      Object.keys(g.def.cards).forEach(function (e) {   // 有時故意認錯
        if (g.def.cards[e].herb && g.run.cards.indexOf(e) >= 0 && rnd(2)) Core.identify(g.run, e, "dazao");
      });
      var n = 0;
      while (g.run.phase !== "done" && n++ < 90) { var st = Hint.next(g.s, g.run); assert.ok(st, id); assert.ok(!follow(g, st).error, id + " " + st.key); }
      assert.strictEqual(g.run.phase, "done", id);
    }
  });
});
test("推理板：缺卡時帶回調查；時辰用完就請玩家重新調查", function () {
  var g = start("case0");
  g.run.phase = "board";
  var st = Hint.next(g.s, g.run);
  assert.strictEqual(st.back, true);
  g.run.hours = 0;
  // 2026-12-30：時辰用完要先問要不要追加，玩家可能選「直接推理」停在這裡；還查得到時提示改成 extend（舊期望值 restart 已過時）
  assert.strictEqual(Hint.canRecover(g.s, g.run), true);
  assert.strictEqual(Hint.next(g.s, g.run).type, "extend");
  g.run.phase = "accuse"; assert.strictEqual(Hint.next(g.s, g.run).type, "restart", "指認中不能追加");
});
test("時辰用完：還能結案就帶到結案，救不回來才重來（與 boardShort 一致）", function () {
  var seed = 11, short = 0, fine = 0;
  function rnd(n) { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 7) % n; }
  Core.CASE_ORDER.forEach(function (id) {
    for (var k = 0; k < 60; k++) {
      var g = start(id), drop = [], n = rnd(28), st;
      g.def.places.forEach(function (p) { p.spots.forEach(function (s) { if (!rnd(7)) drop.push(s.id); }); });
      g.def.places.forEach(function (p) { p.spots.forEach(function (s) { if (drop.indexOf(s.id) < 0) { Core.move(g.run, p.id); Core.visit(g.run, s.id, g.s); } }); });
      while (n-- && g.run.phase === "investigate") { st = Hint.next(g.s, g.run); if (st.type === "board") break; follow(g, st); }
      g.run.hours = 0; g.run.phase = "board";
      var isShort = Core.boardShort(g.run), guard = 0;
      st = Hint.next(g.s, g.run);
      assert.strictEqual(st.type === "restart" || st.type === "extend", isShort, id + " " + st.key);
      if (isShort) assert.strictEqual(st.type, Hint.canRecover(g.s, g.run) ? "extend" : "restart", id + " 查得到就提示追加");
      if (isShort) { short++; continue; }
      fine++;
      while (g.run.phase !== "done") { st = Hint.next(g.s, g.run); assert.ok(!st.back && ++guard < 30, id + " " + st.key); assert.ok(!follow(g, st).error, id + " " + st.key); }
    }
  });
  assert.ok(short > 20 && fine > 20, "兩種情況都要測到 " + short + "/" + fine);
  var c = start("case3");   // 沒解必要疑點也能結案的情況（qa 2026-12-23）
  Object.keys(c.def.cards).forEach(function (x) { if (["sym_slum", "ev_well_water", "tes_auntliu_care", "inf_not_plague"].indexOf(x) < 0) Core.addCard(c.run, x); });
  Core.addCard(c.run, "herb:xionghuang"); c.run.hours = 0; c.run.phase = "board";
  assert.strictEqual(Hint.next(c.s, c.run).type, "slot");
});
test("剩下的時辰走不到時要提醒；從推理板回來提示維持開放；認錯不會開放", function () {
  var g = start("case0"), st = Hint.next(g.s, g.run);
  while (!st.place || st.place === g.run.place) { follow(g, st); st = Hint.next(g.s, g.run); }
  // 2026-12-30：缺線索但查得到時，時辰用完可以選擇追加，所以提醒改成 extend（舊期望值 restart 已過時）
  assert.ok(!st.tight); g.run.hours = 1; assert.strictEqual(Hint.next(g.s, g.run).tight, "extend");
  // 照提醒做真的走得到：board＝用掉最後的時辰後能結案；extend＝用完可以選擇追加時辰回到調查；restart＝真的不夠
  var got = { board: 0, extend: 0, restart: 0 };
  Core.CASE_ORDER.forEach(function (id) {
    [["sa_patients"], ["sa_well"], ["sa_auntliu"], []].forEach(function (drop) {
      for (var k = 0; k < 40; k++) {
        var x = start(id), n = 0, s2;
        x.def.places.forEach(function (p) { p.spots.forEach(function (s) { if (drop.indexOf(s.id) < 0 && (drop.length || (k * 7 + s.id.length) % 3)) { Core.move(x.run, p.id); Core.visit(x.run, s.id, x.s); } }); });
        Core.move(x.run, x.def.places[k % x.def.places.length].id);
        while (n++ < k && x.run.phase === "investigate" && (s2 = Hint.next(x.s, x.run)).type !== "board") { if (drop.length && s2.type === "spot") break; follow(x, s2); }
        if (x.run.phase !== "investigate") continue;
        x.run.hours = 1; s2 = Hint.next(x.s, x.run);
        if (!s2.tight) continue;
        got[s2.tight]++;
        assert.ok(!Core.move(x.run, s2.place).error); assert.strictEqual(x.run.phase, "board");
        if (s2.tight === "restart") { assert.strictEqual(Hint.next(x.s, x.run).type, "restart", id); continue; }
        if (s2.tight === "extend") { assert.ok(Hint.canRecover(x.s, x.run), id); assert.ok(Core.extendTime(x.run).ok, id); assert.strictEqual(x.run.phase, "investigate"); continue; }
        for (var m = 0; x.run.phase !== "done"; m++) { assert.ok(m < 30, id); assert.ok(!follow(x, Hint.next(x.s, x.run)).error, id); }
      }
    });
  });
  // 必要疑點還沒解、但卡已經夠結案（case3）：以前會誤叫玩家重新調查
  var b3 = start("case3");
  Object.keys(b3.def.cards).forEach(function (c) { if (["sym_slum", "inf_not_plague"].indexOf(c) < 0) Core.addCard(b3.run, c); });
  Core.addCard(b3.run, "herb:xionghuang"); b3.run.place = "brewery"; b3.run.hours = 1; b3.run.solved.q_shared_wine = true;
  var t3 = Hint.next(b3.s, b3.run);
  assert.strictEqual(t3.tight, "board"); Core.move(b3.run, t3.place);
  for (var z = 0; b3.run.phase !== "done"; z++) { assert.ok(z < 30); assert.ok(!follow(b3, Hint.next(b3.s, b3.run)).error); }
  assert.ok(got.extend > 5, JSON.stringify(got));
  g = start("case1"); g.run.phase = "board"; g.run.place = g.def.startPlace;
  assert.ok(Core.backToInvestigate(g.run).ok); assert.strictEqual(Hint.available(g.s, g.run), true);
  g = start("case1"); g.run.cards.push("ev_fake_incense"); Core.identify(g.run, "ev_fake_incense", "chenxiang");
  assert.strictEqual(Hint.available(g.s, g.run), false);
});
test("認錯藥材時提示會指出來", function () {
  var g = start("case0"), st;
  while ((st = Hint.next(g.s, g.run)).type !== "identify") follow(g, st);
  assert.strictEqual(st.wrong, false);
  Core.identify(g.run, "ev_tuber", "tiannanxing");
  g.run.cards.push("inf_not_taro");
  st = Hint.next(g.s, g.run);
  while (st.type !== "identify") { follow(g, st); st = Hint.next(g.s, g.run); }
  assert.strictEqual(st.wrong, true); assert.strictEqual(st.herb, "banxia");
});
test("開放時機：序章隨時；其他案件要到中後段、答錯過、或查完能查的", function () {
  assert.strictEqual(Hint.available(null, start("case0").run), true);
  function c1() { return start("case1"); }
  var g = c1(); assert.strictEqual(Hint.available(g.s, g.run), false);
  g.run.spent = 30; g.run.hours = 6; assert.strictEqual(Hint.available(g.s, g.run), true, "過半");
  g = c1(); g.run.qtries.q_night = 1; assert.strictEqual(Hint.available(g.s, g.run), true, "答錯");
  g = c1(); g.run.phase = "board"; assert.strictEqual(Hint.available(g.s, g.run), true, "推理板");
  g = c1(); g.def.places.forEach(function (p) { p.spots.forEach(function (s) { if (!(s.requires || []).length) g.run.done[s.id] = true; }); });
  assert.strictEqual(Hint.available(g.s, g.run), true, "能查的都查完");
  g = c1(); g.s.cases.case1.cleared = true; assert.strictEqual(Hint.available(g.s, g.run), true, "重玩");
});
test("每種藥材都有藥性與用途，且只寫常識", function () {
  var ids = Herbs.list().map(function (h) { return h.id; });
  assert.strictEqual(ids.length, 100);
  assert.deepStrictEqual(Basics.ids().slice().sort(), ids.slice().sort());
  ids.forEach(function (id) {
    var b = Basics.basics(id);
    assert.ok(b.nature && b.use.length >= 8, id);
    var dg = Herbs.get(id).danger, poison = b.nature.indexOf("毒") >= 0;
    assert.ok(dg >= 2 ? poison && b.nature.indexOf("小毒") < 0 : dg === 0 ? !poison : true, id + " 的毒性和藥性對不上：" + b.nature);
    ["劑量", "克", "服用量", "提煉", "萃取", "購買"].forEach(function (w) { assert.ok((b.nature + b.use).indexOf(w) < 0, id + " 出現 " + w); });
  });
  assert.strictEqual(Basics.basics("__proto__"), null);
});
test("圖鑑搜尋：藥名、別名、特徵、症狀", function () {
  function f(q) { return Herbs.search(q).map(function (h) { return h.id; }); }
  assert.deepStrictEqual(f("頂端凹陷"), ["banxia"]);
  assert.ok(f("瞳孔放大").indexOf("mantuoluo") >= 0 && f("斷腸草").indexOf("gouwen") >= 0);
  assert.deepStrictEqual(f("fast"), [], "內部代號搜不到");
});
test("病人的說明：最後一段是好轉後，前面有症狀與配藥線索", function () {
  Core.CASE_ORDER.forEach(function (id) {
    Core.getCase(id).patients.forEach(function (p) {
      var ps = p.text.split("\n").filter(Boolean);
      assert.ok(ps.length >= 2, id + " 至少兩段"); assert.ok(ps.slice(0, -1).join("").indexOf("藥箱") >= 0, id + " 配藥線索要在最後一段之前");
      // 一開場就看得到，不能說破這一案的毒物與下手方式
      var sol = Core.getCase(id).solution, nm = Herbs.get(sol.what.slice(5)).name.replace("生", ""), lead = p.name + ps.slice(0, -1).join("");
      [nm, "香爐", "糕", "酒", "溫熱", "三號鍋"].forEach(function (w) { assert.ok(lead.indexOf(w) < 0, id + " 病人說明洩漏「" + w + "」"); });
    });
  });
});
test("回顧：重看與接著播不重複、有上限、壞資料會濾掉", function () {
  var l = [];
  assert.ok(Log.add(l, "甲", [{ w: "卯卯", t: "一" }, { t: "二" }]));
  assert.strictEqual(Log.add(l, "甲", [{ w: "卯卯", t: "一" }, { t: "二" }]), null);
  assert.strictEqual(Log.add(l, "甲", [{ t: "二" }]), null, "接著播的後半段");
  assert.ok(Log.add(l, "乙", [{ t: "二" }])); assert.ok(Log.add(l, "甲", [{ t: "三" }]));
  assert.strictEqual(Log.add(l, "丙", []), null); assert.strictEqual(l.length, 3);
  for (var i = 0; i < 10; i++) Log.add(l, "日" + i, [{ t: "x" }], 5);
  assert.strictEqual(l.length, 5); assert.strictEqual(l[4].h, "日9");
  var q = [], o = Log.open(q, "結局", [{ t: "前" }, { t: "真" }, { t: "相" }]);
  assert.ok(o.fresh); o.blk.r = 1;
  var re = Log.open(q, "結局", [{ t: "真" }, { t: "相" }]);
  assert.ok(!re.fresh && re.blk === o.blk && re.off === 1); assert.strictEqual(Log.add(q, "結局", [{ t: "前" }, { t: "真" }]), null, "只有前半（追問重播）");
  assert.strictEqual(Log.clean(q, true)[0].r, 1); assert.strictEqual(Log.clean(q)[0].r, undefined);
  assert.deepStrictEqual(Log.clean([null, 3, { l: 1 }, { h: 5, l: [{ t: "a" }, { t: 1 }, null] }]), [{ h: "", l: [{ t: "a" }] }]);
  assert.deepStrictEqual(Log.clean("x"), []);
});
test("時辰用完還缺線索：有路可查就能追加（canRecover），湊齊或查不到就不追加", function () {
  Core.CASE_ORDER.forEach(function (id) {
    var g = start(id);
    assert.ok(Hint.canRecover(g.s, g.run), id + "：開場什麼都沒有，但都查得到");
    // 照提示把卡湊齊：不再缺，不追加
    for (var i = 0; i < 600 && Core.boardShort(g.run) && g.run.phase === "investigate"; i++) {
      g.run.hours = 99;
      var st = Hint.next(g.s, g.run);
      assert.ok(st && st.type !== "wait", id + "：照提示應該一路做得下去");
      follow(g, st);
    }
    assert.ok(!Core.boardShort(g.run), id + "：照提示湊得齊");
    assert.ok(!Hint.canRecover(g.s, g.run), id + "：卡夠了不追加");
  });
  // 查不到：缺的正解卡沒有任何來源
  var g2 = start("case0"), old = g2.def.solution.who;
  g2.def.solution.who = "t_nowhere";
  try {
    g2.def.rebuttals.forEach(function (b) { Core.addCard(g2.run, b.accepts[0]); });
    Core.SLOTS.forEach(function (k) { if (k !== "who") Core.addCard(g2.run, g2.def.solution[k]); });
    assert.ok(Core.boardShort(g2.run));
    assert.ok(!Hint.canRecover(g2.s, g2.run), "缺的卡哪裡都拿不到：不追加，照舊請玩家重新調查");
  } finally { g2.def.solution.who = old; }
  // 等信賴的調查點：案件中信賴不會變，不算有路
  var g3 = start("case0"), d3 = g3.def, target = d3.solution.who, spot3 = null;
  d3.places.forEach(function (p) { p.spots.forEach(function (sp) { if (sp.gives.indexOf(target) >= 0) spot3 = sp; }); });
  if (spot3) {
    var oldTrust = spot3.trust;
    spot3.trust = { who: "nobody_x", n: 99 };
    try {
      d3.rebuttals.forEach(function (b) { Core.addCard(g3.run, b.accepts[0]); });
      Core.SLOTS.forEach(function (k) { if (k !== "who") Core.addCard(g3.run, d3.solution[k]); });
      assert.ok(!Hint.canRecover(g3.s, g3.run), "只剩信賴不足的調查點：不追加");
    } finally { if (oldTrust === undefined) delete spot3.trust; else spot3.trust = oldTrust; }
  }
});
console.log(passed + " passed");
