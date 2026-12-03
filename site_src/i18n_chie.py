"""生活智慧王（chie）的 UI 字串（zh／ja／en）。
由 i18n_data.py 合併；generate.py 依 ce_ 前綴輸出成 static/i18n/chie.js。
題目文字放在 static_src/chie_data_*.js。"""

from __future__ import annotations

# (鍵, zh, ja, en)
_ROWS: tuple[tuple[str, str, str, str], ...] = (
    ("ce_title", "生活智慧王", "暮らしの知恵王", "Life Wisdom King"),
    ("ce_players", "玩家", "プレイヤー", "Players"),
    ("ce_player_default", "玩家 {n}", "プレイヤー {n}", "Player {n}"),
    ("ce_add_player", "＋ 新增玩家", "＋ プレイヤー追加", "+ Add player"),
    ("ce_remove", "移除", "削除", "Remove"),
    ("ce_mode", "玩法", "遊び方", "Mode"),
    ("ce_mode_diff", "差在哪裡", "どこが違う？", "What's the difference?"),
    ("ce_mode_size", "尺寸感", "サイズ感", "Size sense"),
    ("ce_mode_mix", "混合", "ミックス", "Mix"),
    ("ce_count", "題數", "問題数", "Questions"),
    ("ce_cats", "類別", "ジャンル", "Categories"),
    ("ce_cat_food", "食材・調味料", "食材・調味料", "Food & seasoning"),
    ("ce_cat_daily", "生活用品・家事", "日用品・家事", "Household"),
    ("ce_cat_nature", "動植物", "動植物", "Nature"),
    ("ce_cat_jaword", "日文詞語", "日本語のことば", "Japanese words"),
    ("ce_cat_zhword", "中文易混詞", "中国語の似た言葉", "Chinese words"),
    ("ce_start", "開始", "スタート", "Start"),
    ("ce_short", "題庫只夠出 {n} 題", "出せる問題は {n} 問です", "Only {n} questions available"),
    ("ce_need_cat", "請至少選一個類別", "ジャンルを 1 つ以上選んでください", "Pick at least one category"),
    ("ce_q_of", "第 {i}／{n} 題", "第 {i}／{n} 問", "Q {i}/{n}"),
    ("ce_begin_answer", "開始作答", "回答スタート", "Start answering"),
    ("ce_pass_to", "請把裝置交給 {name}", "{name} さんに渡してください", "Pass the device to {name}"),
    ("ce_my_turn", "我是 {name}，開始作答", "{name} です、回答する", "I'm {name}, answer"),
    ("ce_q_ab", "這是在說哪一個？", "どっちのこと？", "Which one is it?"),
    ("ce_verb_in", "放得進去嗎？", "入る？", "Does it fit inside?"),
    ("ce_verb_through", "通得過嗎？", "通る？", "Does it pass through?"),
    ("ce_verb_can", "做得到嗎？", "できる？", "Can it be done?"),
    ("ce_yes_in", "放得進去", "入る", "Fits"),
    ("ce_no_in", "放不進去", "入らない", "Doesn't fit"),
    ("ce_yes_through", "通得過", "通る", "Passes"),
    ("ce_no_through", "通不過", "通らない", "Doesn't pass"),
    ("ce_yes_can", "做得到", "できる", "Yes"),
    ("ce_no_can", "做不到", "できない", "No"),
    ("ce_quit_confirm", "確定結束這局？分數不會保留。", "このゲームを終了しますか？得点は残りません。", "Quit this game? Scores will be lost."),
    ("ce_answer", "正解", "正解", "Answer"),
    ("ce_all_wrong", "全滅！", "全滅！", "Nobody got it!"),
    ("ce_solo", "唯一答對！", "ひとりだけ正解！", "Only one got it!"),
    ("ce_pts", "+{n}", "+{n}", "+{n}"),
    ("ce_next", "下一題", "次の問題", "Next"),
    ("ce_to_result", "看結果", "結果を見る", "Results"),
    ("ce_result", "結果", "結果", "Results"),
    ("ce_rank", "第 {n} 名", "{n} 位", "#{n}"),
    ("ce_score", "{n} 分", "{n} 点", "{n} pts"),
    ("ce_title_wordsmith", "語感達人", "言葉の達人", "Wordsmith"),
    ("ce_title_ruler", "量尺之眼", "物差しの目", "Eye for size"),
    ("ce_title_lone", "孤高的智者", "孤高の賢者", "Lone sage"),
    ("ce_again", "再玩一次", "もう一度遊ぶ", "Play again"),
    ("ce_quit", "結束這局", "このゲームをやめる", "Quit game"),
    ("ce_calc_ok", "{item} {a}mm ≤ {box} {b}mm → {r}", "{item} {a}mm ≤ {box} {b}mm → {r}", "{item} {a}mm ≤ {box} {b}mm → {r}"),
    ("ce_calc_ng", "{item} {a}mm ＞ {box} {b}mm → {r}", "{item} {a}mm ＞ {box} {b}mm → {r}", "{item} {a}mm > {box} {b}mm → {r}"),
    ("ce_tested", "實測結果：{r}", "実測結果：{r}", "Tested: {r}"),
    ("ce_source", "出處", "出典", "Source"),
    ("ce_not_to_scale", "非等比例", "縮尺は正確ではありません", "Not to scale"),
    ("ce_view_front", "正面（最長的兩邊）", "正面（大きい 2 辺）", "Front (two longest sides)"),
    ("ce_view_side", "側面（含厚度）", "側面（厚みを含む）", "Side (with thickness)"),
)

CHIE_ZH: dict[str, str] = {k: zh for k, zh, _ja, _en in _ROWS}
CHIE_JA: dict[str, str] = {k: ja for k, _zh, ja, _en in _ROWS}
CHIE_EN: dict[str, str] = {k: en for k, _zh, _ja, en in _ROWS}

CHIE_PROJECT: dict[str, dict[str, str]] = {
    "zh": {"project_chie_name": "生活智慧王", "project_chie_desc": "豆瓣醬和大醬差在哪？這個放得進去嗎？2〜6 人同樂的生活常識派對問答"},
    "ja": {"project_chie_name": "暮らしの知恵王", "project_chie_desc": "似たもの同士の違いは？あれはこれに入る？2〜6 人で遊ぶ生活の知恵パーティークイズ"},
    "en": {"project_chie_name": "Life Wisdom King", "project_chie_desc": "Spot the difference and guess what fits — a party quiz for 2–6 players"},
}
