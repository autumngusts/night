// 少女藥師的獨語（yakushi）：藥箱以外的物品規則（M5～M6，擴張計畫 §4.4～§4.6）。不碰 DOM、不讀寫 localStorage。
//   採藥、市集、標本、調製與方劑冊、委託板、風物冊、場所冊。藥箱本身（satchel*、gainHerb）在 yakushi_core.js。
//   資料由 yakushi_world.js 的 gather／market／specimen／formulas／requests／codex 提供（建置時從劇本檔產生）。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  function C() { return root.PriTestYakushiCore; }
  function M() { return root.PriTestYakushiMap; }
  function own(o, k) { return !!o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k); }
  function obj(save, key) {
    if (!save[key] || typeof save[key] !== "object" || Array.isArray(save[key])) save[key] = {};
    return save[key];
  }

  // ---- 暫定數值（試玩後調整）----
  var REQUESTS_PER_BOARD = 2;   // 每個委託板一天最多幾件（擴張計畫 §4.5）

  function W() { return M().getWorld() || {}; }
  function today(save) { return C().clockOf(save.time).day; }
  function volNow(save) { var v = C().volumeAt(today(save)); return v ? v.id : 1; }
  function seed(str) { var n = 0; for (var i = 0; i < str.length; i++) n += str.charCodeAt(i); return n; }
  function busy(save) { var run = C().activeRun(save); return !!run && run.phase !== "investigate"; }
  // 開放中、而且在目前的區域（M6：出宮時只能用城下的地點，在宮內只能用宮內的）
  function placeOpenNow(save, placeId) { return M().reachable(save, placeId); }
  function hasFacility(placeId, f) { var p = M().place(placeId); return !!p && (p.facilities || []).indexOf(f) >= 0; }
  function byVol(table, placeId, save) {
    var t = own(table, placeId) ? table[placeId] : null, v = String(volNow(save));
    return t && own(t, v) ? t[v] : [];
  }
  function cleared(save, cid) { var c = own(save.cases, cid) ? save.cases[cid] : null; return !!(c && c.cleared === true); }

  // ===== 採藥：早／午／暮，一個地點一天一次，耗 1 時段 =====
  function gatherList(save, placeId) { return byVol(W().gather || {}, placeId, save); }
  function canGather(save, placeId) {
    var list = gatherList(save, placeId);
    if (!list.length || !placeOpenNow(save, placeId)) return { error: "none" };
    if (C().clockOf(save.time).slot === "night") return { error: "slot" };
    if (obj(save, "gathered")[placeId] === today(save)) return { error: "done" };
    if (busy(save)) return { error: "busy" };
    if (C().satchelCount(save) >= C().SATCHEL_MAX) return { error: "full" };
    return { ok: true, herbs: list };
  }
  function gather(save, placeId) {
    var g = canGather(save, placeId);
    if (!g.ok) return g;
    var day = today(save), id = g.herbs[(day * 5 + seed(placeId)) % g.herbs.length];   // 確定性：同一天同一地點一定同一味
    var r = C().passTime(save, C().HOURS_PER_SLOT);
    if (r.error) return r;
    obj(save, "gathered")[placeId] = day;
    var h = C().gainHerb(save, id);
    return { ok: true, id: id, fresh: h.fresh, stored: h.stored };
  }

  // ===== 市集：買 1 個，耗錢不耗時段（M6）=====
  function marketList(save, placeId) { return hasFacility(placeId, "market") ? byVol(W().market || {}, placeId, save) : []; }
  function buy(save, placeId, herbId) {
    if (!placeOpenNow(save, placeId)) return { error: "none" };
    var item = null;
    marketList(save, placeId).forEach(function (x) { if (x.id === herbId) item = x; });
    if (!item) return { error: "none" };
    if (busy(save)) return { error: "busy" };
    if ((save.money || 0) < item.price) return { error: "money" };
    if (C().satchelCount(save) >= C().SATCHEL_MAX) return { error: "full" };
    save.money -= item.price;
    var h = C().gainHerb(save, herbId);
    return { ok: true, id: herbId, price: item.price, fresh: h.fresh };
  }

  function shopName(placeId) { var n = W().shopNames || {}; return own(n, placeId) ? n[placeId] : ""; }

  // ===== 標本（2026-12-22）：付幾文錢看一味，記進藥材冊，不會拿到藥材（毒物、礦石、買不起的珍品）。不耗時段 =====
  // 標本跨卷累加：之前的卷看得到的，之後一直都看得到
  function specimen(save, placeId) {
    var t = W().specimen || {}, v = volNow(save), s = own(t, placeId) ? t[placeId] : null, list = [];
    if (!s || !hasFacility(placeId, "specimen")) return null;
    Object.keys(s.vols).sort(function (a, b) { return a - b; }).forEach(function (k) { if (Number(k) <= v) list = list.concat(s.vols[k]); });
    return list.length ? { title: s.title, text: s.text, list: list } : null;
  }
  function look(save, placeId, herbId) {
    var s = placeOpenNow(save, placeId) ? specimen(save, placeId) : null, item = null;
    if (s) s.list.forEach(function (x) { if (x.id === herbId) item = x; });
    if (!item) return { error: "none" };
    if (busy(save)) return { error: "busy" };
    if (obj(save, "herbsSeen")[herbId] === true) return { ok: true, id: herbId, price: 0, fresh: false };   // 認得的，再看不用錢
    if ((save.money || 0) < item.price) return { error: "money" };
    save.money -= item.price;
    C().learnHerb(save, herbId);
    return { ok: true, id: herbId, price: item.price, fresh: true };
  }

  // ===== 調製：在「調製」設施，選藥箱裡 2～3 味，耗 1 時段 =====
  function formulas() { return W().formulas || []; }
  function formula(id) { var l = formulas(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function sameSet(a, b) {
    if (a.length !== b.length) return false;
    var x = a.slice().sort(), y = b.slice().sort();
    for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  }
  function canBrew(save, placeId) {
    if (!hasFacility(placeId, "brew") || !placeOpenNow(save, placeId)) return { error: "none" };
    if (busy(save)) return { error: "busy" };
    return { ok: true };
  }
  function brew(save, placeId, herbIds) {
    var c = canBrew(save, placeId);
    if (!c.ok) return c;
    if (!Array.isArray(herbIds) || herbIds.length < 2 || herbIds.length > 3) return { error: "count" };
    for (var i = 0; i < herbIds.length; i++) {
      if (herbIds.indexOf(herbIds[i]) !== i) return { error: "count" };
      if (!C().satchelHas(save, herbIds[i], 1)) return { error: "satchel" };
    }
    var r = C().passTime(save, C().HOURS_PER_SLOT);
    if (r.error) return r;
    var fm = null;
    formulas().forEach(function (f) { if (sameSet(f.herbs, herbIds)) fm = f; });
    if (!fm) return { ok: true, hit: false };   // 沒調成：藥材不消耗
    herbIds.forEach(function (h) { C().satchelTake(save, h, 1); });
    C().satchelAdd(save, fm.id, 1);   // 剛拿出 2～3 味，一定放得下
    var book = obj(save, "formulas"), fresh = book[fm.id] !== true;
    book[fm.id] = true;
    return { ok: true, hit: true, formula: fm, fresh: fresh };
  }
  function formulaBook(save) {
    var book = obj(save, "formulas");
    return formulas().map(function (f) { return { formula: f, known: book[f.id] === true }; });
  }

  // ===== 委託板：每天每個委託板最多 2 件；交付耗 1 時段 =====
  function requests() { return W().requests || []; }
  function request(id) { var l = requests(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function reqNeedsMet(save, r) {
    var n = r.needs || {};
    if (n.day && today(save) < n.day) return false;
    if (n.vol && volNow(save) < n.vol) return false;
    if (n.only && volNow(save) !== n.only) return false;   // 只在那一卷（季節）出現
    return (n.cleared || []).every(function (c) { return cleared(save, c); });
  }
  function reqDoneCount(save, id) { var d = obj(save, "requests"); return own(d, id) ? d[id] : 0; }
  function requestsAt(save, placeId) {
    if (!hasFacility(placeId, "board") || !placeOpenNow(save, placeId)) return [];
    var rd = obj(save, "reqDay"), day = today(save);
    // 今天交過的也留在 pool 裡，選出來的 2 件才不會因為交付而換人；選完再藏起今天交過的（qa 2026-12-17）
    var pool = requests().filter(function (r) {
      return r.place === placeId && reqNeedsMet(save, r) && (r.repeat || reqDoneCount(save, r.id) === 0 || rd[r.id] === day);
    });
    var out = pool;
    if (pool.length > REQUESTS_PER_BOARD) {
      // 一天往後移 REQUESTS_PER_BOARD 件，每一件都輪得到。有當季限定的：一件當季、一件平常，過了季節才不會多半沒看到
      var sd = seed(placeId), n = REQUESTS_PER_BOARD;
      var only = pool.filter(function (r) { return !!(r.needs && r.needs.only); }), rest = pool.filter(function (r) { return only.indexOf(r) < 0; });
      if (only.length && rest.length) out = [only[(day + sd) % only.length], rest[(day + sd) % rest.length]];
      else {
        out = [];
        for (var i = 0; i < n; i++) out.push(pool[(day * n + sd + i) % pool.length]);
      }
    }
    return out.filter(function (r) { return rd[r.id] !== day; });
  }
  function reqReady(save, r) { return C().satchelHas(save, r.item.id, r.item.n || 1); }
  function deliverRequest(save, placeId, id) {
    var r = null;
    requestsAt(save, placeId).forEach(function (x) { if (x.id === id) r = x; });
    if (!r) return { error: "none" };
    if (!reqReady(save, r)) return { error: "item" };
    if (busy(save)) return { error: "busy" };
    var pr = C().passTime(save, C().HOURS_PER_SLOT);
    if (pr.error) return pr;
    C().satchelTake(save, r.item.id, r.item.n || 1);
    var gives = C().grant(save, r.gives);
    obj(save, "requests")[r.id] = reqDoneCount(save, r.id) + 1;
    obj(save, "reqDay")[r.id] = today(save);
    return { ok: true, request: r, lines: r.done || [], gives: gives };
  }

  // ===== 風物冊、場所冊 =====
  function codex() { return W().codex || []; }
  function codexOpen(save, e) {
    var u = e.unlock || { kind: "start" };
    switch (u.kind) {
      case "volume": return volNow(save) >= u.n;
      case "chore": { var d = save.chores && save.chores.done; return own(d, u.id) && d[u.id] === 1; }
      case "quest": return own(save.quests, u.id) && save.quests[u.id] === "done";
      case "case": return cleared(save, u.id);
      case "met": return M().known(save, u.id);
      case "event": return own(save.events, u.id) && save.events[u.id].done === true;
      case "request": return reqDoneCount(save, u.id) > 0;
      default: return true;
    }
  }
  function codexBook(save) { return codex().map(function (e) { return { entry: e, open: codexOpen(save, e) }; }); }
  function seePlace(save, placeId) {
    var s = obj(save, "placesSeen"), fresh = s[placeId] !== true;
    if (M().place(placeId)) s[placeId] = true;
    return fresh;
  }
  function placeBook(save) {
    var s = obj(save, "placesSeen");
    return (W().places || []).map(function (p) { return { place: p, open: s[p.id] === true }; });
  }

  var api = {
    REQUESTS_PER_BOARD: REQUESTS_PER_BOARD,
    gatherList: gatherList, canGather: canGather, gather: gather,
    marketList: marketList, buy: buy, shopName: shopName, specimen: specimen, look: look,
    formulas: formulas, formula: formula, canBrew: canBrew, brew: brew, formulaBook: formulaBook,
    requests: requests, request: request, requestsAt: requestsAt, reqReady: reqReady, deliverRequest: deliverRequest,
    codex: codex, codexOpen: codexOpen, codexBook: codexBook, seePlace: seePlace, placeBook: placeBook
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PriTestYakushiItems = api;
})();
