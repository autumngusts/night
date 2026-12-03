// 生活智慧王（chie）：玩法 2「尺寸感」題庫。格式見 docs/chie_game_design.md §3；
// container 寫內尺寸、item 寫外尺寸（mm）。calc 題由 chie_core.judgeSize() 判定，answer 為交叉檢查。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  function N(zh, ja) { return { zh: zh, ja: ja }; }
  var LIST = [
    { id: "golfcup-baseball", verb: "through",
      container: { emoji: "⛳", name: N("高爾夫球洞", "ゴルフのカップ"), dims: { shape: "circle", d: 108 } },
      item: { emoji: "⚾", name: N("硬式棒球", "硬式野球ボール"), dims: { shape: "circle", dMin: 72.9, dMax: 74.8 } },
      judge: "calc", answer: true,
      explain: N("球洞直徑規定 108mm；硬式棒球周長 22.9〜23.5cm，直徑約 72.9〜74.8mm，輕鬆通過。",
        "カップの直径は 108mm と規則で決まっている。硬式球は周囲 22.9〜23.5cm で直径約 72.9〜74.8mm なので余裕で通る。"),
      sources: [{ label: "R&A ゴルフ規則 定義「ホール」", url: "https://www.randa.org/" },
        { label: "公認野球規則 3.01", url: "https://npb.jp/scoring/" }] }
  ];
  if (typeof module !== "undefined" && module.exports) module.exports = LIST;
  if (root.PriTestChieCore && root.PriTestChieCore.registerSize) root.PriTestChieCore.registerSize(LIST);
})();
