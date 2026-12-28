// 少女藥師的獨語（yakushi）案件資料完整性與可破關檢查。規則依據 docs/yakushi_game_design.md §11。
// 執行：py -3 generate.py ； node tools/yakushi_check/cases_check.js
// 案件資料由劇本檔（site_src/yakushi_story/*.txt）在建置時產生到 dist/static/，所以要先建置。
"use strict";
var path = require("path"), assert = require("assert");
var SRC = path.join(__dirname, "..", "..", "static_src");
var CASES = path.join(__dirname, "..", "..", "dist", "static");
var Herbs = require(path.join(SRC, "yakushi_herbs.js"));
global.PriTestYakushiHerbs = Herbs;
["poison", "mineral", "animal", "tonic", "clear", "boudoir"].forEach(function (c) { require(path.join(SRC, "yakushi_herbs_" + c + ".js")); });
var Cast = require(path.join(SRC, "yakushi_cast.js"));
var Core = require(path.join(SRC, "yakushi_core.js"));
global.PriTestYakushiCore = Core;
var passed = 0;
function test(name, fn) { fn(); passed++; console.log("ok - " + name); }

var defs = [];
[0, 1, 2, 3, 4, 5, 6].forEach(function (n) {
  var d = require(path.join(CASES, "yakushi_case_" + n + ".js"));
  if (d && d.id) defs.push(d);
});
var REQUIRED = Number(process.env.YS_CASES || 1);   // Task 8：1；Task 9：4

// M3a：日曆（require 時就會 registerCalendar；這裡再登記一次讓意圖清楚）
var CAL = require(path.join(CASES, "yakushi_calendar.js"));
Core.registerCalendar(CAL);
test("日曆：每一案都有劇情日，期限夠用，依案件順序遞增", function () {
  var prevEnd = 0;
  Core.CASE_ORDER.forEach(function (id) {
    var e = Core.calendarEntry(id), d = Core.getCase(id);
    assert.ok(e, id + " 沒有劇情日");
    assert.ok(e.days * Core.HOURS_PER_DAY >= d.hours, id + " 期限不夠");
    assert.ok(e.day >= prevEnd, id + " 的劇情日和上一案重疊");
    prevEnd = e.day + e.days;
  });
});
test("日曆模式：每一案從劇情日早上開始，時辰≥劇本時辰", function () {
  var s = Core.newSave();
  s.unlocked = Core.CASE_ORDER.slice();
  Core.CASE_ORDER.forEach(function (id) {
    s.active = null;
    var run = Core.startCase(s, id, { world: true });
    assert.ok(!run.error, id + " " + run.error);
    assert.strictEqual(s.time, (Core.calendarEntry(id).day - 1) * Core.HOURS_PER_DAY, id + " 沒有從劇情日早上開始");
    assert.ok(run.hours >= Core.getCase(id).hours, id + " 時辰比劇本少");
  });
});
test("日曆模式：午後才開始、開始後重新調查，時辰仍≥劇本時辰", function () {
  Core.CASE_ORDER.forEach(function (id) {
    [1, 6, 11].forEach(function (late) {
      var s = Core.newSave();
      s.unlocked = Core.CASE_ORDER.slice();
      s.time = (Core.calendarEntry(id).day - 1) * Core.HOURS_PER_DAY + late;
      var run = Core.startCase(s, id, { world: true });
      assert.ok(run.hours >= Core.getCase(id).hours, id + " 晚 " + late + " 時辰開始，時辰比劇本少");
      Core.passTime(s, 3);
      var again = Core.startCase(s, id, { world: true });
      assert.ok(again.hours >= Core.getCase(id).hours, id + " 重新調查後時辰比劇本少");
    });
  });
});

// M3b：地圖與人物（require 時就會 registerWorld）
var MapRules = require(path.join(SRC, "yakushi_map.js"));
global.PriTestYakushiMap = MapRules;
MapRules.registerWorld(require(path.join(CASES, "yakushi_world.js")));
test("地圖：每一案的劇情日，地圖上那個地點有「！」", function () {
  var s = Core.newSave();
  Core.CASE_ORDER.forEach(function (id) {
    var e = Core.calendarEntry(id);
    s.unlocked = Core.CASE_ORDER.slice(); s.active = null;
    s.time = (e.day - 1) * Core.HOURS_PER_DAY;
    assert.ok(MapRules.place(e.place), id + " 的地點不在地圖上");
    assert.deepStrictEqual(MapRules.storyMark(s), { caseId: id, place: e.place, active: false }, id);
    s.cases[id] = { cleared: true };
  });
});
test("地圖：每個時段至少有一位人物在地圖上，路人不超過 8 位", function () {
  for (var t = 0; t < 12; t += 3) {
    assert.ok(MapRules.peopleAt(t).length >= 1, "時辰 " + t + " 地圖上沒有人");
    assert.ok(MapRules.walkersAt(t).length <= 8);
  }
});

// M3c：日課
var Chores = require(path.join(SRC, "yakushi_chores.js"));
Chores.registerChores(require(path.join(CASES, "yakushi_daily.js")));
test("日課：5 種，地點都在地圖上，每種至少 3 題，答案在選項範圍內", function () {
  var types = Chores.getChores().types;
  assert.deepStrictEqual(types.map(function (t) { return t.id; }).sort(), ["carry", "errand", "kitchen", "laundry", "sweep"]);
  types.forEach(function (t) {
    assert.ok(MapRules.place(t.place), t.id + " 的地點不在地圖上");
    assert.ok(t.questions.length >= 3, t.id);
    t.questions.forEach(function (q) {
      assert.ok(q.answer >= 0 && q.answer < q.options.length, q.id);
      q.gives.forEach(function (g) { if (g.kind === "herb") assert.ok(Herbs.get(g.id), q.id + " 的藥材 " + g.id); });
    });
  });
});
test("日課：每種都答對一次（每天早上做一種），錢、許可、藥材冊都有增加", function () {
  var s = Core.newSave();
  Chores.getChores().types.forEach(function (t, i) {
    s.time = i * Core.HOURS_PER_DAY;
    var q = Chores.questionFor(s, t.id), r = Chores.answer(s, t.id, q.id, q.answer);
    assert.ok(r.ok && r.correct, t.id);
  });
  assert.ok(s.money >= 5); assert.ok(s.passes >= 1); assert.ok(Object.keys(s.herbsSeen).length >= 1);
});

// 2026-12-22：圖鑑的 100 味都要有「不會錯過」的取得管道：最後一卷（之後的日子都是最後一卷）的市集、採藥、標本，或可以一直重做的日課
test("藥材圖鑑：100 味在最後一卷都還拿得到或看得到", function () {
  var W = MapRules.getWorld(), last = String(Core.volumeAt(9999).id), src = {};
  Object.keys(W.gather).forEach(function (p) { (W.gather[p][last] || []).forEach(function (h) { src[h] = true; }); });
  Object.keys(W.market).forEach(function (p) { (W.market[p][last] || []).forEach(function (x) { src[x.id] = true; }); });
  Object.keys(W.specimen).forEach(function (p) { Object.keys(W.specimen[p].vols).forEach(function (v) { W.specimen[p].vols[v].forEach(function (x) { src[x.id] = true; }); }); });
  Chores.getChores().types.forEach(function (ty) { ty.questions.forEach(function (q) { q.gives.forEach(function (g) { if (g.id) src[g.id] = true; }); }); });
  var miss = Herbs.list().filter(function (h) { return !src[h.id]; }).map(function (h) { return h.name; });
  assert.deepStrictEqual(miss, []);
});
// 指示書 §4：毒物不能拿到手，只能看（見識、標本）。危險度 2 以上（含苦杏仁這類不在毒草分類的）都算
test("毒草、礦石不賣、不能採，日課和獎勵也只給「見識」", function () {
  var W = MapRules.getWorld(), bad = [];
  function chk(id, where) { var h = Herbs.get(id); if (h && (h.cat === "poison" || h.cat === "mineral" || h.danger >= 2)) bad.push(where + " " + h.name); }
  Object.keys(W.gather).forEach(function (p) { Object.keys(W.gather[p]).forEach(function (v) { W.gather[p][v].forEach(function (h) { chk(h, "採藥 " + p); }); }); });
  Object.keys(W.market).forEach(function (p) { Object.keys(W.market[p]).forEach(function (v) { W.market[p][v].forEach(function (x) { chk(x.id, "市集 " + p); }); }); });
  function gives(list, where) { (list || []).forEach(function (g) { if (g.kind === "herb") chk(g.id, where); }); }
  Chores.getChores().types.forEach(function (ty) { ty.questions.forEach(function (q) { gives(q.gives, q.id); }); });
  Object.keys(W.people).forEach(function (p) { (W.people[p].quests || []).forEach(function (q) { gives(q.gives, q.id); }); });
  W.requests.forEach(function (r) { gives(r.gives, r.id); });
  defs.forEach(function (d) { gives(d.aftermath && d.aftermath.gives, d.id); });
  assert.deepStrictEqual(bad, []);
});

// 2026-12-28：委託要的藥材，在它出現的期間要買得到或採得到（日課、獎勵是碰運氣的，不算）
var Items = require(path.join(SRC, "yakushi_items.js"));
test("委託：約 80 件；需要的藥材在出現的期間拿得到", function () {
  var W = MapRules.getWorld(), last = Core.volumeAt(9999).id, bad = [];
  function has(h, v) {
    return Object.keys(W.gather).some(function (p) { return (W.gather[p][v] || []).indexOf(h) >= 0; }) ||
      Object.keys(W.market).some(function (p) { return (W.market[p][v] || []).some(function (x) { return x.id === h; }); });
  }
  function dug(day, p) {
    var s = Core.newSave(); s.time = (day - 1) * Core.HOURS_PER_DAY;
    if (MapRules.areaOf(p) !== MapRules.homeArea()) { s.outing = day; s.outArea = MapRules.areaOf(p); }
    return Items.gather(s, p).id;
  }
  assert.ok(W.requests.length >= 79);
  W.requests.forEach(function (r) {
    var herbs = r.item.kind === "herb" ? [r.item.id] : W.formulas.filter(function (f) { return f.id === r.item.id; })[0].herbs;
    var from = r.needs.only || r.needs.vol || 1, to = r.needs.only || last;
    // 只限一卷的：市集買得到，或採得到的天數不少於需要的個數（採藥一天一味，依日期固定）
    if (r.needs.only) herbs.forEach(function (h) {
      var buy = Object.keys(W.market).some(function (p) { return (W.market[p][from] || []).some(function (x) { return x.id === h; }); }), days = 0;
      for (var d = 1; d < 60 && !buy; d++) if (Core.volumeAt(d).id === from && Object.keys(W.gather).some(function (p) { return dug(d, p) === h; })) days++;
      if (!buy && days < (r.item.kind === "herb" ? r.item.n : 1)) bad.push(r.id + " " + h + " 只採得到 " + days);
    });
    herbs.forEach(function (h) { var ok = false; for (var v = from; v <= to; v++) ok = ok || has(h, v); if (!ok) bad.push(r.id + " " + h); });
  });
  assert.deepStrictEqual(bad, []);
});
test("委託：只限某一卷的，那一卷裡至少有一天看得到", function () {
  var W = MapRules.getWorld(), s = Core.newSave(), seen = {};
  Core.CASE_ORDER.forEach(function (c) { s.cases[c] = { cleared: true }; });
  for (var d = 1; d <= 60; d++) {
    s.time = (d - 1) * Core.HOURS_PER_DAY;
    W.places.forEach(function (p) {
      var out = MapRules.areaOf(p.id) !== MapRules.homeArea();
      s.outing = out ? d : 0; s.outArea = out ? MapRules.areaOf(p.id) : "";
      Items.requestsAt(s, p.id).forEach(function (r) { seen[r.id] = 1; });
    });
  }
  assert.deepStrictEqual(W.requests.filter(function (r) { return r.needs.only && !seen[r.id]; }).map(function (r) { return r.id; }), []);
});
test("日課：五種各 24 題以上，標題不重複", function () {
  var seen = {};
  Chores.getChores().types.forEach(function (ty) {
    assert.ok(ty.questions.length >= 24, ty.id);
    ty.questions.forEach(function (q) { assert.ok(!seen[q.title], q.title); seen[q.title] = true; });
  });
});

// 每段「信賴 N」的對白、人物頁、支線條件都要到得了：把全作給這個人的信賴加總（qa 2026-12-22）
test("信賴：每個人物的「信賴 N」都達得到", function () {
  var W = MapRules.getWorld(), sum = {}, bad = [];
  function add(list, who) { (list || []).forEach(function (g) { if (g.kind === undefined || g.kind === "trust") { var k = g.who || who; sum[k] = (sum[k] || 0) + g.n; } }); }
  defs.forEach(function (d) { add(d.aftermath && d.aftermath.trust); });
  W.requests.forEach(function (r) { add(r.gives); });
  Chores.getChores().types.forEach(function (ty) { ty.questions.forEach(function (q) { add(q.gives); }); });
  var other = JSON.parse(JSON.stringify(sum));   // 支線以外的來源
  Object.keys(W.people).forEach(function (id) {
    var p = W.people[id], n = other[id] || 0;
    (p.quests || []).forEach(function (q) { if (q.needs.trust > n) bad.push(q.id + " 要 " + q.needs.trust + "，最多 " + n); q.gives.forEach(function (g) { if (g.kind === "trust") n += g.n; }); });
    Object.keys(p.contact).forEach(function (k) { var m = /^trust(\d)$/.exec(k); if (m && Number(m[1]) > n) bad.push(id + " 接觸 信賴" + m[1] + "，最多 " + n); });
    (p.pages || []).forEach(function (pg) { if (pg.unlock.kind === "trust" && pg.unlock.n > n) bad.push(pg.id); });
  });
  assert.deepStrictEqual(bad, []);
});

test("已登記案件數 ≥ " + REQUIRED, function () { assert.ok(defs.length >= REQUIRED, "只有 " + defs.length + " 案"); });

test("支線：每個人的每一步都接得到、交得掉（案件全通關、東西都有、從第 1 日走到第 60 日）", function () {
  var Bonds = require(path.join(SRC, "yakushi_bonds.js")), s = Core.newSave(), ids = Object.keys(MapRules.getWorld().people);
  s.unlocked = Core.CASE_ORDER.slice(); s.active = null; s.money = 9999;
  Core.CASE_ORDER.forEach(function (id) { s.cases[id] = { cleared: true }; });
  ids.forEach(function (id) { s.castSeen[id] = true; });
  var areas = MapRules.getWorld().areas.map(function (a) { return a.id; });
  for (var day = 1; day <= 60; day++) for (var slot = 0; slot < 4; slot++) areas.forEach(function (aid, ai) {
    if (ai > 0 && (slot === 0 || slot === 3)) return;   // 宮外最早午後才到得了，夜裡自動回宮
    ids.forEach(function (id) {
      s.time = (day - 1) * 12 + slot * 3;
      s.outing = ai > 0 ? day : 0; s.outArea = ai > 0 ? aid : null;
      if (Bonds.offer(s, id)) assert.ok(Bonds.accept(s, id).ok, id);
      var q = Bonds.openQuest(s, id);
      if (!q) return;
      if (q.finish.kind === "herb" || q.finish.kind === "formula") { s.satchel = {}; s.satchel[q.finish.id] = 1; }
      s.time = (day - 1) * 12 + slot * 3; s.outing = ai > 0 ? day : 0; s.outArea = ai > 0 ? aid : null;
      if (Bonds.deliverable(s, id)) assert.ok(Bonds.deliver(s, id).ok, id);
    });
  });
  ids.forEach(function (id) {
    var pr = Bonds.progress(s, id), c = Bonds.current(s, id);
    assert.strictEqual(pr.done, pr.total, id + " 卡在 " + (c && c.id));
    assert.strictEqual(Bonds.pages(s, id).length, Bonds.pagesOf(id).length, id + " 的人物頁沒有全開");
  });
});

test("人物：19 人，案件 cast 都存在", function () {
  assert.strictEqual(Cast.list().length, 19);
  defs.forEach(function (d) { d.cast.forEach(function (c) { assert.ok(Cast.get(c), d.id + " cast " + c); }); });
});

defs.forEach(function (d) {
  // 可取得的卡：查看點（依 requires 迭代）、正確鑑定、試藥、調藥
  function obtainable(noPatients) {   // noPatients：不算任何病人的 gives（病人被太醫接手、失去證言時）
    var got = {}; (d.startCards || []).forEach(function (c) { got[c] = true; });
    var changed = true;
    while (changed) {
      changed = false;
      d.places.forEach(function (p) { p.spots.forEach(function (s) {
        if ((s.requires || []).every(function (c) { return got[c]; })) s.gives.forEach(function (c) { if (!got[c]) { got[c] = true; changed = true; } });
      }); });
      Object.keys(d.cards).forEach(function (id) {
        var c = d.cards[id];
        if (c.herb && got[id] && !got["herb:" + c.herb]) { got["herb:" + c.herb] = true; changed = true; }
      });
      (d.tests || []).forEach(function (t) { if (t.gives && got[t.evidence] && !got[t.gives]) { got[t.gives] = true; changed = true; } });
      if (!noPatients) (d.patients || []).forEach(function (p) { if (!got[p.gives]) { got[p.gives] = true; changed = true; } });
      // M1：疑點（需要＋答案都拿到 → 獲得）、追問（問得到那個人且有那張卡 → 獲得）
      (d.puzzles || []).forEach(function (q) {
        if (q.requires.concat(q.answer).every(function (c) { return got[c]; })) q.gives.forEach(function (c) { if (!got[c]) { got[c] = true; changed = true; } });
      });
      (d.presses || []).forEach(function (pr) {
        var f = spotById(pr.spot);
        if (pr.card && got[pr.card] && f && (f.requires || []).every(function (c) { return got[c]; })) pr.gives.forEach(function (c) { if (!got[c]) { got[c] = true; changed = true; } });
      });
    }
    return got;
  }
  function spotById(id) {
    var out = null;
    d.places.forEach(function (p) { p.spots.forEach(function (s) { if (s.id === id) out = s; }); });
    return out;
  }
  function placeOfSpot(id) {
    var out = null;
    d.places.forEach(function (p) { p.spots.forEach(function (s) { if (s.id === id) out = p.id; }); });
    return out;
  }
  var got = obtainable();
  var gotNoPatient = obtainable(true);

  test(d.id + "：所有引用的卡、藥材、場所都存在", function () {
    function card(id) { assert.ok(Core.cardInfo(d, id), d.id + " 卡不存在 " + id); }
    d.places.forEach(function (p) { p.spots.forEach(function (s) { s.gives.forEach(card); (s.requires || []).forEach(card); }); });
    assert.ok(d.places.some(function (p) { return p.id === d.startPlace; }), "startPlace");
    Object.keys(d.cards).forEach(function (id) {
      var c = d.cards[id];
      if (c.herb) assert.ok(Herbs.get(c.herb), id + " herb " + c.herb);
      if (c.of) assert.ok(d.cards[c.of], id + " of " + c.of);
    });
    (d.tests || []).forEach(function (t) { card(t.evidence); if (t.gives) card(t.gives); assert.ok(Herbs.METHODS.indexOf(t.method) >= 0); });
    d.medicineBox.forEach(function (h) { assert.ok(Herbs.get(h), "藥箱 " + h); });
    (d.patients || []).forEach(function (p) {
      card(p.gives);
      p.remedy.forEach(function (h) { assert.ok(d.medicineBox.indexOf(h) >= 0, p.id + " 解方不在藥箱 " + h); });
      assert.ok(p.remedy.length >= 1 && p.remedy.length <= 3);
    });
    Core.SLOTS.forEach(function (s) { card(d.solution[s]); });
    d.rebuttals.forEach(function (r) { r.accepts.forEach(card); });
    if (d.deep) d.deep.options.forEach(function (o) { card(o.card); assert.ok(o.key && o.key !== "main" && o.key !== "none"); });
  });

  test(d.id + "：正解、每輪辯解、深層選項都拿得到（可破關）", function () {
    Core.SLOTS.forEach(function (s) { assert.ok(got[d.solution[s]], d.id + " 正解 " + s + " 拿不到 " + d.solution[s]); });
    d.rebuttals.forEach(function (r, i) {
      assert.ok(r.accepts.some(function (c) { return got[c]; }), d.id + " 第 " + (i + 1) + " 輪辯解沒有可出示的卡");
    });
    if (d.deep) d.deep.options.forEach(function (o) { assert.ok(got[o.card], d.id + " 深層 " + o.key + " 拿不到"); });
  });

  test(d.id + "：病人被太醫接手（失去證言）也不會卡關", function () {
    // §5.3「不會失敗」：正解與每輪辯解至少一張可出示的卡，都要能不靠任何病人的 gives 取得
    Core.SLOTS.forEach(function (s) { assert.ok(gotNoPatient[d.solution[s]], d.id + " 正解 " + s + " 只能靠病人取得：" + d.solution[s]); });
    d.rebuttals.forEach(function (r, i) {
      assert.ok(r.accepts.some(function (c) { return gotNoPatient[c]; }), d.id + " 第 " + (i + 1) + " 輪辯解只能靠病人的證言反駁");
    });
  });

  test(d.id + "：劇情與獨語每一行的 who 都是 null 或人物 id", function () {
    var groups = [["story.intro", (d.story || {}).intro], ["story.truth", (d.story || {}).truth], ["story.outro", (d.story || {}).outro], ["monologue", d.monologue]];
    if (d.deep) {
      groups.push(["deep.none", d.deep.none]);
      d.deep.options.forEach(function (o) { groups.push(["deep." + o.key, o.monologue]); });
    }
    groups.forEach(function (g) {
      (g[1] || []).forEach(function (ln, i) {
        assert.ok(ln.who === null || (typeof ln.who === "string" && (Cast.get(ln.who) || (d.people || {})[ln.who])), d.id + " " + g[0] + "[" + i + "] who 不是 null、人物 id 或本案配角：" + ln.who);
      });
    });
  });

  // 警告（不算失敗）：某一輪辯解的 accepts 裡沒有任何推理板正解的卡 → 玩家推理板全對仍可能缺這張卡
  var solCards = Core.SLOTS.map(function (s) { return d.solution[s]; });
  d.rebuttals.forEach(function (r, i) {
    if (!r.accepts.some(function (c) { return solCards.indexOf(c) >= 0; })) {
      console.log("WARNING - " + d.id + "：第 " + (i + 1) + " 輪辯解的 accepts 沒有正解卡（" + r.accepts.join(", ") + "）");
    }
  });

  test(d.id + "：疑點、小劇場、追問（M1）的參照與可達性", function () {
    var pids = (d.puzzles || []).map(function (q) { return q.id; });
    (d.requiredPuzzles || []).forEach(function (id) { assert.ok(pids.indexOf(id) >= 0, d.id + " 必要疑點不存在 " + id); });
    (d.puzzles || []).forEach(function (q) {
      assert.ok(q.answer.length >= 1 && q.answer.length <= 4, d.id + " 疑點 " + q.id + " 答案張數");
      q.requires.concat(q.answer, q.gives).forEach(function (c) { assert.ok(Core.cardInfo(d, c), d.id + " 疑點 " + q.id + " 卡不存在 " + c); });
      q.gives.forEach(function (c) { assert.ok(got[c], d.id + " 疑點 " + q.id + " 解不開"); });
    });
    (d.requiredPuzzles || []).forEach(function (id) {
      var q = (d.puzzles || []).filter(function (x) { return x.id === id; })[0];
      q.gives.forEach(function (c) { assert.ok(gotNoPatient[c], d.id + " 必要疑點 " + id + " 只能靠病人的證言解開"); });
    });
    (d.skits || []).forEach(function (sk) {
      assert.ok(sk.lines.length > 0, d.id + " 小劇場 " + sk.id + " 沒有對白");
      sk.lines.forEach(function (ln) { assert.ok(ln.who === null || Cast.get(ln.who) || (d.people || {})[ln.who], d.id + " 小劇場 " + sk.id + " who " + ln.who); });
    });
    (d.presses || []).forEach(function (pr) {
      var f = spotById(pr.spot);
      assert.ok(f && f.kind === "talk", d.id + " 追問 " + pr.spot + " 不是問話");
      if (pr.card) assert.ok(got[pr.card], d.id + " 追問 " + pr.spot + " 出示的 " + pr.card + " 拿不到");
    });
  });

  test(d.id + "：辯解為 2～3 輪", function () {
    assert.ok(d.rebuttals.length >= 2 && d.rebuttals.length <= 3, d.id + "：辯解 2～3 輪，實際 " + d.rebuttals.length);
  });

  test(d.id + "：鑑定用的證物，真藥材可由取得的線索唯一鎖定，且證物本身只能縮到群組", function () {
    Object.keys(d.cards).forEach(function (id) {
      var c = d.cards[id];
      if (!c.herb) return;
      var tags = (c.tags || []).slice();
      Object.keys(d.cards).forEach(function (k) { if (d.cards[k].of === id && got[k]) tags = tags.concat(d.cards[k].tags || []); });
      var all = Herbs.filter(tags).map(function (h) { return h.id; });
      assert.deepStrictEqual(all, [c.herb], d.id + "：" + id + " 用全部可取得的線索標籤後候選應只剩 " + c.herb + "，實際 [" + all.join(",") + "]");
      var only = Herbs.filter(c.tags || []).map(function (h) { return h.id; });
      assert.ok(only.length >= 2, d.id + "：" + id + "：只靠證物本身就鎖定了，沒有易混的樂趣");
      var herb = Herbs.get(c.herb);
      if (herb.group) Herbs.byGroup(herb.group).forEach(function (h) {
        assert.ok(only.indexOf(h.id) >= 0, d.id + "：" + id + " 證物本身標籤沒有涵蓋同群組的 " + h.id + "（候選未停在群組）");
      });
    });
  });

  test(d.id + "：必要行動不超過時辰", function () {
    // 估計：每張必要的卡取最便宜的來源（查看點含 requires、試藥、調藥免費、起始卡免費）；
    // 辯解每輪取最便宜的可出示卡；herb: 卡另算證物與其可取得的 of 線索卡。
    // 仍忽略：猜錯鑑定、多餘試藥、體力（stamina）消耗等，實際遊玩會比估計多。
    function evOf(herbId) {
      var ev = Object.keys(d.cards).filter(function (k) { return d.cards[k].herb === herbId && got[k]; })[0];
      assert.ok(ev, d.id + "：herb:" + herbId + " 沒有可取得的證物卡");
      return ev;
    }
    function sources(cid) {
      var out = [];
      if ((d.startCards || []).indexOf(cid) >= 0) out.push({ t: "free", needs: [] });
      d.places.forEach(function (p) { p.spots.forEach(function (sp) {
        if (sp.gives.indexOf(cid) >= 0) out.push({ t: "spot", sp: sp, place: p.id, cost: sp.cost == null ? 1 : sp.cost, needs: sp.requires || [] });
      }); });
      (d.tests || []).forEach(function (t) { if (t.gives === cid) out.push({ t: "test", test: t, cost: 1, needs: [t.evidence] }); });
      (d.patients || []).forEach(function (pt) { if (pt.gives === cid) out.push({ t: "free", needs: [] }); });
      (d.puzzles || []).forEach(function (q) { if (q.gives.indexOf(cid) >= 0) out.push({ t: "free", needs: q.requires.concat(q.answer) }); });
      (d.presses || []).forEach(function (pr) {
        if (!pr.card || pr.gives.indexOf(cid) < 0) return;
        var f = spotById(pr.spot), sc = f.cost == null ? 1 : f.cost;   // 追問前要先問過那個人
        out.push({ t: "press", sp: f, place: placeOfSpot(pr.spot), spotCost: sc, cost: sc + (pr.cost || 0), pressCost: pr.cost || 0, key: pr.spot + "|" + pr.card,
          needs: [pr.card].concat(f.requires || []) });
      });
      return out;
    }
    function deps(cid) {   // herb: 卡 → 證物＋其可取得的 of 線索卡
      var ev = evOf(cid.slice(5)), r = [ev];
      Object.keys(d.cards).forEach(function (k) { if (d.cards[k].of === ev && got[k]) r.push(k); });
      return r;
    }
    function pick(cid, seen) {   // 回傳最便宜來源與其估計成本
      var sn = Object.assign({}, seen); sn[cid] = true;
      var best = null, bc = Infinity;
      sources(cid).forEach(function (src) {
        var c = (src.cost || 0) + src.needs.reduce(function (a, x) { return a + est(x, sn); }, 0);
        if (c < bc) { bc = c; best = src; }
      });
      return { src: best, cost: bc, seen: sn };
    }
    function est(cid, seen) {
      if (seen[cid]) return Infinity;
      if (cid.indexOf("herb:") === 0) return deps(cid).reduce(function (a, x) { return a + est(x, seen); }, 0);
      return pick(cid, seen).cost;
    }
    var spots = {}, places = {}, tests = {};
    function add(cid, seen) {
      if (cid.indexOf("herb:") === 0) return deps(cid).forEach(function (x) { add(x, seen); });
      var pk = pick(cid, seen), best = pk.src;
      assert.ok(best, d.id + "：卡 " + cid + " 沒有任何來源");
      if (best.t === "spot") { spots[best.sp.id] = best.cost; places[best.place] = true; }
      if (best.t === "test") tests[best.test.evidence + "|" + best.test.method] = 1;
      if (best.t === "press") { spots[best.sp.id] = best.spotCost; places[best.place] = true; tests[best.key] = best.pressCost; }
      best.needs.forEach(function (x) { add(x, pk.seen); });
    }
    Core.SLOTS.forEach(function (sl) { add(d.solution[sl], {}); });
    (d.requiredPuzzles || []).forEach(function (id) {   // 必要疑點的答案也算必要行動
      var q = d.puzzles.filter(function (x) { return x.id === id; })[0];
      q.requires.concat(q.answer).forEach(function (c) { add(c, {}); });
    });
    d.rebuttals.forEach(function (r) {
      var opts = r.accepts.filter(function (x) { return got[x]; });
      opts.sort(function (a, b) { return est(a, {}) - est(b, {}); });
      add(opts[0], {});
    });
    var sum = function (o) { return Object.keys(o).reduce(function (a, k) { return a + o[k]; }, 0); };
    var cost = sum(spots) + sum(tests) + Object.keys(places).filter(function (p) { return p !== d.startPlace; }).length;
    assert.ok(cost <= d.hours, d.id + "：必要行動 " + cost + " 超過時辰 " + d.hours);
  });
});

console.log("\n" + passed + " passed");
