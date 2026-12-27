// 少女藥師的獨語（yakushi）：幕間的畫面檢查（播放、背景、獨語帖、圖鑑的下一個獎勵）。
// 前置：py -3 generate.py ； py -3 -m http.server 8974 --directory dist
// 執行：node tools/yakushi_check/scenes_ui_check.js
"use strict";
var path = require("path"), assert = require("assert");
var chromium = require(require.resolve("playwright", { paths: [path.join(__dirname, "..", "midnight_check")] })).chromium;
var BASE = (process.env.YAKUSHI_ROOT || "http://localhost:8974/") + "yakushi/index.html", SHOT = process.env.YAKUSHI_SHOT || "";
(async function () {
  var browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 375, height: 800 } }), errors = [];
  page.setDefaultTimeout(8000);
  page.on("pageerror", function (e) { errors.push(String(e)); });
  page.on("console", function (m) { if (m.type() === "error") errors.push(m.text()); });
  await page.addInitScript(function () { localStorage.setItem("pritest-pay-unlocked", "1"); localStorage.setItem("pritest-yakushi-bgm", "off"); });
  async function tap(sel) { await page.dispatchEvent(sel, "click"); }
  async function has(sel) { return (await page.locator(sel).count()) > 0; }
  async function shot(n) { if (SHOT) { await page.waitForTimeout(500); await page.screenshot({ path: path.join(SHOT, "sc_" + n + ".png") }); } }
  async function st() { return page.evaluate(function () { return JSON.parse(JSON.stringify(window.PriTestYakushi._debugState())); }); }
  // 先讓 App 建立完整存檔再改欄位（CLAUDE.md §4.4）
  async function boot(a) {
    await page.goto(BASE);
    await page.evaluate(function (a) {
      var s = JSON.parse(JSON.stringify(window.PriTestYakushi._debugState()));
      s.cases = {}; s.active = null; s.aftermath = []; s.scenes = {}; s.sceneSlot = 0; s.outing = 0; s.outArea = "";
      a.cases.forEach(function (id) { s.cases[id] = { cleared: true, paid: true }; });
      a.scenes.forEach(function (id) { s.scenes[id] = true; });
      s.time = a.time;
      if (a.herbs) { s.herbsSeen = {}; window.PriTestYakushiHerbs.list().slice(0, a.herbs).forEach(function (h) { s.herbsSeen[h.id] = true; }); }
      localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
    }, a);
    await page.reload();
    await tap("#ys-open-day");
  }
  async function skipAll() { for (var i = 0; i < 8 && await has("#ys-story-skip"); i++) await tap("#ys-story-skip"); }
  // 一句一句看完一段；沿路收集背景與說話的人
  async function walk(id) {
    var bgs = [], who = [];
    for (var i = 0; i < 120 && await has("#ys-story-next"); i++) {
      var o = await page.evaluate(function () {
        var el = document.querySelector("[data-ys-stage].ys-scene-art");
        var w = document.querySelector(".ys-who"), im = [].slice.call(document.querySelectorAll("[data-ys-stage] img")).map(function (x) { return x.complete && !x.naturalWidth ? x.src : ""; }).join("");
        return { bg: el ? getComputedStyle(el).backgroundImage.replace(/^.*\/|["')]+$/g, "") + (/ys-tod-\w+/.exec(el.className) || [""])[0] : "", who: w ? w.textContent : "", bad: im };
      });
      assert.strictEqual(o.bad, "", id + " 圖讀不到");
      if (bgs.indexOf(o.bg) < 0) { bgs.push(o.bg); await shot(id + "_" + bgs.length); }
      if (o.who && who.indexOf(o.who) < 0) who.push(o.who);
      await tap("#ys-story-next");
    }
    return { bgs: bgs, who: who };
  }

  // 新存檔第一次開今日：播卷一的卷頭，播完回到今日，不再播
  await boot({ cases: [], scenes: [], time: 0 });
  var list = await page.evaluate(function () { return JSON.parse(JSON.stringify(window.PriTestYakushiScenes.list())); });
  var by = {}; list.forEach(function (s) { by[s.id] = s; });
  assert.ok(await has("#ys-story"), "播卷頭");
  var w = await walk("sc_vol1_head");
  console.log("sc_vol1_head", JSON.stringify(w));
  assert.ok(w.bgs[0], "要有背景");
  assert.ok(await has("#ys-day"));
  await page.reload(); await tap("#ys-open-day");
  assert.ok(await has("#ys-day"), "只播一次");

  // 舊存檔：錯過的收進獨語帖，今日有一句說明
  await boot({ cases: ["case0", "case1", "case2"], scenes: [], time: 14 * 12 });
  await skipAll();
  assert.ok((await page.textContent("#ys-day")).indexOf("收進了獨語帖") >= 0);
  assert.ok((await st()).scenes.sc_vol1_tail);

  // 終章：全部看完，背景照轉場換
  var story = list.filter(function (s) { return s.kind !== "collect"; }).map(function (s) { return s.id; }), cases = [0, 1, 2, 3, 4, 5, 6].map(function (n) { return "case" + n; });
  await boot({ cases: cases, scenes: list.map(function (s) { return s.id; }).filter(function (x) { return x !== "sc_end"; }), time: 45 * 12 });
  // 先播通關案件的餘韻；同一個時段不接著播幕間，下一個時段才播終章
  await skipAll();
  assert.ok(await has("#ys-day") && !(await st()).scenes.sc_end, "餘韻的同一個時段不播終章");
  for (var d = 0; d < 12; d++) {   // 餘韻按日子一批一批來
    await page.evaluate(function () { var K = "pritest-yakushi-save", s = JSON.parse(localStorage.getItem(K)); s.time += 12; localStorage.setItem(K, JSON.stringify(s)); });
    await page.reload(); await tap("#ys-open-day");
    if (await has("#ys-skit-title") && (await page.textContent("#ys-skit-title")) === by.sc_end.title) break;
    await skipAll();
  }
  assert.strictEqual(await page.textContent("#ys-skit-title"), by.sc_end.title);
  w = await walk("sc_end"); console.log("sc_end", JSON.stringify(w));
  var ats = by.sc_end.lines.filter(function (l) { return l.at; }).length;
  assert.ok(ats > 0 && w.bgs.length > 1, "轉場要換背景");
  await skipAll();
  assert.ok(await has("#ys-day") && (await st()).scenes.sc_end);

  // 每一段都播得完、圖都讀得到
  for (var s of list) {
    if (s.id === "sc_end" || s.id === "sc_vol1_head") continue;
    var late = s.kind === "head" || s.kind === "tail";
    await page.goto(BASE);
    var ok = await page.evaluate(function (id) {
      var x = window.PriTestYakushiScenes.list().filter(function (y) { return y.id === id; })[0];
      window.PriTestYakushiScenes.take = function (sv) { if (sv.scenes[id]) return { scene: null, gives: [], missed: 0 }; sv.scenes[id] = true; return { scene: x, gives: [], missed: 0 }; };
      return !!x;
    }, s.id);
    assert.ok(ok);
    await page.evaluate(function (id) { delete window.PriTestYakushi._debugState().scenes[id]; }, s.id);
    await tap("#ys-open-day");
    assert.ok(await has("#ys-story"), s.id);
    w = await walk(s.id);
    assert.ok(w.bgs[0], s.id + " 沒有背景");
    console.log(s.id, JSON.stringify(w), late ? "" : "收集");
    assert.ok(await has("#ys-day"), s.id);
  }

  // 收集：藥材 25 種。播完、獎勵、圖鑑提示、獨語帖
  await boot({ cases: cases, scenes: story, time: 45 * 12, herbs: 24 });
  await skipAll();
  await tap("#ys-open-title").catch(function () {});
  await page.goto(BASE); await tap("#ys-open-codex");
  async function tab(id) { await tap('[data-ys-codex-tab="' + id + '"]'); }
  if (await has('[data-ys-codex-tab="herb"]')) await tab("herb");
  console.log("圖鑑提示:", await page.textContent("#ys-codex-next")); await shot("codex");
  await tab("journal");
  assert.strictEqual(await page.locator("[data-ys-scene]").count() >= story.length, true);
  assert.ok((await page.textContent('[data-ys-scene="sc_end"]')).length > 500);
  await page.evaluate(function () { document.querySelector('[data-ys-scene="sc_vol1_head"]').open = true; document.querySelector('[data-ys-scene="sc_vol1_head"]').scrollIntoView(); });
  await shot("journal");
  // 獎勵：播完有一行說明、錢只加一次
  await boot({ cases: [], scenes: list.map(function (s) { return s.id; }).filter(function (x) { return x !== "sc_herb_25"; }), time: 12, herbs: 25 });
  assert.strictEqual(await page.textContent("#ys-skit-title"), by.sc_herb_25.title);
  var money = (await st()).money, last = "";
  await page.reload(); await tap("#ys-open-day");
  assert.strictEqual((await st()).money, money, "重開不會再給一次");
  await page.evaluate(function () { var K = "pritest-yakushi-save", s = JSON.parse(localStorage.getItem(K)); delete s.scenes.sc_herb_25; s.sceneSlot = 0; localStorage.setItem(K, JSON.stringify(s)); });
  await page.reload(); await tap("#ys-open-day");
  assert.strictEqual((await st()).money, money + 10);
  while (await has("#ys-story-next")) { last = await page.textContent(".ys-line"); await tap("#ys-story-next"); }
  assert.ok(last.indexOf("10") >= 0, "最後一句要說明獎勵：" + last);
  // 橫向
  await page.setViewportSize({ width: 800, height: 375 });
  await boot({ cases: [], scenes: [], time: 0 });
  await shot("wide");
  assert.ok(await page.evaluate(function () { return document.documentElement.scrollWidth <= window.innerWidth; }), "橫向不能超出畫面");
  assert.deepStrictEqual(errors, []);
  await browser.close();
  console.log("scenes_ui_check 全部通過");
})().catch(function (e) { console.error(e); process.exit(1); });
