// 少女藥師的獨語（yakushi）：提示。從案件資料推算「下一步該做什麼」，不用為每個案件另外寫提示。
// 不碰 DOM、不改存檔；文字由畫面（yakushi.js）依 step.type 組成三段（方向 → 具體 → 答案）。
// 做法：把結案需要的卡（必要疑點、正解、辯解各一張）當目標，往回找「這張卡從哪裡來」，直到找到現在就能做的一步。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  function Core() { return root.PriTestYakushiCore; }
  function Herbs() { return root.PriTestYakushiHerbs; }
  var FREE_CASE = "case0";   // 序章：從頭就能看提示

  function has(run, c) { return run.cards.indexOf(c) >= 0; }
  function first(list, fn) { for (var i = 0; i < list.length; i++) { var r = fn(list[i]); if (r) return r; } return null; }

  // 往回推：拿到 card 的下一步；已經有、或推不出來就回 null
  function resolver(save, run, def) {
    var seen = {};
    function missing(cards) { return first(cards, function (c) { return has(run, c) ? null : card(c); }); }
    function card(c) {
      if (has(run, c) || seen[c]) return null;
      seen[c] = true;
      var r = c.indexOf("herb:") === 0 ? herb(c.slice(5)) : fromSpot(c) || fromPuzzle(c) || fromPress(c) || fromTest(c) || fromPatient(c);
      seen[c] = false;
      return r;
    }
    function spotStep(p, s) {
      var need = (s.requires || []).filter(function (x) { return !has(run, x); });
      if (need.length) return missing(need);
      return { type: Core().spotOpen(run, s, save) ? "spot" : "wait", key: "spot:" + s.id, place: p.id, spot: s.id, gives: s.gives.slice() };
    }
    function fromSpot(c) {
      return first(def.places, function (p) { return first(p.spots, function (s) {
        return s.gives.indexOf(c) >= 0 && !run.done[s.id] ? spotStep(p, s) : null;
      }); });
    }
    function puzzle(q) {
      if (run.solved[q.id]) return null;
      return missing((q.requires || []).concat(q.answer)) ||
        ((q.requires || []).concat(q.answer).every(function (x) { return has(run, x); }) ? { type: "puzzle", key: "puzzle:" + q.id, puzzle: q.id, answer: q.answer.slice() } : null);
    }
    function fromPuzzle(c) { return first(def.puzzles || [], function (q) { return q.gives.indexOf(c) >= 0 ? puzzle(q) : null; }); }
    function fromPress(c) {
      return first(def.presses || [], function (p) {
        if (!p.card || p.gives.indexOf(c) < 0) return null;
        return first(def.places, function (pl) { return first(pl.spots, function (s) {
          if (s.id !== p.spot) return null;
          if (!run.done[s.id]) return spotStep(pl, s);
          return missing([p.card]) || (has(run, p.card) ? { type: "press", key: "press:" + p.spot + "|" + p.card, place: pl.id, spot: p.spot, card: p.card, gives: p.gives.slice() } : null);
        }); });
      });
    }
    function fromTest(c) {
      return first(def.tests || [], function (x) {
        if (x.gives !== c) return null;
        return missing([x.evidence]) || (has(run, x.evidence) ? { type: "test", key: "test:" + x.evidence + "|" + x.method, evidence: x.evidence, method: x.method, gives: [c] } : null);
      });
    }
    function patient(p) {
      var st = run.patients[p.id];
      return st && !st.cured && !st.lost ? { type: "patient", key: "patient:" + p.id, patient: p.id, remedy: p.remedy.slice() } : null;
    }
    function fromPatient(c) { return first(def.patients || [], function (p) { return p.gives === c ? patient(p) : null; }); }
    // 藥材卡：先拿到證物 → 特徵還分不出來就再驗 → 鑑定
    function herb(id) {
      return first(Object.keys(def.cards), function (e) {
        if (def.cards[e].herb !== id) return null;
        if (!has(run, e)) return missing([e]);
        var tags = Core().evidenceTags(run, e);
        if (Core().candidates(tags).length > 1) {
          var more = first(Object.keys(def.cards), function (k) {
            var cd = def.cards[k];
            return cd.of === e && !has(run, k) && (cd.tags || []).some(function (g) { return tags.indexOf(g) < 0; }) ? card(k) : null;
          });
          if (more) return more;
        }
        return { type: "identify", key: "identify:" + e, evidence: e, herb: id, wrong: !!run.identified[e] && run.identified[e] !== id };
      });
    }
    return { card: card, puzzle: puzzle, patient: patient };
  }

  // 還缺的東西，每個目標各一步：{goal:"puzzle"|"slot"|"rebut"|"patient", slot?, puzzleId?, …step}
  function openSteps(save, run, def) {
    var R = resolver(save, run, def), out = [];
    function push(step, goal) { if (step) { Object.keys(goal).forEach(function (k) { step[k] = goal[k]; }); out.push(step); } }
    (def.requiredPuzzles || []).forEach(function (id) {
      (def.puzzles || []).forEach(function (q) { if (q.id === id) push(R.puzzle(q), { goal: "puzzle" }); });
    });
    Core().SLOTS.forEach(function (s) { push(R.card(def.solution[s]), { goal: "slot", slot: s }); });
    (def.rebuttals || []).forEach(function (r) {
      if (!r.accepts.some(function (c) { return has(run, c); })) push(first(r.accepts, R.card), { goal: "rebut" });
    });
    return out;
  }
  function placeOf(step) { return step.place || null; }

  // next(save, run) → step | null
  function next(save, run) {
    var def = run && Core().getCase(run.caseId);
    if (!def || run.phase === "done") return null;
    var steps = openSteps(save, run, def);
    if (run.phase !== "investigate") {
      // 時辰用完還能不能結案，和畫面用同一個判斷（boardShort）。必要疑點只擋「自願」進推理板，進來之後就不算缺口
      // 還查得到（canRecover）就提示可以追加時辰；玩家可能先選了「直接推理」（2026-12-30）
      if (!(run.hours > 0) && Core().boardShort(run)) return run.phase === "board" && canRecover(save, run) ? { type: "extend", key: "extend" } : { type: "restart", key: "restart" };
      steps = steps.filter(function (s) { return s.goal !== "puzzle"; });
    }
    if (run.phase === "accuse") {
      var rb = Core().currentRebuttal(run), hit = rb && rb.accepts.filter(function (c) { return has(run, c); })[0];
      if (hit) return { type: "present", key: "present:" + run.accuseStep, card: hit };
    }
    // 調查中：眼前這個場所能做的先做，不用來回跑
    if (steps.length) {
      var near = steps.filter(function (s) { return !placeOf(s) || placeOf(s) === run.place; })[0] || steps[0];
      // 剩下的時辰走過去就用完了：照樣指路，但要提醒。board＝卡已經夠結案；restart＝救不回來
      if (placeOf(near) && placeOf(near) !== run.place && run.hours <= 1) near.tight = !Core().boardShort(run) ? "board" : canRecover(save, run) ? "extend" : "restart";
      if (run.phase === "investigate" || near.type === "puzzle") return near;
      near.back = true;   // 推理板、指認：要先回去調查
      return near;
    }
    if (run.phase === "investigate") {
      var R = resolver(save, run, def), pt = first(def.patients || [], R.patient);
      if (pt) { pt.goal = "patient"; return pt; }
      return { type: "board", key: "board" };
    }
    var bad = Core().SLOTS.filter(function (s) { return run.board[s] !== def.solution[s]; })[0];
    return bad ? { type: "slot", key: "slot:" + bad, slot: bad, card: def.solution[bad] } : { type: "submit", key: "submit" };
  }

  // 什麼時候開放：序章與已通關的案件隨時；其他案件先讓玩家自己想，進入中後段或卡住了才開放
  function available(save, run) {
    var def = run && Core().getCase(run.caseId);
    if (!def || run.phase === "done") return false;
    if (run.caseId === FREE_CASE || run.phase !== "investigate" || run.returned === true) return true;   // returned：從推理板回來的
    if (save && save.cases && save.cases[run.caseId] && save.cases[run.caseId].cleared === true) return true;
    if ((run.spent || 0) >= (run.hours + (run.spent || 0)) / 2) return true;
    if (Object.keys(run.qtries).length || run.submits) return true;
    if (Object.keys(run.patients).some(function (k) { return run.patients[k].level > 0; })) return true;
    // 認錯藥材不算：開放提示等於當場公布答錯（設計文件 §5.1）
    // 現在能查的地方都查完了，還沒湊齊
    return !def.places.some(function (p) { return p.spots.some(function (s) { return !run.done[s.id] && Core().spotOpen(run, s, save); }); });
  }

  // canRecover(save, run) → bool：手上的卡不夠結案（boardShort），但缺的正解／反駁卡還找得到能做的一步。
  //   時辰用完時用它決定要不要追加時辰（Core.extendTime）；找不到路就照舊進推理板、請玩家重新調查。
  function canRecover(save, run) {
    var def = run && Core().getCase(run.caseId);
    if (!def || run.phase === "done" || !Core().boardShort(run)) return false;
    function trustLocked(st) {   // 等信賴的調查點：案件中信賴不會變，等不到（時段、第幾天會隨時間打開，照樣算有路）
      if (st.type !== "wait") return false;
      var spot = null;
      def.places.forEach(function (p) { p.spots.forEach(function (x) { if (x.id === st.spot) spot = x; }); });
      return !!(spot && spot.trust && !Core().spotOpen(run, { requires: spot.requires, trust: spot.trust }, save));
    }
    return openSteps(save, run, def).some(function (s) { return (s.goal === "slot" || s.goal === "rebut") && !trustLocked(s); });
  }

  var api = { FREE_CASE: FREE_CASE, next: next, available: available, canRecover: canRecover };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PriTestYakushiHint = api;
})();
