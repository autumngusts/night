"""ホームページに表示するミニプロジェクトの一覧。

新しいミニプロジェクトを追加する場合は、ここにエントリを追記し、
site_src/i18n_data.py に name_key / desc_key の翻訳を追加し、
generate.py の build_pages() で出力先を登録する。
"""

from __future__ import annotations

PROJECTS = [
    {
        "id": "night",
        "href": "night/index.html",
        "name_key": "project_night_name",
        "desc_key": "project_night_desc",
    },
    {
        "id": "midnight",
        "href": "midnight/index.html",
        "name_key": "project_midnight_name",
        "desc_key": "project_midnight_desc",
    },
    {
        "id": "toushou",
        "href": "toushou/index.html",
        "name_key": "project_toushou_name",
        "desc_key": "project_toushou_desc",
    },
    {
        "id": "utau",
        "href": "utau/index.html",
        "name_key": "project_utau_name",
        "desc_key": "project_utau_desc",
    },
    {
        "id": "gousei",
        "href": "gousei/index.html",
        "name_key": "project_gousei_name",
        "desc_key": "project_gousei_desc",
    },
    {
        "id": "katana",
        "href": "katana/index.html",
        "name_key": "project_katana_name",
        "desc_key": "project_katana_desc",
    },
    {
        "id": "yellow",
        "href": "yellow/index.html",
        "name_key": "project_yellow_name",
        "desc_key": "project_yellow_desc",
    },
    {
        "id": "fist",
        "href": "fist/index.html",
        "name_key": "project_fist_name",
        "desc_key": "project_fist_desc",
    },
    {
        "id": "dejavu",
        "href": "dejavu/index.html",
        "name_key": "project_dejavu_name",
        "desc_key": "project_dejavu_desc",
    },
    {
        "id": "starv",
        "href": "starv/index.html",
        "name_key": "project_starv_name",
        "desc_key": "project_starv_desc",
    },
    {
        "id": "saigo",
        "href": "saigo/index.html",
        "name_key": "project_saigo_name",
        "desc_key": "project_saigo_desc",
    },
    {
        "id": "wanren",
        "href": "wanren/index.html",
        "name_key": "project_wanren_name",
        "desc_key": "project_wanren_desc",
    },
    {
        "id": "reiwa",
        "href": "reiwa/index.html",
        "name_key": "project_reiwa_name",
        "desc_key": "project_reiwa_desc",
    },
    {
        "id": "jikan",
        "href": "jikan/index.html",
        "name_key": "project_jikan_name",
        "desc_key": "project_jikan_desc",
    },
    {
        "id": "jomon",
        "href": "jomon/index.html",
        "name_key": "project_jomon_name",
        "desc_key": "project_jomon_desc",
    },
    {
        "id": "zombie",
        "href": "zombie/index.html",
        "name_key": "project_zombie_name",
        "desc_key": "project_zombie_desc",
    },
    {
        "id": "denshi",
        "href": "denshi/index.html",
        "name_key": "project_denshi_name",
        "desc_key": "project_denshi_desc",
    },
    {
        "id": "yukimura",
        "href": "yukimura/index.html",
        "name_key": "project_yukimura_name",
        "desc_key": "project_yukimura_desc",
    },
    {
        "id": "mahou",
        "href": "mahou/index.html",
        "name_key": "project_mahou_name",
        "desc_key": "project_mahou_desc",
    },
    {
        "id": "izakaya",
        "href": "izakaya/index.html",
        "name_key": "project_izakaya_name",
        "desc_key": "project_izakaya_desc",
    },
    {
        "id": "yoi",
        "href": "yoi/index.html",
        "name_key": "project_yoi_name",
        "desc_key": "project_yoi_desc",
    },
    {
        "id": "sennyu",
        "href": "sennyu/index.html",
        "name_key": "project_sennyu_name",
        "desc_key": "project_sennyu_desc",
    },
    {
        "id": "champ",
        "href": "champ/index.html",
        "name_key": "project_champ_name",
        "desc_key": "project_champ_desc",
    },
    {
        "id": "natsu",
        "href": "natsu/index.html",
        "name_key": "project_natsu_name",
        "desc_key": "project_natsu_desc",
    },
    {
        "id": "tour",
        "href": "tour/index.html",
        "name_key": "project_tour_name",
        "desc_key": "project_tour_desc",
    },
    {
        "id": "shutter",
        "href": "shutter/index.html",
        "name_key": "project_shutter_name",
        "desc_key": "project_shutter_desc",
    },
    {
        "id": "nest",
        "href": "nest/index.html",
        "name_key": "project_nest_name",
        "desc_key": "project_nest_desc",
    },
    {
        "id": "maou",
        "href": "maou/index.html",
        "name_key": "project_maou_name",
        "desc_key": "project_maou_desc",
    },
    {
        "id": "isle",
        "href": "isle/index.html",
        "name_key": "project_isle_name",
        "desc_key": "project_isle_desc",
    },
    {
        "id": "phone",
        "href": "phone/index.html",
        "name_key": "project_phone_name",
        "desc_key": "project_phone_desc",
    },
    {
        "id": "ennichi",
        "href": "ennichi/index.html",
        "name_key": "project_ennichi_name",
        "desc_key": "project_ennichi_desc",
        # 使用者指定 2026-11-17：先關閉入口，只顯示、不能點，要自己輸入 /ennichi 進入
        "link": False,
    },
    {
        "id": "tama",
        "href": "tama/index.html",
        "name_key": "project_tama_name",
        "desc_key": "project_tama_desc",
        # 使用者指定 2026-11-20：移到「付款」分頁，輸入密碼後才看得到、可以點
    },
    {
        "id": "kyuka",
        "href": "kyuka/index.html",
        "name_key": "project_kyuka_name",
        "desc_key": "project_kyuka_desc",
        # 使用者指定 2026-11-20：移到「付款」分頁，輸入密碼後才看得到、可以點
    },
    {
        "id": "shedan",
        "href": "shedan/index.html",
        "name_key": "project_shedan_name",
        "desc_key": "project_shedan_desc",
        # 使用者指定 2026-11-20：移到「付款」分頁，輸入密碼後才看得到、可以點
    },
    {
        "id": "atelier",
        "href": "atelier/index.html",
        "name_key": "project_atelier_name",
        "desc_key": "project_atelier_desc",
        # 使用者指定 2026-11-20：移到「付款」分頁，輸入密碼後才看得到、可以點
    },
    {
        "id": "inusnow",
        "href": "inusnow/index.html",
        "name_key": "project_inusnow_name",
        "desc_key": "project_inusnow_desc",
        # 使用者指定 2026-11-20：新遊戲放「付款」分頁
    },
    {
        "id": "yakushi",
        "href": "yakushi/index.html",
        "name_key": "project_yakushi_name",
        "desc_key": "project_yakushi_desc",
        # 使用者指定 2026-11-24：放「付款」分頁；2026-12-30 移到「1.5j」
    },
    {
        "id": "chie",
        "href": "chie/index.html",
        "name_key": "project_chie_name",
        "desc_key": "project_chie_desc",
        # 使用者指定 2026-12-02：放新分頁「1.5j」
    },
]

# 首頁的分類標籤（使用者指定 2026-11-13）：一開始不顯示任何遊戲，按下標籤才依此順序列出。
# label 為固定文字；label_key 為 i18n 鍵。
PROJECT_TABS = [
    {"id": "night", "label": "night", "projects": ("night", "midnight")},
    {"id": "v1_0", "label": "v1.0", "projects": ("toushou", "saigo", "dejavu", "katana", "gousei", "yellow", "mahou")},
    {"id": "v1_0j", "label": "v1.0j", "projects": ("utau",)},
    {"id": "v1_5", "label": "v1.5", "projects": ("yukimura", "reiwa", "jomon", "starv", "wanren", "jikan", "denshi")},
    # 使用者指定 2026-12-30：少女藥師（yakushi）從「付款」移到 1.5j
    {"id": "v1_5j", "label": "1.5j", "projects": ("chie", "yakushi")},
    {"id": "v2_0", "label": "v2.0", "projects": ("sennyu", "ennichi")},
    {"id": "test", "label_key": "home_tab_test", "projects": ("izakaya", "yoi", "champ")},
    # 使用者指定 2026-11-20：11-12 之後新完成的遊戲放「付款」分頁，輸入 nightnight 才顯示（遊戲頁本身也會要求，見 layout.page_shell(paid=True)）
    {"id": "pay", "label_key": "home_tab_pay", "paid": True, "projects": ("tama", "kyuka", "shedan", "atelier", "inusnow")},
    # 使用者指定 2026-12-30：簡介寫「【18 禁】」的遊戲集中到「秘密」分頁，同樣輸入 nightnight 才顯示（解鎖狀態與付款分頁共用）
    {"id": "secret", "label_key": "home_tab_secret", "paid": True, "prompt_key": "home_secret_prompt",
     "projects": ("tour", "shutter", "nest", "maou", "isle", "phone", "natsu")},
    {"id": "abandoned", "label_key": "home_tab_abandoned", "projects": ("fist", "zombie")},
]
