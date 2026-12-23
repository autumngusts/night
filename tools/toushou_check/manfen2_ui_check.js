// ============================================================================
// toushou 滿分男 規則 2 Playwright 整局檢查（單機傳遞，375px 寬）。三局同時跑：
//   base ：預設的基礎版，4 人（zh）
//   guess：猜平均，3 人（ja），小數輸入（半形、逗號、全形）與錯誤處理
//   all  ：全部擴張，4 人（en），下注保密、籌碼明細守恆
// 前置：py -3 generate.py；py -3 -m http.server 8941 --directory dist
// 執行：node tools/toushou_check/manfen2_ui_check.js
// 規則依據：docs/superpowers/specs/2026-12-23-toushou-manfen-v2-design.md
// 備註：會重繪的元素一律用 dispatchEvent（不用 page.click）；隨機結果的期望值由 state 推算。
// ============================================================================
"use strict";
var path = require("path");
var assert = require("assert");
var chromium = require(require.resolve("playwright", { paths: [path.join(__dirname, "..", "midnight_check")] })).chromium;

var BASE = process.env.TOUSHOU_BASE || "http://localhost:8941/toushou/index.html";
var errors = [];

function st(page) { return page.evaluate(function () { return window.PriTestToushou._debugState(); }); }
async function click(page, sel) { await page.dispatchEvent(sel, "click"); await page.waitForTimeout(30); }
async function noHScroll(page, label) {
  var w = await page.evaluate(function () { return document.documentElement.scrollWidth; });
  assert.ok(w <= 375, label + ": horizontal scroll (scrollWidth=" + w + ")");
}
// 缺漏的 i18n 鍵會原樣顯示成 ts_…
async function noRawKeys(page, label) {
  var txt = await page.evaluate(function () { return document.getElementById("ts-app").textContent; });
  assert.ok(!/ts_[a-z0-9]+_/.test(txt), label + ": raw key " + (/ts_[a-z0-9_]+/.exec(txt) || [])[0]);
}
async function openPage(browser, lang) {
  var page = await browser.newPage({ viewport: { width: 375, height: 800 } });
  page.on("dialog", function (d) { d.accept(); });
  page.on("pageerror", function (e) { errors.push(String(e)); });
  await page.goto(BASE);
  await page.evaluate(function (l) { localStorage.clear(); localStorage.setItem("pritest-lang", l); }, lang);
  await page.reload();
  await page.selectOption("#ts-game-mode", "manfen");
  return page;
}
async function setPlayers(page, n) {
  await page.fill("#ts-player-count", String(n));
  await page.dispatchEvent("#ts-player-count", "change");
}
// 結算前：目標數字與公開演出資料不能出現在畫面上
async function noGoalLeak(page, label) {
  assert.strictEqual(await page.locator("#ts-m2-goal").count(), 0, label + ": goal panel visible");
  assert.strictEqual(await page.locator("[data-show]").count(), 0, label + ": reveal data in DOM");
  await secretsStayHidden(page, label);
}
// 只改 state 的秘密值再重繪，畫面必須完全相同。視角：共用裝置（遮蔽畫面）＋每位玩家自己的裝置（打開後的內容）。
// 本人看得到的秘密要排除：爆料者的目標數字、自己的評分與押注、帶風向者本人的身分。
async function secretsStayHidden(page, label) {
  if (!(await st(page)).current) return;
  var leaks = await page.evaluate(function () {
    var raw = localStorage.getItem("pritest-toushou-state"), cur = JSON.parse(raw), out = [];
    function el(tag, a, kids) {
      var n = document.createElement(tag);
      Object.keys(a || {}).forEach(function (k) {
        if (k === "text") n.textContent = a[k];
        else if (k.indexOf("on") !== 0 && a[k] !== null && a[k] !== undefined && a[k] !== false) n.setAttribute(k, a[k]);
      });
      (kids || []).forEach(function (c) { if (c !== null && c !== undefined) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
      return n;
    }
    function html(state, viewer) {
      function player(id) { return state.players.filter(function (p) { return p.id === id; })[0]; }
      return window.PriTestToushouManfen2UI.render({
        state: function () { return state; }, ui: {}, el: el, t: window.I18N.t, P: function (x) { return x; },
        lt: function (o) { return window.PriTestToushouData.text(o, window.I18N.getLang()); }, stage: function () { return el("div"); },
        owns: function (id) { return !viewer || id === viewer; },
        masked: function (id, content) { return viewer ? content() : el("div", { text: "mask " + id }); },
        waiting: function (x) { return el("p", { text: x }); }, errorLine: function () { return el("p"); },
        hostButton: function (id) { return el("button", { id: id }); }, playerName: function (id) { return player(id).name; },
        playerOf: player, currentTarget: function () { return state.targets[state.targetIndex]; }
      }).innerHTML;
    }
    [null].concat(cur.players.map(function (p) { return p.id; })).forEach(function (viewer) {
      function test(what, change) {
        var other = JSON.parse(raw);
        if (change(other.current, other) !== false && html(cur, viewer) !== html(other, viewer)) out.push((viewer || "shared") + ":" + what);
      }
      // 全民公審會公開區間，所以在同一段內改
      test("goal", function (c) { if (viewer === c.blamerId) return false; c.goal = Math.floor((c.goal - 1) / 3) * 3 + c.goal % 3 + 1; });
      test("wind", function (c, s) {
        if (viewer && c.windHolder === viewer) return false;
        var next = s.players.filter(function (p) { return p.id !== viewer && p.id !== c.blamerId; })[0];
        c.windHolder = c.windHolder ? null : next.id;
      });
      test("ratings", function (c) {
        Object.keys(c.ratings).forEach(function (id) { if (id !== viewer && !c.revealed[id]) c.ratings[id] = c.ratings[id] % 9 + 1; });
      });
      test("bets", function (c, s) {
        s.players.forEach(function (p) {
          if (!c.bets[p.id] || p.id === viewer) return;
          c.bets[p.id].predict = c.bets[p.id].predict === 10 ? 20 : 10;
          if (s.config.ext.chips) { c.bets[p.id].amount += 1; p.chips -= 1; }
        });
      });
    });
    return out;
  });
  assert.deepStrictEqual(leaks, [], label + ": secrets visible");
}
async function expose(page) {
  await click(page, "#ts-btn-start-betting");
  await noGoalLeak(page, "expose mask");
  await click(page, "#ts-btn-reveal");
  var s = await st(page);
  assert.strictEqual((await page.textContent(".ts-m2-goal-n")).trim(), String(s.current.goal));
  await noHScroll(page, "expose");
  await page.fill("#ts-news-text", "test flaw");
  await click(page, "#ts-btn-release");
  assert.ok((await page.textContent("#ts-mf-sentence")).indexOf("test flaw") >= 0);
}
async function rateAll(page) {
  var s = await st(page);
  for (var n = 0; s.phase === "mf_rate"; n++) {
    await noGoalLeak(page, "rate mask");
    await click(page, "#ts-btn-reveal");
    await noGoalLeak(page, "rate");
    assert.strictEqual(await page.locator(".ts-m2-rate").count(), 9);
    assert.ok(await page.locator("#ts-btn-m2-rate").isDisabled(), "confirm needs a pick");
    var ok = await page.$$eval(".ts-m2-rate:not([disabled])", function (b) { return b.map(function (x) { return x.dataset.value; }); });
    // 先選第一個再改選，確認鎖定的是最後選的
    await click(page, '.ts-m2-rate[data-value="' + ok[0] + '"]');
    var v = ok[(n * 3 + 1) % ok.length];
    await click(page, '.ts-m2-rate[data-value="' + v + '"]');
    assert.strictEqual(await page.locator('.ts-m2-rate[aria-pressed="true"]').count(), 1);
    var before = Object.keys(s.current.ratings).length;
    await click(page, "#ts-btn-m2-rate");
    s = await st(page);
    var r = s.current ? s.current.ratings : s.lastSettlement.ratings;
    assert.strictEqual(Object.keys(r).length, before + 1);
    assert.strictEqual(r[Object.keys(r)[before]], Number(v));
  }
}
async function checkSettle(page, label) {
  var s = await st(page);
  var h = s.lastSettlement;
  assert.strictEqual(s.phase, "settle", label);
  assert.strictEqual((await page.textContent("#ts-m2-pct")).trim(), h.pct + "%");
  assert.strictEqual((await page.textContent("#ts-m2-avg")).trim(), (h.avg10 / 10).toFixed(1));
  assert.strictEqual((await page.textContent("#ts-m2-goal-value")).trim(), String(h.goal));
  assert.strictEqual(await page.locator(".ts-m2-bar").count(), s.players.length - 1);
  await noHScroll(page, label + " settle");
  await noRawKeys(page, label + " settle");
  return s;
}
async function checkFinal(page, label, rounds) {
  assert.strictEqual((await st(page)).phase, "final");
  assert.strictEqual(await page.locator(".ts-m2-review").count(), rounds);
  await page.evaluate(function () { document.querySelectorAll("details").forEach(function (d) { d.open = true; }); });
  var dup = await page.evaluate(function () {
    var seen = {}, d = [];
    document.querySelectorAll("[id]").forEach(function (n) { if (seen[n.id]) d.push(n.id); seen[n.id] = 1; });
    return d;
  });
  assert.deepStrictEqual(dup, [], label + ": duplicate ids");
  await noHScroll(page, label + " final");
  await noRawKeys(page, label + " final");
}

async function baseGame(browser) {
  var page = await openPage(browser, "zh");
  // 預設就是基礎版，沒有籌碼欄位
  assert.strictEqual(await page.getAttribute('[data-preset="base"]', "aria-pressed"), "true");
  for (var id of ["#ts-chips-same", "#ts-min-bet", "#ts-missions", "#ts-sector", "#ts-delta-mode"]) {
    assert.strictEqual(await page.locator(id).count(), 0, id + " hidden");
  }
  // 擴張的前提會自動補上／一起關閉
  await page.evaluate(function () { document.querySelectorAll("details").forEach(function (d) { d.open = true; }); });
  await page.waitForTimeout(50);
  await noHScroll(page, "setup, all open");
  await noRawKeys(page, "setup");
  await click(page, "#ts-m2-ext-mind");
  assert.ok(await page.isChecked("#ts-m2-ext-chips") && await page.isChecked("#ts-m2-ext-guess"));
  assert.strictEqual(await page.locator("#ts-min-bet").count(), 1);
  assert.ok(await page.evaluate(function () { return document.querySelector('[data-fold="help"]').open; }), "help stays open after re-render");
  await click(page, "#ts-m2-ext-guess");
  assert.ok(!(await page.isChecked("#ts-m2-ext-chips")) && !(await page.isChecked("#ts-m2-ext-mind")));

  await click(page, "#ts-btn-start");
  var blamers = [];
  for (var r = 0; r < 4; r++) {
    await expose(page);
    if (r === 0) { // 重新整理後回到同一階段，仍然遮蔽
      await page.reload();
      await page.waitForSelector("#ts-mask");
      assert.strictEqual((await st(page)).phase, "mf_rate");
    }
    await rateAll(page);
    var s = await checkSettle(page, "base r" + r);
    assert.strictEqual(await page.locator(".ts-m2-card").count(), 0, "no individual results in base game");
    assert.strictEqual(await page.locator("#ts-m2-strip").count(), 0);
    blamers.push(s.lastSettlement.blamerId);
    await click(page, "#ts-btn-next-target");
  }
  assert.deepStrictEqual(blamers.sort(), ["p0", "p1", "p2", "p3"]);
  await checkFinal(page, "base", 4);
  assert.strictEqual(await page.locator("#ts-m2-standings").count(), 0, "base game has no ranking");
}

async function guessGame(browser) {
  var page = await openPage(browser, "ja");
  await click(page, '[data-preset="guess"]');
  await setPlayers(page, 2);
  await click(page, "#ts-btn-start");
  assert.strictEqual(await st(page), null, "2 players cannot guess");
  assert.ok((await page.textContent("#ts-setup-error")).trim().length > 0);
  await setPlayers(page, 3);
  await click(page, "#ts-btn-start");
  var inputs = ["4.7", "3,5", "６．２", "5", "8.9", "1.0"], want = [47, 35, 62, 50, 89, 10], k = 0;
  for (var r = 0; r < 3; r++) {
    await expose(page);
    await rateAll(page);
    while ((await st(page)).phase === "bet") {
      await noGoalLeak(page, "guess");
      await click(page, "#ts-btn-reveal");
      var s = await st(page);
      var pid = s.current.bettors.filter(function (id) { return !s.current.bets[id]; })[0];
      if (k === 0) {
        for (var bad of ["9.1", "0.9", "4.75", "abc", ""]) {
          await page.fill("#ts-bet-predict", bad);
          await click(page, "#ts-btn-confirm-bet");
          assert.ok((await page.textContent("#ts-game-error")).trim().length > 0, "rejects " + bad);
        }
        await page.fill("#ts-bet-predict", "8.9");
        await click(page, ".ts-m2-nudge >> nth=2"); // +0.1
        await click(page, ".ts-m2-nudge >> nth=3"); // +1 → 上限 9.0
        assert.strictEqual(await page.inputValue("#ts-bet-predict"), "9.0");
      }
      await page.fill("#ts-bet-predict", inputs[k]);
      await click(page, "#ts-btn-confirm-bet");
      s = await st(page);
      var bets = s.current ? s.current.bets : s.lastSettlement.bets;
      assert.strictEqual(bets[pid].predict, want[k], "input " + inputs[k]);
      k++;
    }
    s = await checkSettle(page, "guess r" + r);
    assert.strictEqual(await page.locator(".ts-m2-card").count(), 3);
    await click(page, "#ts-btn-next-target");
  }
  assert.strictEqual(k, 6);
  s = await st(page);
  s.players.forEach(function (p) {
    assert.strictEqual(p.points, s.history.reduce(function (n, h) { return n + h.points[p.id]; }, 0));
  });
  await checkFinal(page, "guess", 3);
  assert.strictEqual(await page.locator("#ts-m2-standings li").count(), 3);
  // 同設定再玩一局：規則與擴張不變，分數歸零
  await click(page, "#ts-btn-replay");
  s = await st(page);
  assert.ok(s.config.rules === 2 && s.config.ext.guess && s.players.every(function (p) { return p.points === 0; }));
}

async function allGame(browser) {
  var page = await openPage(browser, "en");
  await click(page, '[data-preset="all"]');
  await click(page, "#ts-btn-start");
  await page.waitForSelector(".ts-stage-on", { timeout: 15000 });
  var bank = 0;
  for (var r = 0; r < 4 && (await st(page)).phase !== "final"; r++) {
    await expose(page);
    await rateAll(page);
    var s = await st(page);
    assert.strictEqual(s.phase, "mf_mind");
    await noRawKeys(page, "mind");
    await noGoalLeak(page, "mind");
    if (r === 0) {
      var tos = await page.$$eval("#ts-mf-req-to option", function (o) { return o.map(function (x) { return x.value; }); });
      assert.ok(tos.indexOf(s.current.blamerId) < 0, "exposer cannot be asked");
      await click(page, "#ts-btn-mf-request");
      await click(page, "#ts-btn-mf-refuse");
      await click(page, "#ts-btn-mf-drop");
      assert.ok((await st(page)).current.mindPot > 0);
    }
    await click(page, "#ts-btn-mf-end-mind");
    var strip = await page.textContent("#ts-m2-strip");
    var before = (await st(page)).players.map(function (p) { return p.chips; });
    while ((await st(page)).phase === "bet") {
      assert.strictEqual(await page.textContent("#ts-m2-strip"), strip, "bets must not show in the standings strip");
      await noGoalLeak(page, "bet");
      await click(page, "#ts-btn-reveal");
      s = await st(page);
      var pid = s.current.bettors.filter(function (id) { return !s.current.bets[id]; })[0];
      var isBlamer = pid === s.current.blamerId;
      assert.strictEqual(await page.locator("#ts-bet-predict").count(), isBlamer ? 0 : 1);
      if (!isBlamer) await page.fill("#ts-bet-predict", ["4.7", "5.3", "6.1", "3.9"][Number(pid.slice(1))]);
      var chips = s.players.filter(function (p) { return p.id === pid; })[0].chips;
      await page.fill("#ts-bet-amount", String(Math.min(chips, 100 + 50 * Number(pid.slice(1)))));
      await click(page, "#ts-btn-confirm-bet");
    }
    s = await checkSettle(page, "all r" + r);
    bank += s.lastSettlement.bonus;
    if (await page.locator(".ts-stage-on").count()) {
      var show = await page.evaluate(function () { return window.PriTestToushou3DManfen._state(); });
      assert.ok(show && show.bars === 3 && show.pct === s.lastSettlement.pct, "3D reveal matches the settlement");
    }
    assert.strictEqual(s.players.reduce(function (n, p) { return n + p.chips; }, 0), 4000 + bank, "chips conserved r" + r);
    // 畫面上的合計＝實際籌碼變化（心理戰付出在下注前已扣，所以要加回比較基準）
    var h = s.lastSettlement;
    for (var i = 0; i < 4; i++) {
      var card = page.locator('.ts-m2-card[data-player="p' + i + '"]');
      if (!(await card.count())) continue;
      assert.strictEqual(Number(await card.getAttribute("data-total")), s.players[i].chips - before[i] - (h.mindPaid["p" + i] || 0), "card total p" + i);
    }
    await click(page, "#ts-btn-next-target");
  }
  await checkFinal(page, "all", (await st(page)).history.length);

  // 只剩 1 人有籌碼：按鈕直接說整局結算，並說明原因
  await page.evaluate(function () {
    var C = window.PriTestToushouCore, s = C.newGame({ mode: "manfen", rules: 2, ext: { chips: true }, minBet: 100, seed: 5,
      players: [1, 2, 3].map(function (n) { return { name: "P" + n, chips: 100 }; }), targets: window.PriTestToushouManfen.pickTargets(["mf_man"], [], 3, 5) });
    s = C.reduce(s, { type: "startBetting" });
    s = C.reduce(s, { type: "mfExpose", playerId: s.current.blamerId, cardId: null, text: "x" });
    window.PriTestToushouManfen2.pendingRaters(s).forEach(function (id) { s = C.reduce(s, { type: "mfRate", playerId: id, value: 5 }); });
    s.current.goal = 5;
    var i = 0;
    s.current.bettors.slice().forEach(function (id) { s = C.reduce(s, { type: "placeBet", playerId: id, amount: 100, predict: 60 + 10 * i++ }); });
    s.players.forEach(function (p, k) { p.chips = k ? 0 : 300; });
    localStorage.setItem("pritest-toushou-state", JSON.stringify(s));
  });
  await page.reload();
  await page.waitForSelector("#ts-m2-early");
  assert.strictEqual((await page.textContent("#ts-btn-next-target")).trim(), await page.evaluate(function () { return window.I18N.t("ts_btn_to_final"); }));
  await click(page, "#ts-btn-next-target");
  assert.strictEqual((await st(page)).phase, "final");
}

(async function main() {
  var browser = await chromium.launch();
  try {
    await Promise.all([baseGame(browser), guessGame(browser), allGame(browser)]);
    assert.deepStrictEqual(errors, [], "page errors: " + errors.join("\n"));
    console.log("manfen2_ui_check passed");
  } finally {
    await browser.close();
  }
})().catch(function (e) { console.error(e, errors); process.exit(1); });
