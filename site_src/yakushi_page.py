"""少女藥師的獨語（yakushi）的頁面。規則依據 docs/yakushi_game_design.md。

架空中華後宮的推理冒險：調查 → 鑑定 → 試藥／調藥 → 推理板 → 指認。
載入順序：yakushi_herbs.js（registry）→ yakushi_herbs_*.js（6 類藥材、藥性與用途 basics）→ yakushi_herb_notes.js（卯卯的手記）→ yakushi_herb_art.js（圖卡小圖）→ yakushi_cast.js（人物）
→ yakushi_core.js（規則）→ yakushi_map.js（地圖規則）→ yakushi_chores.js（日課規則）→ yakushi_bonds.js（支線規則）→ yakushi_items.js（採藥、調製、委託）→ yakushi_events.js（小事件）→ yakushi_scenes.js（幕間）→ yakushi_hint.js（提示）→ yakushi_guide.js（畫面教學）→ yakushi_log.js（文本回顧）→ yakushi_bgm.js（背景音樂）→ yakushi_case_*.js（案件，由劇本檔產生）
→ yakushi_calendar.js（日曆）→ yakushi_world.js（地圖、人物）→ yakushi_daily.js（日課題）→ yakushi_art.js（插圖清單）→ yakushi.js（畫面、存檔）。
2026-11-24 依使用者需求新增；放在首頁「付款」分頁（page_shell(paid=True)）。
"""

from __future__ import annotations

from site_src.layout import page_shell
from site_src.yakushi_script import ART_JS, CALENDAR_JS, CASE_FILES
from site_src.yakushi_world import WORLD_JS
from site_src.yakushi_daily import DAILY_JS

YAKUSHI_SCRIPTS: tuple[str, ...] = (
    "yakushi_herbs.js",
    "yakushi_herbs_poison.js",
    "yakushi_herbs_mineral.js",
    "yakushi_herbs_animal.js",
    "yakushi_herbs_tonic.js",
    "yakushi_herbs_clear.js",
    "yakushi_herbs_boudoir.js",
    "yakushi_herbs_basics.js",
    "yakushi_herb_notes.js",
    "yakushi_herb_art.js",
    "yakushi_cast.js",
    "yakushi_core.js",
    "yakushi_map.js",
    "yakushi_chores.js",
    "yakushi_bonds.js",
    "yakushi_items.js",
    "yakushi_events.js",
    "yakushi_scenes.js",
    "yakushi_hint.js",
    "yakushi_guide.js",
    "yakushi_log.js",
    "yakushi_bgm.js",
    "yakushi_cutout.js",
    "yakushi.js",
)

# 案件資料不在 static_src：由 site_src/yakushi_story/*.txt（劇本檔）在建置時產生
# （site_src/yakushi_script.py，2026-12-08 起；寫法見 docs/yakushi_script_guide.md）。
YAKUSHI_CASE_SCRIPTS: tuple[str, ...] = tuple(dst for _, dst in CASE_FILES) + (CALENDAR_JS, WORLD_JS, DAILY_JS, ART_JS)

# 頁面的載入順序：藥材 → 人物 → 規則 → 案件 → 畫面
YAKUSHI_PAGE_SCRIPTS: tuple[str, ...] = YAKUSHI_SCRIPTS[:-1] + YAKUSHI_CASE_SCRIPTS + YAKUSHI_SCRIPTS[-1:]


def build_yakushi_html() -> str:
    body = """    <div id="ys-app">
      <noscript>這個遊戲需要 JavaScript。</noscript>
    </div>
"""
    return page_shell(
        paid=True,
        title="少女藥師的獨語",
        body=body,
        static_prefix="../static/",
        home_href="../index.html",
        extra_scripts=YAKUSHI_PAGE_SCRIPTS,
        extra_styles=("css/yakushi.css",),
        extra_i18n=("i18n/yakushi.js",),
    )
