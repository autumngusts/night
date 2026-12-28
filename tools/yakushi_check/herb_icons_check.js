// 少女藥師的獨語（yakushi）：藥材圖在各畫面的小圖、宮外人偶的檢查（手機直向，2026-12-27）。
// 前置：py -3 generate.py ； py -3 -m http.server 8974 --directory dist（可用 YAKUSHI_ROOT 指定）
// 執行：node tools/yakushi_check/herb_icons_check.js
"use strict";
var path = require("path"), assert = require("assert");
var chromium = require(require.resolve("playwright", { paths: [path.join(__dirname, "..", "midnight_check")] })).chromium;
var BASE = (process.env.YAKUSHI_ROOT || "http://localhost:8974/") + "yakushi/index.html", SHOT = process.env.YAKUSHI_SHOT || "";

(async function () {
  var browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 375, height: 800 } }), errors = [];
  page.setDefaultTimeout(8000);
  page.on("pageerror", function (e) { errors.push(String(e)); });
  page.on("console", function (m) { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", function (r) { if (r.status() >= 400) errors.push(r.status() + " " + r.url()); });
  await page.addInitScript(require("./no_scenes.js"));
  await page.addInitScript(function () { localStorage.setItem("pritest-pay-unlocked", "1"); localStorage.setItem("pritest-yakushi-bgm", "off"); });
  async function tap(sel) { await page.dispatchEvent(sel, "click"); }
  async function count(sel) { return page.locator(sel).count(); }
  async function skip() { for (var i = 0; i < 6 && await count("#ys-story-skip"); i++) await tap("#ys-story-skip"); }
  async function shot(n) { if (SHOT) { await page.waitForTimeout(500); await page.screenshot({ path: path.join(SHOT, "icon_" + n + ".png"), fullPage: true }); } }
  // 先讓 App 建立完整存檔，再改需要的欄位（CLAUDE.md §4.4）
  async function boot(patch) {
    await page.goto(BASE);
    await page.evaluate(function (p) {
      var s = JSON.parse(JSON.stringify(window.PriTestYakushi._debugState()));
      s.cases = {}; ["case0", "case1", "case2"].forEach(function (id) { s.cases[id] = { cleared: true, paid: true }; });
      s.active = null; s.aftermath = []; s.events = {}; s.dayLog = [];
      for (var k in p) s[k] = p[k];
      s.outing = p.outArea ? Math.floor(s.time / 12) + 1 : 0;
      localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
    }, patch);
    await page.reload(); await tap("#ys-open-day"); await skip();
  }
  // 小圖：數量對、真的載入、34px、不超出畫面；回傳剪影的數量
  async function icons(sel, n, what) {
    assert.strictEqual(await count(sel + " .ys-herb-mini img"), n, what + "：小圖數量");
    var r = await page.evaluate(async function (q) {
      var imgs = Array.prototype.slice.call(document.querySelectorAll(q + " .ys-herb-mini img")), bad = [];
      for (var i = 0; i < imgs.length; i++) {
        imgs[i].loading = "eager"; try { await imgs[i].decode(); } catch (e) { bad.push(imgs[i].src); continue; }
        var b = imgs[i].parentNode.getBoundingClientRect();
        if (Math.round(b.width) !== 34 || Math.round(b.height) !== 34 || b.left < 0 || b.right > innerWidth + 1) bad.push(imgs[i].src + " " + b.width + "x" + b.height + " @" + b.left);
      }
      return { bad: bad, dim: document.querySelectorAll(q + " .ys-herb-dim").length };
    }, sel);
    assert.deepStrictEqual(r.bad, [], what); return r.dim;
  }

  // 市集：沒看過的是剪影
  await boot({ time: 24 * 12 + 3, outArea: "city", money: 50, herbsSeen: { gancao: true } });
  await shot("map_city");
  assert.ok(await count('.ys-npc-sprite .ys-sprite[style*="sprite_"]') >= 1, "南市有人偶");
  await tap('[data-ys-mplace="nanshi"]');
  var goods = await count("[data-ys-buy]"); assert.ok(goods > 0, "南市有貨");
  var dim = await icons("#ys-market", goods, "市集");
  // 通關過的案件會讓一些藥材變成看過，所以從存檔算期望值
  var unseen = await page.evaluate(function () {
    var seen = window.PriTestYakushi._debugState().herbsSeen;
    return Array.prototype.filter.call(document.querySelectorAll("[data-ys-buy]"), function (b) { return seen[b.getAttribute("data-ys-buy")] !== true; }).length;
  });
  assert.ok(unseen > 0 && unseen < goods, "兩種都要有"); assert.strictEqual(dim, unseen, "沒看過的才是剪影");
  await shot("market");
  // 標本：看過就攤開大圖
  await tap('[data-ys-mplace="ferry"]');
  var looks = await count("[data-ys-look]"); assert.ok(looks > 0, "渡口有標本");
  assert.strictEqual(await icons("#ys-specimen .ys-goods", looks, "標本"), looks);
  await tap("[data-ys-look]");
  assert.strictEqual(await count("#ys-specimen-card .ys-herb-big:not(.ys-herb-dim) img"), 1, "看完的標本有大圖"); await shot("specimen");

  // 藥箱、調製、方劑冊：拿在手上的一律有顏色
  await boot({ time: 24 * 12 + 3, outArea: "", satchel: { bohe: 1, gancao: 2, fm_mint_tea: 1 }, formulas: { fm_mint_tea: true }, herbsSeen: {} });
  var held = await page.evaluate(function () { return Object.keys(window.PriTestYakushi._debugState().satchel).filter(function (k) { return k.indexOf("fm_") !== 0; }).length; });   // 通關獎勵也會放進藥箱
  assert.ok(held >= 2);   // 2026-12-28：方劑圖到了，藥箱裡的 fm_mint_tea 也有小圖（舊值只算藥材）
  await tap("#ys-open-satchel"); assert.strictEqual(await icons("#ys-satchel", held + 1, "藥箱"), 0); await shot("satchel"); await tap("#ys-satchel-close");
  await tap('[data-ys-mplace="dorm"]'); await tap("#ys-place-brew");
  assert.strictEqual(await icons("#ys-brew .ys-tags", held, "調製"), 0); await shot("brew"); await tap("#ys-brew-close"); await tap("#ys-day-close");
  await tap("#ys-open-codex"); await tap('[data-ys-codex-tab="formula"]');
  assert.strictEqual(await icons("#ys-codex", 2, "方劑冊"), 0); await shot("formula");
  await tap('[data-ys-codex-tab="poison"]');
  var poisons = await page.evaluate(function () { return window.PriTestYakushiHerbs.byCat("poison").length; });
  assert.ok(await icons("#ys-codex", poisons, "毒物冊") > 0, "沒驗過的毒草是剪影"); await shot("poison");
  await tap('[data-ys-codex-tab="herb"]'); await tap('[data-ys-cat="poison"]'); await tap('#ys-codex [data-ys-book-herb="caowu"]');
  assert.ok(await count("#ys-book-detail .ys-tabs .ys-herb-mini img") >= 1, "相似的藥材有小圖"); await shot("like");
  await tap("#ys-codex-close");

  // 花街的人偶
  await boot({ time: 24 * 12, outArea: "huajie" }); await shot("map_huajie");
  assert.ok(await count('.ys-npc-sprite') >= 2, "花街有人偶");
  assert.strictEqual(await count(".ys-npc:not(.ys-npc-sprite)"), 0, "一個文字圓圈都沒有");   // v2.122.0：市井人物的人偶也到齊了
  var noArt = await page.evaluate(function () { return [].filter.call(document.querySelectorAll(".ys-npc:not(.ys-npc-sprite)"), function (e) { return window.PriTestYakushiArt.sprites.indexOf("sprite_" + e.getAttribute("data-ys-npc")) >= 0; }).length; });
  assert.strictEqual(noArt, 0, "有人偶圖的人都不是文字圓圈");

  // 南市的委託板（2026-12-28）：夏天有一件當季、一件平常的；帶著東西就能交
  await boot({ time: 9 * 12, outArea: "city", satchel: { bohe: 2, gancao: 2, aiye: 2, fuling: 1, fm_mung_soup: 1, fm_porridge: 1, fm_mint_tea: 1 }, requests: {}, reqDay: {} });
  await tap('[data-ys-mplace="nanshi"]');
  assert.strictEqual(await count("#ys-board [data-ys-req-id]"), 2);
  var rq = await page.evaluate(function () {
    return Array.prototype.map.call(document.querySelectorAll("#ys-board [data-ys-req-id]"), function (e) { return window.PriTestYakushiItems.request(e.getAttribute("data-ys-req-id")); });
  });
  assert.deepStrictEqual(rq.map(function (r) { return r.needs.only || 0; }), [2, 0]);
  await shot("nanshi_board");
  assert.ok(await page.evaluate(function () { return document.documentElement.scrollWidth <= innerWidth; }), "不能超出畫面");
  await tap('[data-ys-req="' + rq[0].id + '"]'); await skip();
  assert.strictEqual(await page.evaluate(function (id) { return window.PriTestYakushi._debugState().requests[id]; }, rq[0].id), 1);
  assert.deepStrictEqual(errors, []);
  await browser.close(); console.log("herb_icons_check: ok");
})().catch(function (e) { console.error(e); process.exit(1); });
