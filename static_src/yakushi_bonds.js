// 少女藥師的獨語（yakushi）：信賴、支線、人物頁的規則（M4，擴張計畫 §4.3）。不碰 DOM、不讀寫 localStorage。
// 支線與人物頁寫在人物檔（site_src/yakushi_story/npc/*.txt），建置時併進 yakushi_world.js 的 people[id].quests／pages。
// 一個人的支線照檔案順序一步一步來；前一步完成才輪到下一步。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  function C() { return root.PriTestYakushiCore; }
  function M() { return root.PriTestYakushiMap; }
  function own(o, k) { return !!o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k); }

  function quests(id) { var p = M().person(id); return p && Array.isArray(p.quests) ? p.quests : []; }
  function pagesOf(id) { var p = M().person(id); return p && Array.isArray(p.pages) ? p.pages : []; }
  function qs(save) {
    if (!save.quests || typeof save.quests !== "object" || Array.isArray(save.quests)) save.quests = {};
    return save.quests;
  }
  function stateOf(save, qid) {
    var q = qs(save);
    return own(q, qid) && (q[qid] === "open" || q[qid] === "done") ? q[qid] : "none";
  }
  function current(save, id) {
    var l = quests(id);
    for (var i = 0; i < l.length; i++) if (stateOf(save, l[i].id) !== "done") return l[i];
    return null;
  }
  function openQuest(save, id) { var q = current(save, id); return q && stateOf(save, q.id) === "open" ? q : null; }
  function cleared(save, cid) { var c = own(save.cases, cid) ? save.cases[cid] : null; return !!(c && c.cleared === true); }
  function needsMet(save, id, q) {
    var n = q.needs || {};
    if (n.day && C().clockOf(save.time).day < n.day) return false;
    if (n.trust && C().trustOf(save, id) < n.trust) return false;
    return (n.cleared || []).every(function (c) { return cleared(save, c); });
  }
  // 人在地圖上，而且（有指定地點時）停在那個地點
  function present(save, id, q) {
    var pos = M().positionAt(id, save.time, save);
    return !!pos && (!M().hereNow || M().hereNow(save, id)) && (!q.place || pos.place === q.place);   // M6：同一區域才碰得到
  }
  function canFinish(save, q) {
    var f = q.finish || { kind: "talk" };
    if (f.kind === "money") return (save.money || 0) >= f.n;
    if (f.kind === "herb" || f.kind === "formula") return C().satchelHas(save, f.id, 1);   // M5：從藥箱交出 1 個
    return true;
  }
  function offer(save, id) {
    var q = current(save, id);
    if (!q || stateOf(save, q.id) !== "none" || !M().known(save, id) || !needsMet(save, id, q) || !present(save, id, q)) return null;
    return q;
  }
  function deliverable(save, id) {
    var q = current(save, id);
    if (!q || stateOf(save, q.id) !== "open" || !present(save, id, q) || !canFinish(save, q)) return null;
    return q;
  }
  // 完成：付錢、給獎勵、記 done
  function complete(save, id, q) {
    var paid = q.finish && q.finish.kind === "money" ? q.finish.n : 0;
    save.money = (save.money || 0) - paid;
    if (q.finish && (q.finish.kind === "herb" || q.finish.kind === "formula")) C().satchelTake(save, q.finish.id, 1);
    qs(save)[q.id] = "done";
    var gives = (q.gives || []).map(function (g) {
      var o = { kind: g.kind };
      if (g.kind === "herb") o.id = g.id; else o.n = g.n;
      return o;
    });
    gives.forEach(function (g) {
      if (g.kind === "trust") g.total = C().addTrust(save, id, g.n);
      else if (g.kind === "money") save.money += g.n;
      else if (g.kind === "pass") save.passes = (save.passes || 0) + g.n;
      else if (g.kind === "herb") { var r = C().gainHerb(save, g.id); g.fresh = r.fresh; g.stored = r.stored; }
    });
    return { gives: gives, paid: paid };
  }
  function accept(save, id) {
    var q = offer(save, id);
    if (!q) return { error: "none" };
    var r = C().passTime(save, C().HOURS_PER_SLOT);
    if (r.error) return r;
    var f = q.finish || { kind: "talk" };
    if (f.kind === "talk") {   // 只要說說話：接下當下就完成
      var c = complete(save, id, q);
      return { ok: true, quest: q, lines: (q.ask || []).concat(q.done || []), finished: true, gives: c.gives, paid: c.paid };
    }
    qs(save)[q.id] = "open";
    return { ok: true, quest: q, lines: q.ask || [], finished: false, gives: [], paid: 0 };
  }
  function deliver(save, id) {
    var q = deliverable(save, id);
    if (!q) return { error: "none" };
    var r = C().passTime(save, C().HOURS_PER_SLOT);
    if (r.error) return r;
    var c = complete(save, id, q);
    return { ok: true, quest: q, lines: q.done || [], finished: true, gives: c.gives, paid: c.paid };
  }
  function progress(save, id) {
    var l = quests(id), n = 0;
    l.forEach(function (q) { if (stateOf(save, q.id) === "done") n++; });
    return { done: n, total: l.length };
  }
  function pageOpen(save, id, pg) {
    if (!M().known(save, id)) return false;
    var u = pg.unlock || { kind: "met" };
    if (u.kind === "trust") return C().trustOf(save, id) >= u.n;
    if (u.kind === "quest") return stateOf(save, u.id) === "done";
    if (u.kind === "case") return cleared(save, u.id);
    return true;
  }
  function pages(save, id) { return pagesOf(id).filter(function (pg) { return pageOpen(save, id, pg); }); }

  var api = {
    quests: quests, pagesOf: pagesOf, stateOf: stateOf, current: current, openQuest: openQuest,
    offer: offer, deliverable: deliverable, accept: accept, deliver: deliver, progress: progress, pages: pages
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PriTestYakushiBonds = api;
})();
