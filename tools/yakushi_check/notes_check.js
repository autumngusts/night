// 少女藥師的獨語（yakushi）：圖鑑的手記與小圖檢查。執行：node tools/yakushi_check/notes_check.js
"use strict";
var path = require("path"), assert = require("assert"), S = path.join(__dirname, "..", "..", "static_src");
var H = require(path.join(S, "yakushi_herbs.js"));
["poison", "mineral", "animal", "tonic", "clear", "boudoir"].forEach(function (k) { require(path.join(S, "yakushi_herbs_" + k + ".js")); });
H = globalThis.PriTestYakushiHerbs || H;
var N = require(path.join(S, "yakushi_herb_notes.js")), A = require(path.join(S, "yakushi_herb_art.js"));
var ids = H.list().map(function (h) { return h.id; }).sort();
assert.strictEqual(ids.length, 100);
assert.deepStrictEqual(Object.keys(N.notes).sort(), ids, "每種藥材都要有一則手記");
assert.deepStrictEqual(Object.keys(A.ART).sort(), ids, "每種藥材都要有小圖");
ids.forEach(function (id) {
  assert.ok(A.SHAPE[A.ART[id][0]], "小圖的形狀不存在：" + id);
  var all = N.notes[id] + (N.afterCase[id] ? N.afterCase[id][1] : "");
  assert.ok(N.notes[id].length >= 20 && N.notes[id].length <= 90, "手記的長度：" + id + " " + N.notes[id].length);
  assert.ok(!/[a-z_]{3,}/.test(all), "不可外露 id：" + id);
  assert.ok(!/[0-9０-９一二三四五六七八九十]+(錢重|兩重|克|公克|劑)/.test(all), "不寫劑量：" + id);
  assert.ok(all.indexOf("玄氏") < 0, "手記不提玄氏：" + id);
});
assert.strictEqual(new Set(Object.values(N.notes)).size, 100, "手記不可重複");
Object.keys(N.afterCase).forEach(function (id) { assert.ok(/^case\d$/.test(N.afterCase[id][0]) && N.notes[id], id); });
assert.deepStrictEqual(N.read("banxia", false, function () { return true; }), [], "沒驗過讀不到");
assert.strictEqual(N.read("banxia", true, function () { return false; }).length, 1, "沒通關只有第一段（避免劇透）");
assert.strictEqual(N.read("banxia", true, function (c) { return c === "case0"; }).length, 2);
console.log("notes_check OK");
