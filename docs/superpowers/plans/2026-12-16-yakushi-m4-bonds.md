# 少女藥師 M4：人物、信賴與支線 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 讓地圖上的人物有「信賴」（0～5）、可以接下與交付的多步支線，以及隨信賴／支線解鎖的人物冊頁面；以小滿的 3 步支線作為示範內容。

**Architecture:** 支線與人物頁寫在現有的人物檔 `site_src/yakushi_story/npc/<人物>.txt`（新增【支線】【支線完成】【人物頁】三種段落，另加【接觸 id】信賴N 的對白）。新轉換器 `site_src/yakushi_bonds.py` 把它們併進既有的 `yakushi_world.js`（`people[id].quests`／`pages`），不新增產生檔。規則放新模組 `static_src/yakushi_bonds.js`（`window.PriTestYakushiBonds`），存檔欄位 `trust`／`quests` 由 `yakushi_core.js` 正規化；畫面在 `yakushi.js` 的人物資訊卡與人物圖鑑加上請託／交付與信賴、頁面。

**Tech Stack:** Python 3（轉換器，建置時執行）、Vanilla ES5 IIFE（瀏覽器與 Node 共用）、Node `assert` 單元檢查、Playwright（`tools/midnight_check` 的 node_modules）。

## Global Constraints

- 回覆、文件、commit message 一律繁體中文；commit 結尾加兩行：`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` 與 `Claude-Session: https://claude.ai/code/session_0192jMoiuNwKBzjerUC8T3t4`。
- 只推 private：`git push -q private main`；不准 `git add -A`（逐檔 add）；不准 commit `docs/story_raw/`。
- JS 一律 ES5（不用 `let`／`const`／箭頭函式／`String.prototype.repeat`／template literal）。
- 規則核心（`yakushi_core.js`、`yakushi_map.js`、`yakushi_chores.js`、`yakushi_bonds.js`）不碰 DOM、不讀寫 localStorage。
- i18n 鍵用 `ys_` 前綴（`site_src/i18n_yakushi.py` 的 `_ROWS`）；CSS 用 `ys-` 前綴，只寫在 `static_src/css/yakushi.css`。
- 信賴上限 `TRUST_MAX = 5`（擴張計畫 §4.3）。
- 主線人物（`xuanshi`、`duheng`）不做支線（擴張計畫 §4.3 表格「主線」列）。
- 新 NPC 的名字由寫手提案後才能加（設計文件 §0 決定 D）：本計畫**不新增人物**，卷一另外 4 人等寫手。
- 方劑／藥材相關文字遵守設計文件 §4.5 安全原則：不寫劑量與做法，要看大夫。
- 每次改 `site_src/` 或 `static_src/` 後重跑 `py -3 generate.py`。

## 範圍

做：

1. 存檔 `trust`（人物 id → 0～5）、`quests`（支線步驟 id → `"open"`／`"done"`）。
2. 人物檔新段落：【支線】【支線完成】【人物頁】、【接觸 id】信賴N。
3. 支線規則：一人多步、照檔案順序；條件（日、信賴、通關）；地點；完成方式（談話／付錢／交藥材）；獎勵（信賴、錢、許可、藥材）。
4. 接下請託、交付各耗 1 時段；「完成：談話」的步驟接下當下就完成（只耗 1 時段）。
5. 地圖上有可接／可交的支線時，人偶顯示金色「！」；資訊卡顯示請託／交付鈕與進行中的提示。
6. 人物圖鑑：信賴（●○）、支線進度、進行中的提示、已解鎖的人物頁。
7. 接觸時依信賴換對白（【接觸 id】信賴N；時段對白 > 初次 > 信賴 > 其他）。
8. 示範內容：小滿 3 步支線、3 頁人物頁、信賴 2 的接觸對白。

不做（記在文件，留給之後）：

- 信賴的其他來源（日課遇到、問話選對、結案餘韻）與「信賴高時案件多一張證言」：要動案件劇本語法，等 M2 重寫案件時一起做。
- 卷一新增的 4 位 NPC 與其他人的支線：寫手工作。
- 藥材「交出去會消耗」：M5 才有藥箱；M4 的「交 藥材」＝藥材冊裡認得這味藥（`herbsSeen`），不消耗。
- 獨立的支線一覽畫面：M4 先放在人物圖鑑裡。

## 檔案結構

| 檔案 | 動作 | 責任 |
|---|---|---|
| `static_src/yakushi_core.js` | 改 | 存檔 `trust`／`quests` 欄位與正規化；`TRUST_MAX`、`trustOf`、`addTrust` |
| `site_src/yakushi_world.py` | 改 | `NPC_KINDS` 加入支線段落（`parse_npcs` 跳過）；`CONTACT_KEYS` 加 `信賴1`～`信賴5` |
| `site_src/yakushi_bonds.py` | 新增 | 解析【支線】【支線完成】【人物頁】，檢查後寫進 `world["people"][id]["quests"／"pages"]` |
| `site_src/yakushi_script.py` | 改 | `build()`、`main()` 呼叫 `yakushi_bonds.load_bonds` |
| `static_src/yakushi_bonds.js` | 新增 | 支線與人物頁的規則（`PriTestYakushiBonds`） |
| `static_src/yakushi_map.js` | 改 | `contact()` 依信賴選對白 |
| `site_src/yakushi_page.py` | 改 | 載入 `yakushi_bonds.js`（`yakushi_chores.js` 之後） |
| `static_src/yakushi.js` | 改 | 人偶記號、資訊卡的請託／交付、人物圖鑑 |
| `site_src/i18n_yakushi.py` | 改 | `ys_quest_*`、`ys_trust` 等字串 |
| `static_src/css/yakushi.css` | 改 | `.ys-npc-quest`、`.ys-trust`、`.ys-cast-page` 等 |
| `site_src/yakushi_story/npc/xiaoman.txt` | 改 | 示範支線、人物頁、信賴對白 |
| `tools/yakushi_check/core_check.js` | 改 | 存檔正規化、`trustOf`／`addTrust` |
| `tools/yakushi_check/script_check.py` | 改 | 支線檔正確／錯誤範例、實際檔案 |
| `tools/yakushi_check/bonds_check.js` | 新增 | 支線規則 |
| `tools/yakushi_check/map_check.js` | 改 | 信賴對白 |
| `tools/yakushi_check/ui_check.js` | 改 | 請託 → 交付 → 人物圖鑑的畫面流程 |
| `docs/yakushi_script_guide.md` | 改 | 新增 §13 支線與人物頁 |
| `docs/yakushi_expansion_plan.md` | 改 | §9 M4 ✅ 與說明 |
| `docs/yakushi_game_design.md` | 改 | §0 決定記錄加一列 M4 |
| `site_src/version.py` | 改 | `2.92.0` |

## 資料形狀（Task 2 產生、Task 3 以後使用）

`world.people[id]` 在既有欄位外多兩個陣列（沒有寫支線的人物也一定有，空陣列）：

```js
quests: [{
  id: "xiaoman_1", title: "寄不出去的家書", hint: "……", place: "garden" /* 或 null：人在哪都行 */,
  needs: { day: 2, trust: 0, cleared: [] },            // 日 N（第 N 日以後）、信賴 N 以上、通關的案件
  finish: { kind: "money", n: 2 },                     // {kind:"talk"} | {kind:"money",n} | {kind:"herb",id}
  gives: [{ kind: "trust", n: 1 }],                    // trust／money／pass：{kind,n}；herb：{kind,id}
  ask: [{ who: "xiaoman", text: "……" }],             // 接下請託時的對白
  done: [{ who: null, text: "……" }]                  // 完成時的對白
}],
pages: [{ id: "xiaoman_p1", title: "同寢的小滿", text: "……\n……",
          unlock: { kind: "met" } /* | {kind:"trust",n} | {kind:"quest",id} | {kind:"case",id} */ }]
```

`contact` 多出 `trust1`～`trust5` 鍵（可省略）。

存檔：`save.trust = { xiaoman: 1 }`、`save.quests = { xiaoman_1: "done", xiaoman_2: "open" }`。

---

### Task 1: 存檔的信賴與支線狀態（core）

**Files:**
- Modify: `static_src/yakushi_core.js`（`newSave`、`normalizeSave`、`api`）
- Test: `tools/yakushi_check/core_check.js`

**Interfaces:**
- Produces: `Core.TRUST_MAX`（5）、`Core.trustOf(save, id) → 0..5 的整數`、`Core.addTrust(save, id, n) → 加完後的值（夾在 0..5）`；`save.trust`（物件）、`save.quests`（物件，值只有 `"open"`／`"done"`）。

- [ ] **Step 1: 寫失敗的測試**

在 `tools/yakushi_check/core_check.js` 最後的 `console.log("\n" + passed + " passed");` 之前加：

```js
test("M4：存檔的 trust／quests 補齊；壞資料丟掉", function () {
  var n = Core.newSave();
  assert.deepStrictEqual(n.trust, {}); assert.deepStrictEqual(n.quests, {});
  var s = Core.normalizeSave({ v: 2, trust: { xiaoman: 2.6, qin: 9, zhou: -1, bad: "x" }, quests: { a_1: "done", a_2: "open", a_3: "maybe", a_4: 1 } });
  assert.deepStrictEqual(s.trust, { xiaoman: 2, qin: 5 }, "取整數、夾在 0～5、0 以下與非數字丟掉");
  assert.deepStrictEqual(s.quests, { a_1: "done", a_2: "open" });
  s = Core.normalizeSave({ v: 2, trust: [1], quests: "x" });
  assert.deepStrictEqual(s.trust, {}); assert.deepStrictEqual(s.quests, {});
});
test("M4：trustOf／addTrust 夾在 0～TRUST_MAX", function () {
  var s = Core.newSave();
  assert.strictEqual(Core.TRUST_MAX, 5);
  assert.strictEqual(Core.trustOf(s, "xiaoman"), 0);
  assert.strictEqual(Core.addTrust(s, "xiaoman", 2), 2);
  assert.strictEqual(Core.addTrust(s, "xiaoman", 9), 5);
  assert.strictEqual(Core.trustOf(s, "xiaoman"), 5);
  assert.strictEqual(Core.addTrust(s, "xiaoman", -9), 0);
  s.trust = null;
  assert.strictEqual(Core.trustOf(s, "xiaoman"), 0, "trust 壞掉時當 0");
  assert.strictEqual(Core.addTrust(s, "qin", 1), 1); assert.deepStrictEqual(s.trust, { qin: 1 });
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `node tools/yakushi_check/core_check.js`
Expected: FAIL，`M4：存檔的 trust／quests 補齊` 的 `n.trust` 是 `undefined`。

- [ ] **Step 3: 實作**

`static_src/yakushi_core.js` 的 `newSave()` 改成（多 `trust`、`quests`）：

```js
  function newSave() { return { v: 2, time: 0, active: null, unlocked: ["case0"], cases: {}, herbsSeen: {}, monologues: {}, castSeen: {},
      world: { met: {}, observed: {}, talked: {} }, money: 0, passes: 0, chores: { day: 0, done: {} }, trust: {}, quests: {} }; }
```

`normalizeSave` 裡，`if (raw.chores && ...) { ... }` 區塊之後加：

```js
    if (raw.trust && typeof raw.trust === "object" && !Array.isArray(raw.trust)) {   // M4：信賴
      Object.keys(raw.trust).forEach(function (k) {
        var n = Math.floor(Number(raw.trust[k]));
        if (isFinite(n) && n > 0) s.trust[k] = Math.min(TRUST_MAX, n);
      });
    }
    if (raw.quests && typeof raw.quests === "object" && !Array.isArray(raw.quests)) {   // M4：支線步驟
      Object.keys(raw.quests).forEach(function (k) {
        if (raw.quests[k] === "open" || raw.quests[k] === "done") s.quests[k] = raw.quests[k];
      });
    }
```

在 `function newSave()` 之前加：

```js
  // ---- 信賴（M4，擴張計畫 §4.3）----
  var TRUST_MAX = 5;
  function trustOf(save, id) {
    var t = save && save.trust, n = t && typeof t === "object" && own(t, id) ? Math.floor(Number(t[id])) : 0;
    return isFinite(n) ? Math.max(0, Math.min(TRUST_MAX, n)) : 0;
  }
  function addTrust(save, id, n) {
    if (!save.trust || typeof save.trust !== "object" || Array.isArray(save.trust)) save.trust = {};
    var v = Math.max(0, Math.min(TRUST_MAX, trustOf(save, id) + (Math.floor(Number(n)) || 0)));
    save.trust[id] = v;
    return v;
  }
```

（`own` 已在 `yakushi_core.js` 第 24 行定義。）

`var api = {` 裡 `HOURS_PER_DAY: ...` 那一行後面加一行：

```js
    TRUST_MAX: TRUST_MAX, trustOf: trustOf, addTrust: addTrust,
```

注意：`normalizeSave` 也用到 `TRUST_MAX`，所以這段「信賴」區塊（含 `var TRUST_MAX = 5;`）放在 `function newSave()` 之前；只宣告一次。

- [ ] **Step 4: 跑測試確認通過**

Run: `node tools/yakushi_check/core_check.js`
Expected: `50 passed`（原本 48 ＋ 2）。

- [ ] **Step 5: Commit**

```bash
git add static_src/yakushi_core.js tools/yakushi_check/core_check.js
git commit -m "$(cat <<'EOF'
feat(yakushi): M4 存檔的信賴與支線狀態

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0192jMoiuNwKBzjerUC8T3t4
EOF
)"
```

---

### Task 2: 人物檔的支線、人物頁與信賴對白（轉換器）

**Files:**
- Modify: `site_src/yakushi_world.py`（`CONTACT_KEYS`、`NPC_KINDS`、`parse_npcs`）
- Create: `site_src/yakushi_bonds.py`
- Modify: `site_src/yakushi_script.py`（`build()`、`main()`）
- Test: `tools/yakushi_check/script_check.py`

**Interfaces:**
- Consumes: `yakushi_world._blocks/_err/_say`、`yakushi_script.ScriptError/STORY_DIR/load_cast/load_herb_names`。
- Produces: `yakushi_bonds.parse_bonds(world, files, cast, herbs, case_ids) -> None`（就地寫入 `world["people"][id]["quests"]`、`["pages"]`）、`yakushi_bonds.load_bonds(world, case_ids, cast=None, herbs=None) -> None`、`yakushi_bonds.TRUST_MAX = 5`、`yakushi_bonds.NO_QUEST`；`yakushi_world.BOND_KINDS`；資料形狀見上方「資料形狀」。

- [ ] **Step 1: 寫失敗的測試**

`tools/yakushi_check/script_check.py`：在第 18 行 `from site_src import yakushi_daily as yd  # noqa: E402` 之後加 `from site_src import yakushi_bonds as yb  # noqa: E402`。然後在 `check("日課檔錯誤：跨檔案（地點重複、題目 id 重複）", daily_cross_files)` 之後、最後的 `print(f"\n{passed} passed" ...)` 之前加：

```python
BOND_NPC = NPC_OK + """
【接觸 xiaoman】信賴2
小滿：今天的飯幫你多盛了。

【支線 xiaoman_1】寄不出去的家書
條件：日 2、信賴 1、通關 t1
地點：a
提示：先湊 2 文錢。
完成：付 錢 2
獎勵：信賴 1、錢 1、許可 1、藥材 甘草
小滿：你識字對吧？
旁白：她搓著手。

【支線完成 xiaoman_1】
小滿：謝謝你。

【支線 xiaoman_2】娘的咳嗽
提示：認得桔梗。
完成：交 藥材 桔梗
獎勵：信賴 1
小滿：娘入冬就咳。

【支線完成 xiaoman_2】
卯卯：先給大夫看。

【人物頁 xiaoman_p1】同寢的小滿
話多，嘴快。
第二段。

【人物頁 xiaoman_p2】識字的人
解鎖：支線 xiaoman_1
只會寫自己的名字。

【人物頁 xiaoman_p3】棗樹
解鎖：信賴 3
棗樹。
"""


def _bond_world(npc_text):
    w = yw.parse_map(MAP_OK, "map.txt")
    files = [("xiaoman.txt", npc_text)]
    yw.parse_npcs(w, files, ys.load_cast())
    yw.finalize(w)
    yb.parse_bonds(w, files, ys.load_cast(), ys.load_herb_names(), {"t1"})
    return w


def bonds_ok():
    w = _bond_world(BOND_NPC)
    p = w["people"]["xiaoman"]
    assert p["contact"]["trust2"] == [{"who": "xiaoman", "text": "今天的飯幫你多盛了。"}], p["contact"]
    q1, q2 = p["quests"]
    assert (q1["id"], q1["title"], q1["hint"], q1["place"]) == ("xiaoman_1", "寄不出去的家書", "先湊 2 文錢。", "a"), q1
    assert q1["needs"] == {"day": 2, "trust": 1, "cleared": ["t1"]}, q1["needs"]
    assert q1["finish"] == {"kind": "money", "n": 2}, q1["finish"]
    assert q1["gives"] == [{"kind": "trust", "n": 1}, {"kind": "money", "n": 1}, {"kind": "pass", "n": 1}, {"kind": "herb", "id": "gancao"}], q1["gives"]
    assert q1["ask"] == [{"who": "xiaoman", "text": "你識字對吧？"}, {"who": None, "text": "她搓著手。"}], q1["ask"]
    assert q1["done"] == [{"who": "xiaoman", "text": "謝謝你。"}], q1["done"]
    assert q2["place"] is None and q2["needs"] == {"day": 0, "trust": 0, "cleared": []}
    assert q2["finish"] == {"kind": "herb", "id": "jiegeng"}, q2["finish"]
    pg = p["pages"]
    assert [x["id"] for x in pg] == ["xiaoman_p1", "xiaoman_p2", "xiaoman_p3"]
    assert pg[0] == {"id": "xiaoman_p1", "title": "同寢的小滿", "text": "話多，嘴快。\n第二段。", "unlock": {"kind": "met"}}, pg[0]
    assert pg[1]["unlock"] == {"kind": "quest", "id": "xiaoman_1"} and pg[2]["unlock"] == {"kind": "trust", "n": 3}
    assert "_b" not in str(w), "內部欄位不能輸出"


check("支線與人物頁：正確範例", bonds_ok)


def bonds_default_empty():
    w = _bond_world(NPC_OK)
    assert w["people"]["xiaoman"]["quests"] == [] and w["people"]["xiaoman"]["pages"] == []


check("支線與人物頁：沒寫就是空陣列", bonds_default_empty)

# (說明, 錯的人物檔, 錯誤訊息要包含的字)
BOND_BAD = [
    ("id 沒用人物 id 開頭", BOND_NPC.replace("【支線 xiaoman_2】", "【支線 mom_2】").replace("【支線完成 xiaoman_2】", "【支線完成 mom_2】"), "xiaoman_ 開頭"),
    ("沒寫提示", BOND_NPC.replace("提示：先湊 2 文錢。\n", ""), "提示"),
    ("沒寫獎勵", BOND_NPC.replace("獎勵：信賴 1\n小滿：娘入冬就咳。", "小滿：娘入冬就咳。"), "獎勵"),
    ("沒寫標題", BOND_NPC.replace("【支線 xiaoman_2】娘的咳嗽", "【支線 xiaoman_2】"), "標題"),
    ("沒有請託對白", BOND_NPC.replace("小滿：娘入冬就咳。\n", ""), "請託"),
    ("沒有支線完成", BOND_NPC.replace("【支線完成 xiaoman_2】\n卯卯：先給大夫看。\n", ""), "【支線完成 xiaoman_2】"),
    ("支線完成沒有對應", BOND_NPC + "\n【支線完成 xiaoman_9】\n小滿：咦？\n", "沒有對應"),
    ("支線完成沒有對白", BOND_NPC.replace("【支線完成 xiaoman_1】\n小滿：謝謝你。\n", "【支線完成 xiaoman_1】\n"), "對白"),
    ("支線 id 重複", BOND_NPC.replace("【支線 xiaoman_2】", "【支線 xiaoman_1】").replace("【支線完成 xiaoman_2】", "【支線完成 xiaoman_1】"), "重複"),
    ("條件寫錯", BOND_NPC.replace("條件：日 2、信賴 1、通關 t1", "條件：月 2"), "條件"),
    ("條件的信賴超過上限", BOND_NPC.replace("信賴 1、通關 t1", "信賴 6、通關 t1"), "1～5"),
    ("條件的案件不存在", BOND_NPC.replace("通關 t1", "通關 t9"), "t9"),
    ("地點不存在", BOND_NPC.replace("地點：a\n提示：先湊", "地點：zz\n提示：先湊"), "zz"),
    # NPC_OK 的覆寫（案 t1 日 1 早：b）會讓 b 算停留，先拿掉；剩下的 b 只在「午：b→a」的走動路線上
    ("日程從不停在那個地點", BOND_NPC.replace("【日程 xiaoman 案 t1 日 1】\n早：b｜在乙處張望\n", "").replace("地點：a\n提示：先湊", "地點：b\n提示：先湊"), "永遠接不到"),
    ("完成寫錯", BOND_NPC.replace("完成：付 錢 2", "完成：跳舞"), "完成"),
    ("完成的藥材不存在", BOND_NPC.replace("完成：交 藥材 桔梗", "完成：交 藥材 仙丹"), "仙丹"),
    ("獎勵寫錯", BOND_NPC.replace("獎勵：信賴 1、錢 1", "獎勵：金子 1、錢 1"), "獎勵"),
    ("獎勵的信賴是 0", BOND_NPC.replace("獎勵：信賴 1\n", "獎勵：信賴 0\n"), "1～5"),
    ("人物頁沒寫正文", BOND_NPC.replace("【人物頁 xiaoman_p3】棗樹\n解鎖：信賴 3\n棗樹。\n", "【人物頁 xiaoman_p3】棗樹\n解鎖：信賴 3\n"), "正文"),
    ("人物頁解鎖寫錯", BOND_NPC.replace("解鎖：信賴 3", "解鎖：天亮"), "解鎖"),
    ("人物頁解鎖的支線不存在", BOND_NPC.replace("解鎖：支線 xiaoman_1", "解鎖：支線 xiaoman_9"), "xiaoman_9"),
    ("人物頁 id 重複", BOND_NPC.replace("【人物頁 xiaoman_p3】", "【人物頁 xiaoman_p2】"), "重複"),
    ("接觸信賴超過上限", BOND_NPC.replace("【接觸 xiaoman】信賴2", "【接觸 xiaoman】信賴6"), "信賴N"),
]


def bonds_bad(npc_text, needle):
    def fn():
        try:
            _bond_world(npc_text)
        except ys.ScriptError as e:
            assert needle in str(e), str(e)
            assert str(e).startswith("xiaoman.txt"), str(e)
            return
        raise AssertionError("沒有被擋下")
    return fn


for label, n_text, needle in BOND_BAD:
    check("支線檔錯誤：" + label, bonds_bad(n_text, needle))


def bonds_main_character():
    w = yw.parse_map(MAP_OK, "map.txt")
    npc = NPC_OK.replace("【人物 xiaoman】小滿", "【人物 xuanshi】玄氏").replace("xiaoman", "xuanshi").replace("小滿：", "玄氏：")
    files = [("xuanshi.txt", npc + "\n【支線 xuanshi_1】秘密\n提示：無\n獎勵：信賴 1\n玄氏：嗯。\n\n【支線完成 xuanshi_1】\n玄氏：好。\n")]
    yw.parse_npcs(w, files, ys.load_cast())
    try:
        yb.parse_bonds(w, files, ys.load_cast(), ys.load_herb_names(), set())
    except ys.ScriptError as e:
        assert "主線人物" in str(e), str(e)
        return
    raise AssertionError("主線人物的支線沒有被擋下")


check("支線檔錯誤：主線人物不做支線", bonds_main_character)
```

注意：`NPC_OK`（`script_check.py` 既有常數）裡小滿的日程是「早：a」「午：b→a」「夜：c」，另有覆寫「案 t1 日 1 早：b」。所以「永遠接不到」那一列要先拿掉覆寫，`b` 才只剩走動路線。`MAP_OK` 的地點是 `a`、`b`、`c`。

- [ ] **Step 2: 跑測試確認失敗**

Run: `py -3 tools/yakushi_check/script_check.py`
Expected: FAIL，`ModuleNotFoundError: No module named 'site_src.yakushi_bonds'`。

- [ ] **Step 3: 改 `site_src/yakushi_world.py`**

把常數區改成：

```python
SLOTS = {"早": "morning", "午": "noon", "暮": "dusk", "夜": "night"}
TRUST_KEYS = {f"信賴{i}": f"trust{i}" for i in range(1, 6)}   # M4：【接觸 id】信賴N（信賴到 N 以上時的對白）
CONTACT_KEYS = {"初次": "first", "其他": "default", **SLOTS, **TRUST_KEYS}
MAP_KINDS = {"區域": {"背景"}, "地點": {"區域", "位置", "背景", "開放"}, "路徑": {"從", "到", "點"}, "路人": {"外觀", "路線"}}
# M4：支線與人物頁也寫在人物檔，由 yakushi_bonds.py 解析；這裡只登記段落種類，parse_npcs 跳過它們
BOND_KINDS = {"支線": {"條件", "地點", "提示", "完成", "獎勵"}, "支線完成": set(), "人物頁": {"解鎖"}}
NPC_KINDS = {"人物": {"外觀", "觀察", "觀察早", "觀察午", "觀察暮", "觀察夜"}, "日程": set(SLOTS), "接觸": set(), **BOND_KINDS}
```

`parse_npcs` 的迴圈：

```python
        for b in _blocks(text, name, NPC_KINDS):
            if b["kind"] in BOND_KINDS:
                continue
            if b["kind"] == "人物":
```

接觸段落的 key 判斷改成（允許「信賴 2」中間有空白）：

```python
        key = CONTACT_KEYS.get(b["title"].replace(" ", "").replace("　", ""))
        if key is None or b["args"]:
            raise _err(b, "【接觸 人物id】後面要寫：初次／其他／早／午／暮／夜／信賴N（N 是 1～5）")
```

- [ ] **Step 4: 建立 `site_src/yakushi_bonds.py`**

```python
"""少女藥師的獨語：支線與人物頁轉換器（M4）。

npc/<人物>.txt 裡的【支線】【支線完成】【人物頁】→ 併進 yakushi_world.js 的 people[id].quests／pages。
寫法見 docs/yakushi_script_guide.md §13；設計見 docs/yakushi_expansion_plan.md §4.3、§5.6。
"""

from __future__ import annotations

import re

from site_src.yakushi_script import STORY_DIR, ScriptError, load_cast, load_herb_names
from site_src.yakushi_world import BOND_KINDS, NPC_DIR, NPC_KINDS, _blocks, _err, _say

TRUST_MAX = 5
NO_QUEST = {"xuanshi", "duheng"}   # 主線人物不做支線，只在主線與獨語中推進（擴張計畫 §4.3）
NO_NEEDS = {"day": 0, "trust": 0, "cleared": []}
_LIST = re.compile(r"[、,，]+")


def _parts(value: str) -> list[str]:
    return [x.strip() for x in _LIST.split(value) if x.strip()]


def _herb(b: dict, name: str, line: int, herbs: dict[str, str]) -> str:
    by_name = {v: k for k, v in herbs.items()}
    hid = name if name in herbs else by_name.get(name)
    if not hid:
        raise _err(b, f"藥材「{name}」不在藥材資料裡（寫 id 或名字，例如 gancao 或 甘草）", line)
    return hid


def _trust_n(b: dict, s: str, line: int) -> int:
    n = int(s)
    if not 1 <= n <= TRUST_MAX:
        raise _err(b, f"「信賴」要寫 1～{TRUST_MAX}", line)
    return n


def _needs(b: dict, value: str, line: int, case_ids: set[str]) -> dict:
    out = {"day": 0, "trust": 0, "cleared": []}
    for part in _parts(value):
        m = re.fullmatch(r"日\s*(\d+)", part)
        if m and int(m.group(1)) >= 1:
            out["day"] = int(m.group(1))
            continue
        m = re.fullmatch(r"信賴\s*(\d+)", part)
        if m:
            out["trust"] = _trust_n(b, m.group(1), line)
            continue
        m = re.fullmatch(r"通關\s*([a-z0-9_]+)", part)
        if m:
            if m.group(1) not in case_ids:
                raise _err(b, f"「條件」的案件 {m.group(1)} 不存在", line)
            out["cleared"].append(m.group(1))
            continue
        raise _err(b, f"「條件」只能寫：日 N、信賴 N、通關 案件id（用「、」分隔）：{part}", line)
    return out


def _finish(b: dict, value: str, line: int, herbs: dict[str, str]) -> dict:
    v = value.strip()
    if v == "談話":
        return {"kind": "talk"}
    m = re.fullmatch(r"付\s*錢\s*(\d+)", v)
    if m and int(m.group(1)) > 0:
        return {"kind": "money", "n": int(m.group(1))}
    m = re.fullmatch(r"交\s*藥材\s*(\S+)", v)
    if m:
        return {"kind": "herb", "id": _herb(b, m.group(1), line, herbs)}
    raise _err(b, "「完成」只能寫：談話、付 錢 N、交 藥材 名字", line)


def _rewards(b: dict, value: str, line: int, herbs: dict[str, str]) -> list[dict]:
    out = []
    for part in _parts(value):
        m = re.fullmatch(r"信賴\s*(\d+)", part)
        if m:
            out.append({"kind": "trust", "n": _trust_n(b, m.group(1), line)})
            continue
        m = re.fullmatch(r"(錢|許可)\s*(\d+)", part)
        if m and int(m.group(2)) > 0:
            out.append({"kind": "money" if m.group(1) == "錢" else "pass", "n": int(m.group(2))})
            continue
        m = re.fullmatch(r"藥材\s*(\S+)", part)
        if m:
            out.append({"kind": "herb", "id": _herb(b, m.group(1), line, herbs)})
            continue
        raise _err(b, f"「獎勵」只能寫：信賴 N、錢 N、許可 N、藥材 名字（用「、」分隔）：{part}", line)
    if not out:
        raise _err(b, "「獎勵」至少寫一項", line)
    return out


def _unlock(b: dict, value: str, line: int, case_ids: set[str]) -> dict:
    v = value.strip()
    if v == "認識":
        return {"kind": "met"}
    m = re.fullmatch(r"信賴\s*(\d+)", v)
    if m:
        return {"kind": "trust", "n": _trust_n(b, m.group(1), line)}
    m = re.fullmatch(r"支線\s*([a-z0-9_]+)", v)
    if m:
        return {"kind": "quest", "id": m.group(1)}
    m = re.fullmatch(r"通關\s*([a-z0-9_]+)", v)
    if m:
        if m.group(1) not in case_ids:
            raise _err(b, f"「解鎖」的案件 {m.group(1)} 不存在", line)
        return {"kind": "case", "id": m.group(1)}
    raise _err(b, "「解鎖」只能寫：認識、信賴 N、支線 支線id、通關 案件id", line)


def _stays_at(person: dict, place: str) -> bool:
    """人物的日程（平常＋覆寫）有沒有任何一個時段停在這個地點。"""
    slots = list(person["schedule"]["base"].values())
    for ov in person["schedule"]["overrides"]:
        slots += list(ov["slots"].values())
    return any(e.get("place") == place for e in slots)


def parse_bonds(world: dict, files: list[tuple[str, str]], cast: dict[str, str], herbs: dict[str, str], case_ids: set[str]) -> None:
    place_ids = {p["id"] for p in world["places"]}
    quest_ids: set[str] = set()
    page_ids: set[str] = set()
    pending: list[tuple[dict, dict]] = []   # (頁面, 段落)：解鎖的支線要等所有檔案讀完才能檢查
    for name, text in files:
        blocks = _blocks(text, name, NPC_KINDS)
        bonds = [b for b in blocks if b["kind"] in BOND_KINDS]
        if not bonds:
            continue
        heads = [b for b in blocks if b["kind"] == "人物"]
        if len(heads) != 1:
            raise ScriptError(f"{name}: 寫【支線】【人物頁】的檔案要剛好有一個【人物】")
        pid = heads[0]["id"]
        person = world["people"][pid]
        quests: list[dict] = []
        done_lines: dict[str, tuple[list, dict]] = {}
        pages: list[dict] = []
        for b in bonds:
            if b["args"]:
                raise _err(b, f"【{b['kind']}】只寫一個 id")
            if not b["id"].startswith(pid + "_"):
                raise _err(b, f"【{b['kind']} {b['id']}】的 id 要用 {pid}_ 開頭")
            f = b["fields"]
            if b["kind"] == "支線":
                if pid in NO_QUEST:
                    raise _err(b, f"{pid} 是主線人物，不做支線（擴張計畫 §4.3）")
                if b["id"] in quest_ids:
                    raise _err(b, f"【支線 {b['id']}】重複")
                quest_ids.add(b["id"])
                if not b["title"]:
                    raise _err(b, "【支線】要寫標題，例如【支線 xiaoman_1】寄不出去的家書")
                for need in ("提示", "獎勵"):
                    if need not in f:
                        raise _err(b, f"【支線 {b['id']}】要寫「{need}」")
                if not b["body"]:
                    raise _err(b, f"【支線 {b['id']}】要寫請託時的對白")
                place = None
                if "地點" in f:
                    v, ln = f["地點"]
                    if v not in place_ids:
                        raise _err(b, f"「地點」{v} 不是地圖上的地點", ln)
                    if not _stays_at(person, v):
                        raise _err(b, f"{pid} 的日程從來不停在 {v}，這一步永遠接不到", ln)
                    place = v
                quests.append({
                    "id": b["id"], "title": b["title"], "hint": f["提示"][0], "place": place,
                    "needs": _needs(b, *f["條件"], case_ids) if "條件" in f else dict(NO_NEEDS, cleared=[]),
                    "finish": _finish(b, *f["完成"], herbs) if "完成" in f else {"kind": "talk"},
                    "gives": _rewards(b, *f["獎勵"], herbs),
                    "ask": [_say(s, cast) for s, _ in b["body"]], "done": None,
                })
            elif b["kind"] == "支線完成":
                if b["id"] in done_lines:
                    raise _err(b, f"【支線完成 {b['id']}】重複")
                if not b["body"]:
                    raise _err(b, f"【支線完成 {b['id']}】沒有對白")
                done_lines[b["id"]] = ([_say(s, cast) for s, _ in b["body"]], b)
            else:
                if b["id"] in page_ids:
                    raise _err(b, f"【人物頁 {b['id']}】重複")
                page_ids.add(b["id"])
                if not b["title"]:
                    raise _err(b, "【人物頁】要寫標題，例如【人物頁 xiaoman_p1】同寢的小滿")
                if not b["body"]:
                    raise _err(b, f"【人物頁 {b['id']}】沒有正文")
                pg = {"id": b["id"], "title": b["title"], "text": "\n".join(s for s, _ in b["body"]),
                      "unlock": _unlock(b, *f["解鎖"], case_ids) if "解鎖" in f else {"kind": "met"}}
                pages.append(pg)
                pending.append((pg, b))
        for q in quests:
            if q["id"] not in done_lines:
                raise ScriptError(f"{name}: 【支線 {q['id']}】沒有【支線完成 {q['id']}】")
            q["done"] = done_lines.pop(q["id"])[0]
        for qid, (_, b) in done_lines.items():
            raise _err(b, f"【支線完成 {qid}】沒有對應的【支線 {qid}】")
        person["quests"] = quests
        person["pages"] = pages
    for pg, b in pending:
        if pg["unlock"]["kind"] == "quest" and pg["unlock"]["id"] not in quest_ids:
            raise _err(b, f"「解鎖」的支線 {pg['unlock']['id']} 不存在")
    for p in world["people"].values():
        p.setdefault("quests", [])
        p.setdefault("pages", [])


def load_bonds(world: dict, case_ids: set[str], cast: dict[str, str] | None = None, herbs: dict[str, str] | None = None) -> None:
    cast = cast if cast is not None else load_cast()
    herbs = herbs if herbs is not None else load_herb_names()
    files = [(f"{NPC_DIR}/{p.name}", p.read_text(encoding="utf-8")) for p in sorted((STORY_DIR / NPC_DIR).glob("*.txt"))]
    parse_bonds(world, files, cast, herbs, case_ids)
```

注意 `"needs": ... else dict(NO_NEEDS, cleared=[])`：每一步都要自己的 `cleared` 串列，不能共用 `NO_NEEDS` 的同一個 list。

- [ ] **Step 5: 接進建置與檢查（`site_src/yakushi_script.py`）**

`build()` 裡 `yw.check_links(world, defs, cal)` 之後加：

```python
    from site_src import yakushi_bonds as yb   # 延後 import，理由同 yakushi_world
    yb.load_bonds(world, set(defs), cast)
```

（必須在 `(out_dir / yw.WORLD_JS).write_text(...)` 之前，這樣支線才會一起寫進 `yakushi_world.js`。）

`main()` 裡 `print("地圖與人物檢查通過")` 之後加：

```python
                from site_src import yakushi_bonds as yb
                yb.load_bonds(world, set(defs), cast)
                print("支線與人物頁檢查通過")
```

- [ ] **Step 6: 跑測試確認通過**

Run: `py -3 tools/yakushi_check/script_check.py`
Expected: 全部 ok（原本 115 ＋ 2 正確範例 ＋ 23 錯誤 ＋ 1 主線人物 ＝ 141）。

Run: `py -3 -m site_src.yakushi_script`
Expected: 印出「支線與人物頁檢查通過」與「劇本檢查通過」。

- [ ] **Step 7: Commit**

```bash
git add site_src/yakushi_world.py site_src/yakushi_bonds.py site_src/yakushi_script.py tools/yakushi_check/script_check.py
git commit -m "$(cat <<'EOF'
feat(yakushi): M4 人物檔的支線、人物頁與信賴對白（轉換器與檢查）

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0192jMoiuNwKBzjerUC8T3t4
EOF
)"
```

---

### Task 3: 支線規則與信賴對白（JS 規則）

**Files:**
- Create: `static_src/yakushi_bonds.js`
- Modify: `static_src/yakushi_map.js`（`contact`）
- Modify: `site_src/yakushi_page.py`（載入順序與說明）
- Create: `tools/yakushi_check/bonds_check.js`
- Modify: `tools/yakushi_check/map_check.js`

**Interfaces:**
- Consumes: `Core.trustOf/addTrust/passTime/clockOf/HOURS_PER_SLOT`、`MapR.person/positionAt/known`；`world.people[id].quests／pages`（Task 2 的資料形狀）。
- Produces（`window.PriTestYakushiBonds`）：
  - `quests(id) → Array`、`pagesOf(id) → Array`
  - `stateOf(save, questId) → "none"|"open"|"done"`
  - `current(save, id) → quest|null`（第一個還沒完成的步驟）
  - `openQuest(save, id) → quest|null`（已接、還沒交的步驟）
  - `offer(save, id) → quest|null`、`deliverable(save, id) → quest|null`
  - `accept(save, id) → {ok, quest, lines, finished, gives}|{error}`
  - `deliver(save, id) → {ok, quest, lines, finished:true, gives, paid}|{error}`
  - `progress(save, id) → {done, total}`、`pages(save, id) → 已解鎖的頁面陣列`
  - `gives` 的元素：`{kind:"trust", n, total}`／`{kind:"money"|"pass", n}`／`{kind:"herb", id, fresh}`
  - `error`：`"none"`（現在不能接／交）或 `"busy"`（推理中，來自 `passTime`）

- [ ] **Step 1: 寫失敗的測試 `tools/yakushi_check/bonds_check.js`**

```js
// 少女藥師的獨語（yakushi）支線規則檢查（M4）。執行：node tools/yakushi_check/bonds_check.js
"use strict";
var path = require("path"), assert = require("assert");
var SRC = path.join(__dirname, "..", "..", "static_src");
global.PriTestYakushiHerbs = require(path.join(SRC, "yakushi_herbs.js"));
var Core = require(path.join(SRC, "yakushi_core.js"));
global.PriTestYakushiCore = Core;
var MapR = require(path.join(SRC, "yakushi_map.js"));
global.PriTestYakushiMap = MapR;
var B = require(path.join(SRC, "yakushi_bonds.js"));
var passed = 0;
function test(name, fn) { fn(); passed++; console.log("ok - " + name); }
function L(t) { return [{ who: null, text: t }]; }

Core.registerCase({ id: "case0", title: "測", hours: 6, startPlace: "p", cast: [], startCards: [], places: [{ id: "p", name: "p", spots: [] }], cards: {}, follows: [] });
Core.registerCalendar({ volumes: [{ id: 1, title: "一", season: "" }], entries: [{ caseId: "case0", volume: 1, day: 1, days: 2, place: "a" }] });
MapR.registerWorld({
  areas: [{ id: "inner", name: "內廷", bg: null }],
  places: [
    { id: "a", name: "甲", area: "inner", pos: [0, 0, 10, 10], bg: null, open: 1, text: "" },
    { id: "b", name: "乙", area: "inner", pos: [50, 0, 10, 10], bg: null, open: 1, text: "" }
  ],
  paths: [], walkers: [],
  people: {
    xiaoman: {
      id: "xiaoman", looks: "辮子", observe: {}, contact: { first: L("初次"), "default": L("平常") },
      schedule: { base: { morning: { place: "a", doing: "洗衣" }, noon: { place: "b", doing: "吃" }, dusk: { place: "a", doing: "坐" } }, overrides: [] },
      quests: [
        { id: "xiaoman_1", title: "家書", hint: "湊錢", place: "a", needs: { day: 2, trust: 0, cleared: [] },
          finish: { kind: "money", n: 2 }, gives: [{ kind: "trust", n: 1 }, { kind: "pass", n: 1 }], ask: L("請託一"), done: L("完成一") },
        { id: "xiaoman_2", title: "咳嗽", hint: "桔梗", place: null, needs: { day: 0, trust: 1, cleared: ["case0"] },
          finish: { kind: "herb", id: "jiegeng" }, gives: [{ kind: "trust", n: 1 }, { kind: "herb", id: "gancao" }], ask: L("請託二"), done: L("完成二") },
        { id: "xiaoman_3", title: "回信", hint: "說話", place: null, needs: { day: 0, trust: 2, cleared: [] },
          finish: { kind: "talk" }, gives: [{ kind: "money", n: 3 }], ask: L("請託三"), done: L("完成三") }
      ],
      pages: [
        { id: "xiaoman_p1", title: "一", text: "一", unlock: { kind: "met" } },
        { id: "xiaoman_p2", title: "二", text: "二", unlock: { kind: "quest", id: "xiaoman_1" } },
        { id: "xiaoman_p3", title: "三", text: "三", unlock: { kind: "trust", n: 2 } },
        { id: "xiaoman_p4", title: "四", text: "四", unlock: { kind: "case", id: "case0" } }
      ]
    },
    qin: { id: "qin", looks: "女官", observe: {}, contact: { first: L("初"), "default": L("常") },
      schedule: { base: { morning: { place: "b", doing: "巡" } }, overrides: [] } }
  }
});
var DAY2_MORNING = 12;
function fresh() { var s = Core.newSave(); s.time = DAY2_MORNING; s.castSeen.xiaoman = true; return s; }

test("沒有 quests／pages 欄位的人物：當成空的", function () {
  var s = fresh();
  assert.deepStrictEqual(B.quests("qin"), []); assert.deepStrictEqual(B.pagesOf("qin"), []);
  assert.strictEqual(B.current(s, "qin"), null); assert.strictEqual(B.offer(s, "qin"), null);
  assert.deepStrictEqual(B.progress(s, "qin"), { done: 0, total: 0 });
  assert.deepStrictEqual(B.quests("nobody"), []);
});
test("offer：要認識、條件達到、人在指定地點", function () {
  var s = fresh();
  assert.strictEqual(B.offer(s, "xiaoman").id, "xiaoman_1");
  s.castSeen = {};
  assert.strictEqual(B.offer(s, "xiaoman"), null, "還沒認識");
  s = fresh(); s.time = 0;
  assert.strictEqual(B.offer(s, "xiaoman"), null, "第 1 日：還沒到「日 2」");
  s = fresh(); s.time = DAY2_MORNING + 3;
  assert.strictEqual(B.offer(s, "xiaoman"), null, "午在乙處，不在指定的甲處");
  s.time = DAY2_MORNING + 9;
  assert.strictEqual(B.offer(s, "xiaoman"), null, "夜沒有日程＝不在地圖上");
});
test("accept：耗 1 時段、記成 open；再 offer 就沒有了", function () {
  var s = fresh();
  var r = B.accept(s, "xiaoman");
  assert.strictEqual(r.ok, true); assert.strictEqual(r.finished, false);
  assert.strictEqual(r.lines[0].text, "請託一"); assert.deepStrictEqual(r.gives, []);
  assert.strictEqual(s.time, DAY2_MORNING + 3);
  assert.strictEqual(B.stateOf(s, "xiaoman_1"), "open");
  assert.strictEqual(B.openQuest(s, "xiaoman").id, "xiaoman_1");
  s.time = DAY2_MORNING;
  assert.strictEqual(B.offer(s, "xiaoman"), null, "已經接了");
  assert.deepStrictEqual(B.accept(s, "xiaoman"), { error: "none" });
});
test("deliver：完成條件（錢）不夠不能交；夠了扣錢、給獎勵、記 done", function () {
  var s = fresh();
  B.accept(s, "xiaoman"); s.time = DAY2_MORNING + 12;   // 隔天早上，人又在甲處
  s.money = 1;
  assert.strictEqual(B.deliverable(s, "xiaoman"), null, "錢不夠");
  s.money = 5;
  var r = B.deliver(s, "xiaoman");
  assert.strictEqual(r.ok, true); assert.strictEqual(r.finished, true); assert.strictEqual(r.paid, 2);
  assert.strictEqual(r.lines[0].text, "完成一");
  assert.deepStrictEqual(r.gives, [{ kind: "trust", n: 1, total: 1 }, { kind: "pass", n: 1 }]);
  assert.strictEqual(s.money, 3); assert.strictEqual(s.passes, 1); assert.strictEqual(Core.trustOf(s, "xiaoman"), 1);
  assert.strictEqual(B.stateOf(s, "xiaoman_1"), "done"); assert.strictEqual(s.time, DAY2_MORNING + 15);
  assert.strictEqual(B.current(s, "xiaoman").id, "xiaoman_2", "做完輪到下一步");
  assert.deepStrictEqual(B.progress(s, "xiaoman"), { done: 1, total: 3 });
});
test("下一步：信賴與通關條件；交藥材＝藥材冊認得（不消耗）；藥材獎勵記 fresh", function () {
  var s = fresh(); s.quests = { xiaoman_1: "done" }; s.trust = { xiaoman: 1 };
  assert.strictEqual(B.offer(s, "xiaoman"), null, "case0 還沒通關");
  s.cases.case0 = { cleared: true };
  s.time = DAY2_MORNING + 3;
  assert.strictEqual(B.offer(s, "xiaoman").id, "xiaoman_2", "沒指定地點：人在哪都行");
  B.accept(s, "xiaoman");
  assert.strictEqual(B.deliverable(s, "xiaoman"), null, "還不認得桔梗");
  s.herbsSeen.jiegeng = true;
  var r = B.deliver(s, "xiaoman");
  assert.strictEqual(r.ok, true); assert.strictEqual(r.paid, 0);
  assert.deepStrictEqual(r.gives, [{ kind: "trust", n: 1, total: 2 }, { kind: "herb", id: "gancao", fresh: true }]);
  assert.strictEqual(s.herbsSeen.jiegeng, true, "交藥材不消耗"); assert.strictEqual(s.herbsSeen.gancao, true);
});
test("完成：談話 → 接下當下就完成（只耗 1 時段）", function () {
  var s = fresh(); s.quests = { xiaoman_1: "done", xiaoman_2: "done" }; s.trust = { xiaoman: 2 };
  var r = B.accept(s, "xiaoman");
  assert.strictEqual(r.ok, true); assert.strictEqual(r.finished, true);
  assert.deepStrictEqual(r.lines.map(function (x) { return x.text; }), ["請託三", "完成三"]);
  assert.deepStrictEqual(r.gives, [{ kind: "money", n: 3 }]);
  assert.strictEqual(s.money, 3); assert.strictEqual(s.time, DAY2_MORNING + 3);
  assert.strictEqual(B.stateOf(s, "xiaoman_3"), "done"); assert.strictEqual(B.current(s, "xiaoman"), null);
  assert.deepStrictEqual(B.progress(s, "xiaoman"), { done: 3, total: 3 });
});
test("推理中（run.phase 不是 investigate）不能接、不能交", function () {
  var s = fresh();
  Core.startCase(s, "case0", { world: true });
  Core.activeRun(s).phase = "board";
  assert.deepStrictEqual(B.accept(s, "xiaoman"), { error: "busy" });
  assert.strictEqual(B.stateOf(s, "xiaoman_1"), "none", "失敗時不改狀態");
});
test("pages：認識／支線完成／信賴／通關", function () {
  var s = fresh(); s.castSeen = {};
  assert.deepStrictEqual(B.pages(s, "xiaoman"), [], "還沒認識，一頁都沒有");
  s.castSeen.xiaoman = true;
  assert.deepStrictEqual(B.pages(s, "xiaoman").map(function (p) { return p.id; }), ["xiaoman_p1"]);
  s.quests = { xiaoman_1: "done" }; s.trust = { xiaoman: 2 }; s.cases.case0 = { cleared: true };
  assert.deepStrictEqual(B.pages(s, "xiaoman").map(function (p) { return p.id; }), ["xiaoman_p1", "xiaoman_p2", "xiaoman_p3", "xiaoman_p4"]);
});

console.log("\n" + passed + " passed");
```

（`Core.startCase(s, id, { world: true })` 與 `cases_check.js` 第 42 行同樣的呼叫方式；會把時間移到劇情日早上，這個測試只檢查 busy。）

`map_check.js`：在最後的 `console.log` 之前加：

```js
test("contact：信賴到 N 以上換對白（時段對白 > 初次 > 信賴 > 其他）", function () {
  var p = Map.person("xiaoman");
  p.contact.trust2 = [{ who: "xiaoman", text: "信賴二" }];
  p.contact.trust4 = [{ who: "xiaoman", text: "信賴四" }];
  try {
    var s = Core.newSave(); s.castSeen.xiaoman = true;
    assert.strictEqual(Map.contact(s, "xiaoman").lines[0].text, "平常", "信賴 0");
    s.time = 0; s.trust = { xiaoman: 3 };
    assert.strictEqual(Map.contact(s, "xiaoman").lines[0].text, "信賴二", "信賴 3：用 2 的");
    s.time = 0; s.trust = { xiaoman: 5 };
    assert.strictEqual(Map.contact(s, "xiaoman").lines[0].text, "信賴四", "信賴 5：用最高的 4");
    s.time = 4 * 12 + 9;
    assert.strictEqual(Map.contact(s, "xiaoman").lines[0].text, "睡了", "時段對白優先");
    var s2 = Core.newSave(); s2.trust = { xiaoman: 5 };
    assert.strictEqual(Map.contact(s2, "xiaoman").lines[0].text, "初次", "第一次見面優先");
  } finally { delete p.contact.trust2; delete p.contact.trust4; }
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `node tools/yakushi_check/bonds_check.js`
Expected: FAIL，`Cannot find module ... yakushi_bonds.js`。

Run: `node tools/yakushi_check/map_check.js`
Expected: FAIL 在新測試（「信賴二」≠「平常」）。

- [ ] **Step 3: 建立 `static_src/yakushi_bonds.js`**

```js
// 少女藥師的獨語（yakushi）：信賴、支線、人物頁的規則（M4，擴張計畫 §4.3）。不碰 DOM、不讀寫 localStorage。
// 支線與人物頁寫在人物檔（site_src/yakushi_story/npc/*.txt），建置時併進 yakushi_world.js 的 people[id].quests／pages。
// 一個人的支線照檔案順序一步一步來；前一步完成才輪到下一步。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  function C() { return root.PriTestYakushiCore; }
  function M() { return root.PriTestYakushiMap; }
  function own(o, k) { return !!o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k); }

  function quests(id) { var p = M().person(id); return p && Array.isArray(p.quests) ? p.quests : []; }
  function pagesOf(id) { var p = M().person(id); return p && Array.isArray(p.pages) ? p.pages : []; }
  function qs(save) {
    if (!save.quests || typeof save.quests !== "object" || Array.isArray(save.quests)) save.quests = {};
    return save.quests;
  }
  function stateOf(save, qid) {
    var q = qs(save);
    return own(q, qid) && (q[qid] === "open" || q[qid] === "done") ? q[qid] : "none";
  }
  function current(save, id) {
    var l = quests(id);
    for (var i = 0; i < l.length; i++) if (stateOf(save, l[i].id) !== "done") return l[i];
    return null;
  }
  function openQuest(save, id) { var q = current(save, id); return q && stateOf(save, q.id) === "open" ? q : null; }
  function cleared(save, cid) { var c = own(save.cases, cid) ? save.cases[cid] : null; return !!(c && c.cleared === true); }
  function needsMet(save, id, q) {
    var n = q.needs || {};
    if (n.day && C().clockOf(save.time).day < n.day) return false;
    if (n.trust && C().trustOf(save, id) < n.trust) return false;
    return (n.cleared || []).every(function (c) { return cleared(save, c); });
  }
  // 人在地圖上，而且（有指定地點時）停在那個地點
  function present(save, id, q) {
    var pos = M().positionAt(id, save.time, save);
    return !!pos && (!q.place || pos.place === q.place);
  }
  function canFinish(save, q) {
    var f = q.finish || { kind: "talk" };
    if (f.kind === "money") return (save.money || 0) >= f.n;
    if (f.kind === "herb") return own(save.herbsSeen, f.id) && save.herbsSeen[f.id] === true;   // M4：認得就行，不消耗（藥箱在 M5）
    return true;
  }
  function offer(save, id) {
    var q = current(save, id);
    if (!q || stateOf(save, q.id) !== "none" || !M().known(save, id) || !needsMet(save, id, q) || !present(save, id, q)) return null;
    return q;
  }
  function deliverable(save, id) {
    var q = current(save, id);
    if (!q || stateOf(save, q.id) !== "open" || !present(save, id, q) || !canFinish(save, q)) return null;
    return q;
  }
  // 完成：付錢、給獎勵、記 done
  function complete(save, id, q) {
    var paid = q.finish && q.finish.kind === "money" ? q.finish.n : 0;
    save.money = (save.money || 0) - paid;
    qs(save)[q.id] = "done";
    var gives = (q.gives || []).map(function (g) {
      var o = { kind: g.kind };
      if (g.kind === "herb") { o.id = g.id; o.fresh = !(own(save.herbsSeen, g.id) && save.herbsSeen[g.id] === true); } else o.n = g.n;
      return o;
    });
    gives.forEach(function (g) {
      if (g.kind === "trust") g.total = C().addTrust(save, id, g.n);
      else if (g.kind === "money") save.money += g.n;
      else if (g.kind === "pass") save.passes = (save.passes || 0) + g.n;
      else if (g.kind === "herb") save.herbsSeen[g.id] = true;
    });
    return { gives: gives, paid: paid };
  }
  function accept(save, id) {
    var q = offer(save, id);
    if (!q) return { error: "none" };
    var r = C().passTime(save, C().HOURS_PER_SLOT);
    if (r.error) return r;
    var f = q.finish || { kind: "talk" };
    if (f.kind === "talk") {   // 只要說說話：接下當下就完成
      var c = complete(save, id, q);
      return { ok: true, quest: q, lines: (q.ask || []).concat(q.done || []), finished: true, gives: c.gives, paid: c.paid };
    }
    qs(save)[q.id] = "open";
    return { ok: true, quest: q, lines: q.ask || [], finished: false, gives: [], paid: 0 };
  }
  function deliver(save, id) {
    var q = deliverable(save, id);
    if (!q) return { error: "none" };
    var r = C().passTime(save, C().HOURS_PER_SLOT);
    if (r.error) return r;
    var c = complete(save, id, q);
    return { ok: true, quest: q, lines: q.done || [], finished: true, gives: c.gives, paid: c.paid };
  }
  function progress(save, id) {
    var l = quests(id), n = 0;
    l.forEach(function (q) { if (stateOf(save, q.id) === "done") n++; });
    return { done: n, total: l.length };
  }
  function pageOpen(save, id, pg) {
    if (!M().known(save, id)) return false;
    var u = pg.unlock || { kind: "met" };
    if (u.kind === "trust") return C().trustOf(save, id) >= u.n;
    if (u.kind === "quest") return stateOf(save, u.id) === "done";
    if (u.kind === "case") return cleared(save, u.id);
    return true;
  }
  function pages(save, id) { return pagesOf(id).filter(function (pg) { return pageOpen(save, id, pg); }); }

  var api = {
    quests: quests, pagesOf: pagesOf, stateOf: stateOf, current: current, openQuest: openQuest,
    offer: offer, deliverable: deliverable, accept: accept, deliver: deliver, progress: progress, pages: pages
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PriTestYakushiBonds = api;
})();
```

- [ ] **Step 4: 改 `static_src/yakushi_map.js` 的 `contact()`**

在 `function contact(save, id) {` 之前加：

```js
  // M4：【接觸 id】信賴N。信賴到 N 以上就用，挑符合的最高那段
  function trustLines(p, save, id) {
    for (var n = C().trustOf(save, id); n >= 1; n--) {
      var k = "trust" + n;
      if (own(p.contact, k) && p.contact[k] && p.contact[k].length) return p.contact[k];
    }
    return null;
  }
```

`contact()` 裡選對白那一行改成：

```js
    var lines = slotLines || (first && p.contact.first) || trustLines(p, save, id) || p.contact["default"] || [];
```

- [ ] **Step 5: 頁面載入 `yakushi_bonds.js`（`site_src/yakushi_page.py`）**

腳本清單裡 `"yakushi_chores.js",` 之後加 `"yakushi_bonds.js",`。檔頭說明的載入順序改成：

```
→ yakushi_core.js（規則）→ yakushi_map.js（地圖規則）→ yakushi_chores.js（日課規則）→ yakushi_bonds.js（支線規則）→ yakushi_case_*.js（案件，由劇本檔產生）
```

（`generate.py` 會把 `static_src/` 的 JS 原樣複製到 `dist/static/`，`yakushi_chores.js` 也只登記在 `yakushi_page.py`。建置後用 `ls dist/static/yakushi_bonds.js` 確認有複製過去。）

- [ ] **Step 6: 跑測試確認通過**

Run: `node tools/yakushi_check/bonds_check.js && node tools/yakushi_check/map_check.js && node tools/yakushi_check/core_check.js && node tools/yakushi_check/chores_check.js`
Expected: `8 passed`（bonds）、`16 passed`（map）、`50 passed`（core）、`8 passed`（chores）。

Run: `node --check static_src/yakushi_bonds.js && node --check static_src/yakushi_map.js`
Expected: 無輸出。

- [ ] **Step 7: Commit**

```bash
git add static_src/yakushi_bonds.js static_src/yakushi_map.js site_src/yakushi_page.py tools/yakushi_check/bonds_check.js tools/yakushi_check/map_check.js
git commit -m "$(cat <<'EOF'
feat(yakushi): M4 支線規則（接下、交付、人物頁解鎖）與信賴對白

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0192jMoiuNwKBzjerUC8T3t4
EOF
)"
```

---

### Task 4: 示範內容：小滿的支線

**Files:**
- Modify: `site_src/yakushi_story/npc/xiaoman.txt`
- Test: `tools/yakushi_check/script_check.py`

**Interfaces:**
- Consumes: Task 2 的語法。小滿的日程（現有）：早 `laundry`、午 `laundry→kitchen`（走動）、暮 `garden`、夜 `dorm`（夜有專用接觸對白＝在睡覺）。
- Produces: `xiaoman_1`（日 2 起、暮在 garden、付 2 文）、`xiaoman_2`（信賴 1＋通關 case1、暮在 garden、認得桔梗 `jiegeng`）、`xiaoman_3`（信賴 2＋日 6、早在 laundry、談話）；頁面 `xiaoman_p1`（認識）、`xiaoman_p2`（支線 xiaoman_1）、`xiaoman_p3`（支線 xiaoman_3）；`trust2` 接觸對白。Task 5 的 UI 測試依賴 `xiaoman_1` 的條件與地點。

- [ ] **Step 1: 寫失敗的測試**

`tools/yakushi_check/script_check.py` 的 `real_world()` 改成（多一段實際檔案的支線檢查）：

```python
def real_world():
    w = yw.load_world(ys.load_cast())
    assert len(w["places"]) == 8, [p["id"] for p in w["places"]]
    assert sorted(w["people"]) == ["handang", "liang", "qin", "xiaoman", "xuanshi", "zhou"], sorted(w["people"])
    yb.load_bonds(w, {src[:-4] for src, _ in ys.CASE_FILES})   # "case1.txt" → "case1"
    xm = w["people"]["xiaoman"]
    assert [q["id"] for q in xm["quests"]] == ["xiaoman_1", "xiaoman_2", "xiaoman_3"], xm["quests"]
    q1 = xm["quests"][0]
    assert q1["place"] == "garden" and q1["needs"]["day"] == 2 and q1["finish"] == {"kind": "money", "n": 2}, q1
    assert xm["quests"][1]["finish"] == {"kind": "herb", "id": "jiegeng"}
    assert xm["quests"][2]["finish"] == {"kind": "talk"}
    assert [p["id"] for p in xm["pages"]] == ["xiaoman_p1", "xiaoman_p2", "xiaoman_p3"]
    assert "trust2" in xm["contact"]
    assert w["people"]["xuanshi"]["quests"] == []
```

（`ys.CASE_FILES` 是 `(("case0.txt", "yakushi_case_0.js"), ...)`，檔名去掉 `.txt` 就是案件 id。）

- [ ] **Step 2: 跑測試確認失敗**

Run: `py -3 tools/yakushi_check/script_check.py`
Expected: FAIL 在「yakushi_story/world、npc 通過」（`quests` 是空陣列）。

- [ ] **Step 3: 在 `site_src/yakushi_story/npc/xiaoman.txt` 最後加上**

```
【接觸 xiaoman】信賴2
小滿：卯卯，今天的飯我幫你多盛了一點，別跟別人說。
卯卯：（……被收買了。）

【支線 xiaoman_1】寄不出去的家書
條件：日 2
地點：garden
提示：小滿想給家裡寫信，紙和墨要 2 文錢。湊到了，傍晚去御花園找她。
完成：付 錢 2
獎勵：信賴 1
小滿：卯卯……你識字，對吧？
小滿：我想給家裡寫封信。可我只會寫自己的名字。
卯卯：（原來躲在假山後面，不只是為了偷吃點心。）
小滿：紙和墨要錢。我這個月的月錢，全賠給打破的那只碗了……

【支線完成 xiaoman_1】
旁白：卯卯把買來的紙鋪在石桌上。小滿一個字一個字地念，卯卯一筆一筆地寫。
小滿：……還有，跟娘說，我在宮裡吃得很飽。
卯卯：（她剛剛才說，晚飯被罰沒得吃。）
小滿：謝謝你。等回信來了，我念給你聽！

【支線 xiaoman_2】娘的咳嗽
條件：信賴 1、通關 case1
地點：garden
提示：小滿的娘入冬就咳。認得桔梗的話，就能在回信裡寫清楚該去藥鋪問什麼。
完成：交 藥材 桔梗
獎勵：信賴 1、錢 1
小滿：回信來了！是隔壁的阿伯替我娘寫的。
小滿：……娘說她入冬就咳，夜裡睡不好。
小滿：卯卯，你懂藥吧？宮外買得到的那種，有沒有什麼……
卯卯：（隔著一封信，不能替人看病。但能告訴她，該去找誰、問什麼。）

【支線完成 xiaoman_2】
卯卯：桔梗。根曬乾了，藥鋪都有。但要你娘先給大夫看過，大夫說能用才用。
小滿：大夫……我們村裡只有一個，收的錢很貴。
卯卯：那就把我寫的這張字條一起帶去。他看了，至少知道該往哪裡想。
旁白：小滿把字條折成小小的方塊，塞進信封最裡面。
小滿：卯卯，你人真好。……雖然臉很臭。

【支線 xiaoman_3】第二封回信
條件：信賴 2、日 6
地點：laundry
提示：小滿說第二封回信到了。早上去浣衣局找她。
完成：談話
獎勵：信賴 1、許可 1
小滿：卯卯！卯卯！
小滿：我娘說咳好多了！大夫看了字條，還問是誰寫的。
小滿：……我跟他說，是宮裡最臭臉的藥師寫的。

【支線完成 xiaoman_3】
小滿：這個給你。秦尚宮說替人寫家書是積德，賞你一張出宮的條子。
卯卯：（……是你去求來的吧。）
小滿：下次出宮，幫我看看我家門前那棵棗樹還在不在。

【人物頁 xiaoman_p1】同寢的小滿
解鎖：認識
城外菜農家的二女兒。進宮是為了那份月錢。
話多，嘴快。她傳出去的八卦十件有九件是真的——剩下那一件，通常是她自己編的。

【人物頁 xiaoman_p2】只會寫名字的人
解鎖：支線 xiaoman_1
小滿只會寫自己的名字。「滿」字的最後一筆總是拉得特別長，她說那是她娘教的。

【人物頁 xiaoman_p3】門前的棗樹
解鎖：支線 xiaoman_3
小滿家門前有一棵棗樹。每年秋天，她娘會把曬乾的棗子縫進她冬衣的口袋。
她進宮那年的冬衣，口袋是空的。
```

（文字是工程示範稿，交給寫手審。藥材段落遵守設計文件 §4.5：沒有劑量、做法，強調先看大夫。）

- [ ] **Step 4: 跑測試確認通過**

Run: `py -3 tools/yakushi_check/script_check.py`
Expected: 全部 ok。

Run: `py -3 generate.py`
Expected: 成功；`grep -c "xiaoman_3" dist/static/yakushi_world.js` 大於 0。

- [ ] **Step 5: Commit**

```bash
git add site_src/yakushi_story/npc/xiaoman.txt tools/yakushi_check/script_check.py
git commit -m "$(cat <<'EOF'
feat(yakushi): M4 示範內容：小滿的 3 步支線與人物頁

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0192jMoiuNwKBzjerUC8T3t4
EOF
)"
```

---

### Task 5: 畫面：請託／交付與人物圖鑑

**Files:**
- Modify: `static_src/yakushi.js`
- Modify: `site_src/i18n_yakushi.py`
- Modify: `static_src/css/yakushi.css`
- Test: `tools/yakushi_check/ui_check.js`

**Interfaces:**
- Consumes: `PriTestYakushiBonds`（Task 3 的全部 API）、`Core.trustOf/TRUST_MAX`、既有的 `playLines(lines, doneCb, title)`、`dayNoteAfter(key)`、`herbName(id)`、`personName(id)`、`smallBtn`。
- Produces: DOM：人偶 class `ys-npc-quest`；資訊卡 `#ys-npc-ask`、`#ys-npc-deliver`、`#ys-npc-quest`（進行中的提示）、`#ys-npc-trust`；人物圖鑑每人 `.ys-trust`、`.ys-cast-quest`、`.ys-cast-page`（`data-ys-page="<頁面id>"`）。

- [ ] **Step 1: 寫失敗的 UI 測試**

`tools/yakushi_check/ui_check.js`：在檔案最後的 `var noScroll = ...` 之前加：

```js
  // M4：支線。用完整的新存檔（Core.newSave）只改需要的欄位：第 2 日暮、認識小滿、有 2 文錢
  await page.evaluate(function () {
    var s = window.PriTestYakushiCore.newSave();
    s.time = 12 + 6; s.castSeen.xiaoman = true; s.money = 2;
    localStorage.setItem("pritest-yakushi-save", JSON.stringify(s));
  });
  await page.reload();
  await tap("#ys-open-day");
  assert.strictEqual(await page.locator('[data-ys-npc="xiaoman"].ys-npc-quest').count(), 1, "有可接的支線時人偶要有記號");
  await tap('[data-ys-npc="xiaoman"]');
  assert.strictEqual(await page.locator("#ys-npc-ask").count(), 1, "資訊卡要有請託鈕");
  await tap("#ys-npc-ask");
  await tap("#ys-story-skip");
  var sq = await st();
  assert.strictEqual(sq.quests.xiaoman_1, "open"); assert.strictEqual(sq.time, 21, "接下請託耗 1 時段");
  assert.ok((await page.textContent("#ys-day")).indexOf("接下了一件請託") >= 0);
  // 夜：小滿在宿舍睡覺，不在御花園 → 不能交；睡到第 3 日，休息兩次到暮
  await tap("#ys-sleep"); await tap("#ys-rest"); await tap("#ys-rest");
  assert.strictEqual((await st()).time, 24 + 6, "第 3 日暮");
  await tap('[data-ys-npc="xiaoman"]');
  assert.ok((await page.textContent("#ys-npc-quest")).indexOf("寄不出去的家書") >= 0, "進行中的支線要顯示提示");
  await tap("#ys-npc-deliver");
  await tap("#ys-story-skip");
  sq = await st();
  assert.strictEqual(sq.quests.xiaoman_1, "done"); assert.strictEqual(sq.money, 0, "付了 2 文"); assert.strictEqual(sq.trust.xiaoman, 1);
  // 人物圖鑑：信賴、進度、解鎖的頁面
  await tap("#ys-day-close"); await tap("#ys-open-cast");
  var castText = await page.textContent("#ys-cast");
  assert.ok(castText.indexOf("信賴 ●○○○○") >= 0, "人物圖鑑要顯示信賴");
  assert.ok(castText.indexOf("支線 1/3") >= 0, "人物圖鑑要顯示支線進度");
  assert.strictEqual(await page.locator('[data-ys-page="xiaoman_p2"]').count(), 1, "完成支線解鎖人物頁");
  assert.strictEqual(await page.locator('[data-ys-page="xiaoman_p3"]').count(), 0, "還沒解鎖的頁不顯示");
```

注意：
- 這段放在檔案最後，用新存檔，不影響前面的流程。
- 「休息」的按鈕在沒有進行中案件時可以按（`busy` 只看進行中的 run），新存檔沒有 run。
- 第 3 日是案 1 的劇情日，但劇情日只顯示「！」，不會擋休息。
- `#ys-day-close` 回標題、`#ys-open-cast` 開人物圖鑑，都是現有的鈕。

- [ ] **Step 2: 跑測試確認失敗**

Run（另開終端機先啟動伺服器）：`py -3 generate.py && py -3 -m http.server 8974 --directory dist`
Run: `node tools/yakushi_check/ui_check.js`
Expected: FAIL，「有可接的支線時人偶要有記號」（count 0）。

- [ ] **Step 3: i18n（`site_src/i18n_yakushi.py`）**

在 `_ROWS` 最後一筆 `("ys_chore_finished", "日課做完了。"),` 之後加：

```python
    ("ys_quest_ask", "請託：{title}（1 時段）"),
    ("ys_quest_deliver", "交付：{title}（1 時段）"),
    ("ys_quest_open", "支線「{title}」：{hint}"),
    ("ys_quest_started", "接下了支線「{title}」。{hint}"),
    ("ys_quest_paid", "付了 {n} 文。"),
    ("ys_quest_done", "支線「{title}」完成。"),
    ("ys_quest_gain_trust", "{name}的信賴 +{n}（{total}／{max}）"),
    ("ys_quest_note_started", "接下了一件請託。"),
    ("ys_quest_note_done", "辦完了一件請託。"),
    ("ys_trust", "信賴 {marks}"),
    ("ys_cast_quest_progress", "支線 {done}/{total}"),
    ("ys_cast_quest_all_done", "支線全部完成"),
```

- [ ] **Step 4: 畫面（`static_src/yakushi.js`）**

(a) 模組參照（第 10 行 `var MapR = ...` 之後）：

```js
  var Bonds = window.PriTestYakushiBonds;   // 支線規則（M4）
```

(b) 信賴記號的小工具（放在 `function npcLabel(id)` 之後）：

```js
  function trustMarks(id) {
    var n = Core.trustOf(state, id), s = "";
    for (var i = 0; i < Core.TRUST_MAX; i++) s += i < n ? "●" : "○";
    return t("ys_trust", { marks: s });
  }
```

(c) 地圖人偶（`mapHtml()` 的 `MapR.peopleAt(time, state).forEach` 裡）：在 `var met = ..., alert = ..., name = ...;` 那一行之後加：

```js
      var quest = !alert && !!(Bonds.offer(state, p.id) || Bonds.deliverable(state, p.id));
```

並把 `<button>` 的 class 與記號改成（`alert` 是案件「！」，紅色；`quest` 是支線「！」，金色）：

```js
      h += '<button type="button" class="ys-npc' + (met ? "" : " ys-npc-unknown") + (alert ? " ys-npc-alert" : "") + (quest ? " ys-npc-quest" : "") +
        '" data-ys-npc="' + esc(p.id) + '" ' +
        tokenPos("n:" + p.id, x, y) + ' aria-label="' + esc(name) + '"><span class="ys-npc-face">' + esc(met ? name.charAt(0) : "？") + "</span>" +
        (alert || quest ? '<b class="ys-mark">！</b>' : "") + "</button>";
```

(d) 資訊卡（`npcCardHtml()`）：在 `if (ui.npcNote) ...` 那一行之前加：

```js
    var qo = Bonds.offer(state, id), qd = Bonds.deliverable(state, id), qn = Bonds.openQuest(state, id);
    if (met && Bonds.quests(id).length) h += '<p id="ys-npc-trust" class="ys-npc-tags">' + esc(trustMarks(id)) + "</p>";
    if (qn) h += '<p id="ys-npc-quest" class="ys-npc-quest-hint">' + esc(t("ys_quest_open", { title: qn.title, hint: qn.hint })) + "</p>";
```

return 那一段改成（請託／交付鈕放在最前面）：

```js
    return h + '<div class="ys-row">' +
      (qo ? '<button type="button" class="ys-btn ys-btn-main" id="ys-npc-ask"' + (busy ? " disabled" : "") + ">" + esc(t("ys_quest_ask", { title: qo.title })) + "</button>" : "") +
      (qd ? '<button type="button" class="ys-btn ys-btn-main" id="ys-npc-deliver"' + (busy ? " disabled" : "") + ">" + esc(t("ys_quest_deliver", { title: qd.title })) + "</button>" : "") +
      smallBtn("ys-npc-observe", "ys_npc_observe", MapR.observed(state, id)) +
      smallBtn("ys-npc-contact", "ys_npc_contact", busy) + (f ? smallBtn("ys-npc-follow", "ys_npc_follow", false) : "") +
      smallBtn("ys-npc-close", "ys_npc_close", false, true) + "</div></div>";
```

(e) 點擊（`onClick` 的 `switch`，放在 `case "ys-npc-follow":` 之前）：

```js
      case "ys-npc-ask": case "ys-npc-deliver":
        if (ui.npc) {
          var qwho = ui.npc, asking = el.id === "ys-npc-ask";
          var qr = asking ? Bonds.accept(state, qwho) : Bonds.deliver(state, qwho);
          if (!qr.ok) { ui.npcNote = qr.error === "busy" ? t("ys_npc_busy") : ""; render(); break; }
          ui.npc = null; save();
          var qout = qr.lines.slice();
          if (!qr.finished) qout.push({ who: null, text: t("ys_quest_started", { title: qr.quest.title, hint: qr.quest.hint }) });
          else {
            if (qr.paid) qout.push({ who: null, text: t("ys_quest_paid", { n: qr.paid }) });
            qout.push({ who: null, text: t("ys_quest_done", { title: qr.quest.title }) });
            qr.gives.forEach(function (g) {
              qout.push({ who: null, text: g.kind === "trust" ? t("ys_quest_gain_trust", { name: personName(qwho), n: g.n, total: g.total, max: Core.TRUST_MAX })
                : g.kind === "money" ? t("ys_chore_gain_money", { n: g.n }) : g.kind === "pass" ? t("ys_chore_gain_pass", { n: g.n })
                : t(g.fresh ? "ys_chore_gain_herb" : "ys_chore_gain_herb_seen", { name: herbName(g.id) }) });
            });
          }
          playLines(qout, function () { ui.screen = "day"; ui.dayNote = dayNoteAfter(qr.finished ? "ys_quest_note_done" : "ys_quest_note_started"); render(); }, qr.quest.title);
        }
        break;
```

注意：`herbName` 定義在 `// ===== 工作台 =====` 區塊（`var Herbs = ...` 之後），是函式宣告會提升，在 `onClick` 裡呼叫沒問題（日課已經這樣用）。

(f) 人物圖鑑（`screenCast()`）：`(c.notes || []).forEach(...)` 之後、`h += "</div>";` 之前加：

```js
      if (Bonds.quests(c.id).length) {
        var pr = Bonds.progress(state, c.id), oq = Bonds.openQuest(state, c.id);
        h += '<p class="ys-note ys-trust">' + esc(trustMarks(c.id)) + "　" +
          esc(pr.done >= pr.total ? t("ys_cast_quest_all_done") : t("ys_cast_quest_progress", pr)) + "</p>";
        if (oq) h += '<p class="ys-note ys-cast-quest">' + esc(t("ys_quest_open", { title: oq.title, hint: oq.hint })) + "</p>";
      }
      Bonds.pages(state, c.id).forEach(function (pg) {
        h += '<div class="ys-cast-page" data-ys-page="' + esc(pg.id) + '"><b>' + esc(pg.title) + "</b>" +
          pg.text.split("\n").map(function (ln) { return '<p class="ys-note">' + esc(ln) + "</p>"; }).join("") + "</div>";
      });
```

- [ ] **Step 5: CSS（`static_src/css/yakushi.css`）**

在 `.ys-npc .ys-mark { ... }` 那一行之後加：

```css
.ys-npc-quest .ys-npc-face { background: var(--ys-gold); }
.ys-npc-quest .ys-mark { color: var(--ys-gold); }
.ys-npc-quest-hint { margin: 0 0 4px; font-size: .85rem; color: var(--ys-gold); }
```

在 `.ys-cast-note { ... }` 那一行之後加：

```css
.ys-trust { color: var(--ys-gold); letter-spacing: .05em; }
.ys-cast-quest { font-size: .85rem; color: var(--ys-gold); }
.ys-cast-page { margin-top: 6px; padding: 4px 8px; border-left: 3px solid var(--ys-line); }
.ys-cast-page .ys-note { margin: 2px 0; font-size: .9rem; }
```

- [ ] **Step 6: 建置、跑所有檢查**

Run:

```bash
py -3 generate.py
node --check static_src/yakushi.js
py -3 tools/split_css.py --check
node tools/yakushi_check/core_check.js
node tools/yakushi_check/map_check.js
node tools/yakushi_check/chores_check.js
node tools/yakushi_check/bonds_check.js
node tools/yakushi_check/cases_check.js
py -3 tools/yakushi_check/script_check.py
node tools/yakushi_check/ui_check.js
```

Expected: 全部通過；`ui_check ok`。（`cases_check` 既有的 WARNING 與本次無關。伺服器用 8974 埠，測完關掉。）

- [ ] **Step 7: Commit**

```bash
git add static_src/yakushi.js site_src/i18n_yakushi.py static_src/css/yakushi.css tools/yakushi_check/ui_check.js
git commit -m "$(cat <<'EOF'
feat(yakushi): M4 畫面：人物資訊卡的請託／交付、人物圖鑑的信賴與人物頁

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0192jMoiuNwKBzjerUC8T3t4
EOF
)"
```

---

### Task 6: 文件、版本、QA

**Files:**
- Modify: `docs/yakushi_script_guide.md`（新增 §13）
- Modify: `docs/yakushi_expansion_plan.md`（§9）
- Modify: `docs/yakushi_game_design.md`（§0 決定記錄）
- Modify: `site_src/version.py`

- [ ] **Step 1: `docs/yakushi_script_guide.md` 在最後新增 §13**

````markdown
## 13. 支線與人物頁（M4 起）

支線、人物頁、依信賴換的接觸對白都寫在**人物檔**（`npc/<人物>.txt`），跟【人物】【日程】【接觸】放在一起。設計見擴張計畫 §4.3。

### 13.1 範例（`npc/xiaoman.txt` 節錄）

```
【接觸 xiaoman】信賴2
小滿：卯卯，今天的飯我幫你多盛了一點，別跟別人說。

【支線 xiaoman_1】寄不出去的家書
條件：日 2
地點：garden
提示：小滿想給家裡寫信，紙和墨要 2 文錢。湊到了，傍晚去御花園找她。
完成：付 錢 2
獎勵：信賴 1
小滿：卯卯……你識字，對吧？
小滿：我想給家裡寫封信。可我只會寫自己的名字。

【支線完成 xiaoman_1】
旁白：卯卯把買來的紙鋪在石桌上。小滿一個字一個字地念，卯卯一筆一筆地寫。
小滿：謝謝你。等回信來了，我念給你聽！

【人物頁 xiaoman_p2】只會寫名字的人
解鎖：支線 xiaoman_1
小滿只會寫自己的名字。「滿」字的最後一筆總是拉得特別長，她說那是她娘教的。
```

### 13.2 規則

- **順序**：一個人的【支線】照檔案裡的順序一步一步來，前一步完成才輪到下一步。每人 3～5 步（目標）。
- **id**：支線、人物頁的 id 都要用人物 id 開頭（`xiaoman_1`、`xiaoman_p1`），全作不能重複。
- 每個【支線 id】都要有一個【支線完成 id】。【支線】的正文＝接下請託時的對白；【支線完成】的正文＝完成時的對白。
- 主線人物（玄氏、杜衡）不做支線。

| 欄位 | 必填 | 寫法 |
|---|---|---|
| 條件 | 否 | `日 N`（第 N 日以後）、`信賴 N`（1～5）、`通關 案件id`，用「、」分隔 |
| 地點 | 否 | 地圖上的地點 id。寫了，就只有人**停在**那裡時才能接、能交（日程必須有某個時段停在那裡，不然轉換器會擋下）；沒寫，人在地圖上哪裡都行 |
| 提示 | 是 | 接下後顯示在資訊卡與人物圖鑑，告訴玩家要做什麼 |
| 完成 | 否 | `談話`（預設：接下當下就完成）、`付 錢 N`、`交 藥材 名字`（M4：藥材冊裡認得就行，不會消耗；M5 改成從藥箱交） |
| 獎勵 | 是 | `信賴 N`（給這個人）、`錢 N`、`許可 N`、`藥材 名字`，用「、」分隔 |

- **【人物頁 id】標題**：正文是人物圖鑑裡的一頁。`解鎖：` 可寫 `認識`（預設）、`信賴 N`、`支線 支線id`、`通關 案件id`。
- **【接觸 id】信賴N**：信賴到 N 以上時的接觸對白（N 是 1～5，挑符合的最高那段）。優先順序：時段對白（早／午／暮／夜）＞初次＞信賴N＞其他。
- 玩法：接下請託、交付各耗 1 時段；推理中不能接也不能交。地圖上有可接／可交的支線時，人偶頭上出現金色「！」。
- 信賴目前只從支線的獎勵來（上限 5）。日課、問話、結案餘韻給信賴，以及「信賴高時案件多一張證言」，等案件重寫（M2）時再加。
- 檢查：`py -3 -m site_src.yakushi_script` 會印出「支線與人物頁檢查通過」。
````

- [ ] **Step 2: `docs/yakushi_expansion_plan.md` §9**

表格 M4 那一列改成：

```markdown
| M4 人物與支線 ✅ 2026-12-16 | 信賴（0～5）、NPC 支線（人物檔的【支線】【支線完成】）、人物冊頁（【人物頁】）、依信賴換接觸對白；示範：小滿 3 步 | 人物有了往來，可以一步步幫人做事 |
```

表格下方的說明列表最後加一條：

```markdown
- M4 的支線、人物頁寫在人物檔（`npc/*.txt`），接下、交付各耗 1 時段；「交 藥材」暫時是「認得就行」（M5 藥箱）。信賴目前只從支線來；日課、問話、結案的信賴與「信賴高時多一張證言」併入 M2 案件重寫。卷一另外 4 位新 NPC 等寫手提名字（決定 D），其餘人物的支線也由寫手寫。計畫：`docs/superpowers/plans/2026-12-16-yakushi-m4-bonds.md`。
```

- [ ] **Step 3: `docs/yakushi_game_design.md` §0**

在決定記錄表格中「人物地圖（F）」那一列之後加一列：

```markdown
| 信賴與支線（M4） | 每位地圖人物有信賴 0～5；支線照人物檔順序一步步做，接下、交付各耗 1 時段；人物圖鑑顯示信賴、支線進度與解鎖的人物頁。主線人物不做支線 | 2026-12-16 |
```

- [ ] **Step 4: 版本**

`site_src/version.py`：`VERSION = "2.91.0"` → `VERSION = "2.92.0"`。

- [ ] **Step 5: 建置與全部檢查**

Run: Task 5 Step 6 的整串指令。
Expected: 全部通過。

- [ ] **Step 6: QA**

呼叫 `qa` subagent，交代：變更檔案（本計畫「檔案結構」表的全部）、意圖（M4 信賴／支線／人物頁）、要特別看的點：
1. `accept` 在「談話」步驟直接完成、其他步驟記 open 的分支。
2. 付錢步驟交付時錢的扣除與 `deliverable` 的檢查是否一致。
3. 支線的 `地點` 檢查（`_stays_at`）與 JS `present()` 的語意是否一致（停留 vs 走動）。
4. 人物圖鑑在沒有支線的人物（玄氏等）不顯示信賴。
5. 小滿示範文字的藥材段落是否符合設計文件 §4.5（不寫劑量、要看大夫）。
有指摘就修，修完再跑一次 qa。

- [ ] **Step 7: Commit 並推送**

```bash
git add docs/yakushi_script_guide.md docs/yakushi_expansion_plan.md docs/yakushi_game_design.md site_src/version.py
git commit -m "$(cat <<'EOF'
docs(yakushi): M4 完成（v2.92.0）

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0192jMoiuNwKBzjerUC8T3t4
EOF
)"
git push -q private main
```

---

## 自我檢查（寫計畫時做過）

- 擴張計畫 §4.3 的需求：信賴 0～5 ✅（Task 1）、信賴來源＝支線 ✅（其他來源記為不做）、信賴高時支線推進 ✅（條件 `信賴 N`）、圖鑑頁解鎖 ✅（人物頁 `解鎖：信賴 N`）、支線每人多步 ✅、獎勵（圖鑑條目＝人物頁、藥材、出宮許可）✅、案件額外證言 ✗（記為不做，M2）、特別的獨語 ✗（之後）。
- §5.6 的語法範例：`人物：` 欄位不需要（檔案本身就是那個人物的）；`完成：交 藥材:dazao` 改成和日課一致的 `交 藥材 名字`；`獎勵：圖鑑 人物:xiaoman_2` 改成人物頁自己寫 `解鎖：支線 …`（反向參照，寫手不用兩邊同步）。
- 型別一致：`quests/pagesOf/stateOf/current/openQuest/offer/deliverable/accept/deliver/progress/pages`（Task 3 定義，Task 5 使用）；`Core.trustOf/addTrust/TRUST_MAX`（Task 1 定義，Task 3、5 使用）；資料鍵 `needs.day/trust/cleared`、`finish.kind/n/id`、`gives[].kind/n/id`、`unlock.kind/n/id`（Task 2 產生，Task 3 讀取）。
