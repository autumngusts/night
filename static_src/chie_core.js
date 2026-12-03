// 生活智慧王（chie）：規則核心。不碰 DOM、不讀寫 localStorage；畫面（chie.js）只呼叫這裡。
// 規則依據 docs/chie_game_design.md。題庫由 chie_data_*.js 用 registerDiff()／registerSize() 登記。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;

  // ---- 常數（§1、§3.3） ----
  var DIFF_CATS = ["food", "daily", "nature", "jaword", "zhword"];
  var WORD_CATS = ["jaword", "zhword"];
  var COUNTS = [10, 20, 30];
  var MIN_PLAYERS = 2, MAX_PLAYERS = 6;
  var SOLO_BONUS = 1;   // 暫定 §1.5：唯一答對額外加分
  var EDGE_MM = 1;      // §3.3：邊界差小於此值不以計算判定

  // 沒有原型的物件："__proto__" 之類的 id 永遠查不到
  var groups = Object.create(null), groupOrder = [];
  var qIndex = Object.create(null);           // 題目 id → 組 id
  var sizes = Object.create(null), sizeOrder = [];

  function registerDiff(cat, list) {
    if (DIFF_CATS.indexOf(cat) < 0) throw new Error("chie: 未知類別 " + cat);
    list.forEach(function (g) {
      if (groups[g.id]) throw new Error("chie: 對比 id 重複 " + g.id);
      (g.questions || []).forEach(function (q) {
        if (qIndex[q.id] || sizes[q.id]) throw new Error("chie: 題目 id 重複 " + q.id);
      });
      g.cat = cat; groups[g.id] = g; groupOrder.push(g.id);
      (g.questions || []).forEach(function (q) { qIndex[q.id] = g.id; });
    });
  }
  function registerSize(list) {
    list.forEach(function (s) {
      if (sizes[s.id] || qIndex[s.id]) throw new Error("chie: 尺寸題 id 重複 " + s.id);
      sizes[s.id] = s; sizeOrder.push(s.id);
    });
  }
  function diffGroups() { return groupOrder.map(function (id) { return groups[id]; }); }
  function sizeList() { return sizeOrder.map(function (id) { return sizes[id]; }); }

  function resolve(ref) {
    if (typeof ref !== "string") return null;
    var kind = ref.slice(0, 2), id = ref.slice(2);
    if (kind === "d:" && qIndex[id]) {
      var g = groups[qIndex[id]];
      var q = g.questions.filter(function (x) { return x.id === id; })[0];
      return { ref: ref, kind: q.type, group: g, q: q };
    }
    if (kind === "s:" && sizes[id]) return { ref: ref, kind: "size", size: sizes[id] };
    return null;
  }

  // ---- 尺寸判定（§3.3） ----
  function dMax(c) { return c.dMax != null ? c.dMax : c.d; }
  function dMin(c) { return c.dMin != null ? c.dMin : c.d; }
  function sorted3(b) { return [b.w, b.h, b.depth].sort(function (x, y) { return x - y; }); }
  function judgeSize(sq) {
    var c = sq.container.dims, it = sq.item.dims, margin = null;
    if (sq.verb === "through" && c.shape === "circle" && (it.shape === "circle" || it.shape === "rod")) {
      margin = dMin(c) - dMax(it);
    } else if (sq.verb === "in" && c.shape === "box" && it.shape === "box") {
      var a = sorted3(c), b = sorted3(it);
      margin = Math.min(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    }
    if (margin === null || typeof margin !== "number" || !isFinite(margin)) return { ok: null, margin: null };
    if (Math.abs(margin) < EDGE_MM) return { ok: null, margin: margin };
    return { ok: margin >= 0, margin: margin };
  }

  function correctChoice(ref) {
    var x = resolve(ref);
    if (!x) return null;
    if (x.kind === "ab") return x.q.answer;
    if (x.kind === "choice4") return String(x.q.answer);
    var s = x.size, ok = s.judge === "calc" ? judgeSize(s).ok : null;
    if (ok === null) ok = !!s.answer;   // calc 卻算不出來時（data_check 會擋）退回 answer
    return ok ? "yes" : "no";
  }

  // TASK2_IMPL

  var api = {
    DIFF_CATS: DIFF_CATS, WORD_CATS: WORD_CATS, COUNTS: COUNTS, MIN_PLAYERS: MIN_PLAYERS, MAX_PLAYERS: MAX_PLAYERS,
    SOLO_BONUS: SOLO_BONUS, EDGE_MM: EDGE_MM,
    registerDiff: registerDiff, registerSize: registerSize, diffGroups: diffGroups, sizeList: sizeList,
    resolve: resolve, judgeSize: judgeSize, correctChoice: correctChoice
    // TASK2_API
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PriTestChieCore = api;
})();
