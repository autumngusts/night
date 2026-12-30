// ============================================================================
// utau（我不會唱歌）Playwright 流程檢查：
//   基本模式：結算／復原／重新整理還原
//   進階模式：匯入題庫包 zip（測試內產生）、版本篩選、全體猜題（挑最多 3 種版本、年代／歌手提示、公布答案）、
//             播放鍵就緒、公布答案的原曲、重新整理後題庫包仍在
//   夢想模式：輸入 YouTube 網址（錯誤網址提示）、浮動播放器、結算後的答案連結、切換日文
// 前置：
//   1. py -3 generate.py
//   2. py -3 -m http.server 8942 --directory dist
// 執行：node tools/utau_check/ui_check.js
// ============================================================================
"use strict";
var fs = require("fs");
var os = require("os");
var path = require("path");
var assert = require("assert");
var chromium = require(require.resolve("playwright", { paths: [path.join(__dirname, "..", "midnight_check")] })).chromium;

var BASE = process.env.UTAU_BASE || "http://localhost:8942/utau/index.html";

function debugState(page) { return page.evaluate(function () { return window.PriTestUtau._debugState(); }); }

// ---- 測試用題庫包：STORED zip（與 build_pack.py 的輸出格式相同）----
var CRC_TABLE = (function () {
  var table = [];
  for (var n = 0; n < 256; n++) {
    var c = n;
    for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table.push(c >>> 0);
  }
  return table;
})();
function crc32(buf) {
  var c = 0xffffffff;
  for (var i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function u64(buf, value, at) { buf.writeUInt32LE(value % 4294967296, at); buf.writeUInt32LE(Math.floor(value / 4294967296), at + 4); }
// zip64＝true：模擬 Python zipfile 超過 2GB 的輸出（位置欄填 0xFFFFFFFF、真值放 ZIP64 extra；EOCD 也改由 ZIP64 EOCD 記錄）
function storedZip(files, zip64) {
  var locals = [];
  var centrals = [];
  var offset = 0;
  files.forEach(function (f) {
    var name = Buffer.from(f.name, "utf8");
    var data = f.data;
    var crc = crc32(data);
    var lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x800, 6);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(name.length, 26);
    locals.push(lh, name, data);
    var ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(zip64 ? 45 : 20, 4); ch.writeUInt16LE(zip64 ? 45 : 20, 6); ch.writeUInt16LE(0x800, 8);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(data.length, 24);
    ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(zip64 ? 0xffffffff : offset, 42);
    if (zip64) {
      var extra = Buffer.alloc(12);
      extra.writeUInt16LE(0x0001, 0); extra.writeUInt16LE(8, 2); u64(extra, offset, 4);
      ch.writeUInt16LE(extra.length, 30);
      centrals.push(ch, name, extra);
    } else {
      centrals.push(ch, name);
    }
    offset += 30 + name.length + data.length;
  });
  var cd = Buffer.concat(centrals);
  var end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  if (!zip64) {
    end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
    end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
    return Buffer.concat(locals.concat([cd, end]));
  }
  end.writeUInt16LE(0xffff, 8); end.writeUInt16LE(0xffff, 10);
  end.writeUInt32LE(0xffffffff, 12); end.writeUInt32LE(0xffffffff, 16);
  var rec = Buffer.alloc(56);
  rec.writeUInt32LE(0x06064b50, 0); u64(rec, 44, 4); rec.writeUInt16LE(45, 12); rec.writeUInt16LE(45, 14);
  u64(rec, files.length, 24); u64(rec, files.length, 32); u64(rec, cd.length, 40); u64(rec, offset, 48);
  var loc = Buffer.alloc(20);
  loc.writeUInt32LE(0x07064b50, 0); u64(loc, offset + cd.length, 8); loc.writeUInt32LE(1, 16);
  return Buffer.concat(locals.concat([cd, rec, loc, end]));
}
function makeTestPack(zip64) {
  var variants = ["original", "instrumental", "vocal", "other", "guitar", "speed", "chip", "vocal_rev", "rhythm", "reverse",
    "zh_read", "zh_sing", "zh_sing_inst", "ja_sing", "ja_sing_inst", "acap_full", "acap_bass", "acap_bbox"];  // zh_read：舊包才有，遊戲要忽略
  var songs = [
    { id: "ja:紅蓮華", t: "紅蓮華", a: "LiSA", y: 2019, r: "ja", c: "anime", key: "aaa" },
    // c 故意寫成 anime（歌單是 screen）：讀取時要以歌單的分類為準（2026-12-30 三首動漫改影視，舊題庫包也要跟著改）
    { id: "ja:Lemon", t: "Lemon", a: "米津玄師", y: 2018, r: "ja", c: "anime", key: "bbb" }
  ];
  var files = [];
  songs.forEach(function (s) {
    s.clips = {};
    variants.forEach(function (v) {
      var arc = "clips/" + s.key + "/" + v + ".m4a";
      s.clips[v] = arc;
      files.push({ name: arc, data: Buffer.from("fake-audio-" + s.key + "-" + v) });
    });
    delete s.key;
  });
  var manifest = { format: "pritest-utau-pack", version: 1, clipSeconds: 15, songs: songs };
  files.unshift({ name: "manifest.json", data: Buffer.from(JSON.stringify(manifest), "utf8") });
  var file = path.join(os.tmpdir(), zip64 ? "utau_test_pack_zip64.zip" : "utau_test_pack.zip");
  fs.writeFileSync(file, storedZip(files, zip64));
  return file;
}

// 只有部分版本的追加包：紅蓮華的原曲＋大小調互換（遊戲要跟之前匯入的版本合併，不是整首覆蓋）
function makeExtraPack() {
  var song = { id: "ja:紅蓮華", t: "紅蓮華", a: "LiSA", y: 2019, r: "ja", c: "anime",
    clips: { original: "clips/aaa/original.m4a", mode_swap: "clips/aaa/mode_swap.m4a" } };
  var files = [
    { name: "manifest.json", data: Buffer.from(JSON.stringify({ format: "pritest-utau-pack", version: 1, clipSeconds: 30, songs: [song] }), "utf8") },
    { name: "clips/aaa/original.m4a", data: Buffer.from("fake-audio-aaa-original") },
    { name: "clips/aaa/mode_swap.m4a", data: Buffer.from("fake-audio-aaa-mode_swap") }
  ];
  var file = path.join(os.tmpdir(), "utau_test_pack_extra.zip");
  fs.writeFileSync(file, storedZip(files));
  return file;
}

(async function main() {
  var packFile = makeTestPack();
  var extraFile = makeExtraPack();
  var zip64File = makeTestPack(true);
  var browser = await chromium.launch();
  var page = await browser.newPage();
  var errors = [];
  page.on("pageerror", function (e) { errors.push(String(e)); });

  await page.goto(BASE);
  await page.evaluate(function () {
    localStorage.clear();
    localStorage.setItem("pritest-lang", "zh");
    return new Promise(function (resolve) {
      var r = indexedDB.deleteDatabase("pritest-utau-pack");
      r.onsuccess = r.onerror = r.onblocked = function () { resolve(); };
    });
  });
  await page.reload();

  // ================= 基本模式 =================
  // 2026-12-30 人數的 −／＋：到上下限停用，名字欄跟著增減
  await page.fill("#ut-player-count", "11");
  await page.dispatchEvent("#ut-player-count", "change");
  await page.click("#ut-player-plus");
  assert.strictEqual(await page.locator(".ut-name-input").count(), 12);
  assert.ok(await page.locator("#ut-player-plus").isDisabled(), "上限 12 時 ＋ 停用");
  await page.fill("#ut-player-count", "3");
  await page.dispatchEvent("#ut-player-count", "change");
  await page.click("#ut-player-minus");
  assert.strictEqual(await page.locator(".ut-name-input").count(), 2);
  assert.ok(await page.locator("#ut-player-minus").isDisabled(), "下限 2 時 − 停用");
  await page.click("#ut-player-plus");
  await page.fill("#ut-player-count", "3");
  await page.dispatchEvent("#ut-player-count", "change");
  assert.strictEqual(await page.locator(".ut-name-input").count(), 3);
  assert.strictEqual(await page.locator(".ut-score-input").count(), 3);
  await page.fill(".ut-name-input[data-index='0']", "阿明");
  await page.fill(".ut-score-input[data-k='1']", "5");
  await page.fill("#ut-ai-bonus", "2");
  await page.click("#ut-btn-start");

  var s = await debugState(page);
  assert.strictEqual(s.config.players[0].name, "阿明");
  assert.deepStrictEqual(s.config.scoreTable, [0, 5, 1]);
  assert.strictEqual(s.round, 1);

  var singer = s.current.singerId;
  var guesser = s.config.players.map(function (p) { return p.id; }).filter(function (id) { return id !== singer; })[0];
  assert.strictEqual(await page.locator(".ut-player-toggle").count(), 2, "singer is not a guesser");
  await page.click("#ut-btn-ai");
  await page.click(".ut-player-toggle[data-player='" + guesser + "']");
  assert.ok((await page.textContent("#ut-preview")).indexOf("+7") >= 0, "preview shows singer 5+2");
  await page.click("#ut-btn-settle");
  s = await debugState(page);
  assert.strictEqual(s.scores[singer], 7);
  assert.strictEqual(s.scores[guesser], 5);
  assert.strictEqual(s.round, 2);
  assert.strictEqual(await page.locator("#ut-btn-ai.ut-on").count(), 0, "toggles reset for the new round");

  await page.click("#ut-btn-undo");
  s = await debugState(page);
  assert.strictEqual(s.round, 1);
  assert.strictEqual(s.scores[singer], 0);
  await page.click("#ut-btn-settle");

  await page.reload();
  s = await debugState(page);
  assert.strictEqual(s.round, 2);

  // ================= 進階模式（題庫包）=================
  await page.click("#ut-btn-finish");
  assert.ok(await page.locator("#ut-winner").isVisible());
  await page.click("#ut-btn-back-setup");
  assert.strictEqual(await page.locator(".ut-name-input").count(), 3, "previous config is reused");
  await page.check("#ut-mode-advanced");
  await page.waitForSelector("#ut-pack-status");
  assert.ok((await page.textContent("#ut-pack-status")).indexOf("0") >= 0);
  await page.evaluate(function () { window.scrollTo(0, 0); });
  await page.click("#ut-btn-start");
  assert.ok((await page.textContent(".ut-error")).length > 0, "cannot start without a pack");
  // 開始鍵固定在底部：在頁面上方按開始出錯時，錯誤訊息也要在畫面內（跟開始鍵一起固定）
  assert.ok(await page.evaluate(function () {
    var r = document.querySelector(".ut-actions-main .ut-error").getBoundingClientRect();
    return r.height > 0 && r.top >= 0 && r.bottom <= window.innerHeight;
  }), "錯誤訊息要在畫面內");

  await page.setInputFiles("#ut-pack-file", packFile);
  await page.waitForFunction(function () {
    var m = document.getElementById("ut-pack-msg");
    return m && m.textContent.indexOf("2") >= 0 && document.getElementById("ut-pool-size");
  });
  assert.ok((await page.textContent("#ut-pack-status")).indexOf("2") >= 0);
  var lemonCat = await page.evaluate(function () {
    return window.PriTestUtauPack.list().then(function (l) { return l.filter(function (x) { return x.id === "ja:Lemon"; })[0].c; });
  });
  assert.strictEqual(lemonCat, "screen", "category follows the song list, not the imported pack");
  // 進階模式沒有出題者：3 人的計分表是 4 列（0〜3 人答對），沒有 AI 加分欄
  assert.strictEqual(await page.locator(".ut-score-input").count(), 4, "advanced table has players + 1 rows");
  assert.strictEqual(await page.locator("#ut-ai-bonus").count(), 0, "no AI bonus in advanced mode");
  // 篩到 0 首時不能開始；重新調整篩選或換難度後，舊的錯誤訊息要消失
  var errText = function () { return page.locator("p.ut-error:not([id])").allTextContents().then(function (a) { return a.join(""); }); };
  for (var fix of ["#ut-region-ja", "#ut-level-easy"]) {
    await page.uncheck("#ut-region-ja");
    await page.click("#ut-btn-start");
    assert.ok((await errText()).indexOf("難度") >= 0, "empty pool is explained");
    await page.click(fix);
    assert.strictEqual(await errText(), "", "stale error is cleared by " + fix);
  }
  await page.check("#ut-region-ja");
  await page.click("#ut-level-custom");
  // 題庫包裡沒有的版本（測試包沒有大小調互換、和聲）不能勾
  for (var none of ["mode_swap", "mode_swap_inst", "backing"]) {
    assert.ok(await page.isDisabled("#ut-variant-" + none), none + " is not in the pack");
  }
  for (var vid of await page.evaluate(function () { return window.PriTestUtauSongs.variants.map(function (v) { return v.id; }); })) {
    if (!(await page.isDisabled("#ut-variant-" + vid))) await page.check("#ut-variant-" + vid);
  }
  // 難度分級：預設全部版本＝自訂；選初級只套用初級版本、收起勾選框；再選自訂時保留目前的勾選
  assert.strictEqual(await page.getAttribute("#ut-level-custom", "aria-pressed"), "true");
  for (var lv of ["easy", "normal", "hard"]) {
    await page.click("#ut-level-" + lv);
    assert.strictEqual(await page.getAttribute("#ut-level-" + lv, "aria-pressed"), "true");
    assert.strictEqual(await page.locator("[id^='ut-variant-']").count(), 0, "checkboxes are only for custom");
  }
  assert.ok((await page.textContent("#ut-level-desc")).indexOf("整段倒放") >= 0);
  await page.click("#ut-level-easy");
  await page.click("#ut-level-custom");
  assert.strictEqual(await page.locator("[id^='ut-variant-']:checked").count(), 3, "custom starts from the level just chosen");
  var allIds = await page.evaluate(function () { return window.PriTestUtauSongs.variants.map(function (v) { return v.id; }); });
  for (var id of allIds) if (!(await page.isDisabled("#ut-variant-" + id))) await page.check("#ut-variant-" + id);
  // 留純樂器、純人聲、極端變快、鼓＋貝斯（4 種，用來驗證最多挑 3 種）；只留動漫
  for (var v of ["other", "guitar", "chip", "vocal_rev", "reverse", "zh_sing", "ja_sing", "acap_full", "acap_bass", "acap_bbox",
    "mode_swap", "mode_swap_inst", "backing"]) await page.uncheck("#ut-variant-" + v);
  assert.strictEqual(await page.$("#ut-variant-zh_read"), null);  // 中文朗讀已拿掉（2026-10-17）
  await page.uncheck("#ut-cat-screen");
  assert.ok((await page.textContent("#ut-pool-size")).indexOf("1") >= 0);
  await page.click("#ut-btn-start");

  s = await debugState(page);
  assert.strictEqual(s.config.mode, "advanced");
  assert.strictEqual(s.current.songId, "ja:紅蓮華");
  assert.strictEqual(s.current.singerId, null, "everyone guesses together");
  assert.strictEqual(s.current.variant, null, "no version until someone picks one");
  assert.strictEqual(await page.locator("#ut-btn-play").count(), 0, "nothing to play before picking");
  // 2026-12-30 猜題面板分三區：① 挑版本 → ② 聽 → ③ 提示；還沒挑版本時「聽」區顯示引導
  for (var stepId of ["#ut-step-pick", "#ut-step-listen", "#ut-step-hint"]) assert.ok(await page.locator(stepId).isVisible(), stepId);
  assert.ok(await page.locator("#ut-pick-first").isVisible(), "guide text before picking");
  // 深色模式：style.css 的 color-scheme 會把預設文字變白，有底色的按鈕要自己給文字色（QA 2026-12-30：曾經白底白字）
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForTimeout(300);   // .ut-pick 有 0.15s 的底色轉場
  var darkPairs = await page.evaluate(function () {
    return [".ut-pick", "#ut-pick-first", "#ut-btn-info-decade", "#ut-btn-reveal"].map(function (sel) {
      var cs = getComputedStyle(document.querySelector(sel));
      return { sel: sel, fg: cs.color, bg: cs.backgroundColor };
    });
  });
  darkPairs.forEach(function (p) { assert.notStrictEqual(p.fg, p.bg, "dark mode text visible: " + p.sel); });
  assert.notStrictEqual(darkPairs[0].bg, "rgb(255, 255, 255)", "version buttons are not white in dark mode");
  await page.emulateMedia({ colorScheme: "light" });
  // 進行中的存檔帶著開局當時的分類：重新整理後以歌單為準（2026-12-30 三首動漫改影視）
  await page.evaluate(function () {
    var st = JSON.parse(localStorage.getItem("pritest-utau-state"));
    st.config.packSongs.forEach(function (x) { if (x.id === "ja:Lemon") x.c = "anime"; });
    localStorage.setItem("pritest-utau-state", JSON.stringify(st));
  });
  await page.reload();
  await page.waitForSelector("#ut-step-pick");
  var savedLemon = (await debugState(page)).config.packSongs.filter(function (x) { return x.id === "ja:Lemon"; })[0];
  assert.strictEqual(savedLemon.c, "screen", "saved game uses the song list's category");
  assert.ok((await page.textContent("#ut-round-title")).indexOf("大家一起猜") >= 0);
  assert.strictEqual(await page.locator("#ut-btn-ai").count(), 0, "no AI toggle without a quizmaster");
  assert.strictEqual(await page.locator(".ut-player-toggle").count(), 3, "every player is a guesser");
  assert.strictEqual(await page.locator(".ut-pick").count(), 4);
  await page.click(".ut-pick[data-variant='instrumental']");
  assert.ok((await page.textContent("#ut-variant-badge")).indexOf("純樂器") >= 0);
  await page.waitForSelector("#ut-btn-play:not([disabled])");
  await page.click(".ut-pick[data-variant='vocal']");
  await page.click(".ut-pick[data-variant='speed']");
  assert.ok(await page.locator(".ut-pick[data-variant='rhythm'][disabled]").count() === 1, "4th version is locked");
  await page.click(".ut-pick[data-variant='instrumental']");
  s = await debugState(page);
  assert.deepStrictEqual(s.current.picked, ["instrumental", "vocal", "speed"]);
  assert.strictEqual(s.current.variant, "instrumental", "can switch back to a picked version");
  // 提示：年代、歌手
  assert.strictEqual(await page.locator("#ut-info-decade").count(), 0);
  await page.click("#ut-btn-info-decade");
  assert.ok((await page.textContent("#ut-info-decade")).indexOf("2010") >= 0);
  await page.click("#ut-btn-info-artist");
  assert.ok((await page.textContent("#ut-info-artist")).indexOf("LiSA") >= 0);
  // 2026-12-30 新增：分類、作品名、歌名（字數 → 逐字，最後一個字不公開）
  await page.click("#ut-btn-info-category");
  assert.ok((await page.textContent("#ut-info-category")).indexOf("動漫") >= 0);
  await page.click("#ut-btn-info-work");
  assert.ok((await page.textContent("#ut-info-work")).indexOf("鬼滅之刃") >= 0);
  await page.click("#ut-btn-info-title");
  assert.ok((await page.textContent("#ut-info-title")).indexOf("○○○（3 字）") >= 0, "first press shows only the length");
  await page.click("#ut-btn-info-title");
  assert.ok((await page.textContent("#ut-info-title")).indexOf("紅○○") >= 0);
  await page.click("#ut-btn-info-title");
  assert.ok((await page.textContent("#ut-info-title")).indexOf("紅蓮○") >= 0);
  assert.strictEqual(await page.locator("#ut-btn-info-title").count(), 0, "the last letter is never given away");
  assert.strictEqual(await page.locator("#ut-song-card").count(), 0, "answer hidden before reveal");
  await page.click("#ut-btn-reveal");
  assert.strictEqual(await page.textContent(".ut-song-title"), "紅蓮華");
  await page.waitForSelector("#ut-btn-reveal-play:not([disabled])");
  await page.click(".ut-player-toggle[data-player='p1']");
  await page.click(".ut-player-toggle[data-player='p3']");
  assert.ok((await page.textContent("#ut-preview")).indexOf("+3") >= 0, "2 of 3 right: table[2] = 3 each");
  await page.click("#ut-btn-settle");
  s = await debugState(page);
  assert.deepStrictEqual(s.history[0].deltas, { p1: 3, p2: 0, p3: 3 });
  assert.ok((await page.textContent("#ut-last-round")).indexOf("年代、歌手、分類、作品名、歌名") >= 0, "history shows the info hints");
  assert.ok((await page.textContent("#ut-last-round")).indexOf("紅蓮華") >= 0, "answer shown after scoring");
  await page.waitForSelector("#ut-btn-play-answer:not([disabled])");
  // 讀回存在 IndexedDB 的音檔內容，確認是對的那一段
  var clipText = await page.evaluate(function () {
    var song = window.PriTestUtau._debugState().config.packSongs.filter(function (x) { return x.id === "ja:紅蓮華"; })[0];
    return window.PriTestUtauPack.getClip(song, "original").then(function (b) { return b.text(); });
  });
  assert.strictEqual(clipText, "fake-audio-aaa-original");

  // 重新整理後題庫包還在、挑了版本之後播放鍵會再就緒
  await page.reload();
  await page.click(".ut-pick[data-variant='vocal']");
  await page.waitForSelector("#ut-btn-play:not([disabled])");

  // ---- 中文歌聲的提示：播放 5 次後才能加上伴奏，不扣分 ----
  await page.click("#ut-btn-finish");
  await page.click("#ut-btn-back-setup");
  await page.check("#ut-mode-advanced");
  await page.waitForSelector("#ut-pool-size");
  await page.uncheck("#ut-variant-instrumental");
  await page.check("#ut-variant-zh_sing");
  await page.check("#ut-variant-acap_full");
  await page.check("#ut-cat-screen");
  await page.click("#ut-btn-start");
  assert.strictEqual(await page.locator("#ut-variant-zh_sing_inst").count(), 0, "hint clip is not a selectable version");
  // 純人聲、極端變快、鼓＋貝斯仍有勾選，只挑中文歌聲
  assert.strictEqual(await page.locator(".ut-pick[data-variant='zh_sing_inst']").count(), 0, "hint clip is not pickable");
  await page.click(".ut-pick[data-variant='zh_sing']");
  s = await debugState(page);
  assert.strictEqual(s.current.variant, "zh_sing");
  await page.waitForSelector("#ut-btn-play:not([disabled])");
  assert.ok(await page.locator("#ut-btn-hint[disabled]").isVisible(), "hint locked at first");
  assert.ok(await page.locator("#ut-ai-credit").isVisible(), "AI voice credit shown");
  for (var n = 0; n < 5; n++) await page.dispatchEvent("#ut-btn-play", "click");
  s = await debugState(page);
  assert.strictEqual(s.current.plays, 5);
  await page.waitForSelector("#ut-btn-hint:not([disabled])");
  await page.click("#ut-btn-hint");
  assert.ok(await page.locator("#ut-hint-on").isVisible());
  // 提示後主播放器換成「歌聲＋伴奏」的音檔
  await page.waitForSelector("#ut-btn-play:not([disabled])");
  await page.click(".ut-player-toggle[data-player='p2']");
  var beforeHint = (await debugState(page)).scores.p2;
  await page.click("#ut-btn-settle");
  s = await debugState(page);
  assert.strictEqual(s.history[s.history.length - 1].hint, true);
  assert.strictEqual(s.scores.p2 - beforeHint, s.config.scoreTable[1], "hint does not change scoring");
  assert.ok((await page.textContent("#ut-last-round")).indexOf("用了提示") >= 0, "history shows the hint");
  // 阿卡貝拉：要標示 VOICEVOX 角色名與 B-box 音源
  await page.click(".ut-pick[data-variant='acap_full']");
  await page.waitForSelector("#ut-btn-play:not([disabled])");
  assert.ok((await page.textContent("#ut-ai-credit")).indexOf("VOICEVOX:青山龍星") >= 0, "a cappella credit shown");
  assert.ok((await page.textContent("#ut-ai-credit")).indexOf("unfa") >= 0, "beatbox credit shown");

  // ================= 夢想模式（YouTube）=================
  await page.click("#ut-btn-finish");
  await page.click("#ut-btn-back-setup");
  await page.check("#ut-mode-dream");
  await page.fill("#ut-clip-seconds", "10");
  await page.check("#ut-random-speed");
  await page.click("#ut-btn-start");
  s = await debugState(page);
  assert.strictEqual(s.config.mode, "dream");
  assert.strictEqual(s.config.clipSeconds, 10);
  assert.ok([0.75, 1.25].indexOf(s.current.dream.rate) >= 0);
  assert.ok(await page.locator("#ut-rate-badge").count() === 0, "rate badge only after the link is set");
  assert.ok(await page.locator("#ut-yt-host:visible").count() === 0, "no player before a link is set");

  await page.click("#ut-btn-reveal");
  await page.fill("#ut-dream-url", "https://example.com/nope");
  await page.click("#ut-btn-dream-set");
  assert.ok((await page.textContent("#ut-topic .ut-error")).length > 0, "bad url rejected");
  await page.fill("#ut-dream-url", "https://youtu.be/dQw4w9WgXcQ?si=x");
  await page.click("#ut-btn-dream-set");
  s = await debugState(page);
  assert.strictEqual(s.current.dream.videoId, "dQw4w9WgXcQ");
  assert.strictEqual(await page.locator("#ut-dream-url").count(), 0, "url input hidden after setting");
  assert.ok(await page.locator("#ut-yt-host").isVisible(), "floating player shown");
  assert.ok(await page.locator("#ut-rate-badge").isVisible());

  await page.click("#ut-btn-settle");
  assert.strictEqual(await page.getAttribute("#ut-answer-link", "href"), "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  s = await debugState(page);
  assert.strictEqual(s.current.dream.videoId, null);
  assert.strictEqual(await page.locator("#ut-yt-host:visible").count(), 0, "player hidden until the next link");

  // ---- 切換日文 ----
  await page.evaluate(function () { window.I18N.setLang("ja"); });
  assert.ok((await page.textContent("#ut-round-title")).indexOf("ラウンド") >= 0);

  // ---- 同設定再玩 ----
  await page.click("#ut-btn-finish");
  await page.click("#ut-btn-replay");
  s = await debugState(page);
  assert.strictEqual(s.round, 1);
  assert.strictEqual(s.history.length, 0);
  assert.strictEqual(s.config.mode, "dream");

  // ---- 首頁有入口 ----
  await page.goto(BASE.replace("utau/index.html", "index.html"));
  assert.ok(await page.locator("a[href='utau/index.html']").count() > 0);

  assert.deepStrictEqual(errors, []);

  // ================= 儲存空間：persist() 與空間不足檢查 =================
  // navigator.storage 換成可控制的假物件：window.__utFree＝剩餘空間（bytes），persist() 被呼叫就記下來
  var ctx = await browser.newContext();
  await ctx.addInitScript(function () {
    window.__utFree = 1024 * 1024;
    window.__utPersistCalls = 0;
    window.__utPersisted = false;
    window.__utEstimateCalls = 0;
    var proto = Object.getPrototypeOf(navigator.storage);
    proto.estimate = function () { window.__utEstimateCalls++; return Promise.resolve({ usage: 5 * 1024 * 1024, quota: 5 * 1024 * 1024 + window.__utFree }); };
    proto.persisted = function () { return Promise.resolve(window.__utPersisted); };
    proto.persist = function () { window.__utPersistCalls++; window.__utPersisted = true; return Promise.resolve(true); };
  });
  var p2 = await ctx.newPage();
  p2.on("pageerror", function (e) { errors.push(String(e)); });
  await p2.goto(BASE);
  await p2.evaluate(function () { localStorage.setItem("pritest-lang", "zh"); });
  await p2.reload();
  await p2.check("#ut-mode-advanced");
  await p2.waitForSelector("#ut-pack-storage");
  assert.ok((await p2.textContent("#ut-pack-storage")).indexOf("可能被自動清除") >= 0, "not persisted yet");

  // 剩 1MB（低於保留餘裕）→ 擋下、提示分包，題庫不變
  await p2.setInputFiles("#ut-pack-file", packFile);
  await p2.waitForFunction(function () {
    var m = document.getElementById("ut-pack-msg");
    return m && m.textContent.indexOf("空間不足") >= 0;
  });
  assert.ok((await p2.textContent("#ut-pack-msg")).indexOf("out/phone/") >= 0, "space error suggests phone packs");
  assert.ok((await p2.textContent("#ut-pack-status")).indexOf("0") >= 0, "nothing imported");
  assert.strictEqual(await p2.evaluate(function () { return window.__utPersistCalls; }), 1, "persist() requested before import");

  // 空間足夠 → 匯入成功，顯示已同意保留
  await p2.evaluate(function () { window.__utFree = 500 * 1024 * 1024; });
  await p2.setInputFiles("#ut-pack-file", []);
  await p2.setInputFiles("#ut-pack-file", packFile);
  await p2.waitForFunction(function () {
    var m = document.getElementById("ut-pack-msg");
    return m && m.textContent.indexOf("已匯入 2") >= 0;
  });
  assert.ok((await p2.textContent("#ut-pack-storage")).indexOf("已同意保留") >= 0);
  assert.ok((await p2.textContent("#ut-pack-storage")).indexOf("剩餘約 500 MB") >= 0);

  // 空間又變少，但重新匯入同一包：音檔都已存在（會被覆蓋），不需要新空間 → 不擋
  // （訊息和上一次一樣是「已匯入 2」，所以用 estimate() 次數確認這次匯入〔空間檢查＋重新整理〕跑完了）
  var calls = await p2.evaluate(function () { window.__utFree = 1024 * 1024; return window.__utEstimateCalls; });
  await p2.setInputFiles("#ut-pack-file", []);
  await p2.setInputFiles("#ut-pack-file", packFile);
  await p2.waitForFunction(function (n) {
    var m = document.getElementById("ut-pack-msg");
    return window.__utEstimateCalls >= n + 2 && m && m.textContent.indexOf("已匯入") >= 0;
  }, calls);
  assert.ok((await p2.textContent("#ut-pack-msg")).indexOf("空間不足") < 0, "re-import of existing clips is not blocked");

  // ================= 合併匯入：只有部分版本的包不會蓋掉之前匯入的版本（2026-12-28） =================
  var variantsOf = function (id) {
    return p2.evaluate(function (sid) {
      return window.PriTestUtauPack.list().then(function (l) {
        var hit = l.filter(function (x) { return x.id === sid; })[0];
        return hit ? hit.variants : null;
      });
    }, id);
  };
  await p2.evaluate(function () { window.__utFree = 500 * 1024 * 1024; });
  await p2.setInputFiles("#ut-pack-file", []);
  await p2.setInputFiles("#ut-pack-file", extraFile);
  await p2.waitForFunction(function () {
    var m = document.getElementById("ut-pack-msg");
    return m && m.textContent.indexOf("已匯入 1") >= 0;
  });
  var merged = await variantsOf("ja:紅蓮華");
  for (var keep of ["original", "vocal", "guitar", "acap_full", "mode_swap"]) {
    assert.ok(merged.indexOf(keep) >= 0, "merged variants keep " + keep);
  }
  assert.ok((await p2.textContent("#ut-pack-status")).indexOf("2") >= 0, "still 2 songs");
  await p2.click("#ut-level-custom");
  assert.ok(!(await p2.isDisabled("#ut-variant-mode_swap")), "mode_swap becomes pickable after the extra pack");
  // 已勾選的仍可取消；取消後題庫包裡沒有的版本就不能再勾
  if (await p2.isChecked("#ut-variant-backing")) await p2.uncheck("#ut-variant-backing");
  assert.ok(await p2.isDisabled("#ut-variant-backing"), "backing is still absent");

  // 音檔不見了（匯入中斷、瀏覽器清掉部分資料）：那個版本不列出；連原曲都沒有的歌整首不列出
  var dropClip = function (key) {
    return p2.evaluate(function (k) {
      return new Promise(function (resolve, reject) {
        var open = indexedDB.open("pritest-utau-pack");
        open.onsuccess = function () {
          var tx = open.result.transaction("clips", "readwrite");
          tx.objectStore("clips").delete(k);
          tx.oncomplete = function () { open.result.close(); resolve(); };
          tx.onerror = function () { reject(tx.error); };
        };
        open.onerror = function () { reject(open.error); };
      });
    }, key);
  };
  await dropClip("clips/bbb/vocal.m4a");
  var lemon = await variantsOf("ja:Lemon");
  assert.ok(lemon.indexOf("vocal") < 0 && lemon.indexOf("instrumental") >= 0, "missing clip is not listed");
  await dropClip("clips/bbb/original.m4a");
  assert.strictEqual(await variantsOf("ja:Lemon"), null, "a song without its original is not drawn");

  // ================= ZIP64：超過 2GB 的整包（Python 的 ZIP64_LIMIT）要能匯入（2026-12-29 修正「無效題庫包」） =================
  await p2.click("#ut-btn-pack-clear");
  await p2.click("#ut-btn-pack-clear");
  await p2.waitForFunction(function () { return document.getElementById("ut-pack-status").textContent.indexOf("0") >= 0; });
  await p2.setInputFiles("#ut-pack-file", []);
  await p2.setInputFiles("#ut-pack-file", zip64File);
  await p2.waitForFunction(function () {
    var m = document.getElementById("ut-pack-msg");
    return m && (m.textContent.indexOf("已匯入 2") >= 0 || m.textContent.indexOf("有效") >= 0);
  });
  assert.ok((await p2.textContent("#ut-pack-msg")).indexOf("已匯入 2") >= 0, "zip64 pack imports");
  assert.ok((await variantsOf("ja:Lemon")).indexOf("vocal") >= 0, "zip64 pack lists every variant");
  var zip64Clip = await p2.evaluate(function () {
    return window.PriTestUtauPack.list().then(function (l) {
      var song = l.filter(function (x) { return x.id === "ja:Lemon"; })[0];
      return window.PriTestUtauPack.getClip(song, "acap_bbox").then(function (b) { return b.text(); });
    });
  });
  assert.strictEqual(zip64Clip, "fake-audio-bbb-acap_bbox", "zip64 offsets point at the right clip");
  await ctx.close();

  assert.deepStrictEqual(errors, []);
  await browser.close();
  console.log("utau ui_check OK");
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
