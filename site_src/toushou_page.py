"""東正小遊戲（toushou）のページを組み立てる。

ゲームロジックはすべてブラウザ側：
static/toushou_data.js（共用資料）→ static/toushou_data_*.js（各類別）→
static/toushou_core.js（規則引擎）→ static/toushou.js（UI）。
新しい類別ファイルを追加したら TOUSHOU_SCRIPTS に追記する（generate.py もこれを使う）。
"""

from __future__ import annotations

from site_src.layout import asset_url, page_shell

TOUSHOU_SCRIPTS: tuple[str, ...] = (
    # 連線模式（多裝置）用：Firebase 設定、雲端同步、QR Code（SDK 只在建立／加入房間時才載入）
    "firebase_config.js",
    "game_storage.js",
    "qrcode.js",
    "toushou_data.js",
    "toushou_data_sengoku.js",
    "toushou_data_celebrity.js",
    "toushou_data_company.js",
    "toushou_data_region.js",
    "toushou_data_food.js",
    "toushou_data_anime.js",
    "toushou_data_culture.js",
    "toushou_data_taiwan.js",
    # 擴充標的（tools/toushou_data/ext.py 產生；需在各類別檔之後）
    "toushou_data_ext.js",
    # 滿分男模式的題庫（只登錄到 MANFEN_*，不影響經典／內線）
    "toushou_data_manfen.js",
    # 滿分男 規則 2（2026-12-23）：黑天鵝卡、引擎、畫面。規則 1 的檔案留給舊存檔與共用元件
    "toushou_data_manfen2.js",
    "toushou_core.js",
    "toushou_core_manfen.js",
    "toushou_core_manfen2.js",
    "toushou_ui_manfen.js",
    "toushou_ui_manfen2.js",
    # 標的卡的朗讀按鈕與語音選單（speechSynthesis）
    "toushou_tts.js",
    # 標的卡的 3D 拍賣展示台（three.js 在第一次顯示標的卡時才載入 vendor/three.min.js）
    "toushou_3d.js",
    # 滿分男的公開演出（數字柱、目標線、角色反應）
    "toushou_3d_manfen.js",
    "toushou.js",
)

BODY = """    <div class="ts-wrap">
      <h1 class="ts-masthead"><span class="ts-masthead-rule"></span><span data-i18n="ts_title"></span><span class="ts-masthead-rule"></span></h1>
      <div id="ts-app" data-three-src="{three_src}"></div>
    </div>
"""


def build_toushou_html() -> str:
    return page_shell(
        title="Toushou",
        body=BODY.format(three_src=asset_url("../static/", "vendor/three.min.js")),
        static_prefix="../static/",
        home_href="../index.html",
        extra_scripts=TOUSHOU_SCRIPTS,
        extra_styles=("css/toushou.css",),
        extra_i18n=("i18n/toushou.js",),
    )
