"""サイト全体で使う多言語文字列（中文 / 日本語 / English）。

キーを1つ追加・変更するだけで、ホームページと各ミニプロジェクトの
両方に反映される。generate.py がこの辞書を JSON として
static/i18n.js に埋め込み、ブラウザ側で言語切替に使う。

翻訳文字列本体は1ファイルが大きくなりすぎるのを防ぐため、言語ごとに
i18n_data_zh.py / i18n_data_ja.py / i18n_data_en.py に分割されている。
キーを追加・変更する際は該当言語のファイルを編集すること。
"""

from __future__ import annotations

from site_src.i18n_data_en import STRINGS_EN
from site_src.i18n_data_ja import STRINGS_JA
from site_src.i18n_data_zh import STRINGS_ZH
from site_src.i18n_katana import KATANA_EN, KATANA_JA, KATANA_ZH
from site_src.i18n_yellow import YELLOW_EN, YELLOW_JA, YELLOW_ZH
from site_src.i18n_fist import FIST_EN, FIST_JA, FIST_ZH
from site_src.i18n_fist_raid import FIST_RAID_EN, FIST_RAID_JA, FIST_RAID_ZH
from site_src.i18n_dejavu import DEJAVU_EN, DEJAVU_JA, DEJAVU_ZH
from site_src.i18n_starv import STARV_EN, STARV_JA, STARV_ZH
from site_src.i18n_saigo import SAIGO_EN, SAIGO_JA, SAIGO_ZH
from site_src.i18n_wanren import WANREN_EN, WANREN_JA, WANREN_ZH
from site_src.i18n_reiwa import REIWA_EN, REIWA_JA, REIWA_ZH
from site_src.i18n_jikan import JIKAN_EN, JIKAN_JA, JIKAN_PROJECT, JIKAN_ZH
from site_src.i18n_jomon import JOMON_EN, JOMON_JA, JOMON_PROJECT, JOMON_ZH
from site_src.i18n_zombie import ZOMBIE_EN, ZOMBIE_JA, ZOMBIE_PROJECT, ZOMBIE_ZH
from site_src.i18n_denshi import DENSHI_EN, DENSHI_JA, DENSHI_PROJECT, DENSHI_ZH
from site_src.i18n_yukimura import YUKIMURA_EN, YUKIMURA_JA, YUKIMURA_PROJECT, YUKIMURA_ZH
from site_src.i18n_mahou import MAHOU_EN, MAHOU_JA, MAHOU_PROJECT, MAHOU_ZH
from site_src.i18n_izakaya import IZAKAYA_EN, IZAKAYA_JA, IZAKAYA_PROJECT, IZAKAYA_ZH
from site_src.i18n_yoi import YOI_EN, YOI_JA, YOI_PROJECT, YOI_ZH
from site_src.i18n_sennyu import SENNYU_EN, SENNYU_JA, SENNYU_PROJECT, SENNYU_ZH
from site_src.i18n_champ import CHAMP_EN, CHAMP_JA, CHAMP_PROJECT, CHAMP_ZH
from site_src.i18n_natsu import NATSU_EN, NATSU_JA, NATSU_PROJECT, NATSU_ZH
from site_src.i18n_tour import TOUR_EN, TOUR_JA, TOUR_PROJECT, TOUR_ZH
from site_src.i18n_shutter import SHUTTER_EN, SHUTTER_JA, SHUTTER_PROJECT, SHUTTER_ZH
from site_src.i18n_nest import NEST_EN, NEST_JA, NEST_PROJECT, NEST_ZH
from site_src.i18n_maou import MAOU_EN, MAOU_JA, MAOU_PROJECT, MAOU_ZH
from site_src.i18n_isle import ISLE_EN, ISLE_JA, ISLE_PROJECT, ISLE_ZH
from site_src.i18n_phone import PHONE_EN, PHONE_JA, PHONE_PROJECT, PHONE_ZH
from site_src.i18n_ennichi import ENNICHI_EN, ENNICHI_JA, ENNICHI_PROJECT, ENNICHI_ZH
from site_src.i18n_tama import TAMA_EN, TAMA_JA, TAMA_PROJECT, TAMA_ZH
from site_src.i18n_kyuka import KYUKA_EN, KYUKA_JA, KYUKA_PROJECT, KYUKA_ZH
from site_src.i18n_shedan import SHEDAN_EN, SHEDAN_JA, SHEDAN_PROJECT, SHEDAN_ZH
from site_src.i18n_atelier import ATELIER_EN, ATELIER_JA, ATELIER_PROJECT, ATELIER_ZH
from site_src.i18n_inusnow import INUSNOW_EN, INUSNOW_JA, INUSNOW_PROJECT, INUSNOW_ZH
from site_src.i18n_yakushi import YAKUSHI_EN, YAKUSHI_JA, YAKUSHI_PROJECT, YAKUSHI_ZH
from site_src.i18n_chie import CHIE_EN, CHIE_JA, CHIE_PROJECT, CHIE_ZH
from site_src.i18n_toushou import TOUSHOU_EN, TOUSHOU_JA, TOUSHOU_ZH

# 首頁卡片（project_saigo_* 不以 sg_ 開頭，留在共用 i18n.js）
SAIGO_PROJECT: dict[str, dict[str, str]] = {
    "zh": {"project_saigo_name": "賽狗賽狗", "project_saigo_desc": "47 種犬種、自己養狗訓練，6 隻狗在隨機關卡賽道（跳欄、隧道、接飛盤、游泳……）比賽；看調子與天氣下注，3D 轉播、多裝置同步觀戰"},
    "ja": {"project_saigo_name": "サイゴサイゴ", "project_saigo_desc": "47 犬種から自分の犬を育成。ハードル・トンネル・フリスビー・プールなどランダムなコースで 6 頭が競走、調子と天気を見て馬券を買い、3D 中継を複数端末で同期観戦"},
    "en": {"project_saigo_name": "Saigo Saigo", "project_saigo_desc": "Raise your own dog from 47 breeds, then bet on 6-dog obstacle races (hurdles, tunnels, frisbee, pool…) with a 3D broadcast synced across devices"},
}

# 首頁卡片（project_wanren_* 不以 wr_ 開頭，留在共用 i18n.js）
WANREN_PROJECT: dict[str, dict[str, str]] = {
    "zh": {"project_wanren_name": "萬人迷", "project_wanren_desc": "從大一開始的三年大學生活：15 位個性不同的她（同級生、學姐、老師、家長），好感、任務、約會、告白與修羅場；每天都有新的迷妹。3D 校園自由走動，每學年中間報告、三年後總報告"},
    "ja": {"project_wanren_name": "万人迷", "project_wanren_desc": "大学 1 年生からの三年間。同級生・先輩・先生・保護者の 15 人と好感度、頼みごと、デート、告白、修羅場。毎日新しいファンも現れる。3D キャンパスを歩き回り、学年ごとと三年後にレポート"},
    "en": {"project_wanren_name": "Heartthrob", "project_wanren_desc": "Three years of university life from freshman year: 15 heroines, quests, dates, confessions and jealousy, plus new admirers every day — on a walkable 3D campus, with yearly and final reports"},
}

# 神前鍛刀對決・黃牌・鐵拳教育・DÉJÀ VU 的字串較多，獨立放在 i18n_katana.py／i18n_yellow.py／i18n_fist.py／i18n_dejavu.py 再合併
STRINGS: dict[str, dict[str, str]] = {
    "zh": {**STRINGS_ZH, **KATANA_ZH, **YELLOW_ZH, **FIST_ZH, **FIST_RAID_ZH, **DEJAVU_ZH, **STARV_ZH, **SAIGO_ZH, **SAIGO_PROJECT["zh"], **WANREN_ZH, **WANREN_PROJECT["zh"], **REIWA_ZH, **JIKAN_ZH, **JIKAN_PROJECT["zh"], **JOMON_ZH, **JOMON_PROJECT["zh"], **ZOMBIE_ZH, **ZOMBIE_PROJECT["zh"], **DENSHI_ZH, **DENSHI_PROJECT["zh"], **YUKIMURA_ZH, **YUKIMURA_PROJECT["zh"], **MAHOU_ZH, **MAHOU_PROJECT["zh"], **IZAKAYA_ZH, **IZAKAYA_PROJECT["zh"], **YOI_ZH, **YOI_PROJECT["zh"], **SENNYU_ZH, **SENNYU_PROJECT["zh"], **CHAMP_ZH, **CHAMP_PROJECT["zh"], **NATSU_ZH, **NATSU_PROJECT["zh"], **TOUR_ZH, **TOUR_PROJECT["zh"], **SHUTTER_ZH, **SHUTTER_PROJECT["zh"], **NEST_ZH, **NEST_PROJECT["zh"], **MAOU_ZH, **MAOU_PROJECT["zh"], **ISLE_ZH, **ISLE_PROJECT["zh"], **PHONE_ZH, **PHONE_PROJECT["zh"], **ENNICHI_ZH, **ENNICHI_PROJECT["zh"], **TAMA_ZH, **TAMA_PROJECT["zh"], **KYUKA_ZH, **KYUKA_PROJECT["zh"], **SHEDAN_ZH, **SHEDAN_PROJECT["zh"], **ATELIER_ZH, **ATELIER_PROJECT["zh"], **INUSNOW_ZH, **INUSNOW_PROJECT["zh"], **YAKUSHI_ZH, **YAKUSHI_PROJECT["zh"], **CHIE_ZH, **CHIE_PROJECT["zh"], **TOUSHOU_ZH},
    "ja": {**STRINGS_JA, **KATANA_JA, **YELLOW_JA, **FIST_JA, **FIST_RAID_JA, **DEJAVU_JA, **STARV_JA, **SAIGO_JA, **SAIGO_PROJECT["ja"], **WANREN_JA, **WANREN_PROJECT["ja"], **REIWA_JA, **JIKAN_JA, **JIKAN_PROJECT["ja"], **JOMON_JA, **JOMON_PROJECT["ja"], **ZOMBIE_JA, **ZOMBIE_PROJECT["ja"], **DENSHI_JA, **DENSHI_PROJECT["ja"], **YUKIMURA_JA, **YUKIMURA_PROJECT["ja"], **MAHOU_JA, **MAHOU_PROJECT["ja"], **IZAKAYA_JA, **IZAKAYA_PROJECT["ja"], **YOI_JA, **YOI_PROJECT["ja"], **SENNYU_JA, **SENNYU_PROJECT["ja"], **CHAMP_JA, **CHAMP_PROJECT["ja"], **NATSU_JA, **NATSU_PROJECT["ja"], **TOUR_JA, **TOUR_PROJECT["ja"], **SHUTTER_JA, **SHUTTER_PROJECT["ja"], **NEST_JA, **NEST_PROJECT["ja"], **MAOU_JA, **MAOU_PROJECT["ja"], **ISLE_JA, **ISLE_PROJECT["ja"], **PHONE_JA, **PHONE_PROJECT["ja"], **ENNICHI_JA, **ENNICHI_PROJECT["ja"], **TAMA_JA, **TAMA_PROJECT["ja"], **KYUKA_JA, **KYUKA_PROJECT["ja"], **SHEDAN_JA, **SHEDAN_PROJECT["ja"], **ATELIER_JA, **ATELIER_PROJECT["ja"], **INUSNOW_JA, **INUSNOW_PROJECT["ja"], **YAKUSHI_JA, **YAKUSHI_PROJECT["ja"], **CHIE_JA, **CHIE_PROJECT["ja"], **TOUSHOU_JA},
    "en": {**STRINGS_EN, **KATANA_EN, **YELLOW_EN, **FIST_EN, **FIST_RAID_EN, **DEJAVU_EN, **STARV_EN, **SAIGO_EN, **SAIGO_PROJECT["en"], **WANREN_EN, **WANREN_PROJECT["en"], **REIWA_EN, **JIKAN_EN, **JIKAN_PROJECT["en"], **JOMON_EN, **JOMON_PROJECT["en"], **ZOMBIE_EN, **ZOMBIE_PROJECT["en"], **DENSHI_EN, **DENSHI_PROJECT["en"], **YUKIMURA_EN, **YUKIMURA_PROJECT["en"], **MAHOU_EN, **MAHOU_PROJECT["en"], **IZAKAYA_EN, **IZAKAYA_PROJECT["en"], **YOI_EN, **YOI_PROJECT["en"], **SENNYU_EN, **SENNYU_PROJECT["en"], **CHAMP_EN, **CHAMP_PROJECT["en"], **NATSU_EN, **NATSU_PROJECT["en"], **TOUR_EN, **TOUR_PROJECT["en"], **SHUTTER_EN, **SHUTTER_PROJECT["en"], **NEST_EN, **NEST_PROJECT["en"], **MAOU_EN, **MAOU_PROJECT["en"], **ISLE_EN, **ISLE_PROJECT["en"], **PHONE_EN, **PHONE_PROJECT["en"], **ENNICHI_EN, **ENNICHI_PROJECT["en"], **TAMA_EN, **TAMA_PROJECT["en"], **KYUKA_EN, **KYUKA_PROJECT["en"], **SHEDAN_EN, **SHEDAN_PROJECT["en"], **ATELIER_EN, **ATELIER_PROJECT["en"], **INUSNOW_EN, **INUSNOW_PROJECT["en"], **YAKUSHI_EN, **YAKUSHI_PROJECT["en"], **CHIE_EN, **CHIE_PROJECT["en"], **TOUSHOU_EN},
}
