// イヌスノー（狗雪）大曲道的追加雪道（docs/inusnow_design.md §2.5，2026-11-21 RMD 移植時追加）。
// 不連網：讀已提交的雪場 JSON 與格網高度，從主大曲道以外的雪道依 §2.2 的條件選段，
// 另存成雪道 <原id>ga～gd，寫進 events.gsAlt 與 index.json 的 courses；
// 每條都用自動駕駛跑第 1、2 趟確認能完賽。合計 TOTAL 條，平均分到 8 個雪場（落差大的優先）。
// 可以重複執行（會先移除上次加的 ga～gd 雪道）。
//   node tools/inusnow_data/add_courses.js
"use strict";
var fs = require("fs");
var path = require("path");

var SRC = path.join(__dirname, "..", "..", "static_src");
var DATA = path.join(SRC, "inusnow", "data");
var D = require(path.join(SRC, "inusnow_data.js"));
var T = require(path.join(SRC, "inusnow_terrain.js"));
var Core = require(path.join(SRC, "inusnow_core.js"));

var TOTAL = 20;
var PER_MAX = 4;
var SUFFIX = ["ga", "gb", "gc", "gd"];
var STEP = 10;
var DEG = Math.PI / 180;
// §2.2 的大曲道條件（與 fetch.py 相同）；寬度至少 20 m 才放得下旗門
var RULE = { lenMin: 600, lenMax: 1300, dropMin: 150, startWin: 60, startMin: Math.tan(6 * DEG), win: 80, winMin: Math.tan(2.5 * DEG), width: 20 };
var DIFFS = ["intermediate", "advanced", "expert"];

function r1(v) { return Math.round(v * 10) / 10; }

function resample(t, p) {
  var pts = p.pts, out = [], cum = [0];
  for (var i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  var len = cum[cum.length - 1], k = 0;
  for (var s = 0; s <= len; s += STEP) {
    while (k < pts.length - 2 && cum[k + 1] < s) k++;
    var seg = cum[k + 1] - cum[k], u = seg > 0 ? (s - cum[k]) / seg : 0;
    var x = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * u, z = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * u;
    out.push({ x: x, z: z, h: T.height(t, x, z) });
  }
  return out;
}

function windowsOk(rs, i, j, win, minSlope) {
  var n = win / STEP;
  for (var a = i; a + n <= j; a++) if ((rs[a].h - rs[a + n].h) / win < minSlope) return false;
  return true;
}

// 一條雪道裡落差最大、符合條件的一段
function bestSegment(t, p, avoid) {
  var rs = resample(t, p), best = null;
  var bad = rs.map(function (q) { return avoid ? avoid(q) : false; });
  for (var i = 0; i < rs.length; i++) {
    for (var L = RULE.lenMin; L <= RULE.lenMax; L += STEP) {
      var j = i + L / STEP;
      if (j >= rs.length) break;
      var drop = rs[i].h - rs[j].h;
      if (drop < RULE.dropMin || (best && drop <= best.drop)) continue;
      if (avoid && bad.slice(i, j + 1).some(Boolean)) continue;
      var sn = RULE.startWin / STEP;
      if ((rs[i].h - rs[i + sn].h) / RULE.startWin < RULE.startMin) continue;
      if (!windowsOk(rs, i, j, RULE.win, RULE.winMin)) continue;
      best = { rs: rs, i: i, j: j, drop: drop };
    }
  }
  return best;
}

function segPiste(src, suffix, rs, i, j) {
  var pts = [];
  for (var a = i; a <= j; a++) pts.push([r1(rs[a].x), r1(rs[a].z)]);
  var len = 0;
  for (var b = 1; b < pts.length; b++) len += Math.hypot(pts[b][0] - pts[b - 1][0], pts[b][1] - pts[b - 1][1]);
  return { id: src.id + suffix, osm: src.osm, name: src.name, diff: src.diff, width: src.width, len: r1(len), drop: r1(rs[i].h - rs[j].h), pts: pts };
}

// 自動駕駛跑第 1、2 趟（旗門不同）都完賽才採用
function finishes(t, json, id, piste) {
  var dog = Core.breed("shiba");
  for (var runNo = 0; runNo < 2; runNo++) {
    var run = Core.newRun(t, { piste: piste, seed: Core.courseSeed(id, piste), dog: dog, snow: "groomed", runNo: runNo });
    while (run.status === "run") Core.stepRun(run, Core.autopilot(run, 0.5));
    if (run.status !== "finish" || !(run.time > 30 && run.time < 180)) return null;
    if (runNo === 0) var time = run.time;
  }
  return time;
}

async function main() {
  var index = JSON.parse(fs.readFileSync(path.join(DATA, "index.json"), "utf8"));
  var per = {};
  for (var k = 0; k < D.RESORTS.length; k++) {
    var id = D.RESORTS[k], json = JSON.parse(fs.readFileSync(path.join(DATA, id + ".json"), "utf8"));
    json.pistes = json.pistes.filter(function (p) { return !/g[a-d]$/.test(p.id); });
    var mainId = json.events.gs.piste, mainSrc = mainId.replace(/gs$/, "");
    var t = await T.load(json);
    var mainPts = json.pistes.filter(function (p) { return p.id === mainId; })[0].pts;
    var nearMain = function (q) { return mainPts.some(function (m) { return Math.hypot(m[0] - q.x, m[1] - q.z) < 30; }); };
    var cands = [];
    json.pistes.forEach(function (p) {
      if (/(gs|sl|cx)$/.test(p.id) || DIFFS.indexOf(p.diff) < 0 || !(p.width >= RULE.width)) return;
      // 主大曲道と同じ雪道は、主大曲道の区段（30 m 以内）にかからない別の区段だけ
      var avoid = p.id === mainSrc ? nearMain : null;
      // OSM の向きが登りのこともあるので、逆向きも試して落差の大きい方
      var seg = bestSegment(t, p, avoid), rev = bestSegment(t, { pts: p.pts.slice().reverse() }, avoid);
      if (rev && (!seg || rev.drop > seg.drop)) seg = rev;
      if (seg) cands.push({ p: p, seg: seg, named: !!(p.name && (p.name.ja || p.name.en)) });
    });
    // 有名字的優先，其次落差
    cands.sort(function (a, b) { return (b.named - a.named) || (b.seg.drop - a.seg.drop); });
    per[id] = { json: json, t: t, cands: cands, picked: [] };
  }
  // 平均分配：一輪一個雪場拿一條，直到 TOTAL 條或沒有候選
  var total = 0, progress = true;
  while (total < TOTAL && progress) {
    progress = false;
    for (var r = 0; r < D.RESORTS.length && total < TOTAL; r++) {
      var e = per[D.RESORTS[r]];
      if (e.picked.length >= PER_MAX) continue;
      while (e.cands.length) {
        var c = e.cands.shift();
        // 同名的雪道（同一條被 OSM 切成幾段）只取一次
        var nm = c.named ? (c.p.name.ja || c.p.name.en) : null;
        if (nm && e.picked.some(function (x) { return (x.name.ja || x.name.en) === nm; })) continue;
        var np = segPiste(c.p, SUFFIX[e.picked.length], c.seg.rs, c.seg.i, c.seg.j);
        e.json.pistes.push(np);
        var tt = await T.load(e.json);
        var time = finishes(tt, e.json, D.RESORTS[r], np.id);
        if (time === null) { e.json.pistes.pop(); continue; }
        np.autoTime = r1(time);
        e.picked.push(np);
        e.t = tt;
        total++;
        progress = true;
        break;
      }
    }
  }
  for (var q = 0; q < D.RESORTS.length; q++) {
    var rid = D.RESORTS[q], en = per[rid];
    en.json.events.gsAlt = en.picked.map(function (p) { return { piste: p.id }; });
    en.picked.forEach(function (p) { delete p.autoTime; });
    var text = JSON.stringify(en.json);
    fs.writeFileSync(path.join(DATA, rid + ".json"), text);
    var item = index.resorts.filter(function (x) { return x.id === rid; })[0];
    item.courses = en.picked.map(function (p) { return { piste: p.id, name: p.name, diff: p.diff, len: p.len, drop: p.drop, width: p.width }; });
    item.kb = Math.round(Buffer.byteLength(text) / 1024);
    console.log(rid + "：" + en.picked.map(function (p) { return p.id + " " + ((p.name && (p.name.ja || p.name.en)) || "（無名）") + " " + Math.round(p.len) + " m／" + Math.round(p.drop) + " m"; }).join("；"));
  }
  fs.writeFileSync(path.join(DATA, "index.json"), JSON.stringify(index));
  console.log("合計 " + total + " 條");
  if (total < TOTAL) process.exitCode = 2;
}

main().catch(function (e) { console.error(e); process.exit(1); });
