// 東正小遊戲（toushou）滿分男的 3D 公開演出：接在 toushou_3d.js 的展示台上（setHook）。
// 展示台元素的屬性：data-front＝角色面向觀眾輕輕擺動；data-show＝結算資料
// JSON { max, goal, pct, bars: [{ v, c }] } → 數字柱升起 → 金色目標線 → 角色依達成度反應。
// 規則依據：docs/superpowers/specs/2026-12-23-toushou-manfen-v2-design.md §6
(function () {
  "use strict";
  var Stage = window.PriTestToushou3D;
  if (!Stage) return;

  var BAR_H = 1.05;     // 最高分的柱高
  var BAR_Z = 0.78;     // 柱子排在角色前面
  var STAGGER = 0.14;   // 每根柱子晚一點升起
  var CONFETTI = 70;
  var V = null;         // 目前的演出

  function calm() { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }
  function ease(x) { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); }

  function clear(R) {
    if (V) {
      R.scene.remove(V.group);
      V.group.traverse(function (o) { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } });
      V = null;
    }
    R.turn.position.set(0, 0, 0);
    R.turn.scale.setScalar(1);
    if (R.model) {
      R.model.visible = true;
      R.model.rotation.z = 0;
      R.model.scale.setScalar(1);
    }
  }

  function build(R, T, spec, key) {
    var g = new T.Group();
    var n = spec.bars.length;
    var gap = Math.min(0.36, 2.2 / n);
    var bars = spec.bars.map(function (b, i) {
      var m = new T.Mesh(new T.BoxGeometry(gap * 0.68, 1, 0.2), new T.MeshStandardMaterial({ color: b.c, roughness: 0.45 }));
      m.position.set((i - (n - 1) / 2) * gap, 0, BAR_Z);
      m.castShadow = true;
      g.add(m);
      return { mesh: m, h: Math.max(0.04, b.v / spec.max * BAR_H) };
    });
    var line = new T.Mesh(new T.BoxGeometry(n * gap + 0.35, 0.035, 0.26),
      new T.MeshStandardMaterial({ color: 0xffc83d, emissive: 0xb07a00, metalness: 0.5, roughness: 0.3 }));
    line.position.set(0, spec.goal / spec.max * BAR_H, BAR_Z);
    g.add(line);
    var hole = null;
    var bits = [];
    if (spec.pct < 50) {
      hole = new T.Mesh(new T.CircleGeometry(0.62, 32), new T.MeshBasicMaterial({ color: 0x050403 }));
      hole.rotation.x = -Math.PI / 2;
      hole.position.set(0, 0.03, -0.55);
      g.add(hole);
    } else if (spec.pct >= 80) {
      var colors = [0xffc83d, 0xff4f7b, 0x2c6cff, 0x18b96b, 0xffffff];
      for (var i = 0; i < CONFETTI; i++) {
        var c = new T.Mesh(new T.PlaneGeometry(0.06, 0.09), new T.MeshBasicMaterial({ color: colors[i % colors.length], side: T.DoubleSide }));
        c.visible = false;
        g.add(c);
        bits.push({ mesh: c, x: (Math.random() - 0.5) * 2.6, z: (Math.random() - 0.5) * 1.6, y: 2 + Math.random() * 1.4, v: 0.6 + Math.random() * 0.7, r: Math.random() * 6 });
      }
    }
    R.scene.add(g);
    R.turn.position.z = -0.55;
    R.turn.scale.setScalar(0.92);
    V = { key: key, group: g, bars: bars, line: line, hole: hole, bits: bits, pct: spec.pct, t: calm() ? 99 : 0, still: calm() };
  }

  function show(R, T, holder) {
    R.front = holder.getAttribute("data-front") === "1";
    var json = holder.getAttribute("data-show");
    if (!json) { clear(R); return; }
    var key = R.key + json;
    if (V && V.key === key) return; // 同一題重繪（例如別台裝置更新）時不重播
    clear(R);
    build(R, T, JSON.parse(json), key);
  }

  function frame(R, T, ts, dt) {
    if (R.front && !R.drag) R.angle = calm() ? 0 : Math.sin(ts / 1400) * 0.45;
    if (!V || !R.model) return;
    V.t += dt;
    var t = V.t;
    V.bars.forEach(function (b, i) {
      var h = Math.max(0.001, b.h * ease((t - 0.3 - i * STAGGER) / 0.7));
      b.mesh.scale.y = h;
      b.mesh.position.y = h / 2 + 0.01;
    });
    var lineAt = 0.3 + V.bars.length * STAGGER + 0.7;
    V.line.visible = t >= lineAt;
    V.line.scale.x = ease((t - lineAt) / 0.4);
    var r = t - lineAt - 0.6; // 角色反應開始後的秒數
    if (V.hole) V.hole.visible = !V.still && r > 0;
    if (V.still || r <= 0) return;
    if (V.pct >= 80) {
      R.model.position.y += Math.abs(Math.sin(r * 5)) * 0.35 * Math.max(0.25, 1 - r / 6);
      V.bits.forEach(function (b) {
        var y = b.y - r * b.v;
        b.mesh.visible = y > 0.05;
        b.mesh.position.set(b.x + Math.sin(r * 2 + b.r) * 0.12, y, b.z);
        b.mesh.rotation.set(r * 3 + b.r, r * 2, b.r);
      });
    } else if (V.pct >= 50) {
      R.model.rotation.z = Math.sin(r * 9) * 0.16 * Math.max(0.2, 1 - r / 4);
    } else {
      V.hole.scale.setScalar(Math.max(0.01, ease(r / 0.4)));
      var f = Math.max(0, r - 0.5);
      R.model.position.y -= f * f * 3.2;
      R.model.rotation.z = Math.min(0.5, f * 0.8);
      R.model.scale.setScalar(Math.max(0.5, 1 - f * 0.4));
      R.model.visible = f < 1;
    }
  }

  Stage.setHook({ show: show, frame: frame });
  window.PriTestToushou3DManfen = { _state: function () { return V ? { pct: V.pct, bars: V.bars.length, t: V.t } : null; } };
})();
