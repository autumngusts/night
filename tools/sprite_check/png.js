// 依存なしの PNG 読み書き（8bit RGBA / 非インターレース）。
// 切り出しと検査に必要な最小限だけ。
const zlib = require("zlib");
const fs = require("fs");

function decode(file) {
  const b = fs.readFileSync(file);
  const w = b.readUInt32BE(16);
  const h = b.readUInt32BE(20);
  const depth = b[24];
  const ctype = b[25];
  const interlace = b[28];
  // ctype 6 = RGBA、2 = RGB（アルファ無し）。生成サービスは後者を返すことがあり、
  // その場合「透過」は市松模様として画素に焼き込まれている。読めないと判別もできないので
  // どちらも受ける。RGB は読み込み時に alpha=255 を足して RGBA に揃える。
  // ctype 3 = 8bit 調色盤（PLTE＋tRNS）。2026-12-08 起 static_src/images/sprites/ 的成品
  // 會用 tools/sprite_check/sprite_shrink.py 量化成 256 色以縮小容量，verify 的格子檢查要讀得到。
  if (depth !== 8 || (ctype !== 6 && ctype !== 2 && ctype !== 3) || interlace !== 0) {
    throw new Error("only 8bit RGB/RGBA/palette non-interlaced supported (got depth=" + depth + " ctype=" + ctype + ")");
  }
  const srcBpp = ctype === 6 ? 4 : ctype === 3 ? 1 : 3;
  let off = 8;
  const idat = [];
  let plte = null;
  let trns = null;
  while (off < b.length - 8) {
    const len = b.readUInt32BE(off);
    const type = b.toString("ascii", off + 4, off + 8);
    if (type === "PLTE") plte = b.subarray(off + 8, off + 8 + len);
    if (type === "tRNS") trns = b.subarray(off + 8, off + 8 + len);
    if (type === "IDAT") idat.push(b.subarray(off + 8, off + 8 + len));
    if (type === "IEND") break;
    off += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = srcBpp;
  const stride = w * bpp;
  const px = Buffer.alloc(h * stride);
  let p = 0;
  for (let y = 0; y < h; y++) {
    const ft = raw[p++];
    const line = raw.subarray(p, p + stride);
    p += stride;
    const cur = px.subarray(y * stride, (y + 1) * stride);
    const prev = y > 0 ? px.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0;
      const bb = prev ? prev[x] : 0;
      const c = prev && x >= bpp ? prev[x - bpp] : 0;
      let v = line[x];
      if (ft === 1) v = v + a;
      else if (ft === 2) v = v + bb;
      else if (ft === 3) v = v + ((a + bb) >> 1);
      else if (ft === 4) {
        const pp = a + bb - c;
        const pa = Math.abs(pp - a), pb = Math.abs(pp - bb), pc = Math.abs(pp - c);
        v = v + (pa <= pb && pa <= pc ? a : pb <= pc ? bb : c);
      }
      cur[x] = v & 0xff;
    }
  }
  if (srcBpp === 4) return { width: w, height: h, data: px, hadAlpha: true };
  if (ctype === 3) {
    if (!plte) throw new Error("palette PNG without PLTE");
    const out = Buffer.alloc(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      const k = px[i];
      out[i * 4] = plte[k * 3];
      out[i * 4 + 1] = plte[k * 3 + 1];
      out[i * 4 + 2] = plte[k * 3 + 2];
      out[i * 4 + 3] = trns && k < trns.length ? trns[k] : 255;
    }
    return { width: w, height: h, data: out, hadAlpha: !!trns };
  }
  // RGB → RGBA（alpha は全て 255）。呼び出し側が「元からアルファが無かった」ことを
  // 判別できるよう hadAlpha を返す。
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0, j = 0; i < w * h; i++, j += 3) {
    rgba[i * 4] = px[j];
    rgba[i * 4 + 1] = px[j + 1];
    rgba[i * 4 + 2] = px[j + 2];
    rgba[i * 4 + 3] = 255;
  }
  return { width: w, height: h, data: rgba, hadAlpha: false };
}

const CRC_TABLE = (function () {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

function encode(file, w, h, px) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  // 適応フィルタ。全行 filter 0（None）で書くと写真的な画像は圧縮が効かない。
  // PNG 標準の heuristic（各フィルタを試して絶対値和が最小のものを選ぶ）で 2~4 割縮む。
  const stride = w * 4;
  const raw = Buffer.alloc(h * (stride + 1));
  const bpp = 4;
  const cand = [Buffer.alloc(stride), Buffer.alloc(stride), Buffer.alloc(stride), Buffer.alloc(stride), Buffer.alloc(stride)];
  for (let y = 0; y < h; y++) {
    const cur = px.subarray(y * stride, (y + 1) * stride);
    const prev = y > 0 ? px.subarray((y - 1) * stride, y * stride) : null;
    let best = 0, bestSum = Infinity;
    for (let f = 0; f < 5; f++) {
      const o = cand[f];
      let sum = 0;
      for (let x = 0; x < stride; x++) {
        const a = x >= bpp ? cur[x - bpp] : 0;
        const b = prev ? prev[x] : 0;
        const c = prev && x >= bpp ? prev[x - bpp] : 0;
        let v;
        if (f === 0) v = cur[x];
        else if (f === 1) v = cur[x] - a;
        else if (f === 2) v = cur[x] - b;
        else if (f === 3) v = cur[x] - ((a + b) >> 1);
        else {
          const pp = a + b - c;
          const pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
          v = cur[x] - (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
        }
        v &= 0xff;
        o[x] = v;
        sum += v < 128 ? v : 256 - v;
      }
      if (sum < bestSum) { bestSum = sum; best = f; }
    }
    raw[y * (stride + 1)] = best;
    cand[best].copy(raw, y * (stride + 1) + 1);
  }
  fs.writeFileSync(
    file,
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk("IHDR", ihdr),
      chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
      chunk("IEND", Buffer.alloc(0)),
    ])
  );
}

function crop(img, x0, y0, w, h) {
  const out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    const sy = y0 + y;
    if (sy < 0 || sy >= img.height) continue;
    const srcStart = (sy * img.width + x0) * 4;
    img.data.copy(out, y * w * 4, srcStart, srcStart + w * 4);
  }
  return out;
}

module.exports = { decode, encode, crop };
