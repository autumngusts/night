// 生活智慧王（chie）題庫檢查。規則依據 docs/chie_game_design.md §2、§3、§5.2。
// 執行：node tools/chie_check/data_check.js          （格式檢查）
//       CE_FULL=1 node tools/chie_check/data_check.js （再加上設計份量目標）
"use strict";
var path = require("path"), assert = require("assert");
var SRC = path.join(__dirname, "..", "..", "static_src");
var Core = require(path.join(SRC, "chie_core.js"));
global.PriTestChieCore = Core;
Core.DIFF_CATS.forEach(function (c) { require(path.join(SRC, "chie_data_diff_" + c + ".js")); });
require(path.join(SRC, "chie_data_size.js"));
var FULL = process.env.CE_FULL === "1";
var TARGET = { food: 20, daily: 15, nature: 15, jaword: 20, zhword: 10 };
var SIZE_TARGET = 60;
var errors = [];
function err(msg) { errors.push(msg); }
function bi(o, where) {
  if (!o || typeof o.zh !== "string" || !o.zh.trim() || typeof o.ja !== "string" || !o.ja.trim()) err(where + "：zh／ja 不齊");
}

// ---- 玩法 1 ----
var qCount = 0;
Core.diffGroups().forEach(function (g) {
  var w = "組 " + g.id;
  bi(g.a && g.a.name, w + " a.name"); bi(g.b && g.b.name, w + " b.name");
  if (!g.a || !g.a.emoji || !g.b || !g.b.emoji) err(w + "：缺 emoji");
  if (!g.source || !String(g.source).trim()) err(w + "：缺 source");
  if (!Array.isArray(g.table) || g.table.length < 2 || g.table.length > 5) err(w + "：table 須 2〜5 列");
  (g.table || []).forEach(function (row, i) { bi(row.label, w + " table[" + i + "].label"); bi(row.a, w + " table[" + i + "].a"); bi(row.b, w + " table[" + i + "].b"); });
  if (g.cat === "jaword" && !(g.table || []).some(function (r) { return r.kind === "example"; })) err(w + "：日文詞語須有例句列（kind: \"example\"）");
  if (g.note) bi(g.note, w + " note");
  var qs = g.questions || [];
  if (qs.length < 2 || qs.length > 4) err(w + "：題數須 2〜4");
  if (!qs.some(function (q) { return q.type === "ab"; })) err(w + "：至少 1 題 ab");
  if (qs.filter(function (q) { return q.type === "choice4"; }).length > 1) err(w + "：choice4 最多 1 題");
  qs.forEach(function (q) {
    var wq = "題 " + q.id;
    bi(q.text, wq + " text");
    if (q.type === "ab") { if (q.answer !== "a" && q.answer !== "b") err(wq + "：answer 須為 a／b"); }
    else if (q.type === "choice4") {
      if (!Array.isArray(q.options) || q.options.length !== 4) err(wq + "：須 4 個選項");
      (q.options || []).forEach(function (o, i) { bi(o, wq + " options[" + i + "]"); });
      if ([0, 1, 2, 3].indexOf(q.answer) < 0) err(wq + "：answer 須為 0〜3");
    } else err(wq + "：未知題型 " + q.type);
    qCount++;
  });
});

// ---- 玩法 2 ----
var calc = 0, yes = 0, sizes = Core.sizeList();
var SHAPES = { circle: ["d"], box: ["w", "h", "depth"], rod: ["d", "len"], rect: ["w", "h"] };
function dimsOk(d, w) {
  if (!d || !SHAPES[d.shape]) { err(w + "：未知 shape"); return; }
  SHAPES[d.shape].forEach(function (k) {
    var v = k === "d" && d.d == null ? d.dMax : d[k];
    if (typeof v !== "number" || !(v > 0)) err(w + "：" + k + " 須為正數（mm）");
  });
  if (d.dMin != null && d.dMax != null && d.dMin > d.dMax) err(w + "：dMin > dMax");
  if (d.round != null && (d.shape !== "box" || d.round !== true || d.w !== d.h)) err(w + "：round 只能用在 w＝h 的 box，值為 true");
}
sizes.forEach(function (s) {
  var w = "尺寸題 " + s.id;
  if (["in", "through", "can"].indexOf(s.verb) < 0) err(w + "：verb 不合法");
  ["container", "item"].forEach(function (k) {
    if (!s[k] || !s[k].emoji) err(w + " " + k + "：缺 emoji");
    bi(s[k] && s[k].name, w + " " + k + ".name");
    dimsOk(s[k] && s[k].dims, w + " " + k + ".dims");
  });
  bi(s.explain, w + " explain");
  if (!Array.isArray(s.sources) || !s.sources.length) err(w + "：缺 sources");
  if (typeof s.answer !== "boolean") err(w + "：answer 須為 true／false");
  if (s.judge === "calc") {
    calc++;
    var r = Core.judgeSize(s);
    if (r.ok === null) err(w + "：calc 無法判定（組合不支援或邊界差 < " + Core.EDGE_MM + "mm），margin=" + r.margin);
    else if (r.ok !== s.answer) err(w + "：計算結果 " + r.ok + " 與 answer " + s.answer + " 不符");
  } else if (s.judge === "tested") {
    if (!(s.sources || []).some(function (x) { return x && /^https?:\/\//.test(x.url || ""); })) err(w + "：tested 須有含 URL 的出處");
  } else err(w + "：judge 須為 calc／tested");
  if (s.answer) yes++;
});
if (sizes.length >= 10) {
  var ratio = yes / sizes.length;
  if (ratio < 0.4 || ratio > 0.6) err("尺寸題「可以」比例 " + ratio.toFixed(2) + " 超出 0.4〜0.6");
}

// ---- 份量（CE_FULL=1） ----
var byCat = {};
Core.diffGroups().forEach(function (g) { byCat[g.cat] = (byCat[g.cat] || 0) + 1; });
if (FULL) {
  Object.keys(TARGET).forEach(function (c) { if ((byCat[c] || 0) < TARGET[c]) err("類別 " + c + " 只有 " + (byCat[c] || 0) + " 組，目標 " + TARGET[c]); });
  if (qCount < 200) err("玩法 1 只有 " + qCount + " 題，目標 200");
  if (sizes.length < SIZE_TARGET) err("尺寸題只有 " + sizes.length + " 題，目標 " + SIZE_TARGET);
  if (calc * 3 < sizes.length * 2) err("calc 題 " + calc + " 未達 2/3");
}

console.log("類別組數：" + JSON.stringify(byCat) + "；玩法 1 題數 " + qCount + "；尺寸題 " + sizes.length + "（calc " + calc + "、可以 " + yes + "）");
if (errors.length) { errors.forEach(function (e) { console.log("NG " + e); }); process.exit(1); }
console.log("ok - 題庫檢查通過");
