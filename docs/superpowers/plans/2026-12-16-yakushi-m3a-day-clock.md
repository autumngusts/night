# 少女藥師 M3a「日與時段」Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 讓遊戲有「第幾日・早午暮夜」的日曆。案件在日曆上的劇情日發生，期限以「日」計算；玩家可以在案件中途休息、睡覺，用掉的時辰記到日曆上；存檔升級成 v2，舊存檔的進度保留。

**Architecture:**
- 時間的唯一來源是存檔的 `save.time`，也就是從第 1 日早上算起的「時辰數」：一日 12 時辰，早、午、暮、夜各 3 時辰。
- 案件規則函式照舊只拿 `run`，不拿 `save`。
  - `spend()` 另外把用掉的時辰累計在 `run.spent`。
  - 畫面每次存檔前呼叫 `Core.syncTime(save)`，把還沒記上的時辰加到 `save.time`。
- 案件之外的行動（休息、睡覺）用 `Core.passTime(save, n)`。進行中的案件會一起扣時辰。
- 劇情日與期限寫在新的劇本檔 `site_src/yakushi_story/calendar.txt`。建置時轉成 `yakushi_calendar.js`，用 `Core.registerCalendar()` 登記。

**Tech Stack:** Vanilla ES5 IIFE、Python 轉換器（`site_src/yakushi_script.py`）、Node `assert` 檢查、Playwright（`ui_check.js`）。

## Global Constraints

- 依據：`docs/yakushi_expansion_plan.md` §2（卷、日、時段）、§8（存檔 v2）、§9（M3）。這份計畫是 M3 的第一份，地圖與人物走動是 M3b，日課是 M3c，**不在本計畫範圍**。
- **時間單位（2026-12-16 使用者定案）**：
  - 一日 12 時辰，早、午、暮、夜各 3 時辰。
  - 案件內每個行動照舊耗時辰，現有 6 案的「時辰」數值不改。
  - 案件期限以「日」計算，比需要的調查量多給 1 天（常數 `CASE_SLACK_DAYS`，試玩後調整），也可以在日曆檔的「期限」直接指定。
  - 期限到了不會失敗，照舊強制進推理板。
- **M3a 的流程限制**：
  - 案件照舊從標題畫面的案件列表開始。
  - 還沒到劇情日就點案件，時間直接跳到那天早上，因為 M3a 還沒有地圖與日課，空白日子沒有內容。M3b 再改。
- 已通關的案件從列表再玩一次，是「回顧」：走舊的時辰制，不動日曆（`run.world === false`）。
- 規則核心不碰 DOM、不讀寫 localStorage；暫定數值集中在 `yakushi_core.js` 檔頭。
- 前綴：i18n 鍵 `ys_`、CSS `ys-`。樣式只放 `static_src/css/yakushi.css`。
- 存檔鍵維持 `pritest-yakushi-save`；讀檔一律經過 `Core.normalizeSave()`；v1 存檔讀進來要自動升級，不能遺失通關紀錄、圖鑑、獨語帖。
- Playwright 一律用 `dispatchEvent`（CLAUDE.md §4.6），開頁前寫入 `localStorage["pritest-pay-unlocked"]="1"`（§4.3.1）。
- 每個 Task 結束都要跑：
  ```
  PYTHONIOENCODING=utf-8 py -3 generate.py
  py -3 -m site_src.yakushi_script
  node tools/yakushi_check/core_check.js
  node tools/yakushi_check/cases_check.js
  py -3 tools/yakushi_check/script_check.py
  ```
  動到畫面的 Task 另外要跑 `ui_check.js`：先開 `py -3 -m http.server 8974 --directory dist`，跑完再關掉。
- 只推 `private`（`git push -q private main`），不碰 `origin`。不用 `git add -A`，不提交 `docs/story_raw/`。
- commit 訊息用繁體中文，結尾加：
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_0192jMoiuNwKBzjerUC8T3t4
  ```
- 完成後交 `qa` subagent 驗證（使用者的全域規則）。

## 檔案結構

| 檔案 | 變更 |
|---|---|
| `site_src/yakushi_story/calendar.txt` | **新增**。卷、劇情日、期限 |
| `site_src/yakushi_script.py` | 新增 `parse_calendar()`、`calendar_to_js()`；`build()` 輸出 `yakushi_calendar.js`；`main()` 也檢查日曆 |
| `site_src/yakushi_page.py` | 載入順序：案件之後、`yakushi.js` 之前加 `yakushi_calendar.js` |
| `static_src/yakushi_core.js` | 日曆登記、時鐘、存檔 v2 與升級、`startCase` 的日曆模式、`syncTime`／`passTime`／`restSlot`／`sleep`、`finish` 清掉進行中案件 |
| `static_src/yakushi.js` | 存檔前同步時間、標題顯示日期、新畫面「今日」（`screenDay`）、調查畫面顯示日期與期限 |
| `site_src/i18n_yakushi.py` | 新字串 |
| `static_src/css/yakushi.css` | 今日畫面、日期列樣式 |
| `tools/yakushi_check/script_check.py` | 日曆檔的正確與錯誤範例 |
| `tools/yakushi_check/core_check.js` | 時鐘、存檔升級、日曆模式的規則測試 |
| `tools/yakushi_check/cases_check.js` | 日曆涵蓋全部案件、期限夠用 |
| `tools/yakushi_check/ui_check.js` | 開局時辰的期望值改從日曆算；新增今日畫面的流程 |
| `docs/yakushi_script_guide.md`、`docs/yakushi_expansion_plan.md` | 日曆檔語法；§2.3 與 §9 記錄定案 |

---

### Task 1：日曆檔與轉換器

**Files:**
- Create: `site_src/yakushi_story/calendar.txt`
- Modify: `site_src/yakushi_script.py`（在 `to_js` 之後加函式；改 `build()`、`main()`）
- Modify: `site_src/yakushi_page.py:29-33`
- Test: `tools/yakushi_check/script_check.py`
- Docs: `docs/yakushi_script_guide.md`（新增一節「日曆檔」）

**Interfaces:**
- Produces:
  - `parse_calendar(text: str, name: str, case_hours: dict[str, int]) -> dict`
    - 回傳 `{"volumes": [{"id": int, "title": str, "season": str}], "entries": [{"caseId": str, "volume": int, "day": int, "days": int}]}`。
    - `entries` 依 `day` 排序。
    - 有錯就丟 `ScriptError`，訊息是「檔名:行號: 說明」。
  - `CALENDAR_FILE = "calendar.txt"`、`CALENDAR_JS = "yakushi_calendar.js"`。
  - 產生的 JS 呼叫 `root.PriTestYakushiCore.registerCalendar(DEF)`；在 Node 底下 `module.exports = DEF`。

- [ ] **Step 1：寫日曆檔**

`site_src/yakushi_story/calendar.txt`：

```
// 少女藥師的獨語：卷與劇情日（擴張計畫 §2、M3a）
// 一日 12 時辰（早午暮夜各 3）。「日」是從第 1 日算起的總天數。
// 「期限」＝這一案給幾天（從劇情日早上算起）；沒寫就用「需要的時辰換算天數 + 1」。
// 劇情日要照案件順序遞增，而且不能早於上一案的期限結束。

【卷 1】入宮
季節：春

【卷 2】柳巷
季節：夏

【卷 3】端午
季節：秋

【卷 4】冬至
季節：冬

【劇情日 case0】
卷：1
日：1
期限：1

【劇情日 case1】
卷：1
日：3

【劇情日 case2】
卷：2
日：9

【劇情日 case3】
卷：3
日：15

【劇情日 case4】
卷：3
日：21

【劇情日 case5】
卷：4
日：27
```

（案 1～5 的時辰是 30／30／30／32／30，換算後期限都是 3＋1＝4 天，所以間隔 6 天不會重疊。）

- [ ] **Step 2：在 script_check.py 寫會失敗的測試**

在 `script_check.py` 最後的 `print(f"
{passed} passed" ...)` 之前加入。這個檔用 `check(name, fn)` 計數，`fn` 裡用 `assert`：

```python
CAL_OK = """【卷 1】入宮
季節：春

【劇情日 t1】
卷：1
日：2
期限：1

【劇情日 t2】
卷：1
日：4
"""
CAL_HOURS = {"t1": 6, "t2": 30}


def calendar_ok():
    cal = ys.parse_calendar(CAL_OK, "cal.txt", CAL_HOURS)
    assert cal["volumes"] == [{"id": 1, "title": "入宮", "season": "春"}], cal
    assert cal["entries"] == [
        {"caseId": "t1", "volume": 1, "day": 2, "days": 1},
        {"caseId": "t2", "volume": 1, "day": 4, "days": 4},   # 沒寫期限：ceil(30/12)+1
    ], cal


check("日曆：正確範例", calendar_ok)

CAL_BAD = [
    ("不認得的案件", CAL_OK.replace("劇情日 t2", "劇情日 t9"), "t9"),
    ("卷不存在", CAL_OK.replace("卷：1
日：4", "卷：2
日：4"), "卷 2"),
    ("期限是 0", CAL_OK.replace("期限：1", "期限：0"), "期限"),
    ("期限比需要的時辰短", CAL_OK.replace("日：4
", "日：4
期限：2
"), "期限"),
    ("日數重疊", CAL_OK.replace("日：4", "日：2"), "重疊"),
    ("日不是數字", CAL_OK.replace("日：4", "日：四"), "日"),
    ("少了案件", CAL_OK.replace("【劇情日 t2】
卷：1
日：4
", ""), "t2"),
]


def calendar_bad(text, needle):
    def fn():
        try:
            ys.parse_calendar(text, "cal.txt", CAL_HOURS)
        except ys.ScriptError as e:
            assert "cal.txt" in str(e) and needle in str(e), str(e)
            return
        raise AssertionError("沒有被擋下")
    return fn


for label, text, needle in CAL_BAD:
    check("日曆錯誤：" + label, calendar_bad(text, needle))


def real_calendar():
    cast = ys.load_cast()
    defs = {}
    for src, _ in ys.CASE_FILES:
        d = ys.parse_full((ys.STORY_DIR / src).read_text(encoding="utf-8"), src, cast).d
        defs[d["id"]] = d
    ys.load_calendar(defs)


check("yakushi_story/calendar.txt 通過", real_calendar)
```

- [ ] **Step 3：跑測試，確認失敗**

Run: `py -3 tools/yakushi_check/script_check.py`
Expected: 日曆的 9 項 FAIL（`AttributeError: ... has no attribute 'parse_calendar'` 被 check 當成例外拋出；check 只接 AssertionError，所以腳本會在第一項中斷並印出 traceback，這也算失敗）

- [ ] **Step 4：實作 parse_calendar 與輸出**

在 `site_src/yakushi_script.py` 的 `to_js()` 之後加入：

```python
CALENDAR_FILE = "calendar.txt"
CALENDAR_JS = "yakushi_calendar.js"
HOURS_PER_DAY = 12          # 與 static_src/yakushi_core.js 的 HOURS_PER_DAY 一致
CASE_SLACK_DAYS = 1         # 與 static_src/yakushi_core.js 的 CASE_SLACK_DAYS 一致
_CAL_HEAD = re.compile(r"^【(卷|劇情日)\s+([^】\s]+)】\s*(.*)$")


def _min_days(hours: int) -> int:
    return max(1, -(-hours // HOURS_PER_DAY))


def parse_calendar(text: str, name: str, case_hours: dict[str, int]) -> dict:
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
                cur = {"id": num(lineno, "卷", ident), "title": title.strip(), "season": ""}
                volumes.append(cur)
            else:
                if ident not in case_hours:
                    raise err(lineno, f"不認得的案件 {ident}（要是 CASE_FILES 裡的案件）")
                cur = {"caseId": ident, "volume": None, "day": None, "days": None, "_line": lineno}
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
        else:
            raise err(lineno, f"這裡不能寫「{key}」")

    vol_ids = {v["id"] for v in volumes}
    for e in entries:
        ln = e.pop("_line")
        if e["volume"] is None or e["day"] is None:
            raise err(ln, f"【劇情日 {e['caseId']}】要寫「卷」與「日」")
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
    return {"volumes": volumes, "entries": entries}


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


def load_calendar(case_defs: dict[str, dict]) -> dict:
    """case_defs：案件 id → 轉換後的案件資料（依 CASE_FILES 順序）。"""
    hours = {cid: d["hours"] for cid, d in case_defs.items()}
    return parse_calendar((STORY_DIR / CALENDAR_FILE).read_text(encoding="utf-8"), CALENDAR_FILE, hours)
```

把 `build()` 改成：

```python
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
    (out_dir / CALENDAR_JS).write_text(calendar_to_js(load_calendar(defs)), encoding="utf-8")
    written.append(CALENDAR_JS)
    return written
```

在 `main()` 的檢查模式中，沒有指定檔案時（檢查全部劇本）也檢查日曆。把 `if herbs is None: print(f"劇本檢查通過（{len(files)} 份）")` 那段改成：

```python
        if herbs is None:
            if not [a for a in argv if not a.startswith("--")]:
                defs = {}
                for src, _ in CASE_FILES:
                    d = parse_full((STORY_DIR / src).read_text(encoding="utf-8"), src, cast).d
                    defs[d["id"]] = d
                load_calendar(defs)
                print("日曆檢查通過")
            print(f"劇本檢查通過（{len(files)} 份）")
```

`site_src/yakushi_page.py`：

```python
from site_src.yakushi_script import CALENDAR_JS, CASE_FILES
...
YAKUSHI_CASE_SCRIPTS: tuple[str, ...] = tuple(dst for _, dst in CASE_FILES) + (CALENDAR_JS,)
```

案件 id 是 `case0`～`case5`，劇本檔名也是 `case0.txt`～`case5.txt`，所以 `case_hours` 的順序就是 `CASE_FILES` 的順序。

- [ ] **Step 5：跑測試，確認通過**

Run: `py -3 tools/yakushi_check/script_check.py`
Expected: 原本的 58 項加上日曆的 9 項，67 passed。

Run: `PYTHONIOENCODING=utf-8 py -3 -m site_src.yakushi_script`
Expected: 出現「日曆檢查通過」「劇本檢查通過（6 份）」

Run: `PYTHONIOENCODING=utf-8 py -3 generate.py && ls dist/static/yakushi_calendar.js && grep -c yakushi_calendar dist/yakushi/index.html`
Expected: 檔案存在；index.html 有 1 處，而且在 `yakushi_case_5.js` 之後、`yakushi.js` 之前。

這時 `registerCalendar` 還不存在。產生的 JS 有 `if (root.PriTestYakushiCore)` 防護，但會呼叫不存在的函式而拋錯，所以要確認瀏覽器載入不會壞：**在 Task 2 完成前不要部署**。Task 1、2 可以合在同一個 commit 推送；或者先在 `yakushi_core.js` 的 api 加上空的 `registerCalendar: function () {}`，Task 2 再補實作。建議後者。

- [ ] **Step 6：文件**

在 `docs/yakushi_script_guide.md` 的最後新增一節「日曆檔（`calendar.txt`）」，內容包括：

- Step 1 的範例。
- 規則：
  - 一日 12 時辰。
  - 期限預設是「時辰換算天數 + 1」。
  - 劇情日要依案件順序遞增，不能重疊。
  - 新增案件時，要在日曆加一筆【劇情日】，否則轉換器會報錯。

- [ ] **Step 7：Commit**

```bash
git add site_src/yakushi_story/calendar.txt site_src/yakushi_script.py site_src/yakushi_page.py tools/yakushi_check/script_check.py docs/yakushi_script_guide.md static_src/yakushi_core.js
git commit -m "feat(yakushi): M3a 日曆檔與轉換器"
```

---

### Task 2：規則核心的時鐘與存檔 v2

**Files:**
- Modify: `static_src/yakushi_core.js`：檔頭常數、`newSave`／`normalizeSave`、`spend`、`startCase`、`finish`、`normalizeRun`、api。
- Test: `tools/yakushi_check/core_check.js`

**Interfaces:**
- Consumes：Task 1 產生的日曆資料，形狀是 `{volumes:[{id,title,season}], entries:[{caseId,volume,day,days}]}`。
- Produces：以下名稱都掛在 `window.PriTestYakushiCore` 上。
  - 常數：
    - `HOURS_PER_DAY`（12）、`HOURS_PER_SLOT`（3）
    - `SLOT_KEYS`（`["morning","noon","dusk","night"]`）
  - 日曆查詢：
    - `registerCalendar(cal)`
    - `calendarEntry(caseId) → entry|null`
    - `caseDays(caseId) → number`
    - `clockOf(time) → {day, slot, hour}`，其中 `slot` 是 SLOT_KEYS 之一、`hour` 是 0～11。
    - `volumeAt(day) → {id,title,season}|null`
  - 進行中的案件：
    - `activeRun(save) → run|null`
    - `deadlineOf(save) → {day, slot, hour}|null`
    - `nextStory(save) → {caseId, day, due:boolean}|null`
  - 時間推進：
    - `syncTime(save) → number`：本次記上的時辰數。
    - `passTime(save, n) → {ok:true, clock}|{error:"busy"}`
    - `restSlot(save)`、`sleep(save)`：回傳值同 `passTime`。
  - 案件與存檔：
    - `startCase(save, caseId, opts)`：`opts.world === true` 時是日曆模式。
    - 存檔新增欄位：`v: 2`、`time`（整數，≥0）、`active`（caseId 或 null）。
    - run 新增欄位：`world`（boolean）、`spent`（整數）、`synced`（整數）。

- [ ] **Step 1：寫會失敗的測試**

在 `core_check.js` 的 `Core.registerCase(TCASE);` 之後加入測試用日曆（TCASE 的時辰是 8，所以期限預設 1＋1＝2 天）：

```js
var TCAL = {
  volumes: [{ id: 1, title: "入宮", season: "春" }],
  entries: [{ caseId: "case0", volume: 1, day: 2, days: 2 }, { caseId: "case1", volume: 1, day: 5, days: 3 }]
};
Core.registerCalendar(TCAL);
```

**注意**：既有的測試 `newSave：只解鎖序章` 斷言 `s.v === 1`，要改成 `2`。另外 `normalizeSave：壞資料重建` 用 `deepStrictEqual(Core.normalizeSave(null), Core.newSave())`，改版後兩者都是 `time 0、active null`，所以仍然相等。

在既有的存檔測試之後加入：

```js
test("clockOf：一日 12 時辰、早午暮夜各 3", function () {
  assert.deepStrictEqual(Core.clockOf(0), { day: 1, slot: "morning", hour: 0 });
  assert.deepStrictEqual(Core.clockOf(5), { day: 1, slot: "noon", hour: 5 });
  assert.deepStrictEqual(Core.clockOf(11), { day: 1, slot: "night", hour: 11 });
  assert.deepStrictEqual(Core.clockOf(12), { day: 2, slot: "morning", hour: 0 });
  assert.deepStrictEqual(Core.clockOf(-3), { day: 1, slot: "morning", hour: 0 });
});
test("日曆：期限、卷", function () {
  assert.strictEqual(Core.caseDays("case0"), 2);
  assert.strictEqual(Core.calendarEntry("case1").day, 5);
  assert.strictEqual(Core.calendarEntry("nope"), null);
  assert.strictEqual(Core.volumeAt(1).title, "入宮");
});
test("startCase（日曆模式）：跳到劇情日早上，期限＝劇情日起算的天數", function () {
  var s = Core.newSave();
  var run = Core.startCase(s, "case0", { world: true });
  assert.strictEqual(s.time, 12);                 // 第 2 日早上
  assert.strictEqual(run.world, true);
  assert.strictEqual(run.hours, 24);              // 2 天
  assert.strictEqual(s.active, "case0");
  assert.deepStrictEqual(Core.deadlineOf(s), { day: 3, slot: "night", hour: 11 });
});
test("syncTime：案件內用掉的時辰記到日曆上", function () {
  var s = Core.newSave(), run = Core.startCase(s, "case0", { world: true });
  Core.visit(run, "s_sick");                      // 1 時辰
  assert.strictEqual(s.time, 12, "規則函式不直接動 save");
  assert.strictEqual(Core.syncTime(s), 1);
  assert.strictEqual(s.time, 13);
  assert.strictEqual(Core.syncTime(s), 0, "重複同步不重算");
});
test("passTime：休息會一起扣案件時辰；期限到了強制進推理板，時間照走", function () {
  var s = Core.newSave(), run = Core.startCase(s, "case0", { world: true });
  var r = Core.restSlot(s);
  assert.ok(r.ok); assert.strictEqual(s.time, 15); assert.strictEqual(run.hours, 21);
  Core.sleep(s);                                   // 睡到第 3 日早上
  assert.strictEqual(s.time, 24); assert.strictEqual(run.hours, 12);
  Core.sleep(s);                                   // 第 4 日早上：期限已過
  assert.strictEqual(s.time, 36); assert.strictEqual(run.hours, 0); assert.strictEqual(run.phase, "board");
  assert.deepStrictEqual(Core.passTime(s, 3), { error: "busy" }, "推理中不能休息");
});
test("回顧（非日曆模式）：照舊用劇本時辰、不動日曆", function () {
  var s = Core.newSave(), run = Core.startCase(s, "case0");
  assert.strictEqual(run.world, false); assert.strictEqual(run.hours, 8); assert.strictEqual(s.active, null);
  Core.visit(run, "s_sick"); Core.syncTime(s);
  assert.strictEqual(s.time, 0);
});
test("passTime：沒有案件時只推時間", function () {
  var s = Core.newSave();
  assert.ok(Core.sleep(s).ok); assert.strictEqual(s.time, 12);
  assert.ok(Core.restSlot(s).ok); assert.strictEqual(s.time, 15);
});
test("nextStory：下一件還沒通關的劇情日", function () {
  var s = Core.newSave();
  assert.deepStrictEqual(Core.nextStory(s), { caseId: "case0", day: 2, due: false });
  s.time = 12;
  assert.strictEqual(Core.nextStory(s).due, true);
  s.cases.case0 = { cleared: true };
  assert.deepStrictEqual(Core.nextStory(s), { caseId: "case1", day: 5, due: false });
});
test("normalizeSave：v1 存檔升級成 v2", function () {
  var s = Core.normalizeSave({ v: 1, unlocked: ["case0", "case1"], cases: { case0: { cleared: true, best: "A" } }, herbsSeen: { banxia: true } });
  assert.strictEqual(s.v, 2);
  assert.strictEqual(s.time, 48, "放到下一件（case1）劇情日的早上");
  assert.strictEqual(s.active, null);
  assert.strictEqual(s.cases.case0.best, "A"); assert.strictEqual(s.herbsSeen.banxia, true);
  var run = { caseId: "case0", hours: 5, phase: "investigate", cards: [] };
  var t = Core.normalizeSave({ v: 1, unlocked: ["case0"], cases: { case0: { run: run } } });
  assert.strictEqual(t.active, "case0", "進行中的案件接成日曆上的案件");
  assert.strictEqual(t.time, 12);
  assert.strictEqual(t.cases.case0.run.world, true); assert.strictEqual(t.cases.case0.run.hours, 5);
});
test("normalizeSave：v2 的壞欄位", function () {
  var s = Core.normalizeSave({ v: 2, time: -5, active: "case0", cases: {} });
  assert.strictEqual(s.time, 0); assert.strictEqual(s.active, null, "active 指向沒有 run 的案件 → 清掉");
  var t = Core.normalizeSave({ v: 2, time: "x", active: 3 });
  assert.strictEqual(t.time, 0); assert.strictEqual(t.active, null);
});
test("finish：日曆上的案件結案後清掉 active，時間保留", function () {
  var s = Core.newSave(), run = Core.startCase(s, "case0", { world: true });
  Core.visit(run, "s_sick");
  run.phase = "done";
  Core.finish(s, run);
  assert.strictEqual(s.active, null); assert.strictEqual(s.time, 13);
});
```

既有的測試大多呼叫 `Core.startCase(s, id)`，沒有 `opts`，所以仍是非日曆模式，行為不變。

- [ ] **Step 2：跑測試，確認失敗**

Run: `node tools/yakushi_check/core_check.js`
Expected: FAIL。如果 Task 1 Step 5 已經加了空的 `registerCalendar`，會失敗在「newSave：只解鎖序章」（`s.v` 是 1）；否則是 `Core.registerCalendar is not a function`。

- [ ] **Step 3：實作**

在 `yakushi_core.js` 檔頭的暫定數值之後加入：

```js
  // ---- 日與時段（擴張計畫 M3a，2026-12-16 定案：一日 12 時辰，早午暮夜各 3）----
  var HOURS_PER_DAY = 12;
  var HOURS_PER_SLOT = 3;
  var SLOT_KEYS = ["morning", "noon", "dusk", "night"];
  var CASE_SLACK_DAYS = 1;    // 暫定：日曆沒寫「期限」時，比需要的時辰多給幾天（與 yakushi_script.py 一致）
```

`getCase` 之後加入：

```js
  var calendar = { volumes: [], entries: [] };
  function registerCalendar(cal) {
    calendar = cal && Array.isArray(cal.entries) && Array.isArray(cal.volumes) ? cal : { volumes: [], entries: [] };
  }
  function calendarEntry(caseId) {
    for (var i = 0; i < calendar.entries.length; i++) if (calendar.entries[i].caseId === caseId) return calendar.entries[i];
    return null;
  }
  function caseDays(caseId) {
    var e = calendarEntry(caseId), def = getCase(caseId);
    if (e && e.days > 0) return e.days;
    return Math.max(1, Math.ceil(((def && def.hours) || HOURS_PER_DAY) / HOURS_PER_DAY)) + CASE_SLACK_DAYS;
  }
  function storyStart(e) { return (e.day - 1) * HOURS_PER_DAY; }
  function clockOf(time) {
    var t = Math.max(0, Math.floor(Number(time)) || 0), h = t % HOURS_PER_DAY;
    return { day: Math.floor(t / HOURS_PER_DAY) + 1, slot: SLOT_KEYS[Math.floor(h / HOURS_PER_SLOT)], hour: h };
  }
  function volumeAt(day) {
    var v = calendar.entries.length ? calendar.entries[0].volume : null;
    calendar.entries.forEach(function (e) { if (e.day <= day) v = e.volume; });
    for (var i = 0; i < calendar.volumes.length; i++) if (calendar.volumes[i].id === v) return calendar.volumes[i];
    return null;
  }
```

`newSave`／`normalizeSave` 改成以下內容（保留 2026-12-16 加的補解鎖迴圈）：

```js
  function newSave() { return { v: 2, time: 0, active: null, unlocked: ["case0"], cases: {}, herbsSeen: {}, monologues: {}, castSeen: {} }; }
  // v1 沒有日曆：時間放到「第一件還沒通關的案件」的劇情日早上；那案有進行中的 run，就接成日曆上的案件
  function migrateV1(s) {
    for (var i = 0; i < calendar.entries.length; i++) {
      var e = calendar.entries[i], c = s.cases[e.caseId];
      if (c && typeof c === "object" && c.cleared === true) { s.time = storyStart(e) + caseDays(e.caseId) * HOURS_PER_DAY; continue; }
      s.time = Math.max(s.time, storyStart(e));
      var run = c && typeof c === "object" ? c.run : null;
      if (run && typeof run === "object" && !Array.isArray(run) && run.phase !== "done") {
        run.world = true; run.spent = 0; run.synced = 0; s.active = e.caseId;
      }
      return;
    }
  }
  function normalizeSave(raw) {
    var s = newSave();
    if (!raw || typeof raw !== "object") return s;
    if (Array.isArray(raw.unlocked) && raw.unlocked.length) s.unlocked = raw.unlocked.slice();
    ["cases", "herbsSeen", "monologues", "castSeen"].forEach(function (k) {
      if (raw[k] && typeof raw[k] === "object" && !Array.isArray(raw[k])) s[k] = raw[k];
    });
    // 新增案件後，舊存檔已通關前一案的，補解鎖下一案（finish() 只在結案當下解鎖）
    for (var i = 1; i < CASE_ORDER.length; i++) {
      var prev = s.cases[CASE_ORDER[i - 1]];
      if (prev && typeof prev === "object" && prev.cleared === true && s.unlocked.indexOf(CASE_ORDER[i]) < 0) s.unlocked.push(CASE_ORDER[i]);
    }
    if (raw.v !== 2) { migrateV1(s); return s; }
    if (typeof raw.time === "number" && raw.time >= 0 && isFinite(raw.time)) s.time = Math.floor(raw.time);
    if (typeof raw.active === "string" && own(s.cases, raw.active)) {
      var c = s.cases[raw.active];
      if (c && typeof c === "object" && c.run && typeof c.run === "object" && c.run.world === true) s.active = raw.active;
    }
    return s;
  }
```

`spend` 改成（多記 `spent`）：

```js
  function spend(run, n) {
    var used = Math.min(run.hours, Math.max(0, n));
    run.hours -= used;
    run.spent = (run.spent || 0) + used;
    if (run.hours === 0 && run.phase === "investigate") run.phase = "board";
  }
```

`startCase` 改成：

```js
  // startCase(save, caseId, opts) → run|{error}
  //   opts.world：日曆模式（M3a）。時間跳到劇情日早上（已過就從現在），期限＝今天早上起算 caseDays 天；save.active 設為這一案。
  //   沒有 opts：回顧模式，照舊用劇本的「時辰」，不動日曆。
  function startCase(save, caseId, opts) {
    var def = getCase(caseId);
    if (!def) return { error: "case" };
    if (save.unlocked.indexOf(caseId) < 0) return { error: "locked" };
    var world = !!(opts && opts.world), hours = def.hours;
    if (world) {
      if (save.active && save.active !== caseId) return { error: "busy" };
      var e = calendarEntry(caseId);
      if (e && save.time < storyStart(e)) save.time = storyStart(e);
      hours = Math.floor(save.time / HOURS_PER_DAY) * HOURS_PER_DAY + caseDays(caseId) * HOURS_PER_DAY - save.time;
    }
    var run = {
      caseId: caseId, hours: hours, stamina: START_STAMINA, trust: START_TRUST, place: def.startPlace,
      cards: (def.startCards || []).slice(), done: {}, identified: {}, tested: {}, patients: {},
      board: { who: null, what: null, how: null, why: null, deep: null },
      solved: {}, qtries: {}, skits: {}, pressed: {},
      submits: 0, mispresent: 0, accuseFails: 0, accuseStep: 0, phase: "investigate", result: null,
      world: world, spent: 0, synced: 0
    };
    (def.patients || []).forEach(function (p) { run.patients[p.id] = { level: 0, cured: false, lost: false }; });
    save.cases[caseId] = save.cases[caseId] || {};
    save.cases[caseId].run = run;
    if (world) save.active = caseId;
    return run;
  }
```

在 `finish()` 之前加入時間函式：

```js
  // ---- 時間推進（M3a）：規則函式只動 run；畫面每次存檔前呼叫 syncTime，把用掉的時辰記到日曆 ----
  function activeRun(save) {
    var c = save.active && own(save.cases, save.active) ? save.cases[save.active] : null;
    return c && c.run && c.run.world === true ? c.run : null;
  }
  function syncTime(save) {
    var run = activeRun(save); if (!run) return 0;
    var d = (run.spent || 0) - (run.synced || 0);
    if (!(d > 0)) return 0;
    save.time += d; run.synced = run.spent;
    return d;
  }
  function passTime(save, n) {
    n = Math.max(0, Math.floor(Number(n)) || 0);
    syncTime(save);
    var run = activeRun(save);
    if (run && run.phase !== "investigate") return { error: "busy" };
    var used = 0;
    if (run) { var before = run.spent; spend(run, n); used = run.spent - before; syncTime(save); }
    save.time += n - used;
    return { ok: true, clock: clockOf(save.time) };
  }
  function restSlot(save) { return passTime(save, HOURS_PER_SLOT - (save.time % HOURS_PER_SLOT)); }
  function sleep(save) { return passTime(save, HOURS_PER_DAY - (save.time % HOURS_PER_DAY)); }
  function deadlineOf(save) {
    var run = activeRun(save);
    return run && run.hours > 0 ? clockOf(save.time + run.hours - 1) : null;
  }
  function nextStory(save) {
    for (var i = 0; i < calendar.entries.length; i++) {
      var e = calendar.entries[i], c = save.cases[e.caseId];
      if (c && c.cleared === true) continue;
      return { caseId: e.caseId, day: e.day, due: clockOf(save.time).day >= e.day };
    }
    return null;
  }
```

`passTime` 呼叫 `syncTime` 時，日曆上的案件一定在 `save.cases` 裡（`activeRun` 已經檢查過），所以不會碰到 `__proto__` 之類的鍵。

在 `finish()` 的 `entry.cleared = true;` 之前加入：

```js
    if (save.active === run.caseId) { syncTime(save); save.active = null; }
```

在 `normalizeRun` 的 `["solved", ...]` 迴圈之後加入：

```js
    run.world = run.world === true;                                  // M3a 以前的存檔沒有這些欄位
    if (typeof run.spent !== "number" || !(run.spent >= 0)) run.spent = 0;
    if (typeof run.synced !== "number" || !(run.synced >= 0) || run.synced > run.spent) run.synced = run.spent;
```

在 api 物件加入：

```js
    HOURS_PER_DAY: HOURS_PER_DAY, HOURS_PER_SLOT: HOURS_PER_SLOT, SLOT_KEYS: SLOT_KEYS,
    registerCalendar: registerCalendar, calendarEntry: calendarEntry, caseDays: caseDays, clockOf: clockOf, volumeAt: volumeAt,
    activeRun: activeRun, syncTime: syncTime, passTime: passTime, restSlot: restSlot, sleep: sleep,
    deadlineOf: deadlineOf, nextStory: nextStory,
```

Task 1 Step 5 先放了空的 `registerCalendar`，這裡要換成真正的實作。

- [ ] **Step 4：跑測試，確認通過**

Run: `node --check static_src/yakushi_core.js && node tools/yakushi_check/core_check.js`
Expected: 全部通過（31 項加上新的 11 項）。

- [ ] **Step 5：cases_check 檢查實際日曆**

在 `cases_check.js` 的 `var defs = [];` 迴圈之後加入：

```js
var CAL = require(path.join(CASES, "yakushi_calendar.js"));
Core.registerCalendar(CAL);
test("日曆：每一案都有劇情日，期限夠用，依案件順序遞增", function () {
  var prevEnd = 0;
  Core.CASE_ORDER.forEach(function (id) {
    var e = Core.calendarEntry(id), d = Core.getCase(id);
    assert.ok(e, id + " 沒有劇情日");
    assert.ok(e.days * Core.HOURS_PER_DAY >= d.hours, id + " 期限不夠");
    assert.ok(e.day >= prevEnd, id + " 的劇情日和上一案重疊");
    prevEnd = e.day + e.days;
  });
});
test("日曆模式：每一案從劇情日早上開始，時辰≥劇本時辰", function () {
  var s = Core.newSave();
  s.unlocked = Core.CASE_ORDER.slice();
  Core.CASE_ORDER.forEach(function (id) {
    s.active = null;
    var run = Core.startCase(s, id, { world: true });
    assert.ok(!run.error, id + " " + run.error);
    assert.ok(run.hours >= Core.getCase(id).hours, id + " 時辰比劇本少");
  });
});
```

要注意的是，cases_check 在 `require` 案件 JS 時，`global.PriTestYakushiCore` 已經設好，案件會自動登記。日曆 JS 也一樣，`require` 時就會呼叫 `registerCalendar`；上面再呼叫一次只是讓意圖更清楚。

Run: `PYTHONIOENCODING=utf-8 py -3 generate.py && node tools/yakushi_check/cases_check.js`
Expected: 50 項加上 2 項，全部通過。

- [ ] **Step 6：Commit**

```bash
git add static_src/yakushi_core.js tools/yakushi_check/core_check.js tools/yakushi_check/cases_check.js
git commit -m "feat(yakushi): M3a 時鐘、日曆模式與存檔 v2"
```

---

### Task 3：畫面：日期、今日畫面、存檔同步

**Files:**
- Modify: `static_src/yakushi.js`：`load()`、`save()`、`screenTitle()`、`screenInvestigate()`、新增 `screenDay()`、`SCREENS`、`beginCase()`、`restartCase()`、`onClick` 的 switch。
- Modify: `site_src/i18n_yakushi.py`
- Modify: `static_src/css/yakushi.css`
- Test: `tools/yakushi_check/ui_check.js`

**Interfaces:**
- Consumes：Task 2 的 `Core.clockOf`、`volumeAt`、`activeRun`、`syncTime`、`restSlot`、`sleep`、`deadlineOf`、`nextStory`、`startCase(save, id, {world:true})`。
- Produces（畫面元素 id，供 ui_check 使用）：
  - `#ys-clock`：標題、今日畫面、調查畫面的日期列。
  - `#ys-open-day`：標題上的「今日」按鈕。
  - `#ys-day`：今日畫面的容器。
  - `#ys-rest`：休息到下一個時段。
  - `#ys-sleep`：睡到明天早上。
  - `#ys-day-case`：前往進行中的案件。
  - `#ys-day-close`：回標題。

- [ ] **Step 1：i18n 字串**

在 `site_src/i18n_yakushi.py` 的 `_ROWS` 加入：

```python
    ("ys_clock", "卷{vol}「{vtitle}」　第 {day} 日・{slot}"),
    ("ys_clock_novol", "第 {day} 日・{slot}"),
    ("ys_slot_morning", "早"),
    ("ys_slot_noon", "午"),
    ("ys_slot_dusk", "暮"),
    ("ys_slot_night", "夜"),
    ("ys_deadline", "期限：第 {day} 日・{slot}"),
    ("ys_day", "今日"),
    ("ys_day_case", "前往調查：{title}"),
    ("ys_day_board", "回到推理：{title}"),
    ("ys_day_story_due", "今天似乎會發生什麼事。"),
    ("ys_day_quiet", "今天沒有特別的事。"),
    ("ys_rest", "休息到下一個時段"),
    ("ys_sleep", "睡到明天早上"),
    ("ys_day_close", "回標題"),
    ("ys_rested", "休息了一會兒。"),
    ("ys_slept", "一夜過去了。"),
```

`ys_clock` 的 `{vol}` 顯示國字數字（一、二、三、四），在畫面端轉換。

- [ ] **Step 2：存檔同步與讀檔清理**

`load()` 在清掉壞 run 的迴圈之後、`return s;` 之前加入：

```js
    if (s.active && !(s.cases[s.active] && s.cases[s.active].run)) s.active = null;   // 壞 run 被丟掉時，進行中的案件也一起清
```

`save()` 改成：

```js
  function save() {
    Core.syncTime(state);   // 案件內用掉的時辰記到日曆上（M3a）
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }
```

`render()` 一開始也呼叫 `Core.syncTime(state)`，讓日期顯示不落後：在 `if (!appEl) return;` 之後加一行。

- [ ] **Step 3：日期列與今日畫面**

在 `bestOf` 之後加入：

```js
  var VOL_NUM = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
  function clockText(time) {
    var c = Core.clockOf(time), v = Core.volumeAt(c.day), slot = t("ys_slot_" + c.slot);
    return v ? t("ys_clock", { vol: VOL_NUM[v.id] || String(v.id), vtitle: v.title, day: c.day, slot: slot })
      : t("ys_clock_novol", { day: c.day, slot: slot });
  }
  function clockBar() {
    var dl = Core.deadlineOf(state);
    return '<div class="ys-clock-bar"><span id="ys-clock">' + esc(clockText(state.time)) + "</span>" +
      (dl ? '<span id="ys-deadline">' + esc(t("ys_deadline", { day: dl.day, slot: t("ys_slot_" + dl.slot) })) + "</span>" : "") + "</div>";
  }
  function screenDay() {
    var run = Core.activeRun(state), def = run ? Core.getCase(run.caseId) : null, next = Core.nextStory(state);
    var h = clockBar() + '<div id="ys-day" class="ys-day">';
    if (ui.dayNote) h += '<p class="ys-day-note">' + esc(ui.dayNote) + "</p>";
    if (run && def) {
      h += '<button type="button" class="ys-btn ys-btn-main" id="ys-day-case">' +
        esc(t(run.phase === "investigate" ? "ys_day_case" : "ys_day_board", { title: def.title })) + "</button>";
    } else {
      h += '<p class="ys-day-note">' + esc(t(next && next.due ? "ys_day_story_due" : "ys_day_quiet")) + "</p>";
    }
    var busy = !!run && run.phase !== "investigate";
    h += '<div class="ys-row"><button type="button" class="ys-btn" id="ys-rest"' + (busy ? " disabled" : "") + ">" + esc(t("ys_rest")) + "</button>" +
      '<button type="button" class="ys-btn" id="ys-sleep"' + (busy ? " disabled" : "") + ">" + esc(t("ys_sleep")) + "</button></div>" +
      '<div class="ys-row"><button type="button" class="ys-btn ys-btn-quiet" id="ys-day-close">' + esc(t("ys_day_close")) + "</button></div></div>";
    return h;
  }
```

在 `ui` 物件加入 `dayNote: ""`。在 `SCREENS`（`static_src/yakushi.js:597`）加入 `day: screenDay`。

`screenTitle()`：
- 在 `ys-head` 之後加入 `clockBar()`。
- 在圖鑑那一列按鈕的最前面加入：
  ```js
  '<button type="button" class="ys-btn ys-btn-main" id="ys-open-day">' + esc(t("ys_day")) + "</button>"
  ```

`screenInvestigate()` 的 `ys-bar` 改成：日曆上的案件，在時辰、體力之前顯示日期列。

```js
    var h = (run.world ? clockBar() : "") +
      '<div class="ys-bar"><span id="ys-hours">' + esc(t("ys_hours", { n: run.hours })) + '</span><span id="ys-stamina">' + esc(t("ys_stamina", { n: run.stamina })) + "</span></div>";
```

推理板畫面（`screenBoard`）不需要改。

- [ ] **Step 4：案件從日曆開始**

`beginCase(id)` 改成：已通關的案件是回顧，其他的走日曆模式。

```js
  function beginCase(id) {
    var cleared = !!(state.cases[id] && state.cases[id].cleared);
    var run = Core.startCase(state, id, cleared ? null : { world: true });
    if (run.error) return;
    save();
    var def = Core.getCase(id);
    playLines((def.story && def.story.intro) || [], function () { ui.screen = "investigate"; done(); });
  }
```

`restartCase(id)` 呼叫的是 `beginCase`，不用改；重新調查時，期限從今天早上重新算。

`startCase` 在 `save.active` 是別的案件時，會回傳 `{error:"busy"}`。標題的案件列表只會有一件「沒通關又已解鎖」的案件，所以正常不會碰到；碰到時 `beginCase` 會直接 return，畫面不變。

- [ ] **Step 5：按鈕處理**

在 `onClick` 的 switch 加入：

```js
      case "ys-open-day": ui.dayNote = ""; ui.screen = "day"; render(); break;
      case "ys-day-close": ui.dayNote = ""; ui.screen = "title"; render(); break;
      case "ys-rest": if (Core.restSlot(state).ok) { ui.dayNote = t("ys_rested"); done(); } break;
      case "ys-sleep": if (Core.sleep(state).ok) { ui.dayNote = t("ys_slept"); done(); } break;
      case "ys-day-case": { var ar = Core.activeRun(state); if (ar) openCase(ar.caseId); } break;
```

把 `case "ys-back-title":` 改成：日曆上的案件回到今日畫面，回顧中的案件回到標題。

```js
      case "ys-back-title": ui.story = null; ui.dayNote = ""; ui.screen = run && run.world ? "day" : "title"; render(); break;
```

休息時如果時辰用完，案件會進推理板。`render()` 只在調查／工作台畫面把 phase "board" 轉成推理板；今日畫面這時顯示「回到推理」按鈕，按下 `openCase` 就會進推理板，不需要另外處理。

- [ ] **Step 6：樣式**

在 `static_src/css/yakushi.css` 加入（沿用既有的變數與色調；先 `grep -n "ys-bar" static_src/css/yakushi.css`，參考它的寫法）：

```css
.ys-clock-bar { display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; justify-content: space-between; font-size: 0.95rem; margin: 0.25rem 0 0.5rem; }
#ys-deadline { opacity: 0.8; }
.ys-day { display: flex; flex-direction: column; gap: 0.75rem; align-items: stretch; }
.ys-day-note { margin: 0; }
```

Run: `py -3 tools/split_css.py --check`
Expected: 沒有輸出，或回報沒有需要搬移的樣式。

- [ ] **Step 7：ui_check 的期望值與新流程**

時辰的期望值要改。日曆模式下，開局時辰是「期限天數 × 12」，不是劇本的時辰。

- 第 27～31 行的 `def0`：多讀日曆模式的開局時辰。
  ```js
  var def0 = await page.evaluate(function () {
    var C = window.PriTestYakushiCore, d = C.getCase("case0");
    return JSON.parse(JSON.stringify({ hours: C.caseDays("case0") * C.HOURS_PER_DAY, skits: d.skits || [] }));
  });
  ```
  第 48 行的 `assert.strictEqual(r.hours, def0.hours, "開局時辰要照劇本")` 改成「開局時辰要照日曆」。第 50 行之後本來就會把時辰設成 8，後面的斷言不用改。
- 第 218～222 行的 `def1` 一樣改成 `hours: C.caseDays("case1") * C.HOURS_PER_DAY`。
  - 案 1 在序章結案後才開始。序章結案時，時間已經過了第 1 日；案 1 的劇情日是第 3 日，開始時會跳到第 3 日早上，所以開局時辰正好是整天數。
  - 第 244 行（自願進推理板再回去，時辰不變）、第 247 行（`def1.hours - 1`）仍然成立。
- 第 166 行附近，序章「時辰到了」的流程：日曆模式下期限是 12 時辰，但測試在第 50、117 行用 `_debugRun().hours = …` 直接改時辰，流程不變。
  - 要注意 `spend` 會累計 `spent`，存檔時日曆會跟著前進。這是預期行為，不用斷言。

在案 1 的段落之後（第 270 行附近、壞 run 測試之前）新增今日畫面的流程：

```js
  // M3a：今日畫面。休息、睡覺會推日曆，也會扣進行中案件的時辰
  await tap("#ys-back-title");
  r = await run();
  if (r && r.world && r.phase === "investigate") {
    var before = (await st()).time, hoursBefore = r.hours;
    assert.strictEqual(await page.locator("#ys-day").count(), 1, "日曆上的案件回到今日畫面");
    await tap("#ys-rest");
    var after = (await st()).time;
    assert.ok(after > before && after % 3 === 0, "休息到下一個時段");
    r = await run();
    assert.strictEqual(r.hours, hoursBefore - (after - before), "休息也扣案件時辰");
    assert.ok((await page.textContent("#ys-clock")).indexOf("第") >= 0);
    await tap("#ys-day-close");
  }
```

這段放的位置，要是 ui_check 正在進行案 1 調查的地方（第 263 行 `#ys-back-title` 之前）。實作時先讀第 240～270 行，確認那時 `phase` 是 `investigate`：
- 如果是，就把原本第 263 行的 `await tap("#ys-back-title");` 換成上面這段。
- 原本第 264 行斷言標題的案 1 顯示「繼續」，所以結尾的 `#ys-day-close` 一定要回到標題。

- [ ] **Step 8：跑全部檢查**

```
PYTHONIOENCODING=utf-8 py -3 generate.py
node --check static_src/yakushi.js
node tools/yakushi_check/core_check.js
node tools/yakushi_check/cases_check.js
py -3 tools/yakushi_check/script_check.py
py -3 -m http.server 8974 --directory dist   （背景）
node tools/yakushi_check/ui_check.js
```

Expected: 全部通過，ui_check 印出 `ui_check ok`。跑完關掉 8974 埠的 server。

- [ ] **Step 9：手動確認一次**

開 `http://localhost:8974/yakushi/`（付款分頁的密碼是 `nightnight`），確認以下幾點：
- 標題顯示「卷一「入宮」　第 1 日・早」。
- 開始序章後，調查畫面有日期與期限。
- 回標題後按「今日」→「休息到下一個時段」，日期往前推，剩餘時辰也一起扣掉。
- 序章結案後點案 1，日期跳到第 3 日早上。

- [ ] **Step 10：Commit**

```bash
git add static_src/yakushi.js site_src/i18n_yakushi.py static_src/css/yakushi.css tools/yakushi_check/ui_check.js
git commit -m "feat(yakushi): M3a 今日畫面與日期顯示"
```

---

### Task 4：文件、版本、驗證

**Files:**
- Modify: `docs/yakushi_expansion_plan.md`：§2.3、§8、§9
- Modify: `site_src/version.py`

- [ ] **Step 1：擴張計畫記錄定案**

- §2.3 的第一點改成：
  > **定案（2026-12-16）**：一日 12 時辰，早、午、暮、夜各 3 時辰；案件內照舊每個行動耗時辰，期限以日計算，比需要的調查量多給 1 天（`CASE_SLACK_DAYS`），也可以在 `calendar.txt` 的「期限」指定；到期不失敗，只強制進推理板。
- §2.2 第一點的「每個行動消耗時段而不是時辰」改成「每個行動耗時辰，3 時辰為一個時段」。
- §9 的表格：M3 那一列改寫成三列：
  - `M3a 日與時段 ✅ 2026-12-xx`
  - `M3b 地圖與人物走動`
  - `M3c 日課`
- 表格下方註明：M3a 的案件仍從標題列表開始，未到劇情日時直接跳到那天；M3b 改成在地圖上度過日子。

- [ ] **Step 2：版本**

Run: `grep -n "VERSION" site_src/version.py`
把 minor 加 1（2026-12-16 時是 `2.88.3` → `2.89.0`；以檔案裡的實際值為準）。

- [ ] **Step 3：全部檢查再跑一次**（指令同 Task 3 Step 8），再交 `qa` subagent 驗證。交付時說明：
  - 變更檔案。
  - 時間模型：`save.time`、`run.spent`／`synced`、`syncTime` 在 `save()` 裡呼叫。
  - v1 升級規則。
  - 回顧模式不動日曆。

- [ ] **Step 4：Commit 與推送**

```bash
git add docs/yakushi_expansion_plan.md site_src/version.py
git commit -m "docs(yakushi): M3a 完成，記錄時間單位定案"
git push -q private main
```

---

## 不在本計畫範圍（M3b、M3c 再寫）

- 地圖檔（§5.7）、內廷地圖、人物日程、人偶走動與資訊卡（§4.2.1）：M3b。
- 日課 5 種（§4.1、§5.5）：M3c。
- 「夜」的獨語畫面、劇情日以外的小事件：等 M3b 有地圖之後再排。
- 案件改成在地圖上觸發、不能從標題直接跳到劇情日：M3b。
