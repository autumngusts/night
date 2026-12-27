// 少女藥師的獨語（yakushi）：小事件的規則（2026-12-27，docs/yakushi_commissions/events.md）。不碰 DOM、不讀寫 localStorage。
// 資料在世界資料的 events（建置時從 site_src/yakushi_story/event 產生）。
// 存檔：save.events[id] = { open: 開場播過, seen: [看過的查看], tried: [選過的錯選項], done: 結束 }
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  function C() { return root.PriTestYakushiCore; }
  function M() { return root.PriTestYakushiMap; }
  function own(o, k) { return !!o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k); }

  function list() { return M().getWorld().events || []; }
  function get(id) { return list().filter(function (e) { return e.id === id; })[0] || null; }
  // 讀進度（不寫入存檔）
  function progress(save, id) { return own(save.events, id) ? save.events[id] : { open: false, seen: [], tried: [], done: false }; }
  function touch(save, id) {
    if (!save.events || typeof save.events !== "object" || Array.isArray(save.events)) save.events = {};
    if (!own(save.events, id)) save.events[id] = { open: false, seen: [], tried: [], done: false };
    return save.events[id];
  }
  function done(save, id) { return progress(save, id).done === true; }

  // 還沒做、日子到了、前面的案件通關了、沒有大案件在進行。錯過也一直留著
  function waiting(save, e) {
    var c = C().clockOf(save.time);
    return !done(save, e.id) && c.day >= e.day && !C().activeRun(save) &&
      e.cleared.every(function (id) { return own(save.cases, id) && save.cases[id].cleared === true; }) &&
      M().openPlaces(save.time).some(function (p) { return p.id === e.place; });
  }
  function slotOk(save, e) { return e.slots.indexOf(C().clockOf(save.time).slot) >= 0; }
  // 地圖上的「？」。open：現在這個時段可以做
  function marks(save) {
    return list().filter(function (e) { return waiting(save, e); })
      .map(function (e) { return { id: e.id, place: e.place, open: slotOk(save, e) }; });
  }
  // 同一個地點有兩件時一次一件，先給現在做得了的
  function at(save, placeId) {
    var ms = marks(save).filter(function (m) { return m.place === placeId; });
    return ms.filter(function (m) { return m.open; })[0] || ms[0] || null;
  }
  function available(save, id) {
    var e = get(id);
    if (!e || !waiting(save, e)) return { error: "none" };
    if (!M().reachable(save, e.place)) return { error: "away" };
    return slotOk(save, e) ? { ok: true } : { error: "slot" };
  }

  // 開始（或接著上次）。fresh：第一次，要播開場
  function start(save, id) {
    var av = available(save, id); if (av.error) return av;
    var p = touch(save, id), fresh = !p.open;
    p.open = true;
    return { ok: true, fresh: fresh, lines: get(id).lines };
  }
  function look(save, id, lookId) {
    var av = available(save, id); if (av.error) return av;
    var x = get(id).looks.filter(function (l) { return l.id === lookId; })[0];
    if (!x) return { error: "bad" };
    var p = touch(save, id);
    if (p.seen.indexOf(lookId) < 0) p.seen.push(lookId);
    return { ok: true, look: x };
  }
  function left(save, id) {
    var p = progress(save, id);
    return get(id).looks.filter(function (l) { return p.seen.indexOf(l.id) < 0; }).length;
  }
  // 全部看過才能答。答錯：不花時間、可以重選（選過的不能再選），只是拿不到「一次答對」。答對：耗 1 時段、給獎勵
  function answer(save, id, i) {
    var av = available(save, id); if (av.error) return av;
    var e = get(id), p = touch(save, id);
    if (left(save, id)) return { error: "look" };
    if (typeof i !== "number" || !(i >= 0 && i < e.options.length) || (i !== e.answer && p.tried.indexOf(i) >= 0)) return { error: "bad" };
    if (i !== e.answer) { p.tried.push(i); return { ok: true, correct: false, lines: e.wrong[i], gives: [] }; }
    var r = C().passTime(save, C().HOURS_PER_SLOT); if (r.error) return r;
    var first = !p.tried.length;
    p.done = true;
    return { ok: true, correct: true, first: first, lines: e.end, gives: C().grant(save, first ? e.gives.concat(e.bonus) : e.gives) };
  }

  var api = { list: list, get: get, progress: progress, done: done, marks: marks, at: at, available: available, start: start, look: look, left: left, answer: answer };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PriTestYakushiEvents = api;
})();
