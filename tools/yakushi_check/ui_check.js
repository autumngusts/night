// 少女藥師的獨語（yakushi）Playwright 流程檢查。
// 前置：py -3 generate.py ； py -3 -m http.server 8974 --directory dist
// 執行：node tools/yakushi_check/ui_check.js
// 注意（CLAUDE.md §4.6）：畫面整個重繪，一律用 dispatchEvent。
"use strict";
var path = require("path"), assert = require("assert");
var chromium = require(require.resolve("playwright", { paths: [path.join(__dirname, "..", "midnight_check")] })).chromium;
var BASE = (process.env.YAKUSHI_ROOT || "http://localhost:8974/") + "yakushi/index.html";

(async function () {
  var browser = await chromium.launch();
  var page = await browser.newPage({ viewport: { width: 375, height: 800 } }), errors = [];
  await page.addInitScript(require("./no_scenes.js"));
  await page.addInitScript(function () { try { localStorage.setItem("pritest-pay-unlocked", "1"); } catch (e) {} });
  page.on("pageerror", function (e) { errors.push(String(e)); });
  page.on("console", function (m) { if (m.type() === "error") errors.push(m.text()); });
  page.on("dialog", function (d) { errors.push("不該出現瀏覽器對話框：" + d.message()); d.accept(); });   // 2026-12-22 起確認框畫在畫面內（#ys-ask）
  async function tap(sel) { await page.dispatchEvent(sel, "click"); }
  async function run() { return page.evaluate(function () { return JSON.parse(JSON.stringify(window.PriTestYakushi._debugRun())); }); }
  async function st() { return page.evaluate(function () { return JSON.parse(JSON.stringify(window.PriTestYakushi._debugState())); }); }
  function sumOf(o) { var n = 0; Object.keys(o || {}).forEach(function (k) { n += o[k]; }); return n; }

  await page.goto(BASE);
  await page.evaluate(function () { localStorage.removeItem("pritest-yakushi-save"); });
  await page.reload();
  assert.strictEqual(await page.locator('[data-ys-case="case1"]').isDisabled(), true);
  assert.ok((await page.textContent("#ys-clock")).indexOf("卷一「入宮」　第 1 日・早") >= 0, "標題要顯示日期");

  // 序章：劇情 → 調查
  // 預期值從劇本資料讀出（序章改寫時不用改測試，但觸發壞掉仍會失敗）
  // M3a：日曆模式的開局時辰＝期限天數 × 12（不是劇本的時辰）
  var def0 = await page.evaluate(function () {
    var C = window.PriTestYakushiCore, d = C.getCase("case0");
    return JSON.parse(JSON.stringify({ hours: C.caseDays("case0") * C.HOURS_PER_DAY, skits: d.skits || [] }));
  });
  // 日曆模式（重新）開始時的時辰：從現在起算期限天數（2026-12-22 改；舊規格從今天早上起算，午後開始會變少）
  async function worldHours(id) {
    return page.evaluate(function (id) {
      var C = window.PriTestYakushiCore;
      return C.caseDays(id) * C.HOURS_PER_DAY;
    }, id);
  }
  function skitTitle(type, ref, def) {
    var k = (def || def0).skits.filter(function (s) { return s.when.type === type && (ref == null || s.when.ref === ref); })[0];
    return k ? k.title : null;
  }
  async function expectSkit(type, ref, what, def) {
    var title = skitTitle(type, ref, def);
    if (!title) return false;
    assert.strictEqual(await page.locator("#ys-skit-title").count(), 1, what + "的小劇場沒有播出");
    assert.ok((await page.textContent("#ys-skit-title")).indexOf(title) >= 0, what + "的小劇場不對");
    await tap("#ys-story-skip");
    return true;
  }
  // M3b：沒通關的案件不能從標題開始，要從內廷地圖的地點開始
  assert.strictEqual(await page.locator('[data-ys-case="case0"]').isDisabled(), true, "沒通關的案件不能從標題開始");
  assert.ok((await page.textContent('[data-ys-case="case0"]')).indexOf("第 1 日") >= 0, "標題要寫案件在第幾日發生");
  // 2026-12-30：新存檔也指引從內廷開始，但序章不叫「下一章」
  var firstTxt = await page.textContent("#ys-next-chapter");
  assert.ok(firstTxt.indexOf("故事從內廷開始") >= 0 && firstTxt.indexOf("下一章") < 0, "新存檔的指引用詞：" + firstTxt);
  await tap("#ys-open-day");
  assert.strictEqual(await page.locator("#ys-scene.ys-map").count(), 1, "今日畫面要有內廷地圖");
  assert.strictEqual(await page.locator('[data-ys-mplace="dorm"] .ys-mark').count(), 1, "序章的地點要有「！」");
  assert.ok(await page.locator(".ys-walker").count() >= 1, "地圖上要有路人");
  // 人物：還沒認識顯示「？？？」；觀察不耗時間、同一時段只能一次
  var npc0 = await page.evaluate(function () { var p = window.PriTestYakushiMap.peopleAt(0)[0]; return p && p.id; });
  assert.ok(npc0, "第 1 日早上地圖上要有人");
  await tap('[data-ys-npc="' + npc0 + '"]');
  assert.ok((await page.textContent("#ys-npc-card")).indexOf("？？？") >= 0, "還沒認識的人顯示 ？？？");
  await tap("#ys-npc-observe");
  assert.strictEqual((await st()).time, 0, "觀察不耗時間");
  assert.strictEqual(await page.locator("#ys-npc-observe").isDisabled(), true, "同一時段只能觀察一次");
  assert.ok((await page.textContent("#ys-npc-note")).length > 0);
  await tap("#ys-npc-close");
  await tap('[data-ys-mplace="dorm"]');
  await tap("#ys-place-case");
  await tap("#ys-story-skip");
  await expectSkit("start", null, "「開場後」");
  var r = await run();
  assert.strictEqual(r.phase, "investigate"); assert.strictEqual(r.hours, def0.hours, "開局時辰要照日曆");
  assert.ok((await page.textContent("#ys-clock")).indexOf("第 1 日") >= 0, "調查畫面要顯示日期");
  assert.strictEqual(await page.locator("#ys-deadline").count(), 1, "日曆上的案件要顯示期限");
  // 之後的時辰斷言以 8 為起點（序章的時辰可以是 8～10）
  await page.evaluate(function () { window.PriTestYakushi._debugRun().hours = 8; });
  await tap('[data-ys-spot="d_sick"]');
  r = await run();
  assert.ok(r.cards.indexOf("sym_numb") >= 0); assert.strictEqual(r.hours, 7);
  assert.ok((await page.textContent("#ys-hours")).indexOf("7") >= 0);
  // M1：燉菜要先想通疑點 q_stew 才查得到；必要疑點沒解開不能自願進推理板
  assert.strictEqual(await page.locator('[data-ys-spot="k_pot"]').count(), 0, "還在宿舍");
  await tap('[data-ys-spot="d_xiaoman"]');
  await tap("#ys-to-board");
  r = await run();
  assert.strictEqual(r.phase, "investigate");
  assert.ok((await page.textContent("#ys-spot-text")).indexOf("疑點") >= 0, "應提示先整理疑點");
  assert.ok((await page.textContent("#ys-open-notes")).indexOf("1") >= 0);
  await tap("#ys-open-notes");
  await tap('[data-ys-q="q_stew"]');
  assert.strictEqual(await page.locator("#ys-q-submit").isDisabled(), true);
  await tap('[data-ys-q-card="tes_xiaoman"]'); await tap('[data-ys-q-card="sym_numb"]');
  await tap("#ys-q-submit");
  assert.ok((await page.textContent("#ys-story")).length > 0, "想通後播解開對白");
  await tap("#ys-story-skip");
  r = await run();
  assert.ok(r.cards.indexOf("inf_stew") >= 0); assert.strictEqual(r.hours, 6, "作答不花時辰");
  assert.ok((await page.textContent("#ys-notes-left")).indexOf("都想通") >= 0);
  await tap("#ys-notes-close");
  assert.strictEqual(await page.locator('#ys-cards [data-ys-card="inf_stew"]').count(), 1, "推論卡出現在手上");

  await tap('[data-ys-place="kitchen"]');
  await tap('[data-ys-spot="k_pot"]');             // 「查看 k_pot 前」的小劇場
  assert.ok((await page.textContent("#ys-skit-title")).indexOf("小滿跟來了") >= 0);
  await tap("#ys-story-skip");
  r = await run(); assert.ok(r.cards.indexOf("ev_tuber") >= 0);
  assert.ok((await page.textContent("#ys-spot-text")).indexOf("芋頭") >= 0, "小劇場播完顯示查看描述");
  await tap('[data-ys-spot="k_ledger"]');
  await tap('[data-ys-spot="k_eunuch"]');
  r = await run();
  assert.strictEqual(r.hours, 2); assert.ok(r.cards.indexOf("tes_eunuch") < 0, "問一次只會裝傻");
  // 追問：出示帳本 → 招認（時辰 0）
  assert.strictEqual(await page.locator("#ys-press").count(), 1);
  await tap('#ys-press [data-ys-press="ev_ledger"]');
  await tap("#ys-story-skip");
  r = await run();
  assert.ok(r.cards.indexOf("tes_eunuch") >= 0); assert.strictEqual(r.hours, 2);
  // 疑點答錯：顯示答錯台詞、不扣時辰；再答對
  await tap("#ys-open-notes");
  await tap('[data-ys-q="q_cheap"]');
  await tap('[data-ys-q-card="inf_stew"]'); await tap('[data-ys-q-card="ev_ledger"]');
  await tap("#ys-q-submit");
  var missText = await page.evaluate(function () {
    var q = window.PriTestYakushiCore.getCase("case0").puzzles.filter(function (x) { return x.id === "q_cheap"; })[0];
    return q.miss ? q.miss.text : "";
  });
  var fb = await page.textContent("#ys-q-feedback");
  assert.ok(missText && fb.indexOf(missText.replace(/^[（(]|[)）]$/g, "").slice(0, 6)) >= 0, "答錯要顯示劇本的答錯台詞：" + fb);
  // 答錯後：選的卡裡確定不是的劃叉、不能選；選對的那張維持原樣（2026-12-30）
  assert.strictEqual(await page.locator('.ys-q-crossed').count(), 1, "只劃叉一張");
  assert.ok((await page.textContent(".ys-q-crossed")).indexOf("✕") >= 0);
  assert.strictEqual(await page.locator('[data-ys-q-card="inf_stew"].ys-q-crossed').count(), 1, "inf_stew 劃叉，但仍可選");
  assert.strictEqual(await page.locator('[data-ys-q-card="ev_ledger"].ys-q-crossed').count(), 0, "選對的 ev_ledger 不劃叉");
  await tap('[data-ys-q-card="inf_stew"]');
  assert.strictEqual(await page.locator('[data-ys-q-card="inf_stew"].ys-selected').count(), 1, "劃叉的卡點得下去");
  await tap('[data-ys-q-card="inf_stew"]');
  assert.deepStrictEqual((await run()).qx.q_cheap, ["inf_stew"]);
  await tap('[data-ys-q-card="ev_ledger"]'); await tap('[data-ys-q-card="ev_tuber"]');
  await tap("#ys-q-submit");
  await tap("#ys-story-skip");
  r = await run();
  assert.ok(r.cards.indexOf("inf_not_taro") >= 0); assert.strictEqual(r.hours, 2);
  await tap("#ys-notes-close");

  // 重新整理後繼續
  await page.reload();
  await tap('[data-ys-case="case0"]');
  r = await run();
  assert.strictEqual(r.hours, 2); assert.strictEqual(r.place, "kitchen");
  assert.ok(r.solved.q_stew && r.skits.sk_gossip && r.pressed["k_eunuch|ev_ledger"], "M1 進度要存檔");
  // 後面的工作台流程以 3 個時辰為前提（M1 多了問小滿這一步）
  await page.evaluate(function () { window.PriTestYakushi._debugRun().hours = 3; });

  // ===== Task 11、12 接在這裡 =====
  // 工作台：試藥（細看）→ 反應卡；鑑定錯一次再改對；調藥錯一次再調對
  await tap("#ys-open-lab");
  await tap('[data-ys-lab="test"]');
  await tap('[data-ys-evidence="ev_tuber"]');
  await tap('[data-ys-test="look"]');
  r = await run();
  assert.ok(r.cards.indexOf("re_tuber_look") >= 0); assert.strictEqual(r.hours, 2);
  // 劇本若有「取得 re_tuber_look 後」的小劇場，一定要播出；播完回到工作台
  if (await expectSkit("card", "re_tuber_look", "「取得細看結果後」")) { await tap('[data-ys-lab="test"]'); await tap('[data-ys-evidence="ev_tuber"]'); }
  assert.ok((await page.textContent("#ys-test-result")).length > 0);

  await tap('[data-ys-lab="identify"]');
  await tap('[data-ys-evidence="ev_tuber"]');
  assert.strictEqual(await page.locator('[data-ys-herb="tiannanxing"]').count(), 0, "細看後天南星應被篩掉");
  await tap('[data-ys-tag="小型塊莖"]');              // 取消勾選這兩個 → 天南星回到候選
  await tap('[data-ys-tag="頂端凹陷莖痕"]');
  assert.strictEqual(await page.locator(".ys-lookalike").count(), 1, "同群組候選 ≥2 應顯示 ys_lookalike");
  assert.strictEqual(await page.locator("#ys-lab .ys-herb-fig").count(), 0, "鑑定前不能有藥材圖（會洩漏答案）");
  var figOk = "#ys-identified .ys-herb-mini:not(.ys-herb-dim) img";
  await tap('[data-ys-herb="tiannanxing"]');
  await tap("#ys-identify-confirm");
  r = await run();
  assert.strictEqual(r.identified.ev_tuber, "tiannanxing"); assert.strictEqual(r.hours, 1);
  assert.strictEqual(await page.locator(figOk).count(), 1, "鑑定錯也照樣顯示圖，看不出對錯");
  await tap('[data-ys-tag="小型塊莖"]');              // 勾回來（勾選狀態在換證物前會保留）
  await tap('[data-ys-tag="頂端凹陷莖痕"]');
  await tap('[data-ys-herb="banxia"]');
  await tap("#ys-identify-confirm");
  r = await run();
  assert.strictEqual(r.identified.ev_tuber, "banxia"); assert.strictEqual(r.hours, 1);
  assert.strictEqual(await page.locator(figOk).count(), 1, "鑑定對的顯示一樣");

  await tap('[data-ys-lab="remedy"]');
  await tap('[data-ys-patient="pt_roommate"]');
  await tap('[data-ys-med="shengjiang"]');
  assert.strictEqual(await page.locator("[data-ys-med] .ys-herb-mini:not(.ys-herb-dim) img").count(), await page.locator("[data-ys-med]").count(), "調藥的藥箱每味都有圖");
  await tap('[data-ys-med="gancao"]');
  await tap("#ys-remedy-give");
  r = await run();
  assert.strictEqual(r.patients.pt_roommate.cured, true);
  assert.ok(r.cards.indexOf("tes_roommate") >= 0);
  assert.strictEqual(r.hours, 1);

  // 最後一個時辰用在試藥：先看到結果，再顯示「時辰到了」，再進推理板
  await tap('[data-ys-lab="test"]');
  await tap('[data-ys-evidence="ev_tuber"]');
  await tap('[data-ys-test="heat"]');                 // 劇本沒寫、藥材資料也沒有 → 「沒有明顯的反應」
  r = await run();
  assert.strictEqual(r.hours, 0); assert.strictEqual(r.phase, "board");
  var lastLine = await page.textContent("#ys-story");
  assert.ok(lastLine.indexOf("時辰到") < 0 && lastLine.indexOf("沒有明顯的反應") >= 0, "最後一次試藥的結果被蓋掉：" + lastLine);
  await tap("#ys-story-next");
  assert.ok((await page.textContent("#ys-story")).indexOf("時辰到") >= 0);
  await tap("#ys-story-next");
  assert.ok(await expectSkit("board", null, "「推理前」"), "序章要有「推理前」的小劇場");
  assert.strictEqual(await page.locator("#ys-board").count(), 1);
  assert.strictEqual(await page.locator("#ys-board-short").count(), 0, "手上的卡夠用時不提示湊不齊");
  assert.strictEqual(await page.locator("#ys-board-back").count(), 0, "時辰用完不能回去調查");

  // M3a：日曆上的案件「回標題」先回到今日畫面；推理中不能休息
  await tap("#ys-back-title");
  assert.strictEqual(await page.locator("#ys-day").count(), 1, "日曆上的案件回到今日畫面");
  assert.ok((await page.textContent("#ys-day-case")).indexOf("回到推理") >= 0);
  assert.strictEqual(await page.locator("#ys-rest").isDisabled(), true, "推理中不能休息");
  await tap("#ys-day-close");

  // 圖鑑：2026-12-23 起基礎知識一開始就查得到（舊規格：沒見過的顯示剪影），親手驗過才有試藥紀錄
  await tap("#ys-open-book");
  await tap('[data-ys-cat="poison"]');
  var sil = await page.textContent('[data-ys-book-herb="gouwen"]');
  assert.ok(sil.indexOf("鉤吻") >= 0);
  await tap('[data-ys-book-herb="gouwen"]');
  var page0 = await page.textContent("#ys-book-detail");
  assert.ok(page0.indexOf("漏斗狀花冠") >= 0 && page0.indexOf("用途") >= 0, "沒見過也有特徵與用途");
  assert.strictEqual(await page.locator("#ys-book-tests").count(), 0, "還沒親手驗過");
  assert.ok(!/[a-z_]{3,}/.test(page0), "不可外露 id：" + page0);
  assert.ok((await page.textContent("#ys-app")).indexOf("非醫療建議") >= 0, "圖鑑要顯示免責聲明");
  await tap("#ys-sheet-close");
  await tap('[data-ys-case="case0"]');

  // 推理板：故意錯一次（2 格對）→ 改對 → 指認（錯一次）→ 結案（時辰已用完，直接回到推理板）
  r = await run();
  assert.strictEqual(r.phase, "board");
  async function put(card, slot) { await tap('[data-ys-board-card="' + card + '"]'); await tap('[data-ys-slot="' + slot + '"]'); }
  await put("p_eunuch", "who"); await put("herb:banxia", "what"); await put("ev_ledger", "how"); await put("tes_eunuch", "why");
  await tap("#ys-submit");
  assert.ok((await page.textContent("#ys-board-feedback")).indexOf("2") >= 0);
  await put("tes_eunuch", "how"); await put("ev_ledger", "why");
  await tap("#ys-submit");
  r = await run();
  assert.strictEqual(r.phase, "accuse");
  await tap('[data-ys-present="sym_numb"]');
  r = await run(); assert.strictEqual(r.trust, 2);
  assert.strictEqual(await page.locator("#ys-accuse .ys-q-crossed, #ys-accuse .ys-a-hit").count(), 0, "信任全失前不提示");
  // 信任全失過一次：之前出示錯的打 ✕（仍可選）、出示對的打 ○（2026-12-30 使用者指定）
  await tap('[data-ys-present="re_tuber_look"]');
  await tap('[data-ys-present="sym_numb"]'); await tap('[data-ys-present="tes_xiaoman"]');
  r = await run(); assert.strictEqual(r.accuseFails, 1); assert.strictEqual(r.accuseStep, 0);
  assert.ok((await page.textContent("#ys-accuse-reply")).indexOf("○") >= 0, "重來時說明 ✕／○");
  assert.strictEqual(await page.locator('#ys-accuse [data-ys-present="sym_numb"].ys-q-crossed').count(), 1, "第 1 輪出示錯的打 ✕");
  assert.strictEqual(await page.locator('#ys-accuse [data-ys-present="re_tuber_look"].ys-a-hit').count(), 1, "第 1 輪出示對的打 ○");
  assert.ok((await page.textContent('[data-ys-present="re_tuber_look"]')).indexOf("○") >= 0);
  await tap('[data-ys-present="re_tuber_look"]');
  assert.strictEqual(await page.locator('#ys-accuse [data-ys-present="sym_numb"].ys-q-crossed').count(), 1, "第 2 輪也錯過 sym_numb");
  assert.strictEqual(await page.locator('#ys-accuse [data-ys-present="tes_xiaoman"].ys-q-crossed').count(), 1);
  assert.strictEqual(await page.locator("#ys-accuse .ys-a-hit").count(), 0, "第 2 輪還沒出示對過");
  await tap('[data-ys-present="ev_ledger"]');
  await tap("#ys-story-skip");
  var s = await st();
  assert.strictEqual(s.cases.case0.cleared, true);
  assert.ok(s.unlocked.indexOf("case1") >= 0);
  assert.ok(s.monologues["case0:main"]);
  assert.ok((await page.textContent("#ys-rating")).length > 0);
  // 2026-12-22：劇情說的賞錢要進錢袋，結案畫面說一聲
  var pay0 = await page.evaluate(function () { return window.PriTestYakushiCore.getCase("case0").bounty; });
  assert.ok(pay0 > 0); assert.strictEqual(s.money, pay0, "賞錢進錢袋");
  assert.ok((await page.textContent("#ys-bounty")).indexOf(String(pay0)) >= 0);
  await tap("#ys-ending-back");
  assert.strictEqual(await page.locator('[data-ys-case="case1"]').isDisabled(), true, "已解鎖但沒通關的案件要從地圖開始");
  assert.ok((await page.textContent('[data-ys-case="case1"]')).indexOf("第 3 日") >= 0);
  // 2026-12-30：過完一章回主畫面，要明確指引下一章從「前往內廷」開始
  var nextTxt = await page.textContent("#ys-next-chapter");
  var t1 = await page.evaluate(function () { return window.PriTestYakushiCore.getCase("case1").title; });
  assert.ok(nextTxt.indexOf(t1) >= 0 && nextTxt.indexOf("前往內廷") >= 0, "主畫面要指引下一章：" + nextTxt);
  assert.strictEqual(await page.locator("#ys-open-day.ys-cta").count(), 1, "「前往內廷」要醒目");
  await tap("#ys-next-go");
  assert.strictEqual(await page.locator("#ys-scene.ys-map").count(), 1, "指引的按鈕要進內廷地圖");
  await tap("#ys-day-close");

  await tap("#ys-open-journal");
  assert.ok((await page.textContent("#ys-journal")).length > 10);
  await tap("#ys-journal-close");
  await tap("#ys-open-cast");
  assert.ok((await page.textContent("#ys-cast")).indexOf("卯卯") >= 0);
  await tap("#ys-cast-close");

  // 案 1：有深層格。期望值（時辰、小劇場、必要疑點、場所）從劇本讀出，案 1 改寫時不用改測試
  var def1 = await page.evaluate(function () {
    var d = window.PriTestYakushiCore.getCase("case1");
    var other = d.places.filter(function (p) { return p.id !== d.startPlace; })[0];
    var startPlace = d.places.filter(function (p) { return p.id === d.startPlace; })[0];
    var freeSpot = startPlace.spots.filter(function (s) { return !(s.requires && s.requires.length); })[0];
    return JSON.parse(JSON.stringify({ hours: window.PriTestYakushiCore.caseDays("case1") * window.PriTestYakushiCore.HOURS_PER_DAY,
      skits: d.skits || [], req: d.requiredPuzzles || [],
      other: other.id, start: d.startPlace, spot: freeSpot.id }));
  });
  async function enterCase1() {
    await tap("#ys-story-skip");
    await expectSkit("start", null, "案 1「開場後」", def1);
  }
  async function solveRequired1() {   // 必要疑點的作答流程由序章測過，這裡直接標成已解
    await page.evaluate(function (req) {
      var x = window.PriTestYakushi._debugRun();
      req.forEach(function (q) { x.solved[q] = true; });
    }, def1.req);
  }
  // M3b：案 1 的劇情日是第 3 日，睡到那天，到長樂宮開始
  await tap("#ys-open-day");
  // M3c：第 2 日早上，到浣衣局做日課
  while ((await st()).time < 12) await tap("#ys-sleep");
  assert.strictEqual((await st()).time % 12, 0, "停在早上");
  // 序章的餘韻：結案隔天早上在今日畫面播，獎勵這時候給
  assert.strictEqual(await page.locator("#ys-story").count(), 1, "隔天早上先播餘韻");
  await tap("#ys-story-skip");
  var sa = await st();
  assert.deepStrictEqual(sa.aftermath, []); assert.ok(sa.trust.xiaoman >= 1, "餘韻的信賴");
  assert.ok((await page.textContent("#ys-wallet")).indexOf("錢 " + sa.money + " 文") >= 0);
  await tap('[data-ys-mplace="laundry"]');
  var cq = await page.evaluate(function () {
    var s = window.PriTestYakushi._debugState(), q = window.PriTestYakushiChores.questionFor(s, "laundry");
    return { id: q.id, answer: q.answer, n: q.lines.length };
  });
  var tChore = (await st()).time;
  await tap("#ys-place-chore");
  if (cq.n) await tap("#ys-story-skip");            // 題目的演出
  assert.strictEqual(await page.locator("#ys-chore").count(), 1, "演出播完要進選擇畫面");
  // 答錯（第 1 個選項是正解就選第 2 個）：只有工錢、沒有獲得
  var wrong = cq.answer === 0 ? 1 : 0;
  await tap('[data-ys-chore-opt="' + wrong + '"]');
  await tap("#ys-story-skip");                       // 結果
  var sc = await st();
  assert.strictEqual(sc.time, tChore + 3, "日課耗 1 時段");
  assert.strictEqual(sc.chores.done[cq.id], 0, "答錯記 0");
  assert.strictEqual(sc.money, sa.money + 1, "答錯只有工錢 1 文");
  assert.strictEqual(sc.passes, sa.passes);
  assert.ok((await page.textContent("#ys-day")).indexOf("日課做完了") >= 0);
  assert.ok((await page.textContent("#ys-wallet")).indexOf("錢 " + sc.money + " 文") >= 0);
  await tap('[data-ys-mplace="laundry"]');
  assert.strictEqual(await page.locator("#ys-place-chore").count(), 0, "一天只能做一次");
  assert.ok((await page.textContent("#ys-place-chore-note")).length > 0);
  await tap("#ys-place-close");
  // 先不做：不耗時間（隔天早上用搬藥試）
  while ((await st()).time < 24) await tap("#ys-sleep");
  await tap('[data-ys-mplace="clinic"]');
  await tap("#ys-place-chore");
  var cn = await page.evaluate(function () { var s = window.PriTestYakushi._debugState(); return window.PriTestYakushiChores.questionFor(s, "carry").lines.length; });
  if (cn) await tap("#ys-story-skip");
  await tap("#ys-chore-back");
  assert.strictEqual((await st()).time, 24, "先不做不耗時間");
  assert.strictEqual(await page.locator("#ys-chore").count(), 0, "先不做了回到地圖");
  assert.strictEqual(await page.locator('[data-ys-mplace="changle"] .ys-mark').count(), 1, "案 1 的地點要有「！」");
  await tap('[data-ys-mplace="changle"]');
  await tap("#ys-place-case");
  await enterCase1();
  var s1 = await st();
  assert.strictEqual(s1.time, 2 * 12, "案 1 從第 3 日早上開始");
  assert.strictEqual((await run()).hours, def1.hours, "案 1 的開局時辰＝期限天數 × 12");
  await solveRequired1();
  await tap("#ys-to-board");
  assert.strictEqual(await page.locator("#ys-ask").count(), 1, "整理推理要先問");
  await tap("#ys-ask-no");
  assert.strictEqual((await run()).phase, "investigate", "按取消留在調查");
  await tap("#ys-to-board"); await tap("#ys-ask-yes");
  await expectSkit("board", null, "案 1「推理前」", def1);
  assert.strictEqual(await page.locator('[data-ys-slot="deep"]').count(), 1);

  // 自願進推理板、時辰有剩 → 可以回去調查
  assert.strictEqual(await page.locator("#ys-board-back").count(), 1);
  await tap("#ys-board-back");
  r = await run();
  assert.strictEqual(r.phase, "investigate"); assert.strictEqual(r.hours, def1.hours);
  assert.strictEqual(await page.locator("#ys-to-board").count(), 1);
  await tap('[data-ys-spot="' + def1.spot + '"]');
  r = await run(); assert.strictEqual(r.hours, def1.hours - 1); assert.ok(r.cards.length > 0);

  // 時辰用完但還缺關鍵線索、而且還查得到 → 先問要不要追加（評價會下降）；要 → 卯卯自言自語，追加時辰繼續調查（2026-12-30 使用者指定，每次用完都判斷）
  await page.evaluate(function () { var x = window.PriTestYakushi._debugRun(); x.hours = 1; });
  await tap('[data-ys-place="' + def1.other + '"]'); // 用掉最後一個時辰
  assert.ok((await page.textContent("#ys-ask-text")).indexOf("評價會下降") >= 0, "先問要不要追加");
  assert.strictEqual((await run()).extended || 0, 0, "還沒同意前不追加");
  await tap("#ys-ask-yes");
  assert.ok((await page.textContent("#ys-story")).indexOf("看得不夠仔細") >= 0, "卯卯的自言自語");
  await tap("#ys-story-next");
  r = await run(); assert.strictEqual(r.phase, "investigate"); assert.strictEqual(r.hours, 3); assert.strictEqual(r.extended, 1);
  assert.strictEqual(await page.locator('[data-ys-place="' + def1.other + '"], [data-ys-spot]').count() > 0, true, "回到調查畫面");
  await page.evaluate(function () { var x = window.PriTestYakushi._debugRun(); x.hours = 1; });
  await tap('[data-ys-place="' + def1.start + '"]');   // 再用完一次：再問一次；這次選「直接推理」
  assert.strictEqual(await page.locator("#ys-ask").count(), 1, "每次用完都重新判斷");
  await tap("#ys-ask-no");
  r = await run(); assert.strictEqual(r.phase, "board"); assert.strictEqual(r.extended, 1, "不要就不追加");
  assert.strictEqual(await page.locator("#ys-board").count(), 1, "不要就進推理板");
  assert.ok((await page.textContent("#ys-board-short")).indexOf("追加時辰") >= 0);
  await tap("#ys-extend");   // 推理板上改變主意
  await tap("#ys-ask-yes"); await tap("#ys-story-next");
  r = await run(); assert.strictEqual(r.phase, "investigate"); assert.strictEqual(r.extended, 2, "推理板上還能追加");

  // 卡住的推理板（時辰用完、缺的卡已經查不到）→ 重新調查此案
  await page.evaluate(function () { window.__ysRecover = window.PriTestYakushiHint.canRecover; window.PriTestYakushiHint.canRecover = function () { return false; }; });
  await page.evaluate(function () { var x = window.PriTestYakushi._debugRun(); x.hours = 1; });
  await tap('[data-ys-place="' + def1.other + '"]'); // 用掉最後一個時辰 → 時辰到了 → 推理板
  await tap("#ys-story-next");
  await page.evaluate(function () { window.PriTestYakushiHint.canRecover = window.__ysRecover; });
  r = await run(); assert.strictEqual(r.phase, "board"); assert.strictEqual(r.hours, 0);
  assert.strictEqual(await page.locator("#ys-board-back").count(), 0);
  assert.ok((await page.textContent("#ys-board-short")).indexOf("重新調查此案") >= 0, "時辰用完又缺關鍵的卡，要告訴玩家可以重新調查");
  await tap("#ys-restart"); await tap("#ys-ask-yes");
  await enterCase1();
  r = await run();
  assert.strictEqual(r.phase, "investigate"); assert.strictEqual(r.hours, await worldHours("case1"), "重新調查：期限從現在重新算");
  assert.deepStrictEqual(r.cards, []);
  assert.strictEqual(await page.locator("#ys-to-board").count(), 1);

  // 標題的「重新調查此案」：有進行中的 run 才出現；顯示「繼續」
  await tap('[data-ys-spot="' + def1.spot + '"]');
  // M3a：今日畫面。休息、睡覺會推日曆，也會扣進行中案件的時辰
  await tap("#ys-back-title");
  r = await run();
  assert.strictEqual(r.world, true); assert.strictEqual(r.phase, "investigate");
  var before = (await st()).time, hoursBefore = r.hours;
  assert.strictEqual(await page.locator("#ys-day").count(), 1, "日曆上的案件回到今日畫面");
  await tap("#ys-rest");
  var after = (await st()).time;
  assert.ok(after > before && after % 3 === 0, "休息到下一個時段");
  r = await run();
  assert.strictEqual(r.hours, hoursBefore - (after - before), "休息也扣案件時辰");
  assert.ok((await page.textContent("#ys-day")).indexOf("休息了一會兒") >= 0);
  await tap("#ys-sleep");
  assert.strictEqual((await st()).time % 12, 0, "睡到明天早上");
  // M3b：接觸耗 1 時段（也扣案件時辰）；第一次之後顯示名字
  var who1 = await page.evaluate(function () {
    var M = window.PriTestYakushiMap, s = window.PriTestYakushi._debugState();
    var p = M.peopleAt(s.time).filter(function (x) { return !M.known(s, x.id); })[0] || M.peopleAt(s.time)[0];
    return p.id;
  });
  var tBefore = (await st()).time, hBefore = (await run()).hours;
  await tap('[data-ys-npc="' + who1 + '"]');
  await tap("#ys-npc-contact");
  await tap("#ys-story-skip");
  assert.strictEqual((await st()).time, tBefore + 3, "接觸耗 1 時段");
  assert.strictEqual((await run()).hours, hBefore - 3, "接觸也扣案件時辰");
  assert.strictEqual((await st()).world.met[who1], true);
  assert.ok((await page.textContent("#ys-day")).indexOf("聊了一陣子") >= 0);
  // 跟上去：在頁面上替案 1 加一段【跟上去】（正式劇本還沒有），對象是現在地圖上的人
  var who2 = await page.evaluate(function () {
    var C = window.PriTestYakushiCore, M = window.PriTestYakushiMap, s = window.PriTestYakushi._debugState(), d = C.getCase("case1");
    var id = M.peopleAt(s.time)[0].id, card = Object.keys(d.cards)[0];
    d.follows = [{ id: "f_ui", title: "測試", npc: id, day: null, slots: [], requires: [], gives: [card], lines: [{ who: null, text: "悄悄跟了過去。" }] }];
    return id;
  });
  await tap("#ys-day-close"); await tap("#ys-open-day");      // 重畫地圖，讓「！」出現
  assert.strictEqual(await page.locator('[data-ys-npc="' + who2 + '"].ys-npc-alert').count(), 1, "可以跟上去的人要有「！」");
  await tap('[data-ys-npc="' + who2 + '"]');
  await tap("#ys-npc-follow");
  await tap("#ys-story-skip");
  r = await run();
  assert.strictEqual(r.followed.f_ui, true);
  var fCard = await page.evaluate(function () { return Object.keys(window.PriTestYakushiCore.getCase("case1").cards)[0]; });
  assert.ok(r.cards.indexOf(fCard) >= 0, "跟上去拿到的卡要進手上");
  assert.strictEqual((await st()).time, tBefore + 6, "接觸＋跟上去，共 2 時段");
  // 同一段只能跟一次：重新點同一個人，資訊卡上不能再有「跟上去」
  if (await page.locator('[data-ys-npc="' + who2 + '"]').count()) {
    await tap('[data-ys-npc="' + who2 + '"]');
    assert.strictEqual(await page.locator("#ys-npc-card").count(), 1);
    assert.strictEqual(await page.locator("#ys-npc-follow").count(), 0, "同一段只能跟一次");
    await tap("#ys-npc-close");
  }
  await tap("#ys-day-case");
  assert.strictEqual(await page.locator("#ys-to-board").count(), 1, "從今日畫面回到調查");
  await tap("#ys-back-title");
  await tap("#ys-day-close");
  assert.ok((await page.textContent('[data-ys-case="case1"]')).indexOf("繼續") >= 0);
  assert.strictEqual(await page.locator('[data-ys-restart="case0"]').count(), 0, "已結案的案件不該有重新調查");
  await page.evaluate(function () {   // 指認信任全失過：重新調查後 ✕／○ 保留到結案（2026-12-30），評價用的 accuseFails 不帶過去
    var K = "pritest-yakushi-save", x = JSON.parse(localStorage.getItem(K)), c1 = x.cases.case1.run;
    c1.accuseFails = 1; c1.amiss = { "0": ["zz_wrong"] }; c1.ahit = { "0": "zz_right" };
    localStorage.setItem(K, JSON.stringify(x));
  });
  await page.reload();
  await tap('[data-ys-restart="case1"]'); await tap("#ys-ask-yes");
  await enterCase1();
  r = await run();
  assert.strictEqual(r.phase, "investigate"); assert.strictEqual(r.hours, await worldHours("case1")); assert.deepStrictEqual(r.cards, []);
  assert.strictEqual(r.accuseLost, true); assert.strictEqual(r.accuseFails, 0);
  assert.deepStrictEqual(r.amiss, { "0": ["zz_wrong"] }); assert.deepStrictEqual(r.ahit, { "0": "zz_right" });
  await solveRequired1();
  await tap("#ys-to-board");
  assert.strictEqual(await page.locator("#ys-ask").count(), 1, "整理推理要先問");
  await tap("#ys-ask-no");
  assert.strictEqual((await run()).phase, "investigate", "按取消留在調查");
  await tap("#ys-to-board"); await tap("#ys-ask-yes");

  // 壞檔不可讓畫面整個空白
  await page.evaluate(function () {
    var s = JSON.parse(localStorage.getItem("pritest-yakushi-save"));
    s.cases.case1.run.cards = "x";
    localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
  });
  await page.reload();
  assert.strictEqual(await page.locator('[data-ys-case="case0"]').count(), 1);
  assert.strictEqual(await page.locator('[data-ys-case="case1"]').isDisabled(), true, "案 1 的壞 run 被丟棄；沒通關又沒有 run → 要從地圖開始");
  assert.ok((await page.textContent('[data-ys-case="case1"]')).indexOf("第 3 日") >= 0);

  // 案 4：一開始未解鎖；解鎖後開場 →「開場後」小劇場 → 追問時本案配角（【人物】宣告）的名字顯示成說話者
  assert.strictEqual(await page.locator('[data-ys-case="case4"]').isDisabled(), true, "案 4 一開始要鎖住");
  await page.evaluate(function () {
    var s = JSON.parse(localStorage.getItem("pritest-yakushi-save"));
    ["case1", "case2", "case3"].forEach(function (id) { s.cases[id] = { cleared: true, paid: true, after: true }; });   // paid／after：餘韻、賞錢給過了（不會先播補發的餘韻）
    ["case2", "case3", "case4"].forEach(function (id) { if (s.unlocked.indexOf(id) < 0) s.unlocked.push(id); });
    s.time = 20 * 12; s.active = null;
    localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
  });
  await page.reload();
  await tap("#ys-open-day");
  await tap('[data-ys-mplace="garden"]');
  await tap("#ys-place-case");
  await tap("#ys-story-skip");                       // 開場
  assert.ok((await page.textContent("#ys-skit-title")).indexOf("小劇場") >= 0, "案 4「開場後」的小劇場");
  await tap("#ys-story-skip");
  r = await run();
  assert.strictEqual(r.caseId, "case4"); assert.strictEqual(r.phase, "investigate");
  await tap('[data-ys-spot="pav_tea"]');
  await tap('[data-ys-spot="pav_qiuwen"]');
  await tap('#ys-press [data-ys-press="ev_tea"]');
  await tap("#ys-story-next");                       // 第 2 行是秋紋
  var who4 = await page.textContent("#ys-story .ys-who");
  assert.strictEqual(who4, "秋紋", "本案配角的名字要顯示成說話者，實際：" + who4);
  await tap("#ys-story-skip");
  // 沒寫「藥材」但有專屬【試藥】的證物（菊花茶）：試藥看得到、能試；鑑定看不到
  await tap("#ys-open-lab");
  await tap('[data-ys-lab="test"]');
  await tap('[data-ys-evidence="ev_tea"]');
  await tap('[data-ys-test="silver"]');
  r = await run();
  assert.ok(r.cards.indexOf("re_tea_silver") >= 0, "菊花茶的銀針結果卡要拿得到");
  await tap('[data-ys-lab="identify"]');
  assert.strictEqual(await page.locator('[data-ys-evidence="ev_tea"]').count(), 0, "沒有藥材的證物不能鑑定");

  // M4：支線。用完整的新存檔（Core.newSave）只改需要的欄位：第 2 日暮、認識小滿、有 2 文錢
  await page.evaluate(function () {
    var s = window.PriTestYakushiCore.newSave();
    s.time = 12 + 6; s.castSeen.xiaoman = true; s.money = 2;
    localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
  });
  await page.reload();
  await tap("#ys-open-day");
  assert.strictEqual(await page.locator('[data-ys-npc="xiaoman"].ys-npc-quest').count(), 1, "有可接的支線時人偶要有記號");
  await tap('[data-ys-npc="xiaoman"]');
  assert.strictEqual(await page.locator("#ys-npc-ask").count(), 1, "資訊卡要有請託鈕");
  await tap("#ys-npc-ask");
  await tap("#ys-story-skip");
  var sq = await st();
  assert.strictEqual(sq.quests.xiaoman_1, "open"); assert.strictEqual(sq.time, 21, "接下請託耗 1 時段");
  assert.ok((await page.textContent("#ys-day")).indexOf("接下了一件請託") >= 0);
  // 夜：小滿在宿舍睡覺，不在御花園 → 不能交；睡到第 3 日，休息兩次到暮
  await tap("#ys-sleep"); await tap("#ys-rest"); await tap("#ys-rest");
  assert.strictEqual((await st()).time, 24 + 6, "第 3 日暮");
  await tap('[data-ys-npc="xiaoman"]');
  assert.ok((await page.textContent("#ys-npc-quest")).indexOf("寄不出去的家書") >= 0, "進行中的支線要顯示提示");
  await tap("#ys-npc-deliver");
  await tap("#ys-story-skip");
  sq = await st();
  assert.strictEqual(sq.quests.xiaoman_1, "done"); assert.strictEqual(sq.money, 0, "付了 2 文"); assert.strictEqual(sq.trust.xiaoman, 1);
  // 人物圖鑑：信賴、進度、解鎖的頁面
  await tap("#ys-day-close"); await tap("#ys-open-cast");
  var castText = await page.textContent("#ys-cast");
  assert.ok(castText.indexOf("信賴 ●○○○○") >= 0, "人物圖鑑要顯示信賴");
  assert.ok(castText.indexOf("支線 1/3") >= 0, "人物圖鑑要顯示支線進度");
  assert.strictEqual(await page.locator('[data-ys-page="xiaoman_p2"]').count(), 1, "完成支線解鎖人物頁");
  assert.strictEqual(await page.locator('[data-ys-page="xiaoman_p3"]').count(), 0, "還沒解鎖的頁不顯示");

  // M5：採藥 → 調製 → 委託板 → 藥箱 → 圖鑑大全。第 1 日早上，藥箱有薄荷 1、甘草 2
  await page.evaluate(function () {
    var s = window.PriTestYakushiCore.newSave();
    s.time = 0; s.satchel = { bohe: 1, gancao: 2 };
    // 委託變多以後（2026-12-28）當天貼哪兩件不固定：其他的先記成做過，只留值夜的茶
    window.PriTestYakushiItems.requests().forEach(function (r) { if (r.id !== "rq_night_tea") s.requests[r.id] = 1; });
    localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
  });
  await page.reload();
  await tap("#ys-open-day");
  assert.ok((await page.textContent("#ys-open-satchel")).indexOf("3／12") >= 0, "今日畫面顯示藥箱個數");
  await tap('[data-ys-mplace="garden"]');
  await tap("#ys-place-gather");
  var s5 = await st();
  assert.strictEqual(s5.time, 3, "採藥耗 1 時段"); assert.strictEqual(sumOf(s5.satchel), 4, "採到 1 味放進藥箱");
  // 面板還開著（採藥後不關），直接看提示
  assert.ok((await page.textContent("#ys-place-gather-note")).indexOf("採過了") >= 0, "一天一次");
  await tap('[data-ys-mplace="dorm"]');
  await tap("#ys-place-brew");
  await tap('[data-ys-brew-herb="bohe"]'); await tap('[data-ys-brew-herb="gancao"]');
  await tap("#ys-brew-go");
  assert.ok((await page.textContent("#ys-brew-note")).indexOf("薄荷甘草茶") >= 0, "調出方劑");
  s5 = await st();
  assert.strictEqual(s5.satchel.fm_mint_tea, 1); assert.strictEqual(s5.formulas.fm_mint_tea, true); assert.strictEqual(s5.time, 6);
  await tap("#ys-brew-close");
  await tap('[data-ys-mplace="dorm"]');
  assert.strictEqual(await page.locator('[data-ys-req="rq_night_tea"]').count(), 1, "委託板要有值夜的茶");
  await tap('[data-ys-req="rq_night_tea"]');
  await tap("#ys-story-skip");
  s5 = await st();
  assert.strictEqual(s5.passes, 1, "委託獎勵：許可"); assert.strictEqual(s5.money, 2); assert.strictEqual(s5.requests.rq_night_tea, 1);
  assert.strictEqual(s5.satchel.fm_mint_tea, undefined, "方劑交出去了");
  await tap("#ys-open-satchel");
  var dropBefore = sumOf((await st()).satchel);
  await page.dispatchEvent('[data-ys-drop="gancao"]', "click");
  assert.strictEqual(sumOf((await st()).satchel), dropBefore - 1, "丟掉 1 個");
  await tap("#ys-satchel-close"); await tap("#ys-day-close");
  await tap("#ys-open-codex");
  await tap('[data-ys-codex-tab="formula"]');
  assert.strictEqual(await page.locator('[data-ys-formula="fm_mint_tea"]').count(), 1, "方劑冊記下調出的方劑");
  await tap('[data-ys-codex-tab="place"]');
  assert.strictEqual(await page.locator('[data-ys-codex-place="garden"]').count(), 1, "場所冊記下打開過的地點");
  assert.strictEqual(await page.locator('[data-ys-codex-place="spice"]').count(), 0);
  await tap('[data-ys-codex-tab="custom"]');
  assert.strictEqual(await page.locator('[data-ys-custom="cu_eyes_down"]').count(), 1, "風物冊：一開始就有的條目");
  await tap('[data-ys-codex-tab="poison"]');
  assert.ok(await page.locator("[data-ys-poison-group]").count() > 0, "毒物冊依群組列出");
  await tap("#ys-codex-close");
  // M5e：餘韻在到了日子後、進今日畫面時先播（示範用：在頁面上替序章補一段餘韻）
  await page.evaluate(function () {
    window.PriTestYakushiCore.getCase("case0").aftermath = { trust: [], lines: [{ who: null, text: "餘韻測試" }] };
    var s = window.PriTestYakushi._debugState();
    s.aftermath = [{ caseId: "case0", day: 1, gives: [{ who: "xiaoman", n: 1, total: 1 }] }];
  });
  await tap("#ys-open-day");
  assert.ok((await page.textContent("#ys-story")).indexOf("餘韻測試") >= 0, "今日畫面先播餘韻");
  await tap("#ys-story-skip");
  assert.strictEqual(await page.locator("#ys-open-satchel").count(), 1, "播完回到今日畫面");
  assert.deepStrictEqual((await st()).aftermath, [], "播過就清掉");
  await tap("#ys-day-close");

  // M6：卷二第一天（第 9 日）早上，從宮門出宮 → 城下的市集買藥 → 回宮
  await page.evaluate(function () {
    var s = window.PriTestYakushiCore.newSave();
    s.time = 8 * 12; s.passes = 1; s.money = 10;
    localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
  });
  await page.reload();
  await tap("#ys-open-day");
  assert.strictEqual(await page.locator('[data-ys-mplace="nanshi"]').count(), 0, "宮內看不到城下的地點");
  await tap('[data-ys-mplace="gate"]');
  await tap("#ys-place-out");   // 2026-12-18：先打開鳳京全景，選區域
  assert.strictEqual(await page.locator("#ys-pano-panel").count(), 1, "出宮先開全景");
  assert.strictEqual((await st()).passes, 1, "只是打開全景，還沒用許可");
  await tap('[data-ys-parea="inner"]');
  assert.ok((await page.textContent("#ys-pano-note")).length > 0, "宮內＝你在這裡");
  await tap('[data-ys-parea="huajie"]');
  await tap("#ys-pano-go");
  var s6 = await st();
  assert.strictEqual(s6.passes, 0); assert.strictEqual(s6.outing, 9); assert.strictEqual(s6.outArea, "huajie"); assert.strictEqual(s6.time, 8 * 12 + 3, "出宮耗 1 時段");
  assert.strictEqual(await page.locator('[data-ys-mplace="gate"]').count(), 0, "宮外看不到宮內的地點");
  assert.strictEqual(await page.locator('[data-ys-mplace="jinli"]').count(), 1, "花街看得到錦鯉樓");
  assert.strictEqual(await page.locator('[data-ys-mplace="nanshi"]').count(), 0, "花街看不到南市");
  await tap("#ys-open-pano");
  await tap('[data-ys-parea="city"]');
  await tap("#ys-pano-go");   // 午 → 暮
  s6 = await st();
  assert.strictEqual(s6.outArea, "city"); assert.strictEqual(s6.time, 8 * 12 + 6, "換區域耗 1 時段");
  await tap('[data-ys-mplace="nanshi"]');
  await page.dispatchEvent('[data-ys-buy="gancao"]', "click");
  s6 = await st();
  assert.strictEqual(s6.money, 8); assert.strictEqual(s6.satchel.gancao, 1, "市集買到甘草");
  // 2026-12-22：標本——付錢看，記進藥材冊、不進藥箱；看完攤開說明。渡口、南市都找得到人
  await tap('[data-ys-mplace="ferry"]');
  var look = await page.evaluate(function () {
    return window.PriTestYakushiItems.specimen(window.PriTestYakushi._debugState(), "ferry").list.filter(function (x) { return x.price <= 8; })[0];
  });
  await tap('[data-ys-look="' + look.id + '"]');
  s6 = await st();
  assert.strictEqual(s6.money, 8 - look.price); assert.strictEqual(s6.herbsSeen[look.id], true); assert.ok(!s6.satchel[look.id], "標本不進藥箱");
  assert.ok((await page.textContent("#ys-specimen-card")).length > 10, "看完要有說明");
  assert.strictEqual(await page.locator('[data-ys-look="' + look.id + '"]').count(), 0, "看過的不再列成按鈕");
  assert.strictEqual(await page.locator("[data-ys-look]:not([disabled])").count(), 0, "錢不夠的不能按");
  await tap("#ys-go-home");
  s6 = await st();
  assert.strictEqual(s6.outing, 0); assert.strictEqual(s6.outArea, ""); assert.strictEqual(s6.time, 8 * 12 + 9, "回宮也耗 1 時段");
  assert.strictEqual(await page.locator('[data-ys-mplace="gate"]').count(), 1, "回到宮內地圖");
  await page.evaluate(function () { window.PriTestYakushi._debugState().time = 9 * 12 + 6; });   // 隔天暮
  await tap("#ys-day-close"); await tap("#ys-open-day");
  await tap('[data-ys-mplace="gate"]');
  assert.ok((await page.textContent("#ys-place-out-note")).length > 0, "暮時不能出宮");
  await tap("#ys-day-close");
  // 出宮中天黑（夜裡自動回宮）：城下的面板不能留著（qa 2026-12-17）
  await page.evaluate(function () {
    var s = window.PriTestYakushiCore.newSave();
    s.time = 9 * 12; s.passes = 1; s.money = 10;
    localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
  });
  await page.reload();
  await tap("#ys-open-day");
  await tap('[data-ys-mplace="gate"]');
  await tap("#ys-place-out");
  await tap('[data-ys-parea="city"]');
  await tap("#ys-pano-go");
  await tap('[data-ys-mplace="nanshi"]');
  await page.evaluate(function () { window.PriTestYakushi._debugState().time = 9 * 12 + 8; });
  await tap("#ys-rest");   // 休息到夜 → 自動回宮
  assert.strictEqual(await page.locator("[data-ys-buy]").count(), 0, "回宮後不能再買城下的東西");
  assert.strictEqual(await page.locator('[data-ys-mplace="gate"]').count(), 1, "夜裡回到宮內地圖");
  // 在宮門打開全景後休息：時間過了就收起（qa 2026-12-18）
  await page.evaluate(function () { var d = window.PriTestYakushi._debugState(); d.time = 10 * 12; d.passes = 1; });
  await tap("#ys-day-close"); await tap("#ys-open-day");
  await tap('[data-ys-mplace="gate"]');
  await tap("#ys-place-out");
  assert.strictEqual(await page.locator("#ys-pano-panel").count(), 1);
  await tap("#ys-rest");
  assert.strictEqual(await page.locator("#ys-pano-panel").count(), 0, "休息後宮門的全景收起");
  // 在宮外打開全景後天黑：全景不能留著
  await page.evaluate(function () {
    var s = window.PriTestYakushiCore.newSave();
    s.time = 10 * 12; s.passes = 1; s.outing = 11; s.outArea = "city";
    localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
  });
  await page.reload();
  await tap("#ys-open-day");
  await tap("#ys-open-pano");
  await page.evaluate(function () { window.PriTestYakushi._debugState().time = 10 * 12 + 8; });
  await tap("#ys-rest");
  assert.strictEqual(await page.locator("#ys-pano-panel").count(), 0, "夜裡回宮後全景收起");
  assert.strictEqual(await page.locator('[data-ys-mplace="gate"]').count(), 1);
  await tap("#ys-day-close");

  // 2026-12-22：深夜的案件（日曆「場景：夜」）早上開始也用夜景；開場、結尾寫了「場景：早」的段落用白天的圖
  await page.evaluate(function () {
    var C = window.PriTestYakushiCore, s = C.newSave();
    s.time = 0;
    localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
  });
  await page.reload();
  async function artNow(sel) { return page.evaluate(function (q) { return document.querySelector(q).style.backgroundImage; }, sel); }
  await tap("#ys-open-day");
  await tap('[data-ys-mplace="dorm"]'); await tap("#ys-place-case");
  assert.ok((await artNow(".ys-stage, .ys-play-bg")).indexOf("_night") < 0, "開場從清晨開始，不是夜景");
  await tap("#ys-story-skip");
  while (await page.locator("#ys-story-skip").count()) await tap("#ys-story-skip");
  assert.ok((await st()).time < 3, "還在早上");
  assert.ok((await artNow("#ys-scene")).indexOf("_night") >= 0, "調查場景固定夜景");
  // 舊存檔：賞錢、餘韻寫好之前就通關的案件，開遊戲時補發一次
  await page.evaluate(function () {
    var C = window.PriTestYakushiCore, s = C.newSave();
    s.time = 30; s.unlocked = ["case0", "case1"]; s.cases = { case0: { cleared: true, best: "S" } };
    localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
  });
  await page.reload();
  assert.strictEqual((await st()).money, pay0, "補發賞錢");
  await page.reload();
  assert.strictEqual((await st()).money, pay0, "重新整理不會再補一次");
  // 補發的提示還沒看就重新開始：新遊戲不能再說補發了錢（qa 2026-12-22）
  await page.evaluate(function () {
    var s = window.PriTestYakushiCore.newSave();
    s.time = 30; s.unlocked = ["case0", "case1"]; s.cases = { case0: { cleared: true, best: "S" } };
    localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
  });
  await page.reload();
  await tap("#ys-reset"); await tap("#ys-ask-yes"); await tap("#ys-open-day");
  assert.strictEqual((await st()).money, 0); assert.ok((await page.textContent("#ys-day")).indexOf("補發") < 0, "重新開始後不提補發");
  await page.evaluate(function () {   // 提示要看得到：再放一次沒補過的存檔
    var s = window.PriTestYakushiCore.newSave();
    s.time = 30; s.unlocked = ["case0", "case1"]; s.cases = { case0: { cleared: true, best: "S" } };
    localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
  });
  await page.reload();
  await tap("#ys-open-day");
  assert.strictEqual(await page.locator("#ys-story").count(), 1, "補播餘韻");
  await tap("#ys-story-skip");
  assert.ok((await page.textContent("#ys-day")).indexOf("補發了先前案件的賞錢 " + pay0) >= 0, "補發的提示看得到");
  await tap("#ys-day-close");
  // 結尾播到一半重新整理再接著播：插圖仍是案件場景，並照「場景：」換（qa 2026-12-22）
  await page.evaluate(function () {
    var C = window.PriTestYakushiCore, s = C.newSave(), r = C.startCase(s, "case0", { world: true });
    r.phase = "done"; localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
  });
  await page.reload();
  await tap('[data-ys-case="case0"]');
  assert.ok((await artNow(".ys-stage")).indexOf("_night") >= 0, "真相是夜景");
  var end0 = await page.evaluate(function () { var st = window.PriTestYakushiCore.getCase("case0").story; return { n: st.truth.length, first: st.outro[0].text }; });
  while ((await page.textContent("#ys-story")).indexOf(end0.first) < 0) await tap("#ys-story-next");
  assert.ok((await artNow(".ys-stage")).indexOf("_night") < 0 && (await artNow(".ys-stage")).indexOf("map_") < 0, "結尾換成白天的案件場景");
  // 橫向：在長清單底部買東西，面板不能跳回最上面（qa 2026-12-22）
  await page.setViewportSize({ width: 844, height: 390 });
  await page.evaluate(function () {
    var s = window.PriTestYakushiCore.newSave();
    s.time = 28 * 12 + 3; s.money = 50; s.outing = 29; s.outArea = "city"; s.unlocked = ["case0"];
    localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
  });
  await page.reload();
  await tap("#ys-open-day"); await tap('[data-ys-mplace="nanshi"]');
  var sc0 = await page.evaluate(function () { var p = document.querySelector("#ys-place-panel"); p.scrollTop = p.scrollHeight; return p.scrollTop; });
  assert.ok(sc0 > 100, "清單要長到需要捲");
  await tap('[data-ys-buy="lvdou"]');
  var sc1 = await page.evaluate(function () { return document.querySelector("#ys-place-panel").scrollTop; });
  assert.ok(Math.abs(sc1 - sc0) < 60, "買完停在原來的位置：" + sc0 + " → " + sc1);
  await page.setViewportSize({ width: 375, height: 800 });

  // 2026-12-22：橫拿手機自動鋪滿；推理板捲到底提交，結果要看得到；按 ✕ 後重繪不再自動鋪滿
  var save1 = await page.evaluate(function () {
    var C = window.PriTestYakushiCore, s = C.newSave();
    s.unlocked = C.CASE_ORDER.slice(); s.cases.case1 = { cleared: true, paid: true, after: true };
    return JSON.stringify(s);
  });
  var ctx2 = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), p2 = await ctx2.newPage();
  p2.on("pageerror", function (e) { errors.push(String(e)); });
  await p2.addInitScript(require("./no_scenes.js"));
  await p2.addInitScript(function (sv) {
    localStorage.setItem("pritest-pay-unlocked", "1"); localStorage.setItem("pritest-yakushi-save", sv);
    Element.prototype.requestFullscreen = undefined; Element.prototype.webkitRequestFullscreen = undefined;   // 等同 iPhone：只靠 CSS
  }, save1);
  await p2.goto(BASE);
  function full2() { return p2.evaluate(function () { return document.getElementById("ys-app").classList.contains("ys-full"); }); }
  assert.strictEqual(await full2(), true, "橫拿手機要自動鋪滿");
  await p2.dispatchEvent('[data-ys-case="case1"]', "click");
  while (await p2.locator("#ys-story-skip").count()) await p2.dispatchEvent("#ys-story-skip", "click");
  await p2.evaluate(function () {
    var r = window.PriTestYakushi._debugRun(), d = window.PriTestYakushiCore.getCase("case1");
    (d.requiredPuzzles || []).forEach(function (q) { r.solved[q] = true; });
    Object.keys(d.cards).slice(0, 20).forEach(function (c) { if (r.cards.indexOf(c) < 0) r.cards.push(c); });
  });
  await p2.dispatchEvent("#ys-to-board", "click"); await p2.dispatchEvent("#ys-ask-yes", "click");
  while (await p2.locator("#ys-story-skip").count()) await p2.dispatchEvent("#ys-story-skip", "click");
  await p2.evaluate(function () { var o = document.querySelector(".ys-over"); o.scrollTop = o.scrollHeight; });
  await p2.dispatchEvent("#ys-submit", "click");
  assert.ok(await p2.evaluate(function () {
    var r = document.getElementById("ys-board-feedback").getBoundingClientRect(), o = document.querySelector(".ys-over").getBoundingClientRect();
    return r.top >= o.top - 1 && r.bottom <= o.bottom + 1;
  }), "提交後的結果要在畫面內");
  // 正解 4 張都有、第 2 段辯解的卡都沒拿到：指認不能變死路，要提示並能回去調查（qa 2026-12-22）
  await p2.evaluate(function () {
    var r = window.PriTestYakushi._debugRun(), C = window.PriTestYakushiCore, d = C.getCase("case1");
    r.cards = r.cards.concat(C.SLOTS.map(function (k) { return d.solution[k]; })).filter(function (c, i, a) { return a.indexOf(c) === i && d.rebuttals[1].accepts.indexOf(c) < 0; });
    C.SLOTS.forEach(function (k) { r.board[k] = d.solution[k]; });
    d.puzzles.forEach(function (q) { r.solved[q.id] = true; });
  });
  await p2.dispatchEvent("#ys-submit", "click");
  assert.strictEqual(await p2.locator("#ys-accuse").count(), 1);
  assert.ok((await p2.textContent("#ys-board-short")).indexOf("回去調查") >= 0);
  await p2.dispatchEvent("#ys-board-back", "click");
  assert.strictEqual(await p2.evaluate(function () { return window.PriTestYakushi._debugRun().phase; }), "investigate");
  await p2.dispatchEvent("#ys-full", "click");
  await p2.dispatchEvent("#ys-cards-btn", "click");
  assert.strictEqual(await full2(), false, "按 ✕ 退出後，重繪不能又自動鋪滿");
  await ctx2.close();

  var noScroll = await page.evaluate(function () { return document.documentElement.scrollWidth <= window.innerWidth; });
  assert.ok(noScroll, "手機寬度出現橫向捲動");
  assert.deepStrictEqual(errors, []);
  await browser.close();
  console.log("ui_check ok");
})().catch(function (e) { console.error(e); process.exit(1); });
