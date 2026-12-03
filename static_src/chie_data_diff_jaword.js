// 生活智慧王（chie）：玩法 1 題庫「日文詞語」。格式見 docs/chie_game_design.md §2；出處寫在 source。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  function N(zh, ja) { return { zh: zh, ja: ja }; }
  var LIST = [
    { id: "wakuwaku-ukiuki",
      a: { emoji: "💓", name: N("わくわく", "わくわく") },
      b: { emoji: "🎈", name: N("うきうき", "うきうき") },
      table: [
        { label: N("核心意思", "中心の意味"), a: N("對「接下來會發生的事」期待得心跳加速", "これから起こることへの期待で胸が躍る"), b: N("快樂得心情輕飄飄，連舉止都看得出來", "楽しくて心が浮き立ち、様子にも表れる") },
        { label: N("重點", "ポイント"), a: N("期待感、緊張感（心裡）", "期待・高揚（内面）"), b: N("輕快、雀躍（外顯）", "軽やかさ・浮かれ（外面にも）") },
        { kind: "example", label: N("例句", "例文"), a: N("明日の遠足が楽しみでわくわくする（明天要遠足，期待得心跳加速）", "明日の遠足が楽しみでわくわくする"), b: N("給料日なのでうきうきと買い物に出かけた（發薪日，雀躍地出門購物）", "給料日なのでうきうきと買い物に出かけた") }
      ],
      source: "大辞林 第四版「わくわく」「うきうき」；NHK 放送文化研究所「ことば Q&A」",
      questions: [
        { id: "wakuwaku-ukiuki-1", type: "ab", text: N("重點在對「接下來的事」的期待，心跳加速", "「これから起こること」への期待で胸が高鳴る"), answer: "a" },
        { id: "wakuwaku-ukiuki-2", type: "ab", text: N("心情輕快雀躍，連腳步、舉止都看得出來", "心が軽く浮き立ち、足取りや様子にも表れる"), answer: "b" }
      ] }
  ];
  if (typeof module !== "undefined" && module.exports) module.exports = LIST;
  if (root.PriTestChieCore && root.PriTestChieCore.registerDiff) root.PriTestChieCore.registerDiff("jaword", LIST);
})();
