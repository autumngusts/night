// 少女藥師的獨語（yakushi）：畫面教學。第一次走到某個畫面時，一步一步把要按的地方圈出來說明；之後隨時能從「玩法」重看。
// 這裡只有「哪個畫面、圈哪裡、看過沒有」；圈與說明框由畫面（yakushi.js 的 syncCoach）畫。不碰 DOM，不花時辰。
// 文字：i18n 的 ys_guide_<主題>（標題）、ys_guide_<主題>_<步驟>。
// 新增一步：在 TOPICS 加 [步驟代號, 選擇器…]（由前往後找第一個看得到的；都看不到就跳過這一步），再到 i18n_yakushi.py 加字串。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  // need：這個畫面要有東西可按才教（例：還沒有證物時不教鑑定）
  var TOPICS = [
    { id: "day", need: "#ys-day", steps: [
      ["map", "#ys-scene.ys-map"], ["mark", ".ys-mplace-story"], ["people", ".ys-npc"], ["clock", "#ys-clock"], ["rest", "#ys-rest"], ["satchel", "#ys-open-satchel"], ["corner", ".ys-corner"]] },
    { id: "event", need: ".ys-mplace-event", steps: [["mark", ".ys-mplace-event"]] },   // 序章之後才有小事件：地圖教過了、第一次出現時再教
    { id: "npc", need: "#ys-npc-card", steps: [["observe", "#ys-npc-observe"], ["contact", "#ys-npc-contact"]] },
    { id: "inv", need: "#ys-to-board", steps: [
      ["spots", ".ys-spots-narrow", ".ys-hot", ".ys-spots"], ["hours", "#ys-hours"], ["move", "#ys-places-btn", ".ys-places"], ["cards", "#ys-cards-btn"],
      ["lab", "#ys-open-lab"], ["notes", "#ys-open-notes"], ["board", "#ys-to-board"], ["goal", "#ys-corner-hint"]] },
    { id: "press", need: "#ys-press", steps: [["cards", "#ys-press"]] },
    { id: "notes", need: "[data-ys-q]", steps: [["list", "#ys-q-list"], ["pick", "#ys-q-detail", "#ys-q-list"]] },
    { id: "identify", need: "[data-ys-tag]", steps: [["evidence", "[data-ys-evidence]"], ["tags", ".ys-tags"], ["herbs", "[data-ys-herb]"], ["confirm", "#ys-identify-confirm"], ["tabs", '[data-ys-lab="test"]']] },
    { id: "test", need: "[data-ys-test]", steps: [["methods", "[data-ys-test]"], ["taste", '[data-ys-test="taste"]']] },
    { id: "remedy", need: "[data-ys-med]", steps: [["patient", "#ys-patient-text", "[data-ys-patient]"], ["herbs", ".ys-tags"], ["give", "#ys-remedy-give"]] },
    { id: "board", need: "#ys-submit", steps: [["cards", "[data-ys-board-card]"], ["slots", ".ys-slots"], ["submit", "#ys-submit"]] },
    { id: "accuse", need: "#ys-accuse", steps: [["claim", "#ys-accuse-claim"], ["present", "[data-ys-present]"], ["trust", "#ys-trust"]] },
    { id: "brew", need: "#ys-brew", steps: [["pick", "#ys-brew .ys-tags"], ["go", "#ys-brew-go"]] },
    { id: "pano", need: ".ys-pano", steps: [["areas", "#ys-scene.ys-pano"], ["cost", "#ys-pano-panel"]] }
  ];
  // 選擇器命中多個、要整組圈起來的步驟（其他只圈第一個）
  var GROUPS = { "inv.spots": true, "day.people": true, "test.methods": true, "identify.evidence": true, "identify.herbs": true, "board.cards": true, "accuse.present": true };

  function get(id) { return TOPICS.filter(function (x) { return x.id === id; })[0] || null; }
  // 現在的畫面屬於哪個主題；劇情、標題、圖鑑等沒有。view = { screen, lab, phase, pano, npc, press }
  function topicOf(view) {
    switch (view.screen) {
      case "day": return view.pano ? "pano" : view.npc ? "npc" : "day";
      case "investigate": return view.press ? "press" : "inv";
      case "lab": return view.lab === "test" || view.lab === "remedy" ? view.lab : "identify";
      case "board": return view.phase === "accuse" ? "accuse" : "board";
      case "notes": case "brew": return view.screen;
      default: return null;
    }
  }
  function tips(save) { return (save && save.tips) || {}; }
  function due(save, id) { return !!get(id) && tips(save).all !== true && tips(save)[id] !== true; }
  function mark(save, id) { if (get(id)) save.tips[id] = true; }
  function isOff(save) { return tips(save).all === true; }
  function setOff(save, off) { if (off) save.tips.all = true; else delete save.tips.all; }   // 看過的主題照樣記得
  function textKey(id, step) { return "ys_guide_" + id + "_" + step; }

  root.PriTestYakushiGuide = { TOPICS: TOPICS, get: get, topicOf: topicOf, due: due, mark: mark, isOff: isOff, setOff: setOff, textKey: textKey,
    isGroup: function (id, step) { return GROUPS[id + "." + step] === true; } };
})();
