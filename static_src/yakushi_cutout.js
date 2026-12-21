// 少女藥師的獨語：立繪自動去背（2026-12-21）。
// 立繪是白底的不透明圖（640×935），劇情演出要讓人物站在場景插圖上，所以在瀏覽器裡用 canvas 去掉底色：
//   1. 底色取圖片最上面 4 列的中位數，再往下逐列追蹤左右邊緣的顏色（底色上下漸層的立繪也能對上）
//   2. 「和該列底色差不多（各色差 ≤ OUTER）且不比底色亮」的像素分成相連的區塊，整塊幾乎就是底色（色差中位數 ≤ CORE）才去掉；
//      白衣、圍裙等「接近白但不是底色」的區塊保留（碰到圖片邊緣也一樣）
//   3. 透明邊往內收 2px、再柔化 1px，去掉白邊
// 圖本身已經有透明背景（左上角不是不透明）就原樣使用；canvas 讀不到像素（例如 file://）時也原樣使用。
// 結果以 blob URL 快取，同一張圖只處理一次。之後美術若改交去背 PNG／WebP，這裡會自動略過。
(function () {
  "use strict";
  var OUTER = 30, CORE = 5, MIN_AREA = 10, BRIGHT = 10;
  var cache = {}, waiting = {}, queue = [], busy = false;

  // 一維的最小／最大值濾波（r＝半徑），水平、垂直各跑一次＝方形核
  function morph(src, w, h, r, isMax) {
    var tmp = new Uint8Array(src.length), out = new Uint8Array(src.length), x, y, k, v, i;
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        v = isMax ? 0 : 1;
        for (k = -r; k <= r; k++) {
          var xx = x + k;
          if (xx < 0 || xx >= w) continue;
          i = src[y * w + xx];
          if (isMax ? i > v : i < v) v = i;
        }
        tmp[y * w + x] = v;
      }
    }
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        v = isMax ? 0 : 1;
        for (k = -r; k <= r; k++) {
          var yy = y + k;
          if (yy < 0 || yy >= h) continue;
          i = tmp[yy * w + x];
          if (isMax ? i > v : i < v) v = i;
        }
        out[y * w + x] = v;
      }
    }
    return out;
  }

  // 傳回處理後的 canvas；不用處理（已透明）或讀不到像素時傳回 null
  function cutCanvas(img) {
    var w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h) return null;
    var cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    var cx = cv.getContext("2d");
    if (!cx) return null;
    cx.drawImage(img, 0, 0);
    var id;
    try { id = cx.getImageData(0, 0, w, h); } catch (e) { return null; }
    var px = id.data, n = w * h, i, x, y;
    if (px[3] < 250) return null;
    // 中位數（不是平均）：髮簪、頭髮碰到頂端的立繪（例：玄氏）平均會被拉偏
    var rows = Math.min(4, h), cnt = w * rows, hr = new Uint32Array(256), hg = new Uint32Array(256), hb = new Uint32Array(256);
    for (i = 0; i < cnt; i++) { hr[px[i * 4]]++; hg[px[i * 4 + 1]]++; hb[px[i * 4 + 2]]++; }
    function median(hist) { var acc = 0, v; for (v = 0; v < 256; v++) { acc += hist[v]; if (acc * 2 >= cnt) return v; } return 255; }
    var r = median(hr), g = median(hg), b = median(hb);
    // 逐列的底色參考：有些立繪底色上暗下亮（例：月棠 worry，上 221 → 下 245）。從頂端往下追：
    // 左右邊緣各 4px 若幾乎同色（平坦）就是一個取樣；兩邊都能用時取和目前參考色較接近的一邊（不平均，
    // 免得碰到邊緣的淺色衣服把參考色帶偏，例：飛桐 laugh 右下），差 ≤ 6 才採用，參考色往它靠 30%。
    // 兩邊都被衣服擋住的列沿用上一列；連續 40 列都對不上時放寬到 15 重新對準
    var refR = new Float32Array(h), refG = new Float32Array(h), refB = new Float32Array(h), miss = 0;
    function side(y, x0) {
      var o = (y * w + x0) * 4, lo = [255, 255, 255], hi = [0, 0, 0], sum = [0, 0, 0], c, q;
      for (q = 0; q < 4; q++) for (c = 0; c < 3; c++) {
        var v = px[o + q * 4 + c];
        if (v < lo[c]) lo[c] = v;
        if (v > hi[c]) hi[c] = v;
        sum[c] += v;
      }
      for (c = 0; c < 3; c++) if (hi[c] - lo[c] > 3) return null;
      return [sum[0] / 4, sum[1] / 4, sum[2] / 4];
    }
    for (y = 0; y < h; y++) {
      var tol = miss > 40 ? 15 : 6, best = null, bestD = 999, sides = [side(y, 0), side(y, w - 4)];
      for (var si = 0; si < 2; si++) {
        var sv = sides[si];
        if (!sv) continue;
        var sd = Math.max(Math.abs(sv[0] - r), Math.abs(sv[1] - g), Math.abs(sv[2] - b));
        if (sd <= tol && sd < bestD) { best = sv; bestD = sd; }
      }
      if (best) { r += (best[0] - r) * 0.3; g += (best[1] - g) * 0.3; b += (best[2] - b) * 0.3; miss = 0; } else miss++;
      refR[y] = r; refG[y] = g; refB[y] = b;
    }
    // 色差（各色取最大）。比該列底色「亮」超過 BRIGHT 的像素一定不是底色（白毛領、白衣常比灰白底色亮），直接當成人物
    var d = new Uint8Array(n);
    for (i = 0; i < n; i++) {
      y = (i / w) | 0;
      var pr = px[i * 4], pg = px[i * 4 + 1], pb = px[i * 4 + 2];
      if ((pr + pg + pb - refR[y] - refG[y] - refB[y]) / 3 > BRIGHT) { d[i] = 255; continue; }
      var dr = Math.abs(pr - refR[y]), dg = Math.abs(pg - refG[y]), db = Math.abs(pb - refB[y]);
      var m = dr > dg ? dr : dg;
      m = m > db ? m : db;
      d[i] = m > 255 ? 255 : m;
    }
    // 2. 把「和底色差 ≤ OUTER」的像素分成一塊一塊相連的區塊，逐塊判斷：
    //    區塊的色差中位數 ≤ CORE（整塊幾乎就是底色）且不是零星雜點（≥ MIN_AREA，蕾絲網眼裡的底色也算）→ 底色，去掉；
    //    其他（白衣、圍裙、衣領）保留。眼睛反光、白毛等比底色亮的已在上一步排除。
    //    不管區塊在哪裡、有沒有碰到邊：被頭髮、手臂包住的底色也去掉；碰到下緣的白圍裙、白裙因為色差中位數高，不會被吃掉。
    //    （2026-12-21 量過：真正的底色區塊中位數 0～4；白衣領 7～8、圍裙與白袍 20～29）
    var seen = new Uint8Array(n), drop = new Uint8Array(n), list = new Int32Array(n), hist = new Uint32Array(OUTER + 1);
    for (var start = 0; start < n; start++) {
      if (seen[start] || d[start] > OUTER) continue;
      var len = 0, head = 0, k;
      seen[start] = 1; list[len++] = start;
      for (k = 0; k <= OUTER; k++) hist[k] = 0;
      while (head < len) {
        i = list[head++];
        hist[d[i]]++;
        x = i % w;
        if (x > 0 && !seen[i - 1] && d[i - 1] <= OUTER) { seen[i - 1] = 1; list[len++] = i - 1; }
        if (x < w - 1 && !seen[i + 1] && d[i + 1] <= OUTER) { seen[i + 1] = 1; list[len++] = i + 1; }
        if (i >= w && !seen[i - w] && d[i - w] <= OUTER) { seen[i - w] = 1; list[len++] = i - w; }
        if (i < n - w && !seen[i + w] && d[i + w] <= OUTER) { seen[i + w] = 1; list[len++] = i + w; }
      }
      if (len < MIN_AREA) continue;
      var acc = 0, med = 0;
      for (k = 0; k <= OUTER; k++) { acc += hist[k]; if (acc * 2 >= len) { med = k; break; } }
      if (med <= CORE) for (k = 0; k < len; k++) drop[list[k]] = 1;
    }
    // 3. alpha：背景 0、人物 1 → 收 2px → 3×3 平均柔化
    var keep = new Uint8Array(n);
    for (i = 0; i < n; i++) keep[i] = drop[i] ? 0 : 1;
    keep = morph(keep, w, h, 2, false);
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        var s = 0, c = 0;
        for (var oy = -1; oy <= 1; oy++) {
          var yy = y + oy;
          if (yy < 0 || yy >= h) continue;
          for (var ox = -1; ox <= 1; ox++) {
            var xx = x + ox;
            if (xx < 0 || xx >= w) continue;
            s += keep[yy * w + xx]; c++;
          }
        }
        px[(y * w + x) * 4 + 3] = Math.round(255 * s / c);
      }
    }
    cx.putImageData(id, 0, 0);
    return cv;
  }

  function finish(src, url) {
    cache[src] = url;
    var list = waiting[src] || [];
    delete waiting[src];
    list.forEach(function (cb) { cb(url); });
  }

  // 一次處理一張（每張約數十毫秒），處理完再排下一張，避免一次卡住畫面
  function pump() {
    if (busy || !queue.length) return;
    busy = true;
    var src = queue.shift(), img = new Image();
    function next(url) { finish(src, url); busy = false; setTimeout(pump, 0); }
    img.onload = function () {
      var cv = null;
      try { cv = cutCanvas(img); } catch (e) { cv = null; }
      if (!cv) { next(src); return; }
      if (cv.toBlob && window.URL && URL.createObjectURL) {
        cv.toBlob(function (blob) { next(blob ? URL.createObjectURL(blob) : src); }, "image/webp", 0.9);
      } else {
        try { next(cv.toDataURL("image/png")); } catch (e2) { next(src); }
      }
    };
    img.onerror = function () { next(src); };
    img.src = src;
  }

  // 去背後的網址；還沒處理好就排進佇列，好了再呼叫 cb
  function get(src, cb) {
    if (!src) return;
    if (Object.prototype.hasOwnProperty.call(cache, src)) { if (cb) cb(cache[src]); return; }
    if (waiting[src]) { if (cb) waiting[src].push(cb); return; }
    waiting[src] = cb ? [cb] : [];
    queue.push(src);
    pump();
  }
  // 已處理好的網址（還沒好就是 null）：畫面重繪時直接放進 src，同一個人說下一句不會閃
  function peek(src) { return src && Object.prototype.hasOwnProperty.call(cache, src) ? cache[src] : null; }
  // 把 root 裡 <img data-ys-cut="原圖"> 換成去背圖，載好才加 ys-ready（CSS 由透明淡入）
  function apply(root) {
    var list = root ? root.querySelectorAll("img[data-ys-cut]") : [];
    for (var i = 0; i < list.length; i++) {
      (function (img) {
        var src = img.getAttribute("data-ys-cut");
        get(src, function (url) {
          if (img.getAttribute("data-ys-cut") !== src) return;
          img.removeAttribute("data-ys-cut");
          img.onload = function () { img.classList.add("ys-ready"); };
          img.src = url;
        });
      })(list[i]);
    }
  }

  window.PriTestYakushiCutout = { get: get, peek: peek, apply: apply, prefetch: function (list) { (list || []).forEach(function (s) { get(s); }); } };
})();
