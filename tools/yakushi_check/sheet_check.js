// 少女藥師的獨語（yakushi）：文本回顧、提示、圖鑑（疊在畫面上的一頁）的 Playwright 檢查。
// 前置：py -3 generate.py ； 靜態伺服器（預設 http://localhost:8974/，可用 YAKUSHI_ROOT 指定）
// 執行：node tools/yakushi_check/sheet_check.js
"use strict";
var path = require("path"), assert = require("assert");
var chromium = require(require.resolve("playwright", { paths: [path.join(__dirname, "..", "midnight_check")] })).chromium;
var BASE = (process.env.YAKUSHI_ROOT || "http://localhost:8974/") + "yakushi/index.html", SHOT = process.env.YAKUSHI_SHOT;

(async function () {
  var browser = await chromium.launch(), errors = [];
  async function open(vp) {
    var page = await browser.newPage({ viewport: vp });
    await page.addInitScript(require("./no_scenes.js"));
    await page.addInitScript(function () { try { localStorage.setItem("pritest-pay-unlocked", "1"); } catch (e) {} });
    page.on("pageerror", function (e) { errors.push(String(e)); });
    page.on("console", function (m) { if (m.type() === "error") errors.push(m.text()); });
    await page.goto(BASE);
    return page;
  }
  var page = await open({ width: 375, height: 800 });
  async function tap(sel) { await page.dispatchEvent(sel, "click"); }
  async function run() { return page.evaluate(function () { return JSON.parse(JSON.stringify(window.PriTestYakushi._debugRun())); }); }
  async function text(sel) { return page.textContent(sel); }
  async function count(sel) { return page.locator(sel).count(); }
  async function shot(n) { if (SHOT) await page.screenshot({ path: path.join(SHOT, n + ".png") }); }
  async function skip() { while (await count("#ys-story-skip")) await tap("#ys-story-skip"); }

  // 標題：還沒讀過任何內容；沒有案件就沒有提示
  await tap("#ys-corner-log");
  assert.ok((await text("#ys-sheet-body")).indexOf("還沒有讀過") >= 0);
  assert.strictEqual(await count("#ys-corner-hint"), 0);
  await page.keyboard.press("Escape");
  assert.strictEqual(await count("#ys-sheet"), 0, "Esc 關閉");

  // 劇情途中打開回顧：只顯示讀到的這一句，關掉後還在同一句
  await tap("#ys-open-day"); await tap('[data-ys-mplace="dorm"]'); await tap("#ys-place-case");
  await tap("#ys-story-next"); await tap("#ys-story-next");
  var now = await text("#ys-story .ys-line");
  await tap("#ys-corner-log");
  assert.strictEqual(await count("#ys-log .ys-log-blk:last-child .ys-line"), 3, "沒讀到的句子不能先看到");
  assert.ok((await text("#ys-log .ys-log-blk:last-child .ys-line:last-child")).indexOf(now) >= 0);
  assert.strictEqual(await page.evaluate(function () { return document.activeElement.id; }), "ys-sheet-close", "焦點移進來");
  await shot("log_story");
  await tap("#ys-sheet-close");
  assert.strictEqual(await text("#ys-story .ys-line"), now, "回到原來那一句");
  var intro = await page.evaluate(function () { return window.PriTestYakushiCore.getCase("case0").story.intro.length; });
  await skip();   // 略過開場與小劇場：略過的文字也讀得到
  await tap("#ys-corner-log");
  assert.strictEqual(await count("#ys-log .ys-log-blk:first-of-type .ys-line"), intro, "略過的開場整段都在");
  await tap("#ys-sheet-close");

  // 序章常駐顯示下一步；提示三段，看過的段數會記住
  assert.ok((await text("#ys-goal")).indexOf("下一步") >= 0);
  await shot("investigate");
  await tap("#ys-corner-hint");
  assert.strictEqual(await count(".ys-hint-line"), 1);
  await tap("[data-ys-hint-more]"); await tap("[data-ys-hint-more]");
  assert.strictEqual(await count(".ys-hint-line"), 3); assert.strictEqual(await count("[data-ys-hint-more]"), 0);
  await shot("hint");
  await tap("#ys-sheet-close"); await tap("#ys-corner-hint");
  assert.strictEqual(await count(".ys-hint-line"), 3, "看過的不用重按");
  await tap("#ys-sheet-close");

  // 只看畫面上的提示，用真的按鈕把序章玩到結案
  async function step() {
    return page.evaluate(function () {
      var A = window.PriTestYakushi; return JSON.parse(JSON.stringify(window.PriTestYakushiHint.next(A._debugState(), A._debugRun())));
    });
  }
  async function toInvestigate() { for (var i = 0; i < 3 && !(await count("#ys-open-lab")); i++) { if (await count("#ys-lab-close")) await tap("#ys-lab-close"); if (await count("#ys-notes-close")) await tap("#ys-notes-close"); await skip(); } }
  var seen = {}, st, guard = 0;
  while ((await count("#ys-rating")) === 0) {
    assert.ok(++guard < 40, "提示繞圈");
    st = await step(); seen[st.type] = 1;
    await tap("#ys-corner-hint");
    for (var k = 0; k < 2; k++) if (await count("[data-ys-hint-more]")) await tap("[data-ys-hint-more]");
    var tx = await text("#ys-hint");
    assert.ok(!/ys_|undefined|\{\w+\}|「」|「[^」]*「|[a-z]{3,}/.test(tx), "提示文字：" + tx);
    if (st.type === "identify") await shot("hint_identify");
    await tap("#ys-sheet-close");
    if (["spot", "press", "test", "identify", "patient", "puzzle"].indexOf(st.type) >= 0) await toInvestigate();
    if (st.type === "spot" || st.type === "press") {
      if ((await run()).place !== st.place) await tap('[data-ys-place="' + st.place + '"]');
      await tap('[data-ys-spot="' + st.spot + '"]');
      if (st.type === "press") await tap('[data-ys-press="' + st.card + '"]');
    } else if (st.type === "puzzle") {
      await tap("#ys-open-notes"); await tap('[data-ys-q="' + st.puzzle + '"]');
      for (var c of st.answer) await tap('[data-ys-q-card="' + c + '"]');
      await tap("#ys-q-submit");
    } else if (st.type === "test") {
      await tap("#ys-open-lab"); await tap('[data-ys-lab="test"]'); await tap('[data-ys-evidence="' + st.evidence + '"]'); await tap('[data-ys-test="' + st.method + '"]');
    } else if (st.type === "identify") {
      await tap("#ys-open-lab"); await tap('[data-ys-lab="identify"]'); await tap('[data-ys-evidence="' + st.evidence + '"]'); await tap('[data-ys-herb="' + st.herb + '"]');
      await tap("#ys-pick-book");   // 從候選直接翻到那一頁
      assert.ok((await text("#ys-book-detail")).indexOf("頂端凹陷莖痕") >= 0);
      await shot("book_pick"); await tap("#ys-sheet-close");
      await tap("#ys-identify-confirm");
    } else if (st.type === "patient") {
      await tap("#ys-open-lab"); await tap('[data-ys-lab="remedy"]');
      assert.ok((await text("#ys-patient-text")).indexOf("國老") >= 0, "症狀與配藥線索要看得到");
      assert.ok((await text("#ys-patient-text")).indexOf("沒過多久") < 0, "還沒調藥不能先看到結果");
      await shot("remedy");
      for (var m of st.remedy) await tap('[data-ys-med="' + m + '"]');
      await tap("#ys-remedy-give");
      assert.ok((await text("#ys-patient-text")).indexOf("沒過多久") >= 0);
    } else if (st.type === "board") { await toInvestigate(); await tap("#ys-to-board"); await tap("#ys-ask-yes"); }
    else if (st.type === "slot") { await tap('[data-ys-board-card="' + st.card + '"]'); await tap('[data-ys-slot="' + st.slot + '"]'); }
    else if (st.type === "submit") await tap("#ys-submit");
    else if (st.type === "present") await tap('[data-ys-present="' + st.card + '"]');
    else assert.fail("沒處理的提示 " + st.type);
    await skip();
  }
  ["spot", "puzzle", "test", "identify", "press", "patient", "board", "slot", "submit", "present"].forEach(function (x) { assert.ok(seen[x], "序章要示範到 " + x); });
  assert.ok((await text("#ys-rating")).indexOf("S") >= 0, "看提示不影響評價");

  // 結案後仍讀得到整章，重新整理也在
  await page.reload();
  await tap("#ys-corner-log");
  var log = await text("#ys-log");
  ["開場", "真相與結尾", "追問｜", "試藥｜", "疑點｜", "指認", "調藥｜"].forEach(function (x) { assert.ok(log.indexOf(x) >= 0, "回顧缺少 " + x); });
  assert.ok(!/ys_|undefined|p_eunuch|maomao/.test(log), "不可外露代號");
  await shot("log_done");
  await tap("#ys-sheet-close");

  // 重玩：這次的進度與上次通關的整章都讀得到；放著不玩完也不會不見
  var full = await page.evaluate(function () { return window.PriTestYakushi._debugState().cases.case0.log.length; });
  await tap('[data-ys-case="case0"]'); await skip(); await tap("#ys-corner-log");
  assert.ok(await count("#ys-log .ys-log-blk") < full); await tap('[data-ys-log="case0:old"]');
  assert.strictEqual(await count("#ys-log .ys-log-blk"), full, "上次通關的整章");
  await tap("#ys-sheet-close");
  // 疊層開關不重繪、不吃掉小劇場；Tab 圈在疊層內；換分類後焦點還在
  // 第一次看提示會記下 hintSeen（之後標「！」，2026-12-30），這是預期的變化：先看過一次再比對
  await tap("#ys-corner-hint"); await tap("#ys-sheet-close");
  var before = await page.evaluate(function () { window.__mark = document.querySelector("#ys-app .ys-play"); return JSON.stringify(window.PriTestYakushi._debugRun()); });
  for (var kind of ["log", "book", "hint"]) { await tap("#ys-corner-" + kind); await tap("#ys-sheet-close"); }
  assert.ok(await page.evaluate(function (b) { return window.__mark === document.querySelector("#ys-app .ys-play") && b === JSON.stringify(window.PriTestYakushi._debugRun()); }, before), "疊層不可重繪底下的畫面");
  await tap("#ys-corner-book");
  await page.keyboard.press("Shift+Tab");
  assert.ok(await page.evaluate(function () { return !!document.activeElement.closest("#ys-sheet") && document.activeElement.id !== "ys-sheet-close"; }), "Tab 圈在疊層內");
  await page.focus('[data-ys-cat="tonic"]'); await page.keyboard.press("Enter");
  assert.strictEqual(await page.evaluate(function () { return document.activeElement.getAttribute("data-ys-cat"); }), "tonic");
  await tap("#ys-sheet-close");
  // 小劇場途中重新整理：再點一次就補記；記錄裡的 HTML 只當文字
  await page.evaluate(function () { var r = window.PriTestYakushi._debugRun(); r.cards.push("inf_stew"); r.place = "kitchen"; r.log.push({ h: "<b>x</b>", l: [{ w: "<i>w</i>", t: "<img src=x onerror=window.__xss=1>" }] }); });
  await tap("#ys-corner-log");
  assert.strictEqual(await count("#ys-log img, #ys-log b, #ys-log i"), 0); assert.ok((await text("#ys-log")).indexOf("<img src=x") >= 0);
  await tap("#ys-sheet-close"); await tap("#ys-open-notes"); await tap("#ys-notes-close");
  await tap('[data-ys-spot="k_pot"]'); assert.strictEqual(await count("#ys-skit-title"), 1);
  await page.reload(); await tap('[data-ys-case="case0"]'); await tap('[data-ys-spot="k_pot"]'); await tap("#ys-corner-log");
  assert.ok((await text("#ys-log")).indexOf("宮人廚房・") >= 0, "再點一次要補進回顧");
  await tap("#ys-sheet-close");
  // 結局播到一半離開：回顧只到讀過的地方，回來重播也一樣
  await page.evaluate(function () {
    var K = "pritest-yakushi-save", s = window.PriTestYakushi._debugState(), C = window.PriTestYakushiCore, r = s.cases.case0.run, d = C.getCase("case0");
    Object.keys(d.cards).forEach(function (c) { C.addCard(r, c); }); C.addCard(r, "herb:banxia");
    d.places.forEach(function (p) { p.spots.forEach(function (x) { r.done[x.id] = true; }); }); (d.skits || []).forEach(function (x) { r.skits[x.id] = true; });
    r.board = Object.assign({}, d.solution, { deep: null }); r.phase = "accuse"; r.accuseStep = d.rebuttals.length - 1;
    localStorage.setItem(K, JSON.stringify(s));
  });
  await page.reload(); await tap('[data-ys-case="case0"]'); await tap('[data-ys-present="ev_ledger"]');
  await tap("#ys-story-next");
  async function endLines() { await tap("#ys-corner-log"); if (await count('[data-ys-log="case0:old"]') === 0 && await count('[data-ys-log="case0"]')) await tap('[data-ys-log="case0"]'); var n = await count("#ys-log .ys-log-blk:last-child .ys-line"); await tap("#ys-sheet-close"); return n; }
  await page.reload();
  await page.evaluate(function () { delete window.PriTestYakushi._debugState().cases.case0.log; window.PriTestYakushi._debugState().cases.case0.cleared = false; });
  assert.ok(await endLines() <= 2, "結局還沒讀完，標題的回顧不能先看到真相");
  await tap('[data-ys-case="case0"]'); await tap("#ys-story-next");
  var midEnd = await page.evaluate(function () { var l = window.PriTestYakushi._debugRun().log; var b = l[l.length - 1]; return [b.r, b.l.length]; });
  assert.ok(midEnd[0] <= 3 && midEnd[1] > 10, "重播中也只到目前這一句 " + midEnd);
  await skip(); assert.strictEqual(await count("#ys-rating"), 1);
  await page.evaluate(function () { var K = "pritest-yakushi-save", s = JSON.parse(localStorage.getItem(K)); if (s.cases.case0.log.some(function (b) { return b.r; })) throw new Error("讀完要拿掉 r"); s.cases.case0.log = "abc"; localStorage.setItem(K, JSON.stringify(s)); });
  await page.reload(); await tap("#ys-corner-log");
  assert.ok((await text("#ys-log")).indexOf("真相與結尾") >= 0, "紀錄壞掉時退回主線劇情");
  await tap("#ys-sheet-close");

  // 圖鑑：特徵搜尋、容易混淆的藥材、親手驗過的紀錄
  await tap("#ys-corner-book");
  await page.fill("#ys-book-search", "發麻");
  assert.ok(await count("[data-ys-book-herb]") >= 5);
  await tap('[data-ys-book-herb="tiannanxing"]');
  assert.strictEqual(await count("#ys-book-tests"), 0);
  await tap('#ys-book-detail [data-ys-book-herb="banxia"]');
  var d = await text("#ys-book-detail");
  assert.ok(d.indexOf("生薑") >= 0 && d.indexOf("一刻之內") >= 0 && !/[a-z_]{3,}/.test(d), d);
  assert.strictEqual(await count("#ys-book-tests"), 1, "鑑定對的藥材有試藥紀錄");
  await shot("book");
  await page.fill("#ys-book-search", "沒有這種");
  assert.strictEqual(await count("[data-ys-book-herb]"), 0);
  await tap("#ys-sheet-close");

  // 其他案件：一開始鎖住、答錯後開放；舊存檔（沒有 log）也能回顧
  await page.evaluate(function () {
    var K = "pritest-yakushi-save", s = JSON.parse(localStorage.getItem(K)), C = window.PriTestYakushiCore;
    delete s.cases.case0.log; s.aftermath = [];
    var r = C.startCase(s, "case1", { world: true });
    r.done.lh_bed = true; r.cards.push("sym_liang"); delete r.log;
    localStorage.setItem(K, JSON.stringify(s));
  });
  await page.reload();
  await tap('[data-ys-case="case1"]'); await skip();
  assert.strictEqual(await count("#ys-goal"), 0, "常駐的下一步只在序章");
  await tap("#ys-corner-hint");
  assert.strictEqual(await count("#ys-hint-locked"), 1);
  await tap("#ys-sheet-close");
  assert.strictEqual(await count(".ys-bang"), 0, "提示還沒開放：打開也不算看過，不標「！」");
  assert.notStrictEqual((await run()).hintSeen, true);
  await tap("#ys-corner-log");
  assert.ok(await count("#ys-log .ys-log-blk") >= 2, "舊進度補得回開場與查過的地方");
  await tap('[data-ys-log="cards"]');
  assert.strictEqual(await count('#ys-log-cards [data-ys-card="sym_liang"]'), 1);
  await tap('[data-ys-log="case0"]');
  assert.ok((await text("#ys-log")).indexOf("生半夏") >= 0, "以前通關的案件讀得到真相");
  await tap("#ys-sheet-close");
  await page.evaluate(function () { window.PriTestYakushi._debugRun().qtries.q_night = 1; });
  await tap("#ys-corner-hint");
  assert.strictEqual(await count("#ys-hint"), 1);
  await tap("#ys-sheet-close");
  // 看過提示：到結案為止，還沒查、能查的地方標「！」（探索圓點預設關著也要看得到）；查過的不標
  assert.strictEqual((await run()).hintSeen, true);
  assert.ok(await count("#ys-scene .ys-hot-bang .ys-bang") > 0, "場景上能查的地方有「！」");
  assert.strictEqual(await count('[data-ys-spot="lh_bed"].ys-hot-bang'), 0, "查過的不標");
  assert.ok(await page.locator("#ys-scene .ys-bang").first().isVisible(), "探索圓點關著也顯示");
  assert.ok(await count(".ys-places .ys-bang") > 0, "換地點的按鈕標出還有沒查的地方");
  assert.strictEqual(await count("#ys-places-btn .ys-bang"), 1, "地點清單收起來時（橫拿手機），「移動到…」也看得出來");
  assert.ok((await text("#ys-places-btn")).indexOf("還沒查") >= 0, "讀屏軟體念得到");
  var clipped = await page.evaluate(function () {
    var sc = document.getElementById("ys-scene").getBoundingClientRect();
    return Array.prototype.filter.call(document.querySelectorAll("#ys-scene .ys-bang"), function (b) {
      var r = b.getBoundingClientRect(); return r.right > sc.right + 0.5 || r.top < sc.top - 0.5 || r.left < sc.left - 0.5;
    }).length;
  });
  assert.strictEqual(clipped, 0, "「！」放在熱點框內側，不被場景切掉");
  await page.reload(); await tap('[data-ys-case="case1"]'); await skip();
  assert.ok(await count("#ys-scene .ys-bang") > 0, "記在進度裡，重新整理還在");

  // 版面：直向、橫向手機、桌機都不超出畫面，按鈕點得到
  for (var vp of [[375, 800], [320, 640], [740, 360], [1280, 800]]) {
    await page.setViewportSize({ width: vp[0], height: vp[1] });
    var bad = await page.evaluate(function () {
      var out = [];
      document.querySelectorAll(".ys-corner button").forEach(function (b) {
        var r = b.getBoundingClientRect(), app = document.getElementById("ys-app").getBoundingClientRect();
        if (r.left < app.left - 1 || r.right > app.right + 1 || r.width < 28) out.push(b.id + " " + JSON.stringify(r));
      });
      if (document.documentElement.scrollWidth > innerWidth + 1) out.push("橫向捲動");
      return out;
    });
    assert.deepStrictEqual(bad, [], vp.join("x"));
    await shot("case1_" + vp[0]);
    await tap("#ys-corner-book"); await tap('[data-ys-cat="poison"]'); await tap('[data-ys-book-herb="gouwen"]');
    var box = await page.evaluate(function () { var r = document.querySelector(".ys-sheet-box").getBoundingClientRect(); return [r.left >= 0, r.right <= innerWidth, r.top >= 0, r.bottom <= innerHeight + 1]; });
    assert.deepStrictEqual(box, [true, true, true, true], "圖鑑超出畫面 " + vp.join("x"));
    await shot("book_" + vp[0]);
    await tap("#ys-sheet-close");
  }
  assert.deepStrictEqual(errors, []);
  await browser.close();
  console.log("sheet_check ok");
})().catch(function (e) { console.error(e); process.exit(1); });
