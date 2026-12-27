// 少女藥師的獨語（yakushi）：幕間的規則（2026-12-28）。各卷的卷頭、卷尾、終章，以及圖鑑的收集獎勵。
// 不碰 DOM、不讀寫 localStorage。資料在世界資料的 scenes（建置時從 site_src/yakushi_story/scene 產生，已照播放順序排好）。
// 存檔：save.scenes[id] = true（播過，或錯過時機、直接收進獨語帖）；save.sceneSlot = 上次播幕間或餘韻的時段（第幾個時段 + 1）
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  function C() { return root.PriTestYakushiCore; }
  function M() { return root.PriTestYakushiMap; }
  function own(o, k) { return !!o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k); }

  function list() { return M().getWorld().scenes || []; }
  function seen(save, id) { return own(save.scenes, id) && save.scenes[id] === true; }
  function mark(save, id) {
    if (!save.scenes || typeof save.scenes !== "object" || Array.isArray(save.scenes)) save.scenes = {};
    save.scenes[id] = true;
  }
  function slotNo(save) { return Math.floor((save.time || 0) / C().HOURS_PER_SLOT) + 1; }
  // 餘韻也算：同一個時段不要接連播好幾段
  function hold(save) { save.sceneSlot = slotNo(save); }

  function cleared(save, cid) { return own(save.cases, cid) && !!save.cases[cid] && save.cases[cid].cleared === true; }
  // 那一卷的案件（照日曆）
  function volCases(vol) {
    return C().CASE_ORDER.filter(function (id) { var e = C().calendarEntry(id); return !!e && e.volume === vol && !!C().getCase(id); });
  }
  function allCleared(save, vol) { return volCases(vol).every(function (id) { return cleared(save, id); }); }
  function begun(save, vol) {
    var id = volCases(vol)[0], c = id && own(save.cases, id) ? save.cases[id] : null;
    return !!c && (c.cleared === true || !!c.run);
  }
  // 錯過時機：那一卷的第一件案子已經開始，就不再播卷頭；下一卷的案子已經開始，就不再播卷尾
  function late(save, s) {
    if (s.kind === "head") return begun(save, s.vol);
    return s.kind === "tail" && begun(save, s.vol + 1);
  }

  // ---- 收集 ----
  function count(save, book) {
    var I = root.PriTestYakushiItems, B = root.PriTestYakushiBonds;
    switch (book) {
      case "herb": return root.PriTestYakushiHerbs.list().filter(function (h) { return own(save.herbsSeen, h.id) && save.herbsSeen[h.id] === true; }).length;
      case "formula": return I.formulaBook(save).filter(function (x) { return x.known; }).length;
      case "place": return I.placeBook(save).filter(function (x) { return x.open; }).length;
      case "custom": return I.codexBook(save).filter(function (x) { return x.open; }).length;
      case "cast": return Object.keys(M().getWorld().people).reduce(function (n, id) { return n + B.pages(save, id).length; }, 0);
      default: return 0;
    }
  }
  // 圖鑑某一冊的下一個獎勵：{ left: 還差幾個, blocked: 數量夠了、但案件還沒辦到 }；都看過就是 null
  function next(save, book) {
    var s = list().filter(function (x) { return x.kind === "collect" && x.needs.book === book && !seen(save, x.id); })[0];
    if (!s) return null;
    return { left: Math.max(0, s.needs.n - count(save, book)), blocked: !s.needs.cleared.every(function (c) { return cleared(save, c); }) };
  }

  function due(save, s) {
    var held = save.sceneSlot === slotNo(save), queue = Array.isArray(save.aftermath) && save.aftermath.length > 0;
    var clock = C().clockOf(save.time);
    switch (s.kind) {
      case "head": { var v = C().volumeAt(clock.day); return !!v && v.id >= s.vol && (s.vol === 1 || allCleared(save, s.vol - 1)); }
      // 已經到下一卷的日子就不等了（案子辦到期限邊緣時，隔天就是下一案，再等就會錯過）
      case "tail": { var tv = C().volumeAt(clock.day); return allCleared(save, s.vol) && ((!held && !queue) || (!!tv && tv.id > s.vol)); }
      // 終章：最後一段卷尾的隔天以後
      case "end": return !held && !queue && Math.floor(((save.sceneSlot || 1) - 1) * C().HOURS_PER_SLOT / C().HOURS_PER_DAY) + 1 < clock.day;
      default: return !held && !queue && count(save, s.needs.book) >= s.needs.n && s.needs.cleared.every(function (c) { return cleared(save, c); });
    }
  }
  // 進今日畫面時呼叫。回傳 { scene: 要播的（沒有就 null）, gives: 獎勵, missed: 這次直接收進獨語帖的數量 }。辦案中、人在宮外時不播
  function take(save) {
    var out = { scene: null, gives: [], missed: 0 };
    if (C().activeRun(save) || M().isOut(save)) return out;
    var story = list().filter(function (s) { return s.kind !== "collect"; });
    story.forEach(function (s) { if (!seen(save, s.id) && late(save, s)) { mark(save, s.id); out.missed++; } });
    // 主線照順序，前一段沒播就不播後面的；沒有輪到主線才看收集
    var s = story.filter(function (x) { return !seen(save, x.id); })[0];
    if (!s || !due(save, s)) s = list().filter(function (x) { return x.kind === "collect" && !seen(save, x.id) && due(save, x); })[0];
    if (!s) return out;
    mark(save, s.id); hold(save);
    out.scene = s; out.gives = C().grant(save, s.gives);
    return out;
  }

  var api = { list: list, seen: seen, hold: hold, count: count, next: next, take: take };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PriTestYakushiScenes = api;
})();
