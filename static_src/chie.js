// 生活智慧王（chie）：畫面與存檔。規則都在 chie_core.js；規則依據 docs/chie_game_design.md。
(function () {
  "use strict";
  var Core = window.PriTestChieCore;
  var KEY_SESSION = "pritest-chie-session", KEY_SEEN = "pritest-chie-seen", KEY_PLAYERS = "pritest-chie-players";
  var app = null, session = null;
  var ui = { players: [], mode: "mix", count: 10, cats: Core.DIFF_CATS.slice(), notice: "", handoff: true };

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
  function playerName(i) { return (ui.players[i] || "").trim() || t("ce_player_default", { n: i + 1 }); }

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
    if (ui.notice) h += '<p class="ce-notice">' + esc(ui.notice) + "</p>";
    h += '<button type="button" id="ce-btn-start" class="ce-btn ce-btn-main">' + esc(t("ce_start")) + "</button></section>";
    return h;
  }
  function startGame() {
    if (ui.mode !== "size" && !ui.cats.length) { ui.notice = t("ce_need_cat"); render(); return; }
    var opts = { mode: ui.mode, count: ui.count, cats: ui.cats.slice(), players: ui.players.map(function (_, i) { return playerName(i); }) };
    var avail = Core.available(opts);
    if (avail === 0) { ui.notice = t("ce_short", { n: 0 }); render(); return; }
    store(KEY_PLAYERS, ui.players);
    session = Core.newSession(opts, load(KEY_SEEN, []));
    store(KEY_SEEN, Core.mergeSeen(load(KEY_SEEN, []), session.refs));
    ui.notice = avail < ui.count ? t("ce_short", { n: avail }) : "";
    ui.handoff = true;
    saveSession(); render();
  }

  // ---------- 對局畫面（Task 5 補完） ----------
  function renderPlay() { return '<section class="ce-play"><p>' + esc(session.phase) + "</p></section>"; }

  function render() {
    if (!app) return;
    app.innerHTML = session ? renderPlay() : renderSetup();
  }

  function onClick(e) {
    var el = e.target.closest ? e.target.closest("button") : null;
    if (!el || !app.contains(el)) return;
    if (el.id === "ce-btn-add-player") { if (ui.players.length < Core.MAX_PLAYERS) ui.players.push(""); render(); return; }
    if (el.hasAttribute("data-ce-remove")) { ui.players.splice(Number(el.getAttribute("data-ce-remove")), 1); render(); return; }
    if (el.hasAttribute("data-ce-mode")) { ui.mode = el.getAttribute("data-ce-mode"); ui.notice = ""; render(); return; }
    if (el.hasAttribute("data-ce-count")) { ui.count = Number(el.getAttribute("data-ce-count")); ui.notice = ""; render(); return; }
    if (el.hasAttribute("data-ce-cat")) {
      var c = el.getAttribute("data-ce-cat"), i = ui.cats.indexOf(c);
      if (i >= 0) ui.cats.splice(i, 1); else ui.cats.push(c);
      ui.notice = ""; render(); return;
    }
    if (el.id === "ce-btn-start") { startGame(); return; }
    onPlayClick(el);
  }
  function onPlayClick(el) {}   // Task 5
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
