# 少女藥師的獨語：委託單

> 版本：v1（2026-12-15）。一案一份。寫手先讀 `docs/yakushi_writer_brief.md`（指示書）整份，再讀自己的委託單。
> 委託單與指示書衝突時，以**委託單**為準（委託單是針對這一案的特別指示）；與設計文件衝突時停下來回報。

## 一覽

| 委託單 | 種類 | 檔案 | 字數目標 | 時辰 | 備註 |
|---|---|---|---|---|---|
| [case0.md](case0.md) 序章「芋頭與名冊」 | 改寫（擴寫） | `site_src/yakushi_story/case0.txt` | 3,500～4,500 | 8～10 | 教學；**有測試綁定的 id 要保留** |
| [case1.md](case1.md) 案 1「沉香夜話」 | 改寫（擴寫） | `site_src/yakushi_story/case1.txt` | 10,000～13,000 | 28～32 | 後宮・春 |
| [case2.md](case2.md) 案 2「錦鯉樓的苦杏」 | 改寫（擴寫） | `site_src/yakushi_story/case2.txt` | 10,000～13,000 | 28～32 | 花街・夏；杜衡登場 |
| [case3.md](case3.md) 案 3「端午的黃酒」 | 改寫（擴寫） | `site_src/yakushi_story/case3.txt` | 10,000～13,000 | 28～32 | 北市・端午；主線引子 |
| [case5.md](case5.md) 案 5「冬至的暖身湯」（暫名） | 新寫 | `site_src/yakushi_story/case5.txt` | 10,000～13,000 | 28～32 | 太醫署・冬至；主線碎片 |
| [case6.md](case6.md) 案 6「歲末封印」（暫名） | 新寫 | `site_src/yakushi_story/case6.txt` | 10,000～13,000 | 28～32 | **已收錄**（第 1 稿）；回收案 3～5 的封印與火漆 |
| [events.md](events.md) 小事件 8 件 | 新寫 | `event/*.txt`（語法指南 §17） | 每件 1,500～2,000 | — | 第 1、4 件完成，其餘 6 件待寫 |

案 4「秋夕重陽糕：無聲的菊燈」已收錄，是目前「大案件該有的份量」的參考範例（`site_src/yakushi_story/case4.txt`）。

## 交給 agent 寫手的方式

把指示書 §0 的任務提示整段貼給 agent，後面加一句：

```
這次的委託單：docs/yakushi_commissions/caseN.md（整份讀完再動筆）。
```

## 改寫案件的共通規則（case0～3）

1. **直接覆蓋原檔**（git 有舊版）。動筆前先讀原檔與設計文件 §9 對應的段落，了解原本的骨架。
2. **一定要保留**（存檔與後續劇情會用到）：
   - 案件 id（`【案件 caseN】`）。標題可以微調，但要在回報寫明。
   - 【正解】的四個事實（誰、用什麼、怎麼下手、為什麼）：委託單的「固定事實」欄。卡片內容可以重寫、加深。
   - 【深層選項】的 key（例：`consort`、`self`）：玩家收集的獨語存成 `caseN:key`，改了 key 會讓舊存檔的收藏消失。選項的卡片與獨語內容可以重寫。
   - 委託單「必須保留的 id」列出的 id。
3. 其他卡片、場所、調查點的 id 可以改名或刪除，但回報要列出「刪掉或改名的 id」。
4. 原本的文字可以留用、改寫或刪除；字數目標以改寫後整份計算。
5. **時辰**暫時照委託單給的範圍。之後引擎改成「日數」（擴張計畫 M3）時，由工程側換算，寫手不用處理。
6. 日常篇（第一幕）與餘韻（第六幕）先寫在【開場】的前半與【結案】的後半；等日與地圖做好（M3），工程側會再拆成獨立的日常場景。寫的時候把這兩段寫得能單獨成立即可。

## 工程側驗收（寫手不用做）

```
py -3 -m site_src.yakushi_script --outline site_src/yakushi_story/caseN.txt
py -3 generate.py
YS_CASES=<案件數> node tools/yakushi_check/cases_check.js
（序章另外跑 ui_check.js）
```

新案件（case5）收錄時要登記：`site_src/yakushi_script.py` 的 `CASE_FILES`、`static_src/yakushi_core.js` 的 `CASE_ORDER`、`tools/yakushi_check/cases_check.js` 的案件清單，並把狀態改成「完成」。
