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
)

CHIE_ZH: dict[str, str] = {k: zh for k, zh, _ja, _en in _ROWS}
CHIE_JA: dict[str, str] = {k: ja for k, _zh, ja, _en in _ROWS}
CHIE_EN: dict[str, str] = {k: en for k, _zh, _ja, en in _ROWS}

CHIE_PROJECT: dict[str, dict[str, str]] = {
    "zh": {"project_chie_name": "生活智慧王", "project_chie_desc": "豆瓣醬和大醬差在哪？這個放得進去嗎？2〜6 人同樂的生活常識派對問答"},
    "ja": {"project_chie_name": "暮らしの知恵王", "project_chie_desc": "似たもの同士の違いは？あれはこれに入る？2〜6 人で遊ぶ生活の知恵パーティークイズ"},
    "en": {"project_chie_name": "Life Wisdom King", "project_chie_desc": "Spot the difference and guess what fits — a party quiz for 2–6 players"},
}
