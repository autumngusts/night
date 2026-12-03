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
test("judgeSize：circle／rod 通過 rect 看短邊", function () {
  function sq(item) { return { verb: "through", container: { dims: { shape: "rect", w: 100, h: 80 } }, item: { dims: item } }; }
  assert.deepStrictEqual(Core.judgeSize(sq(circ(70))), { ok: true, margin: 10 });
  assert.strictEqual(Core.judgeSize(sq({ shape: "rod", d: 90, len: 500 })).ok, false);
  assert.strictEqual(Core.judgeSize(sq(circ(79.5))).ok, null);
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

function seqRng(seed) { var x = seed; return function () { x = (x * 9301 + 49297) % 233280; return x / 233280; }; }
var OPTS = { players: ["阿明", "小花", "大雄"], mode: "mix", count: 10, cats: ["food", "jaword"] };

test("available 與 dealRefs：每組最多 1 題、混合交錯", function () {
  assert.strictEqual(Core.available({ mode: "diff", cats: ["food"] }), 3);
  assert.strictEqual(Core.available({ mode: "size", cats: [] }), 3);
  assert.strictEqual(Core.available({ mode: "mix", cats: ["food", "jaword"] }), 7);
  var refs = Core.dealRefs({ mode: "mix", count: 10, cats: ["food", "jaword"] }, [], seqRng(1));
  assert.strictEqual(refs.length, 7);
  var gids = refs.filter(function (r) { return r.indexOf("d:") === 0; }).map(function (r) { return Core.resolve(r).group.id; });
  assert.strictEqual(gids.length, 4); assert.strictEqual(new Set(gids).size, 4);
  assert.ok(refs[0].indexOf("d:") === 0 && refs[1].indexOf("s:") === 0, "交錯：" + refs.join(","));
  var only = Core.dealRefs({ mode: "diff", count: 10, cats: ["jaword"] }, [], seqRng(2));
  assert.strictEqual(only.length, 1); assert.strictEqual(Core.resolve(only[0]).group.id, "t_w1");
});
test("dealRefs 優先抽未出過的題目", function () {
  var seen = ["s:t_s_ok", "s:t_s_ng"];
  var refs = Core.dealRefs({ mode: "size", count: 1, cats: [] }, seen, seqRng(3));
  assert.deepStrictEqual(refs, ["s:t_s_tested"]);
  var g1seen = ["d:t_g1_0", "d:t_g1_1"];   // t_g1 還剩 choice4 沒出過
  var r2 = Core.dealRefs({ mode: "diff", count: 3, cats: ["food"] }, g1seen, seqRng(4));
  r2.forEach(function (r) { assert.ok(g1seen.indexOf(r) < 0, r); });
});
test("newSession：人數限制與初始狀態", function () {
  assert.throws(function () { Core.newSession({ players: ["一"], mode: "mix", count: 10, cats: ["food"] }, []); });
  assert.throws(function () { Core.newSession({ players: ["1", "2", "3", "4", "5", "6", "7"], mode: "mix", count: 10, cats: ["food"] }, []); });
  var s = Core.newSession(OPTS, [], seqRng(5));
  assert.strictEqual(s.players.length, 3); assert.strictEqual(s.phase, "question"); assert.strictEqual(s.idx, 0);
  s.refs.forEach(function (r) {
    if (Core.resolve(r).kind === "choice4") assert.deepStrictEqual(s.optOrder[r].slice().sort(), ["0", "1", "2", "3"]);
  });
});
test("秘密作答：順序輪替、不可插隊、不可重答、全員答完自動揭曉", function () {
  var s = Core.newSession(OPTS, [], seqRng(6));
  assert.strictEqual(Core.submitAnswer(s, 0, "a"), false);     // 還在 question
  assert.ok(Core.startAnswering(s));
  assert.deepStrictEqual(Core.answerOrder(s), [0, 1, 2]);
  var ch = Core.choicesFor(s, s.refs[0]);
  assert.strictEqual(Core.submitAnswer(s, 1, ch[0]), false);   // 不是 1 的回合
  assert.strictEqual(Core.submitAnswer(s, 0, "zzz"), false);   // 不合法的選項
  assert.ok(Core.submitAnswer(s, 0, ch[0]));
  assert.strictEqual(Core.submitAnswer(s, 0, ch[0]), false);   // 不可重答
  assert.strictEqual(Core.currentAnswerer(s), 1);
  Core.submitAnswer(s, 1, ch[0]); Core.submitAnswer(s, 2, ch[0]);
  assert.strictEqual(s.phase, "reveal"); assert.ok(s.last);
  Core.next(s);
  assert.strictEqual(s.idx, 1); assert.strictEqual(s.phase, "question");
  Core.startAnswering(s);
  assert.deepStrictEqual(Core.answerOrder(s), [1, 2, 0]);
});
test("計分：答對 +1、唯一答對 +2、全員答錯", function () {
  var s = Core.newSession(OPTS, [], seqRng(7));
  var right = Core.correctChoice(s.refs[0]);
  var wrong = Core.choicesFor(s, s.refs[0]).filter(function (c) { return c !== right; })[0];
  Core.startAnswering(s);
  Core.submitAnswer(s, 0, right); Core.submitAnswer(s, 1, wrong); Core.submitAnswer(s, 2, wrong);
  assert.deepStrictEqual(s.last.results.map(function (r) { return r.pts; }), [2, 0, 0]);
  assert.strictEqual(s.last.solo, true); assert.strictEqual(s.players[0].solo, 1);
  Core.next(s); Core.startAnswering(s);
  right = Core.correctChoice(s.refs[1]);
  wrong = Core.choicesFor(s, s.refs[1]).filter(function (c) { return c !== right; })[0];
  [1, 2, 0].forEach(function (p) { Core.submitAnswer(s, p, p === 0 ? wrong : right); });
  assert.deepStrictEqual(s.last.results.map(function (r) { return r.pts; }), [0, 1, 1]);
  Core.next(s); Core.startAnswering(s);
  right = Core.correctChoice(s.refs[2]);
  wrong = Core.choicesFor(s, s.refs[2]).filter(function (c) { return c !== right; })[0];
  [2, 0, 1].forEach(function (p) { Core.submitAnswer(s, p, wrong); });
  assert.strictEqual(s.last.allWrong, true);
  assert.deepStrictEqual(s.players.map(function (p) { return p.score; }), [2, 1, 1]);
});
test("跑完進結算；standings 同分並列；titles", function () {
  var s = Core.newSession(OPTS, [], seqRng(8));
  while (s.phase !== "result") {
    Core.startAnswering(s);
    var right = Core.correctChoice(s.refs[s.idx]);
    var wrong = Core.choicesFor(s, s.refs[s.idx]).filter(function (c) { return c !== right; })[0];
    Core.answerOrder(s).forEach(function (p) { Core.submitAnswer(s, p, p === 2 ? wrong : right); });
    Core.next(s);
  }
  assert.strictEqual(Core.next(s), false);
  var st = Core.standings(s);
  assert.deepStrictEqual(st.map(function (x) { return x.rank; }), [1, 1, 3]);
  assert.strictEqual(st[2].idx, 2);
  var ti = Core.titles(s), ruler = ti.filter(function (x) { return x.id === "ruler"; })[0];
  assert.deepStrictEqual(ruler.players, [0, 1]);
  assert.ok(!ti.some(function (x) { return x.id === "lone"; }), "沒有人唯一答對時不頒孤高");
});
test("normalizeSession：往返、壞資料回 null", function () {
  var s = Core.newSession(OPTS, [], seqRng(9));
  Core.startAnswering(s); Core.submitAnswer(s, 0, Core.choicesFor(s, s.refs[0])[0]);
  var back = Core.normalizeSession(JSON.parse(JSON.stringify(s)));
  assert.deepStrictEqual(back, JSON.parse(JSON.stringify(s)));
  assert.strictEqual(Core.normalizeSession(null), null);
  assert.strictEqual(Core.normalizeSession({ v: 2 }), null);
  var bad = JSON.parse(JSON.stringify(s)); bad.refs[0] = "d:不存在"; assert.strictEqual(Core.normalizeSession(bad), null);
  var bad2 = JSON.parse(JSON.stringify(s)); bad2.phase = "reveal"; bad2.last = null; assert.strictEqual(Core.normalizeSession(bad2), null);
});
test("mergeSeen：聯集，全題庫都出過就從這局重來", function () {
  assert.deepStrictEqual(Core.mergeSeen(["s:t_s_ok"], ["s:t_s_ok", "s:t_s_ng"]), ["s:t_s_ok", "s:t_s_ng"]);
  var all = [];
  Core.diffGroups().forEach(function (g) { g.questions.forEach(function (q) { all.push("d:" + q.id); }); });
  Core.sizeList().forEach(function (q) { all.push("s:" + q.id); });
  assert.deepStrictEqual(Core.mergeSeen(all.slice(1), [all[0]]), [all[0]]);
});

function revealedSample() {
  var s = Core.newSession(OPTS, [], seqRng(10));
  Core.startAnswering(s); Core.submitAnswer(s, 0, Core.choicesFor(s, s.refs[0])[0]);
  Core.submitAnswer(s, 1, Core.choicesFor(s, s.refs[0])[1]); Core.submitAnswer(s, 2, Core.choicesFor(s, s.refs[0])[0]);
  return s;   // 已揭曉
}
test("存檔驗證：作答階段但全員已答 → null（遊戲會卡住）", function () {
  var s = Core.newSession(OPTS, [], seqRng(11));
  Core.startAnswering(s);
  var ch = Core.choicesFor(s, s.refs[0]), raw = JSON.parse(JSON.stringify(s));
  raw.answers = { "0": ch[0], "1": ch[0], "2": ch[0] };
  assert.strictEqual(Core.normalizeSession(raw), null);
});
test("存檔驗證：作答者不是作答順序的前綴 → null", function () {
  var s = Core.newSession(OPTS, [], seqRng(12));
  Core.startAnswering(s);
  var ch = Core.choicesFor(s, s.refs[0]), raw = JSON.parse(JSON.stringify(s));
  raw.answers = { "1": ch[0] };          // 輪到 0 卻由 1 先答
  assert.strictEqual(Core.normalizeSession(raw), null);
  raw.answers = { "0": ch[0], "2": ch[0] };   // 跳過 1
  assert.strictEqual(Core.normalizeSession(raw), null);
});
test("存檔驗證：揭曉階段必須全員已答", function () {
  var s = revealedSample(), raw = JSON.parse(JSON.stringify(s));
  delete raw.answers["2"];
  assert.strictEqual(Core.normalizeSession(raw), null);
});
test("存檔驗證：answers 鍵必須是純數字（\"01\" → null）", function () {
  var s = Core.newSession(OPTS, [], seqRng(13));
  Core.startAnswering(s);
  var ch = Core.choicesFor(s, s.refs[0]), raw = JSON.parse(JSON.stringify(s));
  raw.answers = { "01": ch[0] };
  assert.strictEqual(Core.normalizeSession(raw), null);
  raw.answers = { "0": ch[0] };
  assert.ok(Core.normalizeSession(raw));
});
test("reveal 只能從作答階段呼叫；重複呼叫不重複計分", function () {
  var s = Core.newSession(OPTS, [], seqRng(14));
  assert.strictEqual(Core.reveal(s), false);             // question 階段
  assert.deepStrictEqual(s.players.map(function (p) { return p.score; }), [0, 0, 0]);
  Core.startAnswering(s);
  var ch = Core.choicesFor(s, s.refs[0]);
  Core.submitAnswer(s, 0, ch[0]); Core.submitAnswer(s, 1, ch[0]); Core.submitAnswer(s, 2, ch[0]);
  var before = JSON.stringify(s.players);
  assert.strictEqual(s.phase, "reveal");
  assert.strictEqual(Core.reveal(s), false);             // 已揭曉，再呼叫無效
  assert.strictEqual(JSON.stringify(s.players), before);
});
test("揭曉後存檔往返仍成立", function () {
  var s = revealedSample();
  var back = Core.normalizeSession(JSON.parse(JSON.stringify(s)));
  assert.ok(back, "揭曉階段存檔應通過驗證");
  assert.deepStrictEqual(back, JSON.parse(JSON.stringify(s)));
});
test("存檔驗證：竄改 last.results 的 choice → 由 answers 重建，不 throw", function () {
  var s = revealedSample(), good = JSON.parse(JSON.stringify(s)), raw = JSON.parse(JSON.stringify(s));
  raw.last.results[0].choice = "zzz"; raw.last.results[1].ok = !raw.last.results[1].ok;
  raw.last.results[2].pts = 9; raw.last.solo = !raw.last.solo; raw.last.allWrong = !raw.last.allWrong;
  var back = Core.normalizeSession(raw);
  assert.ok(back, "竄改 last 不應使存檔作廢");
  assert.deepStrictEqual(back.last, good.last);            // 全部由 answers 重建
  assert.deepStrictEqual(back.players, good.players);      // 分數不重複累加
});
console.log("passed " + passed);
