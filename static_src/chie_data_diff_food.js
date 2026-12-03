// 生活智慧王（chie）：玩法 1 題庫「食材・調味料」。格式見 docs/chie_game_design.md §2；出處寫在 source。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  function N(zh, ja) { return { zh: zh, ja: ja }; }
  var LIST = [
    { id: "doubanjiang-doenjang",
      a: { emoji: "🌶️", name: N("豆瓣醬", "豆板醤") },
      b: { emoji: "🫘", name: N("大醬（黃豆醬）", "テンジャン（大醤）") },
      table: [
        { label: N("主原料", "主原料"), a: N("蠶豆＋辣椒", "そら豆＋唐辛子"), b: N("黃豆", "大豆") },
        { label: N("製法", "製法"), a: N("蠶豆發酵後拌入辣椒再熟成", "発酵させたそら豆に唐辛子を加えて熟成"), b: N("黃豆煮熟做成醬塊（메주）後加鹽水發酵", "煮た大豆を麹玉（メジュ）にし塩水で発酵") },
        { label: N("味道", "味"), a: N("鹹辣", "塩辛く辛い"), b: N("鹹香、幾乎不辣", "塩気とコク、ほぼ辛くない") },
        { label: N("代表料理", "代表料理"), a: N("麻婆豆腐、回鍋肉", "麻婆豆腐、回鍋肉"), b: N("大醬湯", "テンジャンチゲ") }
      ],
      note: N("一句話：豆瓣醬是辣的蠶豆醬，大醬是不辣的黃豆醬。", "一言で：豆板醤は辛いそら豆の味噌、テンジャンは辛くない大豆の味噌。"),
      source: "https://ja.wikipedia.org/wiki/豆板醤 ; https://ja.wikipedia.org/wiki/テンジャン",
      questions: [
        { id: "doubanjiang-doenjang-1", type: "ab", text: N("主原料是蠶豆", "主原料はそら豆"), answer: "a" },
        { id: "doubanjiang-doenjang-2", type: "ab", text: N("主原料是黃豆，幾乎不辣", "主原料は大豆で、ほとんど辛くない"), answer: "b" },
        { id: "doubanjiang-doenjang-3", type: "choice4", text: N("豆瓣醬的辣味主要來自？", "豆板醤の辛さのもとは？"),
          options: [N("辣椒", "唐辛子"), N("花椒", "花椒"), N("芥末", "わさび"), N("胡椒", "胡椒")], answer: 0 }
      ] }
  ];
  if (typeof module !== "undefined" && module.exports) module.exports = LIST;
  if (root.PriTestChieCore && root.PriTestChieCore.registerDiff) root.PriTestChieCore.registerDiff("food", LIST);
})();
