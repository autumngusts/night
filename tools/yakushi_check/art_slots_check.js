// 少女藥師的獨語（yakushi）：「圖放進資料夾就會出現」的檢查（2026-12-28）。
// 缺的圖（市井人物、小事件配角、方劑、風物、歲末裝扮）當成已經到了，用現有的圖代替，看有沒有出現在該出現的地方；
// 再看圖還沒到的時候，畫面照常能用。圖真的到了以後，這支檢查一樣能跑。
// 前置：py -3 generate.py ； py -3 -m http.server 8974 --directory dist
// 執行：node tools/yakushi_check/art_slots_check.js
"use strict";
var path = require("path"), fs = require("fs"), assert = require("assert");
var chromium = require(require.resolve("playwright", { paths: [path.join(__dirname, "..", "midnight_check")] })).chromium;
var BASE = (process.env.YAKUSHI_ROOT || "http://localhost:8974/") + "yakushi/index.html", SHOT = process.env.YAKUSHI_SHOT || "";
var IMG = path.join(__dirname, "..", "..", "static_src", "images", "yakushi");
var TOWN = ["sangpo", "dinghu", "bolao", "wenlan", "baisanxing", "ludalu", "tianshen"];
var EVENT = ["xiaoshunzi", "xiaoshunzi_scared", "xiaoshunzi_happy", "yu", "yu_smile", "qiaoer", "qiaoer_angry", "chunzhi", "chunzhi_cry", "guard", "asui", "ahe"];

async function run(browser, withArt) {
  var page = await browser.newPage({ viewport: { width: 375, height: 800 } }), errors = [];
  page.setDefaultTimeout(8000);
  page.on("pageerror", function (e) { errors.push(String(e)); });
  page.on("console", function (m) { if (m.type() === "error") errors.push(m.text()); });
  await page.addInitScript(require("./no_scenes.js"));
  await page.addInitScript(function () { localStorage.setItem("pritest-pay-unlocked", "1"); localStorage.setItem("pritest-yakushi-bgm", "off"); });
  // yakushi_art.js 一定義就改寫清單：withArt＝全部都有；否則＝這些圖全部拿掉
  await page.addInitScript(function (a) {
    var portraits = a.town.map(function (x) { return "char_" + x; }).concat(a.event.map(function (x) { return "event_" + x; }), ["char_maomao_fest_suimo"]);
    var sprites = a.town.map(function (x) { return "sprite_" + x; }), art;
    function mix(list, add) { list = (list || []).filter(function (x) { return add.indexOf(x) < 0; }); return a.on ? list.concat(add) : list; }
    Object.defineProperty(window, "PriTestYakushiArt", { configurable: true, get: function () { return art; }, set: function (v) {
      v.portraits = mix(v.portraits, portraits); v.sprites = mix(v.sprites, sprites);
      v.formulas = a.on ? a.formulas : []; v.customs = a.on ? a.customs : []; art = v;
    } });
  }, { on: withArt, town: TOWN, event: EVENT, formulas: ids("formula", "方劑"), customs: ids("codex", "風物") });
  if (withArt) {   // 還沒有的圖用現有的圖代替
    await page.route("**/images/yakushi/{portraits,sprites,formulas,customs}/*.webp", function (route) {
      var m = /yakushi\/(\w+)\/(\w+)\.webp/.exec(route.request().url()), f = path.join(IMG, m[1], m[2] + ".webp");
      var alt = { portraits: "portraits/char_qin.webp", sprites: "sprites/sprite_qin.webp" }[m[1]] || "herbs/gancao.webp";
      return route.fulfill({ contentType: "image/webp", body: fs.readFileSync(fs.existsSync(f) ? f : path.join(IMG, alt)) });
    });
  }
  async function tap(sel) { await page.dispatchEvent(sel, "click"); }
  async function has(sel) { return (await page.locator(sel).count()) > 0; }
  async function skip() { for (var i = 0; i < 6 && await has("#ys-story-skip"); i++) await tap("#ys-story-skip"); }
  async function shot(n) { if (SHOT) { await page.waitForTimeout(500); await page.screenshot({ path: path.join(SHOT, "art_" + (withArt ? "on_" : "off_") + n + ".png") }); } }
  // 先讓 App 建立完整存檔，再改需要的欄位（CLAUDE.md §4.4）
  async function boot(a) {
    await page.goto(BASE);
    await page.evaluate(function (a) {
      var s = JSON.parse(JSON.stringify(window.PriTestYakushi._debugState()));
      s.cases = {}; s.active = null; s.aftermath = []; s.events = {}; s.quests = {}; s.trust = {}; s.dayLog = [];
      a.cases.forEach(function (id) { s.cases[id] = { cleared: true, paid: true }; });
      window.PriTestYakushiCast.list().forEach(function (c) { s.castSeen[c.id] = true; });
      s.time = a.time; s.outing = a.out ? Math.floor(a.time / 12) + 1 : 0; s.outArea = a.out || "";
      s.formulas = {}; window.PriTestYakushiMap.getWorld().formulas.forEach(function (f) { s.formulas[f.id] = true; });
      s.satchel = { fm_throat: 1 };
      localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
    }, a);
    await page.reload();
  }
  var ALL = ["case0", "case1", "case2", "case3", "case4", "case5", "case6"], n = withArt ? 1 : 0;

  // 地圖人偶與立繪：宮裡 4 人（早）、宮外 3 人（午）
  for (var g of [{ t: 40 * 12, who: ["sangpo", "dinghu", "bolao", "wenlan"] }, { t: 40 * 12 + 3, out: "city", who: ["baisanxing", "ludalu", "tianshen"] }]) {
    await boot({ cases: ALL, time: g.t, out: g.out });
    await tap("#ys-open-day"); await skip(); await shot("map_" + (g.out || "inner"));
    for (var w of g.who) {
      assert.ok(await has('[data-ys-npc="' + w + '"]'), w + " 要在地圖上");
      assert.strictEqual(await page.locator('[data-ys-npc="' + w + '"] .ys-sprite').count(), n, w + " 的人偶");
      await tap('[data-ys-npc="' + w + '"]');
      assert.strictEqual(await page.locator('.ys-stage-actor[data-ys-face*="char_' + w + '.webp"]').count(), n, w + " 的立繪");
    }
    await shot("npc_" + (g.out || "inner"));
  }

  // 接一次對話：桑婆只寫「……」，也要站在畫面上
  await boot({ cases: ALL, time: 40 * 12 });
  await tap("#ys-open-day"); await skip();
  await tap('[data-ys-npc="sangpo"]'); await tap("#ys-npc-ask");
  for (var i = 0; i < 6 && (await page.textContent(".ys-who")) !== "桑婆"; i++) await tap("#ys-story-next");
  assert.strictEqual(await page.textContent(".ys-who"), "桑婆");
  assert.strictEqual(await page.locator('.ys-stage-actor[data-ys-face*="char_sangpo"]').count(), n); await shot("talk");
  await skip();

  // 圖鑑：人物、方劑、風物
  await boot({ cases: ALL, time: 40 * 12 });
  await tap("#ys-open-codex");
  await tap('[data-ys-codex-tab="cast"]');
  for (w of TOWN) assert.strictEqual(await page.locator('#ys-cast img[src*="char_' + w + '.webp"]').count(), n, w + " 的圖鑑立繪");
  await tap('[data-ys-codex-tab="formula"]');
  assert.strictEqual(await page.locator('[data-ys-formula] img[src*="/formulas/"]').count(), 12 * n, "方劑冊"); await shot("formula");
  await tap('[data-ys-codex-tab="custom"]');
  var open = await page.locator("[data-ys-custom]").count();
  assert.ok(open > 0); assert.strictEqual(await page.locator('[data-ys-custom] img[src*="/customs/"]').count(), open * n, "風物冊"); await shot("custom");

  // 小事件：小順子的底圖與表情
  await boot({ cases: ["case0"], time: 12 });
  await tap("#ys-open-day"); await skip();
  await tap('[data-ys-mplace="kitchen"]'); await tap("#ys-place-event"); await skip();
  var looks = await page.evaluate(function () { return window.PriTestYakushiEvents.get("se_mantou").looks.filter(function (l) { return l.lines.some(function (x) { return x.name === "小順子"; }); })[0].id; });
  await tap('[data-ys-event-look="' + looks + '"]');
  var seen = [];
  for (i = 0; i < 20 && await has("#ys-story-next"); i++) {
    if ((await page.textContent(".ys-who")) === "小順子") seen.push(await has(".ys-stage-actor") ? await page.getAttribute(".ys-stage-actor", "data-ys-face") : "");
    if (seen.length === 1) await shot("event");
    await tap("#ys-story-next");
  }
  assert.ok(seen.length > 1);
  if (withArt) { assert.ok(/event_xiaoshunzi_scared\.webp/.test(seen[0]), seen[0]); assert.ok(seen.some(function (x) { return /event_xiaoshunzi\.webp/.test(x); }), "沒標表情用底圖"); }
  else assert.ok(seen.every(function (x) { return !x; }), "沒有圖就只有名字");

  assert.deepStrictEqual(errors, []);
  await page.close();
}
function ids(dir, head) {
  var d = path.join(__dirname, "..", "..", "site_src", "yakushi_story", dir), out = [];
  fs.readdirSync(d).forEach(function (f) { fs.readFileSync(path.join(d, f), "utf8").replace(new RegExp("^【" + head + " ([a-z0-9_]+)】", "gm"), function (_, id) { out.push(id); }); });
  return out;
}
(async function () {
  var browser = await chromium.launch();
  await run(browser, true); console.log("ok - 圖到了：人偶、立繪、圖鑑、方劑、風物、小事件都出現");
  await run(browser, false); console.log("ok - 圖還沒到：畫面照常，沒有破圖");
  await browser.close();
})().catch(function (e) { console.error(e); process.exit(1); });
