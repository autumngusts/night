// 少女藥師的獨語（yakushi）：時辰夠不夠用的模擬（2026-12-22）。
// 執行：py -3 generate.py ； node tools/yakushi_check/balance_check.js [次數]
// cases_check.js 只算「最短的必要行動」；這裡模擬會犯錯的真人：一個場所看完再走、追問有時選錯卡、每件證物多試幾種驗法、
// 鑑定偶爾選錯。時辰用完時，手上的卡要足夠指認（Core.boardShort 為 false）的比例要到 PLAYERS 的下限，否則玩家只能整案重來。
"use strict";
var path = require("path"), fs = require("fs"), assert = require("assert");
var DIST = path.join(__dirname, "..", "..", "dist", "static");
["", "_poison", "_mineral", "_animal", "_tonic", "_clear", "_boudoir"].forEach(function (c) { require(path.join(DIST, "yakushi_herbs" + c + ".js")); });
require(path.join(DIST, "yakushi_core.js"));
fs.readdirSync(DIST).filter(function (f) { return /^yakushi_(case|calendar)/.test(f); }).forEach(function (f) { require(path.join(DIST, f)); });
var C = globalThis.PriTestYakushiCore, H = globalThis.PriTestYakushiHerbs, N = Number(process.argv[2]) || 300, PLAYERS = [[0.85, 0.9], [0.6, 0.8]];   // [追問命中率, 湊齊比例的下限]：細心、粗心
var seed = 20261223;
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
function pick(a) { return a[Math.floor(rnd() * a.length)]; }

// hitRate：追問時一次就選對卡的機率
function play(id, hitRate) {
  var s = C.newSave(), d = C.getCase(id), miss = {};
  s.unlocked = C.CASE_ORDER.slice();
  var r = C.startCase(s, id, { world: true });
  function on() { return r.phase === "investigate"; }
  function has(c) { return r.cards.indexOf(c) >= 0; }
  function think() {
    for (var again = true; again;) {
      again = false;
      C.puzzleList(r).forEach(function (q) {
        var p = d.puzzles.filter(function (x) { return x.id === q.id; })[0];
        if (!q.solved && p.answer.every(has)) { C.answerPuzzle(r, q.id, p.answer.slice()); again = true; }
      });
    }
  }
  function test(cid, m) { if (on() && !((cid + "|" + m) in r.tested)) C.runTest(r, cid, m); }
  // all：沒有別的線索時，把還沒試過的驗法全試一遍、該鑑定的都鑑定
  function lab(all) {
    r.cards.slice().forEach(function (cid) {
      var c = d.cards[cid];
      if (!c || c.kind !== "evidence" || !(c.herb || C.testable(d, cid))) return;
      if (c.herb && r.identified[cid] !== c.herb) {
        H.METHODS.forEach(function (m) { if (C.candidates(C.evidenceTags(r, cid)).length > 1 && (m !== "taste" || rnd() < 0.4)) test(cid, m); });
        var cand = C.candidates(C.evidenceTags(r, cid));
        if (on() && cand.length && cand.length <= 2) C.identify(r, cid, cand.length === 1 || rnd() < 0.7 ? c.herb : pick(cand).id);
      }
      H.METHODS.forEach(function (m) { if (all || rnd() < (c.herb ? 0.25 : 0.5)) test(cid, m); });
    });
    (d.patients || []).forEach(function (p) {
      var st = r.patients[p.id];
      if (on() && !st.cured && !st.lost) C.giveRemedy(r, p.id, rnd() < 0.7 ? p.remedy.slice() : d.medicineBox.slice(0, 2), C.remedyBox(s, r));
    });
  }
  function hits(spotId) { return d.presses.filter(function (x) { return x.spot === spotId && x.card && !r.pressed[spotId + "|" + x.card]; }); }
  function ask(spotId) {
    var m = miss[spotId] = miss[spotId] || { n: 0, at: 0, tried: {} };
    for (var i = 0; i < 8 && on(); i++) {
      if (m.n >= 2 && m.at === r.cards.length) return;      // 連錯兩次先放棄，拿到新卡再試
      if (m.at !== r.cards.length && m.n >= 2) m.n = 1;
      var good = hits(spotId).filter(function (x) { return has(x.card); });
      if (good.length && rnd() < hitRate) { C.press(r, spotId, good[0].card); think(); continue; }
      if (!good.length && rnd() < 0.55) return;
      var pool = r.cards.filter(function (c) { return !m.tried[c] && !d.presses.some(function (x) { return x.spot === spotId && x.card === c; }); });
      if (!pool.length) return;
      var c = pick(pool);
      m.tried[c] = true; C.press(r, spotId, c); m.n++; m.at = r.cards.length;
    }
  }
  for (var round = 0, idle = 0, stuck = 0; round < 80 && on(); round++) {
    var here = d.places.filter(function (x) { return x.id === r.place; })[0];
    here.spots.forEach(function (sp) { if (on() && !r.done[sp.id] && C.spotOpen(r, sp, s)) { C.visit(r, sp.id, s); think(); } });
    here.spots.forEach(function (sp) { if (on() && C.canPress(r, sp.id)) ask(sp.id); });
    lab(); think();
    if (!on() || (!C.boardShort(r) && !C.requiredLeft(r).length)) break;
    var next = d.places.filter(function (x) { return x.id !== r.place && x.spots.some(function (sp) { return !r.done[sp.id] && C.spotOpen(r, sp, s); }); });
    if (!next.length) {   // 沒有新的調查點：回頭找還有話沒說的人
      next = d.places.filter(function (x) { return x.id !== r.place && x.spots.some(function (sp) { return r.done[sp.id] && hits(sp.id).length; }); });
      if (!next.length || idle++ > 6) {
        if (stuck++ > 2) break;
        idle = 0; Object.keys(miss).forEach(function (k) { miss[k].n = 0; }); lab(true); think(); continue;
      }
      C.move(r, pick(next).id); continue;
    }
    idle = 0; C.move(r, next[0].id);
  }
  return { ok: !C.boardShort(r), used: r.spent };
}

var bad = [];
C.CASE_ORDER.forEach(function (id) {
  var line = id + "（期限 " + C.caseDays(id) * C.HOURS_PER_DAY + " 時辰）";
  PLAYERS.forEach(function (pl) {
    var p = pl[0];
    var ok = 0, used = 0;
    for (var i = 0; i < N; i++) { var o = play(id, p); if (o.ok) { ok++; used += o.used; } }
    line += "　追問命中 " + p * 100 + "%：湊齊 " + (ok / N * 100).toFixed(0) + "%，平均 " + (ok ? (used / ok).toFixed(0) : "-") + " 時辰";
    if (ok / N < pl[1]) bad.push(id + " " + p + " " + ok / N);
  });
  console.log(line);
});
assert.deepStrictEqual(bad, [], "時辰太緊：多數玩家會湊不齊證據，請調 calendar.txt 的「期限」");
console.log("balance_check ok");
