// 少女藥師的獨語（yakushi）畫面教學檢查：每一步都有文字、圈到的東西看得到、說明框不超出視窗也不蓋住目標、看過不再出現、可重看。
// 前置：py -3 generate.py ； py -3 -m http.server 8974 --directory dist
// 執行：node tools/yakushi_check/guide_check.js（YAKUSHI_SHOTS=資料夾 會存截圖）
"use strict";
var path = require("path"), assert = require("assert");
var chromium = require(require.resolve("playwright", { paths: [path.join(__dirname, "..", "midnight_check")] })).chromium;
var BASE = (process.env.YAKUSHI_ROOT || "http://localhost:8974/") + "yakushi/index.html", SHOTS = process.env.YAKUSHI_SHOTS;
var SIZES = [["phone", 375, 800], ["desk", 1280, 800], ["land", 740, 360]];

async function walk(browser, name, w, h) {
  var page = await browser.newPage({ viewport: { width: w, height: h } }), errors = [], covered = [];
  await page.addInitScript(function () {   // 只關掉幕間，教學照常
    try { localStorage.setItem("pritest-pay-unlocked", "1"); } catch (e) {}
    Object.defineProperty(window, "PriTestYakushiScenes", { configurable: true, set: function (v) {
      v.take = function () { return { scene: null, gives: [], missed: 0 }; };
      Object.defineProperty(window, "PriTestYakushiScenes", { value: v, configurable: true, writable: true });
    } });
  });
  page.on("pageerror", function (e) { errors.push(String(e)); });
  page.on("console", function (m) { if (m.type() === "error") errors.push(m.text()); });
  async function tap(sel) { await page.dispatchEvent(sel, "click"); }
  async function has(sel) { return (await page.locator(sel).count()) > 0; }
  async function tips() { return page.evaluate(function () { return Object.assign({}, window.PriTestYakushi._debugState().tips); }); }
  async function skipStory() { while (await has("#ys-story-skip")) await tap("#ys-story-skip"); }
  // 走完一個主題的教學，回傳步驟文字
  async function coach(id) {
    assert.strictEqual(await page.locator("#ys-coach").count(), 1, name + "：" + id + " 的教學沒有出現");
    var n = 0, texts = [];
    for (;;) {
      var g = await page.evaluate(function () {
        function r(id) { var q = document.getElementById(id).getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom }; }
        return { ring: r("ys-coach-ring"), box: r("ys-coach-box"), text: document.getElementById("ys-coach-text").textContent, title: document.getElementById("ys-coach-title").textContent,
          W: innerWidth, H: innerHeight, focus: document.activeElement.id };
      });
      n++; texts.push(g.text);
      assert.ok(g.text.length > 5 && g.text.indexOf("ys_") < 0 && g.title.indexOf("ys_") < 0, name + "：" + id + " 第 " + n + " 步沒有文字：" + g.text);
      assert.ok(g.box.l >= 0 && g.box.t >= 0 && g.box.r <= g.W && g.box.b <= g.H, name + "：" + id + " 第 " + n + " 步的說明框超出視窗");
      assert.ok(g.ring.r - g.ring.l > 8 && g.ring.b - g.ring.t > 8, name + "：" + id + " 第 " + n + " 步沒有圈到東西");
      var ox = Math.min(g.ring.r, g.box.r) - Math.max(g.ring.l, g.box.l), oy = Math.min(g.ring.b, g.box.b) - Math.max(g.ring.t, g.box.t);
      if (ox > 0 && oy > 0) covered.push(id + n + ":" + Math.round(100 * ox * oy / ((g.ring.r - g.ring.l) * (g.ring.b - g.ring.t))) + "%");
      assert.strictEqual(g.focus, "ys-coach-next", "焦點要在「下一步」");
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + "-" + id + "-" + n + ".png") });
      var last = !(await has("#ys-coach-skip"));
      await tap("#ys-coach-next");
      if (last) break;
    }
    assert.strictEqual(await has("#ys-coach"), false, id + " 看完要收掉");
    assert.strictEqual((await tips())[id], true, id + " 看完要記住");
    return texts;
  }

  await page.goto(BASE);
  await page.evaluate(function () { localStorage.removeItem("pritest-yakushi-save"); });
  await page.reload();
  assert.strictEqual(await has("#ys-coach"), false, "標題沒有教學");
  await tap("#ys-open-guide");
  assert.strictEqual(await page.locator(".ys-guide-topic").count(), 13, "玩法要列出全部主題");
  assert.strictEqual(await has("#ys-guide-replay"), false, "標題沒有可以圈的東西");
  assert.ok((await page.textContent("#ys-sheet-body")).indexOf("ys_") < 0, "玩法有缺字串");
  await tap("#ys-sheet-close");
  await tap("#ys-open-day");
  assert.ok((await coach("day")).length >= 6, "地圖的教學要完整");
  await tap('[data-ys-npc]'); await coach("npc"); await tap("#ys-npc-close");
  assert.strictEqual(await has("#ys-coach"), false, "看過的不再出現");
  await tap('[data-ys-mplace="dorm"]'); await tap("#ys-place-case"); await skipStory();
  var hours = await page.textContent("#ys-hours");
  assert.ok((await coach("inv")).length >= 7, "調查的教學要包含移動、鑑定、整理推理");
  assert.strictEqual(await page.textContent("#ys-hours"), hours, "教學不花時辰");
  await page.evaluate(function () { window.PriTestYakushi._debugRun().hours = 60; });
  await tap("#ys-open-lab");
  assert.strictEqual(await has("#ys-coach"), false, "還沒有證物時不教鑑定");
  await tap('[data-ys-lab="remedy"]'); await coach("remedy");
  await tap("#ys-lab-close");
  await tap('[data-ys-spot="d_sick"]'); await skipStory();
  await tap('[data-ys-spot="d_xiaoman"]'); await skipStory();
  await tap("#ys-open-notes"); await coach("notes");
  await tap('[data-ys-q="q_stew"]'); await tap('[data-ys-q-card="tes_xiaoman"]'); await tap('[data-ys-q-card="sym_numb"]'); await tap("#ys-q-submit"); await skipStory();
  await tap("#ys-notes-close");
  await tap('[data-ys-place="kitchen"]'); await skipStory();
  await tap('[data-ys-spot="k_pot"]'); await skipStory();
  await tap('[data-ys-spot="k_cook"]'); await skipStory(); await coach("press");
  await tap("#ys-open-lab"); await tap('[data-ys-lab="identify"]'); await coach("identify");
  await tap('[data-ys-lab="test"]');
  var before = await page.evaluate(function () { var r = window.PriTestYakushi._debugRun(); return [r.hours, r.stamina, Object.keys(r.tested).length]; });
  await coach("test");
  await page.keyboard.press("Enter"); await page.keyboard.down("Enter"); await page.keyboard.down("Enter"); await page.keyboard.up("Enter");
  assert.deepStrictEqual(await page.evaluate(function () { var r = window.PriTestYakushi._debugRun(); return [r.hours, r.stamina, Object.keys(r.tested).length]; }), before, "關掉教學後連按 Enter 不能試到藥");
  await tap("#ys-lab-close");
  // 重看：從「玩法」再圈一次
  await tap("#ys-open-guide");
  assert.ok(await has("#ys-guide-replay")); await tap("#ys-guide-replay");
  assert.strictEqual(await has("#ys-sheet"), false); await coach("inv");
  // 重新整理後仍然記得
  await page.reload(); await tap('[data-ys-case="case0"]'); await skipStory();
  assert.strictEqual(await has("#ys-coach"), false, "重新整理後不再出現");
  // 推理板 → 指認（直接改 run 的階段）
  await page.evaluate(function () { var r = window.PriTestYakushi._debugRun(), d = window.PriTestYakushiCore.getCase("case0");
    ["who", "what", "how", "why"].forEach(function (k) { if (r.cards.indexOf(d.solution[k]) < 0) r.cards.push(d.solution[k]); }); (d.puzzles || []).forEach(function (q) { r.solved[q.id] = true; }); });
  await tap("#ys-to-board"); if (await has("#ys-ask-yes")) await tap("#ys-ask-yes"); await skipStory();
  await coach("board");
  await page.evaluate(function () { var r = window.PriTestYakushi._debugRun(), d = window.PriTestYakushiCore.getCase("case0"); ["who", "what", "how", "why"].forEach(function (k) { r.board[k] = d.solution[k]; }); });
  await tap("#ys-submit"); await skipStory();
  await coach("accuse");
  assert.deepStrictEqual(errors, []);
  await page.close();
  return covered;
}

// 出宮、調製：要有許可與藥材的日子，直接改存檔狀態。再加：Enter 連按不會做到真的動作、直橫轉向後圈對地方
async function extra(browser) {
  var page = await browser.newPage({ viewport: { width: 740, height: 375 }, hasTouch: true, isMobile: true });
  await page.addInitScript(function () {
    try { localStorage.setItem("pritest-pay-unlocked", "1"); } catch (e) {}
    Element.prototype.requestFullscreen = Element.prototype.webkitRequestFullscreen = undefined;   // 和 iPhone 一樣只有 CSS 全畫面
    Object.defineProperty(window, "PriTestYakushiScenes", { configurable: true, set: function (v) {
      v.take = function () { return { scene: null, gives: [], missed: 0 }; };
      Object.defineProperty(window, "PriTestYakushiScenes", { value: v, configurable: true, writable: true });
    } });
  });
  async function tap(sel) { await page.dispatchEvent(sel, "click"); }
  async function topic(want) {
    assert.strictEqual(await page.locator("#ys-coach").count(), 1, want + " 的教學沒有出現");
    while (await page.locator("#ys-coach-skip").count()) await tap("#ys-coach-next");
    await tap("#ys-coach-next");
    assert.strictEqual(await page.evaluate(function (w) { return window.PriTestYakushi._debugState().tips[w]; }, want), true, want);
  }
  await page.goto(BASE); await tap("#ys-open-day");
  while ((await page.textContent("#ys-coach-text")).indexOf("休息") < 0) await tap("#ys-coach-next");
  await page.setViewportSize({ width: 375, height: 740 }); await page.waitForTimeout(500);
  var gap = await page.evaluate(function () { return Math.abs(document.getElementById("ys-coach-ring").getBoundingClientRect().top + 4 - document.getElementById("ys-rest").getBoundingClientRect().top); });
  assert.ok(gap < 3, "轉回直向後圈的位置差了 " + gap + "px");
  await topic("day");
  await tap("[data-ys-npc]");
  for (var i = 0; i < 5; i++) await page.keyboard.press("Enter");
  assert.strictEqual(await page.locator("#ys-coach").count(), 0);
  assert.strictEqual(await page.evaluate(function () { return window.PriTestYakushi._debugState().time; }), 0, "連按 Enter 不能接觸到人");
  await tap("#ys-npc-close");
  var at = await page.evaluate(function () {   // 找一個能出宮、能調製的時候
    var s = window.PriTestYakushi._debugState(), C = window.PriTestYakushiCore, M = window.PriTestYakushiMap, I = window.PriTestYakushiItems;
    var gate = "", brew = "";
    M.getWorld().places.forEach(function (p) { var f = p.facilities || []; if (f.indexOf("gate") >= 0) gate = p.id; if (f.indexOf("brew") >= 0 && !brew) brew = p.id; });
    s.passes = 2; s.satchel = { gancao: 1, bohe: 1 };
    C.CASE_ORDER.forEach(function (id) { s.cases[id] = { cleared: true }; });
    for (var d = 0; d < 200; d++) { s.time = d * 12; if (M.canGoOut(s, gate).ok && I.canBrew(s, brew).ok) return { gate: gate, brew: brew }; }
    return null;
  });
  assert.ok(at, "找不到能出宮的日子");
  await page.evaluate(function () {   // 小事件第一次出現
    var s = window.PriTestYakushi._debugState(), E = window.PriTestYakushiEvents, M = window.PriTestYakushiMap, t0 = s.time;
    for (var t = 12; t < 600; t += 3) { s.time = t; if (E.marks(s).some(function (m) { return M.areaOf(m.place) === M.homeArea(); })) break; }
    window._t0 = t0;
  });
  await tap("#ys-day-close"); await tap("#ys-open-day"); await topic("event");
  await page.evaluate(function () { window.PriTestYakushi._debugState().time = window._t0; });
  await tap("#ys-day-close"); await tap("#ys-open-day");
  if (await page.locator("#ys-coach").count()) await tap("#ys-coach-next");
  await tap('[data-ys-mplace="' + at.brew + '"]'); await tap("#ys-place-brew"); await topic("brew"); await tap("#ys-brew-close");
  if (!(await page.locator("#ys-place-out").count())) await tap('[data-ys-mplace="' + at.gate + '"]');
  await tap("#ys-place-out"); await topic("pano");
  await page.close();
}

async function saves(browser) {
  var page = await browser.newPage({ viewport: { width: 375, height: 800 } });
  await page.addInitScript(function () { try { localStorage.setItem("pritest-pay-unlocked", "1"); } catch (e) {} });
  await page.goto(BASE);
  var r = await page.evaluate(function () {
    var C = window.PriTestYakushiCore, G = window.PriTestYakushiGuide, old = C.newSave(); delete old.tips;
    var cleared = JSON.parse(JSON.stringify(old)); cleared.cases.case0 = { cleared: true };
    var bad = JSON.parse(JSON.stringify(old)); bad.tips = { day: "x", inv: true };
    return { fresh: G.due(C.normalizeSave(old), "day"), cleared: G.due(C.normalizeSave(cleared), "day"), bad: C.normalizeSave(bad).tips };
  });
  assert.deepStrictEqual(r, { fresh: true, cleared: false, bad: { inv: true } }, "舊存檔：序章通關過就不再教");
  async function tap(sel) { await page.dispatchEvent(sel, "click"); }
  // 不再顯示 → 之後的畫面都不出現；在「玩法」可以再打開
  await page.evaluate(function () { localStorage.removeItem("pritest-yakushi-save"); }); await page.reload();
  await tap("#ys-open-day"); while (await page.locator("#ys-story-skip").count()) await tap("#ys-story-skip");
  assert.strictEqual(await page.locator("#ys-coach").count(), 1, "幕間播完後要出現地圖的教學");
  await page.keyboard.press("Tab"); await page.keyboard.press("Tab"); await page.keyboard.press("Tab");
  assert.strictEqual(await page.evaluate(function () { return document.activeElement.id; }), "ys-coach-next", "Tab 只在說明框裡繞");
  await tap("#ys-coach-off"); await tap("[data-ys-npc]");
  assert.strictEqual(await page.locator("#ys-coach").count(), 0, "選了不再顯示就不出現");
  await tap("#ys-open-guide"); await tap("#ys-guide-auto"); await tap("#ys-sheet-close"); await tap("#ys-npc-close");
  assert.strictEqual(await page.locator("#ys-coach").count(), 1, "重新打開後又會出現");
  await page.keyboard.press("Escape");
  assert.strictEqual(await page.locator("#ys-coach").count(), 0, "Esc 收掉");
  await page.close();
}

(async function () {
  var browser = await chromium.launch();
  try {
    var out = [];   // 一個一個跑：同時開好幾頁，python 的 http.server 會拒絕連線
    for (var k = 0; k < SIZES.length; k++) out.push(await walk(browser, SIZES[k][0], SIZES[k][1], SIZES[k][2]));
    await extra(browser);
    await saves(browser);
    SIZES.forEach(function (s, i) { console.log(s[0] + " 說明框與目標重疊：" + (out[i].join(" ") || "無")); });
    console.log("guide_check OK");
  } finally { await browser.close(); }
})().catch(function (e) { console.error(e); process.exit(1); });
