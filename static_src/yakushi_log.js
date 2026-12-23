// 少女藥師的獨語（yakushi）：文本回顧。讀過的文字以「一段」為單位記在存檔裡：{h: 標題, l: [{w: 說話者, t: 文字}]}。
// 案件的記在 run.log（結案後留在 cases[id].log），地圖上的日常記在 save.dayLog。不碰 DOM。
// 正在播的一段多一個 r＝讀到第幾句，回顧只顯示到那裡；播完、略過就拿掉。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  var DAY_MAX = 120;   // 日常只留最近這麼多段

  function same(a, b) { return a.t === b.t && (a.w || "") === (b.w || ""); }
  // 重看同一段（含只有前半或後半：追問重播沒有「得到…」、結局中途離開後接著播）不重複記。回傳從第幾句開始，沒有就 -1
  function offsetIn(blk, h, lines) {
    if (blk.h !== h || blk.l.length < lines.length) return -1;
    var offs = [0, blk.l.length - lines.length];
    for (var k = 0; k < offs.length; k++) if (lines.every(function (ln, i) { return same(blk.l[offs[k] + i], ln); })) return offs[k];
    return -1;
  }
  function add(list, h, lines, max) { var o = open(list, h, lines, max); return o && o.fresh ? o.blk : null; }
  // open(list, 標題, lines, max) → {blk, off, fresh}；空的回 null。已經記過就回原本那一段
  function open(list, h, lines, max) {
    lines = (lines || []).filter(function (ln) { return ln && ln.t; }).map(function (ln) { return ln.w ? { w: ln.w, t: ln.t } : { t: ln.t }; });
    h = h || "";
    if (!Array.isArray(list) || !lines.length) return null;
    for (var i = 0; i < list.length; i++) { var off = offsetIn(list[i], h, lines); if (off >= 0) return { blk: list[i], off: off, fresh: false }; }
    var blk = { h: h, l: lines };
    list.push(blk);
    if (max && list.length > max) list.splice(0, list.length - max);
    return { blk: blk, off: 0, fresh: true };
  }
  // 壞掉或手改過的存檔：只留格式正確的。keepRead：保留「讀到第幾句」（結局會重播，還不能整段顯示）
  function clean(list, keepRead) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (b) { return b && typeof b === "object" && Array.isArray(b.l); }).map(function (b) {
      var o = { h: typeof b.h === "string" ? b.h : "", l: b.l.filter(function (ln) { return ln && typeof ln.t === "string"; })
        .map(function (ln) { return typeof ln.w === "string" && ln.w ? { w: ln.w, t: ln.t } : { t: ln.t }; }) };
      if (keepRead && b.r > 0) o.r = Math.floor(b.r);
      return o;
    }).filter(function (b) { return b.l.length; });
  }
  var api = { DAY_MAX: DAY_MAX, add: add, open: open, clean: clean };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PriTestYakushiLog = api;
})();
