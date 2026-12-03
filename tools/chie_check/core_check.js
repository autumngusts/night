// 生活智慧王（chie）規則核心檢查。規則依據 docs/chie_game_design.md。
// 執行：node tools/chie_check/core_check.js
"use strict";
var path = require("path"), assert = require("assert");
var SRC = path.join(__dirname, "..", "..", "static_src");
var Core = require(path.join(SRC, "chie_core.js"));
var passed = 0;
function test(name, fn) { fn(); passed++; console.log("ok - " + name); }
function N(zh, ja) { return { zh: zh, ja: ja || zh }; }

// ---- 測試專用題庫（id 以 t_ 開頭，不會與正式資料衝突） ----
function group(id, n) {
  var qs = [];
  for (var i = 0; i < n; i++) qs.push({ id: id + "_" + i, type: "ab", text: N("敘述" + i), answer: i % 2 ? "b" : "a" });
  return { id: id, a: { emoji: "🅰️", name: N("甲") }, b: { emoji: "🅱️", name: N("乙") },
    table: [{ label: N("原料"), a: N("x"), b: N("y") }], source: "test", questions: qs };
}
var G1 = group("t_g1", 2), G2 = group("t_g2", 2), G3 = group("t_g3", 2);
G1.questions.push({ id: "t_g1_c", type: "choice4", text: N("四選一"), options: [N("對"), N("錯1"), N("錯2"), N("錯3")], answer: 0 });
var W1 = group("t_w1", 2);
Core.registerDiff("food", [G1, G2, G3]);
Core.registerDiff("jaword", [W1]);
function circ(d) { return { shape: "circle", d: d }; }
var S_OK = { id: "t_s_ok", verb: "through", container: { emoji: "⛳", name: N("洞"), dims: circ(108) },
  item: { emoji: "⚾", name: N("球"), dims: { shape: "circle", dMin: 72.9, dMax: 74.8 } }, judge: "calc", answer: true,
  explain: N("說明"), sources: [{ label: "rule", url: "https://example.com" }] };
var S_NG = { id: "t_s_ng", verb: "in", container: { emoji: "📦", name: N("箱"), dims: { shape: "box", w: 100, h: 50, depth: 30 } },
  item: { emoji: "📚", name: N("書"), dims: { shape: "box", w: 20, h: 60, depth: 110 } }, judge: "calc", answer: false,
  explain: N("說明"), sources: [{ label: "spec" }] };
var S_TEST = { id: "t_s_tested", verb: "through", container: { emoji: "🧻", name: N("芯"), dims: circ(38) },
  item: { emoji: "🏑", name: N("槍"), dims: { shape: "rod", d: 30, len: 2600 } }, judge: "tested", answer: true,
  explain: N("說明"), sources: [{ label: "blog", url: "https://example.com/t" }] };
Core.registerSize([S_OK, S_NG, S_TEST]);

test("重複 id 會 throw", function () {
  assert.throws(function () { Core.registerDiff("food", [group("t_g1", 1)]); });
  assert.throws(function () { Core.registerSize([S_OK]); });
  assert.throws(function () { Core.registerDiff("nope", [group("t_x", 1)]); });
});
test("registerDiff 設定 cat", function () { assert.strictEqual(G1.cat, "food"); assert.strictEqual(W1.cat, "jaword"); });
test("resolve", function () {
  assert.strictEqual(Core.resolve("d:t_g1_0").kind, "ab");
  assert.strictEqual(Core.resolve("d:t_g1_c").kind, "choice4");
  assert.strictEqual(Core.resolve("d:t_g1_0").group.id, "t_g1");
  assert.strictEqual(Core.resolve("s:t_s_ok").kind, "size");
  assert.strictEqual(Core.resolve("d:__proto__"), null);
  assert.strictEqual(Core.resolve("x:t_g1_0"), null);
  assert.strictEqual(Core.resolve(42), null);
});
test("judgeSize：circle 通過 circle 以最大外徑對最小內徑", function () {
  var r = Core.judgeSize(S_OK);
  assert.strictEqual(r.ok, true); assert.ok(Math.abs(r.margin - 33.2) < 1e-9);
});
test("judgeSize：box 放入 box 允許 90° 旋轉", function () {
  var r = Core.judgeSize(S_NG);               // 排序後 [30,50,100] vs [20,60,110]
  assert.strictEqual(r.ok, false); assert.strictEqual(r.margin, -10);
  var fit = JSON.parse(JSON.stringify(S_NG)); fit.item.dims = { shape: "box", w: 95, h: 20, depth: 45 };
  assert.strictEqual(Core.judgeSize(fit).ok, true);
});
test("judgeSize：rod 通過 circle 只看直徑", function () {
  var r = Core.judgeSize(S_TEST); assert.strictEqual(r.ok, true); assert.strictEqual(r.margin, 8);
});
test("judgeSize：邊界差 < 1mm 與不支援的組合回傳 null", function () {
  var edge = JSON.parse(JSON.stringify(S_OK)); edge.container.dims = circ(75.5);
  assert.strictEqual(Core.judgeSize(edge).ok, null);
  var odd = JSON.parse(JSON.stringify(S_OK)); odd.verb = "can";
  assert.deepStrictEqual(Core.judgeSize(odd), { ok: null, margin: null });
});
test("correctChoice", function () {
  assert.strictEqual(Core.correctChoice("d:t_g1_0"), "a");
  assert.strictEqual(Core.correctChoice("d:t_g1_1"), "b");
  assert.strictEqual(Core.correctChoice("d:t_g1_c"), "0");
  assert.strictEqual(Core.correctChoice("s:t_s_ok"), "yes");
  assert.strictEqual(Core.correctChoice("s:t_s_ng"), "no");
  assert.strictEqual(Core.correctChoice("s:t_s_tested"), "yes");
});

// TASK2_TESTS

console.log("passed " + passed);
