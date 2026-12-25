// 少女藥師的獨語（yakushi）：背景音樂（2026-12-26 使用者指定）。
//   pick(在宮中, 會出現玄氏) → 曲名：在宮中、而且劇本會出現玄氏 → golden；其他 → jade
//   play(曲名)：換曲時淡入淡出，同一首不會重來；換回來時從上次停的地方接著播
//   isOn()／setOn(on)：開關，存在 localStorage（和遊戲存檔分開）
// 音檔由 tools/yakushi_bgm/make_loop.py 剪成循環版：從頭播，之後從 start 秒起的 len 秒重複播放。
// 瀏覽器要等使用者操作後才准出聲，所以第一次點擊／按鍵時才建立 AudioContext、下載音檔。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  var KEY = "pritest-yakushi-bgm", BASE = "../static/audio/yakushi/";
  var VOLUME = 0.3, FADE = 1.2;
  var TRACKS = {
    golden: { file: "golden_pavilion_parade.mp3", start: 40.720635, len: 70.439410 },
    jade: { file: "steps_upon_the_jade_terrace.mp3", start: 13.009751, len: 84.572381 }
  };
  // 整案都在宮外查的案件。新案件預設在宮中；在宮外的要加進來
  var OUTSIDE_CASES = ["case2", "case3"];

  function caseInPalace(id) { return OUTSIDE_CASES.indexOf(id) < 0; }
  function pick(inPalace, hasXuanshi) { return inPalace && hasXuanshi ? "golden" : "jade"; }

  var on = true, want = null, cur = null, ctx = null, buffers = {}, loading = {}, resumeAt = {};
  try { on = localStorage.getItem(KEY) !== "off"; } catch (e) { /* 讀不到就用預設 */ }

  var DECODE = {};
  function load(name) {
    if (loading[name]) return;
    loading[name] = true;
    fetch(BASE + TRACKS[name].file).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.arrayBuffer();
    }).then(function (data) {
      return new Promise(function (ok, ng) { quiet(ctx.decodeAudioData(data, ok, function () { ng(DECODE); })); });   // 舊 Safari 只有 callback 版
    }).then(function (buf) { buffers[name] = buf; sync(); })
      .catch(function (e) { if (e !== DECODE) loading[name] = false; });   // 下載失敗：遊戲照常，下次操作再試；解碼失敗再試也沒用
  }
  function stopCur() {
    if (!cur) return;
    var c = cur, now = ctx.currentTime;
    cur = null;
    var tr = TRACKS[c.name], pos = c.offset + now - c.at;
    resumeAt[c.name] = pos < tr.start ? pos : tr.start + (pos - tr.start) % tr.len;
    c.gain.gain.cancelScheduledValues(now);
    c.gain.gain.setTargetAtTime(0, now, FADE / 4);
    c.src.stop(now + FADE * 1.5);
  }
  function sync() {
    if (!ctx) return;
    var name = on ? want : null;
    if (cur && cur.name === name) return;
    if (!name) { stopCur(); return; }
    if (!buffers[name]) { load(name); return; }   // 下載好之前，前一首繼續播
    stopCur();
    var src = ctx.createBufferSource(), gain = ctx.createGain(), offset = resumeAt[name] || 0, now = ctx.currentTime;
    src.buffer = buffers[name];
    src.loop = true; src.loopStart = TRACKS[name].start; src.loopEnd = TRACKS[name].start + TRACKS[name].len;
    gain.gain.value = 0;   // 剛開始播就停時，cancelScheduledValues 會取消下一行，底值要是 0 才不會突然變大聲
    gain.gain.setValueAtTime(0, now);
    gain.gain.setTargetAtTime(VOLUME, now, FADE / 3);
    src.connect(gain); gain.connect(ctx.destination);
    src.start(now, offset);
    cur = { name: name, src: src, gain: gain, at: now, offset: offset };
  }
  function quiet(p) { if (p && p.catch) p.catch(function () {}); }
  function unlock() {
    if (!on) return;
    if (!ctx) {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      try { ctx = new AC(); } catch (e) { return; }
    }
    if (ctx.state !== "running" && !document.hidden) quiet(ctx.resume());
    sync();
  }
  function play(name) { if (TRACKS[name]) { want = name; sync(); } }
  function setOn(v) {
    on = !!v;
    try { localStorage.setItem(KEY, on ? "on" : "off"); } catch (e) { /* 只是記不住 */ }
    if (on) unlock(); else sync();
  }

  if (typeof document !== "undefined") {
    document.addEventListener("click", unlock, true);
    document.addEventListener("keydown", unlock, true);
    // 切到別的分頁、鎖螢幕時暫停
    document.addEventListener("visibilitychange", function () {
      if (ctx) quiet(document.hidden ? ctx.suspend() : ctx.resume());
    });
  }
  var api = { pick: pick, caseInPalace: caseInPalace, play: play, isOn: function () { return on; }, setOn: setOn,
    OUTSIDE_CASES: OUTSIDE_CASES, TRACKS: TRACKS,
    _debug: function () { return { want: want, playing: cur && cur.name, gain: cur && cur.gain.gain.value, ctx: ctx && ctx.state, loaded: Object.keys(buffers), dur: Object.keys(buffers).map(function (k) { return buffers[k].duration; }) }; } };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PriTestYakushiBgm = api;
})();
