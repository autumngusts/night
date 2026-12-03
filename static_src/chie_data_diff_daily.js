// 生活智慧王（chie）：玩法 1 題庫「生活用品・家事」。格式見 docs/chie_game_design.md §2；出處寫在 source。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  function N(zh, ja) { return { zh: zh, ja: ja }; }
  var LIST = [];
  if (typeof module !== "undefined" && module.exports) module.exports = LIST;
  if (root.PriTestChieCore && root.PriTestChieCore.registerDiff) root.PriTestChieCore.registerDiff("daily", LIST);
})();
