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
    } else if (sq.verb === "through" && c.shape === "rect" && (it.shape === "circle" || it.shape === "rod")) {
      margin = Math.min(c.w, c.h) - dMax(it);   // 方形開口：直徑要小於短邊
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

  // ---- 抽題（§1.1、§1.7） ----
  function shuffle(arr, rng) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1)), t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function toSet(list) {
    var o = Object.create(null);
    (Array.isArray(list) ? list : []).forEach(function (r) { if (typeof r === "string") o[r] = true; });
    return o;
  }
  function groupsIn(cats) { return diffGroups().filter(function (g) { return cats.indexOf(g.cat) >= 0; }); }
  function available(opts) {
    var d = groupsIn(opts.cats || []).length, s = sizeOrder.length;
    return opts.mode === "diff" ? d : opts.mode === "size" ? s : d + s;
  }
  // 每組最多出 1 題；有未出過題目的組優先
  function pickDiff(cats, seen, rng) {
    var fresh = [], old = [];
    shuffle(groupsIn(cats), rng).forEach(function (g) {
      var qs = shuffle(g.questions.slice(), rng);
      var f = qs.filter(function (q) { return !seen["d:" + q.id]; });
      if (f.length) fresh.push("d:" + f[0].id); else old.push("d:" + qs[0].id);
    });
    return fresh.concat(old);
  }
  function pickSize(seen, rng) {
    var all = shuffle(sizeOrder.map(function (id) { return "s:" + id; }), rng);
    return all.filter(function (r) { return !seen[r]; }).concat(all.filter(function (r) { return seen[r]; }));
  }
  function dealRefs(opts, seenList, rng) {
    rng = rng || Math.random;
    var seen = toSet(seenList), n = Math.min(opts.count, available(opts));
    if (opts.mode === "diff") return pickDiff(opts.cats, seen, rng).slice(0, n);
    if (opts.mode === "size") return pickSize(seen, rng).slice(0, n);
    var dAll = pickDiff(opts.cats, seen, rng), sAll = pickSize(seen, rng);
    var ns = Math.min(n - Math.min(Math.ceil(n / 2), dAll.length), sAll.length);
    var d = dAll.slice(0, n - ns), s = sAll.slice(0, ns), out = [];
    while (d.length || s.length) { if (d.length) out.push(d.shift()); if (s.length) out.push(s.shift()); }
    return out;
  }
  function mergeSeen(seenList, refs) {
    var set = toSet(seenList), out = Object.keys(set);
    refs.forEach(function (r) { if (!set[r]) { set[r] = true; out.push(r); } });
    var total = Object.keys(qIndex).length + sizeOrder.length;
    return out.length >= total ? refs.slice() : out;
  }

  // ---- 對局（§1.2〜§1.5） ----
  var PHASES = ["question", "answer", "reveal", "result"];
  function newPlayer(name) { return { name: name, score: 0, correct: 0, solo: 0, word: 0, size: 0 }; }
  function newSession(opts, seenList, rng) {
    rng = rng || Math.random;
    var names = (opts.players || []).map(function (n) { return String(n == null ? "" : n).trim(); });
    if (names.length < MIN_PLAYERS || names.length > MAX_PLAYERS) throw new Error("chie: 玩家人數須為 2〜6");
    var refs = dealRefs(opts, seenList, rng), optOrder = {};
    refs.forEach(function (r) { if (resolve(r).kind === "choice4") optOrder[r] = shuffle(["0", "1", "2", "3"], rng); });
    return { v: 1, mode: opts.mode, cats: (opts.cats || []).slice(), players: names.map(newPlayer),
      refs: refs, optOrder: optOrder, idx: 0, phase: refs.length ? "question" : "result", answers: {}, last: null };
  }
  function choicesFor(s, ref) {
    var x = resolve(ref);
    if (!x) return [];
    if (x.kind === "ab") return ["a", "b"];
    if (x.kind === "choice4") return s.optOrder[ref].slice();
    return ["yes", "no"];
  }
  function answerOrder(s) {
    var n = s.players.length, start = s.idx % n, out = [];
    for (var i = 0; i < n; i++) out.push((start + i) % n);
    return out;
  }
  function currentAnswerer(s) {
    if (s.phase !== "answer") return null;
    var order = answerOrder(s);
    for (var i = 0; i < order.length; i++) if (!Object.prototype.hasOwnProperty.call(s.answers, order[i])) return order[i];
    return null;
  }
  function startAnswering(s) {
    if (s.phase !== "question") return false;
    s.phase = "answer"; s.answers = {}; return true;
  }
  function submitAnswer(s, p, choice) {
    if (s.phase !== "answer" || currentAnswerer(s) !== p) return false;
    if (choicesFor(s, s.refs[s.idx]).indexOf(choice) < 0) return false;
    s.answers[p] = choice;
    if (currentAnswerer(s) === null) reveal(s);
    return true;
  }
  // 本題結果：只由 refs／answers 算出，不改任何分數（reveal 與存檔驗證共用）
  function roundResult(s) {
    var ref = s.refs[s.idx], right = correctChoice(ref);
    var oks = s.players.map(function (_, i) { return s.answers[i] === right; });
    var nOk = oks.filter(Boolean).length, solo = nOk === 1 && s.players.length >= 2;
    var results = s.players.map(function (_, i) {
      return { choice: s.answers[i] == null ? null : s.answers[i], ok: oks[i], pts: oks[i] ? 1 + (solo ? SOLO_BONUS : 0) : 0 };
    });
    return { ref: ref, correct: right, results: results, allWrong: nOk === 0, solo: solo };
  }
  function reveal(s) {
    if (s.phase !== "answer") return false;   // 只能從作答階段揭曉，避免重複計分
    var x = resolve(s.refs[s.idx]), last = roundResult(s);
    s.players.forEach(function (p, i) {
      var r = last.results[i];
      p.score += r.pts;
      if (r.ok) {
        p.correct++;
        if (last.solo) p.solo++;
        if (x.kind === "size") p.size++;
        else if (WORD_CATS.indexOf(x.group.cat) >= 0) p.word++;
      }
    });
    s.last = last;
    s.phase = "reveal";
    return true;
  }
  function next(s) {
    if (s.phase !== "reveal") return false;
    s.idx++; s.answers = {}; s.last = null;
    s.phase = s.idx >= s.refs.length ? "result" : "question";
    return true;
  }

  // ---- 結算（§1.6） ----
  function standings(s) {
    var list = s.players.map(function (p, i) { return { idx: i, name: p.name, score: p.score }; });
    list.sort(function (a, b) { return b.score - a.score || a.idx - b.idx; });
    list.forEach(function (x, i) { x.rank = i > 0 && list[i - 1].score === x.score ? list[i - 1].rank : i + 1; });
    return list;
  }
  var TITLE_STATS = [{ id: "wordsmith", stat: "word" }, { id: "ruler", stat: "size" }, { id: "lone", stat: "solo" }];
  function titles(s) {
    var out = [];
    TITLE_STATS.forEach(function (t) {
      var max = 0;
      s.players.forEach(function (p) { if (p[t.stat] > max) max = p[t.stat]; });
      if (max <= 0) return;
      out.push({ id: t.id, value: max, players: s.players.map(function (p, i) { return p[t.stat] === max ? i : -1; }).filter(function (i) { return i >= 0; }) });
    });
    return out;
  }

  // ---- 存檔驗證（§1.7）：任何一處不合法就整局作廢 ----
  function isInt(n, lo, hi) { return typeof n === "number" && n % 1 === 0 && n >= lo && n <= hi; }
  function normalizeSession(raw) {
    if (!raw || typeof raw !== "object" || raw.v !== 1) return null;
    if (!Array.isArray(raw.players) || raw.players.length < MIN_PLAYERS || raw.players.length > MAX_PLAYERS) return null;
    if (!Array.isArray(raw.refs) || !raw.refs.every(function (r) { return !!resolve(r); })) return null;
    if (PHASES.indexOf(raw.phase) < 0 || !isInt(raw.idx, 0, raw.refs.length)) return null;
    if ((raw.idx === raw.refs.length) !== (raw.phase === "result")) return null;
    var players = [];
    for (var i = 0; i < raw.players.length; i++) {
      var p = raw.players[i];
      if (!p || typeof p.name !== "string") return null;
      var np = newPlayer(p.name);
      for (var k in np) if (k !== "name") { if (!isInt(p[k], 0, 1e6)) return null; np[k] = p[k]; }
      players.push(np);
    }
    var s = { v: 1, mode: raw.mode, cats: Array.isArray(raw.cats) ? raw.cats.slice() : [], players: players,
      refs: raw.refs.slice(), optOrder: {}, idx: raw.idx, phase: raw.phase, answers: {}, last: null };
    for (var j = 0; j < s.refs.length; j++) {
      var r = s.refs[j];
      if (resolve(r).kind !== "choice4") continue;
      var o = raw.optOrder && raw.optOrder[r];
      if (!Array.isArray(o) || o.slice().sort().join() !== "0,1,2,3") return null;
      s.optOrder[r] = o.slice();
    }
    if (s.phase === "answer" || s.phase === "reveal") {
      var ch = choicesFor(s, s.refs[s.idx]), ans = raw.answers || {};
      for (var key in ans) {
        if (!Object.prototype.hasOwnProperty.call(ans, key)) continue;
        if (!/^\d+$/.test(key) || !isInt(Number(key), 0, players.length - 1) || ch.indexOf(ans[key]) < 0) return null;
        s.answers[key] = ans[key];
      }
      // 已作答者必須是作答順序的前綴；作答中至少還有一人未答，揭曉階段則必須全員已答
      var order = answerOrder(s), nAns = Object.keys(s.answers).length;
      if (s.phase === "answer" && nAns >= players.length) return null;
      if (s.phase === "reveal" && nAns !== players.length) return null;
      for (var a = 0; a < nAns; a++) {
        if (!Object.prototype.hasOwnProperty.call(s.answers, order[a])) return null;
      }
    }
    if (s.phase === "reveal") {
      s.last = roundResult(s);   // 不信任 raw.last：由已驗證的 answers 重建
    }
    return s;
  }

  var api = {
    DIFF_CATS: DIFF_CATS, WORD_CATS: WORD_CATS, COUNTS: COUNTS, MIN_PLAYERS: MIN_PLAYERS, MAX_PLAYERS: MAX_PLAYERS,
    SOLO_BONUS: SOLO_BONUS, EDGE_MM: EDGE_MM,
    registerDiff: registerDiff, registerSize: registerSize, diffGroups: diffGroups, sizeList: sizeList,
    resolve: resolve, judgeSize: judgeSize, correctChoice: correctChoice
    , available: available, dealRefs: dealRefs, mergeSeen: mergeSeen,
    newSession: newSession, choicesFor: choicesFor, answerOrder: answerOrder, currentAnswerer: currentAnswerer,
    startAnswering: startAnswering, submitAnswer: submitAnswer, reveal: reveal, next: next,
    standings: standings, titles: titles, normalizeSession: normalizeSession
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PriTestChieCore = api;
})();
