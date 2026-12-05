// 賽狗賽狗（saigo）：3D 建模與轉播畫面（three.js r149，第一次用到時才載入 #sg-app[data-three-src]）。
// 只負責「畫」：狗的模型依犬種參數程序生成（體型、腿長、吻長、耳、尾、花紋、毛色），動作依模擬記錄的模式（跑、跳、鑽、游、接飛盤、吃、坐…）計算。
// 鏡頭：tv 轉播導播（側拍／直升機／正面／關卡定點／終點）、chase 跟拍、pov 第一視角、aerial 空拍。
// 名次與結果完全由 saigo_core.js 的模擬決定，這裡只依時間內插播放，所以每台裝置畫的是同一場比賽。
(function () {
  "use strict";

  var D = window.PriTestSaigoData;
  var Core = window.PriTestSaigoCore;
  var M = Core.MODE;
  var SIZE_SCALE = [0, 0.42, 0.55, 0.72, 0.9, 1.08];
  // 跑道條數與半寬：關卡賽 6 條；真賽狗（搶道）依出走頭數（8 條）。create() 依出賽表設定（同時只會有一個比賽畫面）
  var NL = 6, CROWD = false;
  var HALF_W = 3 * Core.LANE_W + 1.2;   // 跑道半寬
  function setLanes(card) {
    CROWD = !!(card && card.mode === "real" && card.course);
    NL = CROWD ? card.dogs.length : 6;
    HALF_W = (NL / 2) * Core.LANE_W + 1.2;
  }
  // 第 k 條跑道（＝關卡道具的第 k 組）的橫向位置；6 條時與 Core.laneOff 相同
  function laneOff(k) { return ((NL - 1) / 2 - k) * Core.LANE_W; }
  // 狗目前用的是第幾組道具：關卡賽＝自己的枠；真賽狗＝依橫向位置最近的那一組
  function laneKeyOf(i, off) { return CROWD ? clamp(Math.round((NL - 1) / 2 - (off || 0) / Core.LANE_W), 0, NL - 1) : i; }
  var WATER_TOP = 0.32;                 // 游泳池水面高度
  var loading = null;

  function available() {
    try {
      var c = document.createElement("canvas");
      return !!(window.WebGLRenderingContext && (c.getContext("webgl") || c.getContext("experimental-webgl")));
    } catch (e) { return false; }
  }
  function load() {
    if (window.THREE) return Promise.resolve(window.THREE);
    if (loading) return loading;
    var app = document.getElementById("sg-app"), src = app && app.getAttribute("data-three-src");
    loading = new Promise(function (resolve, reject) {
      if (!src) { reject(new Error("no three src")); return; }
      var s = document.createElement("script");
      s.src = src;
      s.onload = function () { resolve(window.THREE); };
      s.onerror = function () { loading = null; reject(new Error("three.js load failed")); };
      document.head.appendChild(s);
    });
    return loading;
  }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function sizeScale(breedId) { var b = D.BREED_BY_ID[breedId] || D.BREEDS[0]; return SIZE_SCALE[b.size]; }

  // 路上一點（超出 0〜L 時沿起點／終點方向延伸）→ three 座標
  function P(course, s, off) {
    var L = course.length;
    if (s < 0 || s > L) {
      var e = Core.pointAt(course, s < 0 ? 0 : L, off), d = s < 0 ? s : s - L;
      return { x: e.x + Math.cos(e.h) * d, z: e.y + Math.sin(e.h) * d, h: e.h };
    }
    var p = Core.pointAt(course, s, off);
    return { x: p.x, z: p.y, h: p.h };
  }

  function mat(T, color, o) {
    var opts = { color: color, roughness: 0.75, metalness: 0.02, flatShading: true };
    Object.keys(o || {}).forEach(function (k) { opts[k] = o[k]; });
    return new T.MeshStandardMaterial(opts);
  }
  function mesh(T, geo, m, cast) { var x = new T.Mesh(geo, m); if (cast) x.castShadow = true; return x; }

  // 號碼布／號碼牌的貼圖
  function numberTex(T, gate, round) {
    var c = document.createElement("canvas"); c.width = c.height = 64;
    var g = c.getContext("2d");
    g.fillStyle = D.GATE_COLORS[gate];
    if (round) { g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.fill(); g.lineWidth = 3; g.strokeStyle = "#333"; g.stroke(); }
    else g.fillRect(0, 0, 64, 64);
    g.fillStyle = D.GATE_TEXT[gate];
    g.font = "bold 44px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(String(gate + 1), 32, 35);
    var tx = new T.CanvasTexture(c);
    return tx;
  }

  // ---------------- 狗的模型 ----------------
  // 2026-12-04 改寫成較寫實的程序生成：每個部位都是「斷面沿路徑變化」的管狀網格（tubeGeo），
  // 深胸、收腰、大腿肌肉、三節關節的腿（肩肘腕／髖膝跗）、有額段的頭與下顎；
  // 花紋（白腹、斑點、鞍型、面罩、tan points）用頂點色畫，毛流用共用的貼圖（map＋bumpMap）。
  // 模型朝 +X，原點在地面。回傳 { root, body, head, neck, legs, tail, ... }，給動畫與鏡頭用。

  // 毛型：0 短毛、1 雙層中長毛（頸部毛領）、2 長毛（腿後、尾巴、耳朵飾毛）、3 蓬鬆
  var COAT = {
    shiba: 1, akita: 1, husky: 1, malamute: 1, gsd: 1, corgi: 1, kai: 1, hokkaido: 1, shikoku: 1, mix: 1, schnauzer: 1, basenji: 0,
    golden: 2, border: 2, afghan: 2, saluki: 2, sheltie: 2, aussie: 2, bernese: 2, newfie: 2, stbernard: 2, maltese: 2, shihtzu: 2, yorkie: 2,
    samoyed: 3, pomeranian: 3, chowchow: 3, poodle: 3, toypoodle: 3
  };

  // three r149 的 bump 比 RMD（three 0.186）強約 10 倍，數值共用 RMD 的再乘上這個係數
  var BUMP = 0.1, SKIN_BUMP = 0.025;   // 皮膚是三平面投影、用螢幕上的微分算 bump，r149 下要更弱
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function hash3(i, j, k, s) { var h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647) ^ s; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function sm(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // 毛流貼圖（灰階、可平鋪）：沿 u 方向的細毛筆觸；同一種毛型共用
  var furCache = {};
  function furTex(T, kind) {
    if (furCache[kind]) return furCache[kind];
    var N = 256, c = document.createElement("canvas"); c.width = c.height = N;
    var g = c.getContext("2d"), r = rng(911 + kind * 17);
    g.fillStyle = "rgb(226,226,226)"; g.fillRect(0, 0, N, N);
    var count = [1500, 1900, 2300, 2600][kind], len = [5, 9, 15, 9][kind], curl = kind === 3 ? 2.6 : kind === 2 ? 0.5 : 0.3;
    g.lineCap = "round";
    for (var i = 0; i < count; i++) {
      var x = r() * N, y = r() * N, l = len * (0.5 + r()), a = (r() - 0.5) * curl;
      var v = r() < 0.55 ? Math.floor(178 + r() * 40) : Math.floor(240 + r() * 15);
      g.strokeStyle = "rgba(" + v + "," + v + "," + v + "," + (0.22 + r() * 0.35).toFixed(2) + ")";
      g.lineWidth = 0.7 + r() * (kind === 0 ? 0.5 : 1.2);
      var dx = Math.cos(a) * l, dy = Math.sin(a) * l * (kind === 3 ? 1 : 0.35);
      for (var ox = -N; ox <= N; ox += N) for (var oy = -N; oy <= N; oy += N) {
        if (x + ox + Math.max(dx, 0) < -2 || x + ox + Math.min(dx, 0) > N + 2 || y + oy + Math.max(dy, 0) < -2 || y + oy + Math.min(dy, 0) > N + 2) continue;
        g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + dx, y + oy + dy); g.stroke();
      }
    }
    var tx = new T.CanvasTexture(c);
    tx.wrapS = tx.wrapT = T.RepeatWrapping;
    tx.userData.shared = true;
    furCache[kind] = tx;
    return tx;
  }

  // 關鍵斷面 → 細分斷面：位置用 Catmull-Rom、半徑用 smoothstep
  // key＝[x, y, top, bot, w]：top/bot＝路徑法線方向（上／下）的半徑，w＝側面（z）的半徑
  function dense(keys, per) {
    var out = [], n = keys.length;
    function k(i) { return keys[clamp(i, 0, n - 1)]; }
    for (var i = 0; i < n - 1; i++) {
      for (var s = 0; s < per; s++) {
        var t = s / per, t2 = t * t, t3 = t2 * t;
        var p0 = k(i - 1), p1 = k(i), p2 = k(i + 1), p3 = k(i + 2), q = [];
        for (var c = 0; c < 2; c++) q.push(0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3));
        // 半徑も Catmull-Rom（smoothstep だと各キーで傾きが 0 になり、表面にキーごとの段の輪が出る）
        for (c = 2; c < 5; c++) q.push(crR(p0[c], p1[c], p2[c], p3[c], t));
        out.push(q);
      }
    }
    out.push(keys[n - 1].slice());
    return out;
  }

  // 小さな部品（指・爪）を 1 つの網格に：{ g, s（拡大）, p（位置）, r（z 回転）, c（色） }
  function mergeParts(T, parts) {
    var pos = [], nrm = [], col = [], uvs = [], idx = [], m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
    parts.forEach(function (o) {
      var g = o.g;
      m4.compose(new T.Vector3(o.p[0], o.p[1], o.p[2]), q.setFromEuler(e.set(0, 0, o.r || 0)), new T.Vector3(o.s[0], o.s[1], o.s[2]));
      g.applyMatrix4(m4);
      var base = pos.length / 3, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
      for (var i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nrm.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(o.c[0], o.c[1], o.c[2]); uvs.push(U ? U.getX(i) : 0, U ? U.getY(i) * 0.5 : 0); }
      var I = g.index; for (var j = 0; j < I.count; j++) idx.push(base + I.getX(j));
      g.dispose();
    });
    var out = new T.BufferGeometry();
    out.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    out.setAttribute("normal", new T.Float32BufferAttribute(nrm, 3));
    out.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    out.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
    out.setIndex(idx);
    return out;
  }

  // 耳の殻：根元（u=0）から先（u=1）へ、幅は z、薄い方向は x（+x＝耳の内側）。中央が後ろに凹む（cup）。
  // 表と裏の 2 枚は縁（v=±1）で厚さ 0 になって閉じる。shape "flap" は垂れ耳（中ほどが広く先が丸い）。
  // inner=true なら内側だけの一回り小さい面（内耳の色）を返す。
  function earShell(T, w, h, cup, th, shape, inner) {
    var NU = 16, NV = 12, pos = [], uv = [], idx = [];
    function hw(u) {
      if (shape === "flap") return w * (0.55 + 0.45 * Math.sin(Math.min(1, u / 0.6) * Math.PI / 2)) * (u > 0.72 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.72) / 0.28, 2))) : 1) + 0.002;
      if (shape === "fold") return w * Math.pow(Math.max(0, 1 - u * 0.9), 0.55) + 0.003;
      return w * Math.pow(Math.max(0, 1 - u * 0.97), 0.78) * (1 - 0.15 * u * u) + 0.0015;
    }
    function pt(u, v, side) {
      var hwu = hw(u), t = th * (1 - 0.55 * u) * Math.sqrt(Math.max(0, 1 - v * v));
      var xm = -cup * hwu * (1 - v * v) + (shape === "flap" ? 0 : 0.25 * cup * hwu * u);
      var px = xm + side * t * 0.5, py = u * h;
      // "fold"：半立耳。上 4 割を前（+x）へ折り返す
      if (shape === "fold" && u > 0.5) {
        var a = 1.5 * sm(0.5, 0.8, u), dy = py - 0.5 * h;
        return [px * Math.cos(a) + dy * Math.sin(a), 0.5 * h - px * Math.sin(a) + dy * Math.cos(a), v * hwu];
      }
      return [px, py, v * hwu];
    }
    var sides = inner ? [1] : [-1, 1];
    sides.forEach(function (side, si) {
      var base = pos.length / 3;
      for (var i = 0; i <= NU; i++) for (var j = 0; j <= NV; j++) {
        var u = i / NU, v = j / NV * 2 - 1;
        if (inner) { u = 0.06 + u * 0.78; v *= 0.68; }
        var p = pt(u, v, side);
        if (inner) p[0] += 0.0012;
        pos.push(p[0], p[1], p[2]); uv.push(v * 1.5, u * 3);
      }
      for (var i2 = 0; i2 < NU; i2++) for (var j2 = 0; j2 < NV; j2++) {
        var a = base + i2 * (NV + 1) + j2, b2 = a + 1, c = a + NV + 1, d = c + 1;
        // 裏（side −1）は −x 向き、表（+1）は +x 向き
        if ((side > 0) === (h > 0)) idx.push(a, c, b2, b2, c, d); else idx.push(a, b2, c, b2, d, c);
      }
    });
    var g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  // 管狀網格：secs＝細分後的斷面（路徑在 XY 平面），opt.paint(u, ca, sa, x, y, z) → [r,g,b]
  // ca＝cos（+1＝路徑法線的「上」側），sa＝sin（+1＝+Z 側）；opt.a0/a1 只做一部分弧面（背布用）
  function tubeGeo(T, secs, opt) {
    opt = opt || {};
    var M2 = opt.ring || 14, a0 = opt.a0 === undefined ? 0 : opt.a0, a1 = opt.a1 === undefined ? Math.PI * 2 : opt.a1;
    var full = opt.a0 === undefined, n = secs.length, pos = [], col = [], uv = [], idx = [];
    var arc = [0], i, j;
    for (i = 1; i < n; i++) arc.push(arc[i - 1] + Math.hypot(secs[i][0] - secs[i - 1][0], secs[i][1] - secs[i - 1][1]));
    var total = arc[n - 1] || 1, uvS = opt.uvScale || 0.16;
    for (i = 0; i < n; i++) {
      var pa = secs[Math.max(0, i - 1)], pb = secs[Math.min(n - 1, i + 1)];
      var tx = pb[0] - pa[0], ty = pb[1] - pa[1], tl = Math.hypot(tx, ty) || 1;
      tx /= tl; ty /= tl;
      var nx = -ty, ny = tx, s = secs[i];
      for (j = 0; j <= M2; j++) {
        var a = a0 + (a1 - a0) * j / M2, ca = Math.cos(a), sa = Math.sin(a), r = ca >= 0 ? s[2] : s[3];
        var x = s[0] + nx * r * ca, y = s[1] + ny * r * ca, z = s[4] * sa;
        pos.push(x, y, z);
        if (opt.unitUV) uv.push(arc[i] / total, j / M2);
        else uv.push(arc[i] / uvS, (a / (Math.PI * 2)) * (opt.perim || 0.9) / uvS);
        var cc = opt.paint ? opt.paint(arc[i] / total, ca, sa, x, y, z) : [1, 1, 1];
        col.push(cc[0], cc[1], cc[2]);
      }
    }
    for (i = 0; i < n - 1; i++) for (j = 0; j < M2; j++) {
      var p = i * (M2 + 1) + j, q = p + M2 + 1;
      idx.push(p, p + 1, q, p + 1, q + 1, q);
    }
    var g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    if (full) {
      // 接縫兩側的頂點位置相同但 uv 不同：把法線平均，避免背上出現一條線
      var nm = g.attributes.normal;
      for (i = 0; i < n; i++) {
        var p0 = i * (M2 + 1), p1 = p0 + M2;
        var ax = nm.getX(p0) + nm.getX(p1), ay = nm.getY(p0) + nm.getY(p1), az = nm.getZ(p0) + nm.getZ(p1), al = Math.hypot(ax, ay, az) || 1;
        nm.setXYZ(p0, ax / al, ay / al, az / al); nm.setXYZ(p1, ax / al, ay / al, az / al);
      }
    }
    return g;
  }

  // 犬種花紋：回傳 (部位, u, ca, sa, x, y, z) → c2 的比例（0＝主色 c1，1＝副色 c2）
  function lumOf(c) { return 0.3 * c.r + 0.59 * c.g + 0.11 * c.b; }
  function patternFn(b, C1, C2, bl) {
    var pat = b.model.pat, diff = lumOf(C2) - lumOf(C1), seed = hashStr(b.id);
    var p4 = pat !== 4 ? "" : diff > 0.42 ? "light" : diff < -0.15 ? "dark" : "tan";
    function spot(x, y, z, cell) {
      var best = 0, ix = Math.floor(x / cell), iy = Math.floor(y / cell), iz = Math.floor(z / cell);
      for (var a = -1; a <= 1; a++) for (var c = -1; c <= 1; c++) for (var e = -1; e <= 1; e++) {
        var I = ix + a, J = iy + c, K = iz + e;
        if (hash3(I, J, K, seed) > 0.62) continue;
        var cx = (I + hash3(I, J, K, seed + 1)) * cell, cy = (J + hash3(I, J, K, seed + 2)) * cell, cz = (K + hash3(I, J, K, seed + 3)) * cell;
        var rad = cell * (0.22 + 0.2 * hash3(I, J, K, seed + 4)), d = Math.hypot(x - cx, y - cy, z - cz);
        best = Math.max(best, sm(rad, rad * 0.7, d));
      }
      return best;
    }
    return function (part, u, ca, sa, x, y, z) {
      var xf = x / (0.45 * bl);
      if (part === "mus") return pat === 2 ? spot(x + 9, y, z, 0.085) : 0;
      if (pat === 2) {
        if (part === "ear") return 0.55;
        if (part === "paw") return 0;
        return spot(x + (part === "head" ? 3 : part === "neck" ? 1.5 : 0), y, z, part === "torso" ? 0.085 : 0.06);
      }
      if (pat === 1 || p4 === "light") {
        if (part === "torso") return Math.max(sm(-0.05, -0.5, ca), sm(0.55, 0.85, xf) * sm(0.3, -0.25, ca));
        if (part === "neck") return sm(0.35, -0.35, ca);
        if (part === "head") return Math.max(sm(0.06, 0.12, x) * sm(0.75, 0.2, ca), sm(-0.06, 0.02, x) * sm(0.05, -0.45, ca), p4 === "light" ? sm(-0.02, 0.06, x) * sm(0.55, 0.15, ca) : 0);
        if (part === "jaw" || part === "paw") return 1;
        if (part === "legF" || part === "legH") return sm(0.3, 0.6, u);
        if (part === "tail") return Math.max(sm(0.05, -0.45, ca), p4 ? 0 : sm(0.8, 0.95, u));
        return 0;
      }
      if (pat === 3) {
        if (part === "torso") return sm(0.1, 0.45, ca) * sm(-0.98, -0.65, xf) * sm(0.8, 0.45, xf);
        if (part === "neck") return sm(0.45, 0.85, ca) * sm(1, 0.3, u);
        if (part === "tail") return sm(-0.1, 0.4, ca) * sm(0.9, 0.6, u);
        return 0;
      }
      if (p4 === "dark") {
        if (part === "head") return sm(0.04, 0.11, x);
        if (part === "jaw" || part === "ear") return 1;
        return 0;
      }
      if (p4 === "tan") {
        if (part === "head") return Math.max(sm(0.08, 0.13, x) * sm(0.45, 0.0, ca), sm(0.02, 0.07, x) * sm(-0.1, -0.5, ca));
        if (part === "jaw") return 1;
        if (part === "torso") return sm(0.7, 0.9, xf) * sm(-0.35, -0.65, ca) * sm(0.02, 0.07, Math.abs(z));
        if (part === "legF" || part === "legH") return sm(0.55, 0.72, u);
        if (part === "paw") return 1;
        return 0;
      }
      return 0;
    };
  }

  // 背布貼圖：閘門顏色＋兩側的號碼（round＝白底圓形號碼，給真賽狗的外套）
  function blanketTex(T, gate, round) {
    var W = 256, H = 128, c = document.createElement("canvas"); c.width = W; c.height = H;
    var g = c.getContext("2d");
    g.fillStyle = D.GATE_COLORS[gate]; g.fillRect(0, 0, W, H);
    // 布邊
    g.fillStyle = "rgba(255,255,255,0.85)"; g.fillRect(0, 0, W, 5); g.fillRect(0, H - 5, W, 5); g.fillRect(0, 0, 5, H); g.fillRect(W - 5, 0, 5, H);
    g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(0, H / 2 - 2, W, 4);
    // 貼圖的 v 沿著身體繞一圈：+Z 側在上半部、−Z 側在下半部，兩邊的文字方向不同
    [[0.21, 1, -1], [0.79, -1, 1]].forEach(function (q) {
      g.save();
      g.translate(W / 2, q[0] * H);
      g.scale(q[1], q[2]);
      if (round) { g.fillStyle = "#fff"; g.beginPath(); g.arc(0, 0, 25, 0, Math.PI * 2); g.fill(); g.fillStyle = "#111"; }
      else { g.fillStyle = D.GATE_TEXT[gate]; }
      g.font = "bold 40px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(String(gate + 1), 0, 2);
      g.restore();
    });
    var tx = new T.CanvasTexture(c);
    tx.anisotropy = 4;
    return tx;
  }

  // ---------------- 一枚の皮膚（ADR-241 第 2 段） ----------------
  // 部位ごとの管（斷面が変わる楕円の掃引）を距離場にして滑らかに足し合わせ（smooth union）、
  // Surface Nets で 1 枚のメッシュにする。肩と胸・腿と尻・首と胴の継ぎ目が消える。
  // 頂点ごとに近い部位の骨へ重みを配り（SkinnedMesh）、模様も同じ重みで混ぜる。
  // 毛並みは三平面投影（bind pose の座標）で貼るので UV の継ぎ目が無い。同じ犬種は形を使い回す。
  function rMax(k) { return Math.max(k[2], k[3], k[4]); }
  function smin(a, b, k) {
    var m = a < b ? a : b;
    if (k <= 0) return m;
    var h = k - Math.abs(a - b);
    return h <= 0 ? m : m - (h * h) / (4 * k);
  }
  // 部位の準備：bind pose での逆行列・拡大率・局所／全体の外接箱・弧長
  function prepPrim(T, node) {
    var p = node.userData.prim, secs = p.secs, n = secs.length, i;
    var arc = [0];
    for (i = 1; i < n; i++) arc.push(arc[i - 1] + Math.hypot(secs[i][0] - secs[i - 1][0], secs[i][1] - secs[i - 1][1]));
    p.arc = arc; p.total = arc[n - 1] || 1;
    var lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (i = 0; i < n; i++) {
      var s = secs[i], r = Math.max(s[2], s[3]);
      lo[0] = Math.min(lo[0], s[0] - r); hi[0] = Math.max(hi[0], s[0] + r);
      lo[1] = Math.min(lo[1], s[1] - r); hi[1] = Math.max(hi[1], s[1] + r);
      lo[2] = Math.min(lo[2], -s[4]); hi[2] = Math.max(hi[2], s[4]);
    }
    var M = node.matrixWorld;
    p.sc = M.getMaxScaleOnAxis();
    var pad = (p.k + 0.03) / p.sc;
    for (i = 0; i < 3; i++) { lo[i] -= pad; hi[i] += pad; }
    p.inv = new T.Matrix4().copy(M).invert().elements;
    var wlo = [Infinity, Infinity, Infinity], whi = [-Infinity, -Infinity, -Infinity], v = new T.Vector3();
    for (i = 0; i < 8; i++) {
      v.set(i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]).applyMatrix4(M);
      wlo[0] = Math.min(wlo[0], v.x); wlo[1] = Math.min(wlo[1], v.y); wlo[2] = Math.min(wlo[2], v.z);
      whi[0] = Math.max(whi[0], v.x); whi[1] = Math.max(whi[1], v.y); whi[2] = Math.max(whi[2], v.z);
    }
    p.lo = wlo; p.hi = whi;
    return p;
  }
  // 部位までの符号付き距離（外が正）。o を渡すと模様用の値（u, ca, sa, 局所座標）も返す
  function crR(a, b, c, d, t) {
    var t2 = t * t, v = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t2 * t);
    var lo = Math.min(b, c), hi = Math.max(b, c);
    return Math.max(lo - 0.25 * (hi - lo) - 1e-4, Math.min(hi + 0.25 * (hi - lo) + 1e-4, Math.max(v, 0.002)));
  }
  function primDist(p, x, y, z, o) {
    var e = p.inv, secs = p.secs, n = secs.length;
    var lx = e[0] * x + e[4] * y + e[8] * z + e[12], ly = e[1] * x + e[5] * y + e[9] * z + e[13], lz = e[2] * x + e[6] * y + e[10] * z + e[14];
    var best = Infinity, bi = 0, bt = 0;
    for (var i = 0; i < n - 1; i++) {
      var a = secs[i], b = secs[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
      var t = l2 > 1e-12 ? ((lx - a[0]) * dx + (ly - a[1]) * dy) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      var qx = lx - a[0] - dx * t, qy = ly - a[1] - dy * t, d2 = qx * qx + qy * qy;
      if (d2 < best) { best = d2; bi = i; bt = t; }
    }
    var A = secs[bi], B = secs[bi + 1], tdx = B[0] - A[0], tdy = B[1] - A[1], tl = Math.hypot(tdx, tdy) || 1;
    tdx /= tl; tdy /= tl;
    var cx = A[0] + (B[0] - A[0]) * bt, cy = A[1] + (B[1] - A[1]) * bt;
    // 半徑は前後の斷面も使った Catmull-Rom（直線補間だと斷面ごとに折れ目ができ、胸の前などに輪の段差が出る）
    var P0 = secs[bi > 0 ? bi - 1 : 0], P3 = secs[bi + 2 < n ? bi + 2 : n - 1];
    var top = crR(P0[2], A[2], B[2], P3[2], bt), bot = crR(P0[3], A[3], B[3], P3[3], bt), w = crR(P0[4], A[4], B[4], P3[4], bt);
    var vx = lx - cx, vy = ly - cy, nn = -vx * tdy + vy * tdx;
    // 軸の折れ目の外側（途中の頂点に吸着した点）は軸方向の成分も含めた距離にする（でないと場が不連続になり、表面に段の輪が出る）
    if ((bt === 0 && bi > 0) || (bt === 1 && bi < n - 2)) nn = (nn >= 0 ? 1 : -1) * Math.hypot(vx, vy);
    var aa = (bi === 0 && bt === 0) || (bi === n - 2 && bt === 1) ? vx * tdx + vy * tdy : 0;
    var rn = nn >= 0 ? top : bot, rm = Math.min(top, bot, w) * (p.cap || 1);   // cap：端の丸めの深さ（胴の前後は平たく）
    var qn = nn / rn, qz = lz / w, qa = aa / rm;
    var ee = Math.sqrt(qn * qn + qz * qz + qa * qa), d;
    if (ee < 1e-6) d = -rm;
    else {
      var gn = qn / rn, gz = qz / w, ga = qa / rm, g = Math.sqrt(gn * gn + gz * gz + ga * ga) / ee;
      d = (ee - 1) / Math.max(g, 1e-6);
    }
    if (o) {
      o.u = (p.arc[bi] + bt * (p.arc[bi + 1] - p.arc[bi])) / p.total;
      o.ca = ee > 1e-6 ? qn / ee : 1; o.sa = ee > 1e-6 ? qz / ee : 0;
      o.x = lx; o.y = ly; o.z = lz;
    }
    return d * p.sc;
  }
  function fieldAt(prims, x, y, z) {
    var v = 1;
    for (var i = 0; i < prims.length; i++) {
      var p = prims[i];
      if (x < p.lo[0] || x > p.hi[0] || y < p.lo[1] || y > p.hi[1] || z < p.lo[2] || z > p.hi[2]) continue;
      v = smin(v, primDist(p, x, y, z), p.k);
    }
    return v;
  }

  // Surface Nets：符号の変わるセルに 1 頂点（辺の交点の平均）、符号の変わる辺ごとに 4 セルで四角形
  function surfaceNets(prims, cell) {
    var lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], i, j, k, a;
    prims.forEach(function (p) { for (var q = 0; q < 3; q++) { lo[q] = Math.min(lo[q], p.lo[q]); hi[q] = Math.max(hi[q], p.hi[q]); } });
    var C = 4, nx = Math.ceil((hi[0] - lo[0]) / cell / C) * C + 1, ny = Math.ceil((hi[1] - lo[1]) / cell / C) * C + 1, nz = Math.ceil((hi[2] - lo[2]) / cell / C) * C + 1;
    var F = new Float32Array(nx * ny * nz), sxy = nx * ny, done = new Uint8Array(nx * ny * nz);
    // 粗い格子で全体を評価 → 細かい格子は三線形補間、表面の近くだけ正確に評価し直す
    var cx = (nx - 1) / C + 1, cy = (ny - 1) / C + 1, cz = (nz - 1) / C + 1, G = new Float32Array(cx * cy * cz);
    for (k = 0; k < cz; k++) for (j = 0; j < cy; j++) for (i = 0; i < cx; i++)
      G[i + cx * (j + cy * k)] = fieldAt(prims, lo[0] + i * C * cell, lo[1] + j * C * cell, lo[2] + k * C * cell);
    var thr = C * cell * 1.9;
    for (k = 0; k < cz - 1; k++) for (j = 0; j < cy - 1; j++) for (i = 0; i < cx - 1; i++) {
      var g000 = G[i + cx * (j + cy * k)], g100 = G[i + 1 + cx * (j + cy * k)], g010 = G[i + cx * (j + 1 + cy * k)], g110 = G[i + 1 + cx * (j + 1 + cy * k)];
      var g001 = G[i + cx * (j + cy * (k + 1))], g101 = G[i + 1 + cx * (j + cy * (k + 1))], g011 = G[i + cx * (j + 1 + cy * (k + 1))], g111 = G[i + 1 + cx * (j + 1 + cy * (k + 1))];
      var near = Math.min(Math.abs(g000), Math.abs(g100), Math.abs(g010), Math.abs(g110), Math.abs(g001), Math.abs(g101), Math.abs(g011), Math.abs(g111)) < thr;
      for (var kk = 0; kk <= C; kk++) for (var jj = 0; jj <= C; jj++) for (var ii = 0; ii <= C; ii++) {
        var X = i * C + ii, Y = j * C + jj, Z = k * C + kk, id = X + nx * Y + sxy * Z;
        if (done[id]) continue;
        if (near) { F[id] = fieldAt(prims, lo[0] + X * cell, lo[1] + Y * cell, lo[2] + Z * cell); done[id] = 1; }
        else {
          var u = ii / C, v = jj / C, w = kk / C;
          F[id] = ((g000 * (1 - u) + g100 * u) * (1 - v) + (g010 * (1 - u) + g110 * u) * v) * (1 - w) + ((g001 * (1 - u) + g101 * u) * (1 - v) + (g011 * (1 - u) + g111 * u) * v) * w;
        }
      }
    }
    // 頂点
    var vid = new Int32Array(nx * ny * nz).fill(-1), pos = [];
    var EDGES = [];
    for (a = 0; a < 8; a++) [1, 2, 4].forEach(function (bit) { if (!(a & bit)) EDGES.push([a, a | bit]); });
    var cv = new Float32Array(8);
    for (k = 0; k < nz - 1; k++) for (j = 0; j < ny - 1; j++) for (i = 0; i < nx - 1; i++) {
      var mask = 0;
      for (a = 0; a < 8; a++) { cv[a] = F[(i + (a & 1)) + nx * (j + ((a >> 1) & 1)) + sxy * (k + ((a >> 2) & 1))]; if (cv[a] < 0) mask |= 1 << a; }
      if (mask === 0 || mask === 255) continue;
      var px = 0, py = 0, pz = 0, cnt = 0;
      for (var e = 0; e < 12; e++) {
        var e0 = EDGES[e][0], e1 = EDGES[e][1], v0 = cv[e0], v1 = cv[e1];
        if ((v0 < 0) === (v1 < 0)) continue;
        var t = v0 / (v0 - v1);
        px += (e0 & 1) + ((e1 & 1) - (e0 & 1)) * t;
        py += ((e0 >> 1) & 1) + (((e1 >> 1) & 1) - ((e0 >> 1) & 1)) * t;
        pz += ((e0 >> 2) & 1) + (((e1 >> 2) & 1) - ((e0 >> 2) & 1)) * t;
        cnt++;
      }
      vid[i + nx * j + sxy * k] = pos.length / 3;
      pos.push(lo[0] + (i + px / cnt) * cell, lo[1] + (j + py / cnt) * cell, lo[2] + (k + pz / cnt) * cell);
    }
    // 面
    var idx = [];
    function quad(c0, c1, c2, c3, axis, inside) {
      var q = [vid[c0], vid[c1], vid[c2], vid[c3]];
      if (q[0] < 0 || q[1] < 0 || q[2] < 0 || q[3] < 0) return;
      // 対角線の外積の向きを、内（負）→外の方向に合わせる
      var A0 = q[0] * 3, A1 = q[1] * 3, A2 = q[2] * 3, A3 = q[3] * 3;
      var ux = pos[A2] - pos[A0], uy = pos[A2 + 1] - pos[A0 + 1], uz = pos[A2 + 2] - pos[A0 + 2];
      var wx = pos[A3] - pos[A1], wy = pos[A3 + 1] - pos[A1 + 1], wz = pos[A3 + 2] - pos[A1 + 2];
      var n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx][axis];
      if ((n > 0) !== inside) q.reverse();
      idx.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
    for (k = 0; k < nz; k++) for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) {
      var id0 = i + nx * j + sxy * k, in0 = F[id0] < 0;
      if (i < nx - 1 && j > 0 && k > 0 && in0 !== (F[id0 + 1] < 0)) quad(id0 - nx - sxy, id0 - sxy, id0, id0 - nx, 0, in0);
      if (j < ny - 1 && i > 0 && k > 0 && in0 !== (F[id0 + nx] < 0)) quad(id0 - 1 - sxy, id0 - sxy, id0, id0 - 1, 1, in0);
      if (k < nz - 1 && i > 0 && j > 0 && in0 !== (F[id0 + sxy] < 0)) quad(id0 - 1 - nx, id0 - nx, id0, id0 - 1, 2, in0);
    }
    return { pos: pos, idx: idx };
  }

  // Taubin 平滑化（縮まない平滑化）：λ で寄せて μ で戻す
  function taubin(P, idx, nv, iters) {
    var nb = new Array(nv), i, a;
    for (i = 0; i < nv; i++) nb[i] = [];
    for (i = 0; i < idx.length; i += 3) for (a = 0; a < 3; a++) {
      var p0 = idx[i + a], p1 = idx[i + (a + 1) % 3];
      if (nb[p0].indexOf(p1) < 0) nb[p0].push(p1);
      if (nb[p1].indexOf(p0) < 0) nb[p1].push(p0);
    }
    var Q = new Float32Array(P.length);
    for (var it = 0; it < iters * 2; it++) {
      var f = it % 2 ? -0.53 : 0.5;
      for (i = 0; i < nv; i++) {
        var n = nb[i], sx = 0, sy = 0, sz = 0;
        if (!n.length) { Q[i * 3] = P[i * 3]; Q[i * 3 + 1] = P[i * 3 + 1]; Q[i * 3 + 2] = P[i * 3 + 2]; continue; }
        for (a = 0; a < n.length; a++) { sx += P[n[a] * 3]; sy += P[n[a] * 3 + 1]; sz += P[n[a] * 3 + 2]; }
        Q[i * 3] = P[i * 3] + f * (sx / n.length - P[i * 3]);
        Q[i * 3 + 1] = P[i * 3 + 1] + f * (sy / n.length - P[i * 3 + 1]);
        Q[i * 3 + 2] = P[i * 3 + 2] + f * (sz / n.length - P[i * 3 + 2]);
      }
      for (i = 0; i < P.length; i++) P[i] = Q[i];
    }
  }
  var skinCache = {}, skinMatCache = {};
  function skinMaterial(T, coat, fur) {
    if (skinMatCache[coat] && skinMatCache[coat].map === fur) return skinMatCache[coat];
    var m = new T.MeshStandardMaterial({ vertexColors: true, map: fur, bumpMap: fur, bumpScale: SKIN_BUMP * [0.5, 0.9, 1.1, 1.5][coat], roughness: coat === 0 ? 0.62 : 0.88, metalness: 0 });
    m.onBeforeCompile = function (sh) {
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vRestP;\nvarying vec3 vRestN;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRestP = position;\nvRestN = normal;");
      var tri = "varying vec3 vRestP;\nvarying vec3 vRestN;\n" +
        "vec4 dogTri(sampler2D t) { vec3 w = pow(abs(normalize(vRestN)), vec3(4.0)); w /= (w.x + w.y + w.z); vec3 p = vRestP * 6.0;" +
        " return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z; }\n";
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\n" + tri)
        .replace("#include <map_fragment>", "diffuseColor *= dogTri(map);")
        // include はこの後で展開されるので、bump のチャンクは中身を入れてから差し替える
        .replace("#include <bumpmap_pars_fragment>", T.ShaderChunk.bumpmap_pars_fragment.replace(/vec2 dHdxy_fwd\(\) \{[\s\S]*?return vec2\( dBx, dBy \);\s*\}/, "vec2 dHdxy_fwd() { float H = bumpScale * dogTri(bumpMap).x; return vec2(dFdx(H), dFdy(H)); }"));
    };
    m.customProgramCacheKey = function () { return "saigo-dog-skin"; };
    m.userData.shared = true;
    skinMatCache[coat] = m;
    return m;
  }

  function buildSkin(T, root, key, lite, coat, fur) {
    root.updateMatrixWorld(true);
    var bones = [], prims = [];
    root.traverse(function (o) {
      if (o.isBone) { o.userData.bi = bones.length; bones.push(o); }
      if (o.userData.prim) { prepPrim(T, o); o.userData.prim.bone = o.userData.bi; prims.push(o.userData.prim); }
    });
    var geo = skinCache[key];
    if (!geo) {
      var cell = lite ? 0.018 : 0.0125, sigma = 0.014, net = surfaceNets(prims, cell);
      var nv = net.pos.length / 3, P = net.pos, nrm = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
      var sIdx = new Uint16Array(nv * 4), sW = new Float32Array(nv * 4), o = {};
      var ds = new Float32Array(prims.length);
      for (var vi = 0; vi < nv; vi++) {
        var x = P[vi * 3], y = P[vi * 3 + 1], z = P[vi * 3 + 2];
        // 重みと色：表面に近い部位ほど強く
        var dmin = Infinity, pi;
        for (pi = 0; pi < prims.length; pi++) {
          var p = prims[pi];
          ds[pi] = x < p.lo[0] || x > p.hi[0] || y < p.lo[1] || y > p.hi[1] || z < p.lo[2] || z > p.hi[2] ? Infinity : primDist(p, x, y, z);
          if (ds[pi] < dmin) dmin = ds[pi];
        }
        if (!isFinite(dmin)) for (pi = 0; pi < prims.length; pi++) { ds[pi] = primDist(prims[pi], x, y, z); if (ds[pi] < dmin) dmin = ds[pi]; }
        var bw = {}, cr = 0, cg = 0, cb = 0, ws = 0;
        for (pi = 0; pi < prims.length; pi++) {
          if (ds[pi] - dmin > sigma * 5) continue;
          var pr = prims[pi], w = Math.exp(-(ds[pi] - dmin) / sigma);
          bw[pr.bone] = (bw[pr.bone] || 0) + w;
          primDist(pr, x, y, z, o);
          var c = pr.legU ? pr.paint(lerp(pr.legU[0], pr.legU[1], o.u), 0, 0, o.x, o.y, o.z) : pr.paint(o.u, o.ca, o.sa, o.x, o.y, o.z);
          cr += c[0] * w; cg += c[1] * w; cb += c[2] * w; ws += w;
        }
        col[vi * 3] = cr / ws; col[vi * 3 + 1] = cg / ws; col[vi * 3 + 2] = cb / ws;
        var top = Object.keys(bw).map(function (k2) { return [+k2, bw[k2]]; }).sort(function (a2, b2) { return b2[1] - a2[1]; }).slice(0, 4);
        var tw = top.reduce(function (s2, q) { return s2 + q[1]; }, 0);
        for (var q = 0; q < 4; q++) { sIdx[vi * 4 + q] = top[q] ? top[q][0] : 0; sW[vi * 4 + q] = top[q] ? top[q][1] / tw : 0; }
      }
      taubin(P, net.idx, nv, lite ? 2 : 4);
      geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(P, 3));
      geo.setAttribute("normal", new T.BufferAttribute(nrm, 3));
      geo.setAttribute("color", new T.BufferAttribute(col, 3));
      geo.setAttribute("uv", new T.BufferAttribute(new Float32Array(nv * 2), 2));
      geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(sIdx, 4));
      geo.setAttribute("skinWeight", new T.BufferAttribute(sW, 4));
      geo.setIndex(net.idx);
      geo.computeVertexNormals();
      geo.userData.shared = true;
      skinCache[key] = geo;
    }
    var sm2 = new T.SkinnedMesh(geo, skinMaterial(T, coat, fur));
    sm2.castShadow = true; sm2.frustumCulled = false;
    root.add(sm2);
    sm2.bind(new T.Skeleton(bones));
    return sm2;
  }

  function buildDog(T, breedId, gate, lite) {
    var b = D.BREED_BY_ID[breedId] || D.BREEDS[0], m = b.model;
    var S = SIZE_SCALE[b.size], coat = COAT[b.id] || 0;
    var C1 = new T.Color(m.c1), C2 = new T.Color(m.c2);
    var root = new T.Group(), body = new T.Bone();
    root.add(body);
    var legLen = 0.5 * m.leg, bodyY = legLen + 0.18, bl = m.body;
    body.position.y = bodyY;
    var RQ = lite ? 0.6 : 1;   // 斷面の分割数の倍率
    // 體型：lean＝視線獵犬型（深胸、細腰、長腿），stocky＝短吻短腿的粗壯型
    var lean = clamp((m.leg - 1) / 0.35, -1, 1), leanP = Math.max(0, lean);
    var stocky = clamp((0.75 - m.snout) / 0.4, 0, 1) * 0.6 + clamp((0.8 - m.leg) / 0.3, 0, 1) * 0.4;
    var fl = [0, 0.01, 0.016, 0.034][coat];
    var wsc = (1 + 0.3 * stocky) * (1 - 0.15 * leanP);
    var pattern = patternFn(b, C1, C2, bl);
    var shadeSeed = hashStr(b.id) & 0xffff;
    function paintFor(part, ox, oy) {
      return function (u, ca, sa, x, y, z) {
        var w = clamp(pattern(part, u, ca, sa, x + (ox || 0), y + (oy || 0), z), 0, 1);
        // 毛色的自然深淺：背側略深、腹側略淡，再加一點低頻雜訊
        var nz = hash3(Math.floor(x * 18), Math.floor(y * 18), Math.floor(z * 18), shadeSeed) - 0.5;
        var sh = 1 + 0.06 * ca * (ca > 0 ? -1 : -0.6) + nz * 0.05;
        return [(C1.r + (C2.r - C1.r) * w) * sh, (C1.g + (C2.g - C1.g) * w) * sh, (C1.b + (C2.b - C1.b) * w) * sh];
      };
    }
    var fur = furTex(T, coat);
    // 部位：皮膚の素材として Bone に登録する（opt.keepEnds なら両端を太らせない＝頭の小さな部品の先細りを残す）
    function part(keys, per, name, opt) {
      opt = opt || {};
      // 管の両端の細い蓋は距離場では欠ける（格子より細い）ので、隣の斷面の 4 割・格子 1.5 個分までは太らせる
      if (!opt.keepEnds) keys = keys.map(function (k2, i2) {
        var nb = keys[i2 === 0 ? 1 : i2 === keys.length - 1 ? keys.length - 2 : i2], fl2 = Math.max(0.4 * rMax(nb), 0.016);
        if (i2 !== 0 && i2 !== keys.length - 1) return k2;
        return [k2[0], k2[1], Math.max(k2[2], Math.min(fl2, nb[2])), Math.max(k2[3], Math.min(fl2, nb[3])), Math.max(k2[4], Math.min(fl2, nb[4]))];
      });
      var bn = new T.Bone();
      bn.userData.prim = { secs: dense(keys, opt.sub || Math.min(3, Math.max(2, per - 1))), k: opt.k === undefined ? 0.035 : opt.k, cap: opt.cap, legU: opt.legU, paint: opt.paint || paintFor(name, opt.ox, opt.oy) };
      return bn;
    }

    // ---------- 軀幹 ----------
    // 實物照片（側面站姿）に合わせた輪郭：背線（top）・腹線（bot）・半幅（w）を身長方向の位置 f（−1 臀端〜+1 前胸）ごとに指定。
    // き甲（肩の頂点）が一番高く、背は水平、腰（loin）は視線獵犬だけ弓なり、尻（croup）は尾の付け根へ下がる。
    // 胸は肘の高さまで深く、肘のすぐ後ろが最も低い。腹は後ろへ巻き上がる（視線獵犬は強く）。前胸（胸骨）は前へ張り出す。
    var BL = 0.5 * bl;   // f＝±1 の x
    var deep = 0.05 * leanP + 0.02 * stocky, tuck = 0.03 + 0.075 * leanP - 0.02 * stocky, arch = 0.03 * leanP;
    var wB = (1 + 0.28 * stocky) * (1 - 0.12 * leanP);
    // [f, top, bot, w]
    var PROF = [
      [-1.06, 0.075, 0.03, 0.025],
      [-1.0, 0.11, -0.02, 0.08],
      [-0.9, 0.14, -0.09, 0.125],
      [-0.74, 0.158, -0.11, 0.142],
      [-0.52, 0.163 + arch * 0.6, -0.12 + tuck, 0.13],
      [-0.3, 0.165 + arch, -0.15 + tuck * 0.8, 0.128],
      [-0.05, 0.168 + arch * 0.4, -0.2 - deep * 0.5, 0.15],
      [0.22, 0.175, -0.22 - deep, 0.16],
      [0.44, 0.19, -0.23 - deep, 0.162],
      [0.62, 0.2, -0.212 - deep * 0.8, 0.152],
      [0.8, 0.17, -0.19 - deep * 0.5, 0.135],
      [0.93, 0.11, -0.15 - deep * 0.3, 0.105],
      [1.0, 0.065, -0.132, 0.088]
    ];
    function profAt(f) {
      var lo = 0;
      while (lo < PROF.length - 2 && PROF[lo + 1][0] < f) lo++;
      var A = PROF[lo], B = PROF[lo + 1], t = clamp((f - A[0]) / (B[0] - A[0]), 0, 1), e = t * t * (3 - 2 * t);
      return [f, lerp(A[1], B[1], e), lerp(A[2], B[2], e), lerp(A[3], B[3], e)];
    }
    // 輪郭 → 管の斷面 [x, 中心 y, 上半徑, 下半徑, 側半徑]
    function torsoKey(p, pad) {
      var cap = Math.abs(p[0]) > 1.02, add = cap ? 0 : fl + pad, cy = (p[1] + p[2]) / 2, r = (p[1] - p[2]) / 2;
      return [p[0] * BL, cy, r + add, r + add, p[3] * wB + add];
    }
    var torso = part(PROF.map(function (p) { return torsoKey(p, 0); }), 5, "torso", { cap: 0.4 });
    body.add(torso);
    // 軀幹表面的一部分（號碼背布）：f0〜f1、角度 a0〜a1（0＝背）
    function wrap(o) {
      var keys = [], n = 22;
      for (var i = 0; i <= n; i++) keys.push(torsoKey(profAt(lerp(o.f0, o.f1, i / n)), o.pad || 0.022));
      var g = tubeGeo(T, keys, { ring: 18, a0: o.a0, a1: o.a1, unitUV: true });
      var mm = new T.MeshStandardMaterial({ map: o.map || null, color: o.color || 0xffffff, roughness: 0.85, side: T.DoubleSide });
      var w = mesh(T, g, mm, true);
      body.add(w);
      return w;
    }
    var cloth = wrap({ f0: -0.55, f1: 0.42, a0: -1.6, a1: 1.6, map: blanketTex(T, gate) });

    // ---------- 首と頭 ----------
    // 首は き甲の前から 45〜55° で立ち上がり、付け根は肩と胸に埋もれるほど太い。頭は き甲より高く持つ。
    var nl = 0.25 * (1 + 0.25 * leanP - 0.45 * stocky), na = 0.88 - 0.22 * leanP - 0.15 * stocky;
    var neck = new T.Bone(); neck.position.set(0.74 * BL, 0.11, 0); body.add(neck);
    var hx = Math.cos(na) * nl, hy = Math.sin(na) * nl;
    var ruff = coat === 1 || coat === 3 ? 0.03 + fl : fl;
    neck.add(part([
      [-0.15, -0.16, 0.13 + ruff, 0.11 + ruff, (0.11 + ruff) * wB],
      [hx * 0.25 - 0.03, hy * 0.25 - 0.04, 0.115 + ruff, 0.125 + ruff * 0.8, (0.105 + ruff) * wB],
      [hx * 0.55 + 0.02 * leanP, hy * 0.66 + 0.012 + 0.02 * leanP, 0.082 + ruff * 0.7, 0.088 + ruff * 0.6, (0.075 + ruff * 0.7) * wB],
      [hx * 0.95, hy * 0.95, 0.07 + fl, 0.075 + fl, (0.066 + fl) * wB],
      [hx * 1.1, hy * 1.08, 0.03, 0.03, 0.03]
    ], 5, "neck", { ring: 18 }));
    // 頭：小型犬ほど体に対して頭が大きい
    var head = new T.Bone(); head.position.set(hx, hy, 0); neck.add(head);
    var hs = [1, 1.35, 1.2, 1.06, 1.02, 0.98][b.size] * (1 + 0.08 * stocky);
    var skull = new T.Bone(); skull.rotation.z = -0.22 + 0.08 * stocky; skull.scale.setScalar(hs); head.add(skull);
    var sk = (1 + 0.22 * stocky) * (1 - 0.14 * leanP), sk2 = 1 + 0.45 * stocky;
    var ml = 0.17 * m.snout + 0.005, mx = 0.065, hf = fl * 0.5;
    var stop = 0.022 * (1 - leanP) + 0.01 * stocky;   // 額段：視線獵犬はほぼ無い
    // 頭の色：目の周り（まぶたの縁）は暗く。sub-prim の局所座標は (ox, oy, oz) を足して skull 座標に戻す
    var headBase = paintFor("head", 0, 0), lidC = new T.Color(0x1f1612);
    var EX = mx - 0.026, EY = 0.028, EZ = 0.054 * sk;
    function headPaint(ox, oy, oz, lip) {
      return function (u, ca, sa, x, y, z) {
        var X = x + (ox || 0), Y = y + (oy || 0), Z = z + (oz || 0);
        var c = headBase(u, ca, sa, X, Y, Z);
        var d = Math.hypot((X - EX) * 0.75, Y - EY, (Math.abs(Z) - EZ) * 1.3), w = sm(0.021, 0.012, d) * 0.85;
        if (lip) w = Math.max(w, sm(0.0, -0.009, y) * 0.95);
        return [c[0] + (lidC.r - c[0]) * w, c[1] + (lidC.g - c[1]) * w, c[2] + (lidC.b - c[2]) * w];
      };
    }
    skull.add(part([
      [-0.115, 0.012, 0.02, 0.02, 0.02],
      [-0.1, 0.012, 0.05 + hf, 0.045 + hf, 0.048 * sk + hf],
      [-0.055, 0.014, 0.072 + hf, 0.062 + hf, 0.077 * sk + hf],
      [0.0, 0.006, 0.068 + hf, 0.066 + hf, 0.081 * sk + hf],
      [mx - 0.012, -0.012, 0.06 - stop, 0.064, 0.062 * sk],
      [mx + ml * 0.3, -0.024 + stop * 0.2, 0.046 - 0.008 * leanP, 0.052 - 0.01 * leanP, 0.047 * sk2],
      [mx + ml * 0.82, -0.027, 0.039 - 0.008 * leanP, 0.043 - 0.01 * leanP, 0.04 * sk2],
      [mx + ml, -0.027, 0.03 - 0.006 * leanP, 0.034 - 0.008 * leanP, 0.032 * sk2],
      [mx + ml + 0.01, -0.027, 0.012, 0.012, 0.012]
    ], 5, "head", { ring: 18, paint: headPaint(0, 0, 0) }));
    // 頭の細部（左右）：眉弓（目の上の張り）、頬骨〜咬筋（目の後ろ下）、上唇（口角で下顎にかぶさる。垂れ耳の犬種ほど垂れる）
    var flew = (m.ear === "floppy" ? 0.008 : 0.002) + 0.007 * stocky;
    function headSub(x, y, z, keys, opt) { var p = part(keys, 4, "head", opt); p.position.set(x, y, z); skull.add(p); }
    [-1, 1].forEach(function (sz) {
      var bz = (0.047 * sk) * sz, br = 0.011 + 0.003 * stocky - 0.003 * leanP;
      headSub(EX - 0.004, EY + 0.019, bz, [
        [-0.03, -0.004, 0.006, 0.006, 0.006], [-0.008, 0, br, br * 0.7, br * 0.9], [0.014, -0.004, br * 0.8, br * 0.6, br * 0.7], [0.028, -0.012, 0.005, 0.005, 0.005]
      ], { k: 0.02, keepEnds: true, paint: headPaint(EX - 0.004, EY + 0.019, bz) });
      var cz = (0.058 * sk + 0.004 * stocky) * sz, cr = 0.021 + 0.006 * stocky - 0.004 * leanP;
      headSub(EX - 0.03, -0.022, cz, [
        [-0.04, 0.01, 0.01, 0.01, 0.008], [-0.012, 0.004, cr, cr * 0.9, cr * 0.7], [0.02, 0.0, cr * 0.8, cr * 0.7, cr * 0.55], [0.045, 0.004, 0.008, 0.008, 0.006]
      ], { k: 0.03, keepEnds: true, paint: headPaint(EX - 0.03, -0.022, cz) });
      var lz = 0.041 * sk2 * sz;
      headSub(mx, -0.06, lz, [
        [-0.012, 0.004, 0.012, 0.01, 0.009],
        [ml * 0.2, -0.002 - flew * 0.6, 0.018, 0.015 + flew, 0.016],
        [ml * 0.62, 0.0 - flew * 0.3, 0.018, 0.013 + flew * 0.5, 0.015],
        [ml * 0.95, 0.006, 0.012, 0.008, 0.009]
      ], { k: 0.015, keepEnds: true, paint: headPaint(mx, -0.06, lz, true) });
    });
    // 下顎（跑步時張嘴喘氣）
    var jaw = new T.Bone(); jaw.position.set(0.0, -0.05, 0); skull.add(jaw);
    jaw.add(part([
      [-0.03, 0.0, 0.03, 0.034, 0.05 * sk],
      [(mx + ml) * 0.55, -0.012, 0.024, 0.024, 0.04 * sk2],
      [mx + ml * 0.9, -0.012, 0.015, 0.014, 0.027 * sk2]
    ], 5, "jaw", { k: 0.005 }));
    var tongueM = new T.MeshStandardMaterial({ color: 0xd9667a, roughness: 0.45 });
    var tongue = mesh(T, new T.SphereGeometry(1, 12, 8), tongueM); tongue.scale.set(ml * 0.42 + 0.02, 0.008, 0.026 * sk2); tongue.position.set(mx * 0.6 + ml * 0.45, 0.014, 0); jaw.add(tongue);
    // 鼻：上が平らで前に少し突き出た鼻鏡、細かい凹凸と 2 つの鼻孔
    var noseM = new T.MeshStandardMaterial({ color: 0x1b1715, roughness: 0.42, bumpMap: furTex(T, 0), bumpScale: BUMP * 1.6 });
    var nr = 0.022 * sk2;
    var nose = mesh(T, new T.SphereGeometry(nr, 16, 12), noseM); nose.scale.set(0.78, 0.66, 1.15); nose.position.set(mx + ml + 0.004, -0.007, 0); nose.rotation.z = -0.25; skull.add(nose);
    var nostM = new T.MeshBasicMaterial({ color: 0x050403 });
    if (!lite) [-1, 1].forEach(function (sz) {
      var ns = mesh(T, new T.SphereGeometry(nr * 0.3, 8, 6), nostM); ns.scale.set(0.35, 0.7, 1); ns.rotation.x = 0.5 * sz;
      ns.position.set(mx + ml + 0.004 + nr * 0.72, -0.011, nr * 0.42 * sz); skull.add(ns);
    });
    // 目：濡れた暗褐色のアーモンド形。真横から 24° ほど前を向く
    var eyeM = new T.MeshStandardMaterial({ color: 0x2a170b, roughness: 0.06, metalness: 0.1 });
    var ears = [];
    [-1, 1].forEach(function (sz) {
      var eye = mesh(T, new T.SphereGeometry(0.0135, 14, 10), eyeM); eye.scale.set(1.25, 0.78, 0.55); eye.rotation.y = 0.42 * sz; eye.rotation.x = -0.12 * sz;
      eye.position.set(EX, EY, EZ * sz); skull.add(eye);
      // 耳朵：ear 是耳根的關節（動畫用 rotation）。外は毛の殻、内側は明るい内耳の面
      var ear = new T.Group(), earBase = { x: 0, z: 0 };
      var inner = C1.clone().lerp(new T.Color(0xd7aaa0), 0.5);
      var innerM = m.ear === "floppy" ? null : new T.MeshStandardMaterial({ color: inner, roughness: 0.75, side: T.DoubleSide });
      if (m.ear === "prick" || m.ear === "bat") {
        var bat = m.ear === "bat", er = bat ? 0.06 : 0.045, eh = (bat ? 0.13 : 0.1 + 0.015 * (1 - stocky)) + fl;
        // 開口は前やや外向き
        var pg = earShell(T, er * 1.1, eh, 0.75, 0.016 + fl * 0.3), pi = earShell(T, er * 1.1, eh, 0.75, 0.016 + fl * 0.3, "", true);
        pg.rotateY(-0.75 * sz); pi.rotateY(-0.75 * sz);
        ear.add(mesh(T, pg, earMat(), true)); ear.add(mesh(T, pi, innerM));
        ear.position.set(-0.035, 0.064, 0.045 * sk * sz);
        earBase = { x: (bat ? 0.4 : 0.22) * sz, z: 0.05 };
      } else if (m.ear === "fold") {
        // 視線獵犬は小さな玫瑰耳を後ろへ寝かせる、他は先を前へ折る半立耳
        var rose = lean > 0.3, fsh = rose ? "" : "fold", fh = rose ? 0.075 : 0.095;
        var og = earShell(T, 0.04, fh, 0.35, 0.012, fsh), oi = earShell(T, 0.04, fh, 0.35, 0.012, fsh, true);
        og.rotateY(-0.35 * sz); oi.rotateY(-0.35 * sz);
        ear.add(mesh(T, og, earMat(), true)); ear.add(mesh(T, oi, innerM));
        ear.position.set(-0.05, 0.062, 0.05 * sk * sz);
        earBase = rose ? { x: -0.6 * sz, z: 1.9 } : { x: 0.3 * sz, z: 0.0 };
      } else {
        var eL = 0.15 + (coat === 2 ? 0.05 : 0) + 0.03 * stocky, ew = coat === 2 ? 0.012 : 0;
        var fg = earShell(T, 0.042 + ew, -eL, 0.35, 0.012 + ew * 0.6, "flap"); fg.rotateY(sz * Math.PI / 2);
        ear.add(mesh(T, fg, earMat(), !(lite)));
        // 耳根は頭頂の横、頬の外側に沿って垂れる
        ear.position.set(-0.035, 0.046, (0.064 * sk + 0.006 * stocky + hf) * sz);
        earBase = { x: -0.3 * sz, z: 0.12 };
      }
      ear.rotation.x = earBase.x; ear.rotation.z = earBase.z;
      skull.add(ear);
      ears.push({ g: ear, x: earBase.x, z: earBase.z, type: m.ear, sz: sz });
    });
    var toeM;
    function toeMat() { return toeM || (toeM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, map: fur, bumpMap: fur, bumpScale: BUMP * [0.4, 0.8, 1.0, 1.4][coat] })); }
    function earMat() {
      var c = b.model.pat === 4 && lumOf(C2) < lumOf(C1) - 0.15 ? C2 : b.model.pat === 2 ? C1.clone().lerp(C2, 0.6) : C1;
      return new T.MeshStandardMaterial({ color: c, roughness: 0.85, map: fur, bumpMap: fur, bumpScale: BUMP * [0.4, 0.8, 1.0, 1.4][coat], side: T.DoubleSide });
    }

    // ---------- 腿 ----------
    // hip（肩／股関節）→ knee（肘／膝）→ ankle（手根／飛節）→ 足。rest＝立ち姿の角度で、動畫はその上に加減する。
    // 実物と同じく上腕と大腿は胴の皮膚の内側に収め、外に見えるのは肘・膝から下。
    // 肩甲骨（前）と尻〜腿の筋肉（後）は hip に付けた大きな塊で、脚と一緒に動く。
    var pawH = 0.024, th = (1 + 0.22 * stocky) * (1.16 - 0.3 * leanP), feath = coat === 2 ? 0.022 : 0;
    // 各節の斷面：[位置（0＝上端〜1＝下端）, 前, 後, 側]（th を掛ける）
    var SEGF = [
      [[0, 0.036, 0.042, 0.034], [0.3, 0.044, 0.05, 0.038], [0.8, 0.036, 0.042, 0.031], [1, 0.031, 0.037, 0.028]],                       // 上腕（下端の後ろ＝肘頭）
      [[0, 0.034, 0.042, 0.032], [0.15, 0.033, 0.036 + feath * 0.5, 0.031], [0.7, 0.026, 0.028 + feath, 0.025], [1, 0.022, 0.024 + feath * 0.6, 0.022]],   // 前腕
      [[0, 0.024, 0.025, 0.023], [0.5, 0.019, 0.021, 0.02], [1, 0.019, 0.02, 0.02]]                                                      // 中手
    ];
    var SEGH = [
      [[0, 0.05, 0.08, 0.06], [0.3, 0.085, 0.14, 0.08], [0.62, 0.07, 0.115, 0.066], [0.88, 0.058, 0.08, 0.05], [1, 0.052, 0.06, 0.046]], // 大腿（後ろ側＝尻〜ハムストリングの張り、側面から見て尻の輪郭になる）
      [[0, 0.052, 0.068, 0.046], [0.3, 0.042, 0.065 + feath * 0.5, 0.04], [0.55, 0.03, 0.045 + feath * 0.7, 0.03], [0.8, 0.022, 0.03 + feath, 0.022], [1, 0.021, 0.03, 0.021]],   // 下腿（下端の後ろ＝飛節の突起）
      [[0, 0.022, 0.03, 0.022], [0.25, 0.02, 0.023, 0.02], [0.6, 0.018, 0.019, 0.019], [1, 0.019, 0.019, 0.019]]                                // 中足
    ];
    function leg(front, side) {
      var hf2 = front ? 0.8 : -0.8, hp = profAt(hf2);
      var px = hf2 * BL, py = front ? lerp(hp[2], hp[1], 0.45) : lerp(hp[2], hp[1], 0.55);
      var pz = (hp[3] * wB - (front ? 0.08 : 0.06)) * side;   // 前脚：肘は胸の下で内側に（胴の楕円の下端は細い）
      var H = bodyY + py - pawH;
      // 骨の角度（鉛直から、正＝足先が前）と長さの比
      var ang = clamp((bl - 1.05) * 1.2, 0, 0.18) + 0.1 * leanP;   // 後躯の角度（シェパード・視線獵犬は深い）
      var A = front ? [-0.62, 0.02, 0.3] : [0.5 + ang, -0.6 - ang, 0.0];
      var P = front ? [0.3, 0.46, 0.14] : [0.36, 0.38, 0.26];
      var vert = P[0] * Math.cos(A[0]) + P[1] * Math.cos(A[1]) + P[2] * Math.cos(A[2]), f = H / vert;
      var L = [P[0] * f, P[1] * f, P[2] * f];
      var rest = [A[0], A[1] - A[0], A[2] - A[1]];
      var name = front ? "legF" : "legH", u0 = [0, P[0], P[0] + P[1]], SG = front ? SEGF : SEGH;
      var sc = th + fl * 3;
      function seg(i, parent) {
        var len = L[i], keys = [], sc2 = !front && i === 0 ? sc * (1 + 0.32 * leanP) * lerp(0.72, 1, clamp(m.leg / 0.9, 0, 1)) : sc;
        var s0 = SG[i][0], s1 = SG[i][SG[i].length - 1];
        // 上端は親の関節へ少し食い込ませ、下端は子の節と重なる程度に（関節が細くくびれないように）
        if (i > 0) keys.push([0, s0[1] * sc2 * 0.4, s0[1] * sc2 * 0.75, s0[2] * sc2 * 0.75, s0[3] * sc2 * 0.75]);
        SG[i].forEach(function (q) { keys.push([0, -len * q[0], q[1] * sc2, q[2] * sc2, q[3] * sc2]); });
        parent.add(part(keys, 4, name, { legU: [u0[i], u0[i] + P[i]], ox: (front ? 5 : 7) + (side > 0 ? 0 : 2.3), k: 0.03 }));
      }
      var hip = new T.Bone(); hip.position.set(px, py, pz); body.add(hip);
      seg(0, hip);
      if (front) {
        // 肩甲骨：肩の関節から き甲へ斜め後ろ上に伸びる平たい塊（肩の張り）
        var sca = new T.Bone(); sca.rotation.z = Math.PI + 0.42 - A[0]; hip.add(sca);
        sca.add(part([
          [0, 0.03, 0.01, 0.01, 0.01],
          [0, -0.05, 0.034, 0.034, 0.026],
          [0, -0.11, 0.036, 0.032, 0.026],
          [0, -0.17, 0.024, 0.024, 0.018],
          [0, -0.2, 0.008, 0.008, 0.008]
        ], 4, "mus", { k: 0.03 }));
      }
      var knee = new T.Bone(); knee.position.y = -L[0]; hip.add(knee);
      seg(1, knee);
      var ankle = new T.Bone(); ankle.position.y = -L[1]; knee.add(ankle);
      seg(2, ankle);
      // 足：楕円の足先（指の膨らみ）＋肉球。立ち姿で地面と平行になるよう ankle までの角度を打ち消す
      var foot = new T.Bone(); foot.position.y = -L[2]; foot.rotation.z = -A[2]; ankle.add(foot);
      var fs = (1.15 + 0.2 * stocky) * (1 - 0.1 * leanP) + fl * 2;
      foot.add(part([
        [-0.022 * fs, -0.004, 0.012, 0.012, 0.012],
        [-0.012 * fs, -0.006, 0.022 * fs, 0.014 * fs, 0.022 * fs],
        [0.018 * fs, -0.012, 0.02 * fs, 0.011 * fs, 0.026 * fs],
        [0.04 * fs, -0.016, 0.012 * fs, 0.008 * fs, 0.02 * fs],
        [0.05 * fs, -0.018, 0.004, 0.004, 0.006]
      ], 4, "paw", { k: 0.02 }));
      // 指：足先の前に 4 本の指の膨らみと爪（皮膚の格子より細かいので別の網格、足ごとに 1 つにまとめる）
      if (!lite) {
        var pc = paintFor("paw", front ? 5 : 7, 0)(1, 0, 0, 0.03, -0.012, 0), nc = [0.11, 0.09, 0.08];
        var TO = [[0.029, -0.008, 0.0118], [0.034, -0.0026, 0.0122], [0.034, 0.0026, 0.0122], [0.029, 0.008, 0.0118]];
        var parts = [];
        TO.forEach(function (q) {
          var tz = q[1] * fs * 2.4, tx = q[0] * fs + (Math.abs(q[1]) > 0.005 ? 0 : 0.002), r = q[2] * fs;
          parts.push({ g: new T.SphereGeometry(1, 10, 7), s: [r * 1.2, r * 0.82, r * 0.88], p: [tx, -0.024 + r * 0.8, tz], r: -0.15, c: pc });
          parts.push({ g: new T.ConeGeometry(1, 1, 6), s: [0.0032 * fs, 0.01 * fs, 0.0028 * fs], p: [tx + r * 1.1, -0.024 + r * 0.4, tz], r: -2.1, c: nc });
        });
        var tg = mergeParts(T, parts);
        foot.add(mesh(T, tg, toeMat(), true));
      }
      hip.rotation.z = rest[0]; knee.rotation.z = rest[1]; ankle.rotation.z = rest[2];
      return { hip: hip, knee: knee, ankle: ankle, rest: rest, front: front, L: L };
    }
    var legs = [leg(true, 1), leg(true, -1), leg(false, 1), leg(false, -1)];

    // 尾巴：tail（左右搖，rotation.y）→ tailP（上下角度，rotation.z）→ 網格
    var tail = new T.Bone(); tail.position.set(-0.99 * BL, 0.085, 0); body.add(tail);
    var tailP = new T.Bone(); tail.add(tailP);
    var tailRest = 0.45, tm, tf = coat === 2 ? 0.025 : 0;
    if (m.tail === "curl") {
      tm = part([
        [0, -0.01, 0.04 + fl, 0.04 + fl, 0.04 + fl],
        [-0.035, 0.07, 0.048 + fl * 1.4, 0.048 + fl * 1.4, 0.046 + fl * 1.4],
        [0.0, 0.14, 0.046 + fl * 1.4, 0.046 + fl * 1.4, 0.044 + fl * 1.4],
        [0.07, 0.13, 0.036 + fl, 0.036 + fl, 0.034 + fl],
        [0.1, 0.08, 0.02, 0.02, 0.02],
        [0.1, 0.06, 0.006, 0.006, 0.006]
      ], 5, "tail", { ring: 12 });
      tailRest = 0;
    } else if (m.tail === "bob") {
      tm = part([[-0.01, 0, 0.032, 0.032, 0.032], [0.05, 0.012, 0.03 + fl, 0.03 + fl, 0.03 + fl], [0.075, 0.018, 0.006, 0.006, 0.006]], 4, "tail", { ring: 10 });
      tm.rotation.y = Math.PI; tailRest = -0.45;
    } else if (m.tail === "plume") {
      var pL = 0.36 + 0.04 * leanP;
      tm = part([
        [-0.01, 0, 0.042, 0.042, 0.04],
        [pL * 0.3, 0.012, 0.05 + fl + tf * 0.4, 0.058 + fl + tf, 0.048 + fl],
        [pL * 0.72, 0.04, 0.042 + fl, 0.05 + fl + tf, 0.04 + fl],
        [pL, 0.07, 0.008, 0.008, 0.008]
      ], 5, "tail", { ring: 12 });
      tm.rotation.y = Math.PI; tailRest = b.cold >= 2 ? -0.35 : 0.55;
    } else {
      var sL = 0.32 + 0.12 * leanP;
      tm = part([
        [-0.01, 0, 0.034, 0.034, 0.032],
        [sL * 0.35, -0.004, 0.026, 0.028 + tf, 0.025],
        [sL * 0.75, -0.022, 0.016, 0.018 + tf, 0.015],
        [sL, -0.04, 0.005, 0.005, 0.005]
      ], 5, "tail", { ring: 10 });
      tm.rotation.y = Math.PI; tailRest = 0.55;
    }
    tailP.add(tm);
    tailP.rotation.z = tailRest;

    var skin = buildSkin(T, root, b.id + (lite ? ":lo" : ":hi"), lite, coat, fur);
    root.scale.setScalar(S);
    return {
      root: root, body: body, head: head, neck: neck, jaw: jaw, ears: ears, legs: legs, tail: tail, tailP: tailP, tailRest: tailRest,
      S: S, legLen: legLen, bodyY: bodyY, headY0: hy, phase: gate * 1.3, wrap: wrap, cloth: cloth, skin: skin,
      skull: skull, muzzle: { x: mx + ml * 0.5, len: ml + 0.05, r: 0.052 * sk2 }
    };
  }

  // 動畫：v＝速度、mode＝動作、sp＝目前動作區段 { p（0〜1）, ev }
  // 跑步：快時是旋轉襲步（rotary gallop，四腳錯開＋騰空），慢時是快步（trot，對角腳同步）
  var GALLOP_OFF = [0.6, 0.5, 0.0, 0.12], TROT_OFF = [0.0, 0.5, 0.5, 0.0];
  function frac(x) { return x - Math.floor(x); }
  function animateDog(d, v, mode, sp, t, dt) {
    var body = d.body, legs = d.legs;
    var stride = 1.5 * d.S;
    d.phase += (v / Math.max(0.4, stride)) * Math.PI * 2 * dt * 0.5;
    var ph = d.phase, cyc = frac(ph / (Math.PI * 2)), sp6 = clamp(v / 6, 0, 1);
    var gal = sm(2.6, 4.6, v), amp = clamp(v / 5, 0.15, 1);
    var y = d.bodyY, pitch = 0, headPitch = 0, headY = 0, roll = 0, jawOpen = 0;
    var hips = [0, 0, 0, 0], knees = [0, 0, 0, 0], ankles = [0, 0, 0, 0], k;
    var duty = lerp(0.5, 0.36, gal);
    for (k = 0; k < 4; k++) {
      var front = k < 2, q = frac(cyc + lerp(TROT_OFF[k], GALLOP_OFF[k], gal));
      var A = (front ? 0.55 : 0.5) * lerp(0.75, 1.25, gal) * amp;
      if (q < duty) {
        // 著地：腳從前往後推
        var s = q / duty;
        hips[k] = A * (1 - 2 * s);
        if (!front) ankles[k] = -0.25 * Math.sin(Math.PI * s) * amp;
        else ankles[k] = 0.15 * Math.sin(Math.PI * s) * amp;
      } else {
        // 擺盪：收腳往前送
        var s2 = (q - duty) / (1 - duty), e = s2 * s2 * (3 - 2 * s2), fold = Math.sin(Math.PI * s2);
        hips[k] = -A + 2 * A * e;
        if (front) { knees[k] = 0.45 * fold * amp; ankles[k] = -1.5 * fold * amp; }
        else { knees[k] = -0.55 * fold * amp; ankles[k] = 0.6 * fold * amp; }
      }
    }
    // 襲步：背部伸縮（俯仰）、騰空的上下；快步：小幅上下
    y += (Math.abs(Math.sin(ph)) * 0.04 * (1 - gal) + (0.5 + 0.5 * Math.sin(ph * 2 - 1.2)) * 0.06 * gal) * sp6;
    pitch = (Math.sin(ph + 0.6) * 0.09 * gal + Math.sin(ph * 2) * 0.03 * (1 - gal)) * sp6;
    headPitch = -Math.sin(ph + 0.6) * 0.07 * gal * sp6 - 0.12 * gal * sp6;
    jawOpen = sm(3.5, 7, v) * (0.22 + 0.05 * Math.sin(t * 11));
    if (v < 0.3 && mode === M.run) { for (k = 0; k < 4; k++) { hips[k] = 0; knees[k] = 0; ankles[k] = 0; } jawOpen = 0.12 + 0.05 * Math.sin(t * 9); }
    if (mode === M.wade) {
      for (k = 0; k < 4; k++) { hips[k] *= 0.8; knees[k] = (k < 2 ? 0.6 : -0.6) * (0.5 + Math.max(0, Math.sin(ph + k)) * 0.8); ankles[k] = (k < 2 ? -0.8 : 0.6) * Math.max(0, Math.sin(ph + k)); }
      y += 0.04;
    } else if (mode === M.jump || mode === M.dive) {
      hips = [0.75, 0.65, -0.7, -0.75]; knees = [0.5, 0.5, 0.25, 0.25]; ankles = [-1.5, -1.4, 0.2, 0.2];
      pitch = sp ? (0.5 - sp.p) * 0.6 : 0; headPitch = -0.1; jawOpen = 0.05;
    } else if (mode === M.crawl) {
      y = d.bodyY * 0.62; for (k = 0; k < 4; k++) { hips[k] *= 0.6; knees[k] = (k < 2 ? 1 : -1) * 0.9; ankles[k] = (k < 2 ? -0.6 : 0.6); }
      headY = -0.06; headPitch = -0.2;
    } else if (mode === M.swim) {
      y = ((d.wt || WATER_TOP) - 0.06) / d.S;
      for (k = 0; k < 4; k++) { hips[k] = Math.sin(ph * 1.6 + k * 1.5) * 0.7; knees[k] = (k < 2 ? 0.5 : -0.4) * (0.5 + 0.5 * Math.sin(ph * 1.6 + k * 1.5 + 1)); ankles[k] = k < 2 ? -0.6 : 0.3; }
      headPitch = 0.45; pitch = -0.1; jawOpen = 0.04;
    } else if (mode === M.catch) {
      for (k = 0; k < 4; k++) { hips[k] = 0; knees[k] = 0; ankles[k] = 0; }
      var p = sp ? sp.p : 0;
      headPitch = 0.4 + 0.4 * Math.sin(Math.PI * p);
      jawOpen = p > 0.4 && p < 0.75 ? 0.35 : 0.05;
      if (sp && sp.ev !== "catchMiss" && p > 0.55 && p < 0.85) {
        var jp = Math.sin((p - 0.55) / 0.3 * Math.PI);
        y += jp * 0.35; hips = [0.6 * jp, 0.6 * jp, -0.5 * jp, -0.5 * jp]; ankles = [-1.0 * jp, -1.0 * jp, 0.2, 0.2];
      }
    } else if (mode === M.eat) {
      for (k = 0; k < 4; k++) { hips[k] = 0; knees[k] = 0; ankles[k] = 0; }
      hips[0] = hips[1] = 0.15; knees[0] = knees[1] = -0.1;
      headPitch = -1.05; headY = -0.02; pitch = -0.12; jawOpen = 0.12 + 0.1 * Math.max(0, Math.sin(t * 14));
    } else if (mode === M.sit) {
      hips = [-0.45, -0.45, 1.15, 1.15]; knees = [0.1, 0.1, -1.35, -1.35]; ankles = [0, 0, 1.35, 1.35];
      pitch = 0.62; y = d.bodyY * 0.66; headPitch = -0.3; jawOpen = 0.15 + 0.05 * Math.sin(t * 8);
    } else if (mode === M.stun) {
      roll = Math.sin(t * 18) * 0.15; pitch = -0.15;
      for (k = 0; k < 4; k++) { hips[k] = (k < 2 ? 0.2 : -0.2); knees[k] = 0; ankles[k] = 0; }
    } else if (mode === M.mud) {
      for (k = 0; k < 4; k++) { knees[k] *= 1.4; ankles[k] *= 1.3; }
    } else if (mode === M.wait) {
      for (k = 0; k < 4; k++) { hips[k] = 0; knees[k] = 0; ankles[k] = 0; }
      headPitch = 0.15; roll = Math.sin(t * 2.4) * 0.05; jawOpen = 0.1 + 0.05 * Math.sin(t * 9);
    } else if (mode === M.ride) {
      hips = [-0.25, -0.25, 0.3, 0.3]; knees = [0.35, 0.35, -0.45, -0.45]; ankles = [0, 0, 0.2, 0.2];
      y = d.bodyY * 0.9; roll = Math.sin(t * 3.1 + d.phase) * 0.12; headPitch = 0.1;
    } else if (mode === M.slide) {
      hips = [0.7, 0.7, 0.9, 0.9]; knees = [-0.2, -0.2, -1.2, -1.2]; ankles = [0, 0, 1.2, 1.2];
      y = d.bodyY * 0.72; headPitch = 0.2; jawOpen = 0.2;
    }
    for (k = 0; k < 4; k++) {
      var lg = legs[k];
      lg.hip.rotation.z = lg.rest[0] + hips[k]; lg.knee.rotation.z = lg.rest[1] + knees[k]; lg.ankle.rotation.z = lg.rest[2] + ankles[k];
    }
    body.position.y = y;
    body.rotation.z = pitch;
    body.rotation.x = roll;
    d.neck.rotation.z = headPitch;
    d.head.position.y = d.headY0 + headY;
    if (d.jaw) d.jaw.rotation.z = -jawOpen;
    // 尾巴：慢時搖、快時往後伸直
    var wag = (1 - gal * 0.7) * 0.45;
    d.tail.rotation.y = Math.sin(t * (9 - 3 * gal) + d.phase * 0.3) * wag;
    if (d.tailP) d.tailP.rotation.z = d.tailRest + (d.tailRest > 0 ? -0.3 * gal * sp6 : 0.15 * gal * sp6) + Math.sin(ph * 2) * 0.06 * gal;
    // 耳朵：跑步時隨步伐擺動、立耳往後貼
    if (d.ears) d.ears.forEach(function (e) {
      if (e.type === "floppy") { e.g.rotation.z = e.z + Math.sin(ph * 2 + 0.8) * 0.3 * gal * sp6 - 0.55 * gal * sp6; e.g.rotation.x = e.x + Math.sin(ph * 2) * 0.12 * sp6 * e.sz; }
      else { e.g.rotation.z = e.z + 0.35 * gal * sp6; e.g.rotation.x = e.x + 0.1 * gal * sp6 * e.sz; }
    });
  }

  var WX_LOOK = {
    sunny: { sky: 0x86c1ee, fog: [120, 450], sun: 1.0 }, cloudy: { sky: 0xa9b8c6, fog: [90, 330], sun: 0.7 },
    hot: { sky: 0x9fd0f5, fog: [110, 420], sun: 1.15 }, rain: { sky: 0x8a96a2, fog: [60, 240], sun: 0.55 },
    snow: { sky: 0xc9d3dc, fog: [50, 220], sun: 0.6 }, windy: { sky: 0x9cc4e6, fog: [100, 380], sun: 0.95 },
    typhoon: { sky: 0x5d6a74, fog: [25, 150], sun: 0.4 }, blizzard: { sky: 0xdfe6ea, fog: [12, 95], sun: 0.55 },
    sandstorm: { sky: 0xc9a26a, fog: [10, 90], sun: 0.6 }, fog: { sky: 0xc7ccd0, fog: [8, 75], sun: 0.6 }
  };
  var TERRAIN_LOOK = {
    park: { ground: 0x5f9a46, track: null },
    forest: { ground: 0x3f6f35, track: [0.5, 0.38, 0.26] },
    snowmtn: { ground: 0xeef3f6, track: [0.88, 0.9, 0.95] },
    desert: { ground: 0xd9b778, track: [0.86, 0.72, 0.5] },
    beach: { ground: 0xe8d6a8, track: [0.8, 0.7, 0.52] }
  };
  function weatherLook(card) {
    var w = WX_LOOK[card.weather] || WX_LOOK.sunny, tl = TERRAIN_LOOK[card.terrain] || TERRAIN_LOOK.park;
    var ground = tl.ground;
    if ((card.weather === "snow" || card.weather === "blizzard") && card.terrain !== "snowmtn") ground = 0xdfe7ea;
    return { sky: w.sky, fog: w.fog, sun: w.sun, ground: ground };
  }
  var TRACK_COLOR = { firm: [0.73, 0.55, 0.36], good: [0.62, 0.46, 0.3], soft: [0.52, 0.38, 0.25], heavy: [0.44, 0.32, 0.22] };
  var GROUND_SHADE = { firm: 1, good: 0.94, soft: 0.86, heavy: 0.78 };

  // 坡道的高度（其餘為 0）與坡度：平滑的 (1−cos)/2 起伏，兩端坡度為 0
  function trackY(course, s) {
    if (s < 0 || s > course.length) return 0;
    var p = Core.partAt(course, s);
    if (p.type !== "hill") return 0;
    return p.hh * (1 - Math.cos(2 * Math.PI * (s - p.s0) / p.len)) / 2;
  }
  function trackSlope(course, s) {
    if (s < 0 || s > course.length) return 0;
    var p = Core.partAt(course, s);
    if (p.type !== "hill") return 0;
    return p.hh * Math.PI / p.len * Math.sin(2 * Math.PI * (s - p.s0) / p.len);
  }
  var NO_FENCE = { pool: 1, bridge: 1 };

  // 高架關卡（爬高牆、平衡木、溜滑梯、階梯、蹬牆連跳）的高度輪廓：local＝關卡內里程，S＝體型倍率
  function elevH(p, S) {
    if (p.type === "climbwall") return 0.5 + 1.3 * S;
    if (p.type === "dogwalk") return 0.6 + 0.4 * S;
    if (p.type === "slide") return 0.8 + 1.0 * S;
    if (p.type === "ski") return 2.4;
    if (p.type === "stairs") return 0.9 + 0.6 * S;
    if (p.type === "wallkick") return 1.0 + 1.2 * S;
    return 0;
  }
  function elevY(p, local, S) {
    var H = elevH(p, S), L = p.len, u;
    if (!H) return 0;
    if (p.type === "climbwall") return local < L * 0.35 ? H * local / (L * 0.35) : local < L * 0.65 ? H : H * (L - local) / (L * 0.35);
    if (p.type === "dogwalk") return local < L * 0.25 ? H * local / (L * 0.25) : local < L * 0.75 ? H : H * (L - local) / (L * 0.25);
    if (p.type === "slide") return local < L * 0.3 ? H * local / (L * 0.3) : H * (L - local) / (L * 0.7);
    if (p.type === "stairs") return local < L * 0.55 ? H * local / (L * 0.55) : H * (L - local) / (L * 0.45);
    if (p.type === "ski") { u = local / L; return H * (1 - u) * (1 - u); }   // 滑雪：從高台一路滑下來，坡度越來越緩
    if (p.type === "wallkick") {
      var kz = L * 0.8;
      if (local < kz) return H * local / kz;
      u = (local - kz) / (L - kz);
      return H * (1 - u * u);
    }
    return 0;
  }
  var HURDLE_LIKE = { hurdle: 1, hurdlerace: 1 };
  function hurdleH(p, S) { return p.type === "hurdlerace" ? 0.15 + 0.3 * S : 0.22 + 0.45 * S; }
  // 圓形通道：θ∈[0,2π] 對應的跑道方向位移 u、高度 y（一圈之後回到地面，往前推進 LOOP_C）
  function loopAt(theta) {
    var R = Core.LOOP_R;
    return { u: 1.6 * R * Math.sin(theta) + R * theta, y: R * (1 - Math.cos(theta)), du: R * (1.6 * Math.cos(theta) + 1), dy: R * Math.sin(theta) };
  }

  function buildTrack(T, scene, card) {
    var course = card.course, L = course.length, tl = TERRAIN_LOOK[card.terrain] || TERRAIN_LOOK.park;
    var shade = GROUND_SHADE[card.ground] || 1;
    var tc = tl.track ? tl.track.map(function (c) { return c * shade; }) : (TRACK_COLOR[card.ground] || TRACK_COLOR.firm);
    if ((card.weather === "snow" || card.weather === "blizzard") && card.terrain !== "snowmtn") tc = [0.86, 0.86, 0.88];
    var pos = [], col = [], idx = [], s, k = 0;
    var S0 = -25, S1 = L + 70;
    function partColor(sv) {
      if (sv < 0 || sv > L) return tc;
      var p = Core.partAt(course, sv);
      if (p.type === "pool") return p.kind === "shallow" ? [0.6, 0.85, 0.8] : p.kind === "stream" ? [0.35, 0.5, 0.45] : [0.55, 0.78, 0.86];
      if (p.type === "bridge") return [0.16, 0.36, 0.5];
      if (p.type === "ditch") { var dl = sv - p.s0, d0 = p.len / 2 - p.dw / 2; if (dl >= d0 && dl <= d0 + p.dw) return [0.12, 0.26, 0.36]; }
      if (p.type === "conveyor") return [0.22, 0.22, 0.24];
      if (p.type === "sprinkler") return tc.map(function (c) { return c * 0.82; });
      if (p.type === "tirerun" || p.type === "ballpit") return [0.36, 0.62, 0.32];
      if (p.type === "surf") return [0.2, 0.55, 0.78];
      if (p.type === "ski") return [0.94, 0.96, 0.99];
      if (p.type === "skateboard") return [0.55, 0.55, 0.58];
      if (p.type === "mud") return p.kind === "snow" ? [0.95, 0.97, 1] : p.kind === "sand" ? [0.92, 0.8, 0.57] : [0.3, 0.21, 0.13];
      return tc;
    }
    for (s = S0; s <= S1; s += 1) {
      var a = P(course, s, HALF_W), b = P(course, s, -HALF_W), y = trackY(course, s), c = partColor(s);
      var stripe = (Math.floor(s / 4) % 2 ? 0.97 : 1);
      pos.push(a.x, y + 0.01, a.z, b.x, y + 0.01, b.z);
      col.push(c[0] * stripe, c[1] * stripe, c[2] * stripe, c[0] * stripe, c[1] * stripe, c[2] * stripe);
      if (k > 0) { var i = k * 2; idx.push(i - 2, i - 1, i, i - 1, i + 1, i); }
      k++;
    }
    var g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    var tr = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: T.DoubleSide }));
    tr.receiveShadow = true; scene.add(tr);
    // 坡道兩側的土堤（從地面接到坡頂，看起來是一座小丘）
    course.parts.forEach(function (p) {
      if (p.type !== "hill") return;
      var bp = [], bi = [], n = 0;
      for (var q = 0; q <= p.len; q += 1) {
        var yy = trackY(course, p.s0 + q);
        [HALF_W, HALF_W + 2 + yy * 2.5, -HALF_W, -HALF_W - 2 - yy * 2.5].forEach(function (off, m) {
          var pp = P(course, p.s0 + q, off); bp.push(pp.x, m % 2 ? 0 : yy, pp.z);
        });
        if (n > 0) { var o = n * 4; bi.push(o - 4, o - 3, o, o - 3, o + 1, o, o - 2, o + 2, o - 1, o - 1, o + 2, o + 3); }
        n++;
      }
      var bg = new T.BufferGeometry(); bg.setAttribute("position", new T.Float32BufferAttribute(bp, 3)); bg.setIndex(bi); bg.computeVertexNormals();
      var hc = p.kind === "snow" ? "#eef3f6" : p.kind === "dune" ? "#d8b679" : "#5b8f43";
      scene.add(new T.Mesh(bg, mat(T, hc, { side: T.DoubleSide })));
    });

    // 跑道分隔線（虛線）
    var lp = [];
    for (var ln = 0; ln <= NL; ln++) {
      var off = (ln - NL / 2) * Core.LANE_W;
      for (s = 0; s < L; s += 2) {
        var pt = Core.partAt(course, s).type;
        if (pt === "pool" || pt === "bridge" || pt === "conveyor" || pt === "ditch" || pt === "surf" || pt === "ski") continue;
        var p1 = P(course, s, off), p2 = P(course, s + 1, off);
        lp.push(p1.x, trackY(course, s) + 0.03, p1.z, p2.x, trackY(course, s + 1) + 0.03, p2.z);
      }
    }
    var lg = new T.BufferGeometry(); lg.setAttribute("position", new T.Float32BufferAttribute(lp, 3));
    scene.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: card.terrain === "snowmtn" ? 0x5a8fc0 : 0xffffff, transparent: true, opacity: 0.55 })));

    // 外柵欄：柱子＋橫桿（instanced；坡道上跟著高度與坡度）
    var posts = [], rails = [];
    for (s = S0; s <= S1; s += 3) {
      [1, -1].forEach(function (sd) {
        var p = P(course, s, sd * (HALF_W + 0.4)), q = P(course, s + 3, sd * (HALF_W + 0.4));
        if (s >= 0 && s <= L && (NO_FENCE[Core.partAt(course, s).type] || NO_FENCE[Core.partAt(course, Math.min(L, s + 3)).type])) return;
        var y1 = trackY(course, s), y2 = trackY(course, s + 3), flat = Math.hypot(q.x - p.x, q.z - p.z);
        posts.push([p.x, p.z, y1]);
        rails.push([(p.x + q.x) / 2, (p.z + q.z) / 2, Math.atan2(q.z - p.z, q.x - p.x), Math.hypot(flat, y2 - y1), (y1 + y2) / 2, Math.atan2(y2 - y1, flat)]);
      });
    }
    var fenceCol = card.terrain === "forest" || card.terrain === "beach" ? "#8d6e4f" : "#f4f4f0";
    var white = mat(T, fenceCol);
    var pm = new T.InstancedMesh(new T.BoxGeometry(0.1, 1, 0.1), white, posts.length);
    var rm = new T.InstancedMesh(new T.BoxGeometry(1, 0.08, 0.08), white, rails.length);
    var o3 = new T.Object3D();
    posts.forEach(function (q, i) { o3.position.set(q[0], 0.5 + q[2], q[1]); o3.rotation.set(0, 0, 0); o3.scale.set(1, 1, 1); o3.updateMatrix(); pm.setMatrixAt(i, o3.matrix); });
    o3.rotation.order = "YZX";
    rails.forEach(function (q, i) { o3.position.set(q[0], 0.95 + q[4], q[1]); o3.rotation.set(0, -q[2], q[5]); o3.scale.set(q[3], 1, 1); o3.updateMatrix(); rm.setMatrixAt(i, o3.matrix); });
    scene.add(pm); scene.add(rm);
  }

  // 激流的水紋貼圖（每幀移動 offset）
  function stripeTex(T, a, b) {
    var c = document.createElement("canvas"); c.width = 64; c.height = 16;
    var g = c.getContext("2d"); g.fillStyle = a; g.fillRect(0, 0, 64, 16);
    g.fillStyle = b; for (var i = 0; i < 6; i++) g.fillRect(i * 11 + (i % 2) * 3, (i * 5) % 14, 6, 2);
    var tx = new T.CanvasTexture(c); tx.wrapS = tx.wrapT = T.RepeatWrapping; return tx;
  }
  var DOCK_H = 0.6, BRIDGE_Y = 0.4;
  var SEESAW_HP = 0.36, SEESAW_A = Math.atan2(0.36, 2);   // 蹺蹺板支點高度與傾斜角（板長 4 m，一端著地）
  function waterTop(kind) { return kind === "shallow" ? 0.14 : kind === "deep" ? 0.42 : WATER_TOP; }

  // 每個關卡在各跑道上的道具（關卡都在直線段上，方向固定）
  function buildObstacles(T, scene, card, props) {
    var course = card.course;
    // 每組道具的尺寸依該枠的狗（關卡賽）；真賽狗任何狗都可能用任何一組，一律用中型犬的尺寸
    var sizes = [];
    for (var sk = 0; sk < NL; sk++) sizes.push(CROWD ? SIZE_SCALE[3] : sizeScale(card.dogs[sk].breed));
    var red = mat(T, "#e53935"), wht = mat(T, "#f5f5f5"), blue = mat(T, "#1e88e5"), yel = mat(T, "#fdd835"), grn = mat(T, "#43a047");
    var wood = mat(T, "#8d5a32"), rock = mat(T, "#8a8a85"), snowM = mat(T, "#f5f8fa");
    function place(obj, s, off, y) { var p = P(course, s, off); obj.position.set(p.x, y || 0, p.z); obj.rotation.y = -p.h; scene.add(obj); return obj; }
    function grp1(m) { var g = new T.Group(); g.add(m); return g; }
    course.parts.forEach(function (p) {
      var lane, q;
      if (p.type === "hurdle") {
        var gap = p.len / (p.bars + 1), hk = p.kind || "bar";
        for (var j = 1; j <= p.bars; j++) {
          if (hk === "log" || hk === "snowbank") {
            // 倒木／雪堆：一整條橫跨全部跑道
            var big = hk === "log" ? mesh(T, new T.CylinderGeometry(0.28, 0.32, HALF_W * 2 + 1, 10), wood, true) : mesh(T, new T.SphereGeometry(1, 12, 6), snowM, true);
            if (hk === "log") { big.rotation.x = Math.PI / 2; big.position.y = 0.3; }
            else big.scale.set(0.9, 0.55, HALF_W + 0.5);
            place(grp1(big), p.s0 + gap * j, 0);
            continue;
          }
          for (lane = 0; lane < NL; lane++) {
            var S = sizes[lane], h = 0.22 + 0.45 * S, grp = new T.Group();
            if (hk === "hay") {
              var bale = mesh(T, new T.CylinderGeometry(h / 2 + 0.05, h / 2 + 0.05, 1.3, 10), mat(T, "#d9b25f"), true);
              bale.rotation.x = Math.PI / 2; bale.position.y = h / 2 + 0.05; grp.add(bale);
            } else if (hk === "tire") {
              var R = 0.3 + 0.35 * S, cy = 0.3 + 1.1 * S;
              var tire = mesh(T, new T.TorusGeometry(R, 0.09, 6, 16), mat(T, "#222"), true); tire.rotation.y = Math.PI / 2; tire.position.y = cy; grp.add(tire);
              [-1, 1].forEach(function (sd) { var post = mesh(T, new T.CylinderGeometry(0.04, 0.04, cy + R + 0.2, 5), wht); post.position.set(0, (cy + R + 0.2) / 2, sd * (R + 0.15)); grp.add(post); });
            } else {
              [-1, 1].forEach(function (sd) { var post = mesh(T, new T.CylinderGeometry(0.04, 0.04, h + 0.25, 6), wht, true); post.position.set(0, (h + 0.25) / 2, sd * 0.7); grp.add(post); });
              var bar = mesh(T, new T.CylinderGeometry(0.035, 0.035, 1.4, 6), (j + lane) % 2 ? red : blue, true); bar.rotation.x = Math.PI / 2; bar.position.y = h; grp.add(bar);
              props.bars[lane + ":" + p.s0 + ":" + j] = { mesh: bar, h: h };
            }
            place(grp, p.s0 + gap * j, laneOff(lane));
          }
        }
      } else if (p.type === "tunnel") {
        for (lane = 0; lane < NL; lane++) {
          var r = Math.min(0.72, 0.22 + 0.55 * sizes[lane]);
          var tg = new T.CylinderGeometry(r, r, p.len, 14, 1, true, 0, Math.PI);
          // 半透明，鑽在裡面的狗看得到；雪山是冰洞色
          var tcol = card.terrain === "snowmtn" ? (lane % 2 ? "#e1f5fe" : "#b3e5fc") : ["#e53935", "#1e88e5", "#fdd835", "#43a047", "#8e24aa", "#fb8c00"][lane % 6];
          var tube = mesh(T, tg, mat(T, tcol, { side: T.DoubleSide, transparent: true, opacity: 0.55, depthWrite: false }), false);
          // 圓柱軸轉到跑道方向（局部 +X），θ∈[0,π] 那一半朝上＝拱形隧道
          tube.rotation.z = Math.PI / 2;
          place(grp1(tube), p.s0 + p.len / 2, laneOff(lane));
        }
      } else if (p.type === "frisbee") {
        for (lane = 0; lane < NL; lane++) {
          var ring = mesh(T, new T.RingGeometry(0.6, 0.75, 20), yel); ring.rotation.x = -Math.PI / 2;
          place(grp1(ring), p.s0 + p.len * 0.5, laneOff(lane), 0.03);
          var man = person(T, ["#3949ab", "#00897b", "#c62828", "#6d4c41", "#5e35b1", "#f57c00"][lane % 6]);
          place(man, p.s0 + p.len * 0.5 + 6, laneOff(lane) + 0.8);
          props.throwers[lane + ":" + p.s0] = P(course, p.s0 + p.len * 0.5 + 6, laneOff(lane) + 0.8);
        }
      } else if (p.type === "weave") {
        for (lane = 0; lane < NL; lane++) for (var w = 1; w < p.len - 0.5; w += 2) {
          var pole = mesh(T, new T.CylinderGeometry(0.03, 0.03, 0.5 + 0.8 * sizes[lane], 5), (w % 4 === 1) ? red : wht, true);
          pole.position.y = (0.5 + 0.8 * sizes[lane]) / 2;
          place(grp1(pole), p.s0 + w, laneOff(lane));
        }
      } else if (p.type === "pool") {
        var pk = p.kind || "std", top = waterTop(pk), w0 = pk === "dock" ? Core.DOCK_RUN : 0, wl = p.len - w0;
        var wcol = { std: 0x2f9be0, deep: 0x1565c0, shallow: 0x66d9e8, stream: 0x3a8fb7, dock: 0x2f9be0, ice: 0xa7dcef }[pk];
        var wm = new T.MeshStandardMaterial({ color: wcol, transparent: true, opacity: pk === "deep" ? 0.82 : 0.72, roughness: 0.1, metalness: 0.1 });
        if (pk === "stream") { wm.color.set(0xffffff); wm.map = stripeTex(T, "#3a8fb7", "#d7f0ff"); wm.map.repeat.set(wl / 4, 3); props.flows.push(wm.map); }
        place(grp1(new T.Mesh(new T.BoxGeometry(wl, top, HALF_W * 2), wm)), p.s0 + w0 + wl / 2, 0, top / 2);
        if (pk === "stream" || pk === "shallow") {
          // 自然水域：岸邊是石頭，不是池壁
          for (q = 0; q < wl * 1.2; q++) {
            var st = mesh(T, new T.DodecahedronGeometry(0.25 + ((q * 13) % 7) / 14, 0), rock, true); st.scale.y = 0.6;
            place(grp1(st), p.s0 + w0 + ((q * 37) % (wl * 10)) / 10, (q % 2 ? 1 : -1) * (HALF_W + 0.4), 0.1);
          }
        } else {
          var wallH = top + (pk === "deep" ? 0.45 : 0.15), wallM = pk === "ice" ? snowM : wht;
          [-1, 1].forEach(function (sd) { place(grp1(mesh(T, new T.BoxGeometry(wl + 0.6, wallH, 0.3), wallM)), p.s0 + w0 + wl / 2, sd * (HALF_W + 0.15), wallH / 2); });
          [0, 1].forEach(function (e) { if (!(pk === "dock" && e === 0)) place(grp1(mesh(T, new T.BoxGeometry(0.3, top + 0.05, HALF_W * 2), wallM)), p.s0 + w0 + e * wl, 0, (top + 0.05) / 2); });
        }
        if (pk === "dock") place(grp1(mesh(T, new T.BoxGeometry(Core.DOCK_RUN, DOCK_H, HALF_W * 2), wood, true)), p.s0 + Core.DOCK_RUN / 2, 0, DOCK_H / 2);
        if (pk === "ice") {
          var iceM = mat(T, "#ffffff", { transparent: true, opacity: 0.85 });
          for (q = 0; q < wl * 0.8; q++) {
            var ice = mesh(T, new T.BoxGeometry(0.5 + (q % 3) * 0.3, 0.12, 0.4 + (q % 4) * 0.2), iceM);
            ice.rotation.y = q; place(grp1(ice), p.s0 + w0 + ((q * 53) % (wl * 10)) / 10, (((q * 71) % 100) / 100 - 0.5) * HALF_W * 1.8, top);
          }
        }
      } else if (p.type === "mud") {
        var bm = mat(T, p.kind === "snow" ? "#ffffff" : p.kind === "sand" ? "#d9bb80" : "#4a3320");
        for (q = 0; q < p.len * 2; q++) {
          var lump = mesh(T, new T.SphereGeometry(0.3 + ((q * 37) % 10) / 20, 6, 4), bm); lump.scale.y = p.kind === "snow" ? 0.45 : 0.25;
          place(grp1(lump), p.s0 + ((q * 53) % (p.len * 10)) / 10, (((q * 71) % 100) / 100 - 0.5) * HALF_W * 1.8, 0);
        }
      } else if (p.type === "aframe") {
        for (lane = 0; lane < NL; lane++) {
          var H = 0.4 + 1.1 * sizes[lane], half = p.len / 2, slope = Math.atan2(H, half), plen = Math.hypot(H, half);
          var ag = new T.Group();
          [-1, 1].forEach(function (sd) {
            var board = mesh(T, new T.BoxGeometry(plen, 0.06, 1.0), sd < 0 ? yel : mat(T, "#5d4037"), true);
            board.position.set(sd * half / 2, H / 2, 0); board.rotation.z = -sd * slope; ag.add(board);
          });
          place(ag, p.s0 + half, laneOff(lane));
        }
      } else if (p.type === "treat") {
        for (lane = 0; lane < NL; lane++) {
          var bowl = mesh(T, new T.CylinderGeometry(0.22, 0.15, 0.12, 10), mat(T, "#c62828")); bowl.position.y = 0.06;
          var meat = mesh(T, new T.SphereGeometry(0.13, 6, 4), mat(T, "#8d4b2a")); meat.position.y = 0.14; meat.scale.y = 0.5;
          var bg = new T.Group(); bg.add(bowl); bg.add(meat);
          place(bg, p.s0 + p.len * 0.3 + 1.2, laneOff(lane) - 0.55);
        }
      } else if (p.type === "stay") {
        for (lane = 0; lane < NL; lane++) {
          var mt = mesh(T, new T.BoxGeometry(1.4, 0.04, 1.4), lane % 2 ? grn : blue); mt.position.y = 0.02;
          place(grp1(mt), p.s0 + p.len * 0.5 + 0.3, laneOff(lane));
        }
      } else if (p.type === "bridge") {
        // 河流（橫跨整個畫面）＋每條跑道一座吊橋
        place(grp1(new T.Mesh(new T.BoxGeometry(p.len + 4, 0.04, 140), new T.MeshStandardMaterial({ color: 0x2a6f99, roughness: 0.2 }))), p.s0 + p.len / 2, 0, 0.02);
        var rope = mat(T, "#c8a46e");
        for (lane = 0; lane < NL; lane++) {
          var bgp = new T.Group();
          var deck = mesh(T, new T.BoxGeometry(p.len, 0.08, 1.05), wood, true); deck.position.y = BRIDGE_Y - 0.04; bgp.add(deck);
          [-1, 1].forEach(function (sd) {
            var rp = mesh(T, new T.CylinderGeometry(0.025, 0.025, p.len, 4), rope); rp.rotation.z = Math.PI / 2; rp.position.set(0, BRIDGE_Y + 0.75, sd * 0.55); bgp.add(rp);
            for (var e2 = 0; e2 <= p.len; e2 += 3) { var ps = mesh(T, new T.CylinderGeometry(0.04, 0.04, 0.8, 4), wood); ps.position.set(e2 - p.len / 2, BRIDGE_Y + 0.35, sd * 0.55); bgp.add(ps); }
          });
          place(bgp, p.s0 + p.len / 2, laneOff(lane));
        }
      }
    });
    buildObstacles2(T, scene, card, props, place, grp1, sizes);
  }

  // 新關卡（2026-10-29）的道具：每條跑道一組，體型越大的狗道具越高
  function buildObstacles2(T, scene, card, props, place, grp1, sizes) {
    var course = card.course, lane, q;
    var red = mat(T, "#e53935"), wht = mat(T, "#f5f5f5"), blue = mat(T, "#1e88e5"), yel = mat(T, "#fdd835"), grn = mat(T, "#43a047");
    var wood = mat(T, "#8d5a32"), dark = mat(T, "#263238"), orange = mat(T, "#fb8c00"), pink = mat(T, "#ec407a"), purple = mat(T, "#8e24aa");
    var LC = ["#e53935", "#1e88e5", "#fdd835", "#43a047", "#8e24aa", "#fb8c00"];
    // 兩點之間的板子（local 座標：x＝跑道方向，y＝高度）
    function board(g, x0, y0, x1, y1, w, th, m) {
      var len = Math.hypot(x1 - x0, y1 - y0), b = mesh(T, new T.BoxGeometry(len, th, w), m, true);
      b.position.set((x0 + x1) / 2, (y0 + y1) / 2 - th / 2, 0); b.rotation.z = Math.atan2(y1 - y0, x1 - x0); g.add(b); return b;
    }
    function post(g, x, z, h, m, r) { var c = mesh(T, new T.CylinderGeometry(r || 0.04, r || 0.04, h, 6), m || wht, true); c.position.set(x, h / 2, z); g.add(c); return c; }
    course.parts.forEach(function (p) {
      var j, g, S, H;
      if (p.type === "hurdlerace") {
        // 田徑跨欄：低欄、黑白條紋橫桿、L 型底座
        var gap = p.len / (p.bars + 1), stripe = new T.MeshStandardMaterial({ map: stripeTex(T, "#111111", "#ffffff"), roughness: 0.6 });
        for (j = 1; j <= p.bars; j++) for (lane = 0; lane < NL; lane++) {
          var h = hurdleH(p, sizes[lane]); g = new T.Group();
          [-1, 1].forEach(function (sd) {
            post(g, 0, sd * 0.62, h, wht, 0.03);
            var foot = mesh(T, new T.BoxGeometry(0.5, 0.04, 0.06), wht); foot.position.set(-0.2, 0.02, sd * 0.62); g.add(foot);
          });
          var bar = mesh(T, new T.BoxGeometry(0.04, 0.1, 1.3), stripe, true); bar.position.y = h; g.add(bar);
          props.bars[lane + ":" + p.s0 + ":" + j] = { mesh: bar, h: h };
          place(g, p.s0 + gap * j, laneOff(lane));
        }
      } else if (p.type === "firewheel") {
        // 風火輪：立在支架上的火圈，周圍一圈會閃動的火焰
        var fg = p.len / (p.rings + 1), fire = mat(T, "#ff6d00", { emissive: "#ff3d00", emissiveIntensity: 0.9 }), flame = mat(T, "#ffd54f", { emissive: "#ffab00", emissiveIntensity: 1.0 });
        for (j = 1; j <= p.rings; j++) for (lane = 0; lane < NL; lane++) {
          S = sizes[lane]; var R = 0.35 + 0.4 * S, cy = 0.55 + 0.75 * S; g = new T.Group();
          var ring = mesh(T, new T.TorusGeometry(R, 0.06, 6, 20), fire, true); ring.rotation.y = Math.PI / 2; ring.position.y = cy; g.add(ring);
          [-1, 1].forEach(function (sd) { post(g, 0, sd * (R + 0.12), cy, dark, 0.035); });
          for (q = 0; q < 10; q++) {
            var a = q / 10 * Math.PI * 2, fl = mesh(T, new T.ConeGeometry(0.07, 0.22, 5), q % 2 ? fire : flame);
            fl.position.set(0, cy + Math.sin(a) * (R + 0.08), Math.cos(a) * (R + 0.08)); fl.rotation.x = -a + Math.PI / 2;
            g.add(fl); props.flames.push({ m: fl, k: q + lane * 3 + j });
          }
          place(g, p.s0 + fg * j, laneOff(lane));
        }
      } else if (p.type === "looptube") {
        // 圓形通道：沿著一整圈路線的透明管（每條跑道一條），下方有兩個支架
        for (lane = 0; lane < NL; lane++) {
          S = sizes[lane]; var rt = 0.3 + 0.4 * S, pts = [];
          for (q = 0; q <= 72; q++) {
            var th = q / 72 * Math.PI * 2, L0 = loopAt(th), nl = Math.hypot(L0.du, L0.dy) || 1;
            pts.push(new T.Vector3(L0.u - L0.dy / nl * rt, L0.y + L0.du / nl * rt, (th / (Math.PI * 2) - 0.5) * 0.6));
          }
          pts.unshift(new T.Vector3(-1.2, rt, -0.3)); pts.push(new T.Vector3(Core.LOOP_C + 1.2, rt, 0.3));
          var tube = mesh(T, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 160, rt, 12, false),
            mat(T, LC[lane % LC.length], { transparent: true, opacity: 0.38, side: T.DoubleSide, depthWrite: false }), false);
          g = new T.Group(); g.add(tube);
          var rimM = mat(T, "#eceff1");
          [0, Math.PI].forEach(function (th2) { var L1 = loopAt(th2); var rim = mesh(T, new T.TorusGeometry(rt + 0.02, 0.04, 5, 16), rimM); rim.position.set(L1.u, L1.y + (th2 ? -rt : rt), (th2 / (Math.PI * 2) - 0.5) * 0.6); rim.rotation.y = Math.PI / 2; g.add(rim); });
          var top = loopAt(Math.PI);
          post(g, top.u, 0.9, top.y + 2 * rt, rimM, 0.07); post(g, top.u, -0.9, top.y + 2 * rt, rimM, 0.07);
          place(g, p.s0 + Core.LOOP_IN, laneOff(lane));
        }
      } else if (p.type === "climbwall") {
        // 爬高牆：陡峭的彩色攀岩板（上面有岩點）＋頂端平台＋下坡板
        for (lane = 0; lane < NL; lane++) {
          S = sizes[lane]; H = elevH(p, S); g = new T.Group();
          var L = p.len, x0 = -L / 2;
          board(g, x0, 0, x0 + L * 0.35, H, 1.1, 0.1, mat(T, LC[lane % LC.length]));
          board(g, x0 + L * 0.35, H, x0 + L * 0.65, H, 1.1, 0.12, wood);
          board(g, x0 + L * 0.65, H, x0 + L, 0, 1.1, 0.08, wood);
          for (q = 0; q < 9; q++) {
            var f = (q + 0.5) / 9, hold = mesh(T, new T.DodecahedronGeometry(0.06, 0), [yel, pink, grn, purple][q % 4]);
            hold.position.set(x0 + L * 0.35 * f, H * f + 0.03, ((q * 37) % 7 / 7 - 0.5) * 0.8); g.add(hold);
          }
          [-1, 1].forEach(function (sd) { post(g, x0 + L * 0.35, sd * 0.5, H, wood, 0.06); post(g, x0 + L * 0.65, sd * 0.5, H, wood, 0.06); });
          place(g, p.s0 + L / 2, laneOff(lane));
        }
      } else if (p.type === "wallkick") {
        // 蹬牆連跳：左右交錯的高牆板＋最後的平台
        var kz = p.len * 0.8, kg = kz / p.kicks;
        for (lane = 0; lane < NL; lane++) {
          S = sizes[lane]; H = elevH(p, S); g = new T.Group();
          for (j = 1; j <= p.kicks; j++) {
            var wall = mesh(T, new T.BoxGeometry(kg * 0.9, H + 0.6, 0.1), j % 2 ? mat(T, "#90a4ae") : mat(T, "#b0bec5"), true);
            wall.position.set((j - 0.5) * kg, (H + 0.6) / 2, (j % 2 ? 1 : -1) * 0.7); g.add(wall);
            var pad = mesh(T, new T.BoxGeometry(0.35, 0.35, 0.03), yel); pad.position.set((j - 0.5) * kg, H * (j - 0.5) / p.kicks + 0.25, (j % 2 ? 1 : -1) * 0.64); g.add(pad);
          }
          var plat = mesh(T, new T.BoxGeometry(0.9, 0.12, 1.2), wood, true); plat.position.set(kz, H - 0.06, 0); g.add(plat);
          [-1, 1].forEach(function (sd) { post(g, kz, sd * 0.5, H - 0.1, wood, 0.05); });
          place(g, p.s0, laneOff(lane));
        }
      } else if (p.type === "seesaw") {
        // 蹺蹺板：板子的傾斜在 frame() 依每隻狗的位置更新
        for (lane = 0; lane < NL; lane++) {
          g = new T.Group();
          var piv = mesh(T, new T.ConeGeometry(0.28, SEESAW_HP, 4), dark, true); piv.position.y = SEESAW_HP / 2; g.add(piv);
          var arm = new T.Group(); arm.position.y = SEESAW_HP; g.add(arm);
          var plank = mesh(T, new T.BoxGeometry(4.2, 0.08, 0.9), lane % 2 ? yel : blue, true); plank.position.y = 0.04; arm.add(plank);
          [-1, 1].forEach(function (sd) { var tip = mesh(T, new T.BoxGeometry(0.6, 0.085, 0.92), red); tip.position.set(sd * 1.8, 0.045, 0); arm.add(tip); });
          arm.rotation.z = SEESAW_A;
          props.seesaws[lane + ":" + p.s0] = arm;
          place(g, p.s0 + p.len / 2, laneOff(lane));
        }
      } else if (p.type === "dogwalk") {
        // 平衡木：上坡板、窄的高架木板、下坡板；兩端黃色的接觸區
        for (lane = 0; lane < NL; lane++) {
          S = sizes[lane]; H = elevH(p, S); g = new T.Group();
          var L2 = p.len, a0 = -L2 / 2;
          board(g, a0, 0, a0 + L2 * 0.25, H, 0.32, 0.06, yel);
          board(g, a0 + L2 * 0.25, H, a0 + L2 * 0.75, H, 0.3, 0.07, mat(T, "#6d4c41"));
          board(g, a0 + L2 * 0.75, H, a0 + L2, 0, 0.32, 0.06, yel);
          for (q = 0; q <= 2; q++) { var xx = a0 + L2 * (0.25 + 0.25 * q); post(g, xx, 0.12, H, dark, 0.03); post(g, xx, -0.12, H, dark, 0.03); }
          place(g, p.s0 + L2 / 2, laneOff(lane));
        }
      } else if (p.type === "tirerun") {
        // 輪胎陣：每 1 m 一對平放的輪胎
        var tireM = mat(T, "#212121"), tg = new T.TorusGeometry(0.24, 0.08, 6, 14);
        for (lane = 0; lane < NL; lane++) for (q = 0.5; q < p.len; q += 1) [-1, 1].forEach(function (sd) {
          var tr = mesh(T, tg, tireM, true); tr.rotation.x = Math.PI / 2;
          place(grp1(tr), p.s0 + q + (sd > 0 ? 0.5 : 0), laneOff(lane) + sd * 0.27, 0.08);
        });
      } else if (p.type === "ballpit") {
        // 球池：整排跑道的矮圍框＋彩色球（instanced）
        var frameM = mat(T, "#29b6f6");
        [-1, 1].forEach(function (sd) { place(grp1(mesh(T, new T.BoxGeometry(p.len, 0.4, 0.2), frameM, true)), p.s0 + p.len / 2, sd * (HALF_W - 0.1), 0.2); });
        [0, 1].forEach(function (e) { place(grp1(mesh(T, new T.BoxGeometry(0.2, 0.25, HALF_W * 2), frameM, true)), p.s0 + e * p.len, 0, 0.12); });
        var cols = ["#e53935", "#fdd835", "#1e88e5", "#43a047", "#ec407a", "#fb8c00"].map(function (c) { return new T.Color(c); });
        var nb = Math.round(p.len * HALF_W * 2 * 2.2), im = new T.InstancedMesh(new T.SphereGeometry(0.11, 6, 4), new T.MeshStandardMaterial({ roughness: 0.4 }), nb), o3 = new T.Object3D();
        for (q = 0; q < nb; q++) {
          var bp = P(course, p.s0 + ((q * 7919) % 1000) / 1000 * p.len, (((q * 104729) % 1000) / 1000 - 0.5) * (HALF_W * 2 - 0.4));
          o3.position.set(bp.x, 0.08 + ((q * 31) % 5) * 0.06, bp.z); o3.updateMatrix(); im.setMatrixAt(q, o3.matrix); im.setColorAt(q, cols[q % 6]);
        }
        scene.add(im);
      } else if (p.type === "sprinkler") {
        // 灑水陣：兩側的灑水頭，噴出旋轉的半透明水柱
        var water = mat(T, "#81d4fa", { transparent: true, opacity: 0.3, depthWrite: false, side: T.DoubleSide, flatShading: false });
        for (q = 3; q < p.len - 1; q += 6) [-1, 1].forEach(function (sd) {
          g = new T.Group(); post(g, 0, 0, 0.35, mat(T, "#546e7a"), 0.05);
          var spin = new T.Group(); spin.position.y = 0.35; g.add(spin);
          [0, Math.PI].forEach(function (a) { var jet = mesh(T, new T.ConeGeometry(0.18, HALF_W * 0.9, 8, 1, true), water); jet.rotation.z = Math.PI / 2 + 0.5; jet.position.set(Math.cos(a) * HALF_W * 0.5, 0.5, Math.sin(a) * HALF_W * 0.5); jet.rotation.y = -a; spin.add(jet); });
          props.spin.push({ m: spin, axis: "y", w: sd * 1.5 });
          place(g, p.s0 + q, sd * (HALF_W + 0.3));
        });
      } else if (p.type === "conveyor") {
        // 逆向輸送帶：整排跑道的黑色皮帶（條紋往回流動）＋兩端滾筒＋側欄
        var beltM = new T.MeshStandardMaterial({ map: stripeTex(T, "#2b2b2b", "#4a4a4a"), roughness: 0.8 });
        beltM.map.repeat.set(p.len / 2, 1); props.belts.push(beltM.map);
        place(grp1(mesh(T, new T.BoxGeometry(p.len, 0.12, HALF_W * 2), beltM)), p.s0 + p.len / 2, 0, 0.06);
        [0, 1].forEach(function (e) { var rl = mesh(T, new T.CylinderGeometry(0.1, 0.1, HALF_W * 2 + 0.2, 10), mat(T, "#9e9e9e"), true); rl.rotation.x = Math.PI / 2; place(grp1(rl), p.s0 + e * p.len, 0, 0.1); });
        [-1, 1].forEach(function (sd) { place(grp1(mesh(T, new T.BoxGeometry(p.len, 0.25, 0.12), yel, true)), p.s0 + p.len / 2, sd * (HALF_W + 0.05), 0.2); });
      } else if (p.type === "slide") {
        // 溜滑梯：梯子（兩根直桿＋橫檔）、頂台、有側板的滑道
        for (lane = 0; lane < NL; lane++) {
          S = sizes[lane]; H = elevH(p, S); g = new T.Group();
          var L3 = p.len, b0 = -L3 / 2, ladX = b0 + L3 * 0.3;
          board(g, b0, 0, ladX, H, 0.12, 0.05, dark).position.z = 0.42;
          board(g, b0, 0, ladX, H, 0.12, 0.05, dark).position.z = -0.42;
          for (q = 1; q < 8; q++) { var rung = mesh(T, new T.CylinderGeometry(0.025, 0.025, 0.84, 5), wht); rung.rotation.x = Math.PI / 2; rung.position.set(b0 + (ladX - b0) * q / 8, H * q / 8, 0); g.add(rung); }
          var deck = mesh(T, new T.BoxGeometry(0.6, 0.08, 1.0), orange, true); deck.position.set(ladX, H - 0.04, 0); g.add(deck);
          var chute = mat(T, LC[lane % LC.length]);
          board(g, ladX, H, b0 + L3, 0, 0.8, 0.06, chute);
          [-1, 1].forEach(function (sd) { board(g, ladX, H + 0.2, b0 + L3, 0.2, 0.05, 0.25, chute).position.z = sd * 0.42; });
          post(g, ladX, 0.4, H, dark, 0.05); post(g, ladX, -0.4, H, dark, 0.05);
          place(g, p.s0 + L3 / 2, laneOff(lane));
        }
      } else if (p.type === "trampoline") {
        // 彈跳床：圓框＋黑色彈跳布＋腳
        for (lane = 0; lane < NL; lane++) {
          S = sizes[lane]; var tr2 = 0.6 + 0.25 * S; g = new T.Group();
          var rim2 = mesh(T, new T.TorusGeometry(tr2, 0.05, 6, 22), blue, true); rim2.rotation.x = Math.PI / 2; rim2.position.y = 0.3; g.add(rim2);
          var matM = mesh(T, new T.CircleGeometry(tr2 - 0.03, 22), dark); matM.rotation.x = -Math.PI / 2; matM.position.y = 0.29; g.add(matM);
          for (q = 0; q < 4; q++) { var la = q / 4 * Math.PI * 2 + 0.4; post(g, Math.cos(la) * tr2, Math.sin(la) * tr2, 0.3, dark, 0.03); }
          place(g, p.s0 + p.len * 0.4 + 0.3, laneOff(lane));
        }
      } else if (p.type === "windmill") {
        // 風車門：門框＋沿跑道方向轉動的四片葉片
        for (lane = 0; lane < NL; lane++) {
          S = sizes[lane]; var gh = 0.9 + 1.0 * S; g = new T.Group();
          [-1, 1].forEach(function (sd) { post(g, 0, sd * 0.7, gh + 0.4, wht, 0.05); });
          var beam = mesh(T, new T.BoxGeometry(0.1, 0.1, 1.5), wht); beam.position.y = gh + 0.4; g.add(beam);
          var hub = new T.Group(); hub.position.set(-0.15, gh * 0.55, 0); g.add(hub);
          for (q = 0; q < 4; q++) { var blade = mesh(T, new T.BoxGeometry(0.04, gh * 0.5, 0.18), q % 2 ? red : wht, true); blade.position.y = gh * 0.25; var bh = new T.Group(); bh.rotation.x = q * Math.PI / 2; bh.add(blade); hub.add(bh); }
          props.spin.push({ m: hub, axis: "x", w: 2.2 + lane * 0.15 });
          place(g, p.s0 + 3.2, laneOff(lane));
        }
      } else if (p.type === "catzone") {
        // 貓咪誘惑區：跑道兩側木箱上坐著貓（尾巴會擺）
        var catCols = ["#ff9800", "#424242", "#f5f5f5", "#8d6e63"];
        for (q = 0; q < 6; q++) {
          var sd = q % 2 ? 1 : -1; g = new T.Group();
          var crate = mesh(T, new T.BoxGeometry(0.7, 0.6, 0.7), wood, true); crate.position.y = 0.3; g.add(crate);
          var cm = mat(T, catCols[q % 4]);
          var cb = mesh(T, new T.SphereGeometry(0.2, 8, 6), cm, true); cb.scale.set(1, 1.2, 0.9); cb.position.y = 0.82; g.add(cb);
          var ch = mesh(T, new T.SphereGeometry(0.13, 8, 6), cm, true); ch.position.set(0, 1.12, -sd * 0.04); g.add(ch);
          [-1, 1].forEach(function (e) { var ear = mesh(T, new T.ConeGeometry(0.045, 0.1, 4), cm); ear.position.set(e * 0.07, 1.24, -sd * 0.04); g.add(ear); });
          var tail = new T.Group(); tail.position.set(0, 0.7, sd * 0.18); g.add(tail);
          var tl = mesh(T, new T.CylinderGeometry(0.025, 0.03, 0.4, 5), cm); tl.position.y = 0.2; tail.add(tl);
          props.spin.push({ m: tail, axis: "wag", w: 3 + q });
          place(g, p.s0 + p.len * (0.2 + 0.12 * q), sd * (HALF_W + 0.9));
        }
      } else if (p.type === "sled") {
        // 拖輪胎：起點擺著一排輪胎，拖曳中的輪胎在 frame() 跟著狗
        for (lane = 0; lane < NL; lane++) { var st2 = mesh(T, new T.TorusGeometry(0.28, 0.1, 6, 14), mat(T, "#212121"), true); st2.rotation.x = Math.PI / 2; place(grp1(st2), p.s0 - 1.2, laneOff(lane), 0.1); }
        var flag = mesh(T, new T.BoxGeometry(0.05, 0.4, 0.6), orange); flag.position.y = 1.0;
        [-1, 1].forEach(function (sd) { var fgp = new T.Group(); post(fgp, 0, 0, 1.2, wht, 0.03); fgp.add(flag.clone()); place(fgp, p.s0 + p.len, sd * (HALF_W + 0.3)); });
      } else if (p.type === "ditch") {
        // 跳溝：橫跨所有跑道的水溝（水面略低於地面）＋兩岸的石塊
        var d0 = p.len / 2 - p.dw / 2;
        place(grp1(new T.Mesh(new T.BoxGeometry(p.dw, 0.05, HALF_W * 2 + 2), new T.MeshStandardMaterial({ color: 0x1f5f7a, transparent: true, opacity: 0.85, roughness: 0.15 }))), p.s0 + d0 + p.dw / 2, 0, 0.02);
        var rockM = mat(T, "#8a8a85");
        for (q = 0; q < 26; q++) {
          var rk = mesh(T, new T.DodecahedronGeometry(0.16 + (q % 3) * 0.05, 0), rockM, true); rk.scale.y = 0.6;
          place(grp1(rk), p.s0 + d0 + (q % 2 ? p.dw : 0), ((q >> 1) / 12 - 0.5) * (HALF_W * 2), 0.04);
        }
      } else if (p.type === "surf") {
        // 衝浪：整排跑道的海水（浪紋往前流）＋一道道白色浪頭＋兩側浮標
        var seaM = new T.MeshStandardMaterial({ map: stripeTex(T, "#1e88c8", "#7fd3f5"), transparent: true, opacity: 0.9, roughness: 0.1 });
        seaM.map.repeat.set(p.len / 3, 2); props.belts.push(seaM.map);
        place(grp1(mesh(T, new T.BoxGeometry(p.len, 0.06, HALF_W * 2 + 3), seaM)), p.s0 + p.len / 2, 0, 0.04);
        var foam = mat(T, "#ffffff", { transparent: true, opacity: 0.85 });
        for (q = 4; q < p.len; q += 6) { var wv = mesh(T, new T.CylinderGeometry(0.18, 0.18, HALF_W * 2 + 2, 8), foam); wv.rotation.x = Math.PI / 2; wv.scale.set(1, 1, 0.45); var wg = grp1(wv); place(wg, p.s0 + q, 0, 0.1); props.waves.push({ m: wg, k: q }); }
        for (q = 0; q <= p.len; q += 5) [-1, 1].forEach(function (sd) { place(grp1(mesh(T, new T.SphereGeometry(0.2, 8, 6), q % 10 ? yel : red, true)), p.s0 + q, sd * (HALF_W + 0.8), 0.15); });
      } else if (p.type === "skateboard") {
        // 滑板：灰色水泥路面上的三角筒與兩側的 U 型半管
        for (q = 3; q < p.len - 1; q += 4) for (lane = 0; lane < NL; lane++) {
          var cone = mesh(T, new T.ConeGeometry(0.12, 0.35, 8), orange, true); cone.position.y = 0.175;
          place(grp1(cone), p.s0 + q, laneOff(lane) + (Math.floor(q / 4) % 2 ? 0.45 : -0.45));
        }
        [-1, 1].forEach(function (sd) {
          var pipe = mesh(T, new T.CylinderGeometry(1.4, 1.4, p.len, 16, 1, true, 0, Math.PI / 2), mat(T, "#b0bec5", { side: T.DoubleSide }), true);
          pipe.rotation.z = Math.PI / 2; pipe.rotation.x = sd > 0 ? 0 : Math.PI / 2;
          place(grp1(pipe), p.s0 + p.len / 2, sd * (HALF_W + 1.4), 1.4);
        });
      } else if (p.type === "ski") {
        // 滑雪：雪白的長坡（起點高台）＋旗門（紅藍交錯）＋兩側雪堆
        var snowW = mat(T, "#f5f9fc"), Hs = elevH(p, 1), bp2 = [], bi2 = [], nq = 0;
        for (q = 0; q <= p.len; q += 1) {
          var yy2 = elevY(p, q, 1);
          [-(HALF_W + 1.5), HALF_W + 1.5].forEach(function (off2) { var pp2 = P(course, p.s0 + q, off2); bp2.push(pp2.x, yy2 + 0.02, pp2.z); });
          if (nq > 0) { var o4 = nq * 2; bi2.push(o4 - 2, o4 - 1, o4, o4 - 1, o4 + 1, o4); }
          nq++;
        }
        var sg2 = new T.BufferGeometry(); sg2.setAttribute("position", new T.Float32BufferAttribute(bp2, 3)); sg2.setIndex(bi2); sg2.computeVertexNormals();
        var slope = new T.Mesh(sg2, snowW); slope.material.side = T.DoubleSide; slope.receiveShadow = true; scene.add(slope);
        var tower = mesh(T, new T.BoxGeometry(2, Hs, HALF_W * 2 + 3), mat(T, "#cfd8dc"), true); place(grp1(tower), p.s0 - 1, 0, Hs / 2);
        for (q = 5; q < p.len - 2; q += 5) for (lane = 0; lane < NL; lane++) {
          var gate = new T.Group(), fm = Math.floor(q / 5) % 2 ? red : blue, gx = (Math.floor(q / 5) % 2 ? 0.55 : -0.55);
          post(gate, 0, gx, 0.9, fm, 0.02);
          var flg = mesh(T, new T.BoxGeometry(0.02, 0.3, 0.35), fm); flg.position.set(0, 0.75, gx + 0.18); gate.add(flg);
          place(gate, p.s0 + q, laneOff(lane), elevY(p, q, 1));
        }
        for (q = 0; q < p.len; q += 3) [-1, 1].forEach(function (sd) { var mound = mesh(T, new T.SphereGeometry(0.6, 8, 5), snowW); mound.scale.y = 0.5; place(grp1(mound), p.s0 + q, sd * (HALF_W + 2), elevY(p, q, 1)); });
      } else if (p.type === "stairs") {
        // 階梯：實心台階＋頂台＋下坡板
        for (lane = 0; lane < NL; lane++) {
          S = sizes[lane]; H = elevH(p, S); g = new T.Group();
          var L4 = p.len, up = L4 * 0.55, n = Math.max(3, Math.round(up / 0.55)), sw = up / n, c0 = -L4 / 2, stM = mat(T, lane % 2 ? "#bcaaa4" : "#d7ccc8");
          for (q = 1; q <= n; q++) { var sh = H * q / n, step = mesh(T, new T.BoxGeometry(sw, sh, 1.1), stM, true); step.position.set(c0 + (q - 0.5) * sw, sh / 2, 0); g.add(step); }
          board(g, c0 + up, H, c0 + L4, 0, 1.1, 0.08, wood);
          place(g, p.s0 + L4 / 2, laneOff(lane));
        }
      }
    });
  }

  function person(T, shirt) {
    var g = new T.Group();
    var legs = mesh(T, new T.CylinderGeometry(0.12, 0.14, 0.85, 6), mat(T, "#37474f"), true); legs.position.y = 0.43; g.add(legs);
    var torso = mesh(T, new T.CylinderGeometry(0.17, 0.2, 0.65, 8), mat(T, shirt), true); torso.position.y = 1.18; g.add(torso);
    var head = mesh(T, new T.SphereGeometry(0.13, 8, 6), mat(T, "#f1c9a5"), true); head.position.y = 1.65; g.add(head);
    var cap = mesh(T, new T.CylinderGeometry(0.14, 0.14, 0.06, 8), mat(T, shirt)); cap.position.y = 1.75; g.add(cap);
    return g;
  }

  // instanced 小工具：list＝[[x, z, 縮放, _, y 旋轉, z 傾斜]]，yOf(q) 給高度
  function instanced(T, scene, geo, m, list, yOf, shadow) {
    var im = new T.InstancedMesh(geo, m, Math.max(1, list.length)), o3 = new T.Object3D();
    im.count = list.length;
    list.forEach(function (q, n) {
      o3.position.set(q[0], yOf(q), q[1]); o3.scale.setScalar(q[2]); o3.rotation.set(0, q[4] || 0, q[5] || 0); o3.updateMatrix(); im.setMatrixAt(n, o3.matrix);
    });
    if (shadow) im.castShadow = true;
    scene.add(im);
    return im;
  }

  function buildVenue(T, scene, card) {
    var course = card.course, L = course.length, r = Core.rng((card.seed ^ 0x77aa) >>> 0);
    var terrain = card.terrain || "park";
    // 起跑閘門
    var gate = new T.Group(), steel = mat(T, "#cfd8dc"), green = mat(T, "#2e7d32");
    for (var i = 0; i <= NL; i++) { var pp = mesh(T, new T.BoxGeometry(0.9, 1.6, 0.08), steel, true); pp.position.set(-0.45, 0.8, (i - NL / 2) * Core.LANE_W); gate.add(pp); }
    var top = mesh(T, new T.BoxGeometry(1.2, 0.25, HALF_W * 2), green, true); top.position.set(-0.45, 1.8, 0); gate.add(top);
    for (i = 0; i < NL; i++) { var nb = new T.Mesh(new T.PlaneGeometry(0.4, 0.4), new T.MeshBasicMaterial({ map: numberTex(T, i, true), transparent: true })); nb.position.set(0.16, 1.8, laneOff(i)); nb.rotation.y = Math.PI / 2; gate.add(nb); }
    var p0 = P(course, 0, 0); gate.position.set(p0.x, 0, p0.z); gate.rotation.y = -p0.h; scene.add(gate);
    // 終點拱門＋終點線
    var arch = new T.Group(), ck = document.createElement("canvas"); ck.width = 128; ck.height = 16;
    var cg = ck.getContext("2d");
    for (i = 0; i < 16; i++) for (var j = 0; j < 2; j++) { cg.fillStyle = (i + j) % 2 ? "#111" : "#fff"; cg.fillRect(i * 8, j * 8, 8, 8); }
    var ckm = new T.MeshStandardMaterial({ map: new T.CanvasTexture(ck), side: T.DoubleSide });
    [-1, 1].forEach(function (sd) { var pl = mesh(T, new T.BoxGeometry(0.4, 4.2, 0.4), mat(T, "#d32f2f"), true); pl.position.set(0, 2.1, sd * (HALF_W + 0.6)); arch.add(pl); });
    var banner = new T.Mesh(new T.BoxGeometry(0.2, 0.8, HALF_W * 2 + 1.6), ckm); banner.position.y = 4.0; arch.add(banner);
    var line = new T.Mesh(new T.PlaneGeometry(0.5, HALF_W * 2), new T.MeshBasicMaterial({ color: 0xffffff })); line.rotation.x = -Math.PI / 2; line.position.y = 0.04; arch.add(line);
    var pL = P(course, L, 0); arch.position.set(pL.x, 0, pL.z); arch.rotation.y = -pL.h; scene.add(arch);
    // 看台：沿最後直線外側
    var last = course.parts[course.parts.length - 1], stand = new T.Group();
    var sLen = last.len + 30, crowdPos = [], crowdCol = [], cc = new T.Color();
    for (i = 0; i < 5; i++) {
      var tier = mesh(T, new T.BoxGeometry(sLen, 0.6, 1.6), mat(T, i % 2 ? "#90a4ae" : "#b0bec5"), true);
      tier.position.set(0, 0.3 + i * 0.6, -(HALF_W + 4 + i * 1.6)); tier.scale.y = 1 + i * 2; tier.position.y = (0.6 * (1 + i * 2)) / 2;
      stand.add(tier);
      for (var c = 0; c < sLen * 1.4; c++) {
        crowdPos.push(-sLen / 2 + r() * sLen, 0.6 * (1 + i * 2) + 0.35, -(HALF_W + 4 + i * 1.6) + (r() - 0.5) * 1.0);
        cc.setHSL(r(), 0.6, 0.35 + r() * 0.35); crowdCol.push(cc.r, cc.g, cc.b);
      }
    }
    var roof = mesh(T, new T.BoxGeometry(sLen, 0.2, 9), mat(T, "#eceff1"), true); roof.position.set(0, 7.6, -(HALF_W + 7)); stand.add(roof);
    var cgeo = new T.BufferGeometry(); cgeo.setAttribute("position", new T.Float32BufferAttribute(crowdPos, 3)); cgeo.setAttribute("color", new T.Float32BufferAttribute(crowdCol, 3));
    stand.add(new T.Points(cgeo, new T.PointsMaterial({ size: 0.32, vertexColors: true })));
    var pm = P(course, last.s0 + last.len / 2 + 8, 0); stand.position.set(pm.x, 0, pm.z); stand.rotation.y = -pm.h;
    // 看台放在跑道「右側」（-off），所以 z 負向就是外側
    scene.add(stand);

    // ---- 依地形的景物 ----
    var g = Core.geometry(course), box = g.box, cxm = (box[0] + box[2]) / 2, czm = (box[1] + box[3]) / 2;
    var seaZ = terrain === "beach" ? box[3] + 28 : Infinity;   // 海灘：海在 z 大的那一側
    var wood0 = mat(T, "#8d6e4f");
    function scatter(n, minD, spread) {
      var out = [], lx = g.x[g.N - 1], lz = g.y[g.N - 1];
      for (var a = 0; a < n * 3 && out.length < n; a++) {
        var x = box[0] - spread + r() * (box[2] - box[0] + spread * 2), z = box[1] - spread + r() * (box[3] - box[1] + spread * 2), ok = z < seaZ - 6;
        for (var k = 0; k < g.N && ok; k += 6) { var dx = g.x[k] - x, dz = g.y[k] - z; if (dx * dx + dz * dz < minD * minD) ok = false; }
        if (ok && (lx - x) * (lx - x) + (lz - z) * (lz - z) < 60 * 60) ok = false;
        if (ok) out.push([x, z, 0.7 + r() * 0.8, 0, r() * 6.28]);
      }
      return out;
    }
    var wxSnow = card.weather === "snow" || card.weather === "blizzard";
    function pines(list, snowy) {
      instanced(T, scene, new T.CylinderGeometry(0.25, 0.35, 2, 5), mat(T, "#5d4037"), list, function (q) { return q[2]; });
      instanced(T, scene, new T.ConeGeometry(2.2, 6, 7), mat(T, snowy ? "#2c4a35" : "#2f6b35"), list, function (q) { return 5 * q[2]; }, true);
      if (snowy) instanced(T, scene, new T.ConeGeometry(1.3, 2.6, 7), mat(T, "#f4f8fa"), list, function (q) { return 7.2 * q[2]; });
    }
    function broadleaf(list, col) {
      instanced(T, scene, new T.CylinderGeometry(0.25, 0.35, 3, 5), mat(T, "#5d4037"), list, function (q) { return 1.5 * q[2]; });
      instanced(T, scene, new T.IcosahedronGeometry(2.4, 0), mat(T, col), list, function (q) { return 4.2 * q[2]; }, true);
    }
    function rocks(list, col) { instanced(T, scene, new T.DodecahedronGeometry(1.2, 0), mat(T, col), list, function (q) { return 0.5 * q[2]; }, true); }
    function farHills(n, col, hMin, hMax, rMin) {
      for (var a = 0; a < n; a++) {
        var ang = (a / n) * Math.PI * 2 + r() * 0.3, R = rMin + r() * 90;
        var x = cxm + Math.cos(ang) * R, z = czm + Math.sin(ang) * R;
        if (z > seaZ) continue;
        var hh = hMin + r() * (hMax - hMin), m = new T.Mesh(new T.ConeGeometry(hh * 1.4, hh, 7), mat(T, col));
        m.position.set(x, hh / 2 - 2, z); scene.add(m);
        if (terrain === "snowmtn") { var cap = new T.Mesh(new T.ConeGeometry(hh * 0.5, hh * 0.36, 7), mat(T, "#ffffff")); cap.position.set(x, hh - hh * 0.18 - 2, z); scene.add(cap); }
      }
    }
    if (terrain === "forest") {
      pines(scatter(170, HALF_W + 5, 60), wxSnow);
      broadleaf(scatter(170, HALF_W + 5, 60), wxSnow ? "#c9d6c9" : "#4f8a3a");
      rocks(scatter(40, HALF_W + 3, 40), "#7d7a72");
      farHills(10, "#46704a", 60, 110, 380);
    } else if (terrain === "snowmtn") {
      pines(scatter(150, HALF_W + 8, 70), true);
      rocks(scatter(30, HALF_W + 6, 50), "#8d949a");
      farHills(12, "#7b8794", 120, 220, 300);
    } else if (terrain === "desert") {
      var cacti = scatter(60, HALF_W + 8, 70);
      instanced(T, scene, new T.CylinderGeometry(0.35, 0.4, 4, 8), mat(T, "#3f7d3a"), cacti, function (q) { return 2 * q[2]; }, true);
      instanced(T, scene, new T.CylinderGeometry(0.22, 0.22, 1.6, 6), mat(T, "#3f7d3a"), cacti.map(function (q) { return [q[0] + 0.6 * q[2], q[1], q[2], 0, q[4]]; }), function (q) { return 2.6 * q[2]; });
      rocks(scatter(50, HALF_W + 6, 60), "#b06a3e");
      // 遠方的平頂山（台地）
      for (i = 0; i < 9; i++) {
        var ang = (i / 9) * Math.PI * 2, R = 330 + r() * 120, hh = 40 + r() * 50;
        var mesa = new T.Mesh(new T.CylinderGeometry(50 + r() * 40, 70 + r() * 40, hh, 7), mat(T, "#b8693c"));
        mesa.position.set(cxm + Math.cos(ang) * R, hh / 2 - 2, czm + Math.sin(ang) * R); scene.add(mesa);
      }
      // 近處的沙丘
      scatter(18, HALF_W + 25, 90).forEach(function (q) { var d = new T.Mesh(new T.SphereGeometry(12 * q[2], 10, 6), mat(T, "#d4b06e")); d.scale.y = 0.25; d.position.set(q[0], -0.5, q[1]); scene.add(d); });
    } else if (terrain === "beach") {
      var palms = scatter(60, HALF_W + 6, 60);
      palms.forEach(function (q) { q[5] = 0.18; });
      instanced(T, scene, new T.CylinderGeometry(0.18, 0.28, 6, 6), mat(T, "#9c7a54"), palms, function (q) { return 3 * q[2]; }, true);
      instanced(T, scene, new T.ConeGeometry(2.6, 1.2, 7), mat(T, "#3d9a46"), palms, function (q) { return 6.2 * q[2]; }, true);
      // 海
      var sea = new T.Mesh(new T.PlaneGeometry(3000, 1500), new T.MeshStandardMaterial({ color: 0x2b8fc9, roughness: 0.15, metalness: 0.2 }));
      sea.rotation.x = -Math.PI / 2; sea.position.set(cxm, 0.03, seaZ + 750); scene.add(sea);
      // 陽傘
      scatter(20, HALF_W + 4, 25).forEach(function (q, n) {
        var um = new T.Group(), pole = mesh(T, new T.CylinderGeometry(0.04, 0.04, 2.2, 4), wood0), top2 = mesh(T, new T.ConeGeometry(1.2, 0.5, 8), mat(T, ["#e53935", "#fdd835", "#1e88e5", "#ffffff"][n % 4]), true);
        pole.position.y = 1.1; top2.position.y = 2.3; um.add(pole); um.add(top2); um.position.set(q[0], 0, q[1]); scene.add(um);
      });
      farHills(6, "#7a9a6a", 40, 80, 420);
    } else {
      pines(scatter(100, HALF_W + 9, 70), wxSnow);
      broadleaf(scatter(70, HALF_W + 9, 70), wxSnow ? "#c9d6c9" : "#5c9a40");
      farHills(9, wxSnow ? "#c5d0d8" : "#6f8f7a", 60, 120, 420);
    }
  }

  // 每隻狗的動作區段（依模擬記錄切開；計時動作的事件時間也切一刀，讓接飛盤失敗→重試分成兩段）
  var SPLIT_EVENTS = { catchGood: 1, catchLate: 1, catchMiss: 1, knock: 1, eat: 1, stayGood: 1, stayBreak: 1, weaveMiss: 1,
    fireBalk: 1, ringMiss: 1, loopFail: 1, climbSlip: 1, kickFall: 1, seesawFly: 1, plankFall: 1, trip: 1, ballPlay: 1, sprayStop: 1,
    bounceFlop: 1, paddleBonk: 1, catStare: 1, surfWipe: 1, skateFall: 1, skiFall: 1 };
  function buildSpans(result, n) {
    var fr = result.frames, dt = result.dt, spans = [], d, k;
    var cuts = [];
    for (d = 0; d < n; d++) { cuts.push({}); spans.push([]); }
    (result.events || []).forEach(function (e) { if (SPLIT_EVENTS[e.k] && e.d >= 0) cuts[e.d][Math.round(e.t / dt)] = e.k; });
    for (d = 0; d < n; d++) {
      var cur = null;
      for (k = 0; k < fr.length; k++) {
        var FS = result.crowd ? 4 : 3, m = Math.floor(fr[k][d * FS + FS - 1]), cutEv = cuts[d][k];
        if (!cur || cur.m !== m || cutEv) {
          if (cur) cur.t1 = (k + 1) * dt;
          cur = { m: m, t0: (k + 1) * dt, t1: (k + 1) * dt, ev: cutEv || (cur && cur.m === m ? cur.ev : null) };
          spans[d].push(cur);
        }
      }
      if (cur) cur.t1 = (fr.length + 1) * dt;
    }
    return spans;
  }
  function spanAt(list, t) {
    var lo = 0, hi = list.length - 1;
    while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (list[mid].t0 <= t) lo = mid; else hi = mid - 1; }
    var s = list[lo];
    if (!s) return null;
    return { m: s.m, t0: s.t0, t1: s.t1, ev: s.ev, p: clamp((t - s.t0) / Math.max(0.01, s.t1 - s.t0), 0, 1) };
  }

  // ---------------- 轉播畫面 ----------------
  // opts：{ quality: "high" | "low" }
  // 真賽狗的裝備：枠色背心（兩側號碼）＋口罩（和 saigo_real3d.js 的橢圓跑道版相同）
  function dressRacer(T, m, i) {
    // 真賽狗的外套：貼合軀幹的背心（閘門顏色＋白底圓形號碼），取代普通背布
    if (m.cloth) m.cloth.visible = false;
    m.wrap({ f0: -0.8, f1: 0.74, a0: -2.25, a1: 2.25, pad: 0.022, map: blanketTex(T, i, true) });
    // 口罩：依吻部長度套在嘴上
    var mz = m.muzzle || { x: 0.22, len: 0.2, r: 0.075 };
    var muz = mesh(T, new T.CylinderGeometry(mz.r * 1.15, mz.r * 0.85, mz.len, 8, 2, true), new T.MeshStandardMaterial({ color: 0x212121, wireframe: true }));
    muz.rotation.z = Math.PI / 2; muz.position.set(mz.x, -0.03, 0); (m.skull || m.head).add(muz);
  }

  function create(container, card, result, opts) {
    var T = window.THREE;
    opts = opts || {};
    setLanes(card);
    var hi = opts.quality !== "low";
    var renderer = new T.WebGLRenderer({ antialias: hi });
    renderer.setPixelRatio(hi ? Math.min(window.devicePixelRatio || 1, 2) : 1);
    renderer.shadowMap.enabled = hi;
    container.appendChild(renderer.domElement);
    renderer.domElement.className = "sg-canvas";
    var look = weatherLook(card);
    var scene = new T.Scene();
    scene.background = new T.Color(look.sky);
    scene.fog = new T.Fog(look.sky, look.fog[0], look.fog[1]);
    scene.add(new T.HemisphereLight(0xffffff, 0x445533, 0.55 * look.sun + 0.2));
    var sun = new T.DirectionalLight(0xffffff, 0.9 * look.sun);
    sun.castShadow = hi;
    sun.shadow.mapSize.set(1024, 1024);
    var sc = sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 160;
    scene.add(sun); scene.add(sun.target);
    var ground = new T.Mesh(new T.PlaneGeometry(3000, 3000), new T.MeshStandardMaterial({ color: look.ground, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; scene.add(ground);

    var props = { throwers: {}, bars: {}, flows: [], flames: [], spin: [], seesaws: {}, belts: [], waves: [] };
    buildTrack(T, scene, card);
    buildObstacles(T, scene, card, props);
    buildVenue(T, scene, card);

    var n = card.dogs.length;
    var dogs = card.dogs.map(function (d, i) {
      var m = buildDog(T, d.breed, i, !hi);
      if (CROWD) {
        dressRacer(T, m, i);
        // 喊「賽狗」成功：腳下亮一圈粉紅
        var glow = new T.Mesh(new T.TorusGeometry(0.75, 0.06, 6, 24), new T.MeshBasicMaterial({ color: 0xff80ab, transparent: true, opacity: 0.8 }));
        glow.rotation.x = Math.PI / 2; glow.visible = false; scene.add(glow); m.glow = glow;
      }
      scene.add(m.root);
      // 號碼牌固定螢幕大小（sizeAttenuation:false），近距離不會變巨大
      var tag = new T.Sprite(new T.SpriteMaterial({ map: numberTex(T, i, true), depthTest: false, transparent: true, sizeAttenuation: false }));
      tag.scale.set(0.035, 0.035, 1); tag.renderOrder = 10; scene.add(tag); m.tag = tag;
      var disc = mesh(T, new T.CylinderGeometry(0.13, 0.13, 0.025, 12), mat(T, ["#ff5252", "#448aff", "#ffd740", "#69f0ae", "#e040fb", "#ffab40"][i % 6]));
      disc.visible = false; scene.add(disc); m.disc = disc;
      var has = {};
      card.course.parts.forEach(function (pp) { has[pp.type] = 1; });
      m.gear = {};
      if (has.surf) { var sb = mesh(T, new T.CylinderGeometry(0.5, 0.5, 0.05, 16), mat(T, ["#ff7043", "#29b6f6", "#ffee58", "#66bb6a", "#ab47bc", "#ffa726"][i % 6]), true); sb.scale.set(1.6, 1, 0.5); m.gear.surf = sb; }
      if (has.skateboard) {
        var sk = new T.Group(), dk = mesh(T, new T.BoxGeometry(1.0, 0.04, 0.3), mat(T, "#5d4037"), true); dk.position.y = 0.1; sk.add(dk);
        [-0.35, 0.35].forEach(function (wx) { [-0.11, 0.11].forEach(function (wz) { var wh = mesh(T, new T.CylinderGeometry(0.05, 0.05, 0.05, 8), mat(T, "#fdd835")); wh.rotation.x = Math.PI / 2; wh.position.set(wx, 0.05, wz); sk.add(wh); }); });
        m.gear.skateboard = sk;
      }
      if (has.ski) {
        var sg = new T.Group();
        [-0.12, 0.12].forEach(function (wz) { var sk2 = mesh(T, new T.BoxGeometry(1.3, 0.03, 0.08), mat(T, "#e53935"), true); sk2.position.set(0, 0.02, wz); sg.add(sk2); });
        m.gear.ski = sg;
      }
      Object.keys(m.gear).forEach(function (k) { m.gear[k].visible = false; scene.add(m.gear[k]); });
      if (has.sled) {
        var sled = mesh(T, new T.TorusGeometry(0.28, 0.1, 6, 14), mat(T, "#212121"), true); sled.rotation.x = Math.PI / 2;
        sled.visible = false; scene.add(sled); m.sled = sled;
      }
      return m;
    });
    // 由模擬結果推出的畫面資料；重新模擬後呼叫 derive() 重算
    var spans, knocks, knocked, failed, finV, shoutEv;
    var fx = skillFx(T, scene, n);
    function derive() {
    fx.set(skillFxEvents(result, n, window.PriTestSaigoSkills ? window.PriTestSaigoSkills.SCALE_CLASSIC : 1));
    (knocks || []).forEach(function (k) { k.bar.mesh.position.y = k.bar.h; k.bar.mesh.rotation.z = 0; });
    spans = buildSpans(result, n);
    shoutEv = [];
    for (var se = 0; se < n; se++) shoutEv.push([]);
    (result.events || []).forEach(function (e) { if (e.k === "shoutHeal" && e.d >= 0 && shoutEv[e.d]) shoutEv[e.d].push(e.t); });
    // 碰倒的欄：哪隻狗、哪一根、什麼時候（畫面上欄杆會掉下來，那一根也不做跳躍弧線）
    knocks = []; knocked = {};
    failed = {};   // 跳失敗（風火輪撞圈、彈跳床摔、跳溝掉水）：那一跳不畫弧線
    (result.events || []).forEach(function (e) {
      if (e.k === "ringMiss" || e.k === "bounceFlop" || e.k === "ditchFall") {
        var s2 = Core.stateAt(result, e.t + result.dt)[e.d].s, pt2 = Core.partAt(card.course, s2);
        var j2 = pt2.type === "firewheel" ? Math.floor((s2 - pt2.s0) / (pt2.len / (pt2.rings + 1))) : 0;
        failed[e.d + ":" + pt2.s0 + ":" + j2] = e.t;
        return;
      }
      if (e.k !== "knock" && e.k !== "clip") return;
      var stK = Core.stateAt(result, e.t + result.dt)[e.d], s = stK.s, part = Core.partAt(card.course, s);
      if (!HURDLE_LIKE[part.type]) return;
      var j = e.k === "clip" && e.x ? e.x : Math.floor((s - part.s0) / (part.len / (part.bars + 1)));
      var key = e.d + ":" + part.s0 + ":" + j, barKey = laneKeyOf(e.d, stK.x) + ":" + part.s0 + ":" + j;
      knocked[key] = e.t;
      if (props.bars[barKey]) knocks.push({ bar: props.bars[barKey], t: e.t });
    });
    // 完走時的速度（衝過終點後減速用）
    finV = card.dogs.map(function (d, i) {
      var tf = result.times[i];
      if (tf === null) return 0;
      var k = clamp(Math.round(tf / result.dt) - 2, 0, result.frames.length - 1);
      var FS2 = result.crowd ? 4 : 3;
      return result.frames[k][i * FS2 + FS2 - 2];
    });
    }
    derive();

    // 天氣粒子
    // vel＝每秒位移（颱風／暴風雪／沙塵暴是斜的），n＝粒子數
    var PARTICLES = {
      rain: { n: 2600, vel: [0, -22, 0], m: { color: 0xc8d6e5, size: 0.08, transparent: true, opacity: 0.7 } },
      typhoon: { n: 4200, vel: [9, -26, 5], m: { color: 0xc8d6e5, size: 0.09, transparent: true, opacity: 0.75 } },
      snow: { n: 2600, vel: [0, -2.5, 0], drift: 1, m: { color: 0xffffff, size: 0.22 } },
      blizzard: { n: 4200, vel: [8, -5, 4], drift: 1, m: { color: 0xffffff, size: 0.2 } },
      sandstorm: { n: 3600, vel: [14, -0.6, 6], m: { color: 0xd8b27a, size: 0.18, transparent: true, opacity: 0.8 } }
    };
    var pcfg = PARTICLES[card.weather], particles = null;
    if (pcfg) {
      var cnt = Math.round(pcfg.n * (hi ? 1 : 0.45)), pp = [];
      for (var q = 0; q < cnt; q++) pp.push((Math.random() - 0.5) * 80, Math.random() * 30, (Math.random() - 0.5) * 80);
      var pg = new T.BufferGeometry(); pg.setAttribute("position", new T.Float32BufferAttribute(pp, 3));
      particles = new T.Points(pg, new T.PointsMaterial(pcfg.m));
      scene.add(particles);
    }

    var camera = new T.PerspectiveCamera(50, 1, 0.1, 1500);
    var cam = { mode: "tv", dog: 0, shot: null, shotEnd: -1, pos: new T.Vector3(), tgt: new T.Vector3(), snap: true };
    var lastT = 0;

    function dogPos(i, t, st) {
      var s = st.s, tf = result.times[i];
      if (tf !== null && t > tf) { var dtf = t - tf, v0 = finV[i], stopT = v0 / 3; var e = Math.min(dtf, stopT); s = course().length + v0 * e - 1.5 * e * e; }
      var off = CROWD ? (st.x || 0) : Core.laneOff(i), sp = spanAt(spans[i], t), y = 0, part = Core.partAt(card.course, Math.min(s, card.course.length - 0.01));
      var off0 = off;
      var local = s - part.s0;
      if (part.type === "weave" && s < card.course.length) off += Math.sin(local / 2 * Math.PI) * 0.45 * dogs[i].S;
      var jumpP = -1;
      var Sd = dogs[i].S, onC = s < card.course.length;
      if (HURDLE_LIKE[part.type] && onC) {
        // 跳躍弧線以欄為中心（模擬只記「通過」那一刻）；跨欄賽道的欄低、弧線也低
        var lowH = part.type === "hurdlerace";
        var gap = part.len / (part.bars + 1), jb = Math.round(local / gap), R = (lowH ? 0.7 : 0.9) + (lowH ? 0.8 : 1.1) * Sd, db = local - jb * gap;
        if (jb >= 1 && jb <= part.bars && Math.abs(db) < R && knocked[i + ":" + part.s0 + ":" + jb] === undefined) {
          y = (lowH ? 0.18 + 0.4 * Sd : 0.3 + 0.75 * Sd) * (1 - (db / R) * (db / R));
          jumpP = (db + R) / (2 * R);
        }
      }
      if (part.type === "firewheel" && onC) {
        var fgp = part.len / (part.rings + 1), fj = Math.round(local / fgp), FR = 1.0 + 1.0 * Sd, fd = local - fj * fgp;
        if (fj >= 1 && fj <= part.rings && Math.abs(fd) < FR && failed[i + ":" + part.s0 + ":" + fj] === undefined) {
          y = (0.35 + 0.45 * Sd) * (1 - (fd / FR) * (fd / FR)); jumpP = (fd + FR) / (2 * FR);
        }
      }
      if (part.type === "trampoline" && onC) {
        var tb0 = part.len * 0.4, tspan = 3 + 2 * Sd, tu = (local - tb0) / tspan;
        if (tu >= 0 && tu <= 1 && failed[i + ":" + part.s0 + ":0"] === undefined) { y = (0.9 + 1.4 * Sd) * 4 * tu * (1 - tu) + 0.3 * (1 - tu); jumpP = tu; }
      }
      if (part.type === "ditch" && onC) {
        var dd0 = part.len / 2 - part.dw / 2 - 0.5, dspan = part.dw + 1, du2 = (local - dd0) / dspan;
        if (du2 >= 0 && du2 <= 1 && failed[i + ":" + part.s0 + ":0"] === undefined) { y = (0.45 + 0.45 * Sd) * 4 * du2 * (1 - du2); jumpP = du2; }
      }
      var pitch = 0;
      if (onC && elevH(part, Sd)) {
        y = elevY(part, local, Sd);
        pitch = Math.atan((elevY(part, Math.min(part.len, local + 0.15), Sd) - elevY(part, Math.max(0, local - 0.15), Sd)) / 0.3);
        if (part.type === "wallkick" && local < part.len * 0.8) {
          // 左右蹬牆：橫向來回，每一蹬有一個小弧
          var kg2 = part.len * 0.8 / part.kicks, kq = local / kg2;
          off += (kq % 2 < 1 ? 1 : -1) * 0.45 * Sd * Math.sin(Math.PI * (kq % 1));
          y += 0.25 * Sd * Math.abs(Math.sin(Math.PI * kq)); jumpP = kq % 1;
          if (sp && sp.m === M.stun) { y *= 0.25; jumpP = -1; }
        }
        if (part.type === "dogwalk" && sp && sp.m === M.stun) y = 0;   // 從平衡木掉下來
        if (part.type === "climbwall" && sp && sp.m === M.stun) y *= 0.5;
      }
      var seesawAng = null;
      if (part.type === "seesaw" && onC) {
        var mid = part.len / 2;
        seesawAng = local < mid - 0.05 ? SEESAW_A : -SEESAW_A;
        if (sp && sp.m === M.wait) seesawAng = SEESAW_A * (1 - 2 * Math.min(1, sp.p * 1.6));
        var pl = local - mid;
        if (Math.abs(pl) <= 2) { y = SEESAW_HP + 0.08 + pl * Math.tan(seesawAng); pitch = seesawAng; }
      }
      if (part.type === "looptube" && onC && local >= Core.LOOP_IN && local < Core.LOOP_IN + Core.LOOP_C) {
        // 圓形通道：沿著一整圈走（畫面位置由 θ 決定，里程仍是模擬的 s）
        var th = (local - Core.LOOP_IN) / Core.LOOP_C * Math.PI * 2, LA = loopAt(th);
        s = part.s0 + Core.LOOP_IN + LA.u; y = LA.y; pitch = Math.atan2(LA.dy, LA.du); off += (th / (Math.PI * 2) - 0.5) * 0.6;
      }
      if (part.type === "ballpit" && onC) y -= 0.18 * Sd;
      if (part.type === "surf" && onC && !(sp && sp.m === M.swim)) y = 0.12 + Math.sin(t * 2.2 + local * 0.6) * 0.08;
      if (part.type === "ski" && onC) off += Math.sin(local * 0.63) * 0.4;   // 繞旗門的 S 形
      if (part.type === "skateboard" && onC) { var kk = local - part.len * 0.5; if (Math.abs(kk) < 1.5 && !(sp && sp.m === M.stun)) { y = 0.5 * (1 - kk * kk / 2.25); jumpP = -1; } }
      if (part.type === "aframe" && s < card.course.length) {
        var H = 0.4 + 1.1 * dogs[i].S, half = part.len / 2;
        y = H * (1 - Math.abs(local - half) / half); pitch = (local < half ? 1 : -1) * Math.atan2(H, half);
      }
      var onCourse = s < card.course.length;
      if (onCourse && part.type === "hill") { y += trackY(card.course, s); pitch = Math.atan(trackSlope(card.course, s)); }
      if (onCourse && part.type === "bridge") y = BRIDGE_Y + Math.sin(t * 3 + i) * 0.03;
      if (onCourse && part.type === "pool" && part.kind === "dock") {
        if (local < Core.DOCK_RUN) y = DOCK_H;
        else if (sp && sp.m === M.dive) y = (1 - sp.p) * DOCK_H + sp.p * (WATER_TOP - 0.3) + Math.sin(Math.PI * sp.p) * 0.9;
      }
      var p = P(card.course, s, off);
      return { x: p.x, z: p.z, h: p.h, y: y, s: s, sp: sp, pitch: pitch, part: part, local: local, jumpP: jumpP, seesawAng: seesawAng, off: off0 };
    }
    function course() { return card.course; }

    // 導播：每 5 秒左右換鏡頭（依比賽時間決定，所以每台裝置的轉播鏡頭也一樣）
    var SHOTS = ["side", "heli", "front", "side", "chase"];
    function pickShot(t, rank, ps) {
      var lead = rank[0], ls = ps[lead].s, L = card.course.length;
      var idx = Math.floor(t / 5.5);
      if (t < 4) return { type: "start", until: 4 };
      if (L - ls < 110) return { type: "finish", until: Infinity };
      var next = card.course.parts.filter(function (p) { return p.type !== "straight" && p.type !== "curve" && p.s0 > ls + 8 && p.s0 < ls + 55; })[0];
      if (next && idx % 2 === 0) return { type: "fixed", until: t + 6.5, part: next };
      return { type: SHOTS[idx % SHOTS.length], until: (idx + 1) * 5.5 };
    }

    function updateCamera(t, dt, rank, ps) {
      var L = card.course.length, pos, tgt, fov = 50;
      var lead = rank[0], pack = (ps[rank[0]].s + ps[rank[1]].s + ps[rank[2]].s) / 3;
      if (cam.mode === "tv") {
        if (!cam.shot || t >= cam.shot.until || t < lastT - 0.5) { cam.shot = pickShot(t, rank, ps); cam.snap = true; }
        var sh = cam.shot;
        if (sh.type === "start") { var a = P(card.course, -6, -HALF_W - 4); pos = [a.x, 3, a.z]; var b = P(card.course, 6 + pack, 0); tgt = [b.x, 0.5, b.z]; fov = 55; }
        else if (sh.type === "finish") { var f = P(card.course, L + 1.5, HALF_W + 5); pos = [f.x, 2.4, f.z]; var lp = ps[lead]; tgt = [lp.x, 0.6, lp.z]; fov = 38; }
        else if (sh.type === "fixed") { var o2 = P(card.course, sh.part.s0 + sh.part.len * 0.5, HALF_W + 6); pos = [o2.x, 3.2, o2.z]; var lp2 = ps[lead]; tgt = [lp2.x, 0.5, lp2.z]; fov = 42; }
        else if (sh.type === "side") { var sd = P(card.course, pack + 2, HALF_W + 11); pos = [sd.x, 3.2, sd.z]; var c2 = P(card.course, pack, 0); tgt = [c2.x, 0.6, c2.z]; fov = 45; }
        else if (sh.type === "heli") { var hp = P(card.course, pack - 22, -HALF_W - 6); pos = [hp.x, 18, hp.z]; var c3 = P(card.course, pack + 5, 0); tgt = [c3.x, 0, c3.z]; fov = 50; }
        else if (sh.type === "front") { var fp = P(card.course, ps[lead].s + 14, 2); pos = [fp.x, 1.6, fp.z]; var c4 = P(card.course, pack - 3, 0); tgt = [c4.x, 0.5, c4.z]; fov = 45; }
        else { var me = ps[lead], cp = P(card.course, me.s - 6, me.off * 0.6); pos = [cp.x, 2.6, cp.z]; tgt = [me.x, 0.6, me.z]; fov = 55; }
      } else if (cam.mode === "chase") {
        var i = cam.dog, d = ps[i], S = dogs[i].S, back = P(card.course, d.s - (3 + 3 * S), d.off);
        pos = [back.x, d.y + 1.0 + 1.4 * S, back.z]; var ah = P(card.course, d.s + 6, d.off); tgt = [ah.x, 0.4 * S + d.y * 0.5, ah.z]; fov = 60;
      } else if (cam.mode === "pov") {
        var j = cam.dog, dj = ps[j], Sj = dogs[j].S, hy = (dogs[j].bodyY + 0.3) * Sj + dj.y;
        var bodyEl = dogs[j].body.position.y * Sj;
        hy = bodyEl + 0.3 * Sj + (dj.y || 0);
        var eye = P(card.course, dj.s + 0.55 * Sj, dj.off);
        pos = [eye.x, hy, eye.z]; var fw = P(card.course, dj.s + 12, dj.off); tgt = [fw.x, hy * 0.7, fw.z]; fov = 78;
        if (dj.sp && dj.sp.m === M.catch) tgt[1] = hy + 3 * Math.sin(Math.PI * dj.sp.p);
        if (dj.sp && dj.sp.m === M.eat) tgt[1] = 0;
      } else {
        var ap = P(card.course, pack - 30, 0); pos = [ap.x, 42, ap.z]; var at = P(card.course, pack + 12, 0); tgt = [at.x, 0, at.z]; fov = 55;
      }
      var k = cam.snap || cam.mode === "pov" ? 1 : 1 - Math.exp(-dt * (cam.mode === "chase" ? 8 : 3));
      cam.pos.set(cam.pos.x + (pos[0] - cam.pos.x) * k, cam.pos.y + (pos[1] - cam.pos.y) * k, cam.pos.z + (pos[2] - cam.pos.z) * k);
      cam.tgt.set(cam.tgt.x + (tgt[0] - cam.tgt.x) * k, cam.tgt.y + (tgt[1] - cam.tgt.y) * k, cam.tgt.z + (tgt[2] - cam.tgt.z) * k);
      cam.snap = false;
      camera.position.copy(cam.pos);
      camera.lookAt(cam.tgt);
      if (Math.abs(camera.fov - fov) > 0.1) { camera.fov = fov; camera.updateProjectionMatrix(); }
      // 陰影跟著看的地方
      sun.position.set(cam.tgt.x + 30, 60, cam.tgt.z + 20); sun.target.position.copy(cam.tgt);
    }

    function frame(t, dt) {
      var st = Core.stateAt(result, Math.max(0, t));
      var rank = Core.rankAt(result, Math.max(0, t));
      var ps = [];
      for (var i = 0; i < n; i++) {
        var d = dogs[i], s = st[i] || { s: 0, v: 0, mode: 0 };
        var p = dogPos(i, t, s);
        ps.push(p);
        var v = s.v;
        if (result.times[i] !== null && t > result.times[i]) v = Math.max(0, finV[i] - 3 * (t - result.times[i]));
        if (t < 0) v = 0;
        var mode = s.mode === M.fin ? M.run : s.mode;
        if (mode === M.jump) mode = M.run;
        if (p.sp && p.sp.m !== s.mode) p.sp = null;
        if (p.jumpP >= 0) { mode = M.jump; p.sp = { p: p.jumpP }; }
        var sp0 = p.sp;
        d.wt = p.part.type === "pool" ? waterTop(p.part.kind) : p.part.type === "ditch" ? -0.12 : p.part.type === "surf" ? 0.12 : WATER_TOP;
        if (p.seesawAng !== null) { var ssw = props.seesaws[laneKeyOf(i, p.off) + ":" + p.part.s0]; if (ssw) ssw.rotation.z = p.seesawAng; }
        else if (!CROWD) card.course.parts.forEach(function (pp) { if (pp.type === "seesaw") { var sw2 = props.seesaws[i + ":" + pp.s0]; if (sw2) sw2.rotation.z = p.s > pp.s0 + pp.len / 2 ? -SEESAW_A : SEESAW_A; } });
        // 乘具（衝浪板、滑板、雪橇）：在該關卡內跟著狗、依體型縮放
        Object.keys(d.gear).forEach(function (k) {
          var gm = d.gear[k], on = p.part.type === k && p.local >= 0 && p.local <= p.part.len && !(sp0 && (sp0.m === M.swim || sp0.m === M.stun));
          gm.visible = on;
          if (on) { gm.position.set(p.x, p.y, p.z); gm.rotation.set(0, -p.h, 0); gm.rotation.order = "YXZ"; gm.rotation.z = p.pitch; gm.scale.setScalar(Math.max(0.6, d.S)); }
        });
        // 拖輪胎：輪胎跟在狗後面
        if (d.sled) {
          var inSled = p.part.type === "sled" && p.local >= 0 && p.local <= p.part.len;
          d.sled.visible = inSled;
          if (inSled) { var bk = P(card.course, p.s - 0.9 - 0.9 * d.S, p.off); d.sled.position.set(bk.x, 0.1, bk.z); }
        }
        var swimY = 0;
        d.root.position.set(p.x, p.y + swimY, p.z);
        d.root.rotation.set(0, -p.h, 0);
        d.root.rotation.z = p.pitch;
        d.root.rotation.order = "YXZ";
        animateDog(d, v, mode, p.sp, t, dt);
        d.root.visible = !(cam.mode === "pov" && cam.dog === i);
        d.tag.visible = cam.mode !== "pov" && !(cam.mode === "chase" && cam.dog === i);
        d.tag.position.set(p.x, p.y + d.S * 1.45 + 0.45, p.z);
        if (d.glow) {
          var gt = null;
          shoutEv[i].forEach(function (et) { if (t >= et && t < et + 1.2) gt = et; });
          d.glow.visible = gt !== null;
          if (gt !== null) {
            var gu = (t - gt) / 1.2;
            d.glow.material.opacity = 0.9 * (1 - gu);
            d.glow.position.set(p.x, p.y + 0.08 + gu * 0.6, p.z); d.glow.scale.setScalar((0.7 + gu * 0.8) * Math.max(0.7, d.S));
          }
        }
        // 飛盤：從丟盤的人飛到狗的頭上（失敗時飛過頭）
        var disc = d.disc, sp = p.sp;
        disc.visible = false;
        if (sp && sp.m === M.catch) {
          var th = props.throwers[laneKeyOf(i, p.off) + ":" + p.part.s0];
          if (th) {
            var miss = sp.ev === "catchMiss", u = clamp(sp.p / 0.6, 0, 1);
            var hx = p.x + Math.cos(p.h) * 0.4 * d.S, hz = p.z + Math.sin(p.h) * 0.4 * d.S, hy = (d.bodyY + 0.45) * d.S;
            var tx = miss ? p.x - Math.cos(p.h) * 4 : hx, tz = miss ? p.z - Math.sin(p.h) * 4 : hz, ty = miss ? 0.05 : hy;
            if (u < 1 || !miss) {
              disc.visible = true;
              disc.position.set(th.x + (tx - th.x) * u, 1.3 + (ty - 1.3) * u + Math.sin(Math.PI * u) * 2.8, th.z + (tz - th.z) * u);
              disc.rotation.set(0.2, t * 12, 0);
            }
          }
        }
      }
      knocks.forEach(function (k) {
        var down = t >= k.t;
        k.bar.mesh.position.y = down ? 0.05 : k.bar.h;
        k.bar.mesh.rotation.z = down ? 0.5 : 0;
      });
      props.flows.forEach(function (tx) { tx.offset.x -= dt * 0.6; });
      props.belts.forEach(function (tx) { tx.offset.x += dt * 1.2; });
      props.waves.forEach(function (w) { w.m.scale.y = 0.8 + 0.4 * Math.abs(Math.sin(t * 1.6 + w.k)); });
      props.flames.forEach(function (f) { var sc = 0.8 + 0.35 * Math.abs(Math.sin(t * 9 + f.k * 1.7)); f.m.scale.set(sc, sc * 1.2, sc); });
      props.spin.forEach(function (o) {
        if (o.axis === "wag") o.m.rotation.x = Math.sin(t * o.w) * 0.5;
        else o.m.rotation[o.axis] += dt * o.w;
      });
      if (particles) {
        var pa = particles.geometry.attributes.position, arr = pa.array, vel = pcfg.vel;
        for (var q = 0; q < arr.length; q += 3) {
          arr[q] += vel[0] * dt; arr[q + 1] += vel[1] * dt; arr[q + 2] += vel[2] * dt;
          if (pcfg.drift) arr[q] += Math.sin(t + q) * 0.01;
          if (arr[q + 1] < 0) arr[q + 1] += 30;
          if (arr[q] > 40) arr[q] -= 80; else if (arr[q] < -40) arr[q] += 80;
          if (arr[q + 2] > 40) arr[q + 2] -= 80; else if (arr[q + 2] < -40) arr[q + 2] += 80;
        }
        pa.needsUpdate = true;
        particles.position.set(cam.pos.x, 0, cam.pos.z);
      }
      fx.update(t, ps, dogs.map(function (d) { return d.S; }));
      updateCamera(t, dt, rank, ps);
      lastT = t;
      renderer.render(scene, camera);
      return { rank: rank, ps: ps, shot: cam.mode === "tv" && cam.shot ? cam.shot.type : cam.mode };
    }

    function resize() {
      var w = container.clientWidth || 640, h = container.clientHeight || 360;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = "100%"; renderer.domElement.style.height = "100%";
      camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    resize();
    var onResize = function () { resize(); };
    window.addEventListener("resize", onResize);

    return {
      frame: frame, resize: resize,
      refresh: function () { derive(); },
      setCam: function (mode, dog) { cam.mode = mode; if (dog !== undefined) cam.dog = dog; cam.snap = true; cam.shot = null; },
      cam: function () { return { mode: cam.mode, dog: cam.dog }; },
      dispose: function () {
        window.removeEventListener("resize", onResize);
        scene.traverse(function (o) {
          // 犬種ごとにキャッシュした皮膚の形・素材・毛並み（userData.shared）は次のレースでも使うので破棄しない
          if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
          if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { if (m.userData.shared) return; if (m.map && !m.map.userData.shared) m.map.dispose(); m.dispose(); }); }
        });
        renderer.dispose();
        if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
  }

  // ---------------- 技能發動特效（關卡賽與真賽狗共用） ----------------
  // 依技能種類：加速（spd）＝背後的速度線＋光暈；爆發（acc）＝腳下擴散的衝擊波＋速度線；
  // 回復（heal）＝往上飄的綠色光點；金技能另外有金色光暈。顏色依階（一般藍／罕見綠／金）。
  var FX_TIER = { n: 0x80d8ff, r: 0x69f0ae, g: 0xffd54f, k: 0xff5252, d: 0xff9100 };   // k＝暴衝（紅）、d＝對決（橘）
  // 結果裡的技能事件 → 特效時間表 [[{ t0, t1, spd, acc, heal, tier }]]（每隻一個陣列）；scale＝持續時間倍率
  function skillFxEvents(result, n, scale) {
    var out = [], SKL = window.PriTestSaigoSkills;
    for (var i = 0; i < n; i++) out.push([]);
    (result.events || []).forEach(function (e) {
      if (e.k !== "skill" || e.d < 0 || !out[e.d]) return;
      var s = SKL && SKL.BY_ID[e.x];
      if (!s) return;
      var ef = s.eff, dur = Math.max(1.6, (ef.dur || 0) * (scale || 1));
      out[e.d].push({ t0: e.t, t1: e.t + dur, spd: !!ef.spd, acc: !!ef.acc, heal: !!ef.heal, tier: s.tier });
    });
    // 暴衝：紅色光暈＋速度線，直到冷靜下來；對決：兩隻都是橘色速度線，到終點為止（2026-11-05）
    var kk = {};
    (result.events || []).forEach(function (e) {
      if (e.d < 0 || !out[e.d]) return;
      if (e.k === "kakari") kk[e.d] = { t0: e.t, t1: e.t + 12, spd: true, acc: false, heal: false, tier: "k" };
      else if (e.k === "calm" && kk[e.d]) { kk[e.d].t1 = e.t; out[e.d].push(kk[e.d]); kk[e.d] = null; }
      else if (e.k === "duel" && out[e.x]) {
        [e.d, e.x].forEach(function (i) {
          var tf = result.times && result.times[i] !== null && result.times[i] !== undefined ? result.times[i] : e.t + 8;
          out[i].push({ t0: e.t, t1: Math.max(e.t + 1.6, tf), spd: true, acc: true, heal: false, tier: "d" });
        });
      }
    });
    Object.keys(kk).forEach(function (i) { if (kk[i]) out[i].push(kk[i]); });
    return out;
  }
  function skillFx(T, scene, n) {
    function add(m) { m.visible = false; m.renderOrder = 5; scene.add(m); return m; }
    function glowMat(c, o) { return new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending }); }
    var pool = [];
    for (var i = 0; i < n; i++) {
      var f = { aura: add(new T.Mesh(new T.SphereGeometry(1, 16, 12), glowMat(0xffffff, 0.25))), gold: add(new T.Mesh(new T.SphereGeometry(1, 16, 12), glowMat(0xffd54f, 0.3))),
        ring: add(new T.Mesh(new T.TorusGeometry(1, 0.06, 6, 28), glowMat(0xffffff, 0.8))), streaks: [], sparks: [] };
      f.ring.rotation.x = Math.PI / 2;
      for (var k = 0; k < 7; k++) f.streaks.push(add(new T.Mesh(new T.BoxGeometry(1, 0.06, 0.06), glowMat(0xffffff, 0.8))));
      for (var q = 0; q < 14; q++) f.sparks.push(add(new T.Mesh(new T.OctahedronGeometry(0.11, 0), glowMat(0x69f0ae, 0.95))));
      pool.push(f);
    }
    var sched = [];
    function hideAll(f) { f.aura.visible = f.gold.visible = f.ring.visible = false; f.streaks.forEach(function (m) { m.visible = false; }); f.sparks.forEach(function (m) { m.visible = false; }); }
    return {
      set: function (list) { sched = list || []; },
      // ps[i]＝{ x, z, h, y }，S[i]＝狗的大小
      update: function (t, ps, S) {
        for (var i = 0; i < n; i++) {
          var f = pool[i], p = ps[i], ev = null;
          hideAll(f);
          if (!p) continue;
          (sched[i] || []).forEach(function (e) { if (t >= e.t0 && t < e.t1 && (!ev || e.t0 > ev.t0)) ev = e; });
          if (!ev) continue;
          var sz = Math.max(0.6, S[i] || 1), fade = Math.min(1, (ev.t1 - t) / 0.4, (t - ev.t0) / 0.15);
          var col = FX_TIER[ev.tier] || FX_TIER.n, y0 = (p.y || 0), cy = y0 + 0.55 * sz, ch = Math.cos(p.h), sh = Math.sin(p.h);
          var healing = ev.heal && t - ev.t0 < 1.8;
          if (ev.spd || ev.acc || ev.tier === "g" || healing) {
            f.aura.visible = true; f.aura.material.color.setHex(healing && !ev.spd && !ev.acc ? 0x69f0ae : col);
            f.aura.material.opacity = 0.3 * fade * (0.8 + 0.2 * Math.sin(t * 14));
            f.aura.position.set(p.x, cy, p.z); f.aura.scale.set(0.95 * sz, 0.6 * sz, 0.6 * sz); f.aura.rotation.set(0, -p.h, 0);
          }
          if (ev.tier === "g") {
            f.gold.visible = true; f.gold.material.opacity = 0.18 * fade * (0.7 + 0.3 * Math.sin(t * 6));
            var gs = (1.25 + 0.1 * Math.sin(t * 6)) * sz;
            f.gold.position.set(p.x, cy, p.z); f.gold.scale.set(gs * 1.3, gs, gs);
          }
          if (ev.spd || ev.acc) {
            f.streaks.forEach(function (m, k) {
              var ph = (t * 2.6 + k / 7) % 1, back = (0.6 + ph * 2.2) * sz, side = ((k % 3) - 1) * 0.28 * sz, hgt = cy + ((k * 37) % 5 - 2) * 0.09 * sz;
              m.visible = true; m.material.color.setHex(col); m.material.opacity = 0.75 * (1 - ph) * fade;
              m.position.set(p.x - ch * back - sh * side, hgt, p.z - sh * back + ch * side);
              m.rotation.set(0, -p.h, 0); m.scale.set((0.6 + 0.8 * (1 - ph)) * sz, 1, 1);
            });
          }
          if (ev.acc && t - ev.t0 < 0.7) {
            var ru = (t - ev.t0) / 0.7;
            f.ring.visible = true; f.ring.material.color.setHex(col); f.ring.material.opacity = 0.9 * (1 - ru);
            f.ring.position.set(p.x, y0 + 0.06, p.z); f.ring.scale.setScalar((0.4 + ru * 1.8) * sz);
          }
          if (healing) {
            var hu = (t - ev.t0) / 1.8;
            f.sparks.forEach(function (m, k) {
              var a = k / 14 * Math.PI * 2 + t * 2, r = (0.45 + 0.3 * ((k * 7) % 3) / 2) * sz, rise = ((hu * 1.5 + k * 0.07) % 1);
              m.visible = true; m.material.opacity = 0.95 * (1 - rise) * Math.min(1, (1 - hu) * 3);
              m.position.set(p.x + Math.cos(a) * r, y0 + 0.2 * sz + rise * 1.3 * sz, p.z + Math.sin(a) * r);
              m.rotation.set(t * 3, t * 4, 0); m.scale.setScalar(sz);
            });
          }
        }
      }
    };
  }

  // 犬舍／圖鑑用：轉台上的單隻狗（會原地小跑）
  function preview(container, breedId, gate) {
    var T = window.THREE;
    var renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.appendChild(renderer.domElement);
    renderer.domElement.className = "sg-preview-canvas";
    var scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xffffff, 0x556644, 0.9));
    var dl = new T.DirectionalLight(0xffffff, 0.8); dl.position.set(3, 5, 4); scene.add(dl);
    var disc = new T.Mesh(new T.CylinderGeometry(1.5, 1.5, 0.08, 32), mat(T, "#8bc34a")); disc.position.y = -0.04; scene.add(disc);
    var d = buildDog(T, breedId, gate || 0);
    scene.add(d.root);
    var camera = new T.PerspectiveCamera(35, 1, 0.05, 50);
    var h = (d.bodyY + 0.3) * d.S;
    camera.position.set(1.9 * Math.max(d.S, 0.6), h + 0.5 * Math.max(d.S, 0.6), 2.2 * Math.max(d.S, 0.6)); camera.lookAt(0, h * 0.6, 0);
    var raf = 0, last = performance.now(), dead = false, ang = 0;
    function size() { var w = container.clientWidth || 240, hh = container.clientHeight || 180; renderer.setSize(w, hh, false); renderer.domElement.style.width = "100%"; renderer.domElement.style.height = "100%"; camera.aspect = w / hh; camera.updateProjectionMatrix(); }
    size();
    function loop(now) {
      if (dead) return;
      var dt = Math.min(0.05, (now - last) / 1000); last = now; ang += dt * 0.6;
      d.root.rotation.y = ang;
      animateDog(d, 2.2, M.run, null, now / 1000, dt);
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);
    return {
      dispose: function () {
        dead = true; cancelAnimationFrame(raf);
        scene.traverse(function (o) { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); if (o.material && !o.material.userData.shared) { if (o.material.map && !o.material.map.userData.shared) o.material.map.dispose(); o.material.dispose(); } });
        renderer.dispose();
        if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
  }

  window.PriTestSaigo3D = {
    available: available, load: load, create: create, preview: preview, sizeScale: sizeScale,
    // 真賽狗的畫面（saigo_real3d.js）共用的建模工具
    kit: { mat: mat, mesh: mesh, numberTex: numberTex, blanketTex: blanketTex, buildDog: buildDog, animateDog: animateDog, weatherLook: weatherLook, person: person, instanced: instanced, skillFx: skillFx, skillFxEvents: skillFxEvents }
  };
})();
