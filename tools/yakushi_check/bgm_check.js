// 少女藥師的獨語（yakushi）背景音樂檢查：選曲、循環播放、開關。
// 前置：py -3 generate.py ； py -3 -m http.server 8974 --directory dist
// 執行：node tools/yakushi_check/bgm_check.js
"use strict";
var path = require("path"), assert = require("assert");
var chromium = require(require.resolve("playwright", { paths: [path.join(__dirname, "..", "midnight_check")] })).chromium;
var BASE = (process.env.YAKUSHI_ROOT || "http://localhost:8974/") + "yakushi/index.html";

(async function () {
  var browser = await chromium.launch();
  var page = await browser.newPage({ viewport: { width: 375, height: 800 } }), errors = [];
  await page.addInitScript(require("./no_scenes.js"));
  await page.addInitScript(function () { localStorage.setItem("pritest-pay-unlocked", "1"); });
  page.on("pageerror", function (e) { errors.push(String(e)); });
  page.on("console", function (m) { if (m.type() === "error") errors.push(m.text()); });
  async function tap(sel) { await page.dispatchEvent(sel, "click"); }
  async function dbg() { return page.evaluate(function () { return window.PriTestYakushiBgm._debug(); }); }
  async function playing(name) {
    await page.waitForFunction(function (n) { var d = window.PriTestYakushiBgm._debug(); return d.playing === n && d.ctx === "running"; }, name, { timeout: 15000 });
  }
  await page.goto(BASE);
  assert.strictEqual((await dbg()).ctx, null, "操作前不建立 AudioContext");
  assert.strictEqual((await dbg()).want, "jade", "標題播 jade");
  await page.mouse.click(5, 5);   // 真的點一下，瀏覽器才准出聲
  await playing("jade");

  // 每一案的選曲：登場有玄氏、且在宮中 → golden
  var picks = await page.evaluate(function () {
    var B = window.PriTestYakushiBgm, C = window.PriTestYakushiCore, o = {};
    ["case0", "case1", "case2", "case3", "case4", "case5", "case6"].forEach(function (id) {
      o[id] = B.pick(B.caseInPalace(id), C.getCase(id).cast.indexOf("xuanshi") >= 0);
    });
    return o;
  });
  assert.deepStrictEqual(picks, { case0: "golden", case1: "golden", case2: "jade", case3: "jade", case4: "golden", case5: "golden", case6: "golden" });

  await tap("#ys-open-day");
  assert.strictEqual((await dbg()).want, "jade", "沒有進行中案件的地圖播 jade");
  await tap('[data-ys-mplace="dorm"]'); await tap("#ys-place-case");
  await playing("golden");
  await tap("#ys-story-skip");
  while (await page.locator("#ys-story-skip").count()) await tap("#ys-story-skip");
  assert.strictEqual((await dbg()).want, "golden", "序章調查中播 golden");
  await tap("#ys-back-title");
  assert.strictEqual((await dbg()).want, "golden", "辦案途中回到內廷地圖仍播 golden");

  // 出宮後改播 jade，回宮再換回來
  var outside = await page.evaluate(function () {
    var M = window.PriTestYakushiMap, real = M.isOut, r;
    M.isOut = function () { return true; };
    document.getElementById("ys-open-satchel").click(); r = window.PriTestYakushiBgm._debug().want;
    M.isOut = real;
    document.getElementById("ys-satchel-close").click();
    return [r, window.PriTestYakushiBgm._debug().want];
  });
  assert.deepStrictEqual(outside, ["jade", "golden"]);
  // 同一瞬間連續換曲：音量不能超過平常
  var peak = await page.evaluate(async function () {
    var real = AudioParam.prototype.cancelScheduledValues, gains = [], B = window.PriTestYakushiBgm, top = 0;
    AudioParam.prototype.cancelScheduledValues = function (t) { gains.push(this); return real.call(this, t); };
    B.play("jade"); B.play("golden"); B.play("jade"); B.play("golden");
    for (var i = 0; i < 40; i++) { await new Promise(function (r) { setTimeout(r, 10); }); gains.forEach(function (g) { top = Math.max(top, g.value); }); }
    AudioParam.prototype.cancelScheduledValues = real;
    return top;
  });
  assert.ok(peak <= 0.31, "連續換曲時音量突然變大：" + peak);

  // 開關：關掉就停、重新載入仍記得；再開就繼續
  await tap("#ys-corner-set"); await tap("#ys-set-bgm");   // 2026-12-28：♪ 移到「設定」裡
  assert.strictEqual(await page.getAttribute("#ys-set-bgm", "aria-pressed"), "false");
  assert.strictEqual((await dbg()).playing, null);
  await page.reload();
  await page.mouse.click(5, 5);
  assert.strictEqual((await dbg()).ctx, null, "關掉音樂時不下載、不播放");
  await page.click("#ys-corner-set");
  assert.strictEqual(await page.getAttribute("#ys-set-bgm", "aria-pressed"), "false", "開關要記住");
  await page.click("#ys-set-bgm"); await page.click("#ys-sheet-close");
  await playing("jade");

  // 音檔：循環區間在檔案內，而且接縫兩邊是同一段聲音（整體偏移 0～50ms 都要成立）
  var seams = await page.evaluate(async function () {
    var B = window.PriTestYakushiBgm, ac = new AudioContext({ sampleRate: 44100 }), out = [];
    for (var k in B.TRACKS) {
      var tr = B.TRACKS[k], r = await fetch("../static/audio/yakushi/" + tr.file), buf = await ac.decodeAudioData(await r.arrayBuffer());
      var d = buf.getChannelData(0), s = Math.round(tr.start * 44100), L = Math.round(tr.len * 44100), xy = 0, xx = 0, yy = 0;
      for (var i = -2000; i < 4200; i++) { var x = d[s + i], y = d[s + L + i]; xy += x * y; xx += x * x; yy += y * y; }
      out.push({ k: k, fits: buf.duration >= tr.start + tr.len, corr: xy / Math.sqrt(xx * yy) });
    }
    return out;
  });
  console.log(seams);
  seams.forEach(function (s) { assert.ok(s.fits && s.corr > 0.97, "接縫不連續：" + s.k); });
  assert.deepStrictEqual(errors, []);
  if (process.env.SHOT) {
    await page.screenshot({ path: process.env.SHOT + "/title.png" });
    await tap("#ys-open-day"); await page.waitForTimeout(500); await page.screenshot({ path: process.env.SHOT + "/day.png" });
    await page.setViewportSize({ width: 740, height: 360 }); await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOT + "/land.png" });
  }
  await browser.close();
  console.log("bgm_check OK");
})().catch(function (e) { console.error(e); process.exit(1); });
