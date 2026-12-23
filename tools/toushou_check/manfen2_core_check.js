// ============================================================================
// toushou 滿分男 規則 2 的 Node 單元檢查：流程、擴張、達成度、猜分、籌碼對決、黑天鵝。
// 執行：node tools/toushou_check/manfen2_core_check.js
// 規則依據：docs/superpowers/specs/2026-12-23-toushou-manfen-v2-design.md
// ============================================================================
"use strict";
var fs = require("fs");
var path = require("path");
var assert = require("assert");

var SRC = path.join(__dirname, "..", "..", "static_src");
var win = {};
["toushou_data.js", "toushou_data_food.js", "toushou_data_manfen.js", "toushou_data_manfen2.js",
  "toushou_core.js", "toushou_core_manfen.js", "toushou_core_manfen2.js"].forEach(function (f) {
  new Function("window", fs.readFileSync(path.join(SRC, f), "utf8"))(win);
});
var D = win.PriTestToushouData;
var Core = win.PriTestToushouCore;
var M1 = win.PriTestToushouManfen;
var M = win.PriTestToushouManfen2;

var results = { pass: 0, fail: 0 };
function check(name, fn) {
  try { fn(); results.pass++; console.log("  ok   " + name); }
  catch (err) { results.fail++; console.log("  FAIL " + name + "\n       " + (err && err.message)); }
}

var ALL = { guess: true, chips: true, mind: true, wind: true, swan: true };
function mk(ext, n, o) {
  o = o || {};
  var players = [];
  for (var i = 0; i < (n || 4); i++) players.push({ name: "P" + i, chips: o.chips ? o.chips[i] : 1000 });
  return Core.newGame({ mode: "manfen", rules: 2, ext: ext || {}, scale: o.scale, players: players, minBet: o.minBet || 100,
    targets: M1.pickTargets(["mf_man"], [], o.rounds || players.length, 5), seed: o.seed === undefined ? 1 : o.seed });
}
function act(s, a) { return Core.reduce(s, a); }
// 爆料後進入評分；fix 可覆寫 current 的欄位（目標數字、黑天鵝、風向）
function toRate(s, fix) {
  s = act(s, { type: "startBetting" });
  s = act(s, { type: "mfExpose", playerId: s.current.blamerId, cardId: null, text: "每天報備" });
  Object.keys(fix || {}).forEach(function (k) { s.current[k] = fix[k]; });
  return s;
}
// 依 pendingRaters 順序評分
function rateAll(s, vals) {
  vals.forEach(function (v) { s = act(s, { type: "mfRate", playerId: M.pendingRaters(s)[0], value: v }); });
  return s;
}
// bets：{ pid: [amount, predict×10] }；分數模式 amount 不用
function betAll(s, fn) {
  while (s.phase === "bet") {
    var id = M.pendingGuessers(s)[0];
    var b = fn(id, s);
    s = act(s, { type: "placeBet", playerId: id, amount: b[0], predict: b[1] });
  }
  return s;
}
function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
function chipsOf(s) { return s.players.map(function (p) { return p.chips; }); }
function err(key, fn) { assert.throws(fn, function (e) { return e.message === key; }, "expected " + key); }
// 一題算到結算（全員押 100、猜 5.0），回傳 lastSettlement
function settled(ext, vals, fix, betFn) {
  var s = rateAll(toRate(mk(ext, vals.length + 1), fix), vals);
  if (s.phase === "mf_mind") s = act(s, { type: "mfEndMind" });
  return betAll(s, betFn || function () { return [100, 50]; }).lastSettlement;
}

check("base game: expose -> rate -> settle, blamer does not rate, no chips move", function () {
  var s = mk({}, 4);
  assert.strictEqual(s.config.rules, 2);
  assert.deepStrictEqual(s.config.ext, { guess: false, chips: false, mind: false, wind: false, swan: false });
  s = toRate(s, { goal: 3 });
  assert.strictEqual(s.phase, "mf_rate");
  assert.strictEqual(s.current.event, null);
  assert.strictEqual(s.current.windHolder, null);
  assert.strictEqual(M.pendingRaters(s).length, 3);
  assert.ok(M.pendingRaters(s).indexOf(s.current.blamerId) < 0);
  err("ts_err_not_your_turn", function () { act(s, { type: "mfRate", playerId: s.current.blamerId, value: 3 }); });
  [0, 10, 2.5, "3"].forEach(function (v) {
    err("ts_err_mf_rating", function () { act(s, { type: "mfRate", playerId: M.pendingRaters(s)[0], value: v }); });
  });
  s = rateAll(s, [2, 4, 5]); // 平均 3.666… → 3.7
  assert.strictEqual(s.phase, "settle");
  var h = s.lastSettlement;
  assert.strictEqual(h.avg10, 37);
  assert.strictEqual(h.goal, 3);
  assert.strictEqual(h.pct, 86);
  assert.deepStrictEqual(chipsOf(s), [1000, 1000, 1000, 1000]);
});

check("goal is drawn from 1..9, all values reachable, and deterministic", function () {
  var seen = {};
  for (var i = 0; i < 300; i++) seen[act(mk({}, 3, { seed: i * 7919 }), { type: "startBetting" }).current.goal] = 1;
  assert.deepStrictEqual(Object.keys(seen).map(Number).sort(), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepStrictEqual(act(mk({}, 3), { type: "startBetting" }), act(mk({}, 3), { type: "startBetting" }));
});

check("achievement: 100 at hit, -20 per point, floor 0", function () {
  var s = mk({}, 3);
  assert.deepStrictEqual([[30, 30], [37, 30], [40, 30], [80, 30], [90, 10]].map(function (p) { return M.achievement(s, p[0], p[1]); }),
    [100, 86, 80, 0, 0]);
});

check("extensions pull in prerequisites; player minimum for guessing", function () {
  assert.deepStrictEqual(M.normalizeExt({ mind: true }), { guess: true, chips: true, mind: true, wind: false, swan: false });
  assert.deepStrictEqual(M.normalizeExt({ chips: true }), { guess: true, chips: true, mind: false, wind: false, swan: false });
  assert.strictEqual(M.setupError({ guess: true }, 2), "ts_m2_err_players");
  assert.strictEqual(M.setupError({ guess: true }, 3), null);
  assert.strictEqual(M.setupError({}, 2), null);
});

check("guess mode: decimals, thresholds 3/2/1/0, blamer scored by goal distance", function () {
  var s = rateAll(toRate(mk({ guess: true }, 5), { goal: 5 }), [4, 4, 4, 4]); // 平均 4.0，爆料者差 1.0 → 2 分
  assert.strictEqual(s.phase, "bet");
  assert.ok(M.pendingGuessers(s).indexOf(s.current.blamerId) < 0);
  var first = M.pendingGuessers(s)[0];
  [9, 91, 45.5, NaN].forEach(function (v) {
    err("ts_err_mf_predict_range", function () { act(s, { type: "placeBet", playerId: first, amount: 0, predict: v }); });
  });
  var g = [45, 50, 60, 61], i = 0;
  s = betAll(s, function () { return [0, g[i++]]; });
  var h = s.lastSettlement;
  var got = Object.keys(h.bets).map(function (id) { return h.points[id]; });
  assert.deepStrictEqual(got, [3, 2, 1, 0]);
  assert.strictEqual(h.points[h.blamerId], 2);
  assert.strictEqual(sum(s.players.map(function (p) { return p.points; })), 8);
});

check("chips: blamer's prediction is fixed to the goal", function () {
  var s = rateAll(toRate(mk({ chips: true }, 4), { goal: 7 }), [5, 5, 5]);
  assert.ok(M.pendingGuessers(s).indexOf(s.current.blamerId) >= 0);
  s = betAll(s, function () { return [100, 50]; });
  assert.strictEqual(s.lastSettlement.bets[s.lastSettlement.blamerId].predict, 70);
  assert.strictEqual(sum(chipsOf(s)), 4000);
});

check("duel: spec example, winner never loses, loser pays at most the bet, conserved", function () {
  function b(list) { var o = {}; list.forEach(function (x, i) { o["p" + i] = { amount: x[0], predict: x[1] }; }); return o; }
  var ids = ["p0", "p1", "p2", "p3"];
  var r = M.duel(b([[100, 50], [100, 52], [100, 55], [100, 60]]), ids, 50, false);
  assert.strictEqual(r.net.p0, 100);
  assert.strictEqual(r.net.p3, -100);
  assert.deepStrictEqual([r.net.p1, r.net.p2], [34, -34]); // 遊戲內說明寫的數字
  assert.deepStrictEqual(r.ranks, { p0: 1, p1: 2, p2: 3, p3: 4 });
  var seed = 3;
  function rnd(n) { seed = (seed * 48271) % 2147483647; return seed % n; }
  for (var k = 0; k < 4000; k++) {
    var n = 2 + rnd(7), list = [], id2 = [];
    for (var i = 0; i < n; i++) { list.push([1 + rnd(k % 2 ? 12 : 900), 10 + rnd(81)]); id2.push("p" + i); }
    var bets = b(list), q = M.duel(bets, id2, 10 + rnd(81), k % 3 === 0);
    assert.strictEqual(sum(id2.map(function (x) { return q.net[x]; })), 0, "zero sum");
    id2.forEach(function (x) {
      assert.ok(q.net[x] >= -bets[x].amount, "loss capped by bet");
      if (q.ranks[x] === 1) assert.ok(q.net[x] >= 0, "first place never loses");
    });
  }
});

check("duel is fair: with equal skill the expected result is ~0 for any stake", function () {
  var ids = ["p0", "p1", "p2", "p3"];
  // 名次的全部排列（24 種）等機率 → 直接算期望值，不用抽樣
  var perms = [];
  (function go(rest, cur) { if (!rest.length) { perms.push(cur); return; } rest.forEach(function (x, i) { go(rest.slice(0, i).concat(rest.slice(i + 1)), cur.concat(x)); }); })([0, 1, 2, 3], []);
  [50, 200, 500, 1000].forEach(function (stake) {
    var total = sum(perms.map(function (p) {
      var bets = {};
      ids.forEach(function (id, i) { bets[id] = { amount: i ? 200 : stake, predict: 50 + p[i] }; });
      return M.duel(bets, ids, 50, false).net.p0;
    }));
    assert.ok(Math.abs(total / perms.length) <= 1, "stake " + stake + " EV " + total / perms.length);
  });
});

check("mind war: money only, never the average; blamer cannot be asked", function () {
  function run(ask) {
    var s = rateAll(toRate(mk({ mind: true }, 4), { goal: 5 }), [2, 4, 6]);
    assert.strictEqual(s.phase, "mf_mind");
    var raters = Object.keys(s.current.ratings);
    err("ts_m2_err_ask_blamer", function () { act(s, { type: "mfRequest", from: raters[0], to: s.current.blamerId, offer: 60 }); });
    if (ask) {
      s = act(s, { type: "mfRequest", from: raters[0], to: raters[1], offer: 60 });
      s = act(s, { type: "mfRespond", playerId: raters[1], choice: "refuse" });
      s = act(s, { type: "mfDrop", playerId: raters[0] });
      assert.strictEqual(s.current.mindPot, 120);
    }
    s = act(s, { type: "mfEndMind" });
    var i = 0;
    return betAll(s, function () { return [100, 40 + (i++)]; });
  }
  var a = run(false), b = run(true);
  assert.strictEqual(a.lastSettlement.avg10, b.lastSettlement.avg10);
  var h = b.lastSettlement;
  assert.strictEqual(sum(Object.keys(h.prize).map(function (k) { return h.prize[k]; })), 120);
  assert.strictEqual(sum(chipsOf(b)), 4000);
  b.players.forEach(function (p) {
    assert.strictEqual(p.chips - 1000, h.duel[p.id] + (h.prize[p.id] || 0) - (h.mindPaid[p.id] || 0), "breakdown adds up");
  });
});

check("wind: holder is a rater, restricted range, counts 2 votes", function () {
  for (var seed = 0; seed < 40; seed++) {
    var s = toRate(mk({ wind: true }, 4, { seed: seed * 101 }));
    if (s.current.windCard === "neutral") assert.strictEqual(s.current.windHolder, null);
    else assert.ok(M.pendingRaters(s).indexOf(s.current.windHolder) >= 0);
  }
  var t = toRate(mk({ wind: true }, 4));
  var id = M.pendingRaters(t)[0];
  t.current.windHolder = id;
  t.current.windCard = "up";
  assert.deepStrictEqual(M.allowedRatings(t, id), [6, 7, 8, 9]);
  t.current.windCard = "down";
  assert.deepStrictEqual(M.allowedRatings(t, id), [1, 2, 3, 4]);
  err("ts_err_mf_rating", function () { act(t, { type: "mfRate", playerId: id, value: 5 }); });
  t = rateAll(t, [1, 5, 5]);
  assert.strictEqual(t.lastSettlement.avg10, 30); // (1×2+5+5)/4
});

// A 類黑天鵝：[事件, 評分, 預期平均×10]
[["circuit", [1, 5, 6, 9], 55], ["circuit", [1, 9], 50], ["hype", [2, 4, 6], 45], ["panic", [2, 4, 6], 35],
  ["fomo", [6, 7, 9], 77], ["lull", [1, 5, 9], 50], ["lull", [1, 2, 2], 33], ["exhausted", [1, 2, 9], 20],
  ["exhausted", [1, 2, 4, 9], 30]].forEach(function (c) {
  check("swan " + c[0] + " " + c[1].join("/") + " -> " + c[2] / 10, function () {
    assert.strictEqual(settled({}, c[1], { event: c[0], goal: 5 }).avg10, c[2]);
  });
});

check("swan rumor voids exactly one vote", function () {
  var h = settled({}, [1, 5, 9], { event: "rumor", goal: 5 });
  assert.strictEqual(h.tally.filter(function (r) { return r.voided; }).length, 1);
});

check("swan whale: top bettor among raters counts 2 votes", function () {
  var h = settled({ chips: true }, [2, 5, 8], { event: "whale", goal: 5 }, function (id, s) {
    if (id === s.current.blamerId) return [900, 50];
    return [s.current.ratings[id] === 8 ? 300 : 100, 50];
  });
  assert.strictEqual(h.avg10, 58); // (2+5+8×2)/4 = 5.75
});

check("swan trial reveals the goal's zone only", function () {
  var s = toRate(mk({ guess: true }, 4), { event: "trial", goal: 6 });
  assert.strictEqual(M.goalZone(s), null, "hidden while rating");
  s = rateAll(s, [5, 5, 5]);
  assert.deepStrictEqual(M.goalZone(s), { from: 4, to: 6 });
});

check("swan reverse: poorest rater is revealed for free", function () {
  var s = toRate(mk({ mind: true }, 4, { chips: [500, 400, 300, 200] }), { event: "reverse" });
  var raters = M.pendingRaters(s);
  s = rateAll(s, [5, 5, 5]);
  assert.deepStrictEqual(Object.keys(s.current.revealed), [raters[raters.length - 1]]);
});

check("swan settlement group in points mode: cancel / upset / bailout", function () {
  var g = function () { return [0, 50]; };
  var c = settled({ guess: true }, [5, 5, 5], { event: "cancel", goal: 5 }, g);
  assert.ok(c.cancelled);
  assert.strictEqual(c.pct, 100);
  assert.strictEqual(sum(Object.keys(c.points).map(function (k) { return c.points[k]; })), 0);
  var u = settled({ guess: true }, [5, 5, 5], { event: "upset", goal: 9 }, g);
  assert.strictEqual(u.points[u.blamerId], 3);
  assert.strictEqual(sum(Object.keys(u.points).map(function (k) { return u.points[k]; })), 3);
  var b = settled({ guess: true }, [5, 5, 5], { event: "bailout", goal: 5 }, g);
  assert.strictEqual(b.points[b.blamerId], 6);
});

check("swan settlement group in chips mode: cancel refunds, upset reverses, bailout adds 50%", function () {
  function play(ev, goal) {
    var i = 0;
    var s = rateAll(toRate(mk({ mind: true }, 4), { event: ev, goal: goal }), [5, 5, 5]);
    var r = Object.keys(s.current.ratings);
    s = act(s, { type: "mfRequest", from: r[0], to: r[1], offer: 50 });
    s = act(s, { type: "mfRespond", playerId: r[1], choice: "reveal" });
    s = act(s, { type: "mfEndMind" });
    return betAll(s, function () { return [100, 50 + (i++)]; });
  }
  assert.deepStrictEqual(chipsOf(play("cancel", 5)), [1000, 1000, 1000, 1000]);
  var u = play("upset", 9).lastSettlement;
  assert.strictEqual(u.ranks[u.blamerId], 1);
  assert.ok(u.duel[u.blamerId] > 0);
  assert.strictEqual(sum(chipsOf(play("bailout", 5))), 4200);
});

check("swan deck only holds events usable with the active extensions", function () {
  function kinds(ext) {
    var o = {};
    M.swanDeckIds(M.normalizeExt(ext)).forEach(function (id) { o[id] = (o[id] || 0) + 1; });
    return o;
  }
  var base = kinds({ swan: true });
  assert.deepStrictEqual(Object.keys(base).sort(), ["calm", "circuit", "exhausted", "fomo", "hype", "lull", "panic", "rumor"]);
  assert.strictEqual(base.calm, 2);
  var all = kinds(ALL);
  assert.strictEqual(Object.keys(all).length, D.MANFEN2_SWAN_CARDS.length);
  assert.strictEqual(all.calm, 5);
});

check("prize pool follows accuracy: 60/30/10, 70/30, winner takes all, ties share", function () {
  // preds：各玩家的預測（爆料者固定為目標 5.0＝最準），回傳依準度排序的獎池分配
  function prizes(n, preds) {
    var s = rateAll(toRate(mk({ mind: true }, n), { goal: 5 }), Array(n - 1).fill(5));
    var r = Object.keys(s.current.ratings);
    s = act(s, { type: "mfRequest", from: s.current.blamerId, to: r[0], offer: 100 });
    s = act(s, { type: "mfRespond", playerId: r[0], choice: "reveal" });
    s = act(s, { type: "mfEndMind" });
    var i = 0;
    var h = betAll(s, function (id, st) { return [100, id === st.current.blamerId ? 0 : preds[i++]]; }).lastSettlement;
    return [h.blamerId].concat(r).map(function (id) { return h.prize[id] || 0; });
  }
  assert.deepStrictEqual(prizes(5, [51, 52, 53, 54]), [60, 30, 10, 0, 0]);
  assert.deepStrictEqual(prizes(3, [51, 52]), [70, 30, 0]);
  assert.deepStrictEqual(prizes(4, [50, 52, 53]), [45, 45, 10, 0]);
  var e = settled({ mind: true }, [5, 5], { goal: 5 });
  assert.deepStrictEqual(e.prize, {}, "no pool, no prize");
});

check("everything is refunded when mind games leave fewer than 2 bettors", function () {
  var s = rateAll(toRate(mk({ mind: true }, 3, { chips: [100, 100, 100] }), { goal: 5 }), [5, 5]);
  var r = Object.keys(s.current.ratings);
  s = act(s, { type: "mfRequest", from: r[0], to: r[1], offer: 100 });
  s = act(s, { type: "mfRespond", playerId: r[1], choice: "refuse" });
  s = act(s, { type: "mfDrop", playerId: r[0] });
  s = act(s, { type: "mfEndMind" });
  assert.strictEqual(s.phase, "settle", "no bet phase with a single bettor");
  assert.ok(s.lastSettlement.refunded);
  assert.deepStrictEqual(chipsOf(s), [100, 100, 100]);
});

check("trade cancelled: 4.5 and 5.5 are inside, 4.4 and 5.6 are not", function () {
  var g = function () { return [0, 50]; };
  function c(vals) { var h = settled({ guess: true }, vals, { event: "cancel", goal: 5 }, g); return [h.avg10, h.cancelled]; }
  assert.deepStrictEqual(c([4, 5]), [45, true]);
  assert.deepStrictEqual(c([5, 6]), [55, true]);
  assert.deepStrictEqual(c([4, 4, 4, 5, 5]), [44, false]);
  assert.deepStrictEqual(c([5, 5, 6, 6, 6]), [56, false]);
});

check("median counts the influencer twice", function () {
  var s = toRate(mk({ wind: true, swan: true }, 4), { event: "exhausted", windCard: "up" });
  s.current.windHolder = M.pendingRaters(s)[0];
  assert.strictEqual(rateAll(s, [9, 1, 2]).lastSettlement.avg10, 55); // 1、2、9、9 → (2+9)/2
});

check("chips: refund with one bettor, early final when only one has chips", function () {
  var s = rateAll(toRate(mk({ chips: true }, 3, { chips: [100, 100, 100] }), { goal: 5 }), [5, 5]);
  s.players[0].chips = 0;
  s.players[1].chips = 0;
  s.current.bettors = ["p2"];
  s = betAll(s, function () { return [100, 50]; });
  assert.strictEqual(s.players[2].chips, 100);
  s = act(s, { type: "nextTarget" });
  assert.strictEqual(s.phase, "final");
});

check("scale 100: thresholds scale with the unit", function () {
  var s = toRate(mk({ guess: true, wind: true }, 4, { scale: 100 }), { goal: 30, windHolder: null });
  assert.strictEqual(M.ratings(s).length, 99);
  assert.deepStrictEqual(M.guessRange(s), { min: 10, max: 990 });
  s = rateAll(s, [20, 40, 51]); // 37.0
  assert.strictEqual(M.achievement(s, 370, 300), 86);
  assert.deepStrictEqual([50, 51, 100, 200, 201].map(function (d) { return M.pointsFor(s, d); }), [3, 2, 2, 1, 0]);
  assert.strictEqual(mk({}, 3).config.scale, 10); assert.strictEqual(mk({}, 3, { scale: 37 }).config.scale, 10, "only 10 or 100");
});

check("scale 100: goals cover 1-99, rating limits, zones and swans follow the unit", function () {
  var seen = {}, lo = 99, hi = 1;
  for (var seed = 1; seed <= 1500; seed++) {
    var g = act(mk({}, 3, { scale: 100, seed: seed * 7919 }), { type: "startBetting" }).current.goal;
    seen[g] = 1; lo = Math.min(lo, g); hi = Math.max(hi, g);
  }
  assert.ok(lo === 1 && hi === 99 && Object.keys(seen).length === 99, [lo, hi, Object.keys(seen).length].join());
  function at(ext, fix) { return toRate(mk(ext, 4, { scale: 100 }), fix); }
  var s = at({ wind: true }, {}), id = M.pendingRaters(s)[0];
  s.current.windHolder = id; s.current.windCard = "up";
  var up = M.allowedRatings(s, id); assert.deepStrictEqual([up[0], up[up.length - 1], up.length], [60, 99, 40]);
  s.current.windCard = "down";
  var dn = M.allowedRatings(s, id); assert.deepStrictEqual([dn[0], dn[dn.length - 1], dn.length], [1, 40, 40]);
  [0, 100, 5.5, 41].forEach(function (v) { assert.strictEqual(M.rateError(s, id, v), "ts_err_mf_rating"); });
  [[1, 1, 33], [33, 1, 33], [34, 34, 66], [66, 34, 66], [67, 67, 99], [99, 67, 99]].forEach(function (z) {
    var q = rateAll(at({ guess: true }, { goal: z[0], event: "trial" }), [50, 50, 50]);
    assert.deepStrictEqual(M.goalZone(q), { from: z[1], to: z[2] });
  });
  function avg(event, vals) { return rateAll(at({}, { event: event, goal: 50 }), vals).lastSettlement.avg10; }
  assert.strictEqual(avg(null, [47, 48, 50]), 483);
  assert.strictEqual(avg("fomo", [69, 70, 95]), 827);   // 69、80、99（上限）
  assert.strictEqual(avg("lull", [1, 50, 98]), 498);    // 25.5、50、74
  function cancelled(vals) { return betAll(rateAll(at({ guess: true }, { event: "cancel", goal: 50 }), vals), function () { return [0, 500]; }).lastSettlement.cancelled; }
  assert.deepStrictEqual([cancelled([45, 45, 45]), cancelled([55, 55, 55]), cancelled([44, 45, 45]), cancelled([55, 55, 56])], [true, true, false, false]);
});

check("full games with every extension: chips conserved, summary and standings consistent", function () {
  for (var seed = 1; seed <= 60; seed++) {
    var n = 3 + seed % 6;
    var s = mk(ALL, n, { seed: seed * 7907, scale: seed % 2 ? 10 : 100 });
    var bank = 0, x = seed;
    var rnd = function (k) { x = (x * 48271) % 2147483647; return x % k; };
    while (s.phase !== "final") {
      s = act(s, { type: "startBetting" });
      s = act(s, { type: "mfExpose", playerId: s.current.blamerId, cardId: null, text: "x" });
      while (s.phase === "mf_rate") {
        var id = M.pendingRaters(s)[0], al = M.allowedRatings(s, id);
        s = act(s, { type: "mfRate", playerId: id, value: al[rnd(al.length)] });
      }
      if (s.phase === "mf_mind") {
        var rt = Object.keys(s.current.ratings), from = rt[rnd(rt.length)], to = rt.filter(function (q) { return q !== from && !s.current.revealed[q]; })[0];
        var rich = function (q) { return s.players.filter(function (p) { return p.id === q; })[0].chips; };
        if (to && rich(from) >= 60) {
          s = act(s, { type: "mfRequest", from: from, to: to, offer: 60 });
          var no = rnd(2) && rich(to) >= 60;
          s = act(s, { type: "mfRespond", playerId: to, choice: no ? "refuse" : "reveal" });
          if (no) s = act(s, { type: "mfDrop", playerId: from });
        }
        s = act(s, { type: "mfEndMind" });
      }
      s = betAll(s, function (pid, st) {
        var c = st.players.filter(function (p) { return p.id === pid; })[0].chips;
        var lo = Math.min(100, c);
        return [lo + rnd(c - lo + 1), 10 + rnd(81)];
      });
      bank += s.lastSettlement.bonus;
      assert.strictEqual(sum(chipsOf(s)), n * 1000 + bank, "seed " + seed);
      assert.ok(chipsOf(s).every(function (c) { return c >= 0; }));
      s = act(s, { type: "nextTarget" });
    }
    var sm = M.summary(s);
    assert.ok(sm.teamPct >= 0 && sm.teamPct <= 100);
    assert.ok(sm.titles.lenient.length >= 1);
    var st = M.standings(s);
    assert.strictEqual(st[0].rank, 1);
    assert.strictEqual(st[0].score, Math.max.apply(null, chipsOf(s)));
  }
});

check("rules 1 saves still use the old engine", function () {
  var s = Core.newGame({ mode: "manfen", windEnabled: false, blackSwanEnabled: false, minBet: 100, seed: 1,
    players: [{ name: "a", chips: 1000 }, { name: "b", chips: 1000 }], targets: M1.pickTargets(["mf_man"], [], 2, 5) });
  s = act(s, { type: "startBetting" });
  assert.strictEqual(s.current.goal, undefined);
  s = act(s, { type: "mfExpose", playerId: s.current.blamerId, cardId: null, text: "x" });
  s = act(s, { type: "mfRate", playerId: "p0", value: 10 });
  s = act(s, { type: "mfRate", playerId: "p1", value: 0 });
  assert.strictEqual(s.phase, "mf_mind");
});

console.log("\n" + results.pass + " passed, " + results.fail + " failed");
process.exit(results.fail ? 1 : 0);
