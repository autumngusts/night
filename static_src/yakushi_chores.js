// 少女藥師的獨語（yakushi）：日課的規則（M3c，擴張計畫 §4.1）。不碰 DOM、不讀寫 localStorage。
// 題庫由 yakushi_daily.js（建置時從 site_src/yakushi_story/daily 產生）用 registerChores() 登記。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  function C() { return root.PriTestYakushiCore; }
  function own(o, k) { return !!o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k); }

  // ---- 暫定數值（試玩後調整）----
  var CHORE_SLOT = "morning";   // 日課只在早上做
  var CHORE_BASE_PAY = 1;       // 不論對錯的工錢（文）

  var chores = { types: [] };
  function registerChores(def) { chores = def && Array.isArray(def.types) ? def : { types: [] }; }
  function getChores() { return chores; }
  function type(id) { for (var i = 0; i < chores.types.length; i++) if (chores.types[i].id === id) return chores.types[i]; return null; }
  function typeAt(placeId) { for (var i = 0; i < chores.types.length; i++) if (chores.types[i].place === placeId) return chores.types[i]; return null; }

  function cs(save) {
    if (!save.chores || typeof save.chores !== "object" || Array.isArray(save.chores)) save.chores = { day: 0, done: {} };
    if (!save.chores.done || typeof save.chores.done !== "object" || Array.isArray(save.chores.done)) save.chores.done = {};
    return save.chores;
  }
  function today(save) { return C().clockOf(save.time).day; }
  function doneToday(save) { return cs(save).day === today(save); }
  function available(save) {
    if (C().clockOf(save.time).slot !== CHORE_SLOT) return { error: "slot" };
    if (doneToday(save)) return { error: "done" };
    var run = C().activeRun(save);
    if (run && run.phase !== "investigate") return { error: "busy" };
    return { ok: true };
  }
  // 確定性出題：同一天、同一個存檔一定是同一題
  function questionFor(save, typeId) {
    var t = type(typeId); if (!t || !t.questions.length) return null;
    // 種子用日課 id 算（不用在清單中的位置），新增日課檔不會讓別種日課換題
    var done = cs(save).done, idx = 0;
    for (var i = 0; i < t.id.length; i++) idx += t.id.charCodeAt(i);
    var pool = t.questions.filter(function (q) { return !(own(done, q.id) && done[q.id] === 1); });
    if (!pool.length) pool = t.questions;
    return pool[(today(save) * 7 + idx * 3) % pool.length];
  }
  function findQ(t, qid) { for (var i = 0; i < t.questions.length; i++) if (t.questions[i].id === qid) return t.questions[i]; return null; }
  function answer(save, typeId, qid, optionIndex) {
    var t = type(typeId), q = t ? findQ(t, qid) : null;
    if (!q || typeof optionIndex !== "number" || optionIndex < 0 || optionIndex >= q.options.length) return { error: "bad" };
    var av = available(save); if (av.error) return av;
    var c = cs(save), day = today(save);
    var r = C().passTime(save, C().HOURS_PER_SLOT);
    if (r.error) return r;
    var correct = optionIndex === q.answer;
    c.day = day;
    c.done[q.id] = correct || (own(c.done, q.id) && c.done[q.id] === 1) ? 1 : 0;
    save.money = (save.money || 0) + CHORE_BASE_PAY;
    var gives = correct ? q.gives.map(function (g) {
      var o = { kind: g.kind };
      if (g.kind === "herb") o.id = g.id; else if (g.kind === "trust") { o.who = g.who; o.n = g.n; } else o.n = g.n;
      return o;
    }) : [];
    gives.forEach(function (g) {
      if (g.kind === "money") save.money += g.n;
      else if (g.kind === "pass") save.passes = (save.passes || 0) + g.n;
      else if (g.kind === "trust") g.total = C().addTrust(save, g.who, g.n);   // M5e：日課時遇到的人
      else if (g.kind === "herb") { var r = C().gainHerb(save, g.id); g.fresh = r.fresh; g.stored = r.stored; }   // M5：也放進藥箱
    });
    return { ok: true, correct: correct, lines: correct ? q.right : q.wrong, pay: CHORE_BASE_PAY, gives: gives };
  }

  var api = {
    CHORE_SLOT: CHORE_SLOT, CHORE_BASE_PAY: CHORE_BASE_PAY,
    registerChores: registerChores, getChores: getChores, type: type, typeAt: typeAt,
    doneToday: doneToday, available: available, questionFor: questionFor, answer: answer
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PriTestYakushiChores = api;
})();
