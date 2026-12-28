"""少女藥師的獨語（yakushi）劇本檔 → 案件資料。

寫手只改 site_src/yakushi_story/*.txt（純文字），建置時由 generate.py 呼叫 build() 轉成
dist/static/yakushi_case_N.js（與舊的手寫 DEF 格式完全相同，引擎不用改）。
語法說明：docs/yakushi_script_guide.md。

單獨檢查（不建置整站）：
    py -3 -m site_src.yakushi_script                    # 檢查全部劇本，有錯就列出「檔名:行號」
    py -3 -m site_src.yakushi_script --outline          # 印出全部劇本的大綱（流程、取得順序、需求檢查）
    py -3 -m site_src.yakushi_script --outline case1.txt 某處/投稿.txt   # 只看指定的檔（可以是 yakushi_story 以外的檔）
    py -3 -m site_src.yakushi_script --out DIR          # 轉換後輸出到 DIR

2026-12-11（擴張計畫 M1）新增：【疑點】【小劇場】【追問】【需求】段落、卡片種類「推論」、【案件】的「必要疑點」。
【需求】是委託方寫給寫手的規格（要幾個疑點、幾段小劇場……），轉換時會核對；
狀態是「草稿」只列警告，「待審」「完成」不符合就算錯誤。
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STORY_DIR = Path(__file__).resolve().parent / "yakushi_story"
CAST_JS = ROOT / "static_src" / "yakushi_cast.js"

# 劇本檔名 → 輸出的 JS 檔名。順序就是頁面的載入順序。
CASE_FILES: tuple[tuple[str, str], ...] = (
    ("case0.txt", "yakushi_case_0.js"),
    ("case1.txt", "yakushi_case_1.js"),
    ("case2.txt", "yakushi_case_2.js"),
    ("case3.txt", "yakushi_case_3.js"),
    ("case4.txt", "yakushi_case_4.js"),
    ("case5.txt", "yakushi_case_5.js"),
    ("case6.txt", "yakushi_case_6.js"),
)

SPOT_KINDS = {"查看": "look", "問話": "talk"}
SLOT_NAMES = {"早": "morning", "午": "noon", "暮": "dusk", "夜": "night"}   # 與 yakushi_world.SLOTS 一致
CARD_KINDS = {"證物": "evidence", "證言": "testimony", "症狀": "symptom", "人物": "person", "反應": "reaction", "推論": "inference"}
METHODS = {"細看": "look", "嗅": "smell", "嚐": "taste", "銀針": "silver", "溶水": "water", "加熱": "heat", "餵動物": "animal"}
DIALOGUE = {"開場": "intro", "真相": "truth", "結尾": "outro", "獨語": "monologue"}
NARRATOR = ("旁白",)

# 各段落可用的欄位（中文 → 內部名稱）。
FIELDS: dict[str, dict[str, str]] = {
    "案件": {"時辰": "hours", "起點": "startPlace", "登場": "cast", "起始卡": "startCards", "藥箱": "medicineBox",
           "必要疑點": "requiredPuzzles", "賞錢": "bounty"},   # 賞錢：第一次結案當場收進錢袋（2026-12-22）
    "場所": {"背景": "bg"},
    "調查點": {"位置": "pos", "需要": "requires", "獲得": "gives", "時辰": "cost",
            "時段": "slots", "日": "day", "信賴": "trust"},   # 時段／日／信賴：M5e（擴張計畫 §5.2、§4.3）
    "卡片": {"種類": "kind", "標籤": "tags", "屬於": "of", "藥材": "herb"},
    "試藥": {"獲得": "gives"},
    "病人": {"解方": "remedy", "獲得": "gives"},
    "正解": {"誰": "who", "用什麼": "what", "怎麼下手": "how", "為什麼": "why"},
    "辯解": {"對象": "who", "主張": "claim", "可反駁": "accepts", "回應": "reply"},
    "深層": {},
    "深層選項": {"卡片": "card"},
    "疑點": {"需要": "requires", "答案": "answer", "獲得": "gives", "提示": "hint", "答錯": "miss"},
    "小劇場": {"時機": "when"},
    "追問": {"獲得": "gives", "時辰": "cost"},
    "人物": {"身分": "role"},
    "跟上去": {"對象": "npc", "日": "day", "時段": "slots", "需要": "requires", "獲得": "gives"},
    "餘韻": {"信賴": "trust", "獎勵": "extras"},   # M5e：結案隔天早上的後日談（擴張計畫 §3.6）；獎勵＝播的時候給
    "需求": {"負責": "owner", "狀態": "status", "調查點": "n_spots", "問話": "n_talks", "疑點": "n_puzzles",
           "必要疑點": "n_required", "小劇場": "n_skits", "追問": "n_presses", "推論卡": "n_inferences"},
}
# 先寫欄位、再寫對白的段落
MIXED = {"深層選項", "疑點", "小劇場", "追問", "跟上去", "餘韻"}
REQ_FIELDS = ("n_spots", "n_talks", "n_puzzles", "n_required", "n_skits", "n_presses", "n_inferences")
STATUSES = ("草稿", "待審", "完成")
ALL_FIELD_NAMES = {k for f in FIELDS.values() for k in f}
LIST_FIELDS = {"cast", "startCards", "medicineBox", "requires", "gives", "tags", "remedy", "accepts", "requiredPuzzles", "answer"}

# 小劇場的「時機」
WHEN_RES = (
    (re.compile(r"^開場後$"), "start"),
    (re.compile(r"^取得\s*(\S+?)\s*後$"), "card"),
    (re.compile(r"^解開\s*(\S+?)\s*後$"), "solved"),
    (re.compile(r"^答錯\s*(\S+?)\s*時$"), "missed"),
    (re.compile(r"^查看\s*(\S+?)\s*前$"), "spot"),
    (re.compile(r"^推理前$"), "board"),
    (re.compile(r"^日\s*(\d+)\s*(早|午|暮|夜)$"), "time"),   # M5e：案件第 N 日的那個時段（或之後）
)
WHEN_HELP = "「時機」要寫：開場後／取得 卡片id 後／解開 疑點id 後／答錯 疑點id 時／查看 調查點id 前／推理前／日 N 早（午、暮、夜）"

HEADER_RE = re.compile(r"^【\s*(\S+?)(?:\s+(\S+?))?\s*】\s*(.*)$")
FIELD_RE = re.compile(r"^([^\s：:「（(]{1,5})\s*[：:]\s*(.*)$")
SPLIT_RE = re.compile(r"[,，、\s]+")
ID_RE = re.compile(r"^[a-z0-9_]+$")
BG_RE = re.compile(r"^[a-z0-9_-]+$")
SCENE_DIR = ROOT / "static_src" / "images" / "yakushi" / "scenes"
PORTRAIT_DIR = ROOT / "static_src" / "images" / "yakushi" / "portraits"
SPRITE_DIR = ROOT / "static_src" / "images" / "yakushi" / "sprites"
FORMULA_ART_DIR = ROOT / "static_src" / "images" / "yakushi" / "formulas"
CUSTOM_ART_DIR = ROOT / "static_src" / "images" / "yakushi" / "customs"
HERB_ART_DIR = ROOT / "static_src" / "images" / "yakushi" / "herbs"
# 台詞「名字［表情］：」：表情代號（docs/yakushi_art_expressions.md）。只檢查寫法；沒有那張差分圖時畫面用底圖
SAY_RE = re.compile(r"^([^：:「（(［\[]{1,8}?)\s*(?:[［\[]\s*([^］\]]*?)\s*[］\]])?\s*[：:]\s*(.*)$")
FACE_RE = re.compile(r"[a-z][a-z0-9_]{0,23}")
LIGHT_RE = re.compile(r"^場景\s*[：:]\s*(.*)$")
# 日曆「節日：」可以寫的節日 → 卯卯節日化妝差分的後綴（fest_<id>，沒有就用 fest）
FESTIVALS = {"元宵": "yuanxiao", "上巳": "shangsi", "端午": "duanwu", "七夕": "qixi", "中秋": "zhongqiu",
             "重陽": "chongyang", "冬至": "dongzhi", "歲末": "suimo", "除夕": "chuxi"}


class ScriptError(Exception):
    pass


def load_cast(path: Path = CAST_JS) -> dict[str, str]:
    """回傳「名字或 id → 人物 id」。人物以 yakushi_cast.js 為準。"""
    text = path.read_text(encoding="utf-8")
    out: dict[str, str] = {}
    for cid, name in re.findall(r'id:\s*"([a-z_]+)",\s*name:\s*"([^"]+)"', text):
        out[cid] = cid
        out[name] = cid
    return out


def _ref(value: str) -> str:
    """卡片參照：「藥材:banxia」與「herb:banxia」都轉成 herb:banxia。"""
    v = value.strip()
    for prefix in ("藥材:", "藥材：", "herb："):
        if v.startswith(prefix):
            return "herb:" + v[len(prefix):].strip()
    return v


def _list(value: str) -> list[str]:
    return [_ref(x) for x in SPLIT_RE.split(value.strip()) if x]


def say_line(s: str, cast: dict[str, str]) -> dict:
    """台詞一行 →{"who", "text"[, "face"]}。「名字［表情］：」的表情只能用在人物身上，代號是英文小寫。"""
    if LIGHT_RE.match(s):   # 【開場】【真相】【結尾】【獨語】在 _Parser.line 先處理掉了；寫在別處會被當成旁白念出來
        raise ScriptError("「場景：」只能寫在【開場】【真相】【結尾】【獨語】")
    m = SAY_RE.match(s)
    if m:
        who, face, text = m.group(1).strip(), m.group(2), m.group(3)
        if face is not None and not FACE_RE.fullmatch(face):
            raise ScriptError(f"表情代號要寫英文小寫（例：［think］）：［{face}］")
        if who in NARRATOR:
            if face is not None:
                raise ScriptError("旁白不能寫表情")
            return {"who": None, "text": text}
        if who in cast:
            o = {"who": cast[who], "text": text}
            if face:
                o["face"] = face
            return o
        if face is not None:
            raise ScriptError(f"「{who}」不是人物，不能寫表情")
    return {"who": None, "text": s}


class _Parser:
    def __init__(self, name: str, cast: dict[str, str]):
        self.name = name
        self.cast = cast
        self.lineno = 0
        self.d: dict = {
            "id": None, "title": None, "hours": None, "startPlace": None, "cast": [], "startCards": [],
            "places": [], "cards": {}, "tests": [], "patients": [], "medicineBox": [],
            "solution": None, "rebuttals": [], "deep": None,
            "story": {"intro": [], "truth": [], "outro": []}, "monologue": [],
            "bounty": 0, "requiredPuzzles": [], "puzzles": [], "skits": [], "presses": [], "follows": [], "aftermath": None,
        }
        self.meta: dict = {}                 # 【需求】（不輸出到遊戲）
        self.d["people"] = {}                # 本案配角（【人物 id】名字），只在這一案有效
        self.warnings: list[str] = []
        self.sec: str | None = None
        self.obj: dict | None = None
        self.text: list[str] | None = None   # 目前段落的正文（調查點、卡片、試藥、病人）
        self.lines: list | None = None       # 目前段落的對白
        self.ln: dict[int, int] = {}         # 段落物件 → 標題所在行（報錯用）
        self.filled: set[str] = set()        # 目前段落已寫過的欄位（同一欄位寫兩次就報錯）
        self.seen: set[str] = set()          # 已出現過的段落（重複偵測）
        self.light: str | None = None        # 劇情裡的「場景：夜」，記在下一句台詞上
        self.light_line = 0

    def err(self, msg: str) -> ScriptError:
        return ScriptError(f"{self.name}:{self.lineno}: {msg}")

    def at(self, obj: object, msg: str) -> ScriptError:
        line = self.ln.get(id(obj))
        return ScriptError(f"{self.name}:{line}: {msg}" if line else f"{self.name}: {msg}")

    # ---- 段落 ----
    def header(self, kind: str, key: str | None, title: str) -> None:
        self.flush()
        d = self.d
        self.sec, self.obj, self.text, self.lines = kind, None, None, None
        self.filled = set()
        if key is not None and kind == "需求":
            raise self.err("【需求】後面不用寫 id")
        if key is not None and kind not in ("試藥",) and not ID_RE.match(key):
            raise self.err(f"id「{key}」只能用英文小寫、數字、底線")
        dup_key = {"場所": "場所", "查看": "調查點", "問話": "調查點", "病人": "病人", "深層選項": "深層選項",
                   "疑點": "疑點", "小劇場": "小劇場", "跟上去": "跟上去"}.get(kind)
        if kind == "試藥":
            dup = f"試藥 {key} {title}"
        elif kind == "追問":
            pm = re.fullmatch(r"出示\s*(\S+)", title)
            dup = f"追問 {key} " + (f"出示 {_ref(pm.group(1))}" if pm else title)
        elif kind in ("案件", "正解", "深層", "深層無答", "需求", "餘韻") or kind in DIALOGUE:
            dup = kind
        elif dup_key and key:
            dup = f"{dup_key} {key}"
        else:
            dup = None
        if dup:
            if dup in self.seen:
                raise self.err(f"【{dup}】重複了（同一個檔案只能有一個）")
            self.seen.add(dup)
        if kind == "案件":
            if not key:
                raise self.err("【案件】要寫編號，例如【案件 case0】序章")
            d["id"], d["title"] = key, title
            self.obj = d
        elif kind in DIALOGUE:
            self.lines = d["monologue"] if kind == "獨語" else d["story"][DIALOGUE[kind]]
        elif kind == "場所":
            if not key or not title:
                raise self.err("【場所】要寫 id 與名稱，例如【場所 dorm】下女宿舍")
            self.obj = {"id": key, "name": title, "spots": []}
            d["places"].append(self.obj)
        elif kind in SPOT_KINDS:
            if not d["places"]:
                raise self.err(f"【{kind}】要寫在某個【場所】之後")
            if not key or not title:
                raise self.err(f"【{kind}】要寫 id 與選項文字，例如【{kind} d_sick】看看病倒的同寢")
            self.sec = "調查點"
            self.obj = {"id": key, "kind": SPOT_KINDS[kind], "label": title, "gives": []}
            d["places"][-1]["spots"].append(self.obj)
            self.text = []
        elif kind == "卡片":
            if not key or not title:
                raise self.err("【卡片】要寫 id 與卡名，例如【卡片 ev_tuber】剩下的「芋頭」")
            if key in d["cards"]:
                raise self.err(f"卡片 {key} 重複")
            self.obj = {"kind": None, "name": title}
            d["cards"][key] = self.obj
            self.text = []
        elif kind == "試藥":
            if not key or title not in METHODS:
                raise self.err("【試藥】格式：【試藥 證物卡id】驗法（" + "／".join(METHODS) + "）")
            if key.startswith(("藥材:", "藥材：", "herb:", "herb：")):
                raise self.err("【試藥】後面要寫證物卡的 id（例如 ev_tuber），不是藥材")
            self.obj = {"evidence": key, "method": METHODS[title]}
            d["tests"].append(self.obj)
            self.text = []
        elif kind == "病人":
            if not key or not title:
                raise self.err("【病人】要寫 id 與名字，例如【病人 pt_roommate】同寢的阿桃")
            self.obj = {"id": key, "name": title}
            d["patients"].append(self.obj)
            self.text = []
        elif kind == "正解":
            self.obj = d["solution"] = {}
        elif kind == "辯解":
            self.obj = {}
            d["rebuttals"].append(self.obj)
        elif kind == "深層":
            self.obj = d["deep"] = {"label": title, "options": [], "none": []}
        elif kind == "深層選項":
            if d["deep"] is None:
                raise self.err("【深層選項】要寫在【深層】之後")
            if not key:
                raise self.err("【深層選項】要寫代號，例如【深層選項 consort】")
            self.obj = {"key": key, "monologue": []}
            d["deep"]["options"].append(self.obj)
            self.lines = self.obj["monologue"]
        elif kind == "深層無答":
            if d["deep"] is None:
                raise self.err("【深層無答】要寫在【深層】之後")
            self.lines = d["deep"]["none"]
        elif kind == "疑點":
            if not key or not title:
                raise self.err("【疑點】要寫 id 與問題，例如【疑點 q_taro】大家吃的真的是芋頭嗎？")
            self.obj = {"id": key, "question": title, "requires": [], "answer": [], "gives": [], "lines": []}
            d["puzzles"].append(self.obj)
            self.lines = self.obj["lines"]
        elif kind == "小劇場":
            if not key or not title:
                raise self.err("【小劇場】要寫 id 與標題，例如【小劇場 sk_gossip】小滿的消息網")
            self.obj = {"id": key, "title": title, "when": None, "lines": []}
            d["skits"].append(self.obj)
            self.lines = self.obj["lines"]
        elif kind == "追問":
            m = re.fullmatch(r"出示\s*(\S+)", title)
            if not key or not (m or title == "其他"):
                raise self.err("【追問】格式：【追問 問話id】出示 卡片id　或　【追問 問話id】其他")
            self.obj = {"spot": key, "card": _ref(m.group(1)) if m else None, "gives": [], "lines": []}
            d["presses"].append(self.obj)
            self.lines = self.obj["lines"]
        elif kind == "需求":
            self.obj = self.meta
            self.text = []
        elif kind == "跟上去":
            if not key or not title:
                raise self.err("【跟上去】要寫 id 與標題，例如【跟上去 f_maid】跟著阿杏")
            self.obj = {"id": key, "title": title, "npc": None, "day": None, "slots": [], "requires": [], "gives": [], "lines": []}
            d["follows"].append(self.obj)
            self.lines = self.obj["lines"]
        elif kind == "餘韻":
            self.obj = d["aftermath"] = {"trust": [], "gives": [], "lines": []}
            self.lines = self.obj["lines"]
        elif kind == "人物":
            # 名字與 id 已在 parse_full 的預掃描加進 self.cast，這裡只收「身分」與說明
            if not key or key not in d["people"]:
                raise self.err("【人物】要寫 id 與名字，例如【人物 qiuwen】秋紋")
            self.obj = d["people"][key]
            self.text = []
        else:
            raise self.err(f"不認得的段落【{kind}】")
        if self.obj is not None and self.obj is not d:
            self.ln[id(self.obj)] = self.lineno

    def flush(self) -> None:
        if self.light is not None:
            raise ScriptError(f"{self.name}:{self.light_line}: 「場景：」後面要接台詞（從下一句開始換插圖）")
        if self.text is not None and self.obj is not None:
            body = "\n".join(self.text).strip()
            if body or self.sec != "調查點" or "text" not in self.obj:
                self.obj["text"] = body
        self.text = None

    # ---- 一行 ----
    def line(self, raw: str) -> None:
        s = raw.strip()
        if not s or s.startswith("//"):
            return
        m = HEADER_RE.match(s)
        if m:
            self.header(m.group(1), m.group(2), m.group(3).strip())
            return
        if self.sec is None:
            raise self.err("第一個段落之前不能有內容（從【案件 id】開始）")
        if self.lines is not None and self.sec not in MIXED:
            lm = LIGHT_RE.match(s) if self.sec in DIALOGUE else None
            if lm:   # 劇情中途換插圖的時段（例：開場從清晨演到入夜），到下一個「場景：」或這段劇情播完為止
                if lm.group(1) not in SLOT_NAMES:
                    raise self.err(f"「場景」只能寫：早、午、暮、夜：{lm.group(1)}")
                self.light, self.light_line = SLOT_NAMES[lm.group(1)], self.lineno
                return
            ln = self.dialogue(s)
            if self.light is not None:
                ln["light"], self.light = self.light, None
            self.lines.append(ln)
            return
        fm = FIELD_RE.match(s)
        fields = FIELDS.get(self.sec if self.sec in FIELDS else "", {})
        if fm and fm.group(1) in fields:
            if fm.group(1) in self.filled:
                raise self.err(f"「{fm.group(1)}」在這個段落寫了兩次（要寫好幾個就用「、」分隔寫在同一行）")
            self.filled.add(fm.group(1))
            self.field(fields[fm.group(1)], fm.group(1), fm.group(2).strip())
            return
        if fm and fm.group(1) in ALL_FIELD_NAMES and fm.group(1) not in self.cast and (self.text is not None or self.sec in MIXED):
            raise self.err(f"「{fm.group(1)}」不是【{self.sec}】可以用的欄位")
        if self.sec in MIXED:
            self.lines.append(self.dialogue(s))
            return
        if self.text is None:
            raise self.err(f"【{self.sec}】不能寫正文：{s[:20]}")
        m = SAY_RE.match(s)
        if m and m.group(2) is not None:   # 正文不是對白，表情不會生效，只會把［代號］原樣顯示出來
            raise self.err(f"【{self.sec}】的正文不能寫表情（［{m.group(2)}］），表情只能用在對白")
        self.text.append(s)

    def dialogue(self, s: str) -> dict:
        try:
            return say_line(s, self.cast)
        except ScriptError as e:
            raise self.err(str(e))

    def extras(self, value: str) -> list[dict]:
        """【餘韻】的「獎勵」：錢 N、許可 N、藥材 名字、見識 名字（信賴寫在「信賴」欄位）。"""
        herbs = load_herb_names()
        by_name = {v: k for k, v in herbs.items()}
        out = []
        for part in (x.strip() for x in re.split(r"[、,，]+", value) if x.strip()):
            m = re.fullmatch(r"(錢|許可)\s*(\d+)", part)
            if m and int(m.group(2)) > 0:
                out.append({"kind": "money" if m.group(1) == "錢" else "pass", "n": int(m.group(2))})
                continue
            m = re.fullmatch(r"(藥材|見識)\s*(\S+)", part)
            if m:
                hid = m.group(2) if m.group(2) in herbs else by_name.get(m.group(2))
                if not hid:
                    raise self.err(f"藥材「{m.group(2)}」不在藥材資料裡（寫 id 或名字，例如 gancao 或 甘草）")
                out.append({"kind": "herb" if m.group(1) == "藥材" else "learn", "id": hid})
                continue
            raise self.err(f"「獎勵」只能寫：錢 N、許可 N、藥材 名字、見識 名字（用「、」分隔；信賴寫在「信賴：」）：{part}")
        if not out:
            raise self.err("「獎勵」至少寫一項")
        return out

    def field(self, key: str, label: str, value: str) -> None:
        o = self.obj
        if self.sec == "跟上去" and key == "npc":
            if value not in self.cast or self.cast[value] in self.d["people"]:
                raise self.err(f"「對象」要寫 yakushi_cast.js 的人物（名字或 id）：{value}")
            o["npc"] = self.cast[value]
            return
        if self.sec in ("跟上去", "調查點") and key == "day":
            if not re.fullmatch(r"\d+", value) or int(value) < 1:
                raise self.err(f"「日」要寫數字（案件的第幾天，從 1 開始）：{value}")
            o["day"] = int(value)
            return
        if self.sec in ("跟上去", "調查點") and key == "slots":
            names = [x for x in SPLIT_RE.split(value) if x]
            if not names or any(x not in SLOT_NAMES for x in names):
                raise self.err("「時段」要寫：早／午／暮／夜（可寫多個）")
            o["slots"] = [SLOT_NAMES[x] for x in names]
            return
        if key == "trust":
            out = []
            for part in (x.strip() for x in re.split(r"[、,，]+", value) if x.strip()):
                m = re.fullmatch(r"(\S+?)\s*(\d+)", part)
                if not m or m.group(1) not in self.cast or self.cast[m.group(1)] in self.d["people"] or not 1 <= int(m.group(2)) <= 5:
                    raise self.err(f"「信賴」要寫「人物 N」（yakushi_cast.js 的人物，N 是 1～5）：{part}")
                out.append({"who": self.cast[m.group(1)], "n": int(m.group(2))})
            if not out:
                raise self.err("「信賴」至少寫一個人物")
            if self.sec == "調查點":
                if len(out) != 1:
                    raise self.err("調查點的「信賴」只能寫一個人物")
                o["trust"] = out[0]
            else:
                o["trust"] = out
            return
        if key == "extras":
            o["gives"] = self.extras(value)
            return
        if key == "bounty":
            if not re.fullmatch(r"\d+", value) or int(value) < 1:
                raise self.err(f"「賞錢」要寫數字（文）：{value}")
            o["bounty"] = int(value)
            return
        if key == "cast":
            names = _list(value)
            bad = [x for x in names if x not in self.cast]
            if bad:
                raise self.err("「登場」有不在 yakushi_cast.js 的人物：" + "、".join(bad))
            local = [x for x in names if self.cast[x] in self.d["people"]]
            if local:
                raise self.err("「登場」只寫 yakushi_cast.js 的主要人物（會進人物圖鑑）；本案配角不用寫：" + "、".join(local))
            o[key] = [self.cast[x] for x in names]
        elif key in LIST_FIELDS:
            o[key] = _list(value)
        elif key in ("hours", "cost"):
            if not re.fullmatch(r"\d+", value):
                raise self.err(f"「{label}」要寫數字")
            o[key] = int(value)
        elif key == "pos":
            nums = SPLIT_RE.split(value.strip())
            if len(nums) != 4 or not all(re.fullmatch(r"\d+(\.\d+)?", n) for n in nums):
                raise self.err("「位置」要寫 4 個數字：左 上 寬 高（畫面的百分比）")
            pos = [float(n) if "." in n else int(n) for n in nums]
            if pos[0] + pos[2] > 100 or pos[1] + pos[3] > 100 or pos[2] <= 0 or pos[3] <= 0:
                raise self.err("「位置」超出畫面：左＋寬、上＋高都要在 100 以內，寬高要大於 0")
            o["pos"] = pos
        elif key == "kind":
            if value not in CARD_KINDS:
                raise self.err("卡片「種類」要寫：" + "／".join(CARD_KINDS))
            o["kind"] = CARD_KINDS[value]
        elif key == "who" and self.sec == "辯解":
            o["who"] = self.cast.get(value, _ref(value))   # 人物名字 → 人物 id；卡片 id 照用
        elif key == "bg":
            if not BG_RE.match(value):
                raise self.err("「背景」只能寫插圖檔名（英文小寫、數字、- 與 _，不含 .webp）")
            if not (SCENE_DIR / (value + ".webp")).is_file():
                raise self.err(f"找不到插圖 static_src/images/yakushi/scenes/{value}.webp")
            o["bg"] = value
        elif key in ("who", "what", "how", "why", "of", "card", "herb"):
            o[key] = _ref(value)
        elif key == "miss":
            o["miss"] = self.dialogue(value)
        elif key == "when":
            for rx, typ in WHEN_RES:
                m = rx.match(value)
                if m and typ == "time":
                    if int(m.group(1)) < 1:
                        raise self.err("「時機」的日要從 1 開始")
                    o["when"] = {"type": "time", "ref": None, "day": int(m.group(1)), "slot": SLOT_NAMES[m.group(2)]}
                    break
                if m:
                    o["when"] = {"type": typ, "ref": _ref(m.group(1)) if m.groups() else None}
                    break
            else:
                raise self.err(WHEN_HELP)
        elif key in REQ_FIELDS:
            m = re.fullmatch(r"(\d+)\s*(?:以上)?|(\d+)\s*[～~\-]\s*(\d+)", value)
            if not m:
                raise self.err(f"「{label}」要寫數量，例如「3 以上」「3～5」「3」（＝3 以上）")
            o[key] = (int(m.group(1)), None) if m.group(1) else (int(m.group(2)), int(m.group(3)))
        elif key == "status":
            if value not in STATUSES:
                raise self.err("「狀態」要寫：" + "／".join(STATUSES))
            o[key] = value
        else:
            o[key] = value

    def finish(self) -> dict:
        self.flush()
        d = self.d
        if not d["id"]:
            raise ScriptError(f"{self.name}: 缺少【案件 id】")
        if d["hours"] is None or not d["startPlace"]:
            raise ScriptError(f"{self.name}: 【案件】要寫「時辰」與「起點」")
        if not d["solution"] or any(k not in d["solution"] for k in ("who", "what", "how", "why")):
            raise ScriptError(f"{self.name}: 【正解】要寫 誰／用什麼／怎麼下手／為什麼")
        for cid, c in d["cards"].items():
            if not c.get("kind"):
                raise self.at(c, f"卡片 {cid} 沒寫「種類」")
        if not 2 <= len(d["rebuttals"]) <= 3:
            raise ScriptError(f"{self.name}: 【辯解】要 2～3 輪（設計文件 §7.2），目前 {len(d['rebuttals'])} 輪")
        other_ids = set(d["cards"]) | {s["id"] for p in d["places"] for s in p["spots"]} | {p["id"] for p in d["places"]} \
            | {p["id"] for p in d["patients"]} | {q["id"] for q in d["puzzles"]} | {k["id"] for k in d["skits"]}
        for pid, person in d["people"].items():
            if not person.get("role"):
                raise self.at(person, f"人物 {pid} 沒寫「身分」")
            if pid in other_ids:
                raise self.at(person, f"人物 id「{pid}」和卡片／場所／調查點／病人／疑點／小劇場的 id 重複，換一個（建議用名字的拼音，不加 p_）")
        for r in d["rebuttals"]:
            r.setdefault("who", d["solution"]["who"])
            for k, label in (("claim", "主張"), ("accepts", "可反駁"), ("reply", "回應")):
                if k not in r:
                    raise self.at(r, f"【辯解】缺少「{label}」")
        # 試藥與調藥的「獲得」引擎只收 1 張卡（yakushi_core.js runTest／giveRemedy）
        for o, where in [(t, "【試藥 " + t["evidence"] + "】") for t in d["tests"]] + [(p, "病人 " + p["id"]) for p in d["patients"]]:
            if "gives" in o:
                if len(o["gives"]) != 1:
                    raise self.at(o, f"{where} 的「獲得」只能寫 1 張卡")
                o["gives"] = o["gives"][0]
        for p in d["patients"]:
            if "remedy" not in p:
                raise self.at(p, f"病人 {p['id']} 沒寫「解方」")
        for q in d["puzzles"]:
            if not q["answer"]:
                raise self.at(q, f"疑點 {q['id']} 沒寫「答案」")
            if len(q["answer"]) > 4 or len(set(q["answer"])) != len(q["answer"]):
                raise self.at(q, f"疑點 {q['id']} 的「答案」要 1～4 張不重複的卡")
            if not q["gives"]:
                raise self.at(q, f"疑點 {q['id']} 沒寫「獲得」（想通後得到的卡，通常是推論卡）")
        for sk in d["skits"]:
            if not sk["when"]:
                raise self.at(sk, f"小劇場 {sk['id']} 沒寫「時機」")
            if not sk["lines"]:
                raise self.at(sk, f"小劇場 {sk['id']} 沒有對白")
        if d["aftermath"] is not None and not d["aftermath"]["lines"]:
            raise ScriptError(f"{self.name}: 【餘韻】沒有對白")
        for pr in d["presses"]:
            if not pr["lines"]:
                raise self.at(pr, f"【追問 {pr['spot']}】沒有對白")
            pr.setdefault("cost", 0 if pr["card"] else 1)
        for f in d["follows"]:
            if not f["npc"]:
                raise self.at(f, f"【跟上去 {f['id']}】沒寫「對象」")
            if not f["gives"]:
                raise self.at(f, f"【跟上去 {f['id']}】沒寫「獲得」")
            if not f["lines"]:
                raise self.at(f, f"【跟上去 {f['id']}】沒有對白")
        self.check_refs(d)
        self.check_reach(d)
        self.check_meta(d)
        return d

    def check_refs(self, d: dict) -> None:
        cards = set(d["cards"])
        places = {p["id"] for p in d["places"]}

        def card_ok(ref: str) -> bool:
            return ref.startswith("herb:") or ref in cards

        def need(ref: str, where: str, obj: object = None) -> None:
            if not card_ok(ref):
                raise self.at(obj, f"{where} 用到不存在的卡片「{ref}」")

        if d["startPlace"] not in places:
            raise ScriptError(f"{self.name}: 起點「{d['startPlace']}」不是任何【場所】的 id")
        for c in d["cast"]:
            if c not in self.cast.values():
                raise ScriptError(f"{self.name}: 登場人物「{c}」不在 yakushi_cast.js")
        for ref in d["startCards"]:
            need(ref, "起始卡")
        seen_spots: set[str] = set()
        for p in d["places"]:
            for s in p["spots"]:
                if s["id"] in seen_spots:
                    raise self.at(s, f"調查點 {s['id']} 重複")
                seen_spots.add(s["id"])
                for ref in s.get("requires", []) + s["gives"]:
                    need(ref, f"調查點 {s['id']}", s)
        for cid, c in d["cards"].items():
            if "of" in c:
                need(c["of"], f"卡片 {cid} 的「屬於」", c)
        for t in d["tests"]:
            need(t["evidence"], "【試藥】", t)
            if "gives" in t:
                need(t["gives"], "【試藥】的「獲得」", t)
        for pt in d["patients"]:
            if "gives" in pt:
                need(pt["gives"], f"病人 {pt['id']} 的「獲得」", pt)
        for k in ("who", "what", "how", "why"):
            need(d["solution"][k], "【正解】", d["solution"])
        for r in d["rebuttals"]:
            for ref in r["accepts"]:
                need(ref, "【辯解】的「可反駁」", r)
            if r["who"] not in self.cast.values() and r["who"] not in cards:
                raise self.at(r, f"【辯解】的「對象」「{r['who']}」不是人物，也不是卡片 id")
        if d["deep"]:
            for o in d["deep"]["options"]:
                if "card" not in o:
                    raise self.at(o, f"深層選項 {o['key']} 沒寫「卡片」")
                need(o["card"], f"深層選項 {o['key']}", o)
        puzzles = {q["id"] for q in d["puzzles"]}
        spots = {s["id"]: s for p in d["places"] for s in p["spots"]}
        for q in d["puzzles"]:
            for ref in q["requires"] + q["answer"] + q["gives"]:
                need(ref, f"疑點 {q['id']}", q)
        for qid in d["requiredPuzzles"]:
            if qid not in puzzles:
                raise ScriptError(f"{self.name}: 「必要疑點」的「{qid}」不是任何【疑點】的 id")
        for sk in d["skits"]:
            w = sk["when"]
            if w["type"] == "card":
                need(w["ref"], f"小劇場 {sk['id']} 的「時機」", sk)
            elif w["type"] in ("solved", "missed") and w["ref"] not in puzzles:
                raise self.at(sk, f"小劇場 {sk['id']} 的「時機」用到不存在的疑點「{w['ref']}」")
            elif w["type"] == "spot" and w["ref"] not in spots:
                raise self.at(sk, f"小劇場 {sk['id']} 的「時機」用到不存在的調查點「{w['ref']}」")
        for pr in d["presses"]:
            sp = spots.get(pr["spot"])
            if not sp:
                raise self.at(pr, f"【追問 {pr['spot']}】的調查點不存在")
            if sp["kind"] != "talk":
                raise self.at(pr, f"【追問 {pr['spot']}】只能接在【問話】上，{pr['spot']} 是【查看】")
            if pr["card"]:
                need(pr["card"], f"【追問 {pr['spot']}】出示的卡", pr)
            elif pr["gives"]:
                raise self.at(pr, f"【追問 {pr['spot']}】其他：出示錯的卡不能「獲得」東西")
            for ref in pr["gives"]:
                need(ref, f"【追問 {pr['spot']}】的「獲得」", pr)
        follow_cards: set[str] = set()
        for f in d["follows"]:
            for ref in f["requires"] + f["gives"]:
                need(ref, f"【跟上去 {f['id']}】", f)
            follow_cards |= set(f["gives"])
        # 跟上去要碰對日子與時段，錯過就拿不到：「只有跟上去拿得到」的卡只能當額外證據。
        # reach() 不算跟上去，所以 reach 拿不到、跟上去給的卡，就是只有跟上去拿得到的卡。
        only_follow = follow_cards - set(reach(d)["cards"])
        critical = [(ref, f"疑點 {q['id']}") for q in d["puzzles"] for ref in q["requires"] + q["answer"]] \
            + [(ref, f"調查點 {s['id']} 的「需要」") for p in d["places"] for s in p["spots"] for ref in s.get("requires", [])] \
            + [(d["solution"][k], "【正解】") for k in ("who", "what", "how", "why")]
        for ref, where in critical:
            if ref in only_follow:
                raise ScriptError(f"{self.name}: {where} 用到只有【跟上去】才拿得到的卡 {ref}；"
                                  "跟上去錯過時段就拿不到，只能當額外證據（同一張卡也能從調查點等拿到就沒問題）")

    # ---- 可取得性（與 tools/yakushi_check/cases_check.js 同樣的規則，給寫手提早看到）----
    def check_reach(self, d: dict) -> None:
        r = reach(d)
        for q in d["puzzles"]:
            if q["id"] not in r["solved"]:
                miss = [x for x in q["requires"] + q["answer"] if x not in r["cards"]]
                raise self.at(q, f"疑點 {q['id']} 解不開：拿不到 " + "、".join(miss))
        for pr in d["presses"]:
            if pr["card"] and (pr["card"] not in r["cards"] or pr["spot"] not in r["spots"]):
                raise self.at(pr, f"【追問 {pr['spot']}】出示 {pr['card']}：這張卡或這個問話永遠拿不到／去不了")
        for sk in d["skits"]:
            w = sk["when"]
            ok = {"start": True, "board": True, "card": w["ref"] in r["cards"], "solved": w["ref"] in r["solved"],
                  "missed": w["ref"] in r["visible"], "spot": w["ref"] in r["spots"], "time": True}[w["type"]]
            if not ok:
                raise self.at(sk, f"小劇場 {sk['id']} 永遠不會播（時機的條件達不到）")
        for k, label in (("who", "誰"), ("what", "用什麼"), ("how", "怎麼下手"), ("why", "為什麼")):
            if d["solution"][k] not in r["cards"]:
                raise self.at(d["solution"], f"【正解】的「{label}」{d['solution'][k]} 拿不到")
        for i, rb in enumerate(d["rebuttals"], 1):
            if not any(x in r["cards"] for x in rb["accepts"]):
                raise self.at(rb, f"第 {i} 輪【辯解】沒有拿得到的卡可以反駁")
        # 信賴不夠時看不到「信賴」調查點：正解、必要疑點、辯解都不能只靠它們（M5e）
        nt = reach(d, with_trust=False)
        for qid in d["requiredPuzzles"]:
            if qid not in nt["solved"]:
                q = next(x for x in d["puzzles"] if x["id"] == qid)
                raise self.at(q, f"必要疑點 {qid} 只能靠有「信賴」條件的調查點解開（信賴不夠就卡關）")
        for k, label in (("who", "誰"), ("what", "用什麼"), ("how", "怎麼下手"), ("why", "為什麼")):
            if d["solution"][k] not in nt["cards"]:
                raise self.at(d["solution"], f"【正解】的「{label}」{d['solution'][k]} 只能靠有「信賴」條件的調查點取得（信賴不夠就卡關）")
        for i, rb in enumerate(d["rebuttals"], 1):
            if not any(x in nt["cards"] for x in rb["accepts"]):
                raise self.at(rb, f"第 {i} 輪【辯解】只能靠有「信賴」條件的調查點反駁（信賴不夠就卡關）")
        # 有「時段」「日」的調查點：回顧模式的時辰可能到不了，也不能只靠它們（qa 2026-12-17）
        tt = reach(d, with_time=False)
        for qid in d["requiredPuzzles"]:
            if qid not in tt["solved"]:
                q = next(x for x in d["puzzles"] if x["id"] == qid)
                raise self.at(q, f"必要疑點 {qid} 只能靠有「時段」「日」條件的調查點解開（時間不對就卡關）")
        for k, label in (("who", "誰"), ("what", "用什麼"), ("how", "怎麼下手"), ("why", "為什麼")):
            if d["solution"][k] not in tt["cards"]:
                raise self.at(d["solution"], f"【正解】的「{label}」{d['solution'][k]} 只能靠有「時段」「日」條件的調查點取得（時間不對就卡關）")
        for i, rb in enumerate(d["rebuttals"], 1):
            if not any(x in tt["cards"] for x in rb["accepts"]):
                raise self.at(rb, f"第 {i} 輪【辯解】只能靠有「時段」「日」條件的調查點反駁（時間不對就卡關）")
        # 調藥失敗、病人被太醫接手（失去證言）也不能卡關（設計文件 §5.3「不會失敗」）
        np = reach(d, with_patients=False)
        for qid in d["requiredPuzzles"]:
            if qid not in np["solved"]:
                q = next(x for x in d["puzzles"] if x["id"] == qid)
                raise self.at(q, f"必要疑點 {qid} 只能靠病人的證言解開（病人被太醫接手就卡關）")
        for k, label in (("who", "誰"), ("what", "用什麼"), ("how", "怎麼下手"), ("why", "為什麼")):
            if d["solution"][k] not in np["cards"]:
                raise self.at(d["solution"], f"【正解】的「{label}」{d['solution'][k]} 只能靠病人的證言取得（病人被太醫接手就卡關）")
        for i, rb in enumerate(d["rebuttals"], 1):
            if not any(x in np["cards"] for x in rb["accepts"]):
                raise self.at(rb, f"第 {i} 輪【辯解】只能靠病人的證言反駁（病人被太醫接手就卡關）")

    # ---- 【需求】核對 ----
    def check_meta(self, d: dict) -> None:
        m = self.meta
        if not m:
            return
        strict = m.get("status", "草稿") != "草稿"
        for key, label, n in requirement_rows(d, m):
            lo, hi = m[key]
            if n < lo or (hi is not None and n > hi):
                want = f"{lo}～{hi}" if hi is not None else f"{lo} 以上"
                msg = f"{self.name}: 【需求】{label} 要 {want}，目前 {n}"
                if strict:
                    raise ScriptError(msg + f"（狀態「{m['status']}」不能交稿；還在寫就把狀態改成「草稿」）")
                self.warnings.append(msg)


def requirement_rows(d: dict, m: dict) -> list[tuple[str, str, int]]:
    """【需求】的每一項：(欄位, 名稱, 目前數量)。只列有寫的項目。"""
    spots = [s for p in d["places"] for s in p["spots"]]
    counts = {
        "n_spots": ("調查點", len(spots)),
        "n_talks": ("問話", sum(1 for s in spots if s["kind"] == "talk")),
        "n_puzzles": ("疑點", len(d["puzzles"])),
        "n_required": ("必要疑點", len(d["requiredPuzzles"])),
        "n_skits": ("小劇場", len(d["skits"])),
        "n_presses": ("追問", sum(1 for p in d["presses"] if p["card"])),
        "n_inferences": ("推論卡", sum(1 for c in d["cards"].values() if c.get("kind") == "inference")),
    }
    return [(k, counts[k][0], counts[k][1]) for k in REQ_FIELDS if k in m]


def reach(d: dict, with_patients: bool = True, with_trust: bool = True, with_time: bool = True) -> dict:
    """反覆套用「拿到 A 才能拿到 B」直到不再變化。回傳拿得到的卡、去得了的調查點、解得開／看得到的疑點，
    以及每張卡最早在第幾輪拿到（layer，大綱的「取得順序」用）。鑑定一律當作鑑定正確。"""
    cards: dict[str, int] = {c: 0 for c in d["startCards"]}
    spots: set[str] = set()
    solved: set[str] = set()
    visible: set[str] = set()
    layer = 0

    def has(x: str) -> bool:
        return x in cards

    while True:
        layer += 1
        new: list[str] = []
        for p in d["places"]:
            for s in p["spots"]:
                if all(has(x) for x in s.get("requires", [])) and (with_trust or not s.get("trust")) \
                        and (with_time or not (s.get("slots") or s.get("day"))):
                    spots.add(s["id"])
                    new += s["gives"]
        for cid, c in d["cards"].items():
            if c.get("herb") and has(cid):
                new.append("herb:" + c["herb"])
        for t in d["tests"]:
            if t.get("gives") and has(t["evidence"]):
                new.append(t["gives"])
        if with_patients:
            new += [pt["gives"] for pt in d["patients"] if pt.get("gives")]
        for q in d["puzzles"]:
            if all(has(x) for x in q["requires"]):
                visible.add(q["id"])
                if all(has(x) for x in q["answer"]):
                    solved.add(q["id"])
                    new += q["gives"]
        for pr in d["presses"]:
            if pr["card"] and pr["spot"] in spots and has(pr["card"]):
                new += pr["gives"]
        added = [x for x in dict.fromkeys(new) if x not in cards]
        if not added:
            break
        for x in added:
            cards[x] = layer
    return {"cards": cards, "spots": spots, "solved": solved, "visible": visible}


PERSON_RE = re.compile(r"^【\s*人物\s+(\S+?)\s*】\s*(.*)$")


def parse_full(text: str, name: str = "<劇本>", cast: dict[str, str] | None = None) -> _Parser:
    """解析並檢查；回傳 parser（.d＝案件資料、.meta＝【需求】、.warnings＝警告）。有錯就丟 ScriptError。"""
    base = cast if cast is not None else load_cast()
    lines = text.lstrip("\ufeff").splitlines()
    # 預掃描【人物 id】名字：本案配角在檔案任何位置宣告，前面的對白就能用他的名字當說話者
    local = dict(base)
    people: dict[str, dict] = {}
    for i, raw in enumerate(lines, 1):
        m = PERSON_RE.match(raw.strip())
        if not m:
            continue
        pid, pname = m.group(1), m.group(2).strip()
        where = f"{name}:{i}: "
        if not ID_RE.match(pid):
            raise ScriptError(where + f"id「{pid}」只能用英文小寫、數字、底線")
        if not re.fullmatch(r"[\u4e00-\u9fff・]{1,8}", pname) or pname in NARRATOR or pname in ALL_FIELD_NAMES:
            raise ScriptError(where + "【人物】要寫 id 與名字：名字只能用中文字（可含「・」）、8 字以內，"
                              "不能叫「旁白」或欄位名稱，例如【人物 qiuwen】秋紋")
        if pid in base or pname in base:
            raise ScriptError(where + f"人物「{pname}」（{pid}）和 yakushi_cast.js 的主要人物撞名或撞 id；主要人物不用再宣告")
        if pid in people or pname in local:
            raise ScriptError(where + f"人物「{pname}」（{pid}）重複宣告")
        people[pid] = {"name": pname}
        local[pid] = pid
        local[pname] = pid
    p = _Parser(name, local)
    p.d["people"] = people
    for i, raw in enumerate(lines, 1):
        p.lineno = i
        p.line(raw)
    p.lineno = 0
    p.finish()
    for pl in p.d["places"]:   # 沒寫「背景」的場所：有 <案件id>_<場所id>.webp 就自動用（圖晚一點才交時，放進資料夾就好）
        auto = f"{p.d['id']}_{pl['id']}"
        if not pl.get("bg") and (SCENE_DIR / f"{auto}.webp").is_file():
            pl["bg"] = auto
    return p


def parse(text: str, name: str = "<劇本>", cast: dict[str, str] | None = None) -> dict:
    return parse_full(text, name, cast).d


# ---- 大綱（給寫手與審稿的人看：一眼看出流程、取得順序與需求是否達成）----
HERB_JS = ROOT / "static_src"


def load_herb_names() -> dict[str, str]:
    out: dict[str, str] = {}
    for f in sorted(HERB_JS.glob("yakushi_herbs_*.js")):
        for hid, name in re.findall(r'id:\s*"([a-z0-9_]+)",\s*name:\s*"([^"]+)"', f.read_text(encoding="utf-8")):
            out[hid] = name
    return out


def _cjk(t: str) -> int:
    return sum(1 for ch in t if "\u4e00" <= ch <= "\u9fff")


def count_chars(d: dict) -> int:
    """玩家看得到的中文字數（不算 id、欄位名、註解、【需求】）。全作目標十萬字（擴張計畫 §11）。"""
    texts: list[str] = [d["title"]]

    def lines(ls: list) -> None:
        texts.extend(x["text"] for x in ls)

    for k in ("intro", "truth", "outro"):
        lines(d["story"][k])
    lines(d["monologue"])
    for pl in d["places"]:
        texts.append(pl["name"])
        for sp in pl["spots"]:
            texts += [sp["label"], sp.get("text", "")]
    for c in d["cards"].values():
        texts += [c["name"], c.get("text", "")]
    for t in d["tests"]:
        texts.append(t.get("text", ""))
    for pt in d["patients"]:
        texts += [pt["name"], pt.get("text", "")]
    for r in d["rebuttals"]:
        texts += [r["claim"], r["reply"]]
    if d["deep"]:
        texts.append(d["deep"]["label"])
        lines(d["deep"]["none"])
        for op in d["deep"]["options"]:
            lines(op["monologue"])
    for q in d["puzzles"]:
        texts += [q["question"], q.get("hint", "")]
        lines(q["lines"])
        if q.get("miss"):
            texts.append(q["miss"]["text"])
    for sk in d["skits"]:
        texts.append(sk["title"])
        lines(sk["lines"])
    for pr in d["presses"]:
        lines(pr["lines"])
    return sum(_cjk(t) for t in texts)


WHEN_TEXT = {"start": "開場後", "card": "取得 {} 後", "solved": "解開 {} 後", "missed": "答錯 {} 時", "spot": "查看 {} 前", "board": "推理前"}


def outline(p: _Parser, herbs: dict[str, str] | None = None) -> str:
    d, m = p.d, p.meta
    herbs = herbs if herbs is not None else load_herb_names()
    id2name = {v: k for k, v in p.cast.items() if k != v}
    r = reach(d)

    def nm(ref: str | None) -> str:
        if not ref:
            return "—"
        if ref.startswith("herb:"):
            return f"{ref}（{herbs.get(ref[5:], '?')}）"
        c = d["cards"].get(ref)
        if c:
            return f"{ref}（{c['name']}）"
        return f"{ref}（{id2name[ref]}）" if ref in id2name else ref

    def refs(xs: list[str]) -> str:
        return "、".join(nm(x) for x in xs) if xs else "—"

    def nlines(ls: list) -> str:
        return f"{len(ls)} 行"

    o: list[str] = []
    o.append(f"═══ {p.name}　【案件 {d['id']}】{d['title']}")
    o.append(f"時辰 {d['hours']}／起點 {d['startPlace']}／登場 " + "、".join(id2name.get(c, c) for c in d["cast"]))
    if d["startCards"]:
        o.append("起始卡：" + refs(d["startCards"]))
    o.append(f"負責：{m.get('owner', '—')}　狀態：{m.get('status', '草稿' if m else '（沒有【需求】）')}　玩家看得到的中文字：約 {count_chars(d):,}")
    if d["people"]:
        o.append("本案配角：" + "、".join(f"{k}（{v['name']}・{v.get('role', '')}）" for k, v in d["people"].items()))
    rows = requirement_rows(d, m) if m else []
    if rows:
        o.append("")
        o.append("■ 需求檢查")
        for key, label, n in rows:
            lo, hi = m[key]
            ok = n >= lo and (hi is None or n <= hi)
            want = f"{lo}～{hi}" if hi is not None else f"{lo} 以上"
            o.append(f"  {'○' if ok else '✗'} {label}：{n}（要 {want}）")
    if m.get("text"):
        o.append("  委託說明：" + m["text"].replace("\n", "\n            "))
    o.append("")
    o.append(f"■ 開場 {nlines(d['story']['intro'])}")
    pressed: dict[str, list] = {}
    for pr in d["presses"]:
        pressed.setdefault(pr["spot"], []).append(pr)
    skit_at: dict[str, list] = {}
    for sk in d["skits"]:
        if sk["when"]["type"] == "spot":
            skit_at.setdefault(sk["when"]["ref"], []).append(sk)
    for pl in d["places"]:
        o.append("")
        o.append(f"■ 場所 {pl['id']}　{pl['name']}" + (f"（背景 {pl['bg']}）" if pl.get("bg") else ""))
        for sp in pl["spots"]:
            mark = "問" if sp["kind"] == "talk" else "看"
            cost = sp.get("cost", 1)
            reachable = "" if sp["id"] in r["spots"] else "　⚠ 去不了"
            o.append(f"  [{mark}] {sp['id']}　{sp['label']}　時辰 {cost}" + ("" if sp.get("pos") else "　（沒寫位置）") + reachable)
            if sp.get("requires"):
                o.append(f"        需要：{refs(sp['requires'])}")
            if sp["gives"]:
                o.append(f"        得到：{refs(sp['gives'])}")
            for sk in skit_at.get(sp["id"], []):
                o.append(f"        ▶ 先播小劇場 {sk['id']}「{sk['title']}」")
            for pr in pressed.get(sp["id"], []):
                head = f"出示 {nm(pr['card'])}" if pr["card"] else "其他（出示錯的卡）"
                o.append(f"        └ 追問：{head}　時辰 {pr['cost']}" + (f" → 得到 {refs(pr['gives'])}" if pr["gives"] else "") + f"　{nlines(pr['lines'])}")
    if d["puzzles"]:
        o.append("")
        o.append("■ 疑點（夜的思考）")
        for q in d["puzzles"]:
            req = "【必要】" if q["id"] in d["requiredPuzzles"] else ""
            o.append(f"  {q['id']}{req}　{q['question']}")
            o.append(f"        出現：{refs(q['requires']) if q['requires'] else '一開始'}")
            o.append(f"        答案：{' ＋ '.join(nm(x) for x in q['answer'])}")
            o.append(f"        得到：{refs(q['gives'])}　解開對白 {nlines(q['lines'])}" + ("　有答錯台詞" if q.get("miss") else ""))
            if q.get("hint"):
                o.append(f"        提示：{q['hint']}")
    others = [sk for sk in d["skits"] if sk["when"]["type"] != "spot"]
    if others:
        o.append("")
        o.append("■ 小劇場")
        for sk in others:
            w = WHEN_TEXT[sk["when"]["type"]].format(nm(sk["when"]["ref"]) if sk["when"]["ref"] else "")
            o.append(f"  {sk['id']}「{sk['title']}」　時機：{w}　{nlines(sk['lines'])}")
    if d["tests"] or d["patients"]:
        o.append("")
        o.append("■ 試藥／病人")
        for t in d["tests"]:
            meth = {v: k for k, v in METHODS.items()}[t["method"]]
            o.append(f"  試藥 {nm(t['evidence'])} × {meth}" + (f" → 得到 {nm(t['gives'])}" if t.get("gives") else ""))
        for pt in d["patients"]:
            o.append(f"  病人 {pt['id']}　{pt['name']}　解方 " + "、".join(herbs.get(h, h) for h in pt["remedy"]) + f" → 得到 {nm(pt.get('gives'))}")
    o.append("")
    sol = d["solution"]
    o.append("■ 推理板正解" + ("（必要疑點：" + "、".join(d["requiredPuzzles"]) + " 全部解開才能進推理板）" if d["requiredPuzzles"] else ""))
    for k, label in (("who", "誰"), ("what", "用什麼"), ("how", "怎麼下手"), ("why", "為什麼")):
        o.append(f"  {label}：{nm(sol[k])}")
    o.append("■ 指認")
    for i, rb in enumerate(d["rebuttals"], 1):
        o.append(f"  {i}. {rb['claim']}　← {refs(rb['accepts'])}")
    if d["deep"]:
        o.append(f"■ 深層：{d['deep']['label']}　選項 " + "、".join(f"{x['key']}={nm(x['card'])}" for x in d["deep"]["options"]))
    o.append(f"■ 結案：真相 {nlines(d['story']['truth'])}／結尾 {nlines(d['story']['outro'])}／獨語 {nlines(d['monologue'])}")
    # 取得順序：第 N 輪才拿得到＝要先拿到前一輪的東西（觀察分幾層）
    o.append("")
    o.append("■ 取得順序（第幾層才拿得到；層數越多，觀察越深）")
    by: dict[int, list[str]] = {}
    for c, lv in r["cards"].items():
        by.setdefault(lv, []).append(c)
    for lv in sorted(by):
        o.append(f"  第 {lv} 層：" + "、".join(nm(x) for x in by[lv]))
    unused = [c for c in d["cards"] if c not in r["cards"]]
    if unused:
        o.append("  ⚠ 拿不到的卡：" + "、".join(nm(x) for x in unused))
    if p.warnings:
        o.append("")
        o.append("■ 警告")
        o += ["  " + w for w in p.warnings]
    return "\n".join(o)


def to_js(d: dict, source: str) -> str:
    body = json.dumps(d, ensure_ascii=False, indent=1)
    return (
        f"// 由 generate.py 從 site_src/yakushi_story/{source} 產生，請改劇本檔，不要改這個檔案。\n"
        "(function () {\n"
        '  "use strict";\n'
        '  var root = typeof window !== "undefined" ? window : globalThis;\n'
        f"  var DEF = {body};\n"
        '  if (typeof module !== "undefined" && module.exports) module.exports = DEF;\n'
        "  if (root.PriTestYakushiCore) root.PriTestYakushiCore.registerCase(DEF);\n"
        "})();\n"
    )


CALENDAR_FILE = "calendar.txt"
CALENDAR_JS = "yakushi_calendar.js"
HOURS_PER_DAY = 12          # 與 static_src/yakushi_core.js 的 HOURS_PER_DAY 一致
CASE_SLACK_DAYS = 1         # 與 static_src/yakushi_core.js 的 CASE_SLACK_DAYS 一致
_CAL_HEAD = re.compile(r"^【(卷|劇情日)\s+([^】\s]+)】\s*(.*)$")


def _min_days(hours: int) -> int:
    return max(1, -(-hours // HOURS_PER_DAY))


def parse_calendar(text: str, name: str, case_hours: dict[str, int], place_ids: set[str] | None = None) -> dict:
    """日曆檔 → {"volumes": [...], "entries": [...]}。case_hours：案件 id → 劇本的「時辰」，依 CASE_FILES 的順序。"""
    volumes: list[dict] = []
    entries: list[dict] = []
    cur: dict | None = None
    cur_line = 0

    def err(lineno: int, msg: str) -> ScriptError:
        return ScriptError(f"{name}:{lineno}: {msg}")

    def num(lineno: int, key: str, value: str) -> int:
        if not re.fullmatch(r"\d+", value):
            raise err(lineno, f"「{key}」要寫數字：{value}")
        return int(value)

    for lineno, raw in enumerate(text.splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("//"):
            continue
        m = _CAL_HEAD.match(line)
        if m:
            kind, ident, title = m.groups()
            cur_line = lineno
            if kind == "卷":
                vid = num(lineno, "卷", ident)
                if any(v["id"] == vid for v in volumes):
                    raise err(lineno, f"【卷 {vid}】重複")
                cur = {"id": vid, "title": title.strip(), "season": ""}
                volumes.append(cur)
            else:
                if ident not in case_hours:
                    raise err(lineno, f"不認得的案件 {ident}（要是 CASE_FILES 裡的案件）")
                if any(e["caseId"] == ident for e in entries):
                    raise err(lineno, f"【劇情日 {ident}】重複")
                cur = {"caseId": ident, "volume": None, "day": None, "days": None, "place": None, "_line": lineno}
                entries.append(cur)
            continue
        if cur is None or "：" not in line:
            raise err(lineno, f"看不懂這一行：{line}")
        key, value = (x.strip() for x in line.split("：", 1))
        if "season" in cur and key == "季節":
            cur["season"] = value
        elif "caseId" in cur and key == "卷":
            cur["volume"] = num(lineno, key, value)
        elif "caseId" in cur and key == "日":
            cur["day"] = num(lineno, key, value)
        elif "caseId" in cur and key == "期限":
            cur["days"] = num(lineno, key, value)
        elif "caseId" in cur and key == "季節":
            cur["season"] = value
        elif "caseId" in cur and key == "節日":
            if value not in FESTIVALS:
                raise err(lineno, f"「節日」只能寫：{'、'.join(FESTIVALS)}（要新增請改 yakushi_script.py 的 FESTIVALS）：{value}")
            cur["festival"] = {"name": value, "id": FESTIVALS[value]}
        elif "caseId" in cur and key == "場景":
            # 固定用哪個時段的插圖，日曆的時間照走（使用者指定 2026-12-22：深夜的案件固定用夜景）
            if value not in SLOT_NAMES:
                raise err(lineno, f"「場景」只能寫：早、午、暮、夜：{value}")
            cur["light"] = SLOT_NAMES[value]
        elif "caseId" in cur and key == "地點":
            if not ID_RE.match(value):
                raise err(lineno, f"「地點」要寫地圖上的地點 id：{value}")
            cur["place"] = value
        else:
            raise err(lineno, f"這裡不能寫「{key}」")

    vol_ids = {v["id"] for v in volumes}
    lines = {e["caseId"]: e["_line"] for e in entries}
    for e in entries:
        ln = e.pop("_line")
        if e["volume"] is None or e["day"] is None:
            raise err(ln, f"【劇情日 {e['caseId']}】要寫「卷」與「日」")
        if e["day"] < 1:
            raise err(ln, f"【劇情日 {e['caseId']}】的「日」要從 1 開始")
        if e["volume"] not in vol_ids:
            raise err(ln, f"【劇情日 {e['caseId']}】的卷 {e['volume']} 沒有宣告（要先寫【卷 {e['volume']}】）")
        need = _min_days(case_hours[e["caseId"]])
        if e["days"] is None:
            e["days"] = need + CASE_SLACK_DAYS
        elif e["days"] < need:
            raise err(ln, f"【劇情日 {e['caseId']}】期限 {e['days']} 天不夠：劇本要 {case_hours[e['caseId']]} 時辰，至少 {need} 天")
    seen = [e["caseId"] for e in entries]
    for cid in case_hours:
        if cid not in seen:
            raise err(cur_line or 1, f"日曆少了案件 {cid}")
    order = list(case_hours)
    entries.sort(key=lambda e: order.index(e["caseId"]))
    for a, b in zip(entries, entries[1:]):
        if b["day"] < a["day"] + a["days"]:
            raise err(cur_line or 1, f"{b['caseId']} 的劇情日（第 {b['day']} 日）和 {a['caseId']} 的期限（到第 {a['day'] + a['days'] - 1} 日）重疊")
    for e in entries:
        if place_ids is None:
            if e["place"] is None:
                del e["place"]
            continue
        if e["place"] is None:
            raise err(lines[e["caseId"]], f"【劇情日 {e['caseId']}】要寫「地點」（內廷地圖上的地點 id）")
        if e["place"] not in place_ids:
            raise err(lines[e["caseId"]], f"【劇情日 {e['caseId']}】的地點 {e['place']} 不是地圖上的地點")
    return {"volumes": volumes, "entries": entries}


ART_JS = "yakushi_art.js"
ART_TOD = ("dusk", "night")   # 時段差分圖的後綴（docs/yakushi_art_fix_v1.md §1.1、§1.3；早不畫）


def load_art() -> dict:
    """掃描 static_src/images/yakushi：{"scenes": {底圖檔名: [有的時段差分]}, "portraits": [立繪與表情差分檔名], "sprites": [地圖人偶檔名], "herbs": [有圖鑑插圖的藥材 id], "formulas": [方劑 id], "customs": [風物 id]}。
    差分圖（<底圖>_dusk／_night）一定要有底圖；沒有圖的時段由畫面疊色代替。"""
    names = sorted(p.stem for p in SCENE_DIR.glob("*.webp")) if SCENE_DIR.is_dir() else []
    have = set(names)
    scenes: dict[str, list[str]] = {}
    for n in names:
        suf = next((s for s in ART_TOD if n.endswith("_" + s)), None)
        if suf and n[: -len(suf) - 1] in have:
            continue
        scenes[n] = [s for s in ART_TOD if f"{n}_{s}" in have]
    for n in names:
        suf = next((s for s in ART_TOD if n.endswith("_" + s)), None)
        if suf and n[: -len(suf) - 1] not in have:
            raise ScriptError(f"時段差分圖 {n}.webp 沒有底圖 {n[: -len(suf) - 1]}.webp")
    portraits = sorted(p.stem for p in PORTRAIT_DIR.glob("*.webp")) if PORTRAIT_DIR.is_dir() else []
    sprites = sorted(p.stem for p in SPRITE_DIR.glob("*.webp")) if SPRITE_DIR.is_dir() else []
    herb_art = sorted(p.stem for p in HERB_ART_DIR.glob("*.webp")) if HERB_ART_DIR.is_dir() else []
    bad = [h for h in herb_art if h not in load_herb_names()]
    if bad:
        raise ScriptError("圖鑑插圖的檔名要是藥材 id：" + "、".join(bad))
    # 方劑（fm_*）、風物（cu_*）的小圖（2026-12-28）：檔名＝id，對不上就擋下（不然圖放了也不會出現）
    small = {}
    for key, folder, src, head in (("formulas", FORMULA_ART_DIR, "formula", "方劑"), ("customs", CUSTOM_ART_DIR, "codex", "風物")):
        small[key] = sorted(p.stem for p in folder.glob("*.webp")) if folder.is_dir() else []
        ids = set(re.findall(rf"(?m)^【{head} ([a-z0-9_]+)】", "\n".join(p.read_text(encoding="utf-8") for p in (STORY_DIR / src).glob("*.txt"))))
        wrong = [n for n in small[key] if n not in ids]
        if wrong:
            raise ScriptError(f"{head}小圖的檔名要是{head} id：" + "、".join(wrong))
    return {"scenes": scenes, "portraits": portraits, "sprites": sprites, "herbs": herb_art, **small}


def art_to_js(art: dict) -> str:
    body = json.dumps(art, ensure_ascii=False, indent=1)
    return (
        "// 由 generate.py 掃描 static_src/images/yakushi 產生（有哪些插圖、時段差分與立繪），不要改這個檔案。\n"
        "(function () {\n"
        '  "use strict";\n'
        '  var root = typeof window !== "undefined" ? window : globalThis;\n'
        f"  root.PriTestYakushiArt = {body};\n"
        "})();\n"
    )


def calendar_to_js(cal: dict) -> str:
    body = json.dumps(cal, ensure_ascii=False, indent=1)
    return (
        f"// 由 generate.py 從 site_src/yakushi_story/{CALENDAR_FILE} 產生，請改日曆檔，不要改這個檔案。\n"
        "(function () {\n"
        '  "use strict";\n'
        '  var root = typeof window !== "undefined" ? window : globalThis;\n'
        f"  var DEF = {body};\n"
        '  if (typeof module !== "undefined" && module.exports) module.exports = DEF;\n'
        "  if (root.PriTestYakushiCore) root.PriTestYakushiCore.registerCalendar(DEF);\n"
        "})();\n"
    )


def load_calendar(case_defs: dict[str, dict], place_ids: set[str] | None = None) -> dict:
    """case_defs：案件 id → 轉換後的案件資料（依 CASE_FILES 順序）。"""
    hours = {cid: d["hours"] for cid, d in case_defs.items()}
    return parse_calendar((STORY_DIR / CALENDAR_FILE).read_text(encoding="utf-8"), CALENDAR_FILE, hours, place_ids)


def build(out_dir: Path) -> list[str]:
    """轉換全部劇本與日曆到 out_dir，回傳輸出的檔名。有錯就丟 ScriptError；【需求】未達成（草稿）只印警告。"""
    cast = load_cast()
    out_dir.mkdir(parents=True, exist_ok=True)
    written = []
    defs: dict[str, dict] = {}
    for src, dst in CASE_FILES:
        p = parse_full((STORY_DIR / src).read_text(encoding="utf-8"), src, cast)
        for w in p.warnings:
            print("劇本警告：" + w)
        (out_dir / dst).write_text(to_js(p.d, src), encoding="utf-8")
        defs[p.d["id"]] = p.d
        written.append(dst)
    from site_src import yakushi_world as yw   # 延後 import：yakushi_world 用到這個檔案的常數
    world = yw.load_world(cast)
    cal = load_calendar(defs, {p["id"] for p in world["places"]})
    yw.check_links(world, defs, cal)
    from site_src import yakushi_bonds as yb   # 延後 import，理由同 yakushi_world
    from site_src import yakushi_items as yi
    herbs = load_herb_names()
    formulas = yi.load_formulas(herbs)
    yb.load_bonds(world, set(defs), cast, herbs, formulas)
    from site_src import yakushi_daily as yd   # 延後 import，理由同 yakushi_world
    daily = yd.load_daily(world, cast)
    from site_src import yakushi_events as ye   # 延後 import，理由同 yakushi_world
    ye.load_events(world, cast, herbs, defs)   # 風物冊會用到小事件 id，要在 load_items 之前
    yi.load_items(world, daily, cast, herbs, set(defs), formulas, max([v["id"] for v in cal["volumes"]] or [1]))
    from site_src import yakushi_scenes as yc   # 延後 import，理由同 yakushi_world
    yc.load_scenes(world, cast, herbs, defs, cal)
    (out_dir / yd.DAILY_JS).write_text(yd.daily_to_js(daily), encoding="utf-8")
    (out_dir / CALENDAR_JS).write_text(calendar_to_js(cal), encoding="utf-8")
    (out_dir / yw.WORLD_JS).write_text(yw.world_to_js(world), encoding="utf-8")
    (out_dir / ART_JS).write_text(art_to_js(load_art()), encoding="utf-8")
    written += [CALENDAR_JS, yw.WORLD_JS, yd.DAILY_JS, ART_JS]
    return written


def _source(arg: str) -> Path:
    """「case1.txt」→ yakushi_story/case1.txt；其他路徑照用（寫手的投稿可以放在別處先檢查）。"""
    path = Path(arg)
    return path if path.is_file() else STORY_DIR / arg


def main(argv: list[str]) -> int:
    # Windows 日文／中文主控台（cp932 等）印不出部分繁中字，統一用 UTF-8 輸出
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    try:
        if "--out" in argv:
            out = Path(argv[argv.index("--out") + 1])
            names = build(out)
            print("已輸出：" + "、".join(names))
            return 0
        cast = load_cast()
        files = [a for a in argv if not a.startswith("--")] or [src for src, _ in CASE_FILES]
        herbs = load_herb_names() if "--outline" in argv else None
        total_chars = 0
        for f in files:
            path = _source(f)
            if not path.is_file():
                raise ScriptError(f"找不到劇本檔 {f}")
            p = parse_full(path.read_text(encoding="utf-8"), path.name, cast)
            if herbs is not None:
                print(outline(p, herbs))
                print()
                total_chars += count_chars(p.d)
            else:
                for w in p.warnings:
                    print("劇本警告：" + w)
        if herbs is None:
            if not [a for a in argv if not a.startswith("--")]:
                defs = {}
                for src, _ in CASE_FILES:
                    d = parse_full((STORY_DIR / src).read_text(encoding="utf-8"), src, cast).d
                    defs[d["id"]] = d
                from site_src import yakushi_world as yw
                world = yw.load_world(cast)
                cal = load_calendar(defs, {p["id"] for p in world["places"]})
                yw.check_links(world, defs, cal)
                print("日曆檢查通過")
                print("地圖與人物檢查通過")
                from site_src import yakushi_bonds as yb
                from site_src import yakushi_items as yi
                hn = load_herb_names()
                fms = yi.load_formulas(hn)
                yb.load_bonds(world, set(defs), cast, hn, fms)
                print("支線與人物頁檢查通過")
                from site_src import yakushi_daily as yd
                daily = yd.load_daily(world, cast)
                print("日課檢查通過")
                from site_src import yakushi_events as ye
                ye.load_events(world, cast, hn, defs)
                print("小事件檢查通過")
                yi.load_items(world, daily, cast, hn, set(defs), fms, max([v["id"] for v in cal["volumes"]] or [1]))
                print("藥箱、方劑、委託、風物檢查通過")
                from site_src import yakushi_scenes as yc
                yc.load_scenes(world, cast, hn, defs, cal)
                print("幕間檢查通過")
            print(f"劇本檢查通過（{len(files)} 份）")
        elif len(files) > 1:
            print(f"合計：{len(files)} 份，玩家看得到的中文字約 {total_chars:,}（全作目標 100,000）")
    except ScriptError as e:
        print("劇本錯誤：" + str(e))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
