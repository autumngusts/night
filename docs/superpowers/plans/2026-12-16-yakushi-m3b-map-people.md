# 少女藥師 M3b「地圖與人物走動」Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** M3a 的「今日」畫面變成內廷地圖：人物依日程在地點之間走動，點人物可以觀察、接觸、跟上去；案件在劇情日於地圖上的地點發生，不再從標題直接開始。

**Architecture:**
- 新的劇本檔種類：`site_src/yakushi_story/world/map.txt`（區域、地點、路徑、路人）與 `site_src/yakushi_story/npc/<人物>.txt`（人物、日程、接觸）。新轉換器 `site_src/yakushi_world.py` 把它們轉成 `yakushi_world.js`。
- 新規則模組 `static_src/yakushi_map.js`（`window.PriTestYakushiMap`）：人物位置由「時間＋日程」**確定性地**算出；觀察、接觸、跟上去都在這裡。不碰 DOM、不讀寫 localStorage。
- 案件劇本新增段落【跟上去】；日曆的【劇情日】新增「地點」。建置時交叉檢查：日曆地點在地圖上、跟上去的對象在那天那個時段確實在地圖上。
- 畫面沿用 M3a 的「今日」畫面（`ui.screen === "day"`，id 不變），內容換成地圖、地點面板、人物資訊卡。人偶用「上次位置 → 新位置」的 CSS transition 補間（`requestAnimationFrame` 觸發），`prefers-reduced-motion` 時不動畫。

**Tech Stack:** Vanilla ES5 IIFE、Python 轉換器、Node `assert` 檢查、Playwright（`ui_check.js`）。

## Global Constraints

- 依據：`docs/yakushi_expansion_plan.md` §2.2、§4.2、§4.2.1、§5.7、§9。M3a（`docs/superpowers/plans/2026-12-16-yakushi-m3a-day-clock.md`）已完成：`save.time`、`Core.clockOf`／`volumeAt`／`activeRun`／`passTime`／`nextStory`、今日畫面。
- **M3b 的範圍**：
  - 只做「內廷」一個區域，有 8 個地點。城下地圖是 M6。
  - 宮外的案件（案 2、3、5）從地圖上的「宮門」出發。
  - 地圖上的人物只有 `yakushi_cast.js` 裡、住在宮裡的 6 人：小滿、秦尚宮、周太醫、韓當、玄氏、梁昭儀。新 NPC 是 M4。
- 時間成本（§4.2.1）：
  - 觀察：不耗時間，每人每時段一次。
  - 接觸：耗 1 時段（3 時辰）。
  - 跟上去：耗 1 時段，只在案件中、對「！」的人能用。
  - 不理：不耗時間。
  - 在地點之間移動：不耗時間（§2.2：同一區域內移動不耗時段）。
  - 有進行中的案件時，耗掉的時段照 M3a 的 `passTime` 一起扣案件時辰。
- **跟上去得到的卡只能當額外證據**：錯過時段就拿不到。所以不能當疑點的需要／答案、調查點的需要、正解，轉換器要擋下。
- 規則核心不碰 DOM、不讀寫 localStorage。暫定數值集中在檔頭。
- 前綴：i18n 鍵 `ys_`、CSS `ys-`。樣式只放 `static_src/css/yakushi.css`。
- 存檔鍵維持 `pritest-yakushi-save`，版本仍是 `v: 2`。新增欄位 `world: {met, observed, talked}`，讀檔時補齊。
- Playwright 一律用 `dispatchEvent`，開頁前寫入 `localStorage["pritest-pay-unlocked"]="1"`。
- 每個 Task 結束都要跑：
  ```
  PYTHONIOENCODING=utf-8 py -3 generate.py
  PYTHONIOENCODING=utf-8 py -3 -m site_src.yakushi_script
  node tools/yakushi_check/core_check.js
  node tools/yakushi_check/cases_check.js
  node tools/yakushi_check/map_check.js        （Task 3 起）
  py -3 tools/yakushi_check/script_check.py
  ```
  - 動到畫面的 Task 另外要跑 `ui_check.js`：先開 `py -3 -m http.server 8974 --directory dist`，跑完再關掉。
- 用 Git Bash 寫含 `\n`、`\\` 的 Python 字串時，heredoc 可能吃掉反斜線。改用 Edit 工具或寫成檔案再執行（M3a 實作時踩過）。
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
| `site_src/yakushi_story/world/map.txt` | **新增**。內廷：8 地點、路徑、4 個路人 |
| `site_src/yakushi_story/npc/{handang,liang,qin,xiaoman,xuanshi,zhou}.txt` | **新增**。人物、日程、接觸 |
| `site_src/yakushi_world.py` | **新增**。世界檔轉換器、`check_links()` 交叉檢查 |
| `site_src/yakushi_script.py` | 【跟上去】段落；日曆「地點」；`build()`／`main()` 接上世界檔 |
| `site_src/yakushi_story/calendar.txt` | 每一案加「地點」 |
| `site_src/yakushi_page.py` | 載入 `yakushi_map.js`、`yakushi_world.js` |
| `static_src/yakushi_map.js` | **新增**。位置、觀察、接觸、跟上去、劇情地點 |
| `static_src/yakushi_core.js` | `save.world`、`run.followed`、匯出 `addCard` |
| `static_src/yakushi.js` | 今日畫面換成地圖；標題的案件列表改成只有回顧／繼續 |
| `site_src/i18n_yakushi.py`、`static_src/css/yakushi.css` | 新字串、地圖樣式 |
| `tools/yakushi_check/script_check.py` | 世界檔、【跟上去】、日曆地點的正確與錯誤範例 |
| `tools/yakushi_check/map_check.js` | **新增**。地圖規則測試 |
| `tools/yakushi_check/core_check.js`、`cases_check.js`、`ui_check.js` | 存檔欄位、實際資料、畫面流程 |
| `docs/yakushi_script_guide.md`、`docs/yakushi_expansion_plan.md` | 世界檔與【跟上去】寫法；§9 記錄完成 |

---

### Task 1：世界檔與轉換器

**Files:**
- Create: `site_src/yakushi_world.py`
- Create: `site_src/yakushi_story/world/map.txt`
- Create: `site_src/yakushi_story/npc/handang.txt`、`liang.txt`、`qin.txt`、`xiaoman.txt`、`xuanshi.txt`、`zhou.txt`
- Modify: `site_src/yakushi_script.py`（`build()`、`main()`）、`site_src/yakushi_page.py`
- Test: `tools/yakushi_check/script_check.py`
- Docs: `docs/yakushi_script_guide.md`（新增 §11）

**Interfaces:**
- Produces：`yakushi_world.py` 的以下名稱。
  - 常數：`WORLD_FILE = "world/map.txt"`、`NPC_DIR = "npc"`、`WORLD_JS = "yakushi_world.js"`、`SLOTS = {"早":"morning","午":"noon","暮":"dusk","夜":"night"}`。
  - `parse_map(text, name) -> dict`
  - `parse_npcs(world, files: list[tuple[str,str]], cast) -> None`：把人物加進 `world["people"]`。
  - `finalize(world) -> world`：拿掉報錯用的內部欄位 `_b`，輸出前一定要呼叫。
  - `load_world(cast=None) -> dict`
  - `world_to_js(world) -> str`
  - `schedule_at(world, entries, npc, abs_day, slot) -> dict|None`
  - `check_links(world, case_defs, cal) -> None`
  - 錯誤一律丟 `yakushi_script.ScriptError`，訊息是「檔名:行號: 說明」。
- 世界資料的形狀（`yakushi_world.js` 的 `DEF`，Task 3 的 `yakushi_map.js` 依此讀取）：
  ```
  {
    areas:   [{id, name, bg|null}],
    places:  [{id, name, area, pos:[x,y,w,h], bg|null, open:int, text}],
    paths:   [{id, name, from, to, points:[[x,y],...]}],
    walkers: [{id, looks, routes:[{from, to, path, reverse}]}],
    people:  {<id>: {id, looks, observe:{default?, morning?, noon?, dusk?, night?},
                     contact:{first:[line], default:[line], morning?:[line], ...},
                     schedule:{base:{<slot>: entry}, overrides:[{case|null, day, slots:{<slot>: entry}}]}}}
  }
  ```
  - 停留的 entry：`{place, doing}`；走動的 entry：`{from, to, path, reverse, doing}`。
  - line：`{who: 人物id|null, text}`。
- 這個 Task 只先在 `yakushi_page.py` 載入 `yakushi_world.js`。產生的 JS 有 `if (root.PriTestYakushiMap)` 防護，Task 3 之前不會呼叫任何東西，所以可以單獨部署。

- [ ] **Step 1：在 script_check.py 寫會失敗的測試**

用 Edit 工具加在 `real_calendar` 那段之後、最後的 `print(...)` 之前：

```python
from site_src import yakushi_world as yw  # noqa: E402

MAP_OK = """【區域 inner】內廷

【地點 a】甲處
區域：inner
位置：0 0 10 10
甲處的說明。

【地點 b】乙處
區域：inner
位置：50 0 10 10

【地點 c】丙處
區域：inner
位置：0 50 10 10
開放：卷 2

【路徑 ab】甲到乙
從：a
到：b
點：30 5

【路人 w1】小宦官
路線：a→b、b→a
"""

NPC_OK = """【人物 xiaoman】小滿
外觀：綁著兩條辮子的下女
觀察：指尖有皂角味。
觀察午：袖口沾了麵粉。

【日程 xiaoman】
早：a｜在井邊洗衣
午：b→a｜提著籃子往甲處走
夜：c｜已經睡了

【日程 xiaoman 案 t1 日 1】
早：b｜在乙處張望

【接觸 xiaoman】初次
小滿：你就是新來的？

【接觸 xiaoman】其他
小滿：又是你。
"""


def world_ok():
    w = yw.parse_map(MAP_OK, "map.txt")
    yw.parse_npcs(w, [("xiaoman.txt", NPC_OK)], ys.load_cast())
    yw.finalize(w)
    assert [p["id"] for p in w["places"]] == ["a", "b", "c"]
    assert w["places"][0]["text"] == "甲處的說明。" and w["places"][2]["open"] == 2
    assert w["paths"][0] == {"id": "ab", "name": "甲到乙", "from": "a", "to": "b", "points": [[30, 5]]}, w["paths"][0]
    assert w["walkers"][0]["routes"][1] == {"from": "b", "to": "a", "path": "ab", "reverse": True}
    p = w["people"]["xiaoman"]
    assert p["observe"] == {"default": "指尖有皂角味。", "noon": "袖口沾了麵粉。"}, p["observe"]
    assert p["schedule"]["base"]["noon"] == {"from": "b", "to": "a", "path": "ab", "reverse": True, "doing": "提著籃子往甲處走"}
    assert p["schedule"]["overrides"] == [{"case": "t1", "day": 1, "slots": {"morning": {"place": "b", "doing": "在乙處張望"}}}]
    assert p["contact"]["first"] == [{"who": "xiaoman", "text": "你就是新來的？"}]
    assert "_b" not in str(w), "內部欄位不能輸出"
    js = yw.world_to_js(w)
    assert "registerWorld(DEF)" in js and "PriTestYakushiMap" in js


check("世界檔：正確範例", world_ok)

# (說明, 地圖檔, 人物檔, 錯誤訊息要包含的字)
WORLD_BAD = [
    ("地點的區域不存在", MAP_OK.replace("區域：inner\n位置：50", "區域：outer\n位置：50"), NPC_OK, "區域「outer」"),
    ("位置超出地圖", MAP_OK.replace("位置：50 0 10 10", "位置：95 0 10 10"), NPC_OK, "超出地圖"),
    ("路徑端點不存在", MAP_OK.replace("到：b", "到：z"), NPC_OK, "z 不是任何【地點】"),
    ("路人路線沒有路徑", MAP_OK.replace("路線：a→b、b→a", "路線：a→c"), NPC_OK, "沒有【路徑】"),
    ("不認得的段落", MAP_OK + "\n【商店 s】雜貨\n", NPC_OK, "不認得的段落"),
    ("人物不在人物表", MAP_OK, NPC_OK.replace("【人物 xiaoman】小滿", "【人物 nobody】路人"), "yakushi_cast.js"),
    ("人物沒寫外觀", MAP_OK, NPC_OK.replace("外觀：綁著兩條辮子的下女\n", ""), "外觀"),
    ("日程的地點不存在", MAP_OK, NPC_OK.replace("早：a｜在井邊洗衣", "早：zz｜在井邊洗衣"), "zz"),
    ("日程沒寫在做什麼", MAP_OK, NPC_OK.replace("早：a｜在井邊洗衣", "早：a"), "在做什麼"),
    ("日程走動沒有路徑", MAP_OK, NPC_OK.replace("午：b→a｜", "午：a→c｜"), "沒有【路徑】"),
    ("缺少初次接觸", MAP_OK, NPC_OK.replace("【接觸 xiaoman】初次\n小滿：你就是新來的？\n", ""), "初次"),
    ("接觸標題寫錯", MAP_OK, NPC_OK.replace("【接觸 xiaoman】其他", "【接觸 xiaoman】平常"), "初次／其他"),
    ("沒有日程", MAP_OK, NPC_OK.replace("【日程 xiaoman】\n早：a｜在井邊洗衣\n午：b→a｜提著籃子往甲處走\n夜：c｜已經睡了\n", ""), "沒有【日程"),
    ("卯卯不放在地圖上", MAP_OK, NPC_OK.replace("xiaoman", "maomao").replace("小滿", "卯卯"), "主角"),
]


def world_bad(map_text, npc_text, needle):
    def fn():
        try:
            w = yw.parse_map(map_text, "map.txt")
            yw.parse_npcs(w, [("xiaoman.txt", npc_text)], ys.load_cast())
        except ys.ScriptError as e:
            assert needle in str(e), str(e)
            assert ("map.txt:" in str(e)) or ("xiaoman.txt:" in str(e)), str(e)
            return
        raise AssertionError("沒有被擋下")
    return fn


for label, m_text, n_text, needle in WORLD_BAD:
    check("世界檔錯誤：" + label, world_bad(m_text, n_text, needle))


def real_world():
    w = yw.load_world(ys.load_cast())
    assert len(w["places"]) == 8, [p["id"] for p in w["places"]]
    assert sorted(w["people"]) == ["handang", "liang", "qin", "xiaoman", "xuanshi", "zhou"], sorted(w["people"])


check("yakushi_story/world、npc 通過", real_world)
```

- [ ] **Step 2：跑測試，確認失敗**

Run: `py -3 tools/yakushi_check/script_check.py`
Expected: `ModuleNotFoundError: No module named 'site_src.yakushi_world'`（腳本中斷，算失敗）。

- [ ] **Step 3：實作 `site_src/yakushi_world.py`**

```python
"""少女藥師的獨語：世界檔轉換器（M3b）。

world/map.txt（區域、地點、路徑、路人）＋ npc/*.txt（人物、日程、接觸）→ yakushi_world.js。
寫法見 docs/yakushi_script_guide.md §11；設計見 docs/yakushi_expansion_plan.md §4.2.1、§5.7。
"""

from __future__ import annotations

import json
import re

from site_src.yakushi_script import BG_RE, ID_RE, NARRATOR, SCENE_DIR, STORY_DIR, ScriptError, load_cast

WORLD_FILE = "world/map.txt"
NPC_DIR = "npc"
WORLD_JS = "yakushi_world.js"
SLOTS = {"早": "morning", "午": "noon", "暮": "dusk", "夜": "night"}
CONTACT_KEYS = {"初次": "first", "其他": "default", **SLOTS}
MAP_KINDS = {"區域": {"背景"}, "地點": {"區域", "位置", "背景", "開放"}, "路徑": {"從", "到", "點"}, "路人": {"外觀", "路線"}}
NPC_KINDS = {"人物": {"外觀", "觀察", "觀察早", "觀察午", "觀察暮", "觀察夜"}, "日程": set(SLOTS), "接觸": set()}
_HEAD = re.compile(r"^【\s*(\S+?)((?:\s+[^】\s]+)*)\s*】\s*(.*)$")
_FIELD = re.compile(r"^([^\s：:「（(]{1,5})\s*[：:]\s*(.*)$")
_SAY = re.compile(r"^([^：:「（(]{1,8})\s*[：:]\s*(.*)$")
_LIST = re.compile(r"[、,，]+")
_NUM = re.compile(r"\d+(?:\.\d+)?")


def _err(b: dict, msg: str, line: int | None = None) -> ScriptError:
    return ScriptError(f"{b['name']}:{line or b['line']}: {msg}")


def _blocks(text: str, name: str, kinds: dict[str, set[str]]) -> list[dict]:
    """把檔案切成段落：{kind, id, args, title, line, name, fields{名稱:(值,行)}, body[(行文字,行)]}。"""
    out: list[dict] = []
    cur: dict | None = None
    for lineno, raw in enumerate(text.lstrip("﻿").splitlines(), 1):
        s = raw.strip()
        if not s or s.startswith("//"):
            continue
        m = _HEAD.match(s)
        if m:
            kind = m.group(1)
            if kind not in kinds:
                raise ScriptError(f"{name}:{lineno}: 不認得的段落【{kind}】（這個檔案可以寫：" + "、".join(f"【{k}】" for k in kinds) + "）")
            args = m.group(2).split()
            if not args or not ID_RE.match(args[0]):
                raise ScriptError(f"{name}:{lineno}: 【{kind}】後面要寫 id（英文小寫、數字、底線）")
            cur = {"kind": kind, "id": args[0], "args": args[1:], "title": m.group(3).strip(), "line": lineno,
                   "name": name, "fields": {}, "body": []}
            out.append(cur)
            continue
        if cur is None:
            raise ScriptError(f"{name}:{lineno}: 第一個段落之前不能有內容")
        fm = _FIELD.match(s)
        if fm and fm.group(1) in kinds[cur["kind"]]:
            if fm.group(1) in cur["fields"]:
                raise ScriptError(f"{name}:{lineno}: 「{fm.group(1)}」在這個段落寫了兩次")
            cur["fields"][fm.group(1)] = (fm.group(2).strip(), lineno)
            continue
        cur["body"].append((s, lineno))
    return out


def _no_body(b: dict) -> None:
    if b["body"]:
        s, ln = b["body"][0]
        raise _err(b, f"【{b['kind']}】不能寫正文：{s[:20]}", ln)


def _n(v: str) -> int | float:
    f = float(v)
    return int(f) if f.is_integer() else f


def _pos(b: dict, value: str, line: int) -> list:
    nums = value.split()
    if len(nums) != 4 or not all(_NUM.fullmatch(x) for x in nums):
        raise _err(b, "「位置」要寫 4 個數字：左 上 寬 高（地圖的百分比）", line)
    x, y, w, h = (_n(v) for v in nums)
    if w <= 0 or h <= 0 or x + w > 100 or y + h > 100:
        raise _err(b, "「位置」超出地圖（左＋寬、上＋高都要 ≤ 100）", line)
    return [x, y, w, h]


def _points(b: dict, value: str, line: int) -> list:
    out = []
    for part in (x.strip() for x in _LIST.split(value) if x.strip()):
        nums = part.split()
        if len(nums) != 2 or not all(_NUM.fullmatch(x) for x in nums) or not all(0 <= float(x) <= 100 for x in nums):
            raise _err(b, f"「點」要寫「左 上」並用「、」分隔，數字在 0～100：{part}", line)
        out.append([_n(nums[0]), _n(nums[1])])
    return out


def _bg(b: dict, value: str, line: int) -> str:
    if not BG_RE.match(value):
        raise _err(b, "「背景」只能寫插圖檔名（英文小寫、數字、- 與 _，不含 .webp）", line)
    if not (SCENE_DIR / (value + ".webp")).is_file():
        raise _err(b, f"找不到插圖 static_src/images/yakushi/scenes/{value}.webp", line)
    return value


def _route(world: dict, b: dict, token: str, line: int) -> dict:
    m = re.fullmatch(r"([a-z0-9_]+)\s*→\s*([a-z0-9_]+)", token)
    if not m:
        raise _err(b, f"走動要寫「地點→地點」：{token}", line)
    a, z = m.groups()
    for p in world["paths"]:
        if (p["from"], p["to"]) == (a, z):
            return {"from": a, "to": z, "path": p["id"], "reverse": False}
        if (p["from"], p["to"]) == (z, a):
            return {"from": a, "to": z, "path": p["id"], "reverse": True}
    raise _err(b, f"{a} 和 {z} 之間沒有【路徑】", line)


def parse_map(text: str, name: str) -> dict:
    areas: list[dict] = []
    places: list[dict] = []
    paths: list[dict] = []
    raw_walkers: list[dict] = []
    seen: set[tuple[str, str]] = set()
    for b in _blocks(text, name, MAP_KINDS):
        if (b["kind"], b["id"]) in seen:
            raise _err(b, f"【{b['kind']} {b['id']}】重複")
        seen.add((b["kind"], b["id"]))
        if b["args"]:
            raise _err(b, f"【{b['kind']}】只寫一個 id")
        f = b["fields"]
        if b["kind"] != "地點":
            _no_body(b)
        if b["kind"] == "區域":
            areas.append({"id": b["id"], "name": b["title"] or b["id"], "bg": _bg(b, *f["背景"]) if "背景" in f else None})
        elif b["kind"] == "地點":
            if not b["title"]:
                raise _err(b, "【地點】要寫名稱，例如【地點 dorm】下女宿舍")
            for need in ("區域", "位置"):
                if need not in f:
                    raise _err(b, f"【地點 {b['id']}】要寫「{need}」")
            open_v = 1
            if "開放" in f:
                v, ln = f["開放"]
                m = re.fullmatch(r"卷\s*(\d+)", v)
                if not m:
                    raise _err(b, "「開放」要寫「卷 N」", ln)
                open_v = int(m.group(1))
            places.append({"id": b["id"], "name": b["title"], "area": f["區域"][0], "pos": _pos(b, *f["位置"]),
                           "bg": _bg(b, *f["背景"]) if "背景" in f else None, "open": open_v,
                           "text": "\n".join(s for s, _ in b["body"]), "_b": b})
        elif b["kind"] == "路徑":
            for need in ("從", "到"):
                if need not in f:
                    raise _err(b, f"【路徑 {b['id']}】要寫「{need}」")
            paths.append({"id": b["id"], "name": b["title"], "from": f["從"][0], "to": f["到"][0],
                          "points": _points(b, *f["點"]) if "點" in f else [], "_b": b})
        else:
            if "路線" not in f:
                raise _err(b, f"【路人 {b['id']}】要寫「路線」，例如 路線：dorm→kitchen、kitchen→garden")
            raw_walkers.append(b)
    if not areas:
        raise ScriptError(f"{name}: 至少要有一個【區域】")
    area_ids = {a["id"] for a in areas}
    place_ids = {p["id"] for p in places}
    for p in places:
        if p["area"] not in area_ids:
            raise _err(p["_b"], f"地點 {p['id']} 的區域「{p['area']}」沒有宣告")
    for pa in paths:
        for k, label in (("from", "從"), ("to", "到")):
            if pa[k] not in place_ids:
                raise _err(pa["_b"], f"路徑 {pa['id']} 的「{label}」{pa[k]} 不是任何【地點】")
        if pa["from"] == pa["to"]:
            raise _err(pa["_b"], f"路徑 {pa['id']} 的起點和終點一樣")
    world = {"areas": areas, "places": places, "paths": paths, "walkers": [], "people": {}}
    for b in raw_walkers:
        v, ln = b["fields"]["路線"]
        routes = [_route(world, b, x.strip(), ln) for x in _LIST.split(v) if x.strip()]
        looks = b["fields"]["外觀"][0] if "外觀" in b["fields"] else b["title"]
        world["walkers"].append({"id": b["id"], "looks": looks, "routes": routes})
    return world


def _say(s: str, cast: dict[str, str]) -> dict:
    m = _SAY.match(s)
    if m:
        who = m.group(1).strip()
        if who in NARRATOR:
            return {"who": None, "text": m.group(2)}
        if who in cast:
            return {"who": cast[who], "text": m.group(2)}
    return {"who": None, "text": s}


def _sched_entry(world: dict, b: dict, value: str, line: int) -> dict:
    parts = re.split(r"[｜|]", value, maxsplit=1)
    if len(parts) != 2 or not parts[1].strip():
        raise _err(b, "日程要寫「地點｜在做什麼」，例如 早：laundry｜在井邊洗衣", line)
    where, doing = parts[0].strip(), parts[1].strip()
    if "→" in where:
        e = _route(world, b, where, line)
        e["doing"] = doing
        return e
    if where not in {p["id"] for p in world["places"]}:
        raise _err(b, f"日程的地點 {where} 不是任何【地點】", line)
    return {"place": where, "doing": doing}


def _override(b: dict) -> dict | None:
    """【日程 id 案 case1 日 2】→ {"case": "case1", "day": 2}；【日程 id】→ None。"""
    a = b["args"]
    if not a:
        return None
    if len(a) % 2:
        raise _err(b, "日程覆寫要寫成【日程 人物id 案 案件id 日 N】或【日程 人物id 日 N】")
    kv = dict(zip(a[0::2], a[1::2]))
    if set(kv) - {"案", "日"} or "日" not in kv or not kv["日"].isdigit() or int(kv["日"]) < 1:
        raise _err(b, "日程覆寫要寫成【日程 人物id 案 案件id 日 N】或【日程 人物id 日 N】（N 從 1 開始）")
    if "案" in kv and not ID_RE.match(kv["案"]):
        raise _err(b, f"案件 id「{kv['案']}」只能用英文小寫、數字、底線")
    return {"case": kv.get("案"), "day": int(kv["日"])}


def parse_npcs(world: dict, files: list[tuple[str, str]], cast: dict[str, str]) -> None:
    people = world["people"]
    scheds: list[dict] = []
    contacts: list[dict] = []
    for name, text in files:
        for b in _blocks(text, name, NPC_KINDS):
            if b["kind"] == "人物":
                pid = b["id"]
                if cast.get(pid) != pid:
                    raise _err(b, f"人物 {pid} 不在 yakushi_cast.js（地圖上的人物要先加進人物表）")
                if pid == "maomao":
                    raise _err(b, "卯卯是主角，不放在地圖上")
                if b["title"] and cast.get(b["title"]) != pid:
                    raise _err(b, f"人物 {pid} 的名字「{b['title']}」和 yakushi_cast.js 不一致")
                if b["args"]:
                    raise _err(b, "【人物】只寫一個 id")
                if pid in people:
                    raise _err(b, f"人物 {pid} 重複（一位人物只能有一個【人物】段落）")
                _no_body(b)
                f = b["fields"]
                if "外觀" not in f:
                    raise _err(b, f"【人物 {pid}】要寫「外觀」（還沒認識時，資訊卡顯示這句）")
                obs = {}
                for k, (v, _) in f.items():
                    if k == "觀察":
                        obs["default"] = v
                    elif k.startswith("觀察"):
                        obs[SLOTS[k[2:]]] = v
                people[pid] = {"id": pid, "looks": f["外觀"][0], "observe": obs, "contact": {},
                               "schedule": {"base": None, "overrides": []}, "_b": b}
            elif b["kind"] == "日程":
                scheds.append(b)
            else:
                contacts.append(b)
    for b in scheds:
        p = people.get(b["id"])
        if p is None:
            raise _err(b, f"【日程 {b['id']}】的人物沒有【人物 {b['id']}】")
        _no_body(b)
        ov = _override(b)
        slots = {SLOTS[k]: _sched_entry(world, b, v, ln) for k, (v, ln) in b["fields"].items()}
        if not slots:
            raise _err(b, "日程至少要寫一個時段（早／午／暮／夜）")
        if ov is None:
            if p["schedule"]["base"] is not None:
                raise _err(b, f"【日程 {b['id']}】重複")
            p["schedule"]["base"] = slots
        else:
            if any(o["case"] == ov["case"] and o["day"] == ov["day"] for o in p["schedule"]["overrides"]):
                raise _err(b, f"【日程 {b['id']}】同一天的覆寫重複")
            ov["slots"] = slots
            p["schedule"]["overrides"].append(ov)
    for b in contacts:
        p = people.get(b["id"])
        if p is None:
            raise _err(b, f"【接觸 {b['id']}】的人物沒有【人物 {b['id']}】")
        key = CONTACT_KEYS.get(b["title"])
        if key is None or b["args"]:
            raise _err(b, "【接觸 人物id】後面要寫：初次／其他／早／午／暮／夜")
        if key in p["contact"]:
            raise _err(b, f"【接觸 {b['id']}】{b['title']} 重複")
        if not b["body"]:
            raise _err(b, f"【接觸 {b['id']}】{b['title']} 沒有對白")
        p["contact"][key] = [_say(s, cast) for s, _ in b["body"]]
    for pid, p in people.items():
        if p["schedule"]["base"] is None:
            raise _err(p["_b"], f"人物 {pid} 沒有【日程 {pid}】")
        for k, label in (("first", "初次"), ("default", "其他")):
            if k not in p["contact"]:
                raise _err(p["_b"], f"人物 {pid} 要寫【接觸 {pid}】{label}")


def finalize(world: dict) -> dict:
    """拿掉報錯用的內部欄位（_b）。"""
    for lst in (world["places"], world["paths"]):
        for o in lst:
            o.pop("_b", None)
    for p in world["people"].values():
        p.pop("_b", None)
    return world


def load_world(cast: dict[str, str] | None = None) -> dict:
    cast = cast if cast is not None else load_cast()
    world = parse_map((STORY_DIR / WORLD_FILE).read_text(encoding="utf-8"), WORLD_FILE)
    files = [(f"{NPC_DIR}/{p.name}", p.read_text(encoding="utf-8")) for p in sorted((STORY_DIR / NPC_DIR).glob("*.txt"))]
    parse_npcs(world, files, cast)
    return finalize(world)


def world_to_js(world: dict) -> str:
    body = json.dumps(world, ensure_ascii=False, indent=1)
    return (
        "// 由 generate.py 從 site_src/yakushi_story/world、npc 產生，請改世界檔，不要改這個檔案。\n"
        "(function () {\n"
        '  "use strict";\n'
        '  var root = typeof window !== "undefined" ? window : globalThis;\n'
        f"  var DEF = {body};\n"
        '  if (typeof module !== "undefined" && module.exports) module.exports = DEF;\n'
        "  if (root.PriTestYakushiMap) root.PriTestYakushiMap.registerWorld(DEF);\n"
        "})();\n"
    )


def schedule_at(world: dict, entries: dict[str, dict], npc: str, abs_day: int, slot: str) -> dict | None:
    """與 static_src/yakushi_map.js 的 scheduleAt 同樣的規則：當天的覆寫優先，其次是平常的日程。"""
    p = world["people"][npc]
    for ov in p["schedule"]["overrides"]:
        d = (entries[ov["case"]]["day"] + ov["day"] - 1) if ov["case"] else ov["day"]
        if d == abs_day and slot in ov["slots"]:
            return ov["slots"][slot]
    return p["schedule"]["base"].get(slot)


def _present(world: dict, entries: dict[str, dict], npc: str, abs_day: int, slot: str, volume: int) -> bool:
    e = schedule_at(world, entries, npc, abs_day, slot)
    if e is None:
        return False
    opened = {p["id"]: p["open"] <= volume for p in world["places"]}
    return all(opened[x] for x in ([e["place"]] if "place" in e else [e["from"], e["to"]]))


def check_links(world: dict, case_defs: dict[str, dict], cal: dict) -> None:
    """世界檔、日曆、案件之間的交叉檢查（建置時就擋下）。"""
    places = {p["id"]: p for p in world["places"]}
    entries = {e["caseId"]: e for e in cal["entries"]}
    for e in cal["entries"]:
        pl = places[e["place"]]
        if pl["open"] > e["volume"]:
            raise ScriptError(f"calendar.txt: 【劇情日 {e['caseId']}】的地點 {pl['id']} 要到卷 {pl['open']} 才開放")
    for pid, p in world["people"].items():
        for ov in p["schedule"]["overrides"]:
            if ov["case"] is None:
                continue
            e = entries.get(ov["case"])
            if e is None:
                raise ScriptError(f"{NPC_DIR}/{pid}.txt: 日程覆寫用到不存在的案件 {ov['case']}")
            if ov["day"] > e["days"]:
                raise ScriptError(f"{NPC_DIR}/{pid}.txt: 日程覆寫「案 {ov['case']} 日 {ov['day']}」超過期限（{e['days']} 天）")
    for cid, d in case_defs.items():
        e = entries[cid]
        for f in d.get("follows", []):
            where = f"{cid}.txt: 【跟上去 {f['id']}】"
            if f["npc"] not in world["people"]:
                raise ScriptError(where + f"的對象 {f['npc']} 沒有人物檔（{NPC_DIR}/{f['npc']}.txt），不會出現在地圖上")
            if f["day"] and f["day"] > e["days"]:
                raise ScriptError(where + f"的「日」{f['day']} 超過期限（{e['days']} 天）")
            days = [f["day"]] if f["day"] else list(range(1, e["days"] + 1))
            slots = f["slots"] or list(SLOTS.values())
            if not any(_present(world, entries, f["npc"], e["day"] + dd - 1, s, e["volume"]) for dd in days for s in slots):
                raise ScriptError(where + f"：{f['npc']} 在指定的日子／時段不在地圖上，永遠跟不到")
```

- [ ] **Step 4：寫地圖檔與人物檔**

`site_src/yakushi_story/world/map.txt`：

```
// 少女藥師的獨語：內廷地圖（M3b；擴張計畫 §4.2、§5.7）
// 位置＝左 上 寬 高（地圖的百分比，地圖是 16:9）；點＝路徑中途經過的座標。
// 加 ?ysedit=1 開遊戲，在地圖上拖曳會顯示座標。

【區域 inner】內廷

【地點 dorm】下女宿舍
區域：inner
位置：4 64 16 14
低矮的長屋，十幾個下女擠一間，被褥永遠曬不乾。

【地點 laundry】浣衣局
區域：inner
位置：24 78 16 14
井邊總是蹲著一排人，搓衣聲和閒話一樣停不下來。

【地點 kitchen】膳房
區域：inner
位置：46 76 14 14
宮人吃的大鍋飯在這裡煮，灶火從天亮燒到天黑。

【地點 spice】香料庫
區域：inner
位置：68 72 14 14
各宮的香、蠟、胭脂都從這裡出庫，帳本比人還多。

【地點 garden】御花園
區域：inner
位置：38 38 22 18
假山、池塘、亭子。妃嬪散步的地方，下女只能遠遠繞過去。

【地點 changle】長樂宮
區域：inner
位置：68 30 18 16
梁昭儀的寢宮。門前的侍衛換得比別處勤。

【地點 clinic】太醫署
區域：inner
位置：8 26 16 14
藥櫃一路排到屋梁，整間屋子是苦的。

【地點 gate】宮門
區域：inner
位置：82 4 16 14
出宮要有腰牌。守衛認得每一張常進出的臉。

【路徑 dorm_laundry】宿舍到浣衣局
從：dorm
到：laundry
點：22 80

【路徑 laundry_kitchen】浣衣局到膳房
從：laundry
到：kitchen
點：43 86

【路徑 kitchen_spice】膳房到香料庫
從：kitchen
到：spice
點：64 84

【路徑 dorm_garden】宿舍到御花園
從：dorm
到：garden
點：24 60、34 52

【路徑 garden_kitchen】御花園到膳房
從：garden
到：kitchen
點：52 64

【路徑 garden_changle】御花園到長樂宮
從：garden
到：changle
點：64 44

【路徑 garden_clinic】御花園到太醫署
從：garden
到：clinic
點：30 40

【路徑 changle_gate】長樂宮到宮門
從：changle
到：gate
點：84 24

【路徑 clinic_gate】太醫署到宮門
從：clinic
到：gate
點：30 14、60 10

【路徑 spice_changle】香料庫到長樂宮
從：spice
到：changle
點：78 60

【路人 w_eunuch】抱著卷軸的小宦官
路線：dorm→garden、garden→changle、changle→garden

【路人 w_maid】提著水桶的宮女
路線：laundry→kitchen、kitchen→spice、spice→kitchen

【路人 w_guard】巡邏的侍衛
路線：gate→changle、changle→garden、garden→clinic、clinic→gate

【路人 w_old】駝背的老宦官
路線：clinic→garden、garden→kitchen、kitchen→garden
```

`site_src/yakushi_story/npc/xiaoman.txt`：

```
// 負責：工程　狀態：完成
【人物 xiaoman】小滿
外觀：綁著兩條辮子、說話很快的下女
觀察：指尖有皂角的味道，早上應該在洗衣。
觀察午：籃子是空的，嘴角卻沾著糕點屑。
觀察夜：被子蒙著頭，還在小聲說夢話。

【日程 xiaoman】
早：laundry｜在井邊和人咬耳朵
午：laundry→kitchen｜提著空籃子往膳房走
暮：garden｜躲在假山後面吃偷來的點心
夜：dorm｜已經睡了

【接觸 xiaoman】初次
小滿：欸，你就是新來的那個？我叫小滿，跟你同一間！
小滿：有什麼想知道的就問我，這宮裡的事，沒有我不知道的。
卯卯：（……話好多。）

【接觸 xiaoman】其他
小滿：卯卯！你聽說了沒？今天又有人被尚宮罰了。
卯卯：（又來了。）

【接觸 xiaoman】夜
小滿：唔……卯卯？天還沒亮吧……
旁白：小滿翻了個身，又睡著了。
```

`site_src/yakushi_story/npc/qin.txt`：

```
// 負責：工程　狀態：完成
【人物 qin】秦尚宮
外觀：腰板挺直、手裡總拿著名冊的女官
觀察：名冊的邊角磨得發白，每一頁都有硃筆圈點。
觀察暮：走得很快，衣襬卻一點也不亂。

【日程 qin】
早：dorm｜在宿舍前點名，檢查下女的衣著
午：kitchen｜盯著膳房的帳
暮：garden→changle｜捧著名冊往長樂宮去
夜：dorm｜提著燈巡房

【接觸 qin】初次
秦尚宮：你是杜衡家的？手腳俐落些，宮裡不養閒人。
卯卯：是。

【接觸 qin】其他
秦尚宮：有事就說，沒事別在這裡晃。
```

`site_src/yakushi_story/npc/zhou.txt`：

```
// 負責：工程　狀態：完成
【人物 zhou】周太醫
外觀：圓臉、總在擦汗的中年太醫
觀察：藥箱的扣子扣錯了一格。
觀察暮：袖子裡露出半塊沒吃完的糕。

【日程 zhou】
早：clinic｜在藥櫃前打呵欠
午：clinic→garden｜被傳去替娘娘請脈，一路小跑
暮：garden｜坐在亭子裡擦汗
夜：clinic｜值夜，卻趴在桌上睡著了

【接觸 zhou】初次
周太醫：你、你是哪個宮的？藥櫃別亂碰，碰了出事算誰的？
卯卯：（膽子比藥櫃的抽屜還小。）

【接觸 zhou】其他
周太醫：又是你……今天沒有人病倒吧？沒有吧？

【接觸 zhou】夜
旁白：周太醫趴在桌上，口水滴在脈案上。叫了兩聲也沒醒。
```

`site_src/yakushi_story/npc/handang.txt`：

```
// 負責：工程　狀態：完成
【人物 handang】韓當
外觀：身材高大、一動也不動的禁衛
觀察：靴底的泥是宮門外的黃土。
觀察夜：燈籠提得很低，照的是地上，不是人。

【日程 handang】
早：gate｜在宮門和守衛交接
午：changle｜站在長樂宮外，一動也不動
暮：gate→clinic｜奉命去太醫署取東西
夜：gate｜提著燈巡夜

【接觸 handang】初次
韓當：……玄氏大人交代過，你的事，找我。
卯卯：（這人說話是按字算錢的嗎。）

【接觸 handang】其他
韓當：……嗯。
```

`site_src/yakushi_story/npc/xuanshi.txt`：

```
// 負責：工程　狀態：完成
【人物 xuanshi】玄氏
外觀：俊美得不像真人、笑容溫和的官員
觀察：袖口的熏香很淡，是宮裡沒有在發的那一種。

【日程 xuanshi】
早：changle｜在長樂宮和女官說話
暮：garden｜在御花園賞花，身邊總圍著人

【接觸 xuanshi】初次
玄氏：杜衡的女兒。聽說你看一眼就分得出藥材。
玄氏：往後，宮裡有事，就借你的眼睛一用。
卯卯：（……麻煩來了。）

【接觸 xuanshi】其他
玄氏：今天也辛苦了。有什麼發現，隨時來說。
```

`site_src/yakushi_story/npc/liang.txt`：

```
// 負責：工程　狀態：完成
【人物 liang】梁昭儀
外觀：衣飾華貴、身邊跟著好幾個宮女的妃嬪
觀察：臉色有點白，胭脂抹得比旁人厚。
觀察暮：餵魚的手停了好幾次，像在想事情。

【日程 liang】
早：changle｜在寢殿梳妝
午：changle→garden｜帶著宮女往御花園散步
暮：garden｜在池邊餵魚
夜：changle｜寢殿的燈還亮著

【接觸 liang】初次
梁昭儀：你是哪個宮的下女？……罷了，起來吧。
卯卯：（宮女們的眼神比刀還利。）

【接觸 liang】其他
梁昭儀：又是你。下去吧，本宮今日乏了。
```

（玄氏只寫早、暮：其他時段在外朝，不在內廷地圖上。）

- [ ] **Step 5：接上建置**

`site_src/yakushi_script.py` 的 `build()`，把寫日曆的那兩行改成：

```python
    from site_src import yakushi_world as yw   # 延後 import：yakushi_world 用到這個檔案的常數
    world = yw.load_world(cast)
    cal = load_calendar(defs)
    (out_dir / CALENDAR_JS).write_text(calendar_to_js(cal), encoding="utf-8")
    (out_dir / yw.WORLD_JS).write_text(yw.world_to_js(world), encoding="utf-8")
    written += [CALENDAR_JS, yw.WORLD_JS]
    return written
```

（原本的 `written.append(CALENDAR_JS)` 刪掉，改用上面的 `written +=`。）

`main()` 檢查全部劇本的分支，在 `print("日曆檢查通過")` 之後加：

```python
                from site_src import yakushi_world as yw
                yw.load_world(cast)
                print("地圖與人物檢查通過")
```

`site_src/yakushi_page.py`：

```python
from site_src.yakushi_world import WORLD_JS
...
YAKUSHI_CASE_SCRIPTS: tuple[str, ...] = tuple(dst for _, dst in CASE_FILES) + (CALENDAR_JS, WORLD_JS)
```

- [ ] **Step 6：跑測試，確認通過**

Run: `py -3 tools/yakushi_check/script_check.py`
Expected: 原本的 68 項加上世界檔的 16 項（正確範例 1、錯誤 14、實際檔案 1），84 passed。

Run: `PYTHONIOENCODING=utf-8 py -3 -m site_src.yakushi_script`
Expected: 「日曆檢查通過」「地圖與人物檢查通過」「劇本檢查通過（6 份）」。

Run: `PYTHONIOENCODING=utf-8 py -3 generate.py && grep -o "yakushi_calendar.js\|yakushi_world.js" dist/yakushi/index.html`
Expected: 兩個檔名都出現，順序是 calendar、world。

- [ ] **Step 7：文件**

在 `docs/yakushi_script_guide.md` 最後新增「## 11. 地圖檔與人物檔（M3b 起）」，內容：
- Step 4 的 `map.txt` 節錄（區域、一個地點、一條路徑、一個路人）和 `xiaoman.txt` 全文當範例。
- 規則：
  - 地點的「位置」是地圖百分比；「開放：卷 N」預設卷 1。
  - 路徑是雙向的。日程與路人的「a→b」要有 a、b 之間的【路徑】。
  - 日程一格是「地點｜在做什麼」或「a→b｜在做什麼」。沒寫的時段，這個人不在地圖上。
  - 覆寫寫成【日程 人物id 案 案件id 日 N】（案件的第 N 天）或【日程 人物id 日 N】（全作第 N 天），只寫要改的時段。
  - 【接觸】一定要有「初次」「其他」，可以再加「早／午／暮／夜」。
  - 地圖上的人物要先在 `yakushi_cast.js`；卯卯不放在地圖上。

- [ ] **Step 8：Commit**

```bash
git add site_src/yakushi_world.py site_src/yakushi_story/world/map.txt site_src/yakushi_story/npc/*.txt site_src/yakushi_script.py site_src/yakushi_page.py tools/yakushi_check/script_check.py docs/yakushi_script_guide.md
git commit -m "feat(yakushi): M3b 地圖檔、人物檔與轉換器"
```

---

### Task 2：【跟上去】、日曆地點與交叉檢查

**Files:**
- Modify: `site_src/yakushi_script.py`（`FIELDS`、`MIXED`、`_Parser.__init__`／`header`／`field`／`finish`／`check_refs`、`parse_calendar`、`load_calendar`、`build`、`main`）
- Modify: `site_src/yakushi_story/calendar.txt`
- Test: `tools/yakushi_check/script_check.py`
- Docs: `docs/yakushi_script_guide.md`

**Interfaces:**
- Consumes：Task 1 的 `yw.load_world`、`yw.check_links`、`yw.SLOTS`。
- Produces：
  - 案件資料新增 `follows: [{id, title, npc, day: int|null, slots: [slotKey], requires: [card], gives: [card], lines: [line]}]`，沒寫【跟上去】的案件也輸出 `[]`。
  - 日曆 entry 新增 `place`（地圖上的地點 id）。
  - `parse_calendar(text, name, case_hours, place_ids=None)`：`place_ids` 不是 None 時，每一筆都要有「地點」，而且要在 `place_ids` 裡。
  - `load_calendar(case_defs, place_ids=None)`

案件劇本的寫法：

```
【跟上去 f_maid_night】跟著阿杏
對象：小滿               // 人物名字或 id；要有 npc/<id>.txt
日：2                    // 案件的第幾天（從劇情日算第 1 天）；不寫＝哪天都行
時段：夜                 // 早／午／暮／夜，可寫多個；不寫＝哪個時段都行
需要：tes_maid           // 可省略
獲得：ev_secret_note     // 必填，1 張以上
旁白：小滿沒有回宿舍，而是繞到了香料庫後門……
```

- [ ] **Step 1：寫會失敗的測試**

用 Edit 工具加在 Task 1 加的測試之後：

```python
FOLLOW = "\n【跟上去 f1】跟上去看看\n對象：小滿\n日：1\n時段：早\n獲得：tes1\n旁白：她去了乙處。\n"


def follow_ok():
    d = ys.parse(BASE + FOLLOW, "base.txt")
    assert d["follows"] == [{"id": "f1", "title": "跟上去看看", "npc": "xiaoman", "day": 1, "slots": ["morning"],
                             "requires": [], "gives": ["tes1"], "lines": [{"who": None, "text": "她去了乙處。"}]}], d["follows"]
    assert ys.parse(BASE, "base.txt")["follows"] == []


check("【跟上去】：正確範例", follow_ok)

# (說明, 整份劇本, 錯誤訊息要包含的字)
FOLLOW_BAD = [
    ("沒寫對象", BASE + FOLLOW.replace("對象：小滿\n", ""), "對象"),
    ("對象不是人物", BASE + FOLLOW.replace("對象：小滿", "對象：路人甲"), "對象"),
    ("時段寫錯", BASE + FOLLOW.replace("時段：早", "時段：清晨"), "時段"),
    ("日不是數字", BASE + FOLLOW.replace("日：1", "日：一"), "日"),
    ("沒寫獲得", BASE + FOLLOW.replace("獲得：tes1\n", ""), "獲得"),
    ("獲得的卡不存在", BASE + FOLLOW.replace("獲得：tes1", "獲得：zz9"), "zz9"),
    ("沒有對白", BASE + FOLLOW.replace("旁白：她去了乙處。\n", ""), "沒有對白"),
    # ev_f 只有跟上去拿得到，卻被疑點 q1 當成「需要」
    ("只有跟上去拿得到的卡被疑點用到",
     BASE.replace("需要：ev1\n答案", "需要：ev_f\n答案") + FOLLOW.replace("獲得：tes1", "獲得：ev_f") + "\n【卡片 ev_f】跟來的\n種類：證物\n",
     "額外證據"),
    ("重複", BASE + FOLLOW + FOLLOW, "重複"),
]


def follow_bad(text, needle):
    def fn():
        try:
            ys.parse(text, "base.txt")
        except ys.ScriptError as e:
            assert needle in str(e), str(e)
            return
        raise AssertionError("沒有被擋下")
    return fn


for label, text, needle in FOLLOW_BAD:
    check("【跟上去】錯誤：" + label, follow_bad(text, needle))


def calendar_place():
    text = CAL_OK.replace("期限：1\n", "期限：1\n地點：a\n").replace("日：4\n", "日：4\n地點：b\n")
    cal = ys.parse_calendar(text, "cal.txt", CAL_HOURS, {"a", "b"})
    assert [e["place"] for e in cal["entries"]] == ["a", "b"], cal
    for bad, needle in ((CAL_OK, "地點"), (text.replace("地點：b", "地點：zz"), "zz")):
        try:
            ys.parse_calendar(bad, "cal.txt", CAL_HOURS, {"a", "b"})
        except ys.ScriptError as e:
            assert needle in str(e), str(e)
        else:
            raise AssertionError("沒有被擋下：" + needle)


check("日曆：地點（有地圖時必填、要在地圖上）", calendar_place)


def links():
    w = yw.parse_map(MAP_OK, "map.txt")
    yw.parse_npcs(w, [("xiaoman.txt", NPC_OK)], ys.load_cast())
    yw.finalize(w)
    cal = {"volumes": [{"id": 1}], "entries": [{"caseId": "t1", "volume": 1, "day": 2, "days": 2, "place": "a"}]}
    d = ys.parse(BASE + FOLLOW, "base.txt")
    yw.check_links(w, {"t1": d}, cal)                       # 第 1 天早上：覆寫成在乙處 → 跟得到
    for txt, cal2, needle in (
        (FOLLOW.replace("對象：小滿", "對象：韓當"), cal, "沒有人物檔"),
        (FOLLOW.replace("時段：早", "時段：暮"), cal, "永遠跟不到"),           # 小滿暮時沒有日程
        (FOLLOW.replace("日：1", "日：3"), cal, "超過期限"),
        (FOLLOW, {"volumes": [{"id": 1}], "entries": [{"caseId": "t1", "volume": 1, "day": 2, "days": 2, "place": "c"}]}, "卷 2 才開放"),
    ):
        try:
            yw.check_links(w, {"t1": ys.parse(BASE + txt, "base.txt")}, cal2)
        except ys.ScriptError as e:
            assert needle in str(e), str(e)
        else:
            raise AssertionError("沒有被擋下：" + needle)


check("交叉檢查：日曆地點、跟上去的對象", links)
```

注意：
- BASE 的案件 id 是 `t1`，時辰 6，日曆 `days: 2`；NPC_OK 的覆寫是「案 t1 日 1」。
- 「只有跟上去拿得到的卡被疑點用到」：
  - 要用一張**只有**跟上去拿得到的新卡 `ev_f`。
  - 不能用 `ev1`，因為 `ev1` 也能從調查點 s1 拿到，本來就不該擋。
  - `check_refs` 比 `check_reach` 先跑，所以錯誤訊息是「額外證據」，不是「解不開」。

- [ ] **Step 2：跑測試，確認失敗**

Run: `py -3 tools/yakushi_check/script_check.py`
Expected: `follow_ok` 失敗（`KeyError: 'follows'`，被當成例外中斷）。

- [ ] **Step 3：實作【跟上去】**

`site_src/yakushi_script.py`：

1. `FIELDS` 加一列：
   ```python
       "跟上去": {"對象": "npc", "日": "day", "時段": "slots", "需要": "requires", "獲得": "gives"},
   ```
2. `MIXED = {"深層選項", "疑點", "小劇場", "追問", "跟上去"}`
3. 在 `SPOT_KINDS` 附近加：
   ```python
   SLOT_NAMES = {"早": "morning", "午": "noon", "暮": "dusk", "夜": "night"}   # 與 yakushi_world.SLOTS 一致
   ```
4. `_Parser.__init__` 的 `self.d` 加 `"follows": []`。
5. `header()` 的 `dup_key` 字典加 `"跟上去": "跟上去"`；在 `elif kind == "人物":` 之前加：
   ```python
           elif kind == "跟上去":
               if not key or not title:
                   raise self.err("【跟上去】要寫 id 與標題，例如【跟上去 f_maid】跟著阿杏")
               self.obj = {"id": key, "title": title, "npc": None, "day": None, "slots": [], "requires": [], "gives": [], "lines": []}
               d["follows"].append(self.obj)
               self.lines = self.obj["lines"]
   ```
6. `field()` 在 `if key == "cast":` 之前加：
   ```python
           if self.sec == "跟上去" and key == "npc":
               if value not in self.cast or self.cast[value] in self.d["people"]:
                   raise self.err(f"「對象」要寫 yakushi_cast.js 的人物（名字或 id）：{value}")
               o["npc"] = self.cast[value]
               return
           if self.sec == "跟上去" and key == "day":
               if not re.fullmatch(r"\d+", value) or int(value) < 1:
                   raise self.err(f"「日」要寫數字（案件的第幾天，從 1 開始）：{value}")
               o["day"] = int(value)
               return
           if self.sec == "跟上去" and key == "slots":
               names = [x for x in SPLIT_RE.split(value) if x]
               bad = [x for x in names if x not in SLOT_NAMES]
               if bad or not names:
                   raise self.err("「時段」要寫：早／午／暮／夜（可寫多個）")
               o["slots"] = [SLOT_NAMES[x] for x in names]
               return
   ```
7. `finish()` 在 `for pr in d["presses"]:` 那段之後加：
   ```python
           for f in d["follows"]:
               if not f["npc"]:
                   raise self.at(f, f"【跟上去 {f['id']}】沒寫「對象」")
               if not f["gives"]:
                   raise self.at(f, f"【跟上去 {f['id']}】沒寫「獲得」")
               if not f["lines"]:
                   raise self.at(f, f"【跟上去 {f['id']}】沒有對白")
   ```
8. `check_refs()` 最後加：
   ```python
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
   ```

- [ ] **Step 4：日曆地點**

`parse_calendar` 的簽名改成 `parse_calendar(text, name, case_hours, place_ids=None)`，並且：
- 欄位分支加：
  ```python
          elif "caseId" in cur and key == "地點":
              if not ID_RE.match(value):
                  raise err(lineno, f"「地點」要寫地圖上的地點 id：{value}")
              cur["place"] = value
  ```
- `entries` 的初始物件加 `"place": None`。
- 回傳前加：
  ```python
      for e in entries:
          if place_ids is None:
              if e["place"] is None:
                  del e["place"]
              continue
          if e["place"] is None:
              raise err(cur_line or 1, f"【劇情日 {e['caseId']}】要寫「地點」（內廷地圖上的地點 id）")
          if e["place"] not in place_ids:
              raise err(cur_line or 1, f"【劇情日 {e['caseId']}】的地點 {e['place']} 不是地圖上的地點")
  ```
  （`place_ids` 是 None 時，沒寫地點就不輸出 `place`，M3a 的 `calendar_ok` 測試照舊通過。）
- `load_calendar(case_defs, place_ids=None)`：把 `place_ids` 傳給 `parse_calendar`。

`build()` 改成：

```python
    world = yw.load_world(cast)
    cal = load_calendar(defs, {p["id"] for p in world["places"]})
    yw.check_links(world, defs, cal)
```

`main()` 的檢查分支同樣改成：先 `world = yw.load_world(cast)`，再 `cal = load_calendar(defs, {p["id"] for p in world["places"]})`、`yw.check_links(world, defs, cal)`，然後印出「日曆檢查通過」「地圖與人物檢查通過」。

`script_check.py` 的 `real_calendar` 也改成帶地圖：

```python
    w = yw.load_world(cast)
    cal = ys.load_calendar(defs, {p["id"] for p in w["places"]})
    yw.check_links(w, defs, cal)
```

（`yw` 的 import 在 Task 1 加在比較後面。把 `from site_src import yakushi_world as yw` 移到檔案開頭、`ys` 的 import 旁邊。）

`site_src/yakushi_story/calendar.txt`，每一筆【劇情日】加「地點」：

| 案件 | 地點 | 理由 |
|---|---|---|
| case0 | `dorm` | 序章在下女宿舍 |
| case1 | `changle` | 長樂宮寢殿 |
| case2 | `gate` | 出宮到柳巷（城下地圖是 M6） |
| case3 | `gate` | 出宮到北市 |
| case4 | `garden` | 霜華閣、晚香園都在內廷 |
| case5 | `gate` | 宮門禁衛值所 |

並在檔頭註解補一行：`// 「地點」＝內廷地圖（world/map.txt）上的地點 id，劇情日當天這裡會出現「！」。`

- [ ] **Step 5：跑測試，確認通過**

Run: `py -3 tools/yakushi_check/script_check.py`
Expected: 84＋12（跟上去正確 1、錯誤 9、日曆地點 1、交叉檢查 1）＝96 passed。

Run: `PYTHONIOENCODING=utf-8 py -3 -m site_src.yakushi_script && PYTHONIOENCODING=utf-8 py -3 generate.py && node tools/yakushi_check/cases_check.js`
Expected: 檢查通過；cases_check 53 passed（案件 JS 多了 `follows: []`，不影響）。

- [ ] **Step 6：文件**

`docs/yakushi_script_guide.md`：
- §10（日曆檔）：範例加「地點」，規則加一點：「地點」是內廷地圖的地點 id，必填。
- §11 再加一小節「【跟上去】（寫在案件劇本裡）」，放上面的寫法範例。規則：
  - 對象要有人物檔。
  - 指定的日子、時段，對象要在地圖上（轉換器會檢查）。
  - 得到的卡只能當額外證據。

- [ ] **Step 7：Commit**

```bash
git add site_src/yakushi_script.py site_src/yakushi_story/calendar.txt tools/yakushi_check/script_check.py docs/yakushi_script_guide.md
git commit -m "feat(yakushi): M3b 【跟上去】、日曆地點與交叉檢查"
```

---

### Task 3：地圖規則模組

**Files:**
- Create: `static_src/yakushi_map.js`
- Modify: `static_src/yakushi_core.js`（`newSave`、`normalizeSave`、`startCase`、`normalizeRun`、api）
- Modify: `site_src/yakushi_page.py`（`YAKUSHI_SCRIPTS` 在 `"yakushi.js"` 之前加 `"yakushi_map.js"`）
- Test: Create `tools/yakushi_check/map_check.js`；Modify `core_check.js`、`cases_check.js`

**Interfaces:**
- Consumes：
  - Task 1 的世界資料形狀。
  - Task 2 的 `def.follows`、日曆 `entry.place`。
  - M3a 的 `Core.clockOf`、`volumeAt`、`calendarEntry`、`activeRun`、`passTime`、`nextStory`、`getCase`、`HOURS_PER_SLOT`。
- Produces：`window.PriTestYakushiMap`，給 Task 4 用。
  - 地圖資料：
    - `registerWorld(w)`、`getWorld() → world`
    - `place(id) → place|null`、`person(id) → person|null`
    - `openPlaces(time) → [place]`
  - 位置：
    - `scheduleAt(id, time) → entry|null`
    - `positionAt(id, time) → {x, y, place|null, from?, to?, walking, doing}|null`
    - `peopleAt(time) → [position + {id}]`，依 `people` 的鍵順序。
    - `walkersAt(time) → [{id, x, y, looks}]`
  - 人物狀態：
    - `known(save, id) → bool`
    - `observed(save, id) → bool`
    - `talkedToday(save, id) → bool`
  - 行動：
    - `observe(save, id) → {ok, text}|{error:"absent"|"done"}`
    - `contact(save, id) → {ok, first, lines}|{error:"absent"|"busy"}`
    - `followable(save, id) → follow|null`
    - `follow(save, id) → {ok, lines, gives}|{error:"none"}`
  - 劇情：`storyMark(save) → {caseId, place, active}|null`
  - Core 新增：
    - `save.world = {met:{}, observed:{}, talked:{}}`
    - `run.followed = {}`
    - api 匯出 `addCard`。

- [ ] **Step 1：寫會失敗的測試 `tools/yakushi_check/map_check.js`**

```js
// 少女藥師的獨語（yakushi）地圖規則檢查（M3b）。執行：node tools/yakushi_check/map_check.js
"use strict";
var path = require("path"), assert = require("assert");
var SRC = path.join(__dirname, "..", "..", "static_src");
global.PriTestYakushiHerbs = require(path.join(SRC, "yakushi_herbs.js"));
var Core = require(path.join(SRC, "yakushi_core.js"));
global.PriTestYakushiCore = Core;
var Map = require(path.join(SRC, "yakushi_map.js"));
var passed = 0;
function test(name, fn) { fn(); passed++; console.log("ok - " + name); }
function near(a, b, msg) { assert.ok(Math.abs(a - b) < 0.05, msg + "：" + a + " ≠ " + b); }

var TCASE = {
  id: "case0", title: "測試", hours: 8, startPlace: "p1", cast: [], startCards: [],
  places: [{ id: "p1", name: "某處", spots: [] }],
  cards: { ev_x: { kind: "evidence", name: "X", text: "" }, ev_need: { kind: "evidence", name: "N", text: "" } },
  follows: [
    { id: "f1", title: "跟", npc: "xiaoman", day: 1, slots: ["morning"], requires: [], gives: ["ev_x"], lines: [{ who: null, text: "跟上去了。" }] },
    { id: "f2", title: "跟２", npc: "xiaoman", day: null, slots: [], requires: ["ev_need"], gives: ["ev_x"], lines: [{ who: null, text: "又跟。" }] }
  ]
};
Core.registerCase(TCASE);
Core.registerCase(Object.assign({}, TCASE, { id: "case1", follows: [] }));
Core.registerCalendar({
  volumes: [{ id: 1, title: "一", season: "" }, { id: 2, title: "二", season: "" }],
  entries: [{ caseId: "case0", volume: 1, day: 2, days: 2, place: "a" }, { caseId: "case1", volume: 2, day: 5, days: 3, place: "b" }]
});
Map.registerWorld({
  areas: [{ id: "inner", name: "內廷", bg: null }],
  places: [
    { id: "a", name: "甲", area: "inner", pos: [0, 0, 10, 10], bg: null, open: 1, text: "" },
    { id: "b", name: "乙", area: "inner", pos: [50, 0, 10, 10], bg: null, open: 1, text: "" },
    { id: "c", name: "丙", area: "inner", pos: [0, 50, 10, 10], bg: null, open: 2, text: "" }
  ],
  paths: [{ id: "ab", name: "", from: "a", to: "b", points: [[30, 5]] }],
  walkers: [{ id: "w1", looks: "宦官", routes: [{ from: "a", to: "b", path: "ab", reverse: false }] }],
  people: {
    xiaoman: {
      id: "xiaoman", looks: "辮子", observe: { "default": "皂角味", noon: "麵粉" },
      contact: { first: [{ who: "xiaoman", text: "初次" }], "default": [{ who: "xiaoman", text: "平常" }], night: [{ who: null, text: "睡了" }] },
      schedule: {
        base: { morning: { place: "a", doing: "洗衣" }, noon: { from: "b", to: "a", path: "ab", reverse: true, doing: "走" }, night: { place: "c", doing: "睡" } },
        overrides: [{ "case": "case0", day: 1, slots: { morning: { place: "b", doing: "案件中" } } }]
      }
    }
  }
});

test("scheduleAt：平常的日程與案件日的覆寫", function () {
  assert.strictEqual(Map.scheduleAt("xiaoman", 0).place, "a");            // 第 1 日早
  assert.strictEqual(Map.scheduleAt("xiaoman", 12).place, "b");           // 第 2 日早＝case0 第 1 天 → 覆寫
  assert.strictEqual(Map.scheduleAt("xiaoman", 15).from, "b");            // 第 2 日午：覆寫沒寫午 → 平常的日程
  assert.strictEqual(Map.scheduleAt("xiaoman", 6), null);                 // 暮沒有日程
  assert.strictEqual(Map.scheduleAt("nobody", 0), null);
});
test("positionAt：停留在地點中心；走動照時辰沿路徑前進", function () {
  var p = Map.positionAt("xiaoman", 0);
  assert.strictEqual(p.walking, false); near(p.x, 5, "x"); near(p.y, 5, "y"); assert.strictEqual(p.place, "a");
  // 午 hour 3 → 1/6；路線 b 中心(55,5) → (30,5) → a 中心(5,5)，全長 50
  var w = Map.positionAt("xiaoman", 3);
  assert.strictEqual(w.walking, true); assert.strictEqual(w.place, null); near(w.x, 55 - 50 / 6, "x"); near(w.y, 5, "y");
  near(Map.positionAt("xiaoman", 5).x, 55 - 50 * 5 / 6, "hour 5 → 5/6");
});
test("地點開放：卷 2 的地點在卷 1 不出現，人也不在", function () {
  assert.deepStrictEqual(Map.openPlaces(0).map(function (p) { return p.id; }), ["a", "b"]);
  assert.strictEqual(Map.positionAt("xiaoman", 9), null, "第 1 日夜在丙處，丙處還沒開放");
  assert.strictEqual(Map.positionAt("xiaoman", 4 * 12 + 9).place, "c", "第 5 日（卷 2）夜");
});
test("peopleAt／walkersAt", function () {
  assert.deepStrictEqual(Map.peopleAt(0).map(function (p) { return p.id; }), ["xiaoman"]);
  assert.strictEqual(Map.peopleAt(6).length, 0);
  var w = Map.walkersAt(0);
  assert.strictEqual(w.length, 1); assert.strictEqual(w[0].id, "w1");
});
test("observe：不耗時間、每人每時段一次、依時段換內容", function () {
  var s = Core.newSave();
  assert.deepStrictEqual(Map.observe(s, "xiaoman"), { ok: true, text: "皂角味" });
  assert.strictEqual(s.time, 0);
  assert.deepStrictEqual(Map.observe(s, "xiaoman"), { error: "done" });
  assert.strictEqual(Map.observed(s, "xiaoman"), true);
  s.time = 3;
  assert.deepStrictEqual(Map.observe(s, "xiaoman"), { ok: true, text: "麵粉" });
  s.time = 6;
  assert.deepStrictEqual(Map.observe(s, "xiaoman"), { error: "absent" });
});
test("contact：耗 1 時段；第一次播初次、之後依時段或其他；認識後顯示名字", function () {
  var s = Core.newSave();
  assert.strictEqual(Map.known(s, "xiaoman"), false);
  var r = Map.contact(s, "xiaoman");
  assert.strictEqual(r.ok, true); assert.strictEqual(r.first, true); assert.strictEqual(r.lines[0].text, "初次");
  assert.strictEqual(s.time, 3); assert.strictEqual(Map.known(s, "xiaoman"), true); assert.strictEqual(s.castSeen.xiaoman, true);
  assert.strictEqual(Map.talkedToday(s, "xiaoman"), true);
  r = Map.contact(s, "xiaoman");
  assert.strictEqual(r.first, false); assert.strictEqual(r.lines[0].text, "平常");
  s.time = 4 * 12 + 9;
  assert.strictEqual(Map.contact(s, "xiaoman").lines[0].text, "睡了");
  assert.strictEqual(Map.talkedToday(s, "xiaoman"), true);
  s.time = 6;
  assert.deepStrictEqual(Map.contact(s, "xiaoman"), { error: "absent" });
});
test("known：在案件裡見過（castSeen）也算認識", function () {
  var s = Core.newSave(); s.castSeen.xiaoman = true;
  assert.strictEqual(Map.known(s, "xiaoman"), true);
});
test("contact：進行中的案件一起扣時辰；推理中不能接觸", function () {
  var s = Core.newSave(), run = Core.startCase(s, "case0", { world: true });   // 第 2 日早上，hours 24
  assert.ok(Map.contact(s, "xiaoman").ok);
  assert.strictEqual(run.hours, 21); assert.strictEqual(s.time, 15);
  run.phase = "board";
  assert.deepStrictEqual(Map.contact(s, "xiaoman"), { error: "busy" });
});
test("followable／follow：案件第 1 天早上、對象在地圖上；拿到卡、耗 1 時段、只能一次", function () {
  var s = Core.newSave(), run = Core.startCase(s, "case0", { world: true });
  assert.strictEqual(Map.followable(s, "xiaoman").id, "f1");
  var r = Map.follow(s, "xiaoman");
  assert.strictEqual(r.ok, true); assert.deepStrictEqual(r.gives, ["ev_x"]); assert.strictEqual(r.lines[0].text, "跟上去了。");
  assert.ok(run.cards.indexOf("ev_x") >= 0); assert.strictEqual(run.followed.f1, true);
  assert.strictEqual(run.hours, 21); assert.strictEqual(s.time, 15);
  assert.strictEqual(Map.followable(s, "xiaoman"), null, "f1 用過了；f2 需要 ev_need");
  run.cards.push("ev_need");
  assert.strictEqual(Map.followable(s, "xiaoman").id, "f2");
  assert.deepStrictEqual(Map.follow(Core.newSave(), "xiaoman"), { error: "none" }, "沒有案件就不能跟");
});
test("followable：時段不對、人不在、推理中都不行", function () {
  var s = Core.newSave(), run = Core.startCase(s, "case0", { world: true });
  s.time = 15;                                  // 午：f1 只在早
  assert.strictEqual(Map.followable(s, "xiaoman"), null);
  s.time = 18;                                  // 暮：人不在
  assert.strictEqual(Map.followable(s, "xiaoman"), null);
  s.time = 12; run.phase = "board";
  assert.strictEqual(Map.followable(s, "xiaoman"), null);
});
test("storyMark：劇情日到了才出現；開始後標成進行中", function () {
  var s = Core.newSave();
  assert.strictEqual(Map.storyMark(s), null, "第 1 日：case0 的劇情日是第 2 日");
  s.time = 12;
  assert.deepStrictEqual(Map.storyMark(s), { caseId: "case0", place: "a", active: false });
  Core.startCase(s, "case0", { world: true });
  assert.deepStrictEqual(Map.storyMark(s), { caseId: "case0", place: "a", active: true });
});

console.log("\n" + passed + " passed");
```

- [ ] **Step 2：跑測試，確認失敗**

Run: `node tools/yakushi_check/map_check.js`
Expected: `Cannot find module '.../yakushi_map.js'`。

- [ ] **Step 3：Core 的存檔欄位**

`static_src/yakushi_core.js`：
- `newSave()` 回傳的物件加 `world: { met: {}, observed: {}, talked: {} }`。
- `normalizeSave` 在 `["cases", "herbsSeen", ...]` 迴圈之後加：
  ```js
      if (raw.world && typeof raw.world === "object" && !Array.isArray(raw.world)) {   // M3b：地圖上的人物狀態
        ["met", "observed", "talked"].forEach(function (k) {
          var v = raw.world[k];
          if (v && typeof v === "object" && !Array.isArray(v)) s.world[k] = v;
        });
      }
  ```
- `startCase` 的 run 物件加 `followed: {}`。
- `normalizeRun` 的 `["solved", "qtries", "skits", "pressed"]` 改成 `["solved", "qtries", "skits", "pressed", "followed"]`。
- api 加 `addCard: addCard`。

`core_check.js` 加：

```js
test("M3b：存檔的 world 欄位補齊；壞資料丟掉", function () {
  assert.deepStrictEqual(Core.newSave().world, { met: {}, observed: {}, talked: {} });
  var s = Core.normalizeSave({ v: 2, world: { met: { xiaoman: true }, observed: [1], talked: "x" } });
  assert.deepStrictEqual(s.world, { met: { xiaoman: true }, observed: {}, talked: {} });
  assert.deepStrictEqual(Core.normalizeSave({ v: 2, world: [1] }).world, { met: {}, observed: {}, talked: {} });
});
```

`core_check` 既有的「normalizeRun：舊存檔的 run 補上 solved／qtries／skits／pressed」測試，把迴圈的鍵也加上 `"followed"`。

- [ ] **Step 4：實作 `static_src/yakushi_map.js`**

```js
// 少女藥師的獨語（yakushi）：地圖與人物走動的規則（M3b，擴張計畫 §4.2.1）。不碰 DOM、不讀寫 localStorage。
// 世界資料由 yakushi_world.js（建置時從 site_src/yakushi_story/world、npc 產生）用 registerWorld() 登記。
// 位置只由「時間＋日程」決定（同一時刻每次算都一樣）；畫面只負責補間動畫。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  function C() { return root.PriTestYakushiCore; }
  function own(o, k) { return !!o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k); }

  var EMPTY = { areas: [], places: [], paths: [], walkers: [], people: {} };
  var world = EMPTY;
  function registerWorld(w) {
    world = w && Array.isArray(w.places) && Array.isArray(w.paths) && Array.isArray(w.walkers) && w.people && typeof w.people === "object" ? w : EMPTY;
  }
  function getWorld() { return world; }
  function find(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function place(id) { return find(world.places, id); }
  function path(id) { return find(world.paths, id); }
  function person(id) { return own(world.people, id) ? world.people[id] : null; }

  function volumeOf(day) { var v = C().volumeAt(day); return v ? v.id : 1; }
  function placeOpen(pl, day) { return !!pl && (pl.open || 1) <= volumeOf(day); }
  function openPlaces(time) {
    var day = C().clockOf(time).day;
    return world.places.filter(function (p) { return placeOpen(p, day); });
  }

  // ---- 日程與位置 ----
  function overrideDay(ov) {
    if (!ov["case"]) return ov.day;
    var e = C().calendarEntry(ov["case"]);
    return e ? e.day + ov.day - 1 : -1;
  }
  function scheduleAt(id, time) {
    var p = person(id); if (!p) return null;
    var c = C().clockOf(time), ovs = p.schedule.overrides || [];
    for (var i = 0; i < ovs.length; i++) if (overrideDay(ovs[i]) === c.day && own(ovs[i].slots, c.slot)) return ovs[i].slots[c.slot];
    return own(p.schedule.base, c.slot) ? p.schedule.base[c.slot] : null;
  }
  function center(pl) { return [pl.pos[0] + pl.pos[2] / 2, pl.pos[1] + pl.pos[3] / 2]; }
  function routePoints(r) {
    var pa = path(r.path), mid = pa ? pa.points.slice() : [];
    if (r.reverse) mid.reverse();
    return [center(place(r.from))].concat(mid, [center(place(r.to))]);
  }
  function along(pts, f) {
    var segs = [], total = 0, i;
    for (i = 1; i < pts.length; i++) {
      var d = Math.sqrt(Math.pow(pts[i][0] - pts[i - 1][0], 2) + Math.pow(pts[i][1] - pts[i - 1][1], 2));
      segs.push(d); total += d;
    }
    if (!total) return pts[0].slice();
    var left = f * total;
    for (i = 0; i < segs.length; i++) {
      if (left <= segs[i] || i === segs.length - 1) {
        var t = segs[i] ? Math.min(1, left / segs[i]) : 0;
        return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
      }
      left -= segs[i];
    }
    return pts[pts.length - 1].slice();
  }
  // 走動中的人：一個時段 3 時辰，依時辰走到 1/6、3/6、5/6 的位置
  function walkFrac(time) { var h = C().clockOf(time).hour % C().HOURS_PER_SLOT; return (h + 0.5) / C().HOURS_PER_SLOT; }
  function round(v) { return Math.round(v * 100) / 100; }
  function positionAt(id, time) {
    var e = scheduleAt(id, time); if (!e) return null;
    var day = C().clockOf(time).day;
    if (e.place) {
      var pl = place(e.place);
      if (!placeOpen(pl, day)) return null;
      var c = center(pl);
      return { x: round(c[0]), y: round(c[1]), place: e.place, walking: false, doing: e.doing };
    }
    if (!placeOpen(place(e.from), day) || !placeOpen(place(e.to), day)) return null;
    var xy = along(routePoints(e), walkFrac(time));
    return { x: round(xy[0]), y: round(xy[1]), place: null, from: e.from, to: e.to, walking: true, doing: e.doing };
  }
  function peopleAt(time) {
    var out = [];
    Object.keys(world.people).forEach(function (id) {
      var p = positionAt(id, time);
      if (p) { p.id = id; out.push(p); }
    });
    return out;
  }
  function slotIndex(time) { return Math.floor(Math.max(0, Math.floor(Number(time)) || 0) / C().HOURS_PER_SLOT); }
  // 路人：每個時段換一條路線（依序輪流），不能點
  function walkersAt(time) {
    var day = C().clockOf(time).day, n = slotIndex(time), out = [];
    world.walkers.forEach(function (w, i) {
      if (!w.routes.length) return;
      var r = w.routes[(n + i) % w.routes.length];
      if (!placeOpen(place(r.from), day) || !placeOpen(place(r.to), day)) return;
      var xy = along(routePoints(r), walkFrac(time));
      out.push({ id: w.id, x: round(xy[0]), y: round(xy[1]), looks: w.looks });
    });
    return out;
  }

  // ---- 人物狀態（save.world）----
  function ws(save) {
    if (!save.world || typeof save.world !== "object") save.world = { met: {}, observed: {}, talked: {} };
    ["met", "observed", "talked"].forEach(function (k) { if (!save.world[k] || typeof save.world[k] !== "object") save.world[k] = {}; });
    return save.world;
  }
  function known(save, id) {
    var w = ws(save);
    return (own(w.met, id) && w.met[id] === true) || (own(save.castSeen, id) && save.castSeen[id] === true);
  }
  function observed(save, id) { var w = ws(save); return own(w.observed, id) && w.observed[id] === slotIndex(save.time); }
  function talkedToday(save, id) { var w = ws(save); return own(w.talked, id) && w.talked[id] === C().clockOf(save.time).day; }

  // ---- 行動 ----
  function observe(save, id) {
    var p = person(id);
    if (!p || !positionAt(id, save.time)) return { error: "absent" };
    if (observed(save, id)) return { error: "done" };
    ws(save).observed[id] = slotIndex(save.time);
    var slot = C().clockOf(save.time).slot;
    return { ok: true, text: (own(p.observe, slot) && p.observe[slot]) || p.observe["default"] || "" };
  }
  function contact(save, id) {
    var p = person(id);
    if (!p || !positionAt(id, save.time)) return { error: "absent" };
    var w = ws(save), c = C().clockOf(save.time), first = !(own(w.met, id) && w.met[id] === true);
    var r = C().passTime(save, C().HOURS_PER_SLOT);
    if (r.error) return r;
    w.met[id] = true; save.castSeen[id] = true; w.talked[id] = c.day;
    var lines = (first && p.contact.first) || (own(p.contact, c.slot) && p.contact[c.slot]) || p.contact["default"] || [];
    return { ok: true, first: first, lines: lines };
  }
  function followable(save, id) {
    var run = C().activeRun(save);
    if (!run || run.phase !== "investigate" || !positionAt(id, save.time)) return null;
    var def = C().getCase(run.caseId), e = C().calendarEntry(run.caseId), c = C().clockOf(save.time);
    var caseDay = e ? c.day - e.day + 1 : 0, list = (def && def.follows) || [];
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (f.npc !== id || (run.followed && run.followed[f.id] === true)) continue;
      if (f.day && f.day !== caseDay) continue;
      if (f.slots && f.slots.length && f.slots.indexOf(c.slot) < 0) continue;
      if (!(f.requires || []).every(function (x) { return run.cards.indexOf(x) >= 0; })) continue;
      return f;
    }
    return null;
  }
  function follow(save, id) {
    var f = followable(save, id);
    if (!f) return { error: "none" };
    var run = C().activeRun(save);
    if (!run.followed || typeof run.followed !== "object") run.followed = {};
    run.followed[f.id] = true;
    f.gives.forEach(function (x) { C().addCard(run, x); });
    C().passTime(save, C().HOURS_PER_SLOT);
    return { ok: true, lines: f.lines, gives: f.gives.slice() };
  }

  // 地圖上的「！」：進行中的案件，或劇情日已到、還沒開始的案件
  function storyMark(save) {
    var run = C().activeRun(save), e;
    if (run) {
      e = C().calendarEntry(run.caseId);
      return e && e.place ? { caseId: run.caseId, place: e.place, active: true } : null;
    }
    var n = C().nextStory(save);
    if (!n || !n.due || save.unlocked.indexOf(n.caseId) < 0) return null;
    e = C().calendarEntry(n.caseId);
    return e && e.place ? { caseId: n.caseId, place: e.place, active: false } : null;
  }

  var api = {
    registerWorld: registerWorld, getWorld: getWorld, place: place, person: person, openPlaces: openPlaces,
    scheduleAt: scheduleAt, positionAt: positionAt, peopleAt: peopleAt, walkersAt: walkersAt,
    known: known, observed: observed, talkedToday: talkedToday,
    observe: observe, contact: contact, followable: followable, follow: follow, storyMark: storyMark
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PriTestYakushiMap = api;
})();
```

`site_src/yakushi_page.py` 的 `YAKUSHI_SCRIPTS` 在 `"yakushi.js"` 之前加 `"yakushi_map.js"`。頁面的載入順序會變成：`yakushi_core.js` → `yakushi_map.js` → 案件 → 日曆 → 世界 → `yakushi.js`。更新檔頭 docstring 的載入順序說明。

- [ ] **Step 5：cases_check 檢查實際資料**

在 `cases_check.js` 的日曆測試之後加：

```js
// M3b：地圖與人物（require 時就會 registerWorld）
var MapRules = require(path.join(SRC, "yakushi_map.js"));
global.PriTestYakushiMap = MapRules;
MapRules.registerWorld(require(path.join(CASES, "yakushi_world.js")));
test("地圖：每一案的劇情日，地圖上那個地點有「！」", function () {
  var s = Core.newSave();
  Core.CASE_ORDER.forEach(function (id) {
    var e = Core.calendarEntry(id);
    s.unlocked = Core.CASE_ORDER.slice(); s.active = null;
    s.time = (e.day - 1) * Core.HOURS_PER_DAY;
    assert.ok(MapRules.place(e.place), id + " 的地點不在地圖上");
    assert.deepStrictEqual(MapRules.storyMark(s), { caseId: id, place: e.place, active: false }, id);
    s.cases[id] = { cleared: true };
  });
});
test("地圖：每個時段至少有一位人物在地圖上，路人不超過 8 位", function () {
  for (var t = 0; t < 12; t += 3) {
    assert.ok(MapRules.peopleAt(t).length >= 1, "時辰 " + t + " 地圖上沒有人");
    assert.ok(MapRules.walkersAt(t).length <= 8);
  }
});
```

注意：`yakushi_world.js` 要在 `yakushi_map.js` 之後 require 才會自動登記；上面明確呼叫 `registerWorld`，順序就不重要了。

- [ ] **Step 6：跑測試，確認通過**

```
node --check static_src/yakushi_map.js
PYTHONIOENCODING=utf-8 py -3 generate.py
node tools/yakushi_check/map_check.js      → 11 passed
node tools/yakushi_check/core_check.js     → 47 passed
node tools/yakushi_check/cases_check.js    → 55 passed
```

- [ ] **Step 7：Commit**

```bash
git add static_src/yakushi_map.js static_src/yakushi_core.js site_src/yakushi_page.py tools/yakushi_check/map_check.js tools/yakushi_check/core_check.js tools/yakushi_check/cases_check.js
git commit -m "feat(yakushi): M3b 地圖規則：人物位置、觀察、接觸、跟上去"
```

---

### Task 4：畫面：內廷地圖、人物資訊卡、從地圖開始案件

**Files:**
- Modify: `static_src/yakushi.js`
- Modify: `site_src/i18n_yakushi.py`、`static_src/css/yakushi.css`
- Test: `tools/yakushi_check/ui_check.js`

**Interfaces:**
- Consumes：Task 3 的 `window.PriTestYakushiMap` 全部函式。
- Produces（畫面元素，給 ui_check 使用）：
  - 地圖：`#ys-scene.ys-map`。
  - 地點：`[data-ys-mplace="<id>"]`；有劇情時，裡面有 `.ys-mark`。
  - 人物：`[data-ys-npc="<id>"]`；在地圖上，也在地點面板裡。
  - 路人：`.ys-walker`。
  - 地點面板：`#ys-place-panel`，裡面有 `#ys-place-case`、`#ys-place-close`。
  - 人物資訊卡：`#ys-npc-card`，裡面有 `#ys-npc-observe`、`#ys-npc-contact`、`#ys-npc-follow`、`#ys-npc-close`、`#ys-npc-note`。
  - 沿用 M3a：`#ys-day`、`#ys-rest`、`#ys-sleep`、`#ys-day-case`、`#ys-day-close`、`#ys-open-day`。

- [ ] **Step 1：i18n**

`site_src/i18n_yakushi.py`：
- `ys_day` 的值改成 `"前往內廷"`。
- 刪掉 `ys_day_story_due`，在 M3a 那組字串後加：

```python
    # M3b 地圖與人物
    ("ys_day_story_at", "今天，{place}那邊似乎有事。"),
    ("ys_case_on_day", "第 {day} 日・{place}"),
    ("ys_npc_unknown", "？？？"),
    ("ys_npc_observe", "觀察"),
    ("ys_npc_contact", "接觸（1 時段）"),
    ("ys_npc_follow", "跟上去（1 時段）"),
    ("ys_npc_close", "不理"),
    ("ys_npc_tag_case", "！ 案件關係人"),
    ("ys_npc_tag_talked", "今天已經談過"),
    ("ys_npc_observe_none", "看不出什麼特別的。"),
    ("ys_npc_busy", "推理還沒結束，現在沒空找人說話。"),
    ("ys_npc_contact_default", "……（對方只是點了點頭。）"),
    ("ys_npc_contacted", "聊了一陣子。"),
    ("ys_npc_followed", "悄悄跟了一段路。"),
    ("ys_place_case_go", "前往調查：{title}"),
    ("ys_place_case_start", "事件：{title}"),
    ("ys_place_empty", "現在這裡沒有人。"),
    ("ys_place_close", "關閉"),
```

- [ ] **Step 2：地圖畫面**

`static_src/yakushi.js`：
- 檔頭加 `var MapR = window.PriTestYakushiMap;`（放在 `var Core = ...` 那行之後）。不要用 `Map` 這個名字，會蓋掉 ES6 的全域 `Map`。
- `ui` 物件加 `mplace: null, npc: null, npcNote: ""`。
- 把 M3a 的 `screenDay()` 整個換成下面的內容（`clockText`、`clockBar`、`dayNoteAfter` 保留）：

```js
  // ===== 內廷地圖（M3b）=====
  // 人偶：先畫在上一次的位置，下一個影格再移到新位置，靠 CSS transition 補間；減少動態時直接放到新位置
  var REDUCED = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var lastPos = {};
  function tokenPos(key, x, y) {
    var from = !REDUCED && lastPos[key] ? lastPos[key] : [x, y];
    lastPos[key] = [x, y];
    return 'style="left:' + from[0] + "%;top:" + from[1] + '%" data-ys-x="' + x + '" data-ys-y="' + y + '"';
  }
  function animateTokens() {
    var els = appEl.querySelectorAll("[data-ys-x]");
    if (!els.length) return;
    function go() {
      for (var i = 0; i < els.length; i++) {
        els[i].style.left = els[i].getAttribute("data-ys-x") + "%";
        els[i].style.top = els[i].getAttribute("data-ys-y") + "%";
      }
    }
    if (REDUCED || !window.requestAnimationFrame) go();
    else window.requestAnimationFrame(function () { window.requestAnimationFrame(go); });
  }
  function npcLabel(id) { return MapR.known(state, id) ? personName(id) : t("ys_npc_unknown"); }
  function mapHtml() {
    var time = state.time, mark = MapR.storyMark(state), area = MapR.getWorld().areas[0], stay = {};
    var bg = area && area.bg ? ' style="background-image:url(' + esc(SCENE_BASE + area.bg + ".webp") + ')"' : "";
    var h = '<div id="ys-scene" class="ys-scene ys-map' + (area && area.bg ? " ys-scene-art" : "") + (EDIT ? " ys-scene-edit" : "") + '"' + bg + ">" +
      '<span class="ys-scene-name" aria-hidden="true">' + esc(area ? area.name : "") + "</span>";
    MapR.openPlaces(time).forEach(function (pl) {
      var p = pl.pos, story = !!mark && mark.place === pl.id;
      h += '<button type="button" class="ys-mplace' + (story ? " ys-mplace-story" : "") + (ui.mplace === pl.id ? " ys-on" : "") +
        '" data-ys-mplace="' + esc(pl.id) + '" style="left:' + p[0] + "%;top:" + p[1] + "%;width:" + p[2] + "%;height:" + p[3] + '%">' +
        '<span class="ys-mplace-name">' + esc(pl.name) + (story ? '<b class="ys-mark">！</b>' : "") + (EDIT ? " <code>" + esc(pl.id) + "</code>" : "") + "</span></button>";
    });
    MapR.walkersAt(time).forEach(function (w) {
      h += '<span class="ys-walker" aria-hidden="true" ' + tokenPos("w:" + w.id, w.x, w.y) + "></span>";
    });
    MapR.peopleAt(time).forEach(function (p) {
      var k = 0;
      if (p.place) { k = stay[p.place] || 0; stay[p.place] = k + 1; }
      // 同一地點的人錯開排（每列 3 人）
      var x = Math.round((p.x + (p.place ? ((k % 3) - 1) * 5 : 0)) * 100) / 100, y = Math.round((p.y + (p.place ? Math.floor(k / 3) * 7 : 0)) * 100) / 100;
      var met = MapR.known(state, p.id), alert = !!MapR.followable(state, p.id), name = npcLabel(p.id);
      h += '<button type="button" class="ys-npc' + (met ? "" : " ys-npc-unknown") + (alert ? " ys-npc-alert" : "") + '" data-ys-npc="' + esc(p.id) + '" ' +
        tokenPos("n:" + p.id, x, y) + ' aria-label="' + esc(name) + '"><span class="ys-npc-face">' + esc(met ? name.charAt(0) : "？") + "</span>" +
        (alert ? '<b class="ys-mark">！</b>' : "") + "</button>";
    });
    if (EDIT) h += '<span id="ys-edit-box" class="ys-edit-box" hidden></span>';
    h += "</div>";
    if (EDIT) h += '<p id="ys-edit-out" class="ys-edit-out">' + esc(t("ys_edit_hint")) + "</p>";
    return h;
  }
  function smallBtn(id, key, disabled, quiet) {
    return '<button type="button" class="ys-btn' + (quiet ? " ys-btn-quiet" : "") + '" id="' + id + '"' + (disabled ? " disabled" : "") + ">" + esc(t(key)) + "</button>";
  }
  function placePanelHtml() {
    var pl = ui.mplace ? MapR.place(ui.mplace) : null;
    if (!pl) return "";
    var mark = MapR.storyMark(state), here = MapR.peopleAt(state.time).filter(function (p) { return p.place === pl.id; });
    var h = '<div id="ys-place-panel" class="ys-npc-card"><p class="ys-npc-name">' + esc(pl.name) + "</p>";
    if (pl.text) h += '<p class="ys-npc-doing">' + esc(pl.text) + "</p>";
    if (mark && mark.place === pl.id) {
      var def = Core.getCase(mark.caseId);
      h += '<button type="button" class="ys-btn ys-btn-main" id="ys-place-case">' +
        esc(t(mark.active ? "ys_place_case_go" : "ys_place_case_start", { title: def ? def.title : "" })) + "</button>";
    }
    h += '<div class="ys-row">';
    here.forEach(function (p) { h += '<button type="button" class="ys-btn" data-ys-npc="' + esc(p.id) + '">' + esc(npcLabel(p.id)) + "</button>"; });
    if (!here.length) h += '<p class="ys-day-note">' + esc(t("ys_place_empty")) + "</p>";
    return h + "</div>" + smallBtn("ys-place-close", "ys_place_close", false, true) + "</div>";
  }
  function npcCardHtml() {
    var id = ui.npc, pos = id ? MapR.positionAt(id, state.time) : null, p = id ? MapR.person(id) : null;
    if (!pos || !p) return "";
    var met = MapR.known(state, id), c = Cast.get(id), f = MapR.followable(state, id);
    var run = Core.activeRun(state), busy = !!run && run.phase !== "investigate", tags = [];
    var h = '<div id="ys-npc-card" class="ys-npc-card"><p class="ys-npc-name">' + esc(met && c ? c.name + "・" + c.role : t("ys_npc_unknown")) + "</p>";
    if (!met) h += '<p class="ys-npc-looks">' + esc(p.looks) + "</p>";
    h += '<p class="ys-npc-doing">' + esc(pos.doing) + "</p>";
    if (f) tags.push(t("ys_npc_tag_case"));
    if (MapR.talkedToday(state, id)) tags.push(t("ys_npc_tag_talked"));
    if (tags.length) h += '<p class="ys-npc-tags">' + esc(tags.join("・")) + "</p>";
    if (ui.npcNote) h += '<p id="ys-npc-note" class="ys-npc-note">' + esc(ui.npcNote) + "</p>";
    return h + '<div class="ys-row">' + smallBtn("ys-npc-observe", "ys_npc_observe", MapR.observed(state, id)) +
      smallBtn("ys-npc-contact", "ys_npc_contact", busy) + (f ? smallBtn("ys-npc-follow", "ys_npc_follow", false) : "") +
      smallBtn("ys-npc-close", "ys_npc_close", false, true) + "</div></div>";
  }
  function screenDay() {
    var run = Core.activeRun(state), def = run ? Core.getCase(run.caseId) : null, mark = MapR.storyMark(state);
    var h = clockBar() + '<div id="ys-day" class="ys-day">' + mapHtml() + placePanelHtml() + npcCardHtml();
    if (ui.dayNote) h += '<p class="ys-day-note">' + esc(ui.dayNote) + "</p>";
    if (run && def) {
      h += '<button type="button" class="ys-btn ys-btn-main" id="ys-day-case">' +
        esc(t(run.phase === "investigate" ? "ys_day_case" : run.phase === "done" ? "ys_day_ending" : "ys_day_board", { title: def.title })) + "</button>";
    } else {
      var mp = mark ? MapR.place(mark.place) : null;
      h += '<p class="ys-day-note">' + esc(mp ? t("ys_day_story_at", { place: mp.name }) : t("ys_day_quiet")) + "</p>";
    }
    var busy = !!run && run.phase !== "investigate";
    h += '<div class="ys-row"><button type="button" class="ys-btn" id="ys-rest"' + (busy ? " disabled" : "") + ">" + esc(t("ys_rest")) + "</button>" +
      '<button type="button" class="ys-btn" id="ys-sleep"' + (busy ? " disabled" : "") + ">" + esc(t("ys_sleep")) + "</button></div>" +
      '<div class="ys-row"><button type="button" class="ys-btn ys-btn-quiet" id="ys-day-close">' + esc(t("ys_day_close")) + "</button></div></div>";
    return h;
  }
```

- `render()` 的 `appEl.innerHTML = html;` 之後加：`if (ui.screen === "day") animateTokens();`

- [ ] **Step 3：標題的案件列表**

`screenTitle()` 的迴圈裡，按鈕可不可以按、副標題怎麼寫，改成以下規則：
- 已通關：可以按，是回顧。
- 有進行中的 run：可以按，顯示「繼續」。
- 其他沒通關的：不能按。已解鎖的顯示「第 N 日・地點」，表示案件會在地圖上發生。

```js
      var unlocked = state.unlocked.indexOf(id) >= 0, cleared = !!(state.cases[id] && state.cases[id].cleared);
      var run = state.cases[id] && state.cases[id].run;   // phase "done"＝結局播到一半離開，也算「繼續」
      var hasRun = !!run, canRestart = unlocked && !!run && run.phase !== "done";
      var canOpen = unlocked && (cleared || hasRun), ce = Core.calendarEntry(id), cp = ce ? MapR.place(ce.place) : null;
      var sub = !unlocked ? t("ys_case_locked") : hasRun ? t("ys_continue") : cleared ? t("ys_new")
        : t("ys_case_on_day", { day: ce ? ce.day : "?", place: cp ? cp.name : "" });
```

按鈕的 `disabled` 改用 `canOpen`，副標題改用 `sub`。`ys-best`、`ys-restart` 的部分不變。

- [ ] **Step 4：按鈕處理**

`onClick` 裡，在 `if (d.ysCase) ...` 之前加：

```js
    if (d.ysMplace) { ui.mplace = ui.mplace === d.ysMplace ? null : d.ysMplace; ui.npc = null; render(); return; }
    if (d.ysNpc) { ui.npc = d.ysNpc; ui.npcNote = ""; ui.mplace = null; render(); return; }
```

在 switch 裡加：

```js
      case "ys-place-close": ui.mplace = null; render(); break;
      case "ys-place-case": { var mk = MapR.storyMark(state); ui.mplace = null; if (mk) openCase(mk.caseId); } break;
      case "ys-npc-close": ui.npc = null; ui.npcNote = ""; render(); break;
      case "ys-npc-observe":
        if (ui.npc) { var ob = MapR.observe(state, ui.npc); if (ob.ok) ui.npcNote = ob.text || t("ys_npc_observe_none"); done(); }
        break;
      case "ys-npc-contact":
        if (ui.npc) {
          var who = ui.npc, ct = MapR.contact(state, who);
          if (!ct.ok) { ui.npcNote = t("ys_npc_busy"); render(); break; }
          ui.npc = null; save();
          playLines(ct.lines.length ? ct.lines : [{ who: who, text: t("ys_npc_contact_default") }],
            function () { ui.screen = "day"; ui.dayNote = dayNoteAfter("ys_npc_contacted"); render(); });
        }
        break;
      case "ys-npc-follow":
        if (ui.npc) {
          var fr = MapR.follow(state, ui.npc), fdef = Core.getCase(state.active);
          if (!fr.ok) { render(); break; }
          ui.npc = null; save();
          playLines(fr.lines.concat(fr.gives.map(function (c) { return { who: null, text: t("ys_q_gain_card", { name: cardName(fdef, c) }) }; })),
            function () { ui.screen = "day"; ui.dayNote = dayNoteAfter("ys_npc_followed"); render(); });
        }
        break;
```

`ys-open-day`、`ys-day-close`、`ys-back-title` 這三個 case 都要多清一次 `ui.mplace = null; ui.npc = null; ui.npcNote = "";`。

`openCase(id)` 已經處理「沒有 run 就 beginCase」。`beginCase` 對沒通關的案件走日曆模式（M3a），所以地點面板的「事件：…」直接呼叫 `openCase` 就好。

- [ ] **Step 5：樣式**

在 `static_src/css/yakushi.css` 的 `.ys-day` 那幾行之後加：

```css
.ys-map { margin-bottom: 6px; }
.ys-mplace { position: absolute; display: flex; align-items: flex-end; justify-content: center; min-width: 44px; min-height: 44px; padding: 2px;
  font: inherit; color: var(--ys-ink); background: rgba(244,236,216,.55); border: 1px solid var(--ys-line); border-radius: 4px; cursor: pointer; }
.ys-mplace.ys-on, .ys-mplace:focus-visible { border-color: var(--ys-red); outline: none; }
.ys-mplace-story { border-color: var(--ys-red); box-shadow: 0 0 0 2px rgba(168,50,45,.3); }
.ys-mplace-name { padding: 0 4px; font-size: .72rem; line-height: 1.25; color: #2b2420; background: rgba(244,236,216,.85); border-radius: 3px; }
.ys-mark { margin-left: 2px; font-weight: bold; color: var(--ys-red); }
.ys-npc { position: absolute; z-index: 2; display: flex; align-items: center; justify-content: center; min-width: 44px; min-height: 44px;
  padding: 0; font: inherit; background: transparent; border: 0; cursor: pointer; transform: translate(-50%, -80%);
  transition: left 1.2s ease-in-out, top 1.2s ease-in-out; }
.ys-npc-face { display: inline-flex; align-items: center; justify-content: center; width: 1.9em; height: 1.9em; border-radius: 50%;
  font-weight: bold; color: #f4ecd8; background: var(--ys-jade); box-shadow: 0 2px 0 rgba(43,36,32,.35); }
.ys-npc-unknown .ys-npc-face { color: var(--ys-paper); background: var(--ys-ink); }
.ys-npc-alert .ys-npc-face { background: var(--ys-red); }
.ys-npc .ys-mark { position: absolute; top: 0; right: 2px; margin: 0; }
.ys-walker { position: absolute; z-index: 1; width: 10px; height: 16px; margin: -16px 0 0 -5px; border-radius: 5px 5px 2px 2px;
  background: rgba(43,36,32,.35); pointer-events: none; transition: left 1.2s ease-in-out, top 1.2s ease-in-out; }
.ys-npc-card { margin: 8px 0; padding: 8px 10px; border: 1px solid var(--ys-line); border-radius: 4px; }
.ys-npc-name { margin: 0 0 4px; font-weight: bold; }
.ys-npc-looks, .ys-npc-doing, .ys-npc-note { margin: 0 0 4px; }
.ys-npc-tags { margin: 0 0 4px; font-size: .85rem; color: var(--ys-red); }
@media (prefers-reduced-motion: reduce) { .ys-npc, .ys-walker { transition: none; } }
```

Run: `py -3 tools/split_css.py --check` → 沒有輸出。

- [ ] **Step 6：ui_check**

**標題與序章的開始**：把第一個 `await tap('[data-ys-case="case0"]');`（在 `def0` 與 `expectSkit` 函式之後）換成：

```js
  // M3b：沒通關的案件不能從標題開始，要從內廷地圖的地點開始
  assert.strictEqual(await page.locator('[data-ys-case="case0"]').isDisabled(), true, "沒通關的案件不能從標題開始");
  assert.ok((await page.textContent('[data-ys-case="case0"]')).indexOf("第 1 日") >= 0, "標題要寫案件在第幾日發生");
  await tap("#ys-open-day");
  assert.strictEqual(await page.locator("#ys-scene.ys-map").count(), 1, "今日畫面要有內廷地圖");
  assert.strictEqual(await page.locator('[data-ys-mplace="dorm"] .ys-mark').count(), 1, "序章的地點要有「！」");
  assert.ok(await page.locator(".ys-walker").count() >= 1, "地圖上要有路人");
  // 人物：還沒認識顯示「？？？」；觀察不耗時間、同一時段只能一次
  var npc0 = await page.evaluate(function () { var p = window.PriTestYakushiMap.peopleAt(0)[0]; return p && p.id; });
  assert.ok(npc0, "第 1 日早上地圖上要有人");
  await tap('[data-ys-npc="' + npc0 + '"]');
  assert.ok((await page.textContent("#ys-npc-card")).indexOf("？？？") >= 0, "還沒認識的人顯示 ？？？");
  await tap("#ys-npc-observe");
  assert.strictEqual((await st()).time, 0, "觀察不耗時間");
  assert.strictEqual(await page.locator("#ys-npc-observe").isDisabled(), true, "同一時段只能觀察一次");
  assert.ok((await page.textContent("#ys-npc-note")).length > 0);
  await tap("#ys-npc-close");
  await tap('[data-ys-mplace="dorm"]');
  await tap("#ys-place-case");
```

之後的 `await tap("#ys-story-skip");`、`expectSkit("start", ...)` 照舊。

**案 1 的開始**：把 `await tap('[data-ys-case="case1"]');`（在 `solveRequired1` 定義之後）換成：

```js
  // M3b：案 1 的劇情日是第 3 日，睡到那天，到長樂宮開始
  await tap("#ys-open-day");
  while ((await st()).time < 24) await tap("#ys-sleep");
  assert.strictEqual(await page.locator('[data-ys-mplace="changle"] .ys-mark').count(), 1, "案 1 的地點要有「！」");
  await tap('[data-ys-mplace="changle"]');
  await tap("#ys-place-case");
```

`s1.time === 2 * 12` 那個斷言照舊成立：睡覺停在第 3 日早上。

**序章結案後的標題**：`#ys-ending-back` 之後的 `assert.strictEqual(await page.locator('[data-ys-case="case1"]').isDisabled(), false);` 要改成下面這樣。案 1 雖然已解鎖，但還沒通關、也沒有 run，所以從標題不能按。

```js
  assert.strictEqual(await page.locator('[data-ys-case="case1"]').isDisabled(), true, "已解鎖但沒通關的案件要從地圖開始");
  assert.ok((await page.textContent('[data-ys-case="case1"]')).indexOf("第 3 日") >= 0);
```

**接觸與跟上去**：在案 1 今日畫面的流程裡，`await tap("#ys-day-case");` 之前、`assert.strictEqual((await st()).time % 12, 0, "睡到明天早上");` 之後加：

```js
  // M3b：接觸耗 1 時段（也扣案件時辰）；第一次之後顯示名字
  var who1 = await page.evaluate(function () {
    var M = window.PriTestYakushiMap, s = window.PriTestYakushi._debugState();
    var p = M.peopleAt(s.time).filter(function (x) { return !M.known(s, x.id); })[0] || M.peopleAt(s.time)[0];
    return p.id;
  });
  var tBefore = (await st()).time, hBefore = (await run()).hours;
  await tap('[data-ys-npc="' + who1 + '"]');
  await tap("#ys-npc-contact");
  await tap("#ys-story-skip");
  assert.strictEqual((await st()).time, tBefore + 3, "接觸耗 1 時段");
  assert.strictEqual((await run()).hours, hBefore - 3, "接觸也扣案件時辰");
  assert.strictEqual((await st()).world.met[who1], true);
  assert.ok((await page.textContent("#ys-day")).indexOf("聊了一陣子") >= 0);
  // 跟上去：在頁面上替案 1 加一段【跟上去】（正式劇本還沒有），對象是現在地圖上的人
  var who2 = await page.evaluate(function () {
    var C = window.PriTestYakushiCore, M = window.PriTestYakushiMap, s = window.PriTestYakushi._debugState(), d = C.getCase("case1");
    var id = M.peopleAt(s.time)[0].id, card = Object.keys(d.cards)[0];
    d.follows = [{ id: "f_ui", title: "測試", npc: id, day: null, slots: [], requires: [], gives: [card], lines: [{ who: null, text: "悄悄跟了過去。" }] }];
    return id;
  });
  await tap("#ys-day-close"); await tap("#ys-open-day");      // 重畫地圖，讓「！」出現
  assert.strictEqual(await page.locator('[data-ys-npc="' + who2 + '"].ys-npc-alert').count(), 1, "可以跟上去的人要有「！」");
  await tap('[data-ys-npc="' + who2 + '"]');
  await tap("#ys-npc-follow");
  await tap("#ys-story-skip");
  r = await run();
  assert.strictEqual(r.followed.f_ui, true);
  assert.strictEqual(await page.locator("#ys-npc-follow").count(), 0, "同一段只能跟一次");
```

**壞檔測試**：`isDisabled(), false` 那一行（「案 0 已結案 → 案 1 已解鎖，壞 run 被丟棄」）改成：

```js
  assert.strictEqual(await page.locator('[data-ys-case="case1"]').isDisabled(), true, "案 1 的壞 run 被丟棄；沒通關又沒有 run → 要從地圖開始");
  assert.ok((await page.textContent('[data-ys-case="case1"]')).indexOf("第 3 日") >= 0);
```

**案 4**：把解鎖 case4 的 `page.evaluate` 改成「前面的案件都通關、時間到第 21 日」，再從地圖開始：

```js
  await page.evaluate(function () {
    var s = JSON.parse(localStorage.getItem("pritest-yakushi-save"));
    ["case1", "case2", "case3"].forEach(function (id) { s.cases[id] = { cleared: true }; });
    ["case2", "case3", "case4"].forEach(function (id) { if (s.unlocked.indexOf(id) < 0) s.unlocked.push(id); });
    s.time = 20 * 12; s.active = null;
    localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
  });
  await page.reload();
  await tap("#ys-open-day");
  await tap('[data-ys-mplace="garden"]');
  await tap("#ys-place-case");
```

原本的 `await tap('[data-ys-case="case4"]');` 刪掉，後面的 `#ys-story-skip` 起照舊。

- [ ] **Step 7：跑全部檢查**

```
PYTHONIOENCODING=utf-8 py -3 generate.py
node --check static_src/yakushi.js
node tools/yakushi_check/core_check.js
node tools/yakushi_check/cases_check.js
node tools/yakushi_check/map_check.js
py -3 tools/yakushi_check/script_check.py
py -3 tools/split_css.py --check
py -3 -m http.server 8974 --directory dist   （背景）
node tools/yakushi_check/ui_check.js
```

Expected: 全部通過，ui_check 印出 `ui_check ok`，`errors` 是空的。跑完關掉 8974 埠的 server。

- [ ] **Step 8：手動確認**

開 `http://localhost:8974/yakushi/?ysedit=1`，付款分頁密碼是 `nightnight`。確認以下幾點：
- 地圖上 8 個地點、路人、人偶都看得到，手機寬（375）不會出現橫向捲動。
- 按休息後，人偶會從原本的位置慢慢走到新位置。
- 在地圖上拖曳時，下方會顯示座標。
- 宿舍有「！」，點了開始序章。

- [ ] **Step 9：Commit**

```bash
git add static_src/yakushi.js site_src/i18n_yakushi.py static_src/css/yakushi.css tools/yakushi_check/ui_check.js
git commit -m "feat(yakushi): M3b 內廷地圖畫面、人物資訊卡、從地圖開始案件"
```

---

### Task 5：文件、版本、驗證

**Files:**
- Modify: `docs/yakushi_expansion_plan.md`（§9）、`site_src/version.py`

- [ ] **Step 1：擴張計畫**
  - §9 表格的 M3b 那一列加上 `✅ 2026-12-xx`，內容改寫成：「內廷地圖（8 地點）、地圖檔與人物檔、人物日程與走動、資訊卡（觀察／接觸／跟上去）、案件從地圖的地點開始」。
  - 表格下方 M3a 的註記改成：「M3b 起，沒通關的案件從地圖開始；標題的案件列表只剩回顧與繼續。」
  - 加一行：「M3b 的計畫：`docs/superpowers/plans/2026-12-16-yakushi-m3b-map-people.md`」。

- [ ] **Step 2：版本**
  - 執行 `grep -n "VERSION" site_src/version.py`。
  - minor 加 1：`2.89.0` → `2.90.0`，以檔案裡的實際值為準。

- [ ] **Step 3：全部檢查再跑一次**（指令同 Task 4 Step 7），再交 `qa` subagent。交付時說明：
  - 變更檔案。
  - 位置的確定性計算：`scheduleAt` → `positionAt`，覆寫優先。
  - 時間成本：觀察 0；接觸、跟上去 1 時段，走 `Core.passTime`。
  - 跟上去的卡只能當額外證據，由轉換器擋下。
  - 標題列表的新規則。

- [ ] **Step 4：Commit 與推送**

```bash
git add docs/yakushi_expansion_plan.md site_src/version.py
git commit -m "docs(yakushi): M3b 完成"
git push -q private main
```

---

## 不在本計畫範圍

- 城下地圖、出宮許可點數（§4.2）：M6。M3b 的宮外案件從「宮門」出發。
- 新 NPC（啞婆婆、胖廚子等）、信賴、支線、人物冊頁面：M4。資訊卡的「信賴」欄位也在 M4 才顯示。
- 案件劇本專屬的「觀察」線索（觀察某人得到證物）：目前只有跟上去會給卡。等試玩後再決定要不要加。
- 進入一般地點的點選式場景（地點裡的熱點）：M3b 的地點只有面板，顯示說明、在場的人和劇情按鈕。
- 日課：M3c。
- 地圖插圖與人偶小圖（§7）：沒有插圖時顯示水墨底色、圓形徽記，插圖之後補上。
