// 生活智慧王（chie）Playwright 流程檢查。
// 前置：py -3 generate.py ； py -3 -m http.server 8975 --directory dist
// 執行：node tools/chie_check/ui_check.js
// 注意（CLAUDE.md §4.6）：畫面整個重繪，一律用 dispatchEvent。
"use strict";
var path = require("path"), assert = require("assert");
var chromium = require(require.resolve("playwright", { paths: [path.join(__dirname, "..", "midnight_check")] })).chromium;
var BASE = (process.env.CHIE_ROOT || "http://localhost:8975/") + "chie/index.html";

(async function () {
  var browser = await chromium.launch();
  var page = await browser.newPage({ viewport: { width: 375, height: 800 } }), errors = [];
  page.on("pageerror", function (e) { errors.push(String(e)); });
  page.on("console", function (m) { if (m.type() === "error") errors.push(m.text()); });
  async function tap(sel) { await page.dispatchEvent(sel, "click"); }
  async function ses() { return page.evaluate(function () { return JSON.parse(JSON.stringify(window.PriTestChie._debugSession())); }); }

  await page.goto(BASE);
  await page.evaluate(function () { ["pritest-chie-session", "pritest-chie-seen", "pritest-chie-players"].forEach(function (k) { localStorage.removeItem(k); }); });
  await page.reload();

  // 設定：3 人、混合、10 題
  await page.fill('.ce-player-name[data-idx="0"]', "阿明");
  await page.fill('.ce-player-name[data-idx="1"]', "小花");
  await tap('[data-ce-mode="mix"]');
  await tap('[data-ce-count="10"]');
  await tap("#ce-btn-start");
  var s = await ses();
  assert.strictEqual(s.players.length, 3);
  assert.deepStrictEqual(s.players.map(function (p) { return p.name; }), ["阿明", "小花", "玩家 3"]);
  assert.ok(s.refs.length >= 1);
  var total = s.refs.length, reloaded = false;

  for (var q = 0; q < total; q++) {
    s = await ses(); assert.strictEqual(s.phase, "question");
    await tap("#ce-btn-begin-answer");
    for (var k = 0; k < 3; k++) {
      // 交接畫面：選項還看不到
      assert.strictEqual(await page.locator("[data-ce-choice]").count(), 0, "交接時不可顯示選項");
      if (q === 0 && k === 1) {   // 作答中重新整理：回到交接畫面，不洩漏選項
        await page.reload();
        assert.strictEqual(await page.locator("[data-ce-choice]").count(), 0, "重整後不可顯示選項");
        assert.strictEqual(await page.locator("#ce-btn-my-turn").count(), 1, "重整後要回到交接畫面");
        s = await ses(); assert.strictEqual(s.phase, "answer");
      }
      await tap("#ce-btn-my-turn");
      assert.ok(await page.locator("[data-ce-choice]").count() >= 2);
      await tap("[data-ce-choice] >> nth=" + (k % 2));
    }
    s = await ses(); assert.strictEqual(s.phase, "reveal");
    assert.strictEqual(await page.locator(".ce-result-row").count(), 3);
    assert.ok(await page.locator(".ce-reveal").count() === 1);
    assert.ok(await page.locator(".ce-size-fig, .ce-table").count() >= 1, "揭曉要有尺寸圖或比較表");
    if (!reloaded && q === 0) {   // 揭曉中重新整理可接續（§1.7）
      await page.reload(); reloaded = true;
      s = await ses(); assert.strictEqual(s.phase, "reveal"); assert.strictEqual(s.idx, 0);
    }
    await tap("#ce-btn-next");
  }
  s = await ses(); assert.strictEqual(s.phase, "result");
  assert.ok(await page.locator(".ce-standing").count() === 3);

  // 語言切換：ja 時分數單位變成「点」，zh 是「分」
  assert.ok((await page.textContent(".ce-standing >> nth=0")).indexOf("分") >= 0);
  await page.evaluate(function () { window.I18N.setLang("ja"); });
  assert.ok((await page.textContent(".ce-standing >> nth=0")).indexOf("点") >= 0);
  await page.evaluate(function () { window.I18N.setLang("zh"); });

  // 再玩一次：保留玩家名單回到設定
  await tap("#ce-btn-again");
  assert.strictEqual(await page.inputValue('.ce-player-name[data-idx="0"]'), "阿明");
  assert.strictEqual(await page.evaluate(function () { return window.PriTestChie._debugSession(); }), null);

  assert.deepStrictEqual(errors, []);
  await browser.close();
  console.log("ok - chie ui 流程");
})().catch(function (e) { console.error(e); process.exit(1); });
