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
  var dialogs = [], dialogAnswer = true;   // confirm 對話框：記錄訊息，依 dialogAnswer 接受或取消
  page.on("dialog", async function (d) { dialogs.push(d.message()); if (dialogAnswer) await d.accept(); else await d.dismiss(); });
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
  assert.deepStrictEqual(s.players.map(function (p) { return p.name; }), ["阿明", "小花", ""]);   // 空名字存 ""，不隨語言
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
      if (q === 0 && k === 2) assert.ok((await page.textContent(".ce-handoff")).indexOf("玩家 3") >= 0, "空名字要顯示「玩家 3」");
      if (q === 0 && k === 0) {   // 交接畫面中途切 ja 再切回 zh：不報錯、仍看不到選項
        await page.evaluate(function () { window.I18N.setLang("ja"); });
        await page.evaluate(function () { window.I18N.setLang("zh"); });
        assert.strictEqual(await page.locator("[data-ce-choice]").count(), 0, "切語言後交接畫面仍不可顯示選項");
        assert.strictEqual(await page.locator("#ce-btn-my-turn").count(), 1);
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

  // 題庫不足：只選「中文用語」、30 題（最大題數；zhword 組數要少於它） → 開局前就提示，開局後第 1 題也提示
  await page.evaluate(function () { localStorage.removeItem("pritest-chie-seen"); });
  await tap('[data-ce-mode="diff"]'); await tap('[data-ce-count="30"]');
  for (var c of ["food", "daily", "nature", "jaword"]) await tap('[data-ce-cat="' + c + '"]');   // 只留 zhword
  var av = await page.evaluate(function () { return window.PriTestChieCore.available({ mode: "diff", cats: ["zhword"] }); });
  assert.ok(av < 30, "zhword 題組數應少於 30（超過就換一個較少的類別或改這段測試）");
  var setupNote = await page.textContent(".ce-notice");
  assert.ok(setupNote.indexOf(String(av)) >= 0, "設定畫面要顯示可出題數 " + av + "：" + setupNote);
  await tap("#ce-btn-start");
  assert.strictEqual((await ses()).refs.length, av);
  assert.strictEqual(await page.locator(".ce-play .ce-notice").count(), 1, "第 1 題畫面要有題庫不足提示");
  await page.evaluate(function () { window.I18N.setLang("ja"); });
  assert.ok((await page.textContent(".ce-play .ce-notice")).indexOf(String(av)) >= 0, "切語言後提示仍在");
  await page.evaluate(function () { window.I18N.setLang("zh"); });
  await tap("#ce-btn-begin-answer");
  assert.strictEqual(await page.locator(".ce-notice").count(), 0, "開始作答後提示消失");

  // 結束這局要先確認：取消 → 仍在對局；確定 → 回設定
  dialogs = []; dialogAnswer = false;
  await tap("#ce-btn-quit");
  assert.strictEqual(dialogs.length, 1, "要跳出確認");
  assert.notStrictEqual(await page.evaluate(function () { return window.PriTestChie._debugSession(); }), null, "取消後不可結束");
  dialogAnswer = true;
  await tap("#ce-btn-quit");
  assert.strictEqual(dialogs.length, 2);
  assert.strictEqual(await page.evaluate(function () { return window.PriTestChie._debugSession(); }), null, "確定後回到設定");
  assert.strictEqual(await page.locator("#ce-btn-start").count(), 1);

  assert.deepStrictEqual(errors, []);
  await browser.close();
  console.log("ok - chie ui 流程");
})().catch(function (e) { console.error(e); process.exit(1); });
