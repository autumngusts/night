// 少女藥師的獨語（yakushi）：從新存檔照提示把序章～案 6 玩到結案（2026-12-28）。
// 用預設設定（方格線、探索圓點都不顯示），調查點一律用滑鼠真的點畫面座標，確認看不到記號也點得到、案 6 能結案、圖都讀得到。
// 前置：py -3 generate.py ； py -3 -m http.server 8974 --directory dist
// 執行：node tools/yakushi_check/play_check.js（YAKUSHI_SHOT=資料夾 會存每個場所的截圖）
"use strict";
var path = require("path"), assert = require("assert");
var chromium = require(require.resolve("playwright", { paths: [path.join(__dirname, "..", "midnight_check")] })).chromium;
var BASE = (process.env.YAKUSHI_ROOT || "http://localhost:8974/") + "yakushi/index.html", SHOT = process.env.YAKUSHI_SHOT;
var SIZES = [["desk", { width: 1280, height: 800 }], ["phone", { width: 375, height: 800 }], ["land", { width: 740, height: 360 }]];

async function play(browser, name, vp) {
  var page = await browser.newPage({ viewport: vp }), errors = [], arts = {}, shots = {};
  page.setDefaultTimeout(8000);
  await page.addInitScript(function () { localStorage.setItem("pritest-pay-unlocked", "1"); localStorage.setItem("pritest-yakushi-bgm", "off"); });
  page.on("pageerror", function (e) { errors.push(String(e)); });
  page.on("requestfailed", function (r) { var f = (r.failure() || {}).errorText || ""; if (f.indexOf("ABORTED") < 0) errors.push("讀取失敗 " + r.url() + " " + f); });   // python 的 http.server 忙不過來時會拒絕連線
  page.on("console", function (m) { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", function (r) { var m = /images\/yakushi\/(.+)\.webp/.exec(r.url()); if (m) { arts[m[1]] = true; if (r.status() >= 400) errors.push("缺圖 " + m[1]); } });
  async function count(s) { return page.locator(s).count(); }
  async function tap(s) { await page.dispatchEvent(s, "click"); }
  async function skip() {
    for (var i = 0; i < 80; i++) {
      if (await count("#ys-coach-off")) await tap("#ys-coach-off");
      else if (await count("#ys-story-skip")) await tap("#ys-story-skip");
      else return;
    }
    assert.fail("劇情跳不完");
  }
  async function next() { return page.evaluate(function () { var A = window.PriTestYakushi; return JSON.parse(JSON.stringify(window.PriTestYakushiHint.next(A._debugState(), A._debugRun()))); }); }
  // 真的用滑鼠點調查點的中心；被別的東西蓋住就失敗
  async function hit(id) {
    if (await count("#ys-spot-close")) await tap("#ys-spot-close");
    if (await count("#ys-coach-off")) await tap("#ys-coach-off");
    var p = await page.evaluate(function (id) {
      var b = document.querySelector('[data-ys-spot="' + id + '"]'); b.scrollIntoView({ block: "center" });
      var r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, e = document.elementFromPoint(x, y), h = e && e.closest("[data-ys-spot]");
      return { x: x, y: y, on: h ? h.getAttribute("data-ys-spot") : e && (e.id || e.className), seen: b.innerText.trim() };
    }, id);
    assert.strictEqual(p.on, id, name + "：" + id + " 被蓋住");
    assert.strictEqual(p.seen, "", name + "：" + id + " 不該有文字");
    await page.mouse.click(p.x, p.y);
  }
  async function toInv() {
    await skip();
    for (var s of ["#ys-lab-close", "#ys-notes-close"]) if (await count(s)) { await tap(s); await skip(); }
  }
  await page.goto(BASE);
  var order = await page.evaluate(function () { return window.PriTestYakushiCore.CASE_ORDER; }), ratings = [];
  for (var id of order) {
    await tap("#ys-open-day"); await skip();
    var place = null;
    for (var d = 0; d < 60 && !place; d++) {   // 睡到劇情日
      place = await page.evaluate(function () { var m = window.PriTestYakushiMap.storyMark(window.PriTestYakushi._debugState()); return m && m.place; });
      if (!place) { await tap("#ys-sleep"); await skip(); if (await count("#ys-ask-yes")) { await tap("#ys-ask-yes"); await skip(); } }
    }
    assert.ok(place, id + " 的劇情日沒有到");
    await tap('[data-ys-mplace="' + place + '"]'); await tap("#ys-place-case"); await skip();
    assert.strictEqual(await page.evaluate(function () { return window.PriTestYakushi._debugRun().caseId; }), id);
    for (var g = 0; !(await count("#ys-rating")); g++) {
      assert.ok(g < 150, id + " 提示繞圈");
      var st = await next(); assert.ok(st, id + " 沒有下一步");
      if (["spot", "press", "test", "identify", "patient", "puzzle", "board", "wait"].indexOf(st.type) >= 0) await toInv();
      if (st.type === "spot" || st.type === "press") {
        if (await page.evaluate(function () { return window.PriTestYakushi._debugRun().place; }) !== st.place) { await tap('[data-ys-place="' + st.place + '"]'); await skip(); }
        if (SHOT && !shots[st.place + id]) { shots[st.place + id] = 1; await page.waitForTimeout(150); await page.screenshot({ path: path.join(SHOT, name + "_" + id + "_" + st.place + ".png") }); }
        await hit(st.spot);
        if (st.type === "press") { await skip(); await tap('[data-ys-press="' + st.card + '"]'); }
      } else if (st.type === "puzzle") {
        await tap("#ys-open-notes"); await skip(); await tap('[data-ys-q="' + st.puzzle + '"]');
        for (var c of st.answer) await tap('[data-ys-q-card="' + c + '"]');
        await tap("#ys-q-submit");
      } else if (st.type === "test" || st.type === "identify") {
        await tap("#ys-open-lab"); await skip(); await tap('[data-ys-lab="' + st.type + '"]'); await skip(); await tap('[data-ys-evidence="' + st.evidence + '"]');
        if (st.type === "test") await tap('[data-ys-test="' + st.method + '"]'); else { await tap('[data-ys-herb="' + st.herb + '"]'); await tap("#ys-identify-confirm"); }
      } else if (st.type === "patient") {
        await tap("#ys-open-lab"); await skip(); await tap('[data-ys-lab="remedy"]'); await skip();
        if (await count('[data-ys-patient="' + st.patient + '"]')) await tap('[data-ys-patient="' + st.patient + '"]');
        for (var m of st.remedy) await tap('[data-ys-med="' + m + '"]');
        await tap("#ys-remedy-give");
      } else if (st.type === "board") { await tap("#ys-to-board"); if (await count("#ys-ask-yes")) await tap("#ys-ask-yes"); }
      else if (st.type === "slot") { await tap('[data-ys-board-card="' + st.card + '"]'); await tap('[data-ys-slot="' + st.slot + '"]'); }
      else if (st.type === "submit") await tap("#ys-submit");
      else if (st.type === "present") await tap('[data-ys-present="' + st.card + '"]');
      else if (st.type === "wait") { await tap("#ys-back-title"); await skip(); await tap("#ys-rest"); await skip(); await tap('[data-ys-mplace="' + place + '"]'); await tap("#ys-place-case"); }
      else assert.fail("沒處理的提示 " + st.type);
      await skip();
    }
    ratings.push(id + "=" + (await page.textContent("#ys-rating")).trim());
    assert.strictEqual(await page.evaluate(function (id) { return window.PriTestYakushi._debugState().cases[id].cleared; }, id), true, id + " 要結案");
    await page.reload();
  }
  assert.deepStrictEqual(errors, []);
  await page.close();
  console.log("ok - " + name + "：" + ratings.join("　"));
}
// 每一案、每個場所、每個調查點都用滑鼠點一次（線索全給、時辰給滿）：都點得到、問話時人物有立繪、圖都讀得到
async function every(browser, name, vp) {
  var page = await browser.newPage({ viewport: vp }), errors = [], arts = {}, n = 0;
  page.setDefaultTimeout(8000);
  await page.addInitScript(require("./no_scenes.js"));
  await page.addInitScript(function () { localStorage.setItem("pritest-pay-unlocked", "1"); localStorage.setItem("pritest-yakushi-bgm", "off"); });
  page.on("pageerror", function (e) { errors.push(String(e)); });
  page.on("requestfailed", function (r) { var f = (r.failure() || {}).errorText || ""; if (f.indexOf("ABORTED") < 0) errors.push("讀取失敗 " + r.url() + " " + f); });   // python 的 http.server 忙不過來時會拒絕連線
  page.on("response", function (r) { var m = /images\/yakushi\/(.+)\.webp/.exec(r.url()); if (m) { arts[m[1]] = true; if (r.status() >= 400) errors.push("缺圖 " + m[1]); } });
  async function tap(s) { await page.dispatchEvent(s, "click"); }
  async function count(s) { return page.locator(s).count(); }
  async function skip() { for (var i = 0; i < 40 && await count("#ys-story-skip"); i++) await tap("#ys-story-skip"); }
  await page.goto(BASE);
  await page.evaluate(function () {
    var s = JSON.parse(JSON.stringify(window.PriTestYakushi._debugState())), C = window.PriTestYakushiCore;
    C.CASE_ORDER.forEach(function (id) { s.cases[id] = { cleared: true, paid: true }; }); s.unlocked = C.CASE_ORDER.slice(); s.tips = { all: true };
    localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
  });
  await page.reload();
  // gar_guard（案 4 的更夫）是沒有名字的路人，劇本沒有宣告人物，本來就沒有立繪
  var defs = await page.evaluate(function () { var C = window.PriTestYakushiCore; return C.CASE_ORDER.map(function (id) { var d = C.getCase(id); return { id: id, places: d.places.map(function (p) { return { id: p.id, spots: p.spots.map(function (x) { return { id: x.id, kind: x.kind }; }) }; }) }; }); });
  for (var def of defs) {
    await page.reload(); await tap('[data-ys-case="' + def.id + '"]');
    if (def.id === "case6") for (var k = 0; k < 80 && await count("#ys-story-next"); k++) await tap("#ys-story-next");   // 案 6 的開場一句一句看：許女史只在開場、結尾出現
    await skip();
    await page.evaluate(function (id) {
      var r = window.PriTestYakushi._debugRun(), d = window.PriTestYakushiCore.getCase(id);
      d.places.forEach(function (p) { p.spots.forEach(function (x) { (x.requires || []).concat(x.gives || []).forEach(function (c) { if (r.cards.indexOf(c) < 0) r.cards.push(c); }); }); });
    }, def.id);
    if (def.id === "case6") {   // 圖上的東西對到哪個調查點（圖的 %）：框對歪了，中心點得到也沒用
      var off = await page.evaluate(function () {
        var want = { seal_room: [[86, 65, "sr_box"], [86, 81, "sr_hidden"], [45, 73, "sr_paste"], [55, 76, "sr_teacup"], [15, 75, "sr_docs"]], xu_room: [[30, 43, "xr_chest"], [38, 42, "xr_tonic"], [70, 30, "xr_sleeve"]],
          inner_store: [[82, 83, "is_wax"], [92, 72, "is_wax"], [68, 84, "is_seal"]], west_gate: [[14, 73, "wg_log"], [24, 68, "wg_permits"], [55, 58, "wg_stone"]] }, bad = [];
        window.PriTestYakushiCore.getCase("case6").places.forEach(function (p) { (want[p.id] || []).forEach(function (w) {
          var hit = p.spots.filter(function (s) { var q = s.pos; return w[0] >= q[0] && w[0] <= q[0] + q[2] && w[1] >= q[1] && w[1] <= q[1] + q[3]; }).map(function (s) { return s.id; });
          if (hit.join() !== w[2]) bad.push(w.join(" ") + " → " + hit.join());
        }); });
        return bad;
      });
      if (off.length) errors.push("位置沒對準圖：" + off.join("；"));
    }
    for (var pl of def.places) {
      if (await page.evaluate(function () { return window.PriTestYakushi._debugRun().place; }) !== pl.id) { await tap('[data-ys-place="' + pl.id + '"]'); await skip(); }
      for (var sp of pl.spots) {
        await page.evaluate(function () { window.PriTestYakushi._debugRun().hours = 60; });
        if (await count("#ys-spot-close")) await tap("#ys-spot-close");
        var p = await page.evaluate(function (id) {
          var b = document.querySelector('[data-ys-spot="' + id + '"]'); if (!b || b.disabled) return { on: b ? "還鎖著" : "沒有" };
          b.scrollIntoView({ block: "center" });
          var r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, e = document.elementFromPoint(x, y), h = e && e.closest("[data-ys-spot]");
          return { x: x, y: y, on: h ? h.getAttribute("data-ys-spot") : e && (e.id || e.className) };
        }, sp.id);
        if (sp.kind === "talk") {   // 沒有圓點也看得到人：框裡要有小立繪，載得到、有大小
          var fig = await page.evaluate(async function (id) {
            var f = document.querySelector('[data-ys-spot="' + id + '"] .ys-hot-fig'); if (!f) return "沒有小立繪";
            for (var i = 0; i < 100 && !f.classList.contains("ys-ready"); i++) await new Promise(function (r) { setTimeout(r, 20); });
            var b = f.getBoundingClientRect(); return !f.classList.contains("ys-ready") ? "小立繪沒載好" : b.width < 15 || b.height < 20 ? "小立繪太小" : "";
          }, sp.id);
          if (fig) errors.push(def.id + "/" + sp.id + " " + fig);
        }
        if (p.on !== sp.id) { errors.push(def.id + "/" + sp.id + " 點不到：" + p.on); continue; }
        await page.mouse.click(p.x, p.y); await skip(); n++;
        if (!(await count("#ys-spot-text"))) errors.push(def.id + "/" + sp.id + " 沒有反應");
        if (sp.kind === "talk" && sp.id !== "gar_guard" && !(await count(".ys-stage-actor"))) errors.push(def.id + "/" + sp.id + " 沒有立繪");
        if (sp.kind === "talk" && (await count('[data-ys-spot="' + sp.id + '"] .ys-hot-fig')) !== (sp.id === "gar_guard" ? 1 : 0)) errors.push(def.id + "/" + sp.id + " 說話時的小立繪不對（有大立繪就不畫，更夫沒有大立繪所以留著）");
      }
    }
  }
  ["scenes/case6_seal_room", "scenes/case6_xu_room", "scenes/case6_office", "scenes/case6_inner_store", "scenes/case6_west_gate",
    "portraits/case6_xunushi", "portraits/case6_amo", "portraits/case6_hemama", "portraits/case6_caofuquan", "portraits/case6_xiaoluzi", "portraits/char_maomao_fest_suimo"].forEach(function (k) {
    if (!Object.keys(arts).some(function (a) { return a.indexOf(k) === 0; })) errors.push("沒有用到 " + k);
  });
  assert.deepStrictEqual(errors, [], name);
  await page.close(); console.log("ok - " + name + "：" + n + " 個調查點都點得到");
}
// 設定：預設都不顯示、打開後出現、重新載入仍記得、手機的文字清單跟著切換
async function settings(browser) {
  var page = await browser.newPage({ viewport: SIZES[1][1] });
  await page.addInitScript(require("./no_scenes.js"));
  await page.addInitScript(function () { localStorage.setItem("pritest-pay-unlocked", "1"); });
  async function tap(s) { await page.dispatchEvent(s, "click"); }
  async function look() {
    return page.evaluate(function () {
      function vis(s) { var e = document.querySelector(s); return !!e && e.getClientRects().length > 0; }
      var m = document.querySelector(".ys-mplace"), hot = document.querySelector(".ys-hot:not([disabled])");
      return { frame: m ? getComputedStyle(m).borderTopColor !== "rgba(0, 0, 0, 0)" : null, name: vis(".ys-mplace-name"), mark: vis(".ys-hot-mark"), list: vis(".ys-spots-narrow"), aria: hot && hot.getAttribute("aria-hidden") };
    });
  }
  await page.goto(BASE); await tap("#ys-open-day");
  assert.deepStrictEqual(await look(), { frame: false, name: true, mark: false, list: false, aria: null });
  await tap("#ys-corner-set"); await tap("#ys-set-grid"); await tap("#ys-set-spots");
  assert.strictEqual(await page.getAttribute("#ys-set-grid", "aria-pressed"), "true");
  assert.ok((await page.textContent("#ys-sheet")).indexOf("ys_") < 0, "設定缺字串");
  await tap("#ys-sheet-close"); assert.strictEqual((await look()).frame, true);
  await page.reload(); await tap("#ys-open-day"); assert.strictEqual((await look()).frame, true, "要記住");
  await tap('[data-ys-mplace="dorm"]'); await tap("#ys-place-case");
  while (await page.locator("#ys-story-skip").count()) await tap("#ys-story-skip");
  var v = await look(); assert.deepStrictEqual([v.mark, v.list, v.aria], [true, true, "true"]);
  await tap("#ys-corner-set"); await tap("#ys-set-spots"); await tap("#ys-sheet-close");
  v = await look(); assert.deepStrictEqual([v.mark, v.list, v.aria], [false, false, null], "關掉立刻生效，按鈕留給讀屏軟體");
  await page.evaluate(function () { localStorage.setItem("pritest-yakushi-view", "壞掉"); }); await page.reload();
  await tap("#ys-open-day"); assert.strictEqual((await look()).frame, false, "壞掉的設定用預設");
  await page.close(); console.log("ok - 設定");
}
(async function () {
  var browser = await chromium.launch();
  try {
    await settings(browser);
    // 一次只開兩頁：開太多頁，python 的 http.server 會拒絕連線，圖或清單就會缺（2026-12-28）
    for (var s of SIZES) await Promise.all([play(browser, s[0], s[1]), every(browser, s[0], s[1])]);
    console.log("play_check OK");
  } finally { await browser.close(); }
})().catch(function (e) { console.error(e); process.exit(1); });
