"""生活智慧王（chie）的頁面。規則依據 docs/chie_game_design.md。

派對問答：2〜6 人同一台裝置秘密作答、一起揭曉。玩法「差在哪裡」與「尺寸感」。
載入順序：chie_core.js（規則與 registry）→ chie_data_*.js（題庫）→ chie.js（畫面、存檔）。
2026-12-02 依使用者需求新增；放首頁「1.5j」分頁。
"""

from __future__ import annotations

from site_src.layout import page_shell

CHIE_SCRIPTS: tuple[str, ...] = (
    "chie_core.js",
    "chie_data_diff_food.js",
    "chie_data_diff_daily.js",
    "chie_data_diff_nature.js",
    "chie_data_diff_jaword.js",
    "chie_data_diff_zhword.js",
    "chie_data_size.js",
    "chie.js",
)


def build_chie_html() -> str:
    body = """    <div id="ce-app">
      <noscript>這個遊戲需要 JavaScript。</noscript>
    </div>
"""
    return page_shell(
        title="生活智慧王",
        body=body,
        static_prefix="../static/",
        home_href="../index.html",
        extra_scripts=CHIE_SCRIPTS,
        extra_styles=("css/chie.css",),
        extra_i18n=("i18n/chie.js",),
    )
