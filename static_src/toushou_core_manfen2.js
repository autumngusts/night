// 東正小遊戲（toushou）滿分男 規則 2 引擎。純邏輯，不碰 DOM。
// toushou_core_manfen.js 在 config.rules === 2 時轉交到這裡；沒有 rules 的舊存檔仍走規則 1。
// 規則依據：docs/superpowers/specs/2026-12-23-toushou-manfen-v2-design.md
// 平均、預測、目標比較一律用 ×10 整數；門檻以 unit＝scale / 10 換算（10 分制 scale＝10，選 1～9；100 分制 scale＝100，選 1～99）。
(function () {
  "use strict";

  var D = window.PriTestToushouData;
  var Core = window.PriTestToushouCore;
  var M1 = window.PriTestToushouManfen;
  var I = Core._internal;
  var clone = I.clone;
  var isInt = I.isInt;
  var rand = I.rand;
  var playerById = I.playerById;

  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // ---------------- 設定 ----------------

  // 前提：心理戰 → 籌碼押注 → 猜平均
  function normalizeExt(ext) {
    ext = ext || {};
    var mind = !!ext.mind;
    var chips = mind || !!ext.chips;
    return { guess: chips || !!ext.guess, chips: chips, mind: mind, wind: !!ext.wind, swan: !!ext.swan };
  }

  // 只有 1 位評分者時，平均就是他自己的數字，猜平均沒有意義
  function setupError(ext, playerCount) {
    return normalizeExt(ext).guess && playerCount < 3 ? "ts_m2_err_players" : null;
  }

  function unit(s) { return s.config.scale / 10; }

  function swanById(id) {
    for (var i = 0; i < D.MANFEN2_SWAN_CARDS.length; i++) if (D.MANFEN2_SWAN_CARDS[i].id === id) return D.MANFEN2_SWAN_CARDS[i];
    return null;
  }

  function swanUsable(card, ext) { return !card.needs || !!ext[card.needs]; }

  function swanDeckIds(ext) {
    var ids = D.MANFEN2_SWAN_CARDS.filter(function (c) { return c.id !== "calm" && swanUsable(c, ext); })
      .map(function (c) { return c.id; });
    var calm = Math.max(2, Math.round(ids.length / 3));
    for (var i = 0; i < calm; i++) ids.push("calm");
    return ids;
  }

  function newGame(config) {
    var ext = normalizeExt(config.ext);
    // 玩家、標的、手牌的建立沿用規則 1；黑天鵝牌堆自己建
    var s = M1._internal.newGame({ players: config.players, targets: config.targets, seed: config.seed,
      minBet: config.minBet || 1, windEnabled: ext.wind, blackSwanEnabled: false });
    s.config.rules = 2;
    s.config.scale = config.scale === 100 ? 100 : 10;
    s.config.ext = ext;
    s.config.blackSwanEnabled = ext.swan;
    s.players.forEach(function (p) { p.points = 0; });
    if (ext.swan) s.mfSwanDeck = I.shuffle(s, swanDeckIds(ext));
    return s;
  }

  // ---------------- 爆料 ----------------

  function startExpose(s) {
    s.current = {
      blamerId: M1.blamerFor(s, s.targetIndex),
      goal: 1 + Math.floor(rand(s) * (s.config.scale - 1)),
      flaw: null, event: null, windCard: null, windHolder: null,
      ratings: {}, revealed: {}, requests: [], pendingRequest: null, mindPaid: {}, mindPot: 0,
      bettors: [], bets: {}, pot: 0, news: []
    };
    s.phase = "mf_expose";
  }

  function expose(s, a) {
    M1._internal.playFlaw(s, a);
    var c = s.current;
    if (s.config.ext.swan) {
      if (!s.mfSwanDeck.length) s.mfSwanDeck = I.shuffle(s, swanDeckIds(s.config.ext));
      c.event = s.mfSwanDeck.pop();
    }
    if (s.config.ext.wind) {
      if (!s.windDeck.length) s.windDeck = I.buildWindDeck(s);
      c.windCard = s.windDeck.pop();
      var raters = raterIds(s);
      if (c.windCard !== "neutral") c.windHolder = raters[Math.floor(rand(s) * raters.length)];
    }
    s.phase = "mf_rate";
  }

  // ---------------- 選數字 ----------------

  function raterIds(s) {
    return s.players.filter(function (p) { return p.id !== s.current.blamerId; }).map(function (p) { return p.id; });
  }

  function ratings(s) {
    var out = [];
    for (var v = 1; v < s.config.scale; v++) out.push(v);
    return out;
  }

  function allowedRatings(s, pid) {
    var c = s.current;
    var u = unit(s);
    return ratings(s).filter(function (v) {
      if (!c || c.windHolder !== pid) return true;
      return c.windCard === "up" ? v >= 6 * u : v <= 4 * u;
    });
  }

  function pendingRaters(s) {
    if (s.phase !== "mf_rate" || !s.current) return [];
    return raterIds(s).filter(function (id) { return !has(s.current.ratings, id); });
  }

  function rateError(s, pid, value) {
    if (pendingRaters(s).indexOf(pid) < 0) return "ts_err_not_your_turn";
    if (allowedRatings(s, pid).indexOf(value) < 0) return "ts_err_mf_rating";
    return null;
  }

  function rate(s, a) {
    var err = rateError(s, a.playerId, a.value);
    if (err) throw new Error(err);
    s.current.ratings[a.playerId] = a.value;
    if (pendingRaters(s).length) return;
    var ext = s.config.ext;
    if (ext.mind) enterMind(s);
    else if (ext.guess) startGuess(s);
    else settle(s);
  }

  // 全民公審：大家選完之後才公開目標數字落在哪一段
  function goalZone(s) {
    var c = s.current;
    if (!c || c.event !== "trial" || (s.phase !== "mf_mind" && s.phase !== "bet")) return null;
    var third = Math.ceil((s.config.scale - 1) / 3);
    var k = Math.floor((c.goal - 1) / third);
    return { from: k * third + 1, to: (k + 1) * third };
  }

  // ---------------- 心理戰（流程沿用規則 1，爆料者沒有數字可以亮） ----------------

  function enterMind(s) {
    var c = s.current;
    s.phase = "mf_mind";
    if (c.event !== "reverse") return;
    var poorest = null;
    raterIds(s).forEach(function (id) {
      if (poorest === null || playerById(s, id).chips < playerById(s, poorest).chips) poorest = id;
    });
    c.revealed[poorest] = "forced";
  }

  function request(s, a) {
    if (s.current && a.to === s.current.blamerId) throw new Error("ts_m2_err_ask_blamer");
    M1._internal.request(s, a);
  }

  // ---------------- 猜平均／押注 ----------------

  function startGuess(s) {
    var c = s.current;
    if (c.pendingRequest) throw new Error("ts_err_mf_pending_open");
    if (s.config.ext.chips) {
      c.bettors = s.players.filter(function (p) { return p.chips > 0; }).map(function (p) { return p.id; });
      if (c.bettors.length < 2) { settle(s); return; }
    } else {
      c.bettors = raterIds(s);
    }
    s.phase = "bet";
  }

  function pendingGuessers(s) { return Core.pendingBettors(s); }

  function guessRange(s) { return { min: 10, max: (s.config.scale - 1) * 10 }; }

  function guessError(s, pid, amount, predict) {
    if (pendingGuessers(s).indexOf(pid) < 0) return "ts_err_not_your_turn";
    var r = guessRange(s);
    if (!isInt(predict) || predict < r.min || predict > r.max) return "ts_err_mf_predict_range";
    return s.config.ext.chips ? Core.betError(s, pid, amount, predict) : null;
  }

  function placeGuess(s, a) {
    var c = s.current;
    // 爆料者知道目標數字：預測固定為目標數字，只決定押多少
    var predict = a.playerId === c.blamerId ? c.goal * 10 : a.predict;
    var err = guessError(s, a.playerId, a.amount, predict);
    if (err) throw new Error(err);
    var p = playerById(s, a.playerId);
    var amount = s.config.ext.chips ? a.amount : 0;
    c.bets[a.playerId] = { amount: amount, predict: predict, chipsBefore: p.chips };
    p.chips -= amount;
    c.pot += amount;
    if (!pendingGuessers(s).length) settle(s);
  }

  // ---------------- 全場平均（spec §4.2；A 類順序：作廢 → 改數字 → 加票 → 去極值 → 平均或中位數） ----------------

  function round(sum, w) { return w ? Math.floor((2 * sum + w) / (2 * w)) : 0; }

  function tally(s) {
    var c = s.current;
    var ev = c.event;
    var u = unit(s);
    var rows = raterIds(s).filter(function (id) { return has(c.ratings, id); }).map(function (id) {
      return { playerId: id, rating: c.ratings[id], value: c.ratings[id] * 10, weight: 1, voided: false, removed: false };
    });
    if (ev === "rumor" && rows.length > 1) rows[Math.floor(rand(s) * rows.length)].voided = true;
    rows.forEach(function (r) {
      if (ev === "fomo" && r.rating >= 7 * u) r.value = Math.min((s.config.scale - 1) * 10, r.value + 10 * u);
      if (ev === "lull") r.value = 50 * u + (r.value - 50 * u) / 2;
    });
    var live = rows.filter(function (r) { return !r.voided; });
    var values = live.map(function (r) { return r.value; });
    var hi = Math.max.apply(null, values);
    var lo = Math.min.apply(null, values);
    var maxBet = 0;
    rows.forEach(function (r) { if (c.bets[r.playerId]) maxBet = Math.max(maxBet, c.bets[r.playerId].amount); });
    live.forEach(function (r) {
      if (c.windHolder === r.playerId) r.weight += 1;
      if (ev === "hype" && r.value === hi) r.weight += 1;
      if (ev === "panic" && r.value === lo) r.weight += 1;
      if (ev === "whale" && maxBet > 0 && c.bets[r.playerId] && c.bets[r.playerId].amount === maxBet) r.weight += 1;
    });
    if (ev === "circuit" && live.length >= 3) {
      var top = live.filter(function (r) { return r.value === hi; })[0];
      var bottom = live.filter(function (r) { return r.value === lo && r !== top; })[0]; // 全部同分時取下一位
      top.removed = true;
      bottom.removed = true;
      live = live.filter(function (r) { return !r.removed; });
    }
    if (ev === "exhausted") {
      var list = [];
      live.forEach(function (r) { for (var k = 0; k < r.weight; k++) list.push(r.value); });
      list.sort(function (a, b) { return a - b; });
      var m = list.length;
      return { rows: rows, median: true, avg10: m % 2 ? list[(m - 1) / 2] : round(list[m / 2 - 1] + list[m / 2], 2) };
    }
    var sum = 0;
    var w = 0;
    live.forEach(function (r) { sum += r.value * r.weight; w += r.weight; });
    return { rows: rows, median: false, avg10: round(sum, w) };
  }

  // ---------------- 計分 ----------------

  // 每差 1 分扣 20%
  function achievement(s, avg10, goal10) {
    return Math.max(0, Math.round(100 - Math.abs(avg10 - goal10) * 2 / unit(s)));
  }

  // 誤差 0.5／1.0／2.0 以內 → 3／2／1 分
  function pointsFor(s, diff10) {
    var u = unit(s);
    return diff10 <= 5 * u ? 3 : (diff10 <= 10 * u ? 2 : (diff10 <= 20 * u ? 1 : 0));
  }

  // 籌碼對決（spec §4.3）：和每位對手各比一次，準的人贏「較小押注 ÷ 對手數」。總和為 0。
  function duel(bets, ids, avg10, reverse) {
    var d = ids.length - 1;
    var net = {};
    var raw = {};
    var ranks = {};
    function miss(id) { return Math.abs(bets[id].predict - avg10) * (reverse ? -1 : 1); }
    ids.forEach(function (id) {
      ranks[id] = 1;
      raw[id] = 0;
      ids.forEach(function (o) {
        if (miss(o) < miss(id)) ranks[id] += 1;
        if (miss(o) !== miss(id)) raw[id] += Math.min(bets[id].amount, bets[o].amount) * (miss(id) < miss(o) ? 1 : -1);
      });
    });
    // 輸家無條件進位（|raw| ≤ d × 押注額，所以不會超過押注額），贏家無條件捨去，差額先補給被捨去最多的贏家
    var left = 0;
    ids.forEach(function (id) {
      net[id] = raw[id] > 0 ? Math.floor(raw[id] / d) : (raw[id] < 0 ? -Math.ceil(-raw[id] / d) : 0);
      left -= net[id];
    });
    var winners = ids.filter(function (id) { return raw[id] > 0; })
      .sort(function (a, b) { return raw[b] % d - raw[a] % d || ranks[a] - ranks[b] || ids.indexOf(a) - ids.indexOf(b); });
    for (var i = 0; left > 0; i++, left--) net[winners[i % winners.length]] += 1;
    return { net: net, ranks: ranks };
  }

  // 獎池依準度名次分（60／30／10 等）：每人以同額參加既有的 settleTarget，沿用並列與零頭規則
  function splitPrize(bets, ids, avg10, reverse, pot) {
    if (!pot) return {};
    var even = {};
    ids.forEach(function (id) { even[id] = { amount: 1, predict: bets[id].predict }; });
    return I.settleTarget(even, avg10, ids, { reverse: reverse, bonus: pot - ids.length }).payouts;
  }

  function settle(s) {
    var c = s.current;
    var ext = s.config.ext;
    var u = unit(s);
    var target = s.targets[s.targetIndex];
    var tl = tally(s);
    var goal10 = c.goal * 10;
    var reverse = c.event === "upset";
    var cancelled = c.event === "cancel" && tl.avg10 >= 45 * u && tl.avg10 <= 55 * u;
    var e = {
      mode: "manfen", rules: 2,
      targetId: target.id, category: target.category, name: target.name, tags: target.tags, summary: target.summary,
      blamerId: c.blamerId, goal: c.goal, flaw: c.flaw, event: c.event, windCard: c.windCard, windHolder: c.windHolder,
      ratings: c.ratings, revealed: c.revealed, requests: c.requests, mindPaid: c.mindPaid, mindPot: c.mindPot, bets: c.bets,
      tally: tl.rows, median: tl.median, avg10: tl.avg10, pct: achievement(s, tl.avg10, goal10),
      cancelled: cancelled, refunded: false, bonus: 0, points: {}, duel: {}, prize: {}, ranks: {}, news: []
    };
    if (ext.chips) settleChips(s, e, reverse);
    else if (ext.guess) {
      s.players.forEach(function (p) {
        var predict = p.id === c.blamerId ? goal10 : c.bets[p.id].predict;
        var pt = pointsFor(s, Math.abs(predict - tl.avg10));
        if (reverse) pt = 3 - pt;
        if (c.event === "bailout") pt *= 2;
        if (cancelled) pt = 0;
        e.points[p.id] = pt;
        p.points += pt;
      });
    }
    s.history.push(e);
    s.lastSettlement = clone(e);
    s.phase = "settle";
  }

  function settleChips(s, e, reverse) {
    var ids = s.players.map(function (p) { return p.id; }).filter(function (id) { return e.bets[id]; });
    ids.forEach(function (id) { playerById(s, id).chips += e.bets[id].amount; }); // 先退回押注，再加減結果
    if (e.cancelled || ids.length < 2) {
      Object.keys(e.mindPaid).forEach(function (id) { playerById(s, id).chips += e.mindPaid[id]; });
      e.refunded = true;
      return;
    }
    var betSum = 0;
    ids.forEach(function (id) { betSum += e.bets[id].amount; });
    if (e.event === "bailout") e.bonus = Math.floor(betSum / 2);
    var r = duel(e.bets, ids, e.avg10, reverse);
    e.duel = r.net;
    e.ranks = r.ranks;
    e.prize = splitPrize(e.bets, ids, e.avg10, reverse, e.mindPot + e.bonus);
    ids.forEach(function (id) { playerById(s, id).chips += e.duel[id] + (e.prize[id] || 0); });
  }

  // 籌碼模式只剩不到 2 人有籌碼時已經分出勝負，不再繼續出題
  function decided(s) {
    return s.config.ext.chips && s.players.filter(function (p) { return p.chips > 0; }).length < 2;
  }

  function nextTarget(s) {
    I.nextTarget(s);
    if (decided(s)) s.phase = "final";
  }

  // ---------------- 整局結算 ----------------

  // 基礎版沒有個人名次，回傳 null
  function standings(s) {
    var ext = s.config.ext;
    if (!ext.guess) return null;
    var list = s.players.map(function (p) { return { playerId: p.id, name: p.name, score: ext.chips ? p.chips : p.points }; })
      .sort(function (a, b) { return b.score - a.score; });
    list.forEach(function (r, i) { r.rank = i && list[i - 1].score === r.score ? list[i - 1].rank : i + 1; });
    return list;
  }

  function summary(s) {
    var n = s.history.length;
    var acc = {};
    s.players.forEach(function (p) { acc[p.id] = { sum: 0, miss: 0, n: 0, pct: 0, k: 0 }; });
    var team = 0;
    s.history.forEach(function (h) {
      team += h.pct;
      acc[h.blamerId].pct += h.pct;
      acc[h.blamerId].k += 1;
      Object.keys(h.ratings).forEach(function (id) {
        acc[id].sum += h.ratings[id];
        acc[id].miss += Math.abs(h.ratings[id] * 10 - h.avg10);
        acc[id].n += 1;
      });
    });
    // 平均值最大（dir＝1）或最小（dir＝-1）的玩家；同分並列
    function best(total, count, dir) {
      var top = null;
      var ids = [];
      s.players.forEach(function (p) {
        var a = acc[p.id];
        if (!a[count]) return;
        var v = dir * a[total] / a[count];
        if (top === null || v > top + 1e-9) { top = v; ids = [p.id]; }
        else if (Math.abs(v - top) <= 1e-9) ids.push(p.id);
      });
      return ids;
    }
    return {
      teamPct: n ? Math.round(team / n) : 0,
      blamers: s.players.filter(function (p) { return acc[p.id].k; }).map(function (p) {
        return { playerId: p.id, pct: Math.round(acc[p.id].pct / acc[p.id].k), rounds: acc[p.id].k };
      }),
      titles: { lenient: best("sum", "n", 1), strict: best("sum", "n", -1), close: best("miss", "n", -1), blamer: best("pct", "k", 1) }
    };
  }

  // ---------------- reducer 入口 ----------------

  function apply(s, a) {
    function need(phase) { if (s.phase !== phase) throw new Error("ts_err_phase"); }
    switch (a.type) {
      case "startBetting": need("reveal_target"); startExpose(s); break;
      case "mfExpose": need("mf_expose"); expose(s, a); break;
      case "mfRate": need("mf_rate"); rate(s, a); break;
      case "mfRequest": need("mf_mind"); request(s, a); break;
      case "mfRespond": need("mf_mind"); M1._internal.respond(s, a); break;
      case "mfRaise": need("mf_mind"); M1._internal.raise(s, a); break;
      case "mfDrop": need("mf_mind"); M1._internal.drop(s, a); break;
      case "mfEndMind": need("mf_mind"); startGuess(s); break;
      case "placeBet": need("bet"); placeGuess(s, a); break;
      case "nextTarget": need("settle"); nextTarget(s); break;
      default: throw new Error("ts_err_phase");
    }
  }

  window.PriTestToushouManfen2 = {
    normalizeExt: normalizeExt,
    setupError: setupError,
    newGame: newGame,
    apply: apply,
    ratings: ratings,
    allowedRatings: allowedRatings,
    pendingRaters: pendingRaters,
    rateError: rateError,
    guessRange: guessRange,
    pendingGuessers: pendingGuessers,
    guessError: guessError,
    goalZone: goalZone,
    decided: decided,
    achievement: achievement,
    pointsFor: pointsFor,
    duel: duel,
    swanById: swanById,
    swanUsable: swanUsable,
    swanDeckIds: swanDeckIds,
    standings: standings,
    summary: summary
  };
})();
