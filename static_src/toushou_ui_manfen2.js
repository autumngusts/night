// 東正小遊戲（toushou）滿分男 規則 2 的畫面：設定的擴張選項、各階段、結算、整局結算、玩法說明。
// 由 toushou_ui_manfen.js（render）與 toushou.js（setupExt／final）呼叫；共用元件透過工具包 K 傳入。
// 目標數字、評分、帶風向者在 state 裡，結算前只能出現在本人的遮蔽畫面。
// 規則依據：docs/superpowers/specs/2026-12-23-toushou-manfen-v2-design.md
(function () {
  "use strict";

  var D = window.PriTestToushouData;
  var M = window.PriTestToushouManfen2;
  var S = window.PriTestToushouManfenUI._shared;

  var EXTS = ["guess", "chips", "mind", "wind", "swan"];
  var PRESETS = {
    base: {},
    guess: { guess: true },
    all: { guess: true, chips: true, mind: true, wind: true, swan: true }
  };
  // 每位玩家的代表色（2D 長條與 3D 柱子共用）
  var COLORS = ["#2c6cff", "#e2423f", "#18a05e", "#e08a00", "#8a4fd3", "#0f9bb3", "#d6448f", "#7a6a2a", "#5a6b7d", "#a0522d"];

  function fmt(v10) { return (v10 / 10).toFixed(1); }
  function num(v10) { return v10 % 10 ? fmt(v10) : String(v10 / 10); }
  function signed(n) { return n > 0 ? "+" + n : (n < 0 ? "−" + (-n) : "0"); }
  function colorOf(K, pid) {
    var ps = K.state().players;
    for (var i = 0; i < ps.length; i++) if (ps[i].id === pid) return COLORS[i % COLORS.length];
    return COLORS[0];
  }

  // "4.7"、"4,7"、"４．７" → 47；不是小數一位以內的數字時回傳 NaN
  function parse10(str) {
    var s = String(str).trim().replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xfee0); })
      .replace(/[,，．。]/, ".");
    return /^\d+(\.\d?)?$|^\.\d$/.test(s) ? Math.round(Number(s) * 10) : NaN;
  }

  // 說明文字裡的數字依分制（10／100）代入
  function nums(scale) {
    var u = scale / 10;
    return { full: scale, max: scale - 1, lo: 4 * u, mid: 5 * u, hi: 6 * u, big: 7 * u, step: u, p3: u / 2, p2: u, p1: 2 * u,
      c1: 4.5 * u, c2: 5.5 * u, pct: 20 / u, ex: scale === 100 ? "47.3" : "4.7" };
  }
  function tn(K, key, scale) { return K.t(key, nums(scale)); }
  // 數字屬於九種感覺的哪一種（1＝直接出局 … 9＝幾乎沒差），以及紅／金／綠三段
  function feelOf(v, max) { return Math.ceil(v * 9 / max); }
  function levelOf(v, max) { var f = feelOf(v, max); return f <= 3 ? 1 : (f <= 6 ? 2 : 3); }

  // ---------------- 設定 ----------------

  function presetOf(ext) {
    var key = "custom";
    Object.keys(PRESETS).forEach(function (k) {
      if (EXTS.every(function (e) { return !!ext[e] === !!PRESETS[k][e]; })) key = k;
    });
    return key;
  }

  // 取消前提時，依賴它的擴張一起關閉；勾選時由 normalizeExt 補上前提
  function toggleExt(ext, id, on) {
    var next = {};
    EXTS.forEach(function (e) { next[e] = !!ext[e]; });
    next[id] = on;
    if (!on && id === "guess") { next.chips = false; next.mind = false; }
    if (!on && id === "chips") next.mind = false;
    return M.normalizeExt(next);
  }

  function setupExt(K, draft) {
    var cur = presetOf(draft.ext);
    // 整個重繪後把焦點還給剛按的那一顆（鍵盤操作不用從頭 Tab）
    function redraw(sel) {
      draft.error = "";
      K.render();
      var b = document.querySelector(sel);
      if (b) b.focus({ preventScroll: true }); // 上方欄位收起時不要把頁面捲走
    }
    var presets = K.el("div", { class: "ts-m2-presets", role: "group", "aria-label": K.t("ts_m2_play") });
    Object.keys(PRESETS).forEach(function (k) {
      presets.appendChild(K.el("button", { type: "button", class: "ts-m2-preset", "data-preset": k,
        "aria-pressed": cur === k ? "true" : "false", text: K.t("ts_m2_preset_" + k),
        onclick: function () { draft.ext = M.normalizeExt(PRESETS[k]); redraw('[data-preset="' + k + '"]'); } }));
    });
    var scales = K.el("div", { class: "ts-m2-presets ts-m2-scales", role: "group", "aria-label": K.t("ts_m2_scale") });
    [10, 100].forEach(function (n) {
      scales.appendChild(K.el("button", { type: "button", class: "ts-m2-preset", "data-scale": String(n),
        "aria-pressed": draft.scale === n ? "true" : "false",
        onclick: function () { draft.scale = n; redraw('[data-scale="' + n + '"]'); } },
      [K.el("span", { text: tn(K, "ts_m2_scale_range", n) }), K.el("small", { text: K.t("ts_m2_scale_" + n) })]));
    });
    var list = K.el("div", { class: "ts-m2-exts" });
    EXTS.forEach(function (e) {
      list.appendChild(K.el("label", { class: "ts-m2-ext" }, [
        K.el("input", { id: "ts-m2-ext-" + e, type: "checkbox", checked: !!draft.ext[e],
          onchange: function (ev) { draft.ext = toggleExt(draft.ext, e, ev.target.checked); redraw("#ts-m2-ext-" + e); } }),
        K.el("span", {}, [K.el("strong", { text: K.t("ts_m2_ext_" + e) }), K.el("small", { text: K.t("ts_m2_ext_" + e + "_d") })])
      ]));
    });
    return K.el("div", { class: "ts-m2-setup" }, [
      K.el("h3", { text: K.t("ts_m2_play") }),
      presets,
      K.el("p", { id: "ts-m2-preset-note", class: "ts-hooks", text: tn(K, "ts_m2_preset_" + cur + "_note", draft.scale) }),
      K.el("h3", { text: K.t("ts_m2_scale") }),
      scales,
      fold(K, "setup-ext", K.t("ts_m2_ext"), [list], cur === "custom"),
      help(K, draft.ext, draft.scale)
    ]);
  }

  // ---------------- 玩法說明 ----------------

  // 開合狀態留在模組裡：畫面整個重繪後仍維持原本的開合
  var openMap = {};
  function fold(K, key, title, children, defaultOpen) {
    var open = openMap[key] === undefined ? !!defaultOpen : openMap[key];
    var d = K.el("details", { class: "ts-m2-fold", "data-fold": key, open: open }, [K.el("summary", { text: title })].concat(children));
    d.addEventListener("toggle", function () { openMap[key] = d.open; });
    return d;
  }

  function help(K, ext, scale) {
    function p(key) { return K.el("p", { text: tn(K, key, scale) }); }
    function ol(prefix, n) {
      var o = K.el("ol", {});
      for (var i = 1; i <= n; i++) o.appendChild(K.el("li", { text: tn(K, prefix + i, scale) }));
      return o;
    }
    function extBlock(e, extra) {
      return K.el("div", { class: "ts-m2-help-ext" }, [K.el("h4", { text: K.t("ts_m2_ext_" + e) }), p("ts_m2_ext_" + e + "_d")]
        .concat((extra || []).map(p)));
    }
    var swans = [p("ts_m2_h_swan_n")];
    ["avg", "info", "settle", "calm"].forEach(function (g) {
      var ul = K.el("ul", { class: "ts-m2-swans" });
      D.MANFEN2_SWAN_CARDS.filter(function (c) { return c.group === g; }).forEach(function (c) {
        ul.appendChild(K.el("li", { class: ext.swan && M.swanUsable(c, ext) ? "" : "ts-m2-off" }, [
          K.el("strong", { text: swanText(K, c.name, scale) }), K.P("　") + swanText(K, c.text, scale)]));
      });
      swans.push(K.el("h4", { text: K.t("ts_m2_g_" + g) }), ul);
    });
    return fold(K, "help", K.t("ts_m2_help"), [
      fold(K, "help-base", K.t("ts_m2_h_base"), [
        ol("ts_m2_h_base_", 5),
        K.el("p", { class: "ts-m2-example" }, [K.el("strong", { text: K.t("ts_m2_h_example") + K.P("：") }), K.t(scale === 100 ? "ts_m2_h_example_t_100" : "ts_m2_h_example_t")])
      ], true),
      fold(K, "help-score", K.t("ts_m2_h_score"), [
        p("ts_m2_h_score_base"), p("ts_m2_h_score_guess"), p("ts_m2_h_score_chips"),
        K.el("h4", { text: K.t("ts_m2_h_order") }), ol("ts_m2_h_order_", 7), p("ts_m2_h_order_n")
      ]),
      fold(K, "help-duel", K.t("ts_m2_h_duel"), [ol("ts_m2_h_duel_", 4)]),
      fold(K, "help-ext", K.t("ts_m2_h_ext"), [
        extBlock("guess"), extBlock("chips"), extBlock("mind", ["ts_m2_h_mind_1", "ts_m2_h_mind_2"]),
        extBlock("wind", ["ts_m2_h_wind_1"]), extBlock("swan")
      ]),
      fold(K, "help-swan", K.t("ts_m2_h_swan"), swans)
    ]);
  }

  // 黑天鵝卡有三語；D.text 對英文會退回日文，所以這裡自己選
  function swanText(K, obj, scale) {
    var n = nums(scale);
    return (obj[window.I18N.getLang()] || K.lt(obj)).replace(/\{(\w+)\}/g, function (m, k) { return n[k] === undefined ? m : n[k]; });
  }

  function swanBadge(K, id) {
    var card = M.swanById(id);
    if (!card) return null;
    var scale = K.state().config.scale;
    return K.el("p", { id: "ts-swan-badge", class: "ts-swan-badge" }, [
      K.el("strong", { text: K.t("ts_swan_heading") + K.P("：") + swanText(K, card.name, scale) }), K.P("　") + swanText(K, card.text, scale)]);
  }

  // ---------------- 步驟列、對象卡 ----------------

  var STEP_OF = { mf_expose: "expose", mf_rate: "rate", mf_mind: "mind", bet: "guess", settle: "settle" };

  function stepBar(K) {
    var s = K.state();
    var ext = s.config.ext;
    var steps = ["expose", "rate"].concat(ext.mind ? ["mind"] : [], ext.guess ? ["guess"] : [], ["settle"]);
    var at = steps.indexOf(STEP_OF[s.phase]);
    var ol = K.el("ol", { class: "ts-m2-steps" });
    steps.forEach(function (k, i) {
      ol.appendChild(K.el("li", { class: i === at ? "ts-m2-now" : (i < at ? "ts-m2-done" : ""),
        "aria-current": i === at ? "step" : null, text: K.t("ts_m2_step_" + k) }));
    });
    return K.el("div", { class: "ts-m2-guide" }, [ol, K.el("p", { id: "ts-m2-do", text: tn(K, "ts_m2_do_" + s.phase, s.config.scale) })]);
  }

  function revealedList(K, c) {
    var ul = K.el("ul", { id: "ts-mf-revealed", class: "ts-mf-revealed" });
    K.state().players.forEach(function (p) {
      var how = c.revealed[p.id];
      if (how) ul.appendChild(K.el("li", { "data-player": p.id, text: K.t("ts_m2_revealed_item", { name: p.name, n: c.ratings[p.id] }) +
        (how === "forced" ? K.t("ts_mf_revealed_forced") : "") }));
    });
    return ul.childNodes.length ? K.el("div", {}, [K.el("h3", { text: K.t("ts_mf_revealed_list") }), ul]) : null;
  }

  function subjectCard(K, target, info, settled) {
    var s = K.state();
    var cat = window.PriTestToushouManfen.categoryById(target.category);
    var tags = K.el("div", { class: "ts-tags" });
    (target.tags || []).forEach(function (tg) { tags.appendChild(K.el("span", { text: K.lt(tg) })); });
    var stage = K.stage(target);
    stage.setAttribute("data-front", "1");
    if (settled) {
      stage.setAttribute("data-show", JSON.stringify({ max: s.config.scale - 1, goal: info.goal, pct: info.pct,
        bars: info.tally.map(function (r) { return { v: r.rating, c: colorOf(K, r.playerId) }; }) }));
    }
    var blamer = info ? info.blamerId : window.PriTestToushouManfen.blamerFor(s, s.targetIndex);
    var zone = M.goalZone(s);
    return K.el("section", { class: "ts-panel ts-target-card ts-mf-card" }, [
      K.el("p", { class: "ts-lot", text: K.t("ts_mf_subject_heading", { i: s.targetIndex + 1, total: s.targets.length,
        category: cat ? K.lt(cat.name) : "" }) }),
      stage,
      K.el("h2", { text: K.lt(target.name) }),
      // 結算時收起介紹，讓達成度靠近畫面上方
      !settled && window.PriTestToushouTTS ? window.PriTestToushouTTS.bar() : null,
      !settled && target.summary ? K.el("p", { class: "ts-summary", text: K.lt(target.summary) }) : null,
      settled ? null : tags,
      K.el("p", { id: "ts-mf-blamer", text: K.t("ts_mf_blamer_is", { name: K.playerName(blamer) }) }),
      info && info.flaw ? K.el("p", { id: "ts-mf-sentence", class: "ts-mf-sentence", text: S.sentence(K, target, info.flaw.text) }) : null,
      info && info.event ? swanBadge(K, info.event) : null,
      zone ? K.el("p", { id: "ts-m2-zone", class: "ts-m2-zone", text: K.t("ts_m2_zone", zone) }) : null,
      s.config.windEnabled && info && info.flaw && !settled
        ? K.el("p", { id: "ts-mf-wind-maybe", class: "ts-mf-wind", text: K.t("ts_mf_wind_maybe") }) : null,
      info && !settled ? revealedList(K, info) : null
    ]);
  }

  // ---------------- 爆料 ----------------

  function renderExpose(K) {
    var c = K.state().current;
    var pid = c.blamerId;
    var name = K.playerName(pid);
    var heading = K.el("h2", { text: K.t("ts_mf_expose_heading", { name: name }) });
    if (!K.owns(pid)) return K.el("div", {}, [heading, K.waiting(K.t("ts_wait_mf_expose", { name: name }))]);
    return K.el("div", {}, [heading, K.masked(pid, function () {
      return K.el("div", {}, [
        K.el("section", { id: "ts-m2-goal", class: "ts-panel ts-m2-goal" }, [
          K.el("p", { text: K.t("ts_m2_goal_secret") }),
          K.el("strong", { class: "ts-m2-goal-n", text: String(c.goal) }),
          K.el("p", { class: "ts-hooks", text: K.t("ts_m2_goal_hint", { n: c.goal, max: K.state().config.scale - 1 }) }),
          K.el("p", { id: "ts-m2-goal-feel", class: "ts-hooks", text: K.t("ts_m2_goal_feel", { n: c.goal, feel: K.t("ts_m2_feel_" + feelOf(c.goal, K.state().config.scale - 1)) }) })
        ]),
        S.composer(K, pid, "ts_m2_btn_expose")
      ]);
    })]);
  }

  // ---------------- 選數字 ----------------

  // 100 分制：99 個按鈕太多，改用滑桿＋加減＋直接輸入。還沒動過之前不能確定，避免把中間值誤送出去
  function picker(K, allowed, picked, choose) {
    var max = K.state().config.scale - 1;
    var min = allowed[0];
    var top = allowed[allowed.length - 1];
    var mid = Math.round((min + top) / 2);
    var cur = picked;
    var range = K.t("ts_m2_range", { min: min, max: top });
    var num = K.el("input", { id: "ts-m2-num", type: "text", inputmode: "numeric", autocomplete: "off", class: "ts-m2-guess-input",
      placeholder: "?", "aria-label": range, value: cur === null ? "" : String(cur) });
    var slider = K.el("input", { id: "ts-m2-slider", type: "range", min: String(min), max: String(top), step: "1", "aria-label": range,
      value: String(cur === null ? mid : cur) });
    var feel = K.el("p", { id: "ts-m2-feel", class: "ts-m2-feel", "aria-live": "polite" });
    var box = K.el("div", {});
    function show() {
      box.className = "ts-m2-picker" + (cur === null ? "" : " ts-m2-lv" + levelOf(cur, max));
      feel.textContent = cur === null ? range : K.t("ts_m2_feel_" + feelOf(cur, max));
      slider.setAttribute("aria-valuetext", cur === null ? range : cur + K.P("　") + feel.textContent);
      num.setAttribute("aria-invalid", cur === null && num.value.trim() ? "true" : "false");
    }
    function set(v, typing) {
      cur = allowed.indexOf(v) < 0 ? null : v;
      if (cur !== null) slider.value = String(cur);
      if (!typing) num.value = cur === null ? "" : String(cur);
      show();
      choose(cur);
    }
    function nudge(d) {
      return K.el("button", { type: "button", class: "ts-m2-nudge", "data-nudge": String(d), text: signed(d),
        onclick: function () {
          // 打了超出範圍的數字：先夾到上下限再加減
          var typed = parse10(num.value) / 10;
          var from = cur !== null ? cur : (isNaN(typed) ? Number(slider.value) : Math.max(min, Math.min(top, Math.round(typed))));
          set(Math.max(min, Math.min(top, from + d)));
        } });
    }
    num.addEventListener("input", function () { set(parse10(num.value) / 10, true); });
    // 點在原本的中間位置時不會觸發 input，也要算有選；觸控連 click 都沒有，只有 pointerup
    ["input", "click", "pointerup"].forEach(function (ev) { slider.addEventListener(ev, function () { set(Number(slider.value)); }); });
    // 手指從滑桿上開始捲動頁面：瀏覽器會先送出 input 再取消觸控，所以還原成碰之前的選擇
    var held = null;
    slider.addEventListener("pointerdown", function () { held = { cur: cur, at: slider.value }; });
    slider.addEventListener("pointercancel", function () {
      if (!held) return;
      set(held.cur);
      slider.value = held.at;
    });
    [K.el("div", { class: "ts-m2-guess" }, [num, nudge(-10), nudge(-1), nudge(1), nudge(10)]), feel, slider,
      K.el("div", { class: "ts-m2-ends", "aria-hidden": "true" }, [min, top].map(function (v) {
        return K.el("span", { text: v + K.P("　") + K.t("ts_m2_feel_" + feelOf(v, max)) });
      }))].forEach(function (n) { box.appendChild(n); });
    show();
    return box;
  }

  function buttonGrid(K, allowed, picked, choose) {
    var max = K.state().config.scale - 1;
    var grid = K.el("div", { class: "ts-m2-grid", role: "group" });
    M.ratings(K.state()).forEach(function (v) {
      grid.appendChild(K.el("button", { class: "ts-mf-rate ts-m2-rate ts-m2-lv" + levelOf(v, max), type: "button",
        "data-value": String(v), "aria-pressed": picked === v ? "true" : "false", disabled: allowed.indexOf(v) < 0,
        onclick: function () {
          Array.prototype.forEach.call(grid.children, function (b) {
            b.setAttribute("aria-pressed", b.getAttribute("data-value") === String(v) ? "true" : "false");
          });
          choose(v);
        } }, [K.el("strong", { text: String(v) }), K.el("small", { text: K.t("ts_m2_feel_" + feelOf(v, max)) })]));
    });
    return grid;
  }

  function renderRate(K) {
    var s = K.state();
    var pending = M.pendingRaters(s);
    var total = s.players.length - 1;
    var progress = K.t("ts_wait_mf_rate", { done: total - pending.length, total: total });
    var pid = pending.filter(K.owns)[0];
    if (!pid) return K.waiting(progress);
    return K.masked(pid, function () {
      var c = s.current;
      var allowed = M.allowedRatings(s, pid);
      var holder = c.windHolder === pid;
      var key = s.targetIndex + ":" + pid;
      var picked = K.ui.m2Pick && K.ui.m2Pick.key === key ? K.ui.m2Pick.v : null;
      var confirm = K.el("button", { id: "ts-btn-m2-rate", type: "button", class: "ts-primary", disabled: picked === null,
        text: picked === null ? K.t("ts_m2_btn_rate_none") : K.t("ts_m2_btn_rate", { n: picked }),
        onclick: function () {
          K.dispatch({ type: "mfRate", playerId: pid, value: K.ui.m2Pick.v });
        } });
      // 只更新選取狀態，不整個重繪（3D 舞台不必重掛）
      function choose(v) {
        K.ui.m2Pick = v === null ? null : { key: key, v: v };
        confirm.disabled = v === null;
        confirm.textContent = v === null ? K.t("ts_m2_btn_rate_none") : K.t("ts_m2_btn_rate", { n: v });
      }
      var pad = (s.config.scale === 100 ? picker : buttonGrid)(K, allowed, picked, choose);
      return K.el("section", { class: "ts-panel" }, [
        K.el("h2", { text: K.t("ts_m2_rate_heading", { name: K.playerName(pid) }) }),
        s.config.windEnabled ? K.el("p", { id: "ts-mf-wind-status", class: holder ? "ts-mf-wind ts-mf-wind-holder" : "ts-mf-wind",
          text: tn(K, holder ? "ts_m2_wind_" + c.windCard : "ts_mf_wind_you_none", s.config.scale) }) : null,
        pad, K.errorLine(), confirm,
        K.el("p", { class: "ts-hooks", text: progress })
      ]);
    });
  }

  // ---------------- 猜平均／押注 ----------------

  function renderGuess(K) {
    var s = K.state();
    var c = s.current;
    var chips = s.config.ext.chips;
    var pending = M.pendingGuessers(s);
    var pid = pending.filter(K.owns)[0];
    if (!pid) return K.waiting(K.t("ts_m2_wait_guess", { done: c.bettors.length - pending.length, total: c.bettors.length }));
    return K.masked(pid, function () {
      var me = K.playerOf(pid);
      var isBlamer = pid === c.blamerId;
      var range = M.guessRange(s);
      var u = s.config.scale / 10; // 加減鍵與預設值跟著分制放大
      var input = K.el("input", { id: "ts-bet-predict", type: "text", inputmode: "decimal", autocomplete: "off", value: fmt(50 * u), class: "ts-m2-guess-input" });
      function nudge(d) {
        return K.el("button", { type: "button", class: "ts-m2-nudge", "aria-label": signed(d / 10), text: signed(d / 10),
          onclick: function () {
            var v = parse10(input.value);
            input.value = fmt(Math.max(range.min, Math.min(range.max, (isNaN(v) ? 50 * u : v) + d)));
          } });
      }
      var min = Math.min(s.config.minBet, me.chips);
      var amount = chips ? K.el("input", { id: "ts-bet-amount", type: "number", min: String(min), max: String(me.chips), value: String(min) }) : null;
      return K.el("section", { class: "ts-panel" }, [
        K.el("h2", { text: K.t(chips ? "ts_bet_heading" : "ts_m2_guess_heading", { name: me.name }) }),
        isBlamer ? K.el("p", { id: "ts-m2-blamer-bet", text: K.t("ts_m2_guess_blamer", { n: c.goal }) })
          : K.el("div", {}, [
            K.el("p", { class: "ts-hooks", text: K.t("ts_m2_guess_mine", { n: c.ratings[pid] }) }),
            K.el("label", { for: "ts-bet-predict", text: K.t("ts_m2_guess_label", { min: fmt(range.min), max: fmt(range.max) }) }),
            K.el("div", { class: "ts-m2-guess" }, [input, nudge(-10 * u), nudge(-u), nudge(u), nudge(10 * u)])
          ]),
        chips ? K.el("p", { text: K.t("ts_bet_chips_left", { n: me.chips, min: min }) }) : null,
        chips ? K.el("label", { class: "ts-field" }, [K.t("ts_bet_amount"), amount]) : null,
        K.errorLine(),
        K.el("button", { id: "ts-btn-confirm-bet", type: "button", class: "ts-primary", text: K.t("ts_m2_btn_guess"),
          onclick: function () {
            var a = chips ? K.intOf(amount.value) : 0;
            var p10 = isBlamer ? c.goal * 10 : parse10(input.value);
            var err = M.guessError(K.state(), pid, a, p10);
            if (err) { K.ui.error = K.t(err); K.render(); return; }
            K.dispatch({ type: "placeBet", playerId: pid, amount: a, predict: p10 });
          } })
      ]);
    });
  }

  // ---------------- 結算 ----------------

  function tier(pct) { return pct === 100 ? 100 : (pct >= 80 ? 80 : (pct >= 50 ? 50 : 0)); }

  function bars(K, h) {
    var max = K.state().config.scale - 1;
    var box = K.el("div", { class: "ts-m2-bars" });
    h.tally.forEach(function (r) {
      var notes = [];
      if (r.voided) notes.push(K.t("ts_mf_voided"));
      if (r.removed) notes.push(K.t("ts_mf_removed"));
      if (r.weight > 1) notes.push(K.t("ts_m2_votes", { n: r.weight }));
      var changed = r.value !== r.rating * 10;
      var fill = K.el("span", { class: "ts-m2-fill" });
      fill.style.width = (r.rating / max * 100) + "%";
      fill.style.background = colorOf(K, r.playerId);
      var line = K.el("span", { class: "ts-m2-goal-line" });
      line.style.left = (h.goal / max * 100) + "%";
      box.appendChild(K.el("div", { class: "ts-m2-bar" + (r.voided || r.removed ? " ts-m2-off" : ""), "data-player": r.playerId }, [
        K.el("span", { class: "ts-m2-bar-name", text: K.playerName(r.playerId) }),
        K.el("span", { class: "ts-m2-track" }, [fill, line]),
        K.el("strong", { text: changed ? K.t("ts_m2_changed", { from: r.rating, to: num(r.value) }) : String(r.rating) }),
        notes.length ? K.el("small", { text: notes.join(" ") }) : null
      ]));
    });
    return box;
  }

  function formula(K, h) {
    var live = h.tally.filter(function (r) { return !r.voided && !r.removed; });
    if (h.median) {
      var list = [];
      live.forEach(function (r) { for (var i = 0; i < r.weight; i++) list.push(r.value); });
      list.sort(function (a, b) { return a - b; });
      return K.t("ts_m2_formula_median", { expr: list.map(num).join(K.P("、")), avg: fmt(h.avg10) });
    }
    var w = 0;
    live.forEach(function (r) { w += r.weight; });
    return K.t("ts_m2_formula", { w: w, avg: fmt(h.avg10),
      expr: live.map(function (r) { return num(r.value) + (r.weight > 1 ? "×" + r.weight : ""); }).join(" + ") });
  }

  function notesOf(K, h) {
    var s = K.state();
    var chips = s.config.ext.chips;
    var out = [];
    if (s.config.windEnabled) {
      out.push(h.windHolder ? K.t("ts_mf_wind_reveal_" + h.windCard, { name: K.playerName(h.windHolder) }) : K.t("ts_mf_wind_reveal_none"));
    }
    if (h.cancelled) out.push(tn(K, "ts_m2_cancel_note", s.config.scale));
    if (h.refunded) out.push(K.t("ts_m2_refund_note"));
    if (h.event === "upset") out.push(K.t("ts_m2_upset_note"));
    if (h.event === "bailout" && !chips) out.push(K.t("ts_m2_double_note"));
    if (h.bonus) out.push(K.t("ts_bailout_note", { n: h.bonus }));
    if (!h.refunded && h.mindPot + h.bonus > 0) out.push(K.t("ts_m2_prize_note", { n: h.mindPot + h.bonus }));
    return out;
  }

  // 每人一張卡：手機不需要橫向捲動的表格
  function playerCards(K, h) {
    var s = K.state();
    var chips = s.config.ext.chips;
    var box = K.el("div", { class: "ts-m2-cards" });
    s.players.forEach(function (p) {
      var b = h.bets[p.id];
      var isBlamer = p.id === h.blamerId;
      if (chips && !b && !h.mindPaid[p.id]) return;
      var predict = isBlamer ? h.goal * 10 : (b ? b.predict : null);
      var facts = [];
      if (predict !== null) facts.push(K.t(isBlamer ? "ts_m2_card_goal" : "ts_m2_card_guess", { p: fmt(predict), d: fmt(Math.abs(predict - h.avg10)) }));
      if (chips && b) facts.push(K.t("ts_m2_card_bet", { n: b.amount }));
      if (h.ranks[p.id]) facts.push(K.t("ts_m2_card_rank", { n: h.ranks[p.id] }));
      var total;
      var parts = null;
      if (chips) {
        var duel = h.duel[p.id] || 0;
        var prize = h.prize[p.id] || 0;
        var mind = h.refunded ? 0 : (h.mindPaid[p.id] || 0);
        total = duel + prize - mind;
        parts = K.el("p", { class: "ts-m2-parts" }, [["duel", duel], ["prize", prize], ["mind", -mind]]
          .filter(function (x) { return x[0] === "duel" || x[1] !== 0; })
          .map(function (x) { return K.el("span", { text: K.t("ts_m2_part_" + x[0]) + " " + signed(x[1]) }); }));
      } else {
        total = h.points[p.id];
      }
      box.appendChild(K.el("div", { class: "ts-m2-card", "data-player": p.id, "data-total": String(total) }, [
        K.el("div", { class: "ts-m2-card-head" }, [
          K.el("strong", { text: p.name }),
          K.el("strong", { class: total > 0 ? "ts-m2-plus" : (total < 0 ? "ts-m2-minus" : ""),
            text: chips ? signed(total) : K.t("ts_m2_points", { n: signed(total) }) })
        ]),
        K.el("p", { class: "ts-m2-facts" }, facts.map(function (x) { return K.el("span", { text: x }); })),
        parts
      ]));
    });
    return K.el("div", {}, [K.el("h3", { text: K.t("ts_m2_results") }), box]);
  }

  // withIds＝false：整局回顧（多題並列）不帶 id，避免重複
  function result(K, h, withIds) {
    function id(x) { return withIds ? x : null; }
    function fig(key, v, i) {
      return K.el("div", {}, [K.el("span", { text: K.t(key) }), K.el("strong", { id: id(i), text: v })]);
    }
    var notes = notesOf(K, h);
    return K.el("div", {}, [
      K.el("div", { class: "ts-m2-score ts-m2-tier" + tier(h.pct) }, [
        K.el("span", { text: K.t("ts_m2_pct") }),
        K.el("strong", { id: id("ts-m2-pct"), text: h.pct + "%" }),
        K.el("em", { text: K.t("ts_m2_tier_" + tier(h.pct)) })
      ]),
      K.el("div", { class: "ts-m2-figs" }, [
        fig("ts_m2_goal", String(h.goal), "ts-m2-goal-value"), fig("ts_m2_avg", fmt(h.avg10), "ts-m2-avg"),
        fig("ts_m2_gap", fmt(Math.abs(h.goal * 10 - h.avg10)), "ts-m2-gap")
      ]),
      K.el("h3", { text: K.t("ts_m2_bars") }),
      bars(K, h),
      K.el("p", { class: "ts-hooks", text: K.t("ts_m2_goal_line", { n: h.goal }) }),
      K.el("p", { id: id("ts-m2-formula"), class: "ts-m2-formula", text: formula(K, h) }),
      notes.length ? K.el("ul", { class: "ts-settle-notes" }, notes.map(function (x) { return K.el("li", { text: x }); })) : null,
      K.state().config.ext.guess ? playerCards(K, h) : null,
      S.requestLog(K, h.requests, withIds)
    ]);
  }

  function renderSettle(K) {
    var s = K.state();
    var early = M.decided(s);
    var last = early || s.targetIndex + 1 >= s.targets.length;
    return K.el("section", { class: "ts-panel" }, [
      result(K, s.lastSettlement, true),
      early ? K.el("p", { id: "ts-m2-early", class: "ts-m2-zone", text: K.t("ts_m2_early") }) : null,
      K.errorLine(),
      K.el("div", { class: "ts-actions" }, [
        K.hostButton("ts-btn-next-target", last ? "ts_btn_to_final" : "ts_m2_btn_next", { type: "nextTarget" })])
    ]);
  }

  // 猜平均以上：隨時看得到目前名次。下注途中把已押的加回去，否則從籌碼變化就能看出別人押多少
  function scoreStrip(K) {
    var s = K.state();
    if (s.phase === "bet") {
      s = JSON.parse(JSON.stringify(s));
      s.players.forEach(function (p) { if (s.current.bets[p.id]) p.chips += s.current.bets[p.id].amount; });
    }
    var list = M.standings(s);
    if (!list) return null;
    return K.el("ul", { id: "ts-m2-strip", class: "ts-m2-strip", "aria-label": K.t("ts_m2_standings") }, list.map(function (r) {
      return K.el("li", {}, [r.name + " ", K.el("strong", { text: s.config.ext.chips ? String(r.score) : K.t("ts_m2_points", { n: r.score }) })]);
    }));
  }

  function render(K) {
    var s = K.state();
    var phase = s.phase;
    var settled = phase === "settle";
    var body = null;
    if (phase === "reveal_target") body = K.hostButton("ts-btn-start-betting", "ts_btn_mf_start", { type: "startBetting" });
    else if (phase === "mf_expose") body = renderExpose(K);
    else if (phase === "mf_rate") body = renderRate(K);
    else if (phase === "mf_mind") body = S.renderMind(K, "ts_m2_mind_pot");
    else if (phase === "bet") body = renderGuess(K);
    else if (settled) body = renderSettle(K);
    return K.el("div", { class: "ts-m2" }, [
      stepBar(K), scoreStrip(K),
      subjectCard(K, K.currentTarget(), settled ? s.lastSettlement : s.current, settled),
      body, help(K, s.config.ext, s.config.scale)
    ]);
  }

  // ---------------- 整局結算 ----------------

  function final(K, actions) {
    var s = K.state();
    var sum = M.summary(s);
    var list = M.standings(s);
    function names(ids) { return ids.map(K.playerName).join(K.P("、")); }
    var standings = null;
    if (list) {
      standings = K.el("div", {}, [K.el("h3", { text: K.t("ts_m2_standings") }),
        K.el("ol", { id: "ts-m2-standings", class: "ts-m2-standings" }, list.map(function (r) {
          return K.el("li", { "data-rank": String(r.rank) }, [K.el("span", { text: String(r.rank) }), K.el("span", { text: r.name }),
            K.el("strong", { text: s.config.ext.chips ? String(r.score) : K.t("ts_m2_points", { n: r.score }) })]);
        }))]);
    }
    var titles = K.el("ul", { id: "ts-m2-titles", class: "ts-m2-titles" });
    ["blamer", "close", "lenient", "strict"].forEach(function (k) {
      if (sum.titles[k].length) titles.appendChild(K.el("li", {}, [K.el("span", { text: K.t("ts_m2_title_" + k) }), K.el("strong", { text: names(sum.titles[k]) })]));
    });
    var word = sum.teamPct >= 85 ? 85 : (sum.teamPct >= 65 ? 65 : (sum.teamPct >= 40 ? 40 : 0));
    return K.el("section", { class: "ts-panel ts-m2" }, [
      K.el("h2", { text: K.t("ts_final_heading") }),
      K.el("div", { class: "ts-m2-score ts-m2-tier" + tier(sum.teamPct) }, [
        K.el("span", { text: K.t("ts_m2_final_team") }),
        K.el("strong", { id: "ts-m2-team", text: sum.teamPct + "%" }),
        s.history.length ? K.el("em", { text: K.t("ts_m2_final_t" + word) }) : null
      ]),
      standings,
      titles.childNodes.length ? K.el("div", {}, [K.el("h3", { text: K.t("ts_m2_titles") }), titles]) : null,
      sum.blamers.length ? K.el("div", {}, [K.el("h3", { text: K.t("ts_m2_blamers") }),
        K.el("ul", { class: "ts-m2-titles" }, sum.blamers.map(function (b) {
          return K.el("li", {}, [K.el("span", { text: K.playerName(b.playerId) }), K.el("strong", { text: b.pct + "%" })]);
        }))]) : null,
      K.el("h3", { text: K.t("ts_history_heading") }),
      K.el("div", {}, s.history.map(function (h) {
        return K.el("details", { class: "ts-m2-fold ts-m2-review" }, [
          K.el("summary", { text: K.lt(h.name) + K.P("　") + K.t("ts_m2_pct") + " " + h.pct + "%" }),
          h.flaw ? K.el("p", { class: "ts-mf-sentence", text: S.sentence(K, { category: h.category, name: h.name }, h.flaw.text) }) : null,
          result(K, h, false)
        ]);
      })),
      actions
    ]);
  }

  window.PriTestToushouManfen2UI = { render: render, final: final, setupExt: setupExt, _parse10: parse10 };
})();
