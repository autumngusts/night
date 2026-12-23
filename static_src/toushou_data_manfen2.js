// 東正小遊戲（toushou）滿分男 規則 2 的黑天鵝卡。只放資料，規則在 toushou_core_manfen2.js。
// 規則依據：docs/superpowers/specs/2026-12-23-toushou-manfen-v2-design.md §4.4
// group：avg（改平均）／info（改情報）／settle（改結算）／calm。needs：需要開啟的擴張（null＝都能用）
// 文字裡的 {max} {mid} {big} {step} {c1} {c2} 由 toushou_ui_manfen2.js 的 nums() 依分制代入
(function () {
  "use strict";
  var D = window.PriTestToushouData;
  function W(id, group, needs, jaName, zhName, enName, ja, zh, en) {
    return { id: id, group: group, needs: needs, name: { ja: jaName, zh: zhName, en: enName }, text: { ja: ja, zh: zh, en: en } };
  }
  D.MANFEN2_SWAN_CARDS = [
    W("circuit", "avg", null, "サーキットブレーカー", "熔斷", "Circuit breaker",
      "一番高い人と一番低い人の票を除く（有効票が3人未満なら効果なし）", "去掉最高和最低各一人的票（有效票不足 3 人時無效）",
      "Drop the highest and lowest voter (no effect with fewer than 3 votes)"),
    W("hype", "avg", null, "テーマ株騒動", "題材炒作", "Hype",
      "一番高い数字を選んだ人は2票分", "選最高數字的人算 2 票", "Whoever picked the highest number counts as 2 votes"),
    W("panic", "avg", null, "パニック売り", "恐慌拋售", "Panic selling",
      "一番低い数字を選んだ人は2票分", "選最低數字的人算 2 票", "Whoever picked the lowest number counts as 2 votes"),
    W("fomo", "avg", null, "個人投資家の熱狂", "散戶狂熱", "FOMO",
      "{big}以上の数字はそれぞれ＋{step}（最大{max}）", "選 {big} 以上的數字各加 {step}（最高 {max}）", "Every number of {big} or more gains {step} (max {max})"),
    W("lull", "avg", null, "閑散相場", "量縮盤整", "Quiet market",
      "すべての数字が{mid}に半分近づく", "每個數字往 {mid} 靠近一半", "Every number moves halfway toward {mid}"),
    W("exhausted", "avg", null, "材料出尽くし", "利多出盡", "Priced in",
      "平均の代わりに中央値を使う", "用中位數取代平均", "Use the median instead of the average"),
    W("rumor", "avg", null, "デマ発覚", "謠言破滅", "Rumour busted",
      "公開時にランダムで1人の票が無効", "公開時隨機一人的票作廢", "One random vote is voided at the reveal"),
    W("whale", "avg", "chips", "大口参入", "主力進場", "Whale",
      "賭け金が一番多い評価者は2票分", "押注最多的評分者算 2 票", "The rater with the biggest bet counts as 2 votes"),
    W("trial", "info", "guess", "公開裁判", "全民公審", "Public trial",
      "全員が選んだ後、目標の数字の範囲（低・中・高）を公開", "大家選完後，公開目標數字落在低、中、高哪一段",
      "After everyone picks, the goal's range (low, middle or high) is shown"),
    W("gag", "info", "mind", "箝口令", "封口令", "Gag order",
      "この題では説明禁止", "本題禁止公開解釋", "No explaining your number this round"),
    W("extra", "info", "mind", "臨時株主総会", "股東臨時會", "Emergency meeting",
      "公開要求の最低額が半分", "要求亮牌的開價下限減半", "The minimum offer for a reveal is halved"),
    W("reverse", "info", "mind", "逆順発言", "逆序發言", "Reverse order",
      "チップが一番少ない評価者は無料で強制公開", "籌碼最少的評分者免費強制亮牌", "The rater with the fewest chips must reveal for free"),
    W("cancel", "settle", "guess", "取引取消", "交易取消", "Trade cancelled",
      "平均が{c1}〜{c2}なら得点なし。チップは全額返却", "平均在 {c1}～{c2} 時本題不計分，籌碼全數退回",
      "If the average is {c1}–{c2}, nobody scores and all chips are returned"),
    W("upset", "settle", "guess", "大番狂わせ", "爆冷門", "Upset",
      "一番外した人が一番正確だったことになる", "猜得最不準的人算最準", "The worst guess counts as the best"),
    W("bailout", "settle", "guess", "救済資金", "紓困加碼", "Bailout",
      "得点は2倍。チップの場合は銀行が賭け金総額の50%を賞金に追加", "分數加倍；籌碼模式由銀行加碼總押注的 50% 進獎池",
      "Points are doubled; with chips, the bank adds 50% of all bets to the prize pool"),
    W("calm", "calm", null, "平穏", "平靜", "Calm", "何も起きない", "沒有事件", "Nothing happens")
  ];
})();
