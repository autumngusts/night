// 少女藥師的獨語（yakushi）：圖鑑的圖卡、手記、「新」標記、直接翻頁的 Playwright 檢查（2026-12-27）。
// 前置：py -3 generate.py ； 靜態伺服器（預設 http://localhost:8974/，可用 YAKUSHI_ROOT 指定）。執行：node tools/yakushi_check/codex_check.js
"use strict";
var path = require("path"), assert = require("assert");
var chromium = require(require.resolve("playwright", { paths: [path.join(__dirname, "..", "midnight_check")] })).chromium;
var BASE = (process.env.YAKUSHI_ROOT || "http://localhost:8974/") + "yakushi/index.html", SHOT = process.env.YAKUSHI_SHOT;
(async function () {
  var browser = await chromium.launch(), errors = [];
  var page = await browser.newPage({ viewport: { width: 375, height: 800 } });
  await page.addInitScript(require("./no_scenes.js"));
  await page.addInitScript(function () { localStorage.setItem("pritest-pay-unlocked", "1"); localStorage.setItem("pritest-yakushi-bgm", "off"); });
  page.on("pageerror", function (e) { errors.push(String(e)); });
  page.on("console", function (m) { if (m.type() === "error") errors.push(m.text()); });
  async function tap(s) { await page.dispatchEvent(s, "click"); }
  async function text(s) { return page.textContent(s); }
  async function count(s) { return page.locator(s).count(); }
  async function shot(n) { if (SHOT) await page.screenshot({ path: path.join(SHOT, n + ".png") }); }
  await page.goto(BASE);

  // 什麼都還沒驗過：100 張剪影、沒有手記、沒有「新」
  assert.strictEqual(await count("#ys-corner-book .ys-dot"), 0);
  await tap("#ys-open-codex");
  assert.strictEqual(await count("#ys-codex #ys-book-list"), 1, "大全打開就是藥材冊");
  var total = 0;
  for (var c of ["poison", "mineral", "animal", "tonic", "clear", "boudoir"]) {
    await tap('[data-ys-cat="' + c + '"]');
    total += await count("#ys-book-list .ys-herb-dim"); await shot("dim_" + c);
  }
  assert.strictEqual(total, 100, "沒驗過的都是剪影");
  await tap('[data-ys-cat="poison"]'); await tap('[data-ys-book-herb="gouwen"]');
  assert.strictEqual(await count("#ys-book-note"), 0, "沒驗過讀不到手記");
  for (var k of ["cast", "journal"]) { await tap('[data-ys-codex-tab="' + k + '"]'); assert.strictEqual(await count("#ys-" + k), 1, k + " 直接攤開"); }
  await tap("#ys-codex-close");

  // 認得 3 種：右上角顯示 3，翻到就讀掉
  await page.evaluate(function () {
    var s = window.PriTestYakushi._debugState();
    ["banxia", "gancao", "caowu"].forEach(function (h) { window.PriTestYakushiCore.learnHerb(s, h); });
  });
  await tap("#ys-open-cast"); await tap("#ys-cast-close");
  assert.strictEqual((await text("#ys-corner-book .ys-dot")).trim(), "3");
  assert.ok(await page.evaluate(function () {
    window.scrollTo(0, 0);
    var b = document.getElementById("ys-corner-book").getBoundingClientRect(), d = document.querySelector("#ys-corner-book .ys-dot").getBoundingClientRect();
    return d.left >= b.left && d.right <= b.right + 8 && d.top >= 0 && d.top >= b.top - 10 && d.bottom <= b.bottom;
  }), "未讀數貼在圖鑑鈕上、不超出畫面");
  await shot("corner_dot");
  await tap("#ys-corner-book");
  assert.strictEqual(await count("#ys-book-list .ys-dot"), 2, "毒草類有 2 張新的");
  await tap('#ys-book-list [data-ys-book-herb="banxia"]');
  assert.ok((await text("#ys-book-note")).indexOf("凹一個小洞") >= 0);
  assert.strictEqual(await count("#ys-book-list .ys-dot"), 1, "翻到的那張不再是新的");
  assert.strictEqual((await text("#ys-corner-book .ys-dot")).trim(), "2");
  await shot("sheet_banxia");
  // 上一頁／下一頁：來回後回到同一頁
  await tap('[data-ys-book-turn="1"]');
  assert.ok((await text("#ys-book-detail h3")).indexOf("生天南星") >= 0);
  await tap('[data-ys-book-turn="-1"]');
  assert.ok((await text("#ys-book-detail h3")).indexOf("生半夏") >= 0);
  await tap("#ys-sheet-close");

  // 讀過的紀錄存檔；案件通關後出現後記，再標一次「新」
  await page.reload();
  assert.strictEqual((await text("#ys-corner-book .ys-dot")).trim(), "2", "讀過的要記住");
  await page.evaluate(function () { window.PriTestYakushi._debugState().cases.case0 = { cleared: true, best: "S" }; });
  await tap("#ys-open-codex");
  assert.strictEqual((await text("#ys-corner-book .ys-dot")).trim(), "3", "後記出現時再標一次");
  await tap('[data-ys-cat="poison"]'); await tap('#ys-codex [data-ys-book-herb="banxia"]');
  assert.strictEqual(await count("#ys-book-note p"), 2);
  assert.strictEqual((await text('[data-ys-codex-tab="herb"] .ys-dot')).trim(), (await text("#ys-corner-book .ys-dot")).trim(), "分頁與右上角的未讀數一致");
  await page.focus('#ys-codex [data-ys-cat="clear"]'); await page.keyboard.press("Enter");
  assert.strictEqual(await page.evaluate(function () { return document.activeElement.getAttribute("data-ys-cat"); }), "clear", "切換分類後焦點還在");
  await shot("codex_banxia");
  // 大全裡按右上角「圖鑑」：不疊第二份
  await tap('[data-ys-codex-tab="place"]'); await tap("#ys-corner-book");
  assert.strictEqual(await count("#ys-sheet"), 0); assert.strictEqual(await count("#ys-book-list"), 1);
  await page.fill("#ys-book-search", "塊莖");
  assert.ok(await count("[data-ys-book-herb]") >= 2);
  await tap("#ys-codex-close");

  // 結算畫面：這一案鑑定對的藥材可以直接翻頁
  await page.evaluate(function () {
    var C = window.PriTestYakushiCore, s = window.PriTestYakushi._debugState(), d = C.getCase("case5"), ev = Object.keys(d.cards).filter(function (k) { return d.cards[k].herb; })[0];
    s.unlocked = ["case0", "case5"]; s.cases.case5 = { cleared: true };
    var run = C.startCase(s, "case5", null); run.log = []; run.cards.push(ev); run.identified[ev] = d.cards[ev].herb; run.phase = "done";
    localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
  });
  await page.reload();
  await tap('[data-ys-case="case5"]'); await tap("#ys-story-skip");
  assert.strictEqual(await count('#ys-ending-herbs [data-ys-herb-page="caowu"]'), 1);
  await tap('[data-ys-herb-page="caowu"]');
  assert.ok((await text("#ys-book-detail h3")).indexOf("草烏") >= 0);
  await tap("#ys-sheet-close");

  // 全部驗過：圖卡上色；各尺寸不超出畫面
  await page.evaluate(function () { var s = window.PriTestYakushi._debugState(); window.PriTestYakushiHerbs.list().forEach(function (h) { s.herbsSeen[h.id] = true; }); });
  await tap("#ys-ending-back"); await tap("#ys-open-codex");
  for (var vp of [[375, 800], [740, 360], [1280, 800]]) {
    await page.setViewportSize({ width: vp[0], height: vp[1] });
    for (var ct of ["poison", "mineral", "animal", "tonic", "clear", "boudoir"]) {
      await tap('[data-ys-cat="' + ct + '"]');
      assert.strictEqual(await count("#ys-book-list .ys-herb-dim"), 0);
      if (vp[0] !== 740) await shot("full_" + vp[0] + "_" + ct);
    }
    await tap('[data-ys-book-herb="tanxiang"]'); await shot("page_" + vp[0]);
    var over = await page.evaluate(function () {
      var box = document.querySelector("#ys-codex").getBoundingClientRect();
      return Array.prototype.filter.call(document.querySelectorAll("#ys-codex button, #ys-codex .ys-herb-fig, .ys-corner button"), function (b) { var r = b.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }).length + (box.right > innerWidth + 1 ? 1 : 0);
    });
    assert.strictEqual(over, 0, "超出畫面 " + vp.join("x"));
  }
  assert.deepStrictEqual(errors, []);
  await browser.close();
  console.log("codex_check OK");
})().catch(function (e) { console.error(e); process.exit(1); });
