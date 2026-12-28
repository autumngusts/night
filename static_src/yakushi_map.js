// 少女藥師的獨語（yakushi）：地圖與人物走動的規則（M3b，擴張計畫 §4.2.1）。不碰 DOM、不讀寫 localStorage。
// 世界資料由 yakushi_world.js（建置時從 site_src/yakushi_story/world、npc 產生）用 registerWorld() 登記。
// 位置只由「時間＋日程」決定（同一時刻每次算都一樣）；畫面只負責補間動畫。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  function C() { return root.PriTestYakushiCore; }
  function own(o, k) { return !!o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k); }

  var EMPTY = { areas: [], places: [], paths: [], walkers: [], people: {} };
  var world = EMPTY;
  function registerWorld(w) {
    world = w && Array.isArray(w.places) && Array.isArray(w.paths) && Array.isArray(w.walkers) && w.people && typeof w.people === "object" ? w : EMPTY;
  }
  function getWorld() { return world; }
  function find(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function place(id) { return find(world.places, id); }
  function path(id) { return find(world.paths, id); }
  function person(id) { return own(world.people, id) ? world.people[id] : null; }

  function volumeOf(day) { var v = C().volumeAt(day); return v ? v.id : 1; }
  function placeOpen(pl, day) { return !!pl && (pl.open || 1) <= volumeOf(day); }
  function openPlaces(time) {
    var day = C().clockOf(time).day;
    return world.places.filter(function (p) { return placeOpen(p, day); });
  }

  // ---- 日程與位置 ----
  // 案件第 1 天＝實際開始那天（run.startDay，晚開始時往後挪）；還沒開始就用日曆的劇情日
  function caseStartDay(save, caseId) {
    var cs = save && save.cases && own(save.cases, caseId) ? save.cases[caseId] : null, run = cs && cs.run;
    if (run && typeof run.startDay === "number" && run.startDay >= 1) return run.startDay;
    var e = C().calendarEntry(caseId);
    return e ? e.day : -1;
  }
  function overrideDay(ov, save) {
    if (!ov["case"]) return ov.day;
    var d = caseStartDay(save, ov["case"]);
    return d > 0 ? d + ov.day - 1 : -1;
  }
  // save 可省略（省略時案件日的覆寫照日曆算）
  function scheduleAt(id, time, save) {
    var p = person(id); if (!p) return null;
    var c = C().clockOf(time), ovs = p.schedule.overrides || [];
    for (var i = 0; i < ovs.length; i++) if (overrideDay(ovs[i], save) === c.day && own(ovs[i].slots, c.slot)) return ovs[i].slots[c.slot];
    return own(p.schedule.base, c.slot) ? p.schedule.base[c.slot] : null;
  }
  function center(pl) { return [pl.pos[0] + pl.pos[2] / 2, pl.pos[1] + pl.pos[3] / 2]; }
  function routePoints(r) {
    var pa = path(r.path), mid = pa ? pa.points.slice() : [];
    if (r.reverse) mid.reverse();
    return [center(place(r.from))].concat(mid, [center(place(r.to))]);
  }
  function along(pts, f) {
    var segs = [], total = 0, i;
    for (i = 1; i < pts.length; i++) {
      var d = Math.sqrt(Math.pow(pts[i][0] - pts[i - 1][0], 2) + Math.pow(pts[i][1] - pts[i - 1][1], 2));
      segs.push(d); total += d;
    }
    if (!total) return pts[0].slice();
    var left = f * total;
    for (i = 0; i < segs.length; i++) {
      if (left <= segs[i] || i === segs.length - 1) {
        var t = segs[i] ? Math.min(1, left / segs[i]) : 0;
        return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
      }
      left -= segs[i];
    }
    return pts[pts.length - 1].slice();
  }
  // 走動中的人：一個時段 3 時辰，依時辰走到 1/6、3/6、5/6 的位置
  function walkFrac(time) { var h = C().clockOf(time).hour % C().HOURS_PER_SLOT; return (h + 0.5) / C().HOURS_PER_SLOT; }
  function round(v) { return Math.round(v * 100) / 100; }
  function positionAt(id, time, save) {
    var e = scheduleAt(id, time, save); if (!e) return null;
    var day = C().clockOf(time).day;
    if (e.place) {
      var pl = place(e.place);
      if (!placeOpen(pl, day)) return null;
      var c = center(pl);
      return { x: round(c[0]), y: round(c[1]), place: e.place, walking: false, doing: e.doing };
    }
    if (!placeOpen(place(e.from), day) || !placeOpen(place(e.to), day)) return null;
    var xy = along(routePoints(e), walkFrac(time));
    return { x: round(xy[0]), y: round(xy[1]), place: null, from: e.from, to: e.to, walking: true, doing: e.doing };
  }
  function peopleAt(time, save) {
    var out = [];
    Object.keys(world.people).forEach(function (id) {
      var p = positionAt(id, time, save);
      if (p) { p.id = id; out.push(p); }
    });
    return out;
  }
  function slotIndex(time) { return Math.floor(Math.max(0, Math.floor(Number(time)) || 0) / C().HOURS_PER_SLOT); }
  // 路人：每個時段換一條路線（依序輪流），不能點
  function walkersAt(time) {
    var day = C().clockOf(time).day, n = slotIndex(time), out = [];
    world.walkers.forEach(function (w, i) {
      if (!w.routes.length) return;
      var r = w.routes[(n + i) % w.routes.length];
      if (!placeOpen(place(r.from), day) || !placeOpen(place(r.to), day)) return;
      var xy = along(routePoints(r), walkFrac(time));
      out.push({ id: w.id, x: round(xy[0]), y: round(xy[1]), looks: w.looks, from: r.from });
    });
    return out;
  }

  // ---- 人物狀態（save.world）----
  function ws(save) {
    if (!save.world || typeof save.world !== "object") save.world = { met: {}, observed: {}, talked: {} };
    ["met", "observed", "talked"].forEach(function (k) { if (!save.world[k] || typeof save.world[k] !== "object") save.world[k] = {}; });
    return save.world;
  }
  // 見過＝在地圖上搭過話，或在案件裡出場過。認識＝見過，或本來就相識（人物檔「相識：是」：養父、錦鯉樓的人）
  function seen(save, id) {
    var w = ws(save);
    return (own(w.met, id) && w.met[id] === true) || (own(save.castSeen, id) && save.castSeen[id] === true);
  }
  function known(save, id) { var p = person(id); return !!(p && p.acquainted) || seen(save, id); }
  function observed(save, id) { var w = ws(save); return own(w.observed, id) && w.observed[id] === slotIndex(save.time); }
  function talkedToday(save, id) { var w = ws(save); return own(w.talked, id) && w.talked[id] === C().clockOf(save.time).day; }

  // ---- 行動 ----
  // M6：人在不同區域（宮內／城下）就碰不到
  function hereNow(save, id) {
    var pos = positionAt(id, save.time, save);
    return !!pos && (!world.areas.length || personArea(pos) === currentArea(save));
  }
  function observe(save, id) {
    var p = person(id);
    if (!p || !hereNow(save, id)) return { error: "absent" };
    if (observed(save, id)) return { error: "done" };
    ws(save).observed[id] = slotIndex(save.time);
    var slot = C().clockOf(save.time).slot;
    return { ok: true, text: (own(p.observe, slot) && p.observe[slot]) || p.observe["default"] || "" };
  }
  // M4：【接觸 id】信賴N。信賴到 N 以上就用，挑符合的最高那段
  function trustLines(p, save, id) {
    for (var n = C().trustOf(save, id); n >= 1; n--) {
      var k = "trust" + n;
      if (own(p.contact, k) && p.contact[k] && p.contact[k].length) return p.contact[k];
    }
    return null;
  }
  function contact(save, id) {
    var p = person(id);
    if (!p || !hereNow(save, id)) return { error: "absent" };
    var w = ws(save), c = C().clockOf(save.time), wasKnown = seen(save, id);
    // 時段專用的對白（例：夜裡在睡覺）優先；沒有才看是不是第一次見面（在案件裡見過也算見過）
    var slotLines = own(p.contact, c.slot) && p.contact[c.slot] && p.contact[c.slot].length ? p.contact[c.slot] : null;
    // 本來就相識的人（養父、錦鯉樓的人）、夜裡醒著的人（韓當、秦尚宮），第一次見面一律播「初次」，不管什麼時段；
    // 早、午、暮的時段對白也要等見過面才播（2026-12-28）；其他人夜裡在睡覺，時段對白照播，但不算見過
    var first = !wasKnown && (!slotLines || c.slot !== "night" || !!p.acquainted || !!p.awake);
    if (first) slotLines = null;
    var r = C().passTime(save, C().HOURS_PER_SLOT);
    if (r.error) return r;
    w.talked[id] = c.day;
    if (!slotLines || wasKnown) { w.met[id] = true; save.castSeen[id] = true; }
    var lines = slotLines || (first && p.contact.first) || trustLines(p, save, id) || p.contact["default"] || [];
    return { ok: true, first: first, lines: lines };
  }
  function followable(save, id) {
    var run = C().activeRun(save);
    if (!run || run.phase !== "investigate" || !hereNow(save, id)) return null;
    var def = C().getCase(run.caseId), c = C().clockOf(save.time), start = caseStartDay(save, run.caseId);
    var caseDay = start > 0 ? c.day - start + 1 : 0, list = (def && def.follows) || [];
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (f.npc !== id || (run.followed && run.followed[f.id] === true)) continue;
      if (f.day && f.day !== caseDay) continue;
      if (f.slots && f.slots.length && f.slots.indexOf(c.slot) < 0) continue;
      if (!(f.requires || []).every(function (x) { return run.cards.indexOf(x) >= 0; })) continue;
      return f;
    }
    return null;
  }
  function follow(save, id) {
    var f = followable(save, id);
    if (!f) return { error: "none" };
    var run = C().activeRun(save);
    if (!run.followed || typeof run.followed !== "object") run.followed = {};
    run.followed[f.id] = true;
    f.gives.forEach(function (x) { C().addCard(run, x); });
    C().passTime(save, C().HOURS_PER_SLOT);
    return { ok: true, lines: f.lines, gives: f.gives.slice() };
  }

  // 地圖上的「！」：進行中的案件，或劇情日已到、還沒開始的案件
  function storyMark(save) {
    var run = C().activeRun(save), e;
    if (run) {
      e = C().calendarEntry(run.caseId);
      return e && e.place ? { caseId: run.caseId, place: e.place, active: true } : null;
    }
    var n = C().nextStory(save);
    if (!n || !n.due || save.unlocked.indexOf(n.caseId) < 0) return null;
    e = C().calendarEntry(n.caseId);
    return e && e.place ? { caseId: n.caseId, place: e.place, active: false } : null;
  }

  // ---- M6：區域與出宮（擴張計畫 §4.2）----
  // 第一個區域是宮內（家）；其他區域要從有「出宮」設施的地點出去。出宮用 1 張出宮許可、耗 1 時段，
  // 當天夜裡自動回宮；提早回宮也耗 1 時段（跨層移動）。save.outing＝出宮的那一天（0＝沒出宮）
  function homeArea() { return world.areas.length ? world.areas[0].id : null; }
  function areaOf(placeId) { var pl = place(placeId); return pl ? pl.area : null; }
  // 2026-12-18：宮外可以有好幾個區域（南市、花街…）。save.outArea＝現在在哪個宮外區域
  function outsideAreas() {
    var out = [];
    for (var i = 1; i < world.areas.length; i++) {
      var id = world.areas[i].id;
      if (world.places.some(function (p) { return p.area === id; })) out.push(id);
    }
    return out;
  }
  function outsideArea() { return outsideAreas()[0] || null; }
  function pano() { return world.pano || null; }
  function areaInfo(id) { return world.areas.filter(function (a) { return a.id === id; })[0] || null; }
  function areaOpen(id, day) { return world.places.some(function (p) { return p.area === id && placeOpen(p, day); }); }
  function outAreaOf(save) {   // 舊存檔只有 outing、沒有 outArea 時，當作在第一個宮外區域
    return outsideAreas().indexOf(save.outArea) >= 0 ? save.outArea : outsideArea();
  }
  function isOut(save) {
    var c = C().clockOf(save.time);
    return !!outsideArea() && save.outing === c.day && c.slot !== "night";
  }
  function currentArea(save) { return isOut(save) ? outAreaOf(save) : homeArea(); }
  function areaPlaces(save) {
    var a = currentArea(save);
    return openPlaces(save.time).filter(function (p) { return p.area === a; });
  }
  // 現在去得了的地點（開放＋在目前的區域）
  function reachable(save, placeId) {
    var pl = place(placeId);
    return !!pl && placeOpen(pl, C().clockOf(save.time).day) && pl.area === currentArea(save);
  }
  function hasFacility(pl, f) { return !!pl && (pl.facilities || []).indexOf(f) >= 0; }
  function busyRun(save) { var run = C().activeRun(save); return !!run && run.phase !== "investigate"; }
  // areaId 不寫：只問「現在出得去嗎」（有任一個開放的宮外區域）；寫了：出去到那個區域
  function canGoOut(save, placeId, areaId) {
    var outs = outsideAreas(), c = C().clockOf(save.time), day = c.day;
    if (!outs.length || !hasFacility(place(placeId), "gate")) return { error: "none" };
    if (areaId != null && outs.indexOf(areaId) < 0) return { error: "none" };
    if (isOut(save)) return { error: "out" };
    var open = (areaId != null ? [areaId] : outs).filter(function (id) { return areaOpen(id, day); });
    if (!open.length) return { error: "closed" };
    if (busyRun(save)) return { error: "busy" };
    if (c.slot !== "morning" && c.slot !== "noon") return { error: "slot" };   // 暮出去就到夜了
    if ((save.passes || 0) < 1) return { error: "pass" };
    return { ok: true, area: open[0] };
  }
  function goOut(save, placeId, areaId) {
    var ok = canGoOut(save, placeId, areaId);
    if (!ok.ok) return ok;
    var r = C().passTime(save, C().HOURS_PER_SLOT);
    if (r.error) return r;
    save.passes -= 1;
    save.outing = C().clockOf(save.time).day;
    save.outArea = ok.area;
    return { ok: true, area: ok.area };
  }
  // 在宮外換區域：耗 1 時段，不用許可；暮出發就到夜了（夜裡自動回宮），所以只在早、午
  function canTravel(save, areaId) {
    if (!isOut(save)) return { error: "home" };
    if (outsideAreas().indexOf(areaId) < 0) return { error: "none" };
    if (areaId === outAreaOf(save)) return { error: "here" };
    var c = C().clockOf(save.time);
    if (!areaOpen(areaId, c.day)) return { error: "closed" };
    if (busyRun(save)) return { error: "busy" };
    if (c.slot !== "morning" && c.slot !== "noon") return { error: "slot" };
    return { ok: true, area: areaId };
  }
  function travel(save, areaId) {
    var ok = canTravel(save, areaId);
    if (!ok.ok) return ok;
    var r = C().passTime(save, C().HOURS_PER_SLOT);
    if (r.error) return r;
    save.outArea = areaId;
    return { ok: true, area: areaId };
  }
  function goHome(save) {
    if (!isOut(save)) return { error: "home" };
    if (busyRun(save)) return { error: "busy" };
    var r = C().passTime(save, C().HOURS_PER_SLOT);
    if (r.error) return r;
    save.outing = 0;
    save.outArea = "";
    return { ok: true };
  }
  // 人物、路人在哪個區域（走動中的人看出發地）
  function personArea(p) { return areaOf(p.place || p.from); }

  var api = {
    homeArea: homeArea, areaOf: areaOf, outsideArea: outsideArea, outsideAreas: outsideAreas, pano: pano, areaInfo: areaInfo,
    areaOpen: areaOpen, canTravel: canTravel, travel: travel, isOut: isOut, currentArea: currentArea, areaPlaces: areaPlaces,
    reachable: reachable, canGoOut: canGoOut, goOut: goOut, goHome: goHome, personArea: personArea, hereNow: hereNow,
    registerWorld: registerWorld, getWorld: getWorld, place: place, person: person, openPlaces: openPlaces,
    scheduleAt: scheduleAt, positionAt: positionAt, peopleAt: peopleAt, walkersAt: walkersAt,
    known: known, observed: observed, talkedToday: talkedToday,
    observe: observe, contact: contact, followable: followable, follow: follow, storyMark: storyMark
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PriTestYakushiMap = api;
})();
