// 少女藥師的獨語（yakushi）：小事件的畫面檢查（手機直向、橫向）。
// 前置：py -3 generate.py ； py -3 -m http.server 8974 --directory dist
// 執行：node tools/yakushi_check/events_ui_check.js
"use strict";
var path = require("path"), assert = require("assert");
var chromium = require(require.resolve("playwright", { paths: [path.join(__dirname, "..", "midnight_check")] })).chromium;
var BASE = (process.env.YAKUSHI_ROOT || "http://localhost:8974/") + "yakushi/index.html", SHOT = process.env.YAKUSHI_SHOT || "";

(async function () {
  var browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 375, height: 800 } }), errors = [];
  page.setDefaultTimeout(8000);
  page.on("pageerror", function (e) { errors.push(String(e)); });
  page.on("console", function (m) { if (m.type() === "error") errors.push(m.text()); });
  await page.addInitScript(require("./no_scenes.js"));
  await page.addInitScript(function () { localStorage.setItem("pritest-pay-unlocked", "1"); localStorage.setItem("pritest-yakushi-bgm", "off"); });
  async function tap(sel) { await page.dispatchEvent(sel, "click"); }
  async function has(sel) { return (await page.locator(sel).count()) > 0; }
  async function skip() { for (var i = 0; i < 6 && await has("#ys-story-skip"); i++) await tap("#ys-story-skip"); }
  async function shot(n) { if (SHOT) { await page.waitForTimeout(400); await page.screenshot({ path: path.join(SHOT, "ev_" + n + ".png") }); } }
  async function st() { return page.evaluate(function () { return JSON.parse(JSON.stringify(window.PriTestYakushi._debugState())); }); }
  // 先讓 App 建立完整存檔，再改需要的欄位（CLAUDE.md §4.4）
  async function boot(cases, time, out) {
    await page.goto(BASE);
    await page.evaluate(function (a) {
      var s = JSON.parse(JSON.stringify(window.PriTestYakushi._debugState()));
      s.cases = {}; s.events = {}; s.dayLog = []; s.active = null; s.aftermath = []; s.trust = {}; s.money = 0;
      a.cases.forEach(function (id) { s.cases[id] = { cleared: true, paid: true }; });
      s.time = a.time; s.outing = a.out ? Math.floor(a.time / 12) + 1 : 0; s.outArea = a.out || "";
      localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
    }, { cases: cases, time: time, out: out });
    await page.reload();
    await tap("#ys-open-day"); await skip();
  }

  // ---- 會走路的饅頭：答錯一次再答對 ----
  await boot(["case0"], 12);
  var info = await page.evaluate(function () { return JSON.parse(JSON.stringify(window.PriTestYakushiEvents.list())); });
  var M = info.filter(function (e) { return e.id === "se_mantou"; })[0], T = info.filter(function (e) { return e.id === "se_thief"; })[0];
  assert.ok(await has('[data-ys-mplace="kitchen"] .ys-mark-event'), "地圖上要有「？」");
  assert.ok((await page.textContent(".ys-day-notes")).indexOf("膳房") >= 0, "今日畫面要提醒");
  await tap('[data-ys-mplace="kitchen"]'); await shot("map");
  await tap("#ys-place-event");
  assert.ok(await has("#ys-story"), "先播開場");
  var faces = 0;
  for (var i = 0; i < 12 && await has("#ys-story-next"); i++) {
    if ((await page.textContent(".ys-who")) === "劉廚娘") { faces++; assert.ok(await has('.ys-stage-actor[data-ys-face*="case0_liucook"]'), "劉廚娘要有立繪"); if (faces === 1) await shot("story"); }
    await tap("#ys-story-next");
  }
  await skip();
  assert.ok(faces > 0);
  assert.ok(await has("#ys-event-left") && !(await has("#ys-event-opts")), "沒看完不能作答");
  await shot("looks");
  // 通關過的案件會補發餘韻的信賴，所以比較前後的差
  var b0 = await st();
  // 看一處就離開，回來接著查
  await tap('[data-ys-event-look="steamer"]'); await skip();
  await tap("#ys-event-back");
  assert.ok(await has("#ys-day"));
  await page.reload(); await tap("#ys-open-day"); await skip();
  await tap('[data-ys-mplace="kitchen"]'); await tap("#ys-place-event");
  assert.ok(await has("#ys-event"), "接著查：不重播開場");
  for (var l of M.looks) { await tap('[data-ys-event-look="' + l.id + '"]'); assert.ok(await has("#ys-story"), l.id); await skip(); }
  assert.strictEqual(await page.locator("[data-ys-event-opt]").count(), M.options.length);
  await tap('[data-ys-sheet="hint"]');
  assert.strictEqual(await page.textContent("#ys-hint"), M.hint);
  await tap("#ys-sheet-close");
  await shot("ask");
  var bad = M.answer === 1 ? 0 : 1;
  await tap('[data-ys-event-opt="' + bad + '"]'); await skip();
  assert.ok(await page.locator('[data-ys-event-opt="' + bad + '"]').isDisabled(), "選過的不能再選");
  assert.strictEqual((await st()).time, 12, "答錯不花時間");
  await tap('[data-ys-event-opt="' + M.answer + '"]'); await skip();
  var s = await st();
  assert.ok(await has("#ys-day") && s.events.se_mantou.done && s.time === 15 && s.money - b0.money === 2 && s.trust.xiaoman - (b0.trust.xiaoman || 0) === 1, JSON.stringify([s.time, s.money, s.trust]));
  assert.ok(!(await has(".ys-mark-event")), "做完「？」消失");
  await tap('[data-ys-sheet="log"]');
  assert.ok((await page.textContent("#ys-log")).indexOf("供灶神") >= 0, "回顧讀得到結尾");
  await tap("#ys-sheet-close");

  // ---- 夜裡：看得到「？」但不能做 ----
  await boot(["case0"], 12 + 9);
  await tap('[data-ys-mplace="kitchen"]');
  assert.ok(await has("#ys-place-event-note") && !(await has("#ys-place-event")));

  // ---- 濟安堂的偷兒：宮裡只有提醒；橫向在宮外做 ----
  await boot(["case0", "case1", "case2"], 13 * 12);
  // 2026-12-27 起錦鯉樓也有小事件：宮外的合成一句
  var notes = await page.textContent(".ys-day-notes");
  assert.ok(/宮外的(「[^」]+」)*「濟安堂」/.test(notes) && /宮外的(「[^」]+」)*「錦鯉樓」/.test(notes), notes);
  await page.setViewportSize({ width: 800, height: 375 });
  await boot(["case0", "case1", "case2"], 13 * 12 + 3, "huajie");
  b0 = await st();
  await tap('[data-ys-mplace="jian"]'); await tap("#ys-place-event"); await skip();
  for (var k of T.looks) { await tap('[data-ys-event-look="' + k.id + '"]'); await skip(); }
  await shot("land");
  // 橫向：最後一個選項捲得到（橫向時全站按鈕高 38px，見 yakushi.css）
  var seen = await page.evaluate(function () {
    var b = document.querySelector('#ys-event-opts button:last-child'); b.scrollIntoView({ block: "nearest" });
    var r = b.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: r.height, vh: window.innerHeight, sw: document.documentElement.scrollWidth, vw: window.innerWidth };
  });
  assert.ok(seen.top >= -1 && seen.bottom <= seen.vh + 1 && seen.h >= 38 && seen.sw <= seen.vw, "橫向看得到最後一個選項 " + JSON.stringify(seen));
  await tap('[data-ys-event-opt="' + T.answer + '"]'); await skip();
  s = await st();
  assert.ok(s.events.se_thief.done && s.trust.duheng - (b0.trust.duheng || 0) === 1 && s.money - b0.money === 3 && s.herbsSeen.gancao === true);

  // ---- 每一件都從地圖走到結尾（直向）----
  await page.setViewportSize({ width: 375, height: 800 });
  for (var e of info) {
    var c = await page.evaluate(function (e) {
      var M = window.PriTestYakushiMap, a = M.areaOf(e.place), all = window.PriTestYakushiCore.CASE_ORDER;
      return { out: a === M.homeArea() ? "" : a, cases: all.slice(0, Math.max.apply(null, e.cleared.map(function (id) { return all.indexOf(id); })) + 1) };
    }, e);
    await boot(c.cases, (e.day - 1) * 12 + ["morning", "noon", "dusk", "night"].indexOf(e.slots[0]) * 3, c.out);
    // 同一個地點前面還有別件時，先當作做完
    await page.evaluate(function (a) {
      var s = JSON.parse(localStorage.getItem("pritest-yakushi-save"));
      a.ids.forEach(function (id) { if (id !== a.id) s.events[id] = { open: true, seen: [], tried: [], done: true }; });
      localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
    }, { id: e.id, ids: info.map(function (x) { return x.id; }) });
    await page.reload(); await tap("#ys-open-day"); await skip();
    assert.strictEqual(await page.locator(".ys-mark-event").count(), 1, e.id);
    await tap('[data-ys-mplace="' + e.place + '"]'); await tap("#ys-place-event"); await skip();
    for (var x of e.looks) { await tap('[data-ys-event-look="' + x.id + '"]'); await skip(); }
    assert.ok(await page.evaluate(function () {   // 選項的字沒有超出按鈕
      return Array.prototype.every.call(document.querySelectorAll("#ys-event-opts button"), function (b) { return b.scrollWidth <= b.clientWidth + 1; }) && document.documentElement.scrollWidth <= window.innerWidth;
    }), e.id + " 選項超出畫面");
    if (e.id === "se_poem") await shot("poem");
    await tap('[data-ys-event-opt="' + e.answer + '"]'); await skip();
    s = await st();
    assert.ok(s.events[e.id].done && await has("#ys-day") && !(await has(".ys-mark-event")), e.id + " 走不到結尾");
  }

  assert.deepStrictEqual(errors, []);
  await browser.close();
  console.log("events_ui_check passed");
})().catch(function (e) { console.error(e); process.exit(1); });
