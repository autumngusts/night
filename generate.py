"""PriTest サイト全体のビルドスクリプト。

site_src/ の Python コードがホームページと各ミニプロジェクトの HTML を
組み立て、static_src/ の CSS/JS をそのまま dist/static/ にコピーする。
GitHub Actions から実行され、dist/ がそのまま GitHub Pages に公開される。
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

from site_src.admin_page import build_admin_html
from site_src.admin_scenarios_page import build_admin_scenarios_html
from site_src.characters_page import build_characters_html
from site_src.i18n_data import STRINGS
from site_src.index_page import build_index_html
from site_src.midnight_page import build_midnight_html
from site_src.night_page import build_night_html
from site_src.toushou_page import TOUSHOU_SCRIPTS, build_toushou_html
from site_src.utau_page import UTAU_SCRIPTS, build_utau_html
from site_src.gousei_page import GOUSEI_DATA_FILES, GOUSEI_SCRIPTS, build_gousei_html
from site_src.katana_page import KATANA_SCRIPTS, build_katana_html
from site_src.yellow_page import YELLOW_SCRIPTS, build_yellow_html
from site_src.fist_page import FIST_SCRIPTS, build_fist_html
from site_src.dejavu_page import DEJAVU_SCRIPTS, build_dejavu_html
from site_src.starv_page import STARV_SCRIPTS, build_starv_html
from site_src.saigo_page import SAIGO_SCRIPTS, build_saigo_html
from site_src.wanren_page import WANREN_SCRIPTS, build_wanren_html
from site_src.reiwa_page import REIWA_SCRIPTS, build_reiwa_html
from site_src.jikan_page import JIKAN_SCRIPTS, build_jikan_html
from site_src.jomon_page import JOMON_SCRIPTS, build_jomon_html
from site_src.zombie_page import ZOMBIE_SCRIPTS, build_zombie_html
from site_src.denshi_page import DENSHI_SCRIPTS, build_denshi_html
from site_src.yukimura_page import YUKIMURA_SCRIPTS, build_yukimura_html
from site_src.mahou_page import MAHOU_SCRIPTS, build_mahou_html
from site_src.izakaya_page import IZAKAYA_SCRIPTS, build_izakaya_html
from site_src.yoi_page import YOI_SCRIPTS, build_yoi_html
from site_src.sennyu_page import SENNYU_SCRIPTS, build_sennyu_html
from site_src.champ_page import CHAMP_SCRIPTS, build_champ_html
from site_src.natsu_page import NATSU_SCRIPTS, build_natsu_html
from site_src.shutter_page import SHUTTER_SCRIPTS, build_shutter_html
from site_src.nest_page import NEST_SCRIPTS, build_nest_html
from site_src.maou_page import MAOU_SCRIPTS, build_maou_html
from site_src.isle_page import ISLE_SCRIPTS, build_isle_html
from site_src.phone_page import PHONE_SCRIPTS, build_phone_html
from site_src.tour_page import TOUR_SCRIPTS, build_tour_html
from site_src.ennichi_page import ENNICHI_LAB_SCRIPTS, ENNICHI_SCRIPTS, build_ennichi_html, build_ennichi_lab_html
from site_src.tama_page import TAMA_SCRIPTS, build_tama_html
from site_src.kyuka_page import KYUKA_SCRIPTS, build_kyuka_html
from site_src.shedan_page import SHEDAN_SCRIPTS, build_shedan_html
from site_src.inusnow_page import INUSNOW_SCRIPTS, build_inusnow_html
from site_src import yakushi_script
from site_src.yakushi_page import YAKUSHI_SCRIPTS, build_yakushi_html
from site_src.chie_page import CHIE_SCRIPTS, build_chie_html
from site_src.atelier_page import ATELIER_SCRIPTS, build_atelier_html

ROOT = Path(__file__).parent
DIST_DIR = ROOT / "dist"
STATIC_SRC_DIR = ROOT / "static_src"


# 各遊戲字串鍵的前綴 → static/i18n/<遊戲>.js（其餘留在共用的 i18n.js）
GAME_I18N_PREFIXES: dict[str, tuple[str, ...]] = {
    "yellow": ("yc_",),
    "katana": ("kt_",),
    "dejavu": ("dv_",),
    "starv": ("sv_",),
    "saigo": ("sg_",),
    "wanren": ("wr_",),
    "yoi": ("yo_",),
    "sennyu": ("sn_",),
    "fist": ("fe_", "fr_"),
    "toushou": ("ts_",),
    "utau": ("ut_",),
    "gousei": ("gs_",),
    "reiwa": ("rw_",),
    "jikan": ("jk_",),
    "jomon": ("jm_",),
    "zombie": ("zm_",),
    "denshi": ("ds_",),
    "yukimura": ("yk_",),
    "mahou": ("mh_",),
    "izakaya": ("iz_",),
    "champ": ("cc_",),
    "natsu": ("nt_",),
    "tour": ("tr_",),
    "shutter": ("sh_",),
    "nest": ("ns_",),
    "maou": ("mu_",),
    "isle": ("il_",),
    "phone": ("ph_",),
    "ennichi": ("en_",),
    "tama": ("tm_",),
    "kyuka": ("ky_",),
    "shedan": ("sd_",),
    "atelier": ("at_",),
    "inusnow": ("inu_",),
    "yakushi": ("ys_",),
    "chie": ("ce_",),
}


def split_strings(strings: dict[str, dict[str, str]]) -> tuple[dict[str, dict[str, str]], dict[str, dict[str, dict[str, str]]]]:
    shared: dict[str, dict[str, str]] = {lang: {} for lang in strings}
    per_game: dict[str, dict[str, dict[str, str]]] = {g: {lang: {} for lang in strings} for g in GAME_I18N_PREFIXES}
    for lang, table in strings.items():
        for key, text in table.items():
            owner = next((g for g, ps in GAME_I18N_PREFIXES.items() if key.startswith(ps)), None)
            (per_game[owner][lang] if owner else shared[lang])[key] = text
    return shared, per_game


def build_static_assets() -> None:
    static_dist = DIST_DIR / "static"
    static_dist.mkdir(parents=True, exist_ok=True)
    shutil.copy(STATIC_SRC_DIR / "style.css", static_dist / "style.css")
    # 各遊戲自己的樣式（頁面用 extra_styles 載入）
    css_src = STATIC_SRC_DIR / "css"
    if css_src.is_dir():
        shutil.copytree(css_src, static_dist / "css", dirs_exist_ok=True)
    for name in (
        "games.js",
        "firebase_config.js",
        "game_storage.js",
        "scenarios.js",
        "character_types.js",
        "weapons_categories.js",
        "weapons_skills.js",
        "weapons_data.js",
        "weapons.js",
        "weapon_rulebook.js",
        "talismans.js",
        "consumables.js",
        "graces.js",
        "field_rules.js",
        "character_drawer.js",
        "night_bosses.js",
        "night_boss_rulebook.js",
        "enemies_data_1.js",
        "enemies_data_2.js",
        "enemies_data_3.js",
        "enemies_data_4.js",
        "enemies.js",
        "enemy_auto_gm_data.js",
        "boss_auto_gm_data.js",
        "auto_gm.js",
        "fields_data_1.js",
        "fields_data_2.js",
        "fields_data_3.js",
        "fields_data_4.js",
        "fields.js",
        "event_rulebook.js",
        "worldview.js",
        "qrcode.js",
        "night_rulebook.js",
        "night_weapon_rulebook.js",
        "night_event_chips.js",
        "night_potential_power.js",
        "night_floor_breakthrough.js",
        "night_gm_flow.js",
        "night.js",
        "admin.js",
        "admin_scenarios.js",
        "characters.js",
        "midnight_puzzles.js",
        "midnight_random_events.js",
        "midnight_map_variants.js",
        "midnight_map.js",
        "midnight_text_adapt.js",
        "midnight_relic_memory.js",
        "midnight_relic_memory_catalog.js",
        "weapon_affixes.js",
        "enemy_sprite_data.js",
        "enemy_sprite_registry.js",
        "enemy_action_anim_map.js",
        "midnight_sprite.js",
        "player_sprite_data.js",
        "player_sprite_registry.js",
        "midnight_player_sprite.js",
        "enemy_counter_rules.js",
        "midnight.js",
        *TOUSHOU_SCRIPTS,
        *UTAU_SCRIPTS,
        *GOUSEI_SCRIPTS,
        *KATANA_SCRIPTS,
        *YELLOW_SCRIPTS,
        *FIST_SCRIPTS,
        *DEJAVU_SCRIPTS,
        *STARV_SCRIPTS,
        *SAIGO_SCRIPTS,
        *WANREN_SCRIPTS,
        *REIWA_SCRIPTS,
        *JIKAN_SCRIPTS,
        *JOMON_SCRIPTS,
        *ZOMBIE_SCRIPTS,
        *DENSHI_SCRIPTS,
        *YUKIMURA_SCRIPTS,
        *MAHOU_SCRIPTS,
        *IZAKAYA_SCRIPTS,
        *YOI_SCRIPTS,
        *SENNYU_SCRIPTS,
        *CHAMP_SCRIPTS,
        *NATSU_SCRIPTS,
        *TOUR_SCRIPTS,
        *SHUTTER_SCRIPTS,
        *NEST_SCRIPTS,
        *MAOU_SCRIPTS,
        *ISLE_SCRIPTS,
        *PHONE_SCRIPTS,
        *ENNICHI_SCRIPTS,
        *ENNICHI_LAB_SCRIPTS,
        *TAMA_SCRIPTS,
        *KYUKA_SCRIPTS,
        *SHEDAN_SCRIPTS,
        *ATELIER_SCRIPTS,
        *INUSNOW_SCRIPTS,
        *YAKUSHI_SCRIPTS,
        *CHIE_SCRIPTS,
    ):
        shutil.copy(STATIC_SRC_DIR / name, static_dist / name)

    # 少女藥師的獨語：案件資料由劇本檔（site_src/yakushi_story/*.txt）產生
    yakushi_script.build(static_dist)

    # 武俠合成的主題資料：頁面動態載入，不在 script 清單裡；尚未建置的主題略過
    for name in GOUSEI_DATA_FILES:
        if (STATIC_SRC_DIR / name).is_file():
            shutil.copy(STATIC_SRC_DIR / name, static_dist / name)

    # 字串：共用的放 i18n.js；各遊戲的（依鍵的前綴）放 i18n/<遊戲>.js，頁面用 extra_i18n 載入
    # （使用者指定 2026-10-26：每個遊戲分開 JS／CSS，更新不互相影響；也讓每頁不用下載其他遊戲的字串）
    shared, per_game = split_strings(STRINGS)
    template = (STATIC_SRC_DIR / "i18n.template.js").read_text(encoding="utf-8")
    data = json.dumps(shared, ensure_ascii=False, indent=2)
    (static_dist / "i18n.js").write_text(
        template.replace("__I18N_DATA__", data), encoding="utf-8"
    )
    (static_dist / "i18n").mkdir(exist_ok=True)
    for game, strings in per_game.items():
        (static_dist / "i18n" / f"{game}.js").write_text(
            f"// 由 generate.py 從 site_src 的字串產生（{game}）\nwindow.I18N.extend({json.dumps(strings, ensure_ascii=False, indent=2)});\n",
            encoding="utf-8",
        )

    images_src = STATIC_SRC_DIR / "images"
    if images_src.is_dir():
        shutil.copytree(images_src, static_dist / "images")

    # 背景音樂（各遊戲放在 audio/<name>/；少女藥師的獨語由 tools/yakushi_bgm/make_loop.py 剪成循環版）
    audio_src = STATIC_SRC_DIR / "audio"
    if audio_src.is_dir():
        shutil.copytree(audio_src, static_dist / "audio")

    # 神前鍛刀對決的美術素材（docs/katana_art_spec.md §6）
    katana_art_src = STATIC_SRC_DIR / "katana_art"
    if katana_art_src.is_dir():
        shutil.copytree(katana_art_src, static_dist / "katana_art")

    # 第三方函式庫（three.js r149：starV／賽狗／投賞／令和之野望／繩文帝國共用；頁面需要時才動態載入）
    # 緣日樂園的 3D 模型（VRM／glTF，docs/ennichi_rules.md §8）
    models_src = STATIC_SRC_DIR / "models"
    if models_src.is_dir():
        shutil.copytree(models_src, static_dist / "models")

    # イヌスノー的雪場資料（tools/inusnow_data/fetch.py 產生；頁面依選到的雪場動態載入）
    inusnow_src = STATIC_SRC_DIR / "inusnow"
    if inusnow_src.is_dir():
        shutil.copytree(inusnow_src, static_dist / "inusnow")

    vendor_src = STATIC_SRC_DIR / "vendor"
    if vendor_src.is_dir():
        shutil.copytree(vendor_src, static_dist / "vendor")


def build_pages() -> None:
    (DIST_DIR / "index.html").write_text(build_index_html(), encoding="utf-8")

    night_dir = DIST_DIR / "night"
    night_dir.mkdir(parents=True, exist_ok=True)
    (night_dir / "index.html").write_text(build_night_html(), encoding="utf-8")

    admin_dir = DIST_DIR / "admin"
    admin_dir.mkdir(parents=True, exist_ok=True)
    (admin_dir / "index.html").write_text(build_admin_html(), encoding="utf-8")

    admin_scenarios_dir = admin_dir / "scenarios"
    admin_scenarios_dir.mkdir(parents=True, exist_ok=True)
    (admin_scenarios_dir / "index.html").write_text(build_admin_scenarios_html(), encoding="utf-8")

    characters_dir = DIST_DIR / "characters"
    characters_dir.mkdir(parents=True, exist_ok=True)
    (characters_dir / "index.html").write_text(build_characters_html(), encoding="utf-8")

    midnight_dir = DIST_DIR / "midnight"
    midnight_dir.mkdir(parents=True, exist_ok=True)
    (midnight_dir / "index.html").write_text(build_midnight_html(), encoding="utf-8")

    toushou_dir = DIST_DIR / "toushou"
    toushou_dir.mkdir(parents=True, exist_ok=True)
    (toushou_dir / "index.html").write_text(build_toushou_html(), encoding="utf-8")

    utau_dir = DIST_DIR / "utau"
    utau_dir.mkdir(parents=True, exist_ok=True)
    (utau_dir / "index.html").write_text(build_utau_html(), encoding="utf-8")

    gousei_dir = DIST_DIR / "gousei"
    gousei_dir.mkdir(parents=True, exist_ok=True)
    (gousei_dir / "index.html").write_text(build_gousei_html(), encoding="utf-8")

    katana_dir = DIST_DIR / "katana"
    katana_dir.mkdir(parents=True, exist_ok=True)
    (katana_dir / "index.html").write_text(build_katana_html(), encoding="utf-8")

    yellow_dir = DIST_DIR / "yellow"
    yellow_dir.mkdir(parents=True, exist_ok=True)
    (yellow_dir / "index.html").write_text(build_yellow_html(), encoding="utf-8")

    fist_dir = DIST_DIR / "fist"
    fist_dir.mkdir(parents=True, exist_ok=True)
    (fist_dir / "index.html").write_text(build_fist_html(), encoding="utf-8")

    dejavu_dir = DIST_DIR / "dejavu"
    dejavu_dir.mkdir(parents=True, exist_ok=True)
    (dejavu_dir / "index.html").write_text(build_dejavu_html(), encoding="utf-8")

    starv_dir = DIST_DIR / "starv"
    starv_dir.mkdir(parents=True, exist_ok=True)
    (starv_dir / "index.html").write_text(build_starv_html(), encoding="utf-8")

    saigo_dir = DIST_DIR / "saigo"
    saigo_dir.mkdir(parents=True, exist_ok=True)
    (saigo_dir / "index.html").write_text(build_saigo_html(), encoding="utf-8")

    wanren_dir = DIST_DIR / "wanren"
    wanren_dir.mkdir(parents=True, exist_ok=True)
    (wanren_dir / "index.html").write_text(build_wanren_html(), encoding="utf-8")

    reiwa_dir = DIST_DIR / "reiwa"
    reiwa_dir.mkdir(parents=True, exist_ok=True)
    (reiwa_dir / "index.html").write_text(build_reiwa_html(), encoding="utf-8")

    jikan_dir = DIST_DIR / "jikan"
    jikan_dir.mkdir(parents=True, exist_ok=True)
    (jikan_dir / "index.html").write_text(build_jikan_html(), encoding="utf-8")

    jomon_dir = DIST_DIR / "jomon"
    jomon_dir.mkdir(parents=True, exist_ok=True)
    (jomon_dir / "index.html").write_text(build_jomon_html(), encoding="utf-8")

    zombie_dir = DIST_DIR / "zombie"
    zombie_dir.mkdir(parents=True, exist_ok=True)
    (zombie_dir / "index.html").write_text(build_zombie_html(), encoding="utf-8")

    denshi_dir = DIST_DIR / "denshi"
    denshi_dir.mkdir(parents=True, exist_ok=True)
    (denshi_dir / "index.html").write_text(build_denshi_html(), encoding="utf-8")

    yukimura_dir = DIST_DIR / "yukimura"
    yukimura_dir.mkdir(parents=True, exist_ok=True)
    (yukimura_dir / "index.html").write_text(build_yukimura_html(), encoding="utf-8")

    mahou_dir = DIST_DIR / "mahou"
    mahou_dir.mkdir(parents=True, exist_ok=True)
    (mahou_dir / "index.html").write_text(build_mahou_html(), encoding="utf-8")

    izakaya_dir = DIST_DIR / "izakaya"
    izakaya_dir.mkdir(parents=True, exist_ok=True)
    (izakaya_dir / "index.html").write_text(build_izakaya_html(), encoding="utf-8")

    yoi_dir = DIST_DIR / "yoi"
    yoi_dir.mkdir(parents=True, exist_ok=True)
    (yoi_dir / "index.html").write_text(build_yoi_html(), encoding="utf-8")

    sennyu_dir = DIST_DIR / "sennyu"
    sennyu_dir.mkdir(parents=True, exist_ok=True)
    (sennyu_dir / "index.html").write_text(build_sennyu_html(), encoding="utf-8")
    champ_dir = DIST_DIR / "champ"
    champ_dir.mkdir(parents=True, exist_ok=True)
    (champ_dir / "index.html").write_text(build_champ_html(), encoding="utf-8")
    natsu_dir = DIST_DIR / "natsu"
    natsu_dir.mkdir(parents=True, exist_ok=True)
    (natsu_dir / "index.html").write_text(build_natsu_html(), encoding="utf-8")
    tour_dir = DIST_DIR / "tour"
    tour_dir.mkdir(parents=True, exist_ok=True)
    (tour_dir / "index.html").write_text(build_tour_html(), encoding="utf-8")
    shutter_dir = DIST_DIR / "shutter"
    shutter_dir.mkdir(parents=True, exist_ok=True)
    (shutter_dir / "index.html").write_text(build_shutter_html(), encoding="utf-8")
    nest_dir = DIST_DIR / "nest"
    nest_dir.mkdir(parents=True, exist_ok=True)
    (nest_dir / "index.html").write_text(build_nest_html(), encoding="utf-8")
    maou_dir = DIST_DIR / "maou"
    maou_dir.mkdir(parents=True, exist_ok=True)
    (maou_dir / "index.html").write_text(build_maou_html(), encoding="utf-8")
    isle_dir = DIST_DIR / "isle"
    isle_dir.mkdir(parents=True, exist_ok=True)
    (isle_dir / "index.html").write_text(build_isle_html(), encoding="utf-8")
    phone_dir = DIST_DIR / "phone"
    phone_dir.mkdir(parents=True, exist_ok=True)
    (phone_dir / "index.html").write_text(build_phone_html(), encoding="utf-8")

    ennichi_dir = DIST_DIR / "ennichi"
    ennichi_dir.mkdir(parents=True, exist_ok=True)
    (ennichi_dir / "index.html").write_text(build_ennichi_html(), encoding="utf-8")
    (ennichi_dir / "lab").mkdir(parents=True, exist_ok=True)
    (ennichi_dir / "lab" / "index.html").write_text(build_ennichi_lab_html(), encoding="utf-8")
    tama_dir = DIST_DIR / "tama"
    tama_dir.mkdir(parents=True, exist_ok=True)
    (tama_dir / "index.html").write_text(build_tama_html(), encoding="utf-8")
    kyuka_dir = DIST_DIR / "kyuka"
    kyuka_dir.mkdir(parents=True, exist_ok=True)
    (kyuka_dir / "index.html").write_text(build_kyuka_html(), encoding="utf-8")
    shedan_dir = DIST_DIR / "shedan"
    shedan_dir.mkdir(parents=True, exist_ok=True)
    (shedan_dir / "index.html").write_text(build_shedan_html(), encoding="utf-8")
    atelier_dir = DIST_DIR / "atelier"
    atelier_dir.mkdir(parents=True, exist_ok=True)
    (atelier_dir / "index.html").write_text(build_atelier_html(), encoding="utf-8")

    inusnow_dir = DIST_DIR / "inusnow"
    inusnow_dir.mkdir(parents=True, exist_ok=True)
    (inusnow_dir / "index.html").write_text(build_inusnow_html(), encoding="utf-8")

    yakushi_dir = DIST_DIR / "yakushi"
    yakushi_dir.mkdir(parents=True, exist_ok=True)
    (yakushi_dir / "index.html").write_text(build_yakushi_html(), encoding="utf-8")
    chie_dir = DIST_DIR / "chie"
    chie_dir.mkdir(parents=True, exist_ok=True)
    (chie_dir / "index.html").write_text(build_chie_html(), encoding="utf-8")



def main() -> None:
    for name in ("index.html", "night", "admin", "characters", "midnight", "toushou", "utau", "gousei", "katana", "yellow", "fist", "dejavu", "starv", "saigo", "wanren", "reiwa", "jikan", "jomon", "zombie", "denshi", "yukimura", "mahou", "izakaya", "yoi", "champ", "sennyu", "natsu", "tour", "shutter", "nest", "maou", "isle", "phone", "ennichi", "tama", "kyuka", "shedan", "atelier", "inusnow", "yakushi", "chie", "static"):
        target = DIST_DIR / name
        if target.is_dir():
            shutil.rmtree(target)
        elif target.exists():
            target.unlink()
    DIST_DIR.mkdir(parents=True, exist_ok=True)
    build_static_assets()
    build_pages()
    print(f"Generated site into {DIST_DIR}")


if __name__ == "__main__":
    main()
