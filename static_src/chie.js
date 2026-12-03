// 生活智慧王（chie）：畫面與存檔。規則都在 chie_core.js；規則依據 docs/chie_game_design.md。
(function () {
  "use strict";
  var Core = window.PriTestChieCore;
  var KEY_SESSION = "pritest-chie-session", KEY_SEEN = "pritest-chie-seen", KEY_PLAYERS = "pritest-chie-players";
  var app = null, session = null;
  var ui = { players: [], mode: "mix", count: 10, cats: Core.DIFF_CATS.slice(), notice: null, playNotice: null, handoff: true };   // notice／playNotice 存 {key, params}，render 時才翻譯

  function t(k, p) { return window.I18N ? window.I18N.t(k, p) : k; }
  function lang() { return window.I18N ? window.I18N.getLang() : "zh"; }
  // 題目文字：目前語言 → （en 時）ja → zh
  function L(o) {
    if (!o) return "";
    if (typeof o === "string") return o;
    var g = lang();
    return o[g] || (g === "en" ? (o.ja || o.zh) : (o.zh || o.ja)) || "";
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
  }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function saveSession() { if (session) store(KEY_SESSION, session); else { try { localStorage.removeItem(KEY_SESSION); } catch (e) {} } }
  // 設定畫面的名字；空字串代表沒填，顯示時才補「玩家 n」（不跟著當下語言存進存檔）
  function rawName(i) { return (ui.players[i] || "").trim(); }
  function pname(i) { return (session && session.players[i] && session.players[i].name) || t("ce_player_default", { n: i + 1 }); }
  function noticeText(n) { return n ? t(n.key, n.params) : ""; }
  function setupOpts() { return { mode: ui.mode, count: ui.count, cats: ui.cats.slice(), players: ui.players.map(function (_, i) { return rawName(i); }) }; }

  // ---------- 設定畫面（§1.1） ----------
  function renderSetup() {
    var h = '<section class="ce-setup"><h1 class="ce-title">' + esc(t("ce_title")) + "</h1>";
    h += '<h2 class="ce-h2">' + esc(t("ce_players")) + '</h2><ol class="ce-players">';
    ui.players.forEach(function (name, i) {
      h += '<li><input class="ce-player-name" data-idx="' + i + '" maxlength="12" value="' + esc(name) +
        '" placeholder="' + esc(t("ce_player_default", { n: i + 1 })) + '">' +
        (ui.players.length > Core.MIN_PLAYERS ? '<button type="button" class="ce-btn ce-btn-ghost" data-ce-remove="' + i + '">' + esc(t("ce_remove")) + "</button>" : "") + "</li>";
    });
    h += "</ol>";
    if (ui.players.length < Core.MAX_PLAYERS) h += '<button type="button" id="ce-btn-add-player" class="ce-btn ce-btn-ghost">' + esc(t("ce_add_player")) + "</button>";
    h += '<h2 class="ce-h2">' + esc(t("ce_mode")) + '</h2><div class="ce-seg">';
    ["diff", "size", "mix"].forEach(function (m) {
      h += '<button type="button" class="ce-chip' + (ui.mode === m ? " ce-on" : "") + '" data-ce-mode="' + m + '">' + esc(t("ce_mode_" + m)) + "</button>";
    });
    h += '</div><h2 class="ce-h2">' + esc(t("ce_count")) + '</h2><div class="ce-seg">';
    Core.COUNTS.forEach(function (n) {
      h += '<button type="button" class="ce-chip' + (ui.count === n ? " ce-on" : "") + '" data-ce-count="' + n + '">' + n + "</button>";
    });
    h += "</div>";
    if (ui.mode !== "size") {
      h += '<h2 class="ce-h2">' + esc(t("ce_cats")) + '</h2><div class="ce-seg ce-wrap">';
      Core.DIFF_CATS.forEach(function (c) {
        h += '<button type="button" class="ce-chip' + (ui.cats.indexOf(c) >= 0 ? " ce-on" : "") + '" data-ce-cat="' + c + '">' + esc(t("ce_cat_" + c)) + "</button>";
      });
      h += "</div>";
    }
    var live = null;   // 開局前就先提示題庫不夠（設計 §1.1）
    if (!ui.notice && (ui.mode === "size" || ui.cats.length)) {
      var av = Core.available(setupOpts());
      if (av > 0 && av < ui.count) live = { key: "ce_short", params: { n: av } };
    }
    if (ui.notice || live) h += '<p class="ce-notice">' + esc(noticeText(ui.notice || live)) + "</p>";
    h += '<button type="button" id="ce-btn-start" class="ce-btn ce-btn-main">' + esc(t("ce_start")) + "</button></section>";
    return h;
  }
  function startGame() {
    if (ui.mode !== "size" && !ui.cats.length) { ui.notice = { key: "ce_need_cat" }; render(); return; }
    var opts = setupOpts();
    var avail = Core.available(opts);
    if (avail === 0) { ui.notice = { key: "ce_short", params: { n: 0 } }; render(); return; }
    store(KEY_PLAYERS, ui.players);
    session = Core.newSession(opts, load(KEY_SEEN, []));
    store(KEY_SEEN, Core.mergeSeen(load(KEY_SEEN, []), session.refs));
    ui.notice = null;
    ui.playNotice = avail < ui.count ? { key: "ce_short", params: { n: avail } } : null;   // 第 1 題畫面顯示一次
    ui.handoff = true;
    saveSession(); render();
  }

  // ---------- 對局畫面（§1.2〜§1.6） ----------
  function choiceLabel(x, c) {
    if (x.kind === "ab") return x.group[c].emoji + " " + L(x.group[c].name);
    if (x.kind === "choice4") return L(x.q.options[Number(c)]);
    return t((c === "yes" ? "ce_yes_" : "ce_no_") + x.size.verb);   // 依動詞：放得進去／通得過／做得到
  }
  function renderPrompt(x) {
    var h = '<div class="ce-prompt">';
    if (x.kind === "size") {
      var s = x.size;
      h += '<div class="ce-pair"><span class="ce-emoji">' + esc(s.item.emoji) + "</span><b>" + esc(L(s.item.name)) + "</b>" +
        '<span class="ce-arrow">→</span><span class="ce-emoji">' + esc(s.container.emoji) + "</span><b>" + esc(L(s.container.name)) + "</b></div>";
      h += '<p class="ce-qtext">' + esc(t("ce_verb_" + s.verb)) + "</p>";
    } else {
      h += '<div class="ce-pair"><span class="ce-emoji">' + esc(x.group.a.emoji) + "</span><b>" + esc(L(x.group.a.name)) + "</b>" +
        '<span class="ce-vs">vs</span><span class="ce-emoji">' + esc(x.group.b.emoji) + "</span><b>" + esc(L(x.group.b.name)) + "</b></div>";
      if (x.kind === "ab") h += '<p class="ce-hint">' + esc(t("ce_q_ab")) + "</p>";
      h += '<p class="ce-qtext">' + esc(L(x.q.text)) + "</p>";
    }
    return h + "</div>";
  }
  function header() {
    return '<div class="ce-bar"><span>' + esc(t("ce_q_of", { i: Math.min(session.idx + 1, session.refs.length), n: session.refs.length })) +
      '</span><button type="button" id="ce-btn-quit" class="ce-btn ce-btn-ghost ce-small">' + esc(t("ce_quit")) + "</button></div>";
  }
  function renderQuestion(x) {
    var note = ui.playNotice && session.idx === 0 ? '<p class="ce-notice">' + esc(noticeText(ui.playNotice)) + "</p>" : "";
    return header() + renderPrompt(x) + note + '<button type="button" id="ce-btn-begin-answer" class="ce-btn ce-btn-main">' + esc(t("ce_begin_answer")) + "</button>";
  }
  function renderAnswer(x) {
    var p = Core.currentAnswerer(session), name = pname(p);
    if (ui.handoff) {
      return header() + '<div class="ce-handoff"><p class="ce-pass">' + esc(t("ce_pass_to", { name: name })) + "</p>" +
        '<button type="button" id="ce-btn-my-turn" class="ce-btn ce-btn-main">' + esc(t("ce_my_turn", { name: name })) + "</button></div>";
    }
    var h = header() + renderPrompt(x) + '<p class="ce-who">' + esc(name) + '</p><div class="ce-choices">';
    Core.choicesFor(session, x.ref).forEach(function (c) {
      h += '<button type="button" class="ce-btn ce-choice" data-ce-choice="' + esc(c) + '">' + esc(choiceLabel(x, c)) + "</button>";
    });
    return h + "</div>";
  }
  function renderTable(g) {
    var h = '<table class="ce-table"><thead><tr><th></th><th>' + esc(g.a.emoji + " " + L(g.a.name)) + "</th><th>" + esc(g.b.emoji + " " + L(g.b.name)) + "</th></tr></thead><tbody>";
    g.table.forEach(function (r) {
      h += "<tr" + (r.kind === "example" ? ' class="ce-example"' : "") + "><th>" + esc(L(r.label)) + "</th><td>" + esc(L(r.a)) + "</td><td>" + esc(L(r.b)) + "</td></tr>";
    });
    h += "</tbody></table>";
    if (g.note) h += '<p class="ce-note">' + esc(L(g.note)) + "</p>";
    return h;
  }
  // 圖形外框（mm）：circle／rod 取圓（container 用 dMin、item 用 dMax，與 judgeSize 一致）；
  // box 取排序後的「正面（最大兩邊）」與「側面（後兩邊）」兩個視角，讓厚度不夠也看得出來；
  // box 的 round: true 表示 w×h 截面是圓（球、電池、CD 等），該視角兩邊相等時畫成圓。
  // rect 取 w×h。缺值或非正數回傳 null。
  function posNum(v) { return typeof v === "number" && isFinite(v) && v > 0; }
  function sortedDesc(d) { return [d.w, d.h, d.depth].sort(function (x, y) { return y - x; }); }
  function boxTxt(d) {
    var s3 = sortedDesc(d);
    if (d.round && d.w === d.h) return d.w === d.depth ? "⌀" + d.w + "mm" : "⌀" + d.w + "×" + d.depth + "mm";
    return s3.join("×") + "mm";
  }
  function figViews(d, isContainer) {
    if (!d) return null;
    if (d.shape === "circle" || d.shape === "rod") {
      var x = isContainer ? (d.dMin != null ? d.dMin : d.d) : (d.dMax != null ? d.dMax : d.d);
      return posNum(x) ? { txt: d.shape === "rod" && posNum(d.len) ? "⌀" + x + "×" + d.len + "mm" : x + "mm", views: [{ w: x, h: x, round: true }] } : null;
    }
    if (d.shape === "box") {
      var s3 = sortedDesc(d);
      if (!s3.every(posNum)) return null;
      var rv = function (a, b) { return { w: a, h: b, round: !!d.round && a === b }; };
      return { txt: boxTxt(d), views: [rv(s3[0], s3[1]), rv(s3[1], s3[2])] };
    }
    if (d.shape === "rect") return posNum(d.w) && posNum(d.h) ? { txt: d.w + "×" + d.h + "mm", views: [{ w: d.w, h: d.h, round: false }] } : null;
    return null;
  }
  // 一個視角的等比例圖。兩物最大邊相差超過 20 倍時改用非等比例（item 固定 40px），回傳 far 供註記。
  function figPanel(ce, ie, label) {
    var px = 180, cm = Math.max(ce.w, ce.h), im = Math.max(ie.w, ie.h), big = Math.max(cm, im);
    var far = big / Math.min(cm, im) > 20;
    var sc = function (e) {
      var m = Math.max(e.w, e.h), f = far && m !== big ? 40 / m : px / big;
      return { w: Math.max(2, Math.round(e.w * f)), h: Math.max(2, Math.round(e.h * f)) };
    };
    var zc = sc(ce), zi = sc(ie), hh = Math.max(zc.h, zi.h) + 16;
    var sh = function (e, z, cls) {
      return '<div class="ce-shape ' + cls + '" style="width:' + z.w + "px;height:" + z.h + "px;border-radius:" + (e.round ? "50%" : "6px") + '"></div>';
    };
    return { far: far, html: '<figure class="ce-size-panel"><div class="ce-size-fig" style="height:' + hh + 'px">' + sh(ce, zc, "ce-shape-box") + sh(ie, zi, "ce-shape-item") + "</div>" +
      (label ? '<figcaption class="ce-small">' + esc(label) + "</figcaption>" : "") + "</figure>" };
  }
  function renderSizeFig(x) {
    var s = x.size;
    var h = "", cv = figViews(s.container.dims, true), iv = figViews(s.item.dims, false);
    if (cv && iv) {
      var two = cv.views.length === 2 && iv.views.length === 2, far = false;
      h += '<div class="ce-size-figs">';
      (two ? [0, 1] : [0]).forEach(function (k) {
        var p = figPanel(cv.views[k], iv.views[k], two ? t(k ? "ce_view_side" : "ce_view_front") : "");
        far = far || p.far; h += p.html;
      });
      h += "</div>";
      h += '<p class="ce-dims">' + esc(s.container.emoji + " " + L(s.container.name) + " " + cv.txt + " ／ " + s.item.emoji + " " + L(s.item.name) + " " + iv.txt) + "</p>";
      if (far) h += '<p class="ce-small">' + esc(t("ce_not_to_scale")) + "</p>";
    }
    if (s.judge === "calc") {
      var r = Core.judgeSize(s), cd = s.container.dims, id = s.item.dims;
      if (r.ok !== null) {
        if (cd.shape === "circle") {
          var ia = id.dMax != null ? id.dMax : id.d, cb = cd.dMin != null ? cd.dMin : cd.d;
          h += '<p class="ce-calc">' + esc(t(r.ok ? "ce_calc_ok" : "ce_calc_ng", { item: L(s.item.name), a: ia, box: L(s.container.name), b: cb, r: choiceLabel(x, r.ok ? "yes" : "no") })) + "</p>";
        } else if (cd.shape === "rect") {
          h += '<p class="ce-calc">' + esc(t(r.ok ? "ce_calc_ok" : "ce_calc_ng", { item: L(s.item.name), a: id.dMax != null ? id.dMax : id.d, box: L(s.container.name), b: Math.min(cd.w, cd.h), r: choiceLabel(x, r.ok ? "yes" : "no") })) + "</p>";
        } else if (cd.shape === "box" && id.shape === "box") {
          h += '<p class="ce-calc">' + esc(t(r.ok ? "ce_calc_ok" : "ce_calc_ng", { item: L(s.item.name), a: sortedDesc(id).join("×"), box: L(s.container.name), b: sortedDesc(cd).join("×"), r: choiceLabel(x, r.ok ? "yes" : "no") })) + "</p>";
        }
      }
    } else {
      h += '<p class="ce-calc">' + esc(t("ce_tested", { r: choiceLabel(x, s.answer ? "yes" : "no") })) + "</p>";
    }
    h += '<p class="ce-note">' + esc(L(s.explain)) + "</p>";
    h += '<p class="ce-small">' + esc(t("ce_source")) + "：" + s.sources.map(function (src) {
      return /^https?:\/\//i.test(src.url || "") ? '<a href="' + esc(src.url) + '" target="_blank" rel="noopener noreferrer">' + esc(src.label) + "</a>" : esc(src.label);
    }).join("、") + "</p>";
    return h;
  }
  function renderReveal(x) {
    var last = session.last;
    var h = header() + renderPrompt(x) + '<div class="ce-reveal"><p class="ce-answer">' + esc(t("ce_answer")) + "：" + esc(choiceLabel(x, last.correct)) + "</p>";
    if (last.allWrong) h += '<p class="ce-banner ce-ng">' + esc(t("ce_all_wrong")) + "</p>";
    else if (last.solo) h += '<p class="ce-banner">' + esc(t("ce_solo")) + "</p>";
    h += '<ul class="ce-results">';
    session.players.forEach(function (p, i) {
      var r = last.results[i];
      h += '<li class="ce-result-row' + (r.ok ? " ce-ok" : "") + '"><span>' + (r.ok ? "✓" : "✗") + " " + esc(pname(i)) + "</span><span>" +
        esc(r.choice == null ? "-" : choiceLabel(x, r.choice)) + "</span><b>" + (r.pts ? esc(t("ce_pts", { n: r.pts })) : "") + "</b></li>";
    });
    h += "</ul>" + (x.kind === "size" ? renderSizeFig(x) : renderTable(x.group)) + "</div>";
    var last1 = session.idx + 1 >= session.refs.length;
    return h + '<button type="button" id="ce-btn-next" class="ce-btn ce-btn-main">' + esc(t(last1 ? "ce_to_result" : "ce_next")) + "</button>";
  }
  function renderResult() {
    var h = '<section class="ce-result"><h1 class="ce-title">' + esc(t("ce_result")) + '</h1><ol class="ce-standings">';
    Core.standings(session).forEach(function (x) {
      h += '<li class="ce-standing ce-rank-' + x.rank + '"><span>' + esc(t("ce_rank", { n: x.rank })) + "</span><b>" + esc(pname(x.idx)) + "</b><span>" + esc(t("ce_score", { n: x.score })) + "</span></li>";
    });
    h += "</ol>";
    var ti = Core.titles(session);
    if (ti.length) {
      h += '<ul class="ce-titles">';
      ti.forEach(function (x) {
        h += "<li>🏅 " + esc(t("ce_title_" + x.id)) + "：" + esc(x.players.map(function (i) { return pname(i); }).join("、")) + "</li>";
      });
      h += "</ul>";
    }
    return h + '<button type="button" id="ce-btn-again" class="ce-btn ce-btn-main">' + esc(t("ce_again")) + "</button></section>";
  }
  function renderPlay() {
    if (session.phase === "result") return renderResult();
    var x = Core.resolve(session.refs[session.idx]);
    var body = session.phase === "question" ? renderQuestion(x) : session.phase === "answer" ? renderAnswer(x) : renderReveal(x);
    return '<section class="ce-play">' + body + "</section>";
  }


  function render() {
    if (!app) return;
    app.innerHTML = session ? renderPlay() : renderSetup();
  }

  function onClick(e) {
    var el = e.target.closest ? e.target.closest("button") : null;
    if (!el || !app.contains(el)) return;
    if (el.id === "ce-btn-add-player") { if (ui.players.length < Core.MAX_PLAYERS) ui.players.push(""); render(); return; }
    if (el.hasAttribute("data-ce-remove")) { ui.players.splice(Number(el.getAttribute("data-ce-remove")), 1); render(); return; }
    if (el.hasAttribute("data-ce-mode")) { ui.mode = el.getAttribute("data-ce-mode"); ui.notice = null; render(); return; }
    if (el.hasAttribute("data-ce-count")) { ui.count = Number(el.getAttribute("data-ce-count")); ui.notice = null; render(); return; }
    if (el.hasAttribute("data-ce-cat")) {
      var c = el.getAttribute("data-ce-cat"), i = ui.cats.indexOf(c);
      if (i >= 0) ui.cats.splice(i, 1); else ui.cats.push(c);
      ui.notice = null; render(); return;
    }
    if (el.id === "ce-btn-start") { startGame(); return; }
    onPlayClick(el);
  }
  function onPlayClick(el) {
    if (!session) return;
    if (el.id === "ce-btn-begin-answer") { Core.startAnswering(session); ui.handoff = true; ui.playNotice = null; }
    else if (el.id === "ce-btn-my-turn") { ui.handoff = false; render(); return; }   // 只切換顯示，不存檔
    else if (el.hasAttribute("data-ce-choice")) {
      if (Core.submitAnswer(session, Core.currentAnswerer(session), el.getAttribute("data-ce-choice"))) ui.handoff = true;
    }
    else if (el.id === "ce-btn-next") { Core.next(session); ui.handoff = true; }
    else if (el.id === "ce-btn-quit" && !window.confirm(t("ce_quit_confirm"))) return;
    else if (el.id === "ce-btn-again" || el.id === "ce-btn-quit") { session = null; ui.notice = null; ui.playNotice = null; }
    else return;
    saveSession(); render();
    window.scrollTo(0, 0);
  }
  function onInput(e) {
    var el = e.target;
    if (el.classList && el.classList.contains("ce-player-name")) ui.players[Number(el.getAttribute("data-idx"))] = el.value;
  }

  function init() {
    app = document.getElementById("ce-app");
    if (!app) return;
    var saved = load(KEY_PLAYERS, null);
    ui.players = Array.isArray(saved) && saved.length >= Core.MIN_PLAYERS
      ? saved.slice(0, Core.MAX_PLAYERS).map(function (s) { return typeof s === "string" ? s : ""; })
      : ["", "", ""];
    session = Core.normalizeSession(load(KEY_SESSION, null));
    if (session && session.phase === "result") session = null;
    app.addEventListener("click", onClick);
    app.addEventListener("input", onInput);
    window.addEventListener("i18n:change", render);
    render();
  }

  window.PriTestChie = {
    _debugSession: function () { return session; },
    _debugUi: function () { return ui; }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
