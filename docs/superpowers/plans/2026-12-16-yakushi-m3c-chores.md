# 少女藥師 M3c「日課」Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 每天早上可以到地圖上的地點做一種日課（下女工作的選擇題），拿到工錢、藥材或出宮許可，讓案件之外的日子也有事做。

**Architecture:**
- 新的劇本檔種類 `site_src/yakushi_story/daily/<日課>.txt`。一種日課一個檔，檔裡是一個【日課】和多個【日課題】。
- 新轉換器 `site_src/yakushi_daily.py` 把它們轉成 `yakushi_daily.js`。
- 新規則模組 `static_src/yakushi_chores.js`（`window.PriTestYakushiChores`）負責：
  - 判斷今天能不能做日課。
  - 用確定性的方式出題（同一天、同一個存檔，出的題目一定一樣）。
  - 作答、發獎勵、耗時間。
- 畫面沿用 M3b 的地圖：
  - 地點面板多一顆「日課」鈕。
  - 先播題目的演出，再進新的選擇畫面（`ui.screen === "chore"`）。
  - 答完播結果，回地圖。

> **實作後註記（2026-12-16）**：QA 之後修正了示範題的對白、出題種子（改用日課 id）、藥材「又見到了」等；本計畫內的題目與程式片段是當初的版本，以實際檔案為準。

**Tech Stack:** Vanilla ES5 IIFE、Python 轉換器、Node `assert` 檢查、Playwright（`ui_check.js`）。

## Global Constraints

- **依據**：
  - `docs/yakushi_expansion_plan.md` §2.2（早上做日課）、§2.3（案件中途也能做日課）、§4.1（5 種日課）、§5.5（日課題語法）、§9（M3c＝日課 5 種，選擇題）、§10 決定 E（先做選擇題）。
  - M3a（時間）、M3b（地圖）已完成。
- **M3c 的規則**（暫定數值集中在 `yakushi_chores.js` 檔頭）：
  - 只能在「早」時段做，一天一次（`CHORE_SLOT = "morning"`）。
  - 做日課耗 1 時段（3 時辰），走 `Core.passTime`。所以有進行中的案件時，也會扣案件時辰；推理中（`busy`）不能做。
  - 不管答對答錯都有工錢 `CHORE_BASE_PAY = 1` 文；答對再加上「獲得」寫的東西。
  - 出題：先從「還沒答對過」的題目裡選，全部答對過就從全部題目裡選。用「日數＋日課序號」算索引，同一天重開遊戲不會換題。
- **M3c 的「獲得」只有三種**（其他的等後面的分期）：
  - `錢 N`：存檔 `money`。
  - `許可 N`：出宮許可點數，存檔 `passes`；M6 才用得到。
  - `藥材 id或名字`：記進藥材冊（`herbsSeen`）；真正放進藥箱是 M5。
  - 信賴（M4）、八卦帳、案件線索都不在 M3c。八卦先寫在「對了」的對白裡。
- **5 種日課**（§4.1 的表），對應 M3b 的地圖地點：

  | 日課 | 地點 |
  |---|---|
  | 洗衣 `laundry` | 浣衣局 `laundry` |
  | 搬藥 `carry` | 太醫署 `clinic` |
  | 灑掃 `sweep` | 御花園 `garden` |
  | 膳房幫忙 `kitchen` | 膳房 `kitchen` |
  | 跑腿 `errand` | 宮門 `gate` |

  每種先寫 3 題，共 15 題（工程寫的示範題；§6.1 的目標是每種 10 題，由寫手追加）。轉換器要求每種至少 `CHORE_MIN_QUESTIONS = 3` 題。
- 規則核心不碰 DOM、不讀寫 localStorage。
- 前綴：i18n 鍵 `ys_`、CSS `ys-`。樣式只放 `static_src/css/yakushi.css`。
- 存檔鍵維持 `pritest-yakushi-save`、`v: 2`。新增欄位 `money`、`passes`、`chores: {day, done}`，讀檔時補齊；壞資料丟掉。
- Playwright 一律用 `dispatchEvent`，開頁前寫入 `localStorage["pritest-pay-unlocked"]="1"`。
- 每個 Task 結束都要跑：
  ```
  PYTHONIOENCODING=utf-8 py -3 generate.py
  PYTHONIOENCODING=utf-8 py -3 -m site_src.yakushi_script
  node tools/yakushi_check/core_check.js
  node tools/yakushi_check/cases_check.js
  node tools/yakushi_check/map_check.js
  node tools/yakushi_check/chores_check.js      （Task 2 起）
  py -3 tools/yakushi_check/script_check.py
  ```
  - 動到畫面的 Task 另外要跑 `ui_check.js`：先開 `py -3 -m http.server 8974 --directory dist`，跑完再關掉。
- 用 Git Bash 的 heredoc 寫含 `\n`、`\\` 的 Python 字串時，反斜線會被吃掉（M3a、M3b 都踩過）。改用 Edit 工具，或寫成 scratchpad 的 .py 檔再執行。
- 只推 `private`（`git push -q private main`）。不用 `git add -A`，不提交 `docs/story_raw/`。
- commit 訊息用繁體中文，結尾加：
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_0192jMoiuNwKBzjerUC8T3t4
  ```
- 完成後交 `qa` subagent 驗證。

## 檔案結構

| 檔案 | 變更 |
|---|---|
| `site_src/yakushi_story/daily/{laundry,carry,sweep,kitchen,errand}.txt` | **新增**：日課與題目 |
| `site_src/yakushi_daily.py` | **新增**：日課檔轉換器 |
| `site_src/yakushi_script.py` | `build()`／`main()` 接上日課檔 |
| `site_src/yakushi_page.py` | 載入 `yakushi_chores.js`、`yakushi_daily.js` |
| `static_src/yakushi_chores.js` | **新增**：日課規則 |
| `static_src/yakushi_core.js` | 存檔欄位 `money`、`passes`、`chores` |
| `static_src/yakushi.js` | 地點面板的日課鈕、日課畫面、錢與許可的顯示 |
| `site_src/i18n_yakushi.py`、`static_src/css/yakushi.css` | 新字串、樣式 |
| `tools/yakushi_check/script_check.py` | 日課檔的正確與錯誤範例 |
| `tools/yakushi_check/chores_check.js` | **新增**：日課規則測試 |
| `tools/yakushi_check/core_check.js`、`cases_check.js`、`ui_check.js` | 存檔欄位、實際資料、畫面流程 |
| `docs/yakushi_script_guide.md`、`docs/yakushi_expansion_plan.md`、`site_src/version.py` | §12 日課檔寫法；§9 記錄完成；2.91.0 |

---

### Task 1：日課檔與轉換器

**Files:**
- Create: `site_src/yakushi_daily.py`
- Create: `site_src/yakushi_story/daily/laundry.txt`、`carry.txt`、`sweep.txt`、`kitchen.txt`、`errand.txt`
- Modify: `site_src/yakushi_script.py`（`build()`、`main()`）、`site_src/yakushi_page.py`
- Test: `tools/yakushi_check/script_check.py`
- Docs: `docs/yakushi_script_guide.md`（新增 §12）

**Interfaces:**
- Consumes：
  - `yakushi_world` 的 `_blocks`、`_say`、`_err`、`load_world`。
  - `yakushi_script` 的 `ScriptError`、`STORY_DIR`、`load_cast`、`load_herb_names`。
- Produces（`site_src/yakushi_daily.py`）：
  - 常數：`DAILY_DIR = "daily"`、`DAILY_JS = "yakushi_daily.js"`、`CHORE_MIN_QUESTIONS = 3`。
  - `parse_daily(text, name, place_ids, cast, herbs) -> dict`：一個檔案 → 一種日課。
  - `load_daily(world, cast=None, herbs=None) -> dict`：`{"types": [...]}`，依檔名排序。
  - `daily_to_js(daily) -> str`。
- 資料形狀（`yakushi_daily.js` 的 `DEF`，Task 2 依此讀取）：
  ```
  {types: [{id, name, place,
            questions: [{id, title, lines:[line], ask, options:[str], answer:int,
                         gives:[{kind:"money"|"pass", n} | {kind:"herb", id}],
                         right:[line], wrong:[line]}]}]}
  ```
  - `answer` 是正解在 `options` 裡的索引。
  - line 是 `{who: 人物id|null, text}`，和 M3b 相同。

日課檔的寫法：

```
// 負責：工程　狀態：完成
【日課 laundry】洗衣
地點：laundry

【日課題 laundry_01】袖口的黃漬
旁白：一件宮女的短襖，袖口沾著一圈黃漬，搓了也不太掉。
卯卯：（聞起來有點辛，有點土味。）
問：這是什麼染上去的？
選項：薑黃、雄黃、蛋黃
答案：薑黃
獲得：錢 2
對了：卯卯：薑黃，用皂角加熱水就洗得掉。是膳房的人吧。
錯了：旁白：搓了半天，黃漬還在。浣衣局的老宮女搖搖頭，換了一盆熱水。
```

- 【日課題】下面、「問」之前的對白，是題目的演出：選題目之前先播。
- 「問」顯示在選項上方。
- 「對了」「錯了」可以寫好幾行，每一行都是一句對白，格式是「說話者：內容」。

- [ ] **Step 1：寫會失敗的測試**

用 Edit 工具加在 `script_check.py` 最後的 `print(...)` 之前。在檔頭的 import 區加 `from site_src import yakushi_daily as yd  # noqa: E402`：

```python
DAILY_OK = """【日課 laundry】洗衣
地點：a

【日課題 l1】黃漬
旁白：袖口一圈黃。
問：這是什麼？
選項：薑黃、雄黃、蛋黃
答案：薑黃
獲得：錢 2、藥材 甘草、許可 1
對了：卯卯：薑黃。
對了：旁白：洗掉了。
錯了：旁白：沒洗掉。

【日課題 l2】紅點
問：這是什麼？
選項：紅花、胭脂
答案：胭脂
對了：卯卯：胭脂。
錯了：旁白：不對。

【日課題 l3】白粉
問：這是什麼？
選項：麵粉、石灰
答案：麵粉
對了：卯卯：麵粉。
錯了：旁白：不對。
"""


def daily_ok():
    d = yd.parse_daily(DAILY_OK, "laundry.txt", {"a", "b"}, ys.load_cast(), ys.load_herb_names())
    assert (d["id"], d["name"], d["place"]) == ("laundry", "洗衣", "a"), d
    q = d["questions"][0]
    assert q["lines"] == [{"who": None, "text": "袖口一圈黃。"}], q["lines"]
    assert (q["ask"], q["options"], q["answer"]) == ("這是什麼？", ["薑黃", "雄黃", "蛋黃"], 0)
    assert q["gives"] == [{"kind": "money", "n": 2}, {"kind": "herb", "id": "gancao"}, {"kind": "pass", "n": 1}], q["gives"]
    assert q["right"] == [{"who": "maomao", "text": "薑黃。"}, {"who": None, "text": "洗掉了。"}], q["right"]
    assert d["questions"][1]["gives"] == [] and d["questions"][1]["lines"] == [] and d["questions"][1]["answer"] == 1
    js = yd.daily_to_js({"types": [d]})
    assert "registerChores(DEF)" in js and "PriTestYakushiChores" in js


check("日課檔：正確範例", daily_ok)

# (說明, 錯的文字, 錯誤訊息要包含的字)
DAILY_BAD = [
    ("沒有【日課】", DAILY_OK.replace("【日課 laundry】洗衣\n地點：a\n", ""), "【日課】"),
    ("地點不在地圖上", DAILY_OK.replace("地點：a", "地點：zz"), "zz"),
    ("答案不在選項裡", DAILY_OK.replace("答案：薑黃", "答案：硃砂"), "選項"),
    ("只有一個選項", DAILY_OK.replace("選項：紅花、胭脂", "選項：胭脂"), "2～4"),
    ("選項重複", DAILY_OK.replace("選項：紅花、胭脂", "選項：胭脂、胭脂"), "重複"),
    ("沒寫問", DAILY_OK.replace("問：這是什麼？\n選項：紅花", "選項：紅花"), "問"),
    ("沒寫對了", DAILY_OK.replace("對了：卯卯：胭脂。\n", ""), "對了"),
    ("沒寫錯了", DAILY_OK.replace("錯了：旁白：沒洗掉。\n", ""), "錯了"),
    ("獲得寫錯", DAILY_OK.replace("獲得：錢 2", "獲得：金子 2"), "錢 N"),
    ("藥材不存在", DAILY_OK.replace("藥材 甘草", "藥材 仙丹"), "仙丹"),
    ("題目太少", DAILY_OK[:DAILY_OK.index("【日課題 l3】")], "至少 3 題"),
    ("題目 id 重複", DAILY_OK.replace("【日課題 l3】", "【日課題 l2】"), "重複"),
    ("問之後還有對白", DAILY_OK.replace("問：這是什麼？\n選項：薑黃", "問：這是什麼？\n旁白：多的一句。\n選項：薑黃"), "「問」之後"),
]


def daily_bad(text, needle):
    def fn():
        try:
            yd.parse_daily(text, "laundry.txt", {"a", "b"}, ys.load_cast(), ys.load_herb_names())
        except ys.ScriptError as e:
            assert needle in str(e), str(e)
            assert str(e).startswith("laundry.txt"), str(e)
            return
        raise AssertionError("沒有被擋下")
    return fn


for label, text, needle in DAILY_BAD:
    check("日課檔錯誤：" + label, daily_bad(text, needle))


def real_daily():
    w = yw.load_world(ys.load_cast())
    d = yd.load_daily(w)
    assert [t["id"] for t in d["types"]] == ["carry", "errand", "kitchen", "laundry", "sweep"], d["types"]
    for t in d["types"]:
        assert len(t["questions"]) >= yd.CHORE_MIN_QUESTIONS, t["id"]


check("yakushi_story/daily 通過", real_daily)
```

- [ ] **Step 2：跑測試，確認失敗**

Run: `py -3 tools/yakushi_check/script_check.py`
Expected: `ModuleNotFoundError: No module named 'site_src.yakushi_daily'`。

- [ ] **Step 3：實作 `site_src/yakushi_daily.py`**

```python
"""少女藥師的獨語：日課檔轉換器（M3c）。

daily/<日課>.txt（一個【日課】＋多個【日課題】）→ yakushi_daily.js。
寫法見 docs/yakushi_script_guide.md §12；設計見 docs/yakushi_expansion_plan.md §4.1、§5.5。
"""

from __future__ import annotations

import json
import re

from site_src.yakushi_script import STORY_DIR, ScriptError, load_cast, load_herb_names
from site_src.yakushi_world import _blocks, _err, _say

DAILY_DIR = "daily"
DAILY_JS = "yakushi_daily.js"
CHORE_MIN_QUESTIONS = 3
KINDS = {"日課": {"地點"}, "日課題": {"問", "選項", "答案", "獲得"}}
_LIST = re.compile(r"[、,，]+")
_LINE_FIELD = re.compile(r"^(對了|錯了)\s*[：:]\s*(.+)$")


def _gives(b: dict, value: str, line: int, herbs: dict[str, str]) -> list[dict]:
    by_name = {v: k for k, v in herbs.items()}
    out = []
    for part in (x.strip() for x in _LIST.split(value) if x.strip()):
        m = re.fullmatch(r"(錢|許可)\s*(\d+)", part)
        if m and int(m.group(2)) > 0:
            out.append({"kind": "money" if m.group(1) == "錢" else "pass", "n": int(m.group(2))})
            continue
        m = re.fullmatch(r"藥材\s*(\S+)", part)
        if m:
            hid = m.group(1) if m.group(1) in herbs else by_name.get(m.group(1))
            if not hid:
                raise _err(b, f"藥材「{m.group(1)}」不在藥材資料裡（寫 id 或名字，例如 gancao 或 甘草）", line)
            out.append({"kind": "herb", "id": hid})
            continue
        raise _err(b, f"「獲得」只能寫：錢 N、許可 N、藥材 名字（用「、」分隔）：{part}", line)
    return out


def parse_daily(text: str, name: str, place_ids: set[str], cast: dict[str, str], herbs: dict[str, str]) -> dict:
    blocks = _blocks(text, name, KINDS)
    heads = [b for b in blocks if b["kind"] == "日課"]
    if len(heads) != 1:
        raise ScriptError(f"{name}: 一個日課檔要剛好一個【日課】（例：【日課 laundry】洗衣）")
    h = heads[0]
    if h["body"]:
        raise _err(h, "【日課】不能寫正文", h["body"][0][1])
    if not h["title"]:
        raise _err(h, "【日課】要寫名稱，例如【日課 laundry】洗衣")
    if "地點" not in h["fields"]:
        raise _err(h, "【日課】要寫「地點」（地圖上的地點 id）")
    place, ln = h["fields"]["地點"]
    if place not in place_ids:
        raise _err(h, f"「地點」{place} 不是地圖上的地點", ln)
    out = {"id": h["id"], "name": h["title"], "place": place, "questions": []}
    seen: set[str] = set()
    for b in blocks:
        if b["kind"] != "日課題":
            continue
        if b["id"] in seen:
            raise _err(b, f"【日課題 {b['id']}】重複")
        seen.add(b["id"])
        f = b["fields"]
        for need in ("問", "選項", "答案"):
            if need not in f:
                raise _err(b, f"【日課題 {b['id']}】要寫「{need}」")
        ask_line = f["問"][1]
        lines, right, wrong = [], [], []
        for s, lno in b["body"]:
            m = _LINE_FIELD.match(s)
            if m:
                (right if m.group(1) == "對了" else wrong).append(_say(m.group(2).strip(), cast))
            elif lno > ask_line:
                raise _err(b, f"「問」之後只能寫選項、答案、獲得、對了、錯了：{s[:20]}", lno)
            else:
                lines.append(_say(s, cast))
        opts_v, opts_ln = f["選項"]
        options = [x.strip() for x in _LIST.split(opts_v) if x.strip()]
        if not 2 <= len(options) <= 4:
            raise _err(b, "「選項」要寫 2～4 個，用「、」分隔", opts_ln)
        if len(set(options)) != len(options):
            raise _err(b, "「選項」重複", opts_ln)
        ans_v, ans_ln = f["答案"]
        if ans_v not in options:
            raise _err(b, f"「答案」{ans_v} 不在「選項」裡", ans_ln)
        if not right:
            raise _err(b, f"【日課題 {b['id']}】要寫「對了：」（答對時的對白）")
        if not wrong:
            raise _err(b, f"【日課題 {b['id']}】要寫「錯了：」（答錯時的對白）")
        out["questions"].append({
            "id": b["id"], "title": b["title"], "lines": lines, "ask": f["問"][0], "options": options,
            "answer": options.index(ans_v), "gives": _gives(b, *f["獲得"], herbs) if "獲得" in f else [],
            "right": right, "wrong": wrong,
        })
    if len(out["questions"]) < CHORE_MIN_QUESTIONS:
        raise ScriptError(f"{name}: 日課 {out['id']} 至少 {CHORE_MIN_QUESTIONS} 題（現在 {len(out['questions'])} 題）")
    return out


def load_daily(world: dict, cast: dict[str, str] | None = None, herbs: dict[str, str] | None = None) -> dict:
    cast = cast if cast is not None else load_cast()
    herbs = herbs if herbs is not None else load_herb_names()
    place_ids = {p["id"] for p in world["places"]}
    types, ids = [], set()
    for p in sorted((STORY_DIR / DAILY_DIR).glob("*.txt")):
        name = f"{DAILY_DIR}/{p.name}"
        t = parse_daily(p.read_text(encoding="utf-8"), name, place_ids, cast, herbs)
        if t["id"] in ids:
            raise ScriptError(f"{name}: 日課 {t['id']} 和別的檔案重複")
        ids.add(t["id"])
        types.append(t)
    qids = [q["id"] for t in types for q in t["questions"]]
    dup = sorted({x for x in qids if qids.count(x) > 1})
    if dup:
        raise ScriptError(f"{DAILY_DIR}: 日課題 id 在不同檔案重複：{'、'.join(dup)}")
    return {"types": types}


def daily_to_js(daily: dict) -> str:
    body = json.dumps(daily, ensure_ascii=False, indent=1)
    return (
        "// 由 generate.py 從 site_src/yakushi_story/daily 產生，請改日課檔，不要改這個檔案。\n"
        "(function () {\n"
        '  "use strict";\n'
        '  var root = typeof window !== "undefined" ? window : globalThis;\n'
        f"  var DEF = {body};\n"
        '  if (typeof module !== "undefined" && module.exports) module.exports = DEF;\n'
        "  if (root.PriTestYakushiChores) root.PriTestYakushiChores.registerChores(DEF);\n"
        "})();\n"
    )
```

注意：`_blocks` 用 `_FIELD` 判斷欄位，只認 `KINDS` 裡的名稱。所以「對了：」「錯了：」「卯卯：」都會進 `body`，上面的程式再自己分。

- [ ] **Step 4：寫日課檔（15 題）**

`site_src/yakushi_story/daily/laundry.txt`：

```
// 負責：工程　狀態：完成（示範題，寫手可追加）
【日課 laundry】洗衣
地點：laundry

【日課題 laundry_01】袖口的黃漬
旁白：一件宮女的短襖，袖口沾著一圈黃漬，搓了也不太掉。
卯卯：（聞起來有點辛，有點土味。）
問：這是什麼染上去的？
選項：薑黃、雄黃、蛋黃
答案：薑黃
獲得：錢 2
對了：卯卯：薑黃。用皂角加熱水就洗得掉。是膳房的人吧。
錯了：旁白：搓了半天，黃漬還在。浣衣局的老宮女搖搖頭，換了一盆熱水。

【日課題 laundry_02】衣襟的淡紅水漬
旁白：一條素色的帕子，角上一片淡紅，邊緣暈開，像是水打翻了。
卯卯：（湊近一點，有股藥味，不是脂粉香。）
問：這片淡紅是什麼？
選項：紅花、胭脂、血
答案：紅花
獲得：錢 1、藥材 紅花
對了：卯卯：紅花泡的水。誰在喝這個……記下來。
錯了：旁白：洗衣的宮女笑了：「胭脂哪有這股苦味？」

【日課題 laundry_03】褲腳的白粉
旁白：一條褲腳沾著白粉，一碰到水就黏成糊。
問：這是什麼？
選項：石灰、麵粉、香灰
答案：麵粉
獲得：錢 2
對了：卯卯：麵粉。遇水成糊，石灰不會這樣。是膳房揉麵的人。
錯了：旁白：白粉越搓越黏，糊了一手。
```

`carry.txt`：

```
// 負責：工程　狀態：完成（示範題，寫手可追加）
【日課 carry】搬藥
地點：clinic

【日課題 carry_01】甜的那一味
周太醫：藥單上寫「甘草三錢」。你、你去櫃子裡揀，別揀錯！
旁白：櫃上三個抽屜，一個是黃色的根片，聞著甜；一個是黃得發亮的根，苦得嗆鼻；一個是黃褐色的大塊。
問：哪一個是甘草？
選項：甜的黃色根片、發亮的苦根、黃褐色的大塊
答案：甜的黃色根片
獲得：錢 1、藥材 甘草
對了：周太醫：嗯……對了。你家是開藥鋪的？
錯了：周太醫：錯、錯了！那是黃連！這要是送去給娘娘……

【日課題 carry_02】斷面有花紋
周太醫：再來，「桔梗」。
旁白：三種切片。一種斷面有一圈一圈的紋路，像一朵菊花；一種白而粉；一種黃白色、有油點。
問：哪一個是桔梗？
選項：斷面像菊花的、白而粉的、有油點的
答案：斷面像菊花的
獲得：錢 1、藥材 桔梗
對了：卯卯：菊花心。桔梗的斷面都是這樣。
錯了：周太醫：不、不對，那是白芷……你剛剛不是說你懂嗎？

【日課題 carry_03】頭圓尾細
周太醫：最後一味，「當歸」。
旁白：一種根，頭圓、身粗、尾巴分成好幾條，香氣很濃；一種根塊有一節一節的疙瘩；一種是長條的白色根。
問：哪一個是當歸？
選項：頭圓尾細香氣濃、一節一節的疙瘩、長條的白根
答案：頭圓尾細香氣濃
獲得：錢 1、藥材 當歸
對了：周太醫：好、好，今天沒出錯。
錯了：周太醫：唉……拿來，我自己揀。
```

`sweep.txt`：

```
// 負責：工程　狀態：完成（示範題，寫手可追加）
【日課 sweep】灑掃
地點：garden

【日課題 sweep_01】假山邊的黃花
旁白：假山邊一叢黃色小花被人踩爛了，斷掉的莖流出白白的汁。
問：這是什麼花？
選項：菊花、金銀花、蒲公英
答案：蒲公英
獲得：錢 1、藥材 蒲公英
對了：卯卯：蒲公英。根曬乾能入藥，順手收起來。
錯了：旁白：你把花掃進了畚箕。好像有點可惜。

【日課題 sweep_02】池邊的葉子
旁白：池邊落了一地葉子，揉碎了有一股清涼的氣味，鼻子一下子通了。
問：這是什麼葉子？
選項：薄荷、艾葉、魚腥草
答案：薄荷
獲得：錢 1、藥材 薄荷
對了：卯卯：薄荷。誰在這裡摘了又丟掉？
錯了：旁白：你聞了聞，還是想不起來，就掃進去了。

【日課題 sweep_03】亭子下的香灰
旁白：亭子下有一小堆灰，裡面有沒燒完的葉梗，一股熟悉的苦香。
問：燒的是什麼？
選項：檀香、艾葉、麝香
答案：艾葉
獲得：錢 2、藥材 艾葉
對了：卯卯：艾葉。有人在這裡燻艾——是在驅蟲，還是在祛什麼？
錯了：旁白：灰被風吹散了，什麼也看不出來。
```

`kitchen.txt`：

```
// 負責：工程　狀態：完成（示範題，寫手可追加）
【日課 kitchen】膳房幫忙
地點：kitchen

【日課題 kitchen_01】兩罐杏仁
旁白：架上兩罐杏仁。一罐顆粒大、扁、嚐起來香甜；一罐小、尖、帶著苦味。
旁白：廚房的大娘說：「做杏仁酪，拿一罐來。」
問：哪一罐不能直接拿去做點心？
選項：甜的那罐、苦的那罐
答案：苦的那罐
獲得：錢 1、藥材 苦杏仁
對了：卯卯：苦杏仁生吃會中毒。這罐要收到藥櫃那邊。
錯了：旁白：大娘一把搶過罐子：「要命啦！這是苦的！」

【日課題 kitchen_02】解暑的湯
旁白：今天要給各宮送解暑的湯。桌上有綠豆、赤小豆、黃豆。
問：解暑湯用哪一種？
選項：綠豆、赤小豆、黃豆
答案：綠豆
獲得：錢 2、藥材 綠豆
對了：旁白：一大鍋綠豆湯熬好了，滿屋子都是清香。
錯了：旁白：大娘瞪了你一眼：「你要讓娘娘們喝豆漿嗎？」

【日課題 kitchen_03】去魚腥
旁白：今天的菜是蒸魚。大娘說：「拿去魚腥的來，要新鮮多汁的。」
問：拿哪一種？
選項：生薑、乾薑、花椒
答案：生薑
獲得：錢 1、藥材 生薑
對了：卯卯：生薑。乾薑性燥，拿來蒸魚就太辣了。
錯了：旁白：魚蒸出來，一股怪味。大娘嘆了口氣。
```

`errand.txt`（這種日課考記憶。題目的演出播完才出現選項，選擇時看不到口信）：

```
// 負責：工程　狀態：完成（示範題，寫手可追加）
【日課 errand】跑腿
地點：gate

【日課題 errand_01】長樂宮的燈
秦尚宮：去宮門告訴守衛：長樂宮今晚要三盞燈、兩壺熱水，酉時前送到。
問：到了宮門，你要怎麼轉述？
選項：三盞燈兩壺水、兩盞燈三壺水、三盞燈三壺水
答案：三盞燈兩壺水
獲得：錢 1、許可 1
對了：韓當：……嗯。記下了。
錯了：韓當：……兩盞？長樂宮那邊不是這樣說的。

【日課題 errand_02】周太醫的陳皮
周太醫：你去宮門說一聲，太醫署申時前要一斤陳皮，別、別忘了。
問：到了宮門，你要怎麼轉述？
選項：申時前一斤、酉時前一斤、申時前半斤
答案：申時前一斤
獲得：許可 1
對了：旁白：守衛點點頭，在簿子上寫了一筆。
錯了：旁白：守衛皺眉：「太醫署剛剛才派人來說過，不是這樣。」

【日課題 errand_03】送回的被褥
秦尚宮：浣衣局的被褥，明早送回西偏殿。不是東邊，別送錯。
問：到了宮門，你要怎麼轉述？
選項：明早送西偏殿、明早送東偏殿、今晚送西偏殿
答案：明早送西偏殿
獲得：錢 1、許可 1
對了：旁白：守衛把話傳了下去。
錯了：旁白：第二天，東偏殿多了一堆被褥。秦尚宮的臉色很難看。
```

（選項用「、」分隔，所以選項本身不能含「、」：上面的跑腿題寫成「三盞燈兩壺水」而不是「三盞燈、兩壺水」。）

- [ ] **Step 5：接上建置**

`site_src/yakushi_script.py` 的 `build()`，在 `yw.check_links(world, defs, cal)` 之後加：

```python
    from site_src import yakushi_daily as yd   # 延後 import，理由同 yakushi_world
    daily = yd.load_daily(world, cast)
```

寫檔處加：

```python
    (out_dir / yd.DAILY_JS).write_text(yd.daily_to_js(daily), encoding="utf-8")
```

`written += [CALENDAR_JS, yw.WORLD_JS]` 改成 `written += [CALENDAR_JS, yw.WORLD_JS, yd.DAILY_JS]`。

`main()` 檢查分支，在 `print("地圖與人物檢查通過")` 之後加：

```python
                from site_src import yakushi_daily as yd
                yd.load_daily(world, cast)
                print("日課檢查通過")
```

`site_src/yakushi_page.py`：

```python
from site_src.yakushi_daily import DAILY_JS
...
YAKUSHI_CASE_SCRIPTS = tuple(dst for _, dst in CASE_FILES) + (CALENDAR_JS, WORLD_JS, DAILY_JS)
```

- [ ] **Step 6：跑測試，確認通過**

```
py -3 tools/yakushi_check/script_check.py
```
Expected: 原本的 96 項，加上日課的 15 項（正確範例 1、錯誤 13、實際檔案 1），共 111 passed。

```
PYTHONIOENCODING=utf-8 py -3 -m site_src.yakushi_script
```
Expected: 輸出「日課檢查通過」。

```
PYTHONIOENCODING=utf-8 py -3 generate.py && grep -o "yakushi_daily.js" dist/yakushi/index.html
```
Expected: 有輸出 `yakushi_daily.js`。

- [ ] **Step 7：文件**

在 `docs/yakushi_script_guide.md` 最後新增「## 12. 日課檔（M3c 起）」，內容：
- 範例：上面的 `laundry.txt` 全文。
- 規則：
  - 一種日課一個檔，放在 `site_src/yakushi_story/daily/`。檔裡剛好一個【日課】。
  - 每種至少 3 題。題目 id 全作不能重複。
  - 【日課題】下面、「問」之前的對白是題目的演出，選擇前先播；跑腿這種考記憶的題，選擇時看不到演出。
  - 「選項」2～4 個，用「、」分隔，**所以選項本身不能含「、」**。「答案」要和其中一個選項一字不差。
  - 「獲得」只能寫：`錢 N`、`許可 N`（出宮許可點數）、`藥材 名字或id`。M3c 時藥材只記進藥材冊，M5 才放進藥箱。
  - 答錯也有工錢 1 文；「獲得」只在答對時給。
  - 「對了：」「錯了：」可以寫好幾行，每行一句「說話者：內容」。

- [ ] **Step 8：Commit**

```bash
git add site_src/yakushi_daily.py site_src/yakushi_story/daily/*.txt site_src/yakushi_script.py site_src/yakushi_page.py tools/yakushi_check/script_check.py docs/yakushi_script_guide.md
git commit -m "feat(yakushi): M3c 日課檔與轉換器"
```

---

### Task 2：日課規則與存檔

**Files:**
- Create: `static_src/yakushi_chores.js`
- Modify: `static_src/yakushi_core.js`（`newSave`、`normalizeSave`）
- Modify: `site_src/yakushi_page.py`（`YAKUSHI_SCRIPTS` 在 `"yakushi.js"` 之前加 `"yakushi_chores.js"`）
- Test: Create `tools/yakushi_check/chores_check.js`；Modify `core_check.js`、`cases_check.js`

**Interfaces:**
- Consumes：
  - Task 1 的資料形狀。
  - `Core.clockOf`、`Core.passTime`、`Core.activeRun`、`Core.HOURS_PER_SLOT`。
- Produces（`window.PriTestYakushiChores`，Task 3 使用）：
  - 常數：`CHORE_SLOT = "morning"`、`CHORE_BASE_PAY = 1`。
  - 資料：
    - `registerChores(def)`、`getChores() → {types}`
    - `type(id) → type|null`、`typeAt(placeId) → type|null`
  - 狀態：
    - `doneToday(save) → bool`
    - `available(save) → {ok:true} | {error:"slot"|"done"|"busy"}`
  - 出題與作答：
    - `questionFor(save, typeId) → question|null`
    - `answer(save, typeId, qid, optionIndex) → {ok, correct, lines, pay, gives} | {error:"slot"|"done"|"busy"|"bad"}`
      - `lines`：答對時是 `right`，答錯時是 `wrong`。
      - `gives`：答對時才有。
  - 存檔（Core）：
    - `save.money`、`save.passes`（整數 ≥ 0）
    - `save.chores = {day: 上一次做日課的日子（0＝沒做過）, done: {qid: 1（答對過）| 0（只答錯過）}}`

- [ ] **Step 1：寫會失敗的測試 `tools/yakushi_check/chores_check.js`**

```js
// 少女藥師的獨語（yakushi）日課規則檢查（M3c）。執行：node tools/yakushi_check/chores_check.js
"use strict";
var path = require("path"), assert = require("assert");
var SRC = path.join(__dirname, "..", "..", "static_src");
global.PriTestYakushiHerbs = require(path.join(SRC, "yakushi_herbs.js"));
var Core = require(path.join(SRC, "yakushi_core.js"));
global.PriTestYakushiCore = Core;
var Ch = require(path.join(SRC, "yakushi_chores.js"));
var passed = 0;
function test(name, fn) { fn(); passed++; console.log("ok - " + name); }

function q(id, gives) {
  return { id: id, title: id, lines: [{ who: null, text: "演出" }], ask: "問？", options: ["甲", "乙", "丙"], answer: 1,
    gives: gives || [], right: [{ who: null, text: "對" }], wrong: [{ who: null, text: "錯" }] };
}
Ch.registerChores({ types: [
  { id: "laundry", name: "洗衣", place: "a", questions: [q("l1", [{ kind: "money", n: 2 }, { kind: "pass", n: 1 }, { kind: "herb", id: "gancao" }]), q("l2"), q("l3")] },
  { id: "carry", name: "搬藥", place: "b", questions: [q("c1"), q("c2"), q("c3")] }
] });
Core.registerCase({ id: "case0", title: "測", hours: 6, startPlace: "p", cast: [], startCards: [], places: [{ id: "p", name: "p", spots: [] }], cards: {}, follows: [] });
Core.registerCalendar({ volumes: [{ id: 1, title: "一", season: "" }], entries: [{ caseId: "case0", volume: 1, day: 1, days: 2 }] });

test("typeAt／type", function () {
  assert.strictEqual(Ch.typeAt("a").id, "laundry");
  assert.strictEqual(Ch.typeAt("zz"), null);
  assert.strictEqual(Ch.type("carry").name, "搬藥");
});
test("available：只有早上、一天一次", function () {
  var s = Core.newSave();
  assert.deepStrictEqual(Ch.available(s), { ok: true });
  s.time = 3;
  assert.deepStrictEqual(Ch.available(s), { error: "slot" });
  s.time = 12; s.chores.day = 2;
  assert.deepStrictEqual(Ch.available(s), { error: "done" });
  assert.strictEqual(Ch.doneToday(s), true);
});
test("questionFor：同一天出同一題；先出還沒答對過的", function () {
  var s = Core.newSave(), a = Ch.questionFor(s, "laundry").id;
  assert.strictEqual(Ch.questionFor(s, "laundry").id, a, "同一天同一題");
  s.chores.done = { l1: 1, l2: 1 };
  assert.strictEqual(Ch.questionFor(s, "laundry").id, "l3", "只剩 l3 沒答對過");
  s.chores.done = { l1: 1, l2: 1, l3: 1 };
  assert.ok(["l1", "l2", "l3"].indexOf(Ch.questionFor(s, "laundry").id) >= 0, "全答對過就從全部選");
  assert.strictEqual(Ch.questionFor(s, "zz"), null);
});
test("answer 答對：工錢＋獲得、耗 1 時段、記錄", function () {
  var s = Core.newSave();
  var r = Ch.answer(s, "laundry", "l1", 1);
  assert.strictEqual(r.ok, true); assert.strictEqual(r.correct, true); assert.strictEqual(r.lines[0].text, "對");
  assert.strictEqual(r.pay, Ch.CHORE_BASE_PAY);
  assert.strictEqual(s.money, Ch.CHORE_BASE_PAY + 2); assert.strictEqual(s.passes, 1); assert.strictEqual(s.herbsSeen.gancao, true);
  assert.strictEqual(s.time, 3); assert.strictEqual(s.chores.day, 1); assert.strictEqual(s.chores.done.l1, 1);
  assert.deepStrictEqual(Ch.answer(s, "laundry", "l2", 1), { error: "slot" }, "已經不是早上");
  s.time = 12;
  assert.ok(Ch.answer(s, "carry", "c1", 1).ok, "隔天早上可以再做");
});
test("answer 答錯：只有工錢；已答對過的題不會被改成 0", function () {
  var s = Core.newSave();
  var r = Ch.answer(s, "laundry", "l1", 0);
  assert.strictEqual(r.correct, false); assert.strictEqual(r.lines[0].text, "錯"); assert.deepStrictEqual(r.gives, []);
  assert.strictEqual(s.money, Ch.CHORE_BASE_PAY); assert.strictEqual(s.passes, 0); assert.strictEqual(s.herbsSeen.gancao, undefined);
  assert.strictEqual(s.chores.done.l1, 0);
  s.time = 12; s.chores.done.l2 = 1;
  Ch.answer(s, "laundry", "l2", 0);
  assert.strictEqual(s.chores.done.l2, 1);
});
test("answer：壞參數；推理中不能做；案件中做會扣案件時辰", function () {
  var s = Core.newSave();
  assert.deepStrictEqual(Ch.answer(s, "zz", "l1", 1), { error: "bad" });
  assert.deepStrictEqual(Ch.answer(s, "laundry", "c1", 1), { error: "bad" }, "別種日課的題");
  assert.deepStrictEqual(Ch.answer(s, "laundry", "l1", 9), { error: "bad" });
  var run = Core.startCase(s, "case0", { world: true });
  var h = run.hours;
  assert.ok(Ch.answer(s, "laundry", "l1", 1).ok);
  assert.strictEqual(run.hours, h - 3);
  var s2 = Core.newSave(), run2 = Core.startCase(s2, "case0", { world: true });
  run2.phase = "board";
  assert.deepStrictEqual(Ch.available(s2), { error: "busy" });
  assert.deepStrictEqual(Ch.answer(s2, "laundry", "l1", 1), { error: "busy" });
  assert.strictEqual(s2.money, 0);
});

console.log("\n" + passed + " passed");
```

- [ ] **Step 2：跑測試，確認失敗**

Run: `node tools/yakushi_check/chores_check.js`
Expected: `Cannot find module '.../yakushi_chores.js'`。

- [ ] **Step 3：Core 的存檔欄位**

`static_src/yakushi_core.js` 的 `newSave()`：

```js
  function newSave() { return { v: 2, time: 0, active: null, unlocked: ["case0"], cases: {}, herbsSeen: {}, monologues: {}, castSeen: {},
      world: { met: {}, observed: {}, talked: {} }, money: 0, passes: 0, chores: { day: 0, done: {} } }; }
```

`normalizeSave` 在 M3b 的 `raw.world` 區塊之後加：

```js
    ["money", "passes"].forEach(function (k) {   // M3c：錢、出宮許可
      var n = Math.floor(Number(raw[k]));
      if (isFinite(n) && n > 0) s[k] = n;
    });
    if (raw.chores && typeof raw.chores === "object" && !Array.isArray(raw.chores)) {
      var cd = Math.floor(Number(raw.chores.day));
      if (isFinite(cd) && cd > 0) s.chores.day = cd;
      if (raw.chores.done && typeof raw.chores.done === "object" && !Array.isArray(raw.chores.done)) s.chores.done = raw.chores.done;
    }
```

`core_check.js` 加：

```js
test("M3c：存檔的 money／passes／chores 補齊；壞資料丟掉", function () {
  var n = Core.newSave();
  assert.strictEqual(n.money, 0); assert.strictEqual(n.passes, 0); assert.deepStrictEqual(n.chores, { day: 0, done: {} });
  var s = Core.normalizeSave({ v: 2, money: 5.7, passes: -2, chores: { day: "3", done: { l1: 1 } } });
  assert.strictEqual(s.money, 5); assert.strictEqual(s.passes, 0); assert.deepStrictEqual(s.chores, { day: 3, done: { l1: 1 } });
  s = Core.normalizeSave({ v: 2, money: "abc", chores: [1] });
  assert.strictEqual(s.money, 0); assert.deepStrictEqual(s.chores, { day: 0, done: {} });
});
```

- [ ] **Step 4：實作 `static_src/yakushi_chores.js`**

```js
// 少女藥師的獨語（yakushi）：日課的規則（M3c，擴張計畫 §4.1）。不碰 DOM、不讀寫 localStorage。
// 題庫由 yakushi_daily.js（建置時從 site_src/yakushi_story/daily 產生）用 registerChores() 登記。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  function C() { return root.PriTestYakushiCore; }
  function own(o, k) { return !!o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k); }

  // ---- 暫定數值（試玩後調整）----
  var CHORE_SLOT = "morning";   // 日課只在早上做
  var CHORE_BASE_PAY = 1;       // 不論對錯的工錢（文）

  var chores = { types: [] };
  function registerChores(def) { chores = def && Array.isArray(def.types) ? def : { types: [] }; }
  function getChores() { return chores; }
  function type(id) { for (var i = 0; i < chores.types.length; i++) if (chores.types[i].id === id) return chores.types[i]; return null; }
  function typeAt(placeId) { for (var i = 0; i < chores.types.length; i++) if (chores.types[i].place === placeId) return chores.types[i]; return null; }

  function cs(save) {
    if (!save.chores || typeof save.chores !== "object" || Array.isArray(save.chores)) save.chores = { day: 0, done: {} };
    if (!save.chores.done || typeof save.chores.done !== "object" || Array.isArray(save.chores.done)) save.chores.done = {};
    return save.chores;
  }
  function today(save) { return C().clockOf(save.time).day; }
  function doneToday(save) { return cs(save).day === today(save); }
  function available(save) {
    if (C().clockOf(save.time).slot !== CHORE_SLOT) return { error: "slot" };
    if (doneToday(save)) return { error: "done" };
    var run = C().activeRun(save);
    if (run && run.phase !== "investigate") return { error: "busy" };
    return { ok: true };
  }
  // 確定性出題：同一天、同一個存檔一定是同一題
  function questionFor(save, typeId) {
    var t = type(typeId); if (!t || !t.questions.length) return null;
    var done = cs(save).done, idx = chores.types.indexOf(t);
    var pool = t.questions.filter(function (q) { return !(own(done, q.id) && done[q.id] === 1); });
    if (!pool.length) pool = t.questions;
    return pool[(today(save) * 7 + idx * 3) % pool.length];
  }
  function findQ(t, qid) { for (var i = 0; i < t.questions.length; i++) if (t.questions[i].id === qid) return t.questions[i]; return null; }
  function answer(save, typeId, qid, optionIndex) {
    var t = type(typeId), q = t ? findQ(t, qid) : null;
    if (!q || typeof optionIndex !== "number" || optionIndex < 0 || optionIndex >= q.options.length) return { error: "bad" };
    var av = available(save); if (av.error) return av;
    var c = cs(save), day = today(save);
    var r = C().passTime(save, C().HOURS_PER_SLOT);
    if (r.error) return r;
    var correct = optionIndex === q.answer;
    c.day = day;
    c.done[q.id] = correct || (own(c.done, q.id) && c.done[q.id] === 1) ? 1 : 0;
    save.money = (save.money || 0) + CHORE_BASE_PAY;
    var gives = correct ? q.gives.slice() : [];
    gives.forEach(function (g) {
      if (g.kind === "money") save.money += g.n;
      else if (g.kind === "pass") save.passes = (save.passes || 0) + g.n;
      else if (g.kind === "herb") save.herbsSeen[g.id] = true;
    });
    return { ok: true, correct: correct, lines: correct ? q.right : q.wrong, pay: CHORE_BASE_PAY, gives: gives };
  }

  var api = {
    CHORE_SLOT: CHORE_SLOT, CHORE_BASE_PAY: CHORE_BASE_PAY,
    registerChores: registerChores, getChores: getChores, type: type, typeAt: typeAt,
    doneToday: doneToday, available: available, questionFor: questionFor, answer: answer
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PriTestYakushiChores = api;
})();
```

`site_src/yakushi_page.py` 的 `YAKUSHI_SCRIPTS`，把 `"yakushi_map.js",` 改成 `"yakushi_map.js",\n    "yakushi_chores.js",`。檔頭 docstring 的載入順序也補上 chores 與 daily。

- [ ] **Step 5：cases_check 檢查實際資料**

在 M3b 的地圖測試之後加：

```js
// M3c：日課
var Chores = require(path.join(SRC, "yakushi_chores.js"));
Chores.registerChores(require(path.join(CASES, "yakushi_daily.js")));
test("日課：5 種，地點都在地圖上，每種至少 3 題，答案在選項範圍內", function () {
  var types = Chores.getChores().types;
  assert.deepStrictEqual(types.map(function (t) { return t.id; }).sort(), ["carry", "errand", "kitchen", "laundry", "sweep"]);
  types.forEach(function (t) {
    assert.ok(MapRules.place(t.place), t.id + " 的地點不在地圖上");
    assert.ok(t.questions.length >= 3, t.id);
    t.questions.forEach(function (q) {
      assert.ok(q.answer >= 0 && q.answer < q.options.length, q.id);
      q.gives.forEach(function (g) { if (g.kind === "herb") assert.ok(Herbs.get(g.id), q.id + " 的藥材 " + g.id); });
    });
  });
});
test("日課：每種都答對一次（每天早上做一種），錢、許可、藥材冊都有增加", function () {
  var s = Core.newSave();
  Chores.getChores().types.forEach(function (t, i) {
    s.time = i * Core.HOURS_PER_DAY;
    var q = Chores.questionFor(s, t.id), r = Chores.answer(s, t.id, q.id, q.answer);
    assert.ok(r.ok && r.correct, t.id);
  });
  assert.ok(s.money >= 5); assert.ok(s.passes >= 1); assert.ok(Object.keys(s.herbsSeen).length >= 1);
});
```

cases_check 檔頭已經 require 了 `yakushi_herbs.js` 與 6 個分類檔（變數名 `Herbs`），藥材查詢改用 `Herbs.get(g.id)`（上面的 `global.PriTestYakushiHerbs.get` 換成 `Herbs.get`）。

- [ ] **Step 6：跑測試，確認通過**

```
node --check static_src/yakushi_chores.js
PYTHONIOENCODING=utf-8 py -3 generate.py
node tools/yakushi_check/chores_check.js    → 6 passed
node tools/yakushi_check/core_check.js      → 48 passed
node tools/yakushi_check/cases_check.js     → 57 passed
node tools/yakushi_check/map_check.js       → 15 passed
```

- [ ] **Step 7：Commit**

```bash
git add static_src/yakushi_chores.js static_src/yakushi_core.js site_src/yakushi_page.py tools/yakushi_check/chores_check.js tools/yakushi_check/core_check.js tools/yakushi_check/cases_check.js
git commit -m "feat(yakushi): M3c 日課規則與存檔（錢、出宮許可）"
```

---

### Task 3：日課畫面

**Files:**
- Modify: `static_src/yakushi.js`、`site_src/i18n_yakushi.py`、`static_src/css/yakushi.css`
- Test: `tools/yakushi_check/ui_check.js`

**Interfaces:**
- Consumes：Task 2 的 `window.PriTestYakushiChores`。
- Produces（畫面元素，給 ui_check 使用）：
  - 地點面板：
    - `#ys-place-chore`：日課鈕，只在可以做的時候出現。
    - `#ys-place-chore-note`：做過或不是早上時的提示。
  - 日課畫面：
    - `#ys-chore`：外框。
    - `[data-ys-chore-opt="<索引>"]`：選項鈕。
    - `#ys-chore-back`：先不做，不耗時間。
  - 今日畫面：`#ys-wallet`，顯示錢與出宮許可。

- [ ] **Step 1：i18n**

`site_src/i18n_yakushi.py` 在 M3b 那組字串後加：

```python
    # M3c 日課
    ("ys_wallet", "錢 {money} 文・出宮許可 {passes}"),
    ("ys_chore_btn", "日課：{name}（1 時段）"),
    ("ys_chore_hint", "早上是做日課的時間。"),
    ("ys_chore_done_today", "今天的日課已經做完了。"),
    ("ys_chore_morning_only", "日課只在早上做。"),
    ("ys_chore_title", "日課・{name}「{title}」"),
    ("ys_chore_back", "先不做了"),
    ("ys_chore_pay", "工錢 {n} 文。"),
    ("ys_chore_gain_money", "另外得到 {n} 文。"),
    ("ys_chore_gain_pass", "出宮許可 +{n}。"),
    ("ys_chore_gain_herb", "認得了藥材：{name}（記進藥材冊）"),
    ("ys_chore_finished", "日課做完了。"),
```

- [ ] **Step 2：畫面**

`static_src/yakushi.js`：
- 檔頭在 `var MapR = ...` 之後加 `var Chores = window.PriTestYakushiChores;   // 日課規則（M3c）`。
- `ui` 物件加 `chore: null`（`{type, qid}`）。
- `placePanelHtml()` 在 `if (mark && mark.place === pl.id) {...}` 區塊之後、`h += '<div class="ys-row">';` 之前加：

```js
    var ct = Chores.typeAt(pl.id);
    if (ct) {
      var av = Chores.available(state);
      if (av.ok) h += '<button type="button" class="ys-btn ys-btn-main" id="ys-place-chore">' + esc(t("ys_chore_btn", { name: ct.name })) + "</button>";
      else if (av.error !== "busy") h += '<p class="ys-day-note" id="ys-place-chore-note">' + esc(t(av.error === "done" ? "ys_chore_done_today" : "ys_chore_morning_only")) + "</p>";
    }
```

- `screenDay()`：
  - 在 `clockBar()` 之後加一行錢與許可：`'<p id="ys-wallet" class="ys-wallet">' + esc(t("ys_wallet", { money: state.money || 0, passes: state.passes || 0 })) + "</p>"`。
  - 在「沒有進行中案件」的那個 `else` 分支，以及有案件的分支之後，都加上：可以做日課（`Chores.available(state).ok`）時，多一行 `<p class="ys-day-note">` 顯示 `ys_chore_hint`。寫法：在 `var busy = ...` 那行之前加
    ```js
    if (Chores.available(state).ok) h += '<p class="ys-day-note">' + esc(t("ys_chore_hint")) + "</p>";
    ```
- 新的畫面函式，放在 `screenDay` 之後：

```js
  function screenChore() {
    var c = ui.chore, ty = c ? Chores.type(c.type) : null, q = null;
    if (ty) ty.questions.forEach(function (x) { if (x.id === c.qid) q = x; });
    if (!q) { ui.screen = "day"; return screenDay(); }
    var h = clockBar() + '<div id="ys-chore" class="ys-chore"><p class="ys-npc-name">' + esc(t("ys_chore_title", { name: ty.name, title: q.title })) + "</p>" +
      '<p class="ys-chore-ask">' + esc(q.ask) + '</p><div class="ys-chore-opts">';
    q.options.forEach(function (o, i) { h += '<button type="button" class="ys-btn" data-ys-chore-opt="' + i + '">' + esc(o) + "</button>"; });
    return h + "</div>" + smallBtn("ys-chore-back", "ys_chore_back", false, true) + "</div>";
  }
```

- `SCREENS` 加 `chore: screenChore`。

- [ ] **Step 3：按鈕處理**

`onClick` 在 `if (d.ysMplace) ...` 之前加：

```js
    if (d.ysChoreOpt !== undefined && ui.chore) {
      var ch = ui.chore, cty = Chores.type(ch.type), res = Chores.answer(state, ch.type, ch.qid, Number(d.ysChoreOpt));
      ui.chore = null;
      if (!res.ok) { ui.screen = "day"; render(); return; }
      save();
      var out = res.lines.concat([{ who: null, text: t("ys_chore_pay", { n: res.pay }) }]);
      res.gives.forEach(function (g) {
        out.push({ who: null, text: g.kind === "money" ? t("ys_chore_gain_money", { n: g.n }) : g.kind === "pass" ? t("ys_chore_gain_pass", { n: g.n })
          : t("ys_chore_gain_herb", { name: herbName(g.id) }) });
      });
      playLines(out, function () { ui.screen = "day"; ui.dayNote = dayNoteAfter("ys_chore_finished"); render(); }, cty ? cty.name : "");
      return;
    }
```

`data-ys-chore-opt` 會變成 `dataset.ysChoreOpt`，值是字串 "0"、"1"……；用 `!== undefined` 判斷，"0" 才不會被當成 false。

`herbName` 已經存在（`yakushi.js:590` 左右），這裡直接用。

switch 加：

```js
      case "ys-place-chore": {
        var pty = ui.mplace ? Chores.typeAt(ui.mplace) : null, pq = pty ? Chores.questionFor(state, pty.id) : null;
        if (!pty || !pq || !Chores.available(state).ok) { render(); break; }
        ui.mplace = null; ui.chore = { type: pty.id, qid: pq.id };
        playLines(pq.lines, function () { ui.screen = "chore"; render(); }, pty.name);
      } break;
      case "ys-chore-back": ui.chore = null; ui.screen = "day"; render(); break;
```

題目沒有演出（`lines` 是空陣列）時，`playLines` 會直接呼叫 callback，等於直接進選擇畫面。

- [ ] **Step 4：樣式**

`static_src/css/yakushi.css` 在 M3b 的 `.ys-npc-tags` 那行之後加：

```css
.ys-wallet { margin: 0 0 4px; font-size: .85rem; color: var(--ys-gold); }
.ys-chore { margin: 8px 0; padding: 10px 12px; border: 1px solid var(--ys-line); border-radius: 4px; }
.ys-chore-ask { margin: 0 0 8px; }
.ys-chore-opts { display: flex; flex-direction: column; gap: 6px; margin-bottom: 8px; }
.ys-chore-opts .ys-btn { min-height: 44px; text-align: left; }
```

Run: `py -3 tools/split_css.py --check` → 沒有輸出。

- [ ] **Step 5：ui_check**

在案 1 那一段，把 M3b 加的：

```js
  await tap("#ys-open-day");
  while ((await st()).time < 24) await tap("#ys-sleep");
```

換成：

```js
  await tap("#ys-open-day");
  // M3c：第 2 日早上，到浣衣局做日課
  while ((await st()).time < 12) await tap("#ys-sleep");
  assert.strictEqual((await st()).time % 12, 0, "停在早上");
  assert.ok((await page.textContent("#ys-wallet")).indexOf("錢 0 文") >= 0);
  await tap('[data-ys-mplace="laundry"]');
  var cq = await page.evaluate(function () {
    var s = window.PriTestYakushi._debugState(), q = window.PriTestYakushiChores.questionFor(s, "laundry");
    return { id: q.id, answer: q.answer, n: q.lines.length };
  });
  var tChore = (await st()).time;
  await tap("#ys-place-chore");
  if (cq.n) await tap("#ys-story-skip");            // 題目的演出
  assert.strictEqual(await page.locator("#ys-chore").count(), 1, "演出播完要進選擇畫面");
  await tap('[data-ys-chore-opt="' + cq.answer + '"]');
  await tap("#ys-story-skip");                       // 結果
  var sc = await st();
  assert.strictEqual(sc.time, tChore + 3, "日課耗 1 時段");
  assert.strictEqual(sc.chores.done[cq.id], 1);
  assert.ok(sc.money >= 1);
  assert.ok((await page.textContent("#ys-day")).indexOf("日課做完了") >= 0);
  assert.ok((await page.textContent("#ys-wallet")).indexOf("錢 " + sc.money + " 文") >= 0);
  await tap('[data-ys-mplace="laundry"]');
  assert.strictEqual(await page.locator("#ys-place-chore").count(), 0, "一天只能做一次");
  assert.ok((await page.textContent("#ys-place-chore-note")).length > 0);
  await tap("#ys-place-close");
  // 先不做：不耗時間（隔天早上用搬藥試）
  while ((await st()).time < 24) await tap("#ys-sleep");
  await tap('[data-ys-mplace="clinic"]');
  await tap("#ys-place-chore");
  var cn = await page.evaluate(function () { var s = window.PriTestYakushi._debugState(); return window.PriTestYakushiChores.questionFor(s, "carry").lines.length; });
  if (cn) await tap("#ys-story-skip");
  await tap("#ys-chore-back");
  assert.strictEqual((await st()).time, 24, "先不做不耗時間");
```

上面的 `while (... < 24)` 已經睡到第 3 日早上，所以後面 M3b 原有的「案 1 的地點要有『！』」那幾行照舊成立。

- [ ] **Step 6：跑全部檢查**

```
PYTHONIOENCODING=utf-8 py -3 generate.py
node --check static_src/yakushi.js
node tools/yakushi_check/core_check.js
node tools/yakushi_check/cases_check.js
node tools/yakushi_check/map_check.js
node tools/yakushi_check/chores_check.js
py -3 tools/yakushi_check/script_check.py
py -3 tools/split_css.py --check
py -3 -m http.server 8974 --directory dist   （背景）
node tools/yakushi_check/ui_check.js
```

Expected: 全部通過，ui_check 印出 `ui_check ok`。跑完關掉 8974 埠。

- [ ] **Step 7：手動確認**

截圖 375 寬與 1100 寬的日課畫面，確認：
- 選項鈕不會超出畫面。
- 沒有橫向捲動。
- 錢與許可的那一行看得到。

- [ ] **Step 8：Commit**

```bash
git add static_src/yakushi.js site_src/i18n_yakushi.py static_src/css/yakushi.css tools/yakushi_check/ui_check.js
git commit -m "feat(yakushi): M3c 日課畫面：地點面板的日課鈕、選擇題、工錢與獎勵"
```

---

### Task 4：文件、版本、驗證

**Files:**
- Modify: `docs/yakushi_expansion_plan.md`（§9）、`site_src/version.py`

- [ ] **Step 1：擴張計畫**
  - §9 表格 M3c 那一列加上 `✅ 2026-12-xx`，內容改寫成：「日課 5 種（選擇題，每種先 3 題）、日課檔 `daily/*.txt`、錢與出宮許可、藥材記進藥材冊」。
  - 表格下方加一行：
    > M3c 的日課只在早上、一天一次、耗 1 時段；答錯也有工錢 1 文。信賴、八卦帳、藥箱分別在 M4、M5。計畫：`docs/superpowers/plans/2026-12-16-yakushi-m3c-chores.md`。

- [ ] **Step 2：版本**
  - 先跑 `grep -n "VERSION" site_src/version.py` 確認目前的版本。
  - 把 minor 加 1：`2.90.0` → `2.91.0`。

- [ ] **Step 3：再跑一次全部檢查**（指令同 Task 3 Step 6），然後交 `qa` subagent。交付時附上：
  - 變更的檔案。
  - 日課規則：早上、一天一次、耗 1 時段、工錢、獲得三種。
  - 確定性出題。
  - 存檔欄位與容錯。
  - 「選項不能含『、』」的限制。

- [ ] **Step 4：Commit 與推送**

```bash
git add docs/yakushi_expansion_plan.md site_src/version.py
git commit -m "docs(yakushi): M3c 完成"
git push -q private main
```

---

## 不在本計畫範圍

- **小遊戲版日課**：決定 E。選擇題試玩後，再挑 1～2 種做成小遊戲。
- **信賴**：日課時遇到 NPC 加信賴，是 M4。
- **八卦帳、日課給案件線索**：之後要加的話，「獲得」再擴充 `卡片 id`（只在該案進行中給）。
- **藥箱**：藥材實際放進藥箱是 M5。現在只記進藥材冊。
- **錢的用途**：市集、買藥是 M5。現在只累積、顯示。
- **出宮許可的用途**：城下地圖是 M6。現在只累積、顯示。
- **日課題的美術**：污漬、藥材的小插圖，之後補。
