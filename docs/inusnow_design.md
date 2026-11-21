# イヌスノー（inusnow）遊戲設計

> 狀態：**設計定稿 v2（2026-11-20）**。第 1 階段完成（v2.82.0）、第 2 階段完成（v2.83.0）、第 3、4 階段完成（v2.85.0）、第 5 階段完成（v2.86.0，2026-11-21）＝PriTest 側完成；第 6 階段（RMD 移植準備）的規格寫在 §21。
> 中文名「狗雪」、日文名「イヌスノー」、英文 Inu Snow。前綴：JS `window.PriTestInusnow*`、i18n `inu_`、CSS `inu-`
> （不用 `is-`：會和全站共用的 `.is-active` 等狀態 class 撞名）。
> 先在 PriTest 以純前端試作，最終移植到 RMD。
> 所有數值都是**暫定**，試玩後再調整，集中放在 `static_src/inusnow_data.js`，不要寫死在程式裡。
> 規則核心（`inusnow_terrain.js`、`inusnow_phys.js`、`inusnow_core.js` 與之後新增的規則檔）不碰 DOM、不讀寫 localStorage，
> 只用 `+ − × ÷`、`Math.sqrt`、`Math.floor`、`Math.abs`、`Math.imul` 與比較（§11：之後移植成 Go，用輸入紀錄重算驗證）。

---

## A. 接續指南（下次從這裡開始）

### A.1 目前進度

| 階段 | 狀態 | 版本 |
|---|---|---|
| P1 單板大曲道（8 個真實雪場、物理、旗門、紀錄與幽靈、3D、操作） | **完成** | v2.82.0（2026-11-20） |
| P2 Slopestyle、CPU、Snowboard Cross、興奮度、溝痕、自由滑行、犬種 24 種；畫面特效與 UIUX 全面升級 | **完成**（G2 嗅覺捷徑延到 P3 開頭，§0.5） | v2.83.0（2026-11-21） |
| P3 G2 嗅覺捷徑（P2 留下）、競猜、教練模式、雪質天氣夜間、救難犬、世界盃、雪崩逃脫、每日雪況；首頁分頁（雪場／競猜／世界盃／今日雪況） | **完成**（實作差異見 §0.6） | v2.85.0（2026-11-21，和 P4 一起推送） |
| P4 即時同場（4 人平行大曲道、8 人 Slopestyle、房間接力、觀戰者單勝彩池）、雪橇犬接力（單人）、精彩重播與分享片段；首頁「連線」分頁 | **完成**（實作差異見 §0.7） | v2.85.0（2026-11-21） |
| P5 成長、裝備、打蠟、解鎖、收集章、主人好感、主場、換裝、公園編輯器、季節、溫泉美食、雙板；首頁「犬舍」「商店」分頁 | **完成**（實作差異見 §0.8） | v2.86.0（2026-11-21） |
| P6 RMD 移植準備 | 未開始：規格見 §21 | |

### A.2 下一步的做法

1. 讀本文件 §A、§3（物理的實際規則）、§15（檔案與介面），以及要做的那一階段的規格（§17～§21）。
2. 依專案慣例，先寫該階段的實作計畫 `docs/superpowers/plans/<日期>-inusnow-phase<N>.md`
   （格式比照 `2026-11-20-inusnow-phase1.md`：Goal／Architecture／Global Constraints／檔案結構／介面／Task／自我檢查），寫完直接推送 private main。
3. 依計畫實作；每個 Task 結束跑 §A.3 的驗證。
4. 規格和實作不同時，**先改本文件再改程式**，並在 §0 決定記錄或該節註明日期與理由。
5. 階段完成時：更新 §A.1、遞增 `site_src/version.py` 的 minor、`git push private main`（不要碰 `origin`）。

### A.3 驗證指令

```bash
py -3 generate.py
node --check static_src/inusnow_*.js
node tools/inusnow_check/core_check.js            # 規則（Node）：確定性掃描、地形、物理、旗門、重播、8 個雪場 × 2 趟完賽；P2：附加物、興奮度、CPU、溝痕、Slopestyle、Cross、自由滑行；P3（p3_check.js）：雪況、嗅覺捷徑、競猜、教練、救難犬、雪崩、世界盃、每日雪況
py -3 -m http.server 8975 --directory dist
node tools/inusnow_check/ui_check.js              # 畫面（Playwright）：手機／桌機完賽、存檔與幽靈、2 趟、重播、拖曳、8 個雪場；P2：4 種賽事、HUD 按鈕、自由滑行
node tools/inusnow_check/ui_p3_check.js           # 畫面（P3）：分頁、雪況設定、教練指令、濃霧箭頭、嗅覺量表、救難犬、雪崩、競猜（買票→觀戰→結算）、世界盃第 1 站、今日挑戰
node tools/inusnow_check/ui_p4_check.js           # 畫面（P4）：單人接力、精彩重播；3 個瀏覽器的房間（假 Firebase）：建房→加入→觀戰下注→同時出發→名次一致→派彩
node tools/inusnow_check/ui_p5_check.js           # 畫面（P5，日期固定 1 月）：雪場鎖、犬舍、商店、雙板比賽的獎勵與 /ski 紀錄、spec 幽靈、溫泉美食、公園編輯器
node tools/inusnow_data/add_events.js             # （改選段規則時）Slopestyle／Cross 的雪道選段，離線、可重複執行
py -3 tools/split_css.py --check
```

- `ui_check.js` 從 `tools/midnight_check/node_modules` 借用 playwright；如果找不到，在 `tools/midnight_check` 執行 `npm ci`。
- 頁面在「付款」分頁，Playwright 開頁前要 `addInitScript` 寫入 `localStorage["pritest-pay-unlocked"]="1"`（CLAUDE.md §4.3.1）。
- 觸發按鈕一律用 `dispatchEvent`（CLAUDE.md §4.6）；比賽可用 `window.PriTestInusnowApp._debug` 的 `autopilot(true)`、`speedUp(k)`、`start(resort, opts)`、`state()`。
- 新增規則時，在 `core_check.js` 加上對應檢查；**改了規格就同步改期望值**（CLAUDE.md §4.7）。

### A.4 重新產生雪場資料

```bash
py -3 tools/inusnow_data/fetch.py --all          # 8 個雪場；快取在 tools/inusnow_data/cache/（不提交）
py -3 tools/inusnow_data/fetch.py --fallback appi # 替補雪場
```

改 `fetch.py` 的選段規則或新增事件（Slopestyle、Cross）後要重新產生並提交 JSON。重新產生會改變旗門與紀錄的前提，**舊的最佳紀錄與分享碼會失效**（§13 的 `dataVer` 處理）。

### A.5 第 1 階段留下的已知問題（試玩後處理）

| # | 問題 | 備註 |
|---|---|---|
| K1 | 自動駕駛跑一趟 54～119 秒，比真實大曲道慢 | 物理數值與自動駕駛都暫定；玩家手感優先，試玩後調 `PHYS` |
| K2 | 狗的模型是基本形狀組合，沒有動作 | P2 已加上抓板、咬尾、吠叫、甩雪、摔倒、興奮的姿勢，耳朵與尾巴隨速度擺動（2026-11-21） |
| K3 | 陀螺儀操作只在桌機模擬測過，沒有實機測試 | 實機（iOS／Android）試玩時確認方向與靈敏度 |
| K4 | 札幌手稻的格網範圍小，樹林稀疏；遠景 40 m 網格的山稜比較粗 | 畫面品質，非規則 |
| K5 | `dogMods` 的 `push`（力量）與 `cld`（耐寒）目前沒有作用 | `push` 在 P2 興奮度、`cld` 在 P3 天氣接上 |
| K6 | 選手不會轉體落地判定「轉體不是 180° 倍數」——實作只看板子與速度方向的夾角（反腳滑行允許） | 結果等價：轉 180° 倍數時夾角自然接近 0°；規則以 §3.3 的實作為準 |

---

## 0. 決定記錄

| # | 項目 | 決定 | 日期 |
|---|---|---|---|
| D1 | 選手 | **狗在滑雪**（延續賽狗賽狗的世界觀，但資料與程式獨立，不讀 saigo 的檔案） | 2026-11-20 |
| D2 | 名稱 | 日文「イヌスノー」、中文「狗雪」 | 2026-11-20 |
| D3 | 參加方式 | **自己即時操作滑行**；保留「教練模式」（賽前調整、比賽中下指令、自動模擬）作為觀戰與競猜用 | 2026-11-20 |
| D4 | 第一版賽事 | **大曲道（Giant Slalom）＋ Slopestyle**；Snowboard Cross 放第 2 階段 | 2026-11-20 |
| D5 | 雪具 | **主要做單板**；之後補上雙板，兩種都能選（P5） | 2026-11-20 |
| D6 | 雪道資料 | **OSM＋國土地理院標高**，建置時轉成 JSON；可參照各雪場公開的雪道指南確認事實（§2.4） | 2026-11-20 |
| D7 | 名稱使用 | 雪場與雪道用**真名**，標示資料出處；不用 logo 與官方圖。**RMD 正式上架前再確認一次** | 2026-11-20 |
| D8 | 雪場數量 | 第一批 **8 個** | 2026-11-20 |
| D9 | 多人 | **非同步幽靈賽＋即時同場都做** | 2026-11-20 |
| D10 | 競猜貨幣 | **只用遊戲內點數「狗幣」**，不能購買、不能換現金或 mapcoin。RMD 移植前先寫 ADR 確認 | 2026-11-20 |
| D11 | 成長要素 | 技術等級、裝備、打蠟、雪場解鎖、雪場收集章**全做** | 2026-11-20 |
| D12 | 手機操作 | **拖曳與陀螺儀都做**，預設拖曳 | 2026-11-20 |
| D13 | 雪質與天氣 | 隨機，也可以指定（單機設定與房主），比照 saigo | 2026-11-20 |
| D14 | 擬真程度 | **中間**：物理簡化但手感可靠，數值暫定，試玩後再調 | 2026-11-20 |
| D15 | 首頁分頁 | **付款**分頁（`page_shell(paid=True)`，見 CLAUDE.md §4.3.1） | 2026-11-20 |
| D16 | RMD 移植範圍 | 伺服器重跑輸入紀錄驗證、排行榜、競猜結算 | 2026-11-20 |

### 0.1 第二輪決定（2026-11-20）

| # | 項目 | 決定 |
|---|---|---|
| Q1 | 第一批 8 個雪場 | §2.2 的 8 個；OSM 資料不足的雪場用安比高原、妙高赤倉、富良野替補 |
| Q2 | 犬種與能力 | 第 1 階段 8 種、第 2 階段補到 24 種；能力 6 項（§5.1） |
| Q3 | 競猜貨幣 | 名稱定為**「狗幣」**；初始 1000，名次獎金與每日補到下限 300（數值暫定） |
| Q4 | 即時同場人數 | **大曲道 4 人並排**、Slopestyle 與觀戰 8 人 |

### 0.2 §14 提案的採用（2026-11-20）

| 採用 | 不採用 |
|---|---|
| G1～G5（滑行本身全部）、S1～S5（狗的特色全部）、M1、M2、M3、M5、M6、M7、B1、B2、B5、R1～R5 | M4 Big Air 快速賽、B3 夢幻隊伍、B4 挑戰書、R6 纜車上的小遊戲 |

### 0.3 實作中確定的變更（2026-11-20，第 1 階段）

| 項目 | 原設計 | 實作 | 理由 |
|---|---|---|---|
| 格網間距 | 8 m | **10 m**；雪道 150 m 外改 40 m 粗格網 | 8 m 時單一雪場 742 KB，8 個會超過 4 MB 上限；現在合計約 1.5 MB |
| 格網原點 | 西南角 | **西北角**（x 往東、z 往南都 ≥ 0） | 格網列順序就是 z 增加的方向 |
| 大曲道選段 | 從雪道頂端截 1600 m | **找落差最大、坡度連續的一段**（§2.2） | 有些雪道起點平坦或終點上坡，會停住 |
| 出發初速 | 3 m/s | **6 m/s** | 從出發門蹬出去；平緩起點不會停住 |
| 完美旗門 | 加速持續 1 秒 | **通過當下速度 ×1.03** | 效果相近，規則單純 |
| 刻滑損失 | 0.012 | **0.002** | 0.012 時連續轉彎每秒少 17% 速度，平緩路段會停住 |

### 0.5 實作中確定的變更（2026-11-21，第 2 階段）

| 項目 | 原設計 | 實作 | 理由 |
|---|---|---|---|
| 附加物的法線 | 中央差分（±0.25 m） | **解析梯度**（各形狀對 u、w 的偏微分，`gradOf`） | 中央差分跨過跳台唇口的落差時會算出近乎垂直的法線，速度在唇口歸零 |
| Slopestyle 的轉體速度 | `spinRate` | **×3.0**（`SLOPE.spinMul`，只在 Slopestyle） | 原速度在 L 跳台的滯空時間內只轉得到約 180°；大曲道不受影響 |
| CPU 的 aggr | 0.30＋0.06·等級、風格 ±0.08、變動 ±0.08、失誤 −0.25 | **0.16＋0.05·等級**、風格 ±0.05、變動 ±0.05、失誤 −0.2、上限 0.5 | 自動駕駛在 aggr ≥ 0.6 容易漏門 |
| 比賽模式的大曲道 seed | `hash(日期時間＋雪場)` | 依序試 8 個 seed，取慢速自動駕駛（aggr 0.2）能完賽的第一個（`pickGsSeed`） | 有些 seed 在平緩段排出大彎，全部 CPU 都會停住 |
| G1 溝痕的範圍 | 比賽模式＋2 趟制的第 2 趟 | **只在比賽模式** | 練習模式的紀錄與第 1 階段的最佳紀錄、幽靈、分享碼保持可以比較 |
| 溝痕「往溝中心側推」 | 往溝中心 | 往**溝的方向**修正速度（1 m 格的中心沒有意義） | 效果同樣是「被帶偏」 |
| 興奮度的落地加分 | 每次乾淨落地 | 滯空 ≥ 20 步（1/3 秒）的落地才算 | 地形起伏的小彈跳每秒會觸發好幾次 |
| Cross 的選段 | 80 m 區間坡度 ≥ 3° | **≥ 5°，且 30 m 內方向變化 ≤ 60°**（沒有急彎） | 3° 與髮夾彎會讓選手停住 |
| Cross 的跳台 | M 或 L | **S 或 M**，橫跨整個雪道；跳台與波浪只放在前 30 m～後 15 m 每 5 m 坡度 ≥ 0.08、沒有急彎的地方 | L 跳台在低速時像一面牆 |
| Cross 的護牆彎 | 直線雪道時中心線往內偏 6 m | 不偏移，只交錯放在左右 | 中心線偏移會讓旗門以外的判定變複雜；效果差不多 |
| 終點線 | 越過終點的橫線 | 再加上「沿雪道的距離 > 終點 − 30 m」 | 彎曲的雪道會在起點附近就越過終點橫線的延長線 |
| Slopestyle 的公園雪道 | 名稱含パーク優先 | 公園雪道也要 ≥ 450 m | 八方的 HAPPO PARKS 只有 300 m，排不下 6 個地形 |
| Slopestyle 的趟數 | 2 趟取高分 | 練習：1 趟或 2 趟取高分；**比賽模式 1 趟** | 比賽模式的 CPU 只模擬 1 趟 |
| Slopestyle 的 CPU | 50-50 或板滑 | 只做 50-50（直直上桿） | 板滑要在空中轉 90° 再上桿，AI 太容易失敗 |
| Cross | 練習與比賽 | 一律 6 隻、每場 seed 不同；成績畫面不提供重播 | P4 的精彩重播再做 |
| 自由滑行的纜車 | 纜車的首尾 | 只用格網範圍內的點（最低＝山腳站、最高＝山頂站） | 有些纜車（例：苗場 ドラゴンドラ）延伸到格網外 |
| 雪道章 | 所有雪道 | 長度 ≥ 150 m 的雪道 | 幾十公尺的連絡道一下就拿到 |
| 興奮度與練習模式 | 所有模式 | 大曲道**練習模式不能發動**（量表照樣累積，骨頭鍵隱藏） | 和溝痕同樣的理由：練習紀錄與第 1 階段可以比較 |
| 自由滑行的出發點 | 隨機一座纜車 | 設定畫面選出發纜車（預設第 1 座） | 想去的區域可以直接選 |
| 小地圖的骨頭 | 已拿的骨頭 | 沒拿的橘色、已拿的灰色 | 找下一個骨頭比較方便 |
| 溝痕的光柵化 | 半徑 0.4 m | 1 m 格，只記軌跡經過的那一格 | 1 m 格時半徑 0.4 m 幾乎就是同一格 |
| Cross CPU 的路線 | 依名次選內外線 | 每隻固定一條偏好的線（seed）＋超車時偏 2 m | 簡化；名次變化仍來自超車與碰撞 |
| **G2 嗅覺捷徑** | P2 | **延到 P3 開頭**（尚未實作） | 樹林中的捷徑路線與腳印標示需要另外設計路徑產生，這次先完成其他項目 |

### 0.6 實作中確定的變更（2026-11-21，第 3 階段）

| 項目 | 原設計 | 實作 | 理由 |
|---|---|---|---|
| 賠率的模擬次數 | 100 次 | **40 次**（`BET.oddsSims`），出賽表畫面分批計算並顯示進度 | 大曲道 1 次＝8 隻 × 2 趟，100 次在手機上要等十幾秒 |
| 雪況的預設 | 隨機 | 設定畫面「雪況」：**標準（預設）**／隨機／指定；練習模式的最佳紀錄、幽靈只在標準雪況記錄 | 第 1、2 階段的紀錄與分享碼保持可以比較 |
| 救難犬的挖掘 | 3 m 內停下（< 1 m/s）按住 2 秒 | 8 m 內按住挖掘鍵＝煞停；4 m 內、速度 < 1 m/s 時累積 2 秒 | 坡上很難剛好停在 3 m 內 |
| 救難犬的雪崩區 | 雪道外 200×200 m | 從某條雪道旁沿最陡下坡畫出約 250 m 的路線，被埋者在路線兩側 ±25 m；路線 ±40 m 的樹被沖走 | 隨機方塊常落在平地或山脊外，滑不進去 |
| B2 練習滑行 | 可看重播 | 顯示練習的時間（大曲道）或分數（Slopestyle）；Cross 沒有練習 | 先把出賽表的資訊做齊；重播在 P4 精彩重播一起做 |
| B5 即時勝率 | 所有賽事 | 大曲道、Cross 即時；Slopestyle 顯示賽前勝率 | Slopestyle 的分數在落地才確定，用剩餘距離估計沒有意義 |
| 觀戰的大曲道 | 2 趟 | 只播第 2 趟（決勝），勝率估計＝第 1 趟時間＋第 2 趟估計 | 觀看時間減半 |
| 競猜的比賽 | 未定 | 每 2 小時（日本時間）3 場，seed＝`hash("betslot|日期|時段|n")`；按「出發」時就結算，觀戰只是播放；結算過的比賽可以再看、不能再買 | 同一場比賽的結果是固定的，不能看完再買 |
| 世界盃的大曲道站 | 未定 | 比賽模式 1 趟（23 隻 CPU） | 和比賽模式相同的流程 |
| 世界盃的 Cross 站 | 4 組各 6 隻 | 決賽組＝玩家＋積分最高的 5 隻 CPU（親自滑）；其他 18 隻分 3 組模擬，名次 7～24 依各組名次再依時間 | U3 的簡化 |
| 每日挑戰的旗門 | `hash("dailygs|日期")` | `pickGsSeed(…, "daily|日期", 柴犬)` | 避開讓自動駕駛停住的旗門配置；用固定犬種讓所有人同一組 |
| 教練模式的狗 | 未定 | 用 CPU 的 AI（等級 3、標準風格）；Slopestyle 的目標難度選 360／540／720／1080 | P5 有技術等級後再接上 |
| 雪崩逃脫的雪道 | 未定 | 該雪場的大曲道雪道；滑到終點＝逃脫（+500 分） | 長度與落差最適合 |
| 自由滑行的嗅覺捷徑 | 1～2 條 | 每個雪場 6 條（隨機的長雪道），捷徑通道內原本的樹清掉 | 整個雪場範圍大，1～2 條很難遇到 |

- 2026-11-21 QA 後追加：教練的「衝！」改由比賽物件依 `opts.cmds` 的步數套用（`Core.applyDash`），重播一致；教練的興奮度時機只留「直線段（＝自動）／最後 200 m」；
  教練模式只在大曲道、Slopestyle；過了時段還沒出發的票自動退款；未完賽的選手不算進複勝、三連；世界盃的大曲道站用 `pickGsSeed("cup|季|站")`、其他組的 Cross 用同一雪況。
  世界盃中途離開不記成績（可以重來），救難犬、雪崩、Cross 的最佳成績不分雪況，都是刻意的。

### 0.7 實作中確定的變更（2026-11-21，第 4 階段）

| 項目 | 原設計 | 實作 | 理由 |
|---|---|---|---|
| 房間的賽事 | 平行大曲道（4 人）；Slopestyle 與觀戰 8 人 | 平行大曲道（≤ 4）、Slopestyle（≤ 8，各自滑、互不碰撞）、接力（每人一棒，空棒由 CPU 隊友跑）；Cross 不開放 | Cross 有碰撞，各裝置用外插位置算碰撞會不一致 |
| 出發 | 依 `startAt` 同時出發 | 房主「發佈出賽表」（`status: card`，觀戰者下注）→「出發」才寫 `startAt`（＋5 秒） | 給觀戰者下注的時間（比照 saigo） |
| 房間競猜 | §18.1 的票種 | 觀戰者只押單勝，彩池制（總額 × 80% 依押中金額分配）；房間狗幣 `bal/<pid>` 初始 1000 | 有真人選手時無法用模擬算固定賠率 |
| 結算 | 重算一致後派彩 | 每台裝置用完整紀錄重算（`Room.recompute`）排名；派彩由各自的裝置寫入自己的房間狗幣（`localStorage` 記號防止重複） | 不需要伺服器 |
| 平行大曲道的旗門 | 側向偏移 × 賽道寬／雪道寬 | 同上，另外旗門寬＝賽道寬 × 0.6（`ROOM.gateW`），`gate.w` 只在賽道模式出現 | 原本 8 m 寬的旗門會跨進隔壁賽道 |
| 第 2 趟 | 換賽道、合計 | 房主在成績畫面按「下一趟」：同一個 seed、賽道 1↔4、2↔3，出賽表帶第 1 趟時間（`prev`） | |
| 接力（房間） | 下一棒在上一棒完成時出發 | 每台裝置依序處理：空棒直接模擬；輪到某人時他出發，其他人看他的紀錄（收到第一段時開始計時） | 不需要時鐘同步 |
| 接力的失格 | 未定 | 失格／未完賽的棒＝已滑時間＋30 秒（`RELAY.dsqPenalty`） | 一棒失格整隊就沒成績太嚴 |
| 接力（單人） | 其他棒由 CPU | 設定畫面選自己跑第幾棒，隊友與對手 3 隊 CPU 都由 seed 決定 | |
| 精彩重播的分享 | 分享碼＋片段 | 只有大曲道練習（標準雪況）可以分享片段；匯入含片段的分享碼會直接播放那一段 | 其他賽事沒有分享碼 |
| 精彩片段 | 4 種 | 最快 10 秒（每 6 步取樣）、最大的一跳（滯空 ≥ 20 步、離地 ≥ 1 m）、最高分技巧（前 2.5 秒～後 1 秒）、Cross 最後一次超車；跳躍與技巧以 0.5 倍速播放 | |
| 連線分頁的測試 | Firebase emulator | `ui_p4_check.js` 用 Node 端的假 Firebase（`window.PriTestInusnowFakeGS`，比照 zombie） | 不用另外啟動 emulator |
| 斷線（結算） | 3 秒沒有新紀錄 | 畫面上的「⚠」：紀錄落後伺服器時鐘 3 秒；結算時的未完賽：牆上時鐘 **10 秒**沒有收到新的一段（`ROOM.dnfSec`，從出發時起算；接力的棒主一直沒出發也一樣） | 載入較慢、切到背景的人不會在別人那邊被提早判 DNF，各裝置的結果才一致 |
| 換房主 | 比賽中不換 | 房主連續 3 秒不在線就由最早加入的人接手（比賽中也一樣，只換 host） | 比賽中房主離開時沒人能回大廳；剛加入時資料分批到，房主會暫時看起來不在線 |
| 房間比賽的暫停 | 未定 | 不能暫停（隱藏暫停鍵、☰ 不會自動暫停） | 暫停會被別人判斷線 |
| 彩池沒人押中 | 未定 | 沒人押中冠軍（含全員未完賽）＝全額退還；出賽表發佈後沒有出發的注不退 | |
| 換場 | 未定 | 紀錄與完成寫到「自己那一場」的路徑；結算用自己那一場的紀錄與下注快照 | 房主提早按「下一趟」時舊場紀錄不會混進新場 |
| 平行大曲道的 CPU 路線 | — | CPU、自動駕駛的瞄準點也用賽道的旗門寬（`gate.w`） | 用 8 m 會瞄到旗門外，部分雪場的賽道幾乎跑不完 |

- 已知限制（P6 處理）：房間狗幣與下注任何客戶端都能寫（沒有帳號）；過期退款時，玩家可以先在別的瀏覽器看結果再決定要不要出發（狗幣只是遊戲內點數）。

### 0.8 實作中確定的變更（2026-11-21，第 5 階段）

| 項目 | 原設計 | 實作 | 理由 |
|---|---|---|---|
| 等級的單位 | 選手一個等級 | **每隻狗（犬種）各自**的等級、經驗、能力點、好感、疲勞（`save.dogs[犬種]`）；`totalExp` 是全部的合計（解鎖用） | 能力點本來就依犬種分開（§20.1） |
| 紀錄與裝備 | 未定 | 有效選手（能力點、主場、疲勞、美食、裝備、打蠟、好感）寫成規格字串 `spec`，存進最佳紀錄；幽靈與重播用它還原；分享碼加上 `|d:<spec>` | 成長後的狗和犬種本身的數值不同，不存下來重播會對不上 |
| 標準裝備 | 雪板 6 種 | 再加一個「標準板」（沒有效果，一開始就有）、固定器／雪鏡／雪衣的第 1 種也免費 | 沒買裝備的選手和第 4 階段完全相同 |
| 雙板的反腳 | 速度在板子後方超過 60°＝摔倒 | 地面上水平速度 > 3 m/s、板頭與速度夾角 > 120°（cos < −0.5）＝摔倒 | 「後方超過 60°」＝與後方夾角 < 60° |
| 雙板的雪板長度 | 3 種長度 | 長度效果同雪板（短：轉向 +6%／阻力 +3%；長相反），再乘上 §20.10 的雙板共通差異；固定器照樣有效 | |
| 打蠟 | 每場消耗 1 個 | 在商店「使用」一種蠟；有庫存時每場（自由滑行除外）消耗 1 個 | |
| 解鎖的經驗條件 | 累積經驗 | 每多開放 1 個需要累積經驗 150（`UNLOCK.exp`）；前 3 名條件只算在已開放雪場的比賽模式 | |
| 雪場鎖的範圍 | 未定 | 只擋首頁的雪場清單；世界盃、今日挑戰、競猜、房間的雪場不受限制 | 那些是被指定的場地 |
| 溫泉 | 未定價 | 20 狗幣（野沢、蔵王、白馬八方） | |
| 疲勞 | 連續 5 場 | 同一天（JST）第 6 場起全能力 −3；溫泉或隔天清除 | |
| 夢之雪 | 雪面淡藍、只有晴天 | 5～11 月：全部雪場開放、「隨機」雪況的天氣固定晴天、地面材質帶淡藍色 | |
| 公園編輯器的計分 | 本機最佳 | 每個雪場存一個自訂公園（`save.parks[雪場]`），改動地形時最佳分數歸零；自訂公園不寫一般 Slopestyle 紀錄與幽靈 | |
| 主場犬種限定的收集章 | 特別圖案 | 稱號（集滿雪道章）用主場犬種拿到時是特別版（綠框） | |
| 夢之雪的天氣 | 只有晴 | 在 `Env.conditions` 處理（月份 5～11 且沒有指定天氣時固定晴天、沒有天候變化），所以隨機雪況、今日雪況、競猜、世界盃、房間都一樣；設定畫面「指定」的天氣照玩家的選擇 | |
| 好感度與教練 | 指令效果 ×(1＋好感/200) | 「衝！」的持續時間（大曲道、Slopestyle）與大曲道「穩住！」的 aggr 下降幅度乘倍率；Slopestyle 的「穩住！」（目標轉體少 180°）不乘 | 轉體只能以 180° 為單位 |
| 房間比賽與成長 | 未定 | 房間比賽用犬種本身的數值（大家公平）；有經驗，但不消耗蠟與美食、不算疲勞；觀戰者沒有獎勵 | |
| 名次經驗 | 比賽模式名次 | 大曲道、Slopestyle 只算比賽模式（教練模式不算）；Cross 一律有名次所以都算 | |

### 0.9 大曲道的追加雪道（2026-11-21，RMD 移植時；使用者要求「補上多 20 道雪道」）

| 項目 | 決定 | 理由 |
|---|---|---|
| 追加的範圍 | **大曲道**再多 20 條雪道（§2.5）；Slopestyle、Cross 仍是每個雪場 1 條 | 大曲道的雪道條件明確（§2.2），可以離線從已提交的雪場資料選出，不用重新抓 OSM |
| 分配 | 8 個雪場平均分，每個最多 4 條；蔵王 0 條 | 蔵王的 OSM 雪道是很短的片段或含平坦區段，沒有符合 §2.2 的；不放寬條件 |
| 紀錄 | 鍵加上 `@<雪道 id>`（主大曲道不加） | 舊紀錄、分享碼、幽靈不受影響 |
| 每日挑戰、世界盃、房間、救難犬、競猜 | 仍用主大曲道 | 指定的場地；全員同一條才比得了 |
| 解鎖 | 雪場開放後所有雪道都能選 | |

### 0.4 待確認事項（下次開工前可問；沒有回答就用「預設」）

| # | 項目 | 預設 | 影響階段 |
|---|---|---|---|
| U1 | 第 1 階段的手感（速度、轉向、靈敏度） | 照目前數值；試玩意見再調 `PHYS` | P2 開工前 |
| U2 | P2 的 Slopestyle 要不要計時限制 | 150 秒上限、不計時 | P2 |
| U3 | Snowboard Cross 的賽制 | 第 2 階段只做 1 組 6 隻的決賽；淘汰賽（4 隻一組晉級）放 P3 世界盃 | P2／P3 |
| U4 | 競猜賠率的還原率 | 80%（比照 saigo 的感覺） | P3 |
| U5 | 狗幣的每日補充 | JST 日期變更時，低於 300 就補到 300 | P3 |
| U6 | 即時同場的房間是否要密碼 | 不用（房間碼即可，比照 saigo） | P4 |
| U7 | 雙板的開放方式 | 一開始就能選；裝備另外買 | P5 |

---

## 1. 核心循環

```
選雪場 → 選賽事（大曲道／Slopestyle／Cross）→ 自己滑一趟（輸入紀錄＝幽靈）
   ↑                                                      ↓
   └── 技術等級、裝備、打蠟、新雪場、收集章 ← 名次、狗幣 ← 競猜其他選手的比賽
```

## 2. 雪場與雪道資料

### 2.1 資料來源與授權

| 來源 | 用途 | 授權與標示 |
|---|---|---|
| OpenStreetMap（Overpass API，`piste:type=downhill`、`aerialway=*`） | 雪道路線、難度、名稱、纜車 | ODbL：標示「© OpenStreetMap contributors」；轉換後的 JSON 屬於衍生資料庫，同樣以 ODbL 提供（`static_src/inusnow/data/LICENSE.txt`） |
| 國土地理院 標高タイル（DEM5A z15 優先，缺值用 DEM10B z14） | 地形高度 | 標示「出典：国土地理院 標高タイル」 |
| 各雪場公開的ゲレンデマップ | 只用來**確認事實**：雪道名稱、難度、公園位置 | 圖片有著作權：**不描圖、不放進 repo、不顯示**；修正記在各雪場 JSON 的 `notes`（§2.4） |

- 下載與轉換只在建置工具 `tools/inusnow_data/fetch.py` 執行；PriTest 執行時不連任何外部 API。
- 請求帶通用 User-Agent `PriTest-build-tool/1.0`，不含個人資訊；Overpass 查詢間隔 ≥ 5 秒，標高圖每張間隔 ≥ 0.2 秒。
- 雪場清單（關於）與每場比賽的載入畫面都顯示兩個出處。

### 2.2 第一批 8 個雪場與大曲道

`tools/inusnow_data/resorts.py` 定義範圍（bbox）、名稱、候選雪道名稱；替補為安比高原、妙高赤倉、富良野（`FALLBACKS`）。

大曲道選段（`fetch.py`）：
1. 同名、首尾相接（< 20 m）的 OSM 線段串成一條；方向一律由高往低。
2. 難度 `intermediate` 或 `advanced`（都沒有才放寬到 `expert`）。
3. 每條候選雪道以 10 m 重新取樣，找**落差最大的一段**：長度 600～1300 m、落差 ≥ 150 m、起點 60 m 內平均坡度 ≥ 6°、任何 80 m 區間平均坡度 ≥ 2.5°。
4. `resorts.py` 的候選名稱優先，其次比落差。選出的區段另存成一條雪道 `<原id>gs`。

2026-11-20 選出的大曲道：

| id | 雪場 | 雪道 | 長 | 落差 | 標高資料 |
|---|---|---|---|---|---|
| `happo` | 白馬八方尾根（長野） | オリンピックコースI（高級） | 940 m | 301 m | DEM5A |
| `yakebitai` | 志賀高原 燒額山（長野） | 第2エキスパートコース（高級） | 679 m | 230 m | DEM5A |
| `teine` | 札幌手稻（北海道） | （札幌オリンピック）女子大回転（高級） | 1139 m | 357 m | DEM5A |
| `hirafu` | Niseko Grand Hirafu（北海道） | センターコース（中級） | 820 m | 171 m | DEM10B |
| `zao` | 蔵王溫泉（山形） | 黒姫スーパージャイアントコース（中級） | 1190 m | 248 m | DEM5A |
| `nozawa` | 野沢溫泉（長野） | シュナイダーコース（高級） | 660 m | 288 m | DEM5A |
| `naeba` | 苗場（新潟） | 男子リーゼン（高級） | 760 m | 324 m | DEM5A |
| `rusutsu` | Rusutsu（北海道） | イゾラグランドコース（中級） | 1299 m | 297 m | DEM10B |

Slopestyle 與 Cross 的選段規則見 §17.1、§17.4（P2 時在 `fetch.py` 加上，寫進 `events.slope`、`events.cross`）。

### 2.3 資料格式（每個雪場一個 JSON）

```
static_src/inusnow/data/<id>.json
{
  v: 1, id, name: {ja, zh, en}, pref: {ja, zh, en}, attribution: [2 筆],
  origin: {lat, lon},             // 西北角；x＝往東、z＝往南（公尺），兩者都 ≥ 0
  grid: {w, h, cell: 10, base, scale: 0.1, enc: "pred2d-int16le-deflate-base64", data: "..."},
  pistes: [{id, osm: [wayId...], name: {ja, zh?, en?}, diff, width, len, drop, pts: [[x, z], ...]}],
  areas: [{osm, diff, pts}],      // 面狀雪道（目前只當資料保留）
  lifts: [{name, pts}],           // 纜車（景觀；P2 自由滑行用來上山）
  events: {gs: {piste}},          // P2 加上 slope、cross
  notes: ""
}
static_src/inusnow/data/index.json   // 雪場清單用：{v, resorts: [{id, name, pref, gs: {piste, name, diff, len, drop, width}, kb}]}
```

- 高度：`q＝round((h−base)÷scale)`；存 `q − (左＋上−左上)` 的二維預測誤差（第一列只用左、第一行只用上），Int16LE、deflate（zlib 格式）、base64。
  瀏覽器用 `DecompressionStream("deflate")`，Node 用 `zlib.inflateSync`。
- 格網只涵蓋所有雪道外擴 150 m 的範圍；雪道 150 m 內原精度，外面為 40 m 粗格網的雙線性內插（背景用）。
- 遊戲載入地形時做 `PHYS.blurPasses`（2）次 3×3 平均模糊（壓雪後的平順坡面）。
- 雪道寬度依難度預設（novice 45、easy 40、intermediate 35、advanced 30、expert／freeride 25 m）。
- 座標轉換（只在建置工具）：`x＝(lon−lon0)×111320×cos(lat0)`、`z＝(lat0−lat)×110540`。

### 2.4 雪道指南的使用規則

- 只確認事實，不複製表現：不描圖、不截圖、不把圖片放進 repo。
- 用途：補 OSM 缺的雪道名稱、確認難度、確認公園與比賽用雪道。
- 修正寫進該雪場 JSON 的 `notes`（由 `resorts.py` 的 `notes` 帶入），例如「依 2026 年雪道指南確認：第 3 ゲレンデ的公園位置」。

### 2.5 大曲道的追加雪道（2026-11-21）

`tools/inusnow_data/add_courses.js`（不連網，可重複執行）：
1. 候選＝主大曲道以外、難度 `intermediate`～`expert`、寬 ≥ 20 m 的雪道；OSM 的向是登坡的也試反向；和主大曲道同一條雪道時只取離主大曲道區段 30 m 以上的部分。
2. 每條候選依 §2.2 的條件找**落差最大的一段**（長 600～1300 m、落差 ≥ 150 m、起點 60 m 平均 ≥ 6°、任何 80 m 平均 ≥ 2.5°）。
3. 有名字的優先，其次落差；同名的只取一次。8 個雪場輪流各取 1 條，合計 20 條、每個雪場最多 4 條。
4. 每條用自動駕駛（aggr 0.5、柴犬）跑第 1、2 趟（旗門不同），兩趟都完賽且 30～180 秒才採用。
5. 存成雪道 `<原id>ga`～`gd`，寫進雪場 JSON 的 `events.gsAlt` 與 `index.json` 的 `courses`（同 `gs` 的欄位）。`add_events.js` 的候選不含這些雪道。

2026-11-21 選出的 20 條（長／落差）：
白馬八方尾根 リーゼンスラローム 1300／423、北尾根 739／306、兎平 740／256、パノラマ 693／231；
燒額山 オリンピック 770／263、YAKEBI Coast 1018／222、ダウンヒル 835／195；手稻 北かべ 790／355、シティビュークルーズ 1059／238；
Grand Hirafu ダイナミック 1300／387、見晴 1029／338、羊蹄サンセット 1129／325；
野沢 カンダハー東 889／302、カンダハー西 889／300、水無B 730／177；苗場 大斜面〜一般 1299／426、第３ゲレンデ 720／188；
Rusutsu イーストヴィヴァルディ 1299／297、イーストティーニュ 1299／279、ジャイアント 799／246。

畫面：設定畫面選大曲道時，雪道資訊上方列出可選的雪道（主大曲道＋追加的）；雪場清單的卡片標「大曲道另有 N 條雪道」。

## 3. 物理（單板；實作 `inusnow_phys.js`）

固定步長 1/60 秒。係數在 `inusnow_data.js` 的 `PHYS`（括號內為目前值）。

### 3.1 狀態

`{p: [x, y, z], v: [vx, vy, vz], h: [hx, hz], air, crouch: 0..1, edge: −1..1（畫面用）, yawAir（空中累計轉角，rad）, airSteps, fall（摔倒剩餘步數）, t, mods, boost}`

- `h` 是板頭方向的水平單位向量。往右轉（輸入 `s > 0`）：`h ← normalize(h + ω·dt·(−hz, hx))`。
- 地面高度：格網雙線性內插；法線：雙線性面的解析梯度 `(−∂h/∂x, 1, −∂h/∂z)` 正規化。

### 3.2 每一步（地面）

1. 摔倒中（`fall > 0`）：速度每步 ×0.94，不接受轉向。
2. 速度投影到坡面；加上重力切向分量 `g − (g·n)n`（g＝9.8）。
3. 轉向：`ω＝(s/8)·turnBase(2.4)·技巧 ÷ (1＋速度/turnSpeedRef(15)) ×(1 − crouchTurn(0.4)·crouch)`。
4. 板子在坡面上的方向 `b`；速度在板子後方時視為反腳滑行（`b` 反向，不算失誤）。
5. 速度拆成沿板分量與側向分量 `lat`。可消掉的側向速度 `cap＝gripAccel(16)·雪質抓地·平衡·dt`：
   - `lat ≤ cap`：**刻滑**，速度轉到板子方向，大小 ×(1 − carveLoss(0.002)·lat)。
   - `lat > cap`：**橫滑**，只消掉 `cap`，再減速 `skidDecel(7)·力量修正·dt·(1 − cap/lat)`；超出 1.2 m/s 時記 `skid` 事件。
6. 雪面摩擦：速度減 `μ·g·n_y·dt`。
7. 起跳（`j＝1`）：速度加 `n·vOllie(2.6)·勇氣`，進入空中，記 `ollie`。

### 3.3 空中與落地

- 空中：只有重力與空氣阻力；轉向輸入改成轉體：`ω＝(s/8)·spinRate(2.6)·技巧`，`yawAir` 累計。
- 每一步最後：空氣阻力 `v ×(1 − kAir(0.0085)·體型修正·(1 − crouchDrag(0.45)·crouch)·|v|·dt)`，移動。
- **離地**：移動後若高於地面超過 `takeoffGap`（0.12 m）就進入空中（記 `takeoff`）。
- **落地**（低於地面時）：`c＝|h·水平速度方向|`
  - `c ≥ landClean(0.866)·(2 − 平衡修正)` 或空中不到 6 步 → **乾淨**（`land`）
  - `c ≥ landSketchy(0.5)` → **不穩**（`sketchy`），速度 ×0.6
  - 否則 → **摔倒**（`fall`），速度 ×0.2，停 90 步（1.5 秒），板頭對齊速度方向
- 反腳落地允許，所以轉體 180° 的倍數自然乾淨落地；轉了 90° 左右就會摔倒。

### 3.4 犬種能力 → 乘數

`statMul(v)＝0.85＋0.3·v/100`（能力 1～100 → 0.85～1.15）。

| 能力 | 影響（`dogMods`） |
|---|---|
| 平衡 bal | 抓地 `grip`、落地 `land` |
| 力量 pow | 橫滑減速 `skid＝2−statMul`；`push`（P2 興奮度的加速） |
| 勇氣 brv | 起跳 `ollie` |
| 技巧 tec | 轉向 `turn`、轉體 `spin` |
| 體型 siz | 空氣阻力 `drag＝2−statMul`（大狗每單位質量阻力小） |
| 耐寒 cld | P3 天氣（§18.3） |

### 3.5 地形附加物（P2 起；跳台、鐵管、波浪、護牆）

為了保持確定性，跳台等地形**不改格網**，而是在高度上疊加解析的形狀函式（只用加減乘除）：

```
heightAt(x, z) = 格網高度 + Σ feature.offset(x, z)       // 只加總包圍盒內的附加物
normalAt(x, z) = 格網的解析梯度 ＋ Σ feature 的解析梯度（2026-11-21 起；見 §0.5）
```

附加物在自己的座標系（中心點、沿雪道單位向量 `t`、右側 `r`）中定義，`u`＝沿 `t` 的距離、`w`＝沿 `r` 的距離：

| 種類 | 形狀（offset） | 參數（暫定） |
|---|---|---|
| `kicker` 跳台 | `u∈[−L, 0]`：`H·((u+L)/L)²`；`|w| > W/2` 時在 1 m 內線性收到 0；`u > 0` 為 0（唇口之後直接掉回原坡面） | S：L 6、H 1.2、W 6；M：L 9、H 2.0、W 7；L：L 12、H 3.0、W 8 |
| `roller` 波浪 | `x＝u/(len/2)`，`|x| ≤ 1`：`A·(1−x²)²` | A 0.8～1.4、len 8～12 |
| `bank` 護牆 | 外側 `side·w > d0`：`B·min(1, (side·w−d0)/dw)²`，沿 `u` 兩端 4 m 收到 0 | B 2.5、d0＝雪道半寬−6、dw 5 |
| `rail`／`box` | 不改地形；是一條離地 0.6 m 的線段（見 §17.2 滑桿） | rail 長 8、寬 0.3；box 長 6、寬 0.6；前方附 2 m 長、0.6 m 高的上桿台（kicker 形狀） |

- 附加物清單由 seed 與雪道決定（§17），存在比賽物件 `run.feats`，傳給 `Terrain` 的包裝 `T.withFeatures(terrain, feats)`；物理一律透過這個包裝取高度與法線。
- 畫面用同一份清單產生網格（kicker、roller、bank 依 offset 函式取樣成 mesh，rail／box 用圓柱與方塊）。

### 3.6 輸入與紀錄

- 每步輸入：`{s: −8..8 轉向, c: 0/1 蹲低, j: 0/1 起跳, g: 0..6 抓板}`；P2 加上 `z: 0/1`（興奮度發動，§17.5）。
- 編碼：`code＝(s+8) + 17·(c + 2·(j + 2·g))`（< 476）；有 `z` 時再 +476（舊紀錄不受影響）。行程長度編碼成 `code36[.count36]` 以逗號連接。
- 同一份「雪場資料＋賽事參數＋seed＋紀錄」→ 每一步結果完全相同（Node 與瀏覽器實測一致）。

## 4. 賽事

### 4.1 大曲道（GS，P1 完成）

- 旗門每 25～30 m 一座（數量依長度，約 20～45 座），從起點 45 m 開始，距終點 ≥ 45 m 結束；左右交錯，第一座在哪一側由 seed 決定。
- 每座旗門是同色的兩根旗竿：**轉彎旗竿**（離中心線 雪道寬×10～28%，不超過 35%）與**外側旗竿**（再往外 8 m），紅藍交替。要從兩根中間通過。
- **漏門**（從轉彎旗竿內側或外側旗竿外面越過旗門線）＝失格。其他失格：離雪道邊緣超過 60 m、速度 < 0.5 m/s 持續 8 秒、超過 180 秒。
- 出發：距雪道起點 6 m，初速 6 m/s，3 秒倒數；終點線在雪道終點前 12 m，時間依越線比例補到步內（小數點以下兩位顯示）。
- 旗門 seed：`hash("inusnow|<雪場>|<雪道>")`（固定，紀錄才能比較）；第 2 趟用 seed＋1。
- **G4 完美旗門**：和轉彎旗竿距離 < 0.5 m 通過＝完美，當下速度 ×1.03；連續完美每次 +0.01，最多 ×1.06。普通通過讓連續數歸零。
- 1 趟或 2 趟合計。

### 4.2 Slopestyle（P2）→ §17.2

### 4.3 Snowboard Cross（P2）→ §17.4

### 4.4 平行大曲道（P4，即時同場）→ §19.2

## 5. 選手（狗）

### 5.1 犬種（P1：8 種；P2：24 種）

- 能力 6 項（1～100）見 §3.4；外觀參數 `look`：`ear`（0 立耳／1 垂耳）、`tail`（0 捲尾／1 直尾／2 短尾）、`snout`、`leg`、`body`、`size`、毛色 `c1`、`c2`。
- P1 的 8 種：柴犬、秋田犬、西伯利亞哈士奇、柯基、伯恩山犬、黃金獵犬、邊境牧羊犬、北海道犬。
- P2 追加 16 種（能力數值在實作計畫中定，總和約 330～390、各有長短）：
  甲斐犬、四國犬、紀州犬、日本狐狸犬（日本スピッツ）、聖伯納、德國牧羊犬、拉布拉多、薩摩耶、阿拉斯加雪橇犬、
  傑克羅素梗、臘腸犬、法國鬥牛犬、玩具貴賓、迷你雪納瑞、大白熊犬、台灣犬。
- P2 新增能力「嗅覺」？——**不新增**：嗅覺量表的累積速度用 `技巧` 與犬種清單 `nose`（0.8～1.3，只有外觀與嗅覺用）決定，能力仍維持 6 項。

### 5.2 CPU 選手（P2）

- 名冊 `D.CPU`：24 隻固定名字的 CPU 狗（犬種、名字 ja／zh／en、等級 1～5、風格「穩健／標準／衝刺／特技」）。
- CPU 和玩家用同一套物理；輸入由 AI 產生並存成紀錄（可重播、可當幽靈）。AI 的隨機性只來自 `makeRng(raceSeed＋cpu編號)`。
- 大曲道 AI：沿用 `Core.autopilot(run, aggr)`。`aggr＝0.30＋0.06·等級＋風格修正（穩健 −0.08、衝刺 +0.08）`，
  每座旗門抽一次 ±0.08 的變動；每座旗門有 `0.02·(6−等級)` 機率「失誤」（這座旗門 aggr −0.25）。
  反應延遲：輸入延遲 `6−等級` 步（用環形緩衝實作，確定性）。
- Slopestyle AI：見 §17.2；Cross AI：見 §17.4。

## 6. 雪質、天氣、時段（P3）→ §18.3

| 雪質 | μ | 抓地 | 備註 |
|---|---|---|---|
| 壓雪 groomed | 0.045 | 1.00 | 標準（P1 只用這個） |
| 粉雪 powder | 0.070 | 0.85 | 速度慢、摔倒只停 60 步 |
| 冰面 ice | 0.030 | 0.65 | 快但容易橫滑 |
| 春雪 spring | 0.080 | 0.90 | 3 月下旬以後的下午、晴天 |

## 7. 多人（D9）

- 非同步幽靈賽：P1 完成（自己的最佳紀錄、分享碼匯入）。
- 即時同場：P4（§19）。

## 8. 競猜（D10）→ §18.1

## 9. 成長（D11）→ §20.1

## 10. 畫面（P1 實作 `inusnow_3d.js`、`inusnow.js`）

- three.js r149（`static/vendor/three.min.js`，第一次進比賽才載入）；沒有 WebGL 時顯示載入失敗訊息。
- 地形：大曲道周圍 160 m 用 10 m 原解析度網格，整個雪場用 40 m 遠景網格（挖掉近景範圍）；雪道（光柵化遮罩）白、雪道外偏藍灰，加格點雜訊表現起伏。
- 景物：樹林（`InstancedMesh`，seed 決定，離大曲道 260 m 內、雪道外）、大曲道兩側每 30 m 的難度色標示桿、旗門（兩根旗竿＋小旗）、終點拱門、纜車（離地 10 m 的纜線＋每 120 m 一座塔）。
- 選手：程序生成的狗（身體、肚子、四肢、頭、吻部、耳、眼、雪鏡、尾巴）站在單板上；姿勢依法線傾斜、`edge` 側傾、`crouch` 壓低。幽靈為半透明。
- 鏡頭：追身（預設，後方 4.2 m、上方 1.7 m）、轉播（雪道旁每 140 m 一台）、空拍、第一人稱；HUD 右上切換並記住。
- 操作：
  - 拖曳：畫面任意位置按下後左右拖（60 px 滿格）＝轉向；往下拖 40 px＝蹲低；放開前 150 ms 內往上滑 30 px＝起跳。
  - 陀螺儀：左右傾斜（±25° 滿格）＝轉向；iOS 先按「出發」時呼叫 `DeviceOrientationEvent.requestPermission()`，拒絕就退回拖曳。
  - 鍵盤：← →（0.2 秒漸增到滿格）、↓ 蹲低、空白鍵或 ↑ 起跳。P2 起：Z／X／C／V＝抓板 1～4、B＝咬尾、N＝吠叫、Shift＝興奮度發動。
- 滿版畫面與「☰」導覽列比照射彈宇宙（`.inu-body`、`#inu-nav-toggle`）。
- 物理 60 步／秒固定，畫面依 `requestAnimationFrame` 內插；每幀最多補 40 步。

## 11. RMD 移植（D16）→ §21

- 規則核心只用 `+ − × ÷`、`sqrt`、`floor`、`abs`、`imul`，運算順序固定；`core_check.js` 以原始碼掃描確保沒有 `Math.sin/cos/tan/atan/pow/exp/log/random/hypot/cbrt`。
- Go 在 arm64 等平台可能把 `x*y + z` 合成 FMA，結果和 JS 不同：移植時每個乘法都包 `float64(...)` 強制捨入（Go 規格：明確轉型會阻止合成）。

## 12. 分階段（總表）

| 階段 | 內容 | 規格 |
|---|---|---|
| **P1** ✅ | 資料工具與 8 個雪場；單板物理；大曲道單人計時（旗門、失格、2 趟、G4 完美旗門）；紀錄、重播、幽靈、分享碼；拖曳／陀螺儀／鍵盤；3D；犬種 8 種；付款分頁 | §2～§4.1、§10 |
| **P2** | Slopestyle（跳台、滑桿、轉體、抓板、評審、S1 狗專屬技巧）；CPU 選手；Snowboard Cross；S2 興奮度；G1 溝痕；G2 嗅覺捷徑；M2 自由滑行；犬種 24 種 | §17 |
| **P3** | 競猜（票種、賠率、狗幣、B1 時間預測、B2 賽前資訊、B5 即時勝率）、教練模式；雪質、天氣、夜間、G3 新雪分佈、G5 天候變化；M1 救難犬；M3 世界盃；M5 雪崩逃脫；R1 每日雪況 | §18 |
| **P4** | 即時同場（Firebase 房間、4 人平行大曲道、觀戰與房間內競猜）；M6 雪橇犬接力；R5 精彩重播 | §19 |
| **P5** | 成長（等級、裝備、打蠟、解鎖、收集章）；S3 主人好感、S4 主場、S5 換裝；M7 公園編輯器；R2 真實季節；R3 溫泉與美食；雙板 | §20 |
| **P6** | RMD 移植準備：Go 對照表、驗證規格、排行榜與競猜結算 API、ADR；R4 到現場解鎖；R1 真實雪況 | §21 |

## 13. 存檔

- 鍵 `pritest-inusnow-save-v1`；讀寫一律 try/catch，壞檔或版本不同就重建（`Core.migrate`）。
- P1 的格式：

```
{
  v: 1,
  dog: {breed, name},
  best: {
    "<resort>/gs/<runNo>": {time, rec, breed, seed, piste, at},   // 每一趟（第 1 趟、第 2 趟的旗門不同）
    "<resort>/gs/total": {time, at}                               // 2 趟合計
  },
  settings: {control: "drag"|"tilt", camera: "chase"|"tv"|"air"|"pov", runs: 1|2, ghost: bool},
  ghostImport: {resort, piste, seed, runNo, breed, rec} | null     // 匯入的分享碼（同雪場、同趟時優先當幽靈）
}
```

- 分享碼：`inu1|<resort>|<piste>|<seed>|<runNo>|<breed>|<rec>`。
- P2 起追加欄位（`migrate` 補上預設值、不動舊資料）：`dataVer`（雪場資料版本；和目前不同時把 `best` 的 `rec` 視為無效、只保留時間）、
  `best["<resort>/slope"]`、`best["<resort>/cross"]`、`free: {<resort>: {bones: [id], spots: [id], stamps: [pisteId]}}`。
- P3 起：`coins`、`coinsDay`、`bets`（未結算的票）、`daily: {date, best}`、`season`（世界盃）。
- P5 起：`level`、`exp`、`points`、`statsAdd`、`gear`、`wax`、`unlocked`、`aff`、`cosmetics`、`titles`。
- 2026-11-21（§2.5）：`settings.course[<雪場>]`＝選的大曲道（0＝主大曲道）；追加雪道的紀錄鍵是 `<雪場>@<雪道>/gs/<runNo>`、`…/gs/total`、`<雪場>@<雪道>/gsrace`。

## 14. 增加遊戲性的提案（2026-11-20；採用與否見 §0.2，規格見 §17～§21）

編號 `G`＝滑行本身、`S`＝狗的特色、`M`＝模式、`B`＝競猜、`R`＝長期遊玩與 RMD。

| # | 提案 | 採用 | 規格 |
|---|---|---|---|
| G1 | 雪道會被滑壞（溝痕） | ✅ | §17.6 |
| G2 | 嗅覺捷徑 | ✅ | §17.7 |
| G3 | 新雪與壓雪的分佈 | ✅ | §18.4 |
| G4 | 完美旗門 | ✅（P1 完成） | §4.1 |
| G5 | 滑行中的天候變化 | ✅ | §18.5 |
| S1 | 狗專屬技巧（咬尾抓板、落地甩雪、空中吠叫） | ✅ | §17.2 |
| S2 | 興奮度（Zoomies） | ✅ | §17.5 |
| S3 | 主人與好感度 | ✅ | §20.4 |
| S4 | 犬種的主場 | ✅ | §20.5 |
| S5 | 換裝 | ✅ | §20.6 |
| M1 | 救難犬任務 | ✅ | §18.6 |
| M2 | 自由滑行 | ✅ | §17.8 |
| M3 | 世界盃巡迴 | ✅ | §18.7 |
| M4 | Big Air 快速賽 | ✗ | — |
| M5 | 雪崩逃脫 | ✅ | §18.8 |
| M6 | 雪橇犬接力 | ✅ | §19.3 |
| M7 | 公園編輯器 | ✅ | §20.7 |
| B1 | 時間預測 | ✅ | §18.1 |
| B2 | 賽前資訊 | ✅ | §18.1 |
| B3 | 夢幻隊伍 | ✗ | — |
| B4 | 挑戰書 | ✗ | — |
| B5 | 比賽中的即時勝率（只顯示） | ✅ | §18.1 |
| R1 | 每日雪況 | ✅ | §18.9、§21 |
| R2 | 真實季節 | ✅ | §20.8 |
| R3 | 溫泉與在地美食 | ✅ | §20.9 |
| R4 | 到現場解鎖（RMD） | ✅ | §21 |
| R5 | 精彩重播與分享 | ✅ | §19.4 |
| R6 | 纜車上的小遊戲 | ✗ | — |

## 15. 檔案與介面（P1 完成時）

| 檔案 | 內容 |
|---|---|
| `tools/inusnow_data/resorts.py` | 8 個雪場＋3 個替補的範圍、名稱、候選雪道 |
| `tools/inusnow_data/fetch.py` | 建置工具（Overpass、DEM、格網、選段、`index.json`） |
| `static_src/inusnow/data/*.json`、`LICENSE.txt` | 雪場資料（`generate.py` 整個資料夾複製到 `dist/static/inusnow/`） |
| `static_src/inusnow_data.js` | `PriTestInusnowData`：`PHYS`、`STAT_LO/SPAN`、`SNOW`、`GATES`、`BREEDS`、`RESORTS`、`SAVE_KEY` |
| `static_src/inusnow_terrain.js` | `PriTestInusnowTerrain`：`inflate(b64)`、`build(json, raw)`、`load(json) → Promise`、`height(t,x,z)`、`normal(t,x,z)`、`piste(t,id)`、`at(piste,s)`、`nearest(piste,x,z,hint)` |
| `static_src/inusnow_phys.js` | `PriTestInusnowPhys`：`create(terrain, start, dog)`、`step(st, input, env) → events`、`speed(st)`、`dogMods(dog)` |
| `static_src/inusnow_core.js` | `PriTestInusnowCore`：`hash`、`makeRng`、`makeGates`、`gateCheck`、`newRun`、`stepRun`、`autopilot`、`boostMult`、`encode`、`decode`、`replay`、`frameOf`、`shareCode`、`parseShare`、`newSave`、`migrate`、`courseSeed`、`breed` |
| `static_src/inusnow_input.js` | `PriTestInusnowInput`：`attach(el)`、`enableTilt()`、`setMode()`、`sample()`、`reset()` |
| `static_src/inusnow_3d.js` | `PriTestInusnow3D`：`load()`、`webglOk()`、`create(container, terrain, opts) → {render(frame, vel, ghostFrame, dt), gatePassed(n), setCamera(m), resize(), dispose()}` |
| `static_src/inusnow.js` | 畫面流程、存檔、`window.PriTestInusnowApp._debug` |
| `static_src/css/inusnow.css` | 樣式（只用 `inu-`） |
| `site_src/inusnow_page.py`、`site_src/i18n_inusnow.py` | 頁面與字串（`inu_`） |
| `tools/inusnow_check/core_check.js`、`ui_check.js` | 規則與畫面檢查 |
| `tools/inusnow_data/add_events.js` | （P2）Slopestyle／Cross 的雪道選段（離線，讀格網高度） |
| `static_src/inusnow_slope.js` | （P2）`PriTestInusnowSlope`：`makePark`、`newSlope`、`stepSlope`、`trickPoints`、`runScore`、`cpuController`、`simCpu`、`replay`、`steerTo` |
| `static_src/inusnow_cross.js` | （P2）`PriTestInusnowCross`：`makeCross`、`newCross`、`stepCross`、`rankOrder`、`cpuController`、`controllers`、`replay` |
| `static_src/inusnow_free.js` | （P2）`PriTestInusnowFree`：`makeWorld`（樹、纜車、骨頭、隱藏地點）、`newFree`、`stepFree`、`teleport` |
| `static_src/inusnow_fx.js` | （P2，只有畫面）`PriTestInusnowFx`：`Particles`、`Snowfall`、`Trail`、`Sky`、`nameTag`、`bannerTex`、各種貼圖 |

- P2 追加的 `Core`：`normInput`、`spinDeg`、`zoomTick`、`zoomGain`、`raceSeed`、`pickGsSeed`、`cpuField`、`cpuGsController`、`simCpuGs`、`simGsField`、`newRut`、`rutAdd`。
- P3 追加的檔案：
  - `static_src/inusnow_env.js`（`PriTestInusnowEnv`）：`standard`、`isStandard`、`conditions(seed, resort, month, ov)`、`weatherAt`、`make(cond, {piste, seed, dog, cuts}) → {env(step)}`、`makeShortcuts`、`inShortcut`、`scentTick`、`treeHit`。
  - `static_src/inusnow_bet.js`（`PriTestInusnowBet`）：`makeCard`、`variant`、`simulate(terrain, card, seed, keep)`、`practice`、`oddsInit`／`oddsStep`／`odds`、`expand`、`buy`、`settle`、`timePay`、`refill`、`winProb`。
  - `static_src/inusnow_mission.js`（`PriTestInusnowMission`）：`newRescue`／`stepRescue`／`pulse`／`rescueAuto`、`newAvalanche`／`stepAvalanche`。
  - `static_src/inusnow_season.js`（`PriTestInusnowSeason`）：`newSeason`、`stages`、`field`、`applyStage`、`standings`、`recent`、`daily(date)`。
  - `static_src/inusnow_ui3.js`：救難犬、雪崩、觀戰（賽事種類）與競猜、世界盃、今日雪況（首頁分頁）的畫面。在 `inusnow.js` 之前載入，推進 `window.PriTestInusnowExt`；
    `inusnow.js` 啟動時傳入共用介面 `UI`（`kind(id, def)` 登記賽事種類：`begin／step／st／done／events／steps／hud／event／fx／end／result／html／bind／others`；`tab(def)`、`screen(id, fn)`）。
  - 物理環境（`Phys.step` 的 env）追加：`surf(x, z)`、`grip`、`muAdd`、`wind`、`cold`、`brake`；選手狀態追加 `zoomHalf`、`scent`、`scentShow`、`scentIn`。
  - 比賽的 opts 追加 `cond`（雪況）、`cmds`（教練指令）；`cpuGsController(cpu, seed, coach)`。
  - `tools/inusnow_check/p3_check.js`（由 `core_check.js` 呼叫）、`tools/inusnow_check/ui_p3_check.js`。
- P4 追加的檔案：
  - `static_src/inusnow_relay.js`（`PriTestInusnowRelay`）：`newLeg(terrain, k, seed, dog, cond)`、`stepLeg`、`legDone`、`legTime`、`cpuCtl`、`simLeg`、`cpuTeams`、`simTeam`。
  - `static_src/inusnow_highlight.js`（`PriTestInusnowHighlight`）：`find({frames, terrain, events, tricks, kind})`、`withClip`、`clipOf`、`stripClip`。
  - `static_src/inusnow_room.js`（`PriTestInusnowRoom`）：`makeCard`、`newRider`、`newRemote`／`addSeg`／`advance`／`frameAt`／`stale`、`recompute`、`rank`、`poolPays`、`poolOdds`。
  - `static_src/inusnow_net.js`（`PriTestInusnowNet`）：`open({roomId, name, breed, cfg, onChange})`、`roomFromUrl`；協定見檔案開頭（路徑 `inu/...`）。
  - `static_src/inusnow_ui4.js`：連線分頁、大廳、房間比賽（賽事種類 `room`）、房間成績、單人接力（賽事種類 `relay`）、精彩重播（`UI.hook("highlight"／"shareClip"／"playShared")`）。
  - Core：`laneW(pi)`；`newRun` 的 `opts.lane`／`laneW`（平行大曲道）、`opts.from`／`to`（接力的半段）、`opts.cmds`（教練）；`finish.s`；`parseShare` 接受 `|h:a-b`。
  - `tools/inusnow_check/p4_check.js`（由 `core_check.js` 呼叫）、`tools/inusnow_check/ui_p4_check.js`。
- P5 追加的檔案：
  - `static_src/inusnow_prog.js`（`PriTestInusnowProg`）：`dogOf`、`expFor`、`addExp`、`allocate`、`isHome`、`tired`、`gearOf`、`fogMul`、`waxMu`、`effDog(save, 犬種, {resort, snow, date})`、`spec`／`fromSpec`、`afterRace`、`care`、`coachMul`、`season`、`unlockedList`／`checkUnlock`、`stampTitle`、`validatePark`／`parkCode`／`parseParkCode`。
  - `static_src/inusnow_ui5.js`：犬舍、商店分頁；hook `dog`／`spec`／`fromSpec`／`gearSuffix`／`view`／`locked`／`banner`／`setupExtra`／`award`；公園編輯器（畫面 `park`）。
  - 物理：`dog.gear`（turn、drag、spin、grip、startV、crouchDrag、ski、mu）、`dog.zoomMul`；Slopestyle 的 `opts.park`；`inusnow_3d.js` 的 `opts.look`（ski、coat、goggle、hat、boots）、`fogMul`、`dream`。
  - 存檔（§13）：`dogs`、`gear`、`cosm`、`wax`、`unlocked`、`titles`、`parks`、`totalExp`。
  - `tools/inusnow_check/p5_check.js`（由 `core_check.js` 呼叫）、`tools/inusnow_check/ui_p5_check.js`。
- P2 追加的 `Terrain`：`withFeatures`、`featLocal`、`featOffset`、`offsetOf`、`prepFeat`、`rutAt`、`gridHeight`；`Phys.knock`；`env.spinMul`、`env.rut`、`env.grip`。
- `Inusnow3D.create(container, terrain, opts)` 的 opts（P2）：`{mode, terrain（附加物包裝）, piste, gates, finish, feats, breed, others: [{breed, ghost, name}], ruts, world, got, camera}`；
  `render(frame, vel, othersFrames, dt, info)`、`gatePassed(n, perfect)`、`fx(kind, at)`、`hideBone`、`teleported`、`setSnow`。
- 事件（P2 追加）：`zoom`、`zoomEnd`、`grind`、`railOff`、`railFail`、`trick`、`shake`、`bump`、`pass`、`finish`（Cross）、`bone`、`spot`、`stamp`、`tree`、`lift`。
- 存檔（P2）：`best["<雪場>/slope"]＝{score, rec, breed, seed, piste, runNo}`、`best["<雪場>/sloperace"]`、`best["<雪場>/gsrace"]`、`best["<雪場>/cross"]＝{place, time}`、`free[雪場]＝{bones, spots, stamps}`、`settings.event／mode／lift`。

- frame 格式：`[x, y, z, hx, hz, edge, crouch, air]`（`Core.frameOf`；重播與幽靈每 `every` 步一格）。
- 比賽物件 `run`：`{terrain, opts: {piste, seed, dog, snow, runNo}, piste, gates, finish, st, next, perfect, chain, still, near, status: "run"|"finish"|"dsq", reason: "miss"|"off"|"stop"|"time", missGate, steps, inputs, events: [{k, e, n?}], time}`。
- 事件：`ollie`、`takeoff`、`land`、`sketchy`、`fall`、`recover`、`skid`、`gate`、`perfect`。

## 16. 共通規則（P2 以後都適用）

- 新的賽事都寫成 `inusnow_<賽事>.js`（例：`inusnow_slope.js`、`inusnow_cross.js`），掛在 `PriTestInusnowCore` 或自己的命名空間；遵守 §11 的確定性限制，並加進 `core_check.js` 的原始碼掃描清單。
- 一場比賽的所有亂數都由 `raceSeed` 衍生（`makeRng(raceSeed ^ hash("<用途>"))`），不用 `Math.random`；畫面上的台詞、特效挑選才可以用 `Math.random`。
- 每位選手（玩家或 CPU）的結果都由「同一份比賽參數＋自己的輸入紀錄」決定，可以重播；多人時其他人的結果也用紀錄重算。
- 新增的「暫定」數值都放 `inusnow_data.js`。
- 每個新畫面都要在 `ui_check.js` 加上能用 `dispatchEvent` 走完的流程。

## 17. 第 2 階段規格

### 17.1 資料：Slopestyle 與 Cross 的雪道

在 `fetch.py` 加上兩種選段，寫進 `events.slope`、`events.cross`（一樣另存成 `<原id>sl`、`<原id>cx` 雪道），並更新 `index.json`：

| 事件 | 條件（暫定） |
|---|---|
| `slope` | 名稱含 `パーク`／`Park`／`PARK` 的雪道優先；否則選平均坡度 10～18°、長度 400～650 m、寬度 ≥ 30 m 的一段；任何 60 m 區間坡度 ≥ 6° |
| `cross` | 長度 700～1100 m、落差 120～280 m、寬度 ≥ 30 m，任何 80 m 區間坡度 ≥ 3°；優先選有彎道的雪道（方向變化總和大） |

找不到時用大曲道的雪道代替（記在 `notes`）。

### 17.2 Slopestyle

**賽道**（`inusnow_slope.js`：`makePark(terrain, pisteId, seed) → feats`）：
- 依序 6 個地形，間隔 70～90 m：`box`、`rail`、`kicker S`、`kicker M`、`kicker L`、`rail`（暫定；seed 只決定細節：側向偏移 ±4 m、跳台大小在同級內 ±10%）。
- 第 1 個地形離起點 60 m；終點線在最後一個地形後 60 m。
- 出發初速 6 m/s；上限 150 秒（U2）；離雪道邊緣 60 m 以上＝失格（0 分）。

**滑桿（rail／box）**：
- 選手在上桿台頂端（離地 0.6 m）時，位置在滑桿寬度 ±0.4 m 內 → 進入 `grind` 狀態；位置沿滑桿方向移動、高度固定在滑桿頂、μ＝0.02、轉向輸入改成維持平衡。
- 板子與滑桿方向的 `|cos|`：≥ 0.866＝**50-50**；≤ 0.5＝**板滑（boardslide）**；之間＝失去平衡（不穩：掉下滑桿、速度 ×0.7）。
- 進桿前在空中轉了 ≥ 160°＝**轉上（spin-on）**；離桿時轉 ≥ 160°＝**轉下（spin-off）**。
- 滑完的比例 `cover`＝滑過的長度 ÷ 滑桿長度。

**空中技巧**（每次 `takeoff`/`ollie` 到落地為一次）：
- 轉體角度＝`|yawAir|` 換算度數，四捨五入到 180 的倍數（0、180、…、1440）。
- 抓板：空中按住 `g`（1～4：Indy、Melon、Nose、Tail；5＝**咬尾抓板**）；同一個 `g` 持續 ≥ 18 步（0.3 秒）才成立，取持續最久的那個。
- **咬尾抓板（S1）**：只有轉體 ≥ 360° 時成立，否則視為沒有抓板。
- **空中吠叫（S1）**：空中按 `g＝6` 一次（每次空中只算一次）。
- **落地甩雪（S1）**：乾淨落地後 18 步內按任一抓板鍵 → 成立。
- 高度＝空中最高點與起跳點的高度差。

**計分**（每個地形一個分數；沒有在地形上做技巧＝0 分）：

| 項目 | 分數（暫定） |
|---|---|
| 難度 D（空中） | 轉體 0°:10、180:20、360:35、540:50、720:65、900:78、1080:88、1260:95、1440:100 |
| 難度 D（滑桿） | 50-50 25、板滑 35；轉上 +15、轉下 +15；×(0.4＋0.6·cover) |
| 抓板 | +8；咬尾抓板 +12 |
| 高度 A | `min(20, 高度m × 4)`（只有空中） |
| 吠叫／甩雪 | 各 +5 |
| 完成度 E | 乾淨 1.0、不穩 0.6、摔倒 0 |
| 重複 | 同一個（轉體、抓板、滑桿技巧）組合第 2 次以後 ×0.6 |

- 地形分數＝`(D＋抓板＋A＋吠叫＋甩雪) × E × 重複`。
- 一趟分數＝`min(100, 6 個地形分數合計 ÷ 6 × 1.1)`。
- 3 位評審：一趟分數＋各自偏差（`makeRng(raceSeed ^ hash("judge"))` 產生，−3.0～+3.0，每趟每位評審不同），取平均到小數點一位。
- 2 趟取高分。

**CPU（Slopestyle）**：沿 `autopilot` 的路線改成「地形中心點的連線」；到 kicker 前 0.5 秒蹲低；空中依等級選目標轉體（等級 1:360、2:540、3:720、4:900、5:1080，±180 由 rng 決定），轉到目標 −20° 就停止轉向；抓板依風格固定一種；滑桿選 50-50 或板滑。

**畫面**：地形附加物的網格、滑桿；空中顯示技巧名稱與分數；成績顯示每個地形的分數明細、3 位評審分數。狗的姿勢：抓板時一隻前腳伸向板子、咬尾時頭轉向尾巴、甩雪時身體左右晃。

### 17.3 CPU 與「比賽模式」

- 大曲道、Slopestyle 加上「比賽模式」：玩家＋7 隻 CPU（同一組旗門／地形），CPU 的成績在開賽前就由模擬算好，比賽中以幽靈顯示（最多同時顯示 3 隻最近的）；結束後顯示名次表。
- 「練習模式」＝P1 的單人模式（保留）。
- 比賽 seed：練習模式用固定的 `courseSeed`；比賽模式每場 `raceSeed＝hash(日期時間＋雪場)`，旗門／地形也跟著變（紀錄不和練習模式比較）。

### 17.4 Snowboard Cross

**賽道**（`inusnow_cross.js`：`makeCross(terrain, pisteId, seed) → feats`）：
- 出發台（前 15 m 加一個 kicker S 形狀的下坡助滑）、波浪段 2～3 組（每組 3～5 個 roller，間隔 len＋2 m）、護牆彎 3～5 個（放在雪道方向變化大的地方；直線雪道就交錯放在左右，同時把雪道中心線在該段往內側偏 6 m）、跳台 2～3 座（M 或 L）。
- 邊界：雪道寬度外 2 m 起為「軟牆」：每超出 1 m 側向推回 4 m/s² 並減速 2%/步；不會失格。

**比賽**：
- 6 隻同時出發（玩家＋5 隻 CPU；U3），出發門並排間隔 1.6 m。先過終點線的名次在前；摔倒不失格。
- **碰撞**：選手以 xz 半徑 0.6 m 的圓表示；每步依選手編號順序處理每一對：重疊時沿連線推開到不重疊，雙方速度 ×0.97；相對速度 > 4 m/s 且其中一方在空中 → 空中那方摔倒。
- 碰撞讓每位選手的結果依賴別人：**Cross 一律把所有選手放在同一個模擬裡一起跑**（`stepCross(race, inputsByRider)`），紀錄是「每位選手的輸入」；重播時一起重跑。
- CPU AI：沿賽道的路線（中心線＋依名次選擇內外線），前方 6 m 內有人時往空的一側偏 2 m 超車；在 kicker 前蹲低、空中不轉體。

### 17.5 S2 興奮度（Zoomies）

- 量表 0～100（存在 `st.zoom`）：完美旗門 +12、乾淨落地的空中技巧（轉體 ≥ 360°）+8、其他乾淨落地 +4、速度 > 60 km/h 每秒 +2、超車（Cross）+6；摔倒 −25。
- 量表 100 時輸入 `z＝1` 發動（手機：HUD 的骨頭按鈕；鍵盤 Shift），持續 240 步（4 秒）：
  沿速度方向加速 `3 m/s² × 力量修正(push)`、轉向 ×0.6、抓地 ×0.85；結束後量表歸 0。
- 量表累積只依物理事件與時間，所以重播一致。CPU 在直線段（下一座旗門／地形還有 > 60 m）發動。

### 17.6 G1 溝痕

- 每條雪道一張溝痕格網（1 m 格、`Uint8`，0～255 對應 0～0.12 m 深），只在「同一場比賽的後出發者」與「2 趟制的第 2 趟」使用；練習模式只有自己的上一趟。
- 寫入：每位**先出發**選手的軌跡（重播 frame）以半徑 0.4 m 光柵化，每經過一次 +18（上限 255）。比賽開始前算好，比賽中不變（確定性）。
- 效果（地面上每步）：所在格深度 `d`（0～1）＞ 0.15 時，
  轉向 ×(1 − 0.3·d)；速度方向和溝的方向（格網上的累積方向向量）差 > 20° 時，減速 `1.5·d m/s²`，並往溝中心側推 `2·d m/s²`（「被帶偏」）。
- 畫面：溝痕格網轉成雪面上的灰色貼花（深度越深越暗）。

### 17.7 G2 嗅覺捷徑

- 只在 Cross 與自由滑行出現。`fetch.py` 不處理；由 seed 在雪道彎道內側的樹林產生 1～2 條捷徑（起點、終點在雪道上，長度比繞雪道短 5～15%，寬 5 m）。
- 捷徑內：深雪 μ 0.09、抓地 0.8；兩側 2.5 m 外有樹（樹＝半徑 0.8 m 的障礙，撞到＝摔倒）。
- 嗅覺量表 0～100：每秒 +5 × 犬種 `nose`；蹲低時 ×1.5。滿了之後捷徑入口出現腳印標示 10 秒；進入捷徑後量表歸 0。沒有標示時仍可進入（只是看不到路）。
- 量表只依時間與輸入，重播一致。

### 17.8 M2 自由滑行

- 整個雪場的所有雪道開放；從隨機一座纜車的山頂站出發（可以在地圖上選）。沒有計時、不會失格。
- 樹林在自由滑行中是障礙（`inusnow_3d.js` 的樹位置改由規則檔產生，同一份清單給物理與畫面）。
- 抵達任一纜車山腳站 25 m 內 → 顯示「坐纜車」；按下後 3 秒的乘坐畫面，移到該纜車山頂站。
- 收集：
  - 骨頭：每個雪場 20 個（seed 固定，放在雪道上），拿到記在 `free[resort].bones`。
  - 隱藏地點：每個雪場 3 處（雪道外的展望點），抵達半徑 8 m 內記錄。
  - 雪道章：從某條雪道起點 50 m 內滑到終點 50 m 內，且途中 80% 以上在該雪道上 → 得到該雪道的章（P5 的收集章沿用）。
- 雪場地圖：畫面左下的小地圖（雪道依難度上色、纜車、目前位置、已拿的骨頭）。

### 17.9 畫面與輸入（P2 追加）

- 雪場清單 → 選雪場後先選賽事：大曲道／Slopestyle／Cross／自由滑行；大曲道、Slopestyle 再選練習或比賽。
- 手機 HUD：右下抓板鍵（按住；向上滑＝切換 1～4，長按＝咬尾）、吠叫鍵、骨頭鍵（興奮度）。
- 犬種選擇改成可捲動的格狀清單（24 種）。

## 18. 第 3 階段規格

### 18.1 競猜（B1、B2、B5）

- 對象：CPU 比賽（大曲道 2 趟合計、Slopestyle、Cross 決賽），8 隻 CPU（Cross 6 隻）。玩家可以只看不滑。
- 出賽表：`raceSeed`、雪場、賽事、雪質、天氣、各 CPU 的狀態（調子 5 段：aggr ±0.04、失誤率 ×0.7～×1.3）與打蠟（P5 前固定）。
- 賠率：用 100 個「其他 seed」（`raceSeed ^ hash("odds"+i)`）各模擬一次，算出每種票的機率 `p`；賠率＝`max(1.1, round1(0.8 ÷ p))`（還原率 80%，U4）。實際比賽用 `raceSeed` 本身（不在那 100 個裡）。
- 票種：單勝、複勝（前 3）、連勝單式、連勝複式、三連單、三連複；買法：普通、BOX、壓住（軸流し）。在 `inusnow_bet.js` 重寫（不讀 saigo 的檔案）。
- **B1 時間預測**（只有大曲道）：猜冠軍的 2 趟合計時間；誤差 ±0.5 秒內 5 倍、±0.2 秒內 12 倍。
- **B2 賽前資訊**：每隻 CPU 一段練習滑行（`raceSeed ^ hash("practice"+cpu)` 的模擬，可看重播）、調子、雪道適性（依該雪道的平均坡度與彎道量和能力計算 ★1～5）、打蠟、近 5 場成績（世界盃資料）。
- **B5 即時勝率**（只顯示）：比賽中每 0.5 秒依「已花時間＋剩餘距離÷近 3 秒平均速度」估計完成時間，換算成勝率（softmax，溫度 1.5 秒）；**不能中途加注或兌現**。
- 狗幣：初始 1000；JST 日期變更時低於 300 就補到 300（U5）；下注最小 10、單票上限 500。

### 18.2 教練模式（D3）

- 派自己的狗參加 CPU 比賽，但不親自操作：賽前選路線（保守 aggr 0.4／標準 0.5／積極 0.62）、Slopestyle 的目標難度（轉體上限）、何時發動興奮度（自動／直線段／最後 200 m）。
- 比賽中可以下指令（各 1 次）：「衝！」（量表 ≥ 50 時發動半強度興奮度 2 秒）、「穩住！」（5 秒內 aggr −0.15、失誤率歸 0）。
- 指令記成 `{k: 生效步數, a: "dash"|"calm"}`，生效時間比送出時晚 90 步（1.5 秒），比照 saigo：收到指令後從頭重新模擬，生效前的每一步不變。

### 18.3 雪質、天氣、時段

| 天氣 | 效果（暫定） |
|---|---|
| 晴 | 無 |
| 陰 | 遠景霧 1200 m |
| 降雪 | 霧 400 m；抓地 ×0.95；比賽中 μ 每分鐘 +0.004（新雪累積） |
| 暴風雪 | 霧 120 m；側風：每 2 秒（seed）換一次 ±0.6 m/s² 的橫向加速度；耐寒 < 60 的狗速度 ×(1 − 0.0015·(60−耐寒)) |
| 濃霧 | 霧 80 m（看不到下一座旗門時 HUD 顯示箭頭） |

- 時段：白天／夜間（照明：雪道兩側每 40 m 一盞燈，燈光範圍外變暗；霧顏色變深藍）。
- 隨機：依雪場地區（北海道粉雪機率高、長野標準、新潟濕雪 → 春雪機率高）與月份加權；單機設定可指定。
- 耐寒（`cld`）在這一階段接上。

### 18.4 G3 新雪與壓雪的分佈

- 降雪後（或雪質「粉雪」）：雪道中心 ±30% 寬度為壓雪，外側為新雪（μ 0.07、抓地 0.85）；`snowAt(x, z)` 依 `nearest().d` 判斷（確定性）。
- Cross 中走外側慢但能避開碰撞；畫面上新雪區域顏色稍暗、有粒子。

### 18.5 G5 比賽中天候變化

- 出賽表裡有「天候變化」：機率（賽前顯示，例如「起霧 30%」）與實際是否發生、發生的時間點（`raceSeed` 決定）。
- 發生時 5 秒內切換天氣效果（霧、風）。濃霧中前方選手（Cross）或幽靈的影子會顯示得更清楚（提示路線）。

### 18.6 M1 救難犬任務

- 雪場隨機選一塊雪道外的區域（200×200 m 內）當雪崩區，埋 3～5 位滑雪客（seed）；限時 180 秒。
- 嗅覺：越靠近最近的被埋者，HUD 的鼻子圖示跳得越快（每 0.1～1.5 秒一次，距離 5～80 m）；聖伯納、伯恩山犬等 `nose` 高的犬種範圍更大。
- 救出：在被埋者 3 m 內停下（速度 < 1 m/s），按住挖掘鍵（`g＝1`）2 秒。
- 分數：救出人數 × 1000 ＋ 剩餘秒數 × 10；最佳分數存在 `best["<resort>/rescue"]`。多人合作在 P4。

### 18.7 M3 世界盃巡迴

- 一季 8 站（8 個雪場，各站賽事由季 seed 決定：大曲道、Slopestyle、Cross 輪流），每站玩家＋23 隻 CPU（CPU 的成績用模擬算）。
- 積分：1～10 名 100、80、60、50、45、40、36、32、29、26；11～20 名 24～6（每名 −2）；其他 0。
- Cross 站：24 隻分 4 組，每組前 3 晉級……P3 簡化為「玩家所在的決賽一組 6 隻親自滑，其他名次由模擬」（U3）。
- 季結束顯示年度排名；存檔 `season: {seed, stage, points: {id: n}, results: [...]}`。CPU 的季成績同時是 B2 的「近 5 場成績」。

### 18.8 M5 雪崩逃脫

- 從雪道起點出發，雪崩前緣在後方 40 m 起追，沿雪道中心線方向前進，速度從 8 m/s 每秒 +0.6，最高 25 m/s。
- 可以離開雪道；樹是障礙。被前緣追上＝結束；分數＝滑行距離（沿雪道的 s）＋存活秒數。
- 雪崩畫面：前緣的白色粒子牆＋震動。

### 18.9 R1 每日雪況

- 每天（JST）一組 seed：`hash("daily|" + YYYY-MM-DD)`，決定每個雪場的雪質與天氣，以及「今日挑戰」（一個雪場的大曲道、固定旗門）。
- 今日挑戰的最佳成績存在 `daily: {date, best}`；RMD 版改成排行榜（§21）。

## 19. 第 4 階段規格（即時同場）

### 19.1 房間協定

- 比照 saigo（`saigo_net.js`）：用 `game_storage.js` 的 `rtSet`／`rtSubscribe`／`rtTransaction`／`rtSetWithOnDisconnect`，路徑 `games/<roomId>/rtState/inu/...`（不用改 `database.rules.json`）。**實作前先讀 `saigo_net.js` 與 `game_storage.js`。**

```
inu/meta            { v: 1, host: cid, no: 場次, status: "lobby"|"card"|"race" }
inu/on/<cid>        true（onDisconnect 移除）
inu/pl/<cid>        { name, breed, lane, ready, no, role: "ride"|"watch" }
inu/cfg             JSON：房主設定（雪場、賽事、雪質、天氣、趟數）
inu/m/<no>          { card: JSON（含 raceSeed、各選手的賽道與犬種）, startAt: 伺服器時刻 ms }
inu/m/<no>/rec/<cid>/<k>   第 k 段輸入紀錄（每 0.5 秒＝30 步一段，編碼同 §3.6）
inu/m/<no>/done/<cid>      { status, time|score }（自己算的結果；大家會再重算確認）
inu/m/<no>/bets/<pid>      觀戰者的下注（§18.1 的票）
inu/m/<no>/cmd/<pid>       教練模式指令（§18.2）
inu/bal/<pid>       { c: 房間狗幣, ver, name }（transaction）
```

- 依伺服器時刻 `startAt` 同時出發；每台裝置模擬自己的狗，每 30 步把新的一段紀錄寫上去。
- 其他人的狗：拿到的紀錄重播到最新一步，之後用最後的速度外插（最多 1.5 秒）；落後超過 3 秒沒有新紀錄＝斷線，結算時算到最後一步（未完賽）。
- 結算：所有人用完整紀錄重算，結果一致後才派彩；`done` 和重算不同時以重算為準。

### 19.2 4 人平行大曲道（Q4）

- 只在雪道平均寬度 ≥ 30 m 的雪道開放。4 條賽道中心線＝雪道中心線往兩側偏移 `(k−1.5)·laneW`，`laneW＝min(9, 雪道寬/4)`。
- 每條賽道的旗門：同一組 seed 的側向偏移 × `laneW/雪道寬` 縮小後套用；同一座旗門在 4 條賽道的 `s` 相同（並排）。
- 選手之間不碰撞（各自在自己的賽道上判定旗門；誤闖別人的賽道＝漏門）。
- 第 2 趟換賽道（1↔4、2↔3），兩趟合計。

### 19.3 M6 雪橇犬接力

- 一隊 4 隻（多人時每人一棒；單人時其他棒由 CPU），4 棒：大曲道（該雪場大曲道的前半）→ Cross（Cross 雪道，單獨滑、無對手）→ Slopestyle（`(100 − 分數) × 0.1 秒` 加進時間）→ 大曲道後半。
- 下一棒在上一棒完成時出發；團隊時間＝4 棒合計。對手是 CPU 隊伍的模擬成績。

### 19.4 R5 精彩重播

- 從紀錄自動找出：最快的 10 秒區段（平均速度最高）、最大的一跳（高度）、分數最高的技巧、Cross 的超車。
- 成績畫面「精彩重播」：依序以轉播鏡頭播放；分享碼＝§13 的分享碼＋`|h:<起步>-<終步>` 片段。

## 20. 第 5 階段規格（成長與收集）

### 20.1 技術等級

- 經驗：完賽 +20、比賽模式名次（1～3 名 +30／+20／+10）、Slopestyle 每個 ≥ 360° 的技巧 +2、自由滑行每個雪道章 +10。
- 升級需要 `100 × 目前等級`；每升 1 級得到 3 點能力點，分配到 6 項能力，每項上限＝犬種基礎值 +25（最高 100）。
- 能力加點存在 `statsAdd: {breed: {bal, ...}}`（每個犬種分開）。

### 20.2 裝備（狗幣購買）

| 種類 | 選項（暫定） | 效果 |
|---|---|---|
| 雪板 | 長度 短／中／長 × 硬度 軟／硬（6 種） | 短：轉向 +6%、空氣阻力 +3%；長：反之；軟：轉體 +8%、抓地 −4%；硬：反之 |
| 固定器 | 3 種 | 抓地 +0／+3／+6% |
| 雪鏡 | 3 種 | 霧的距離 ×1／×1.3／×1.6 |
| 雪衣 | 3 種 | 耐寒 +0／+10／+20 |
| 雙板（§20.10） | 3 種長度 | 見 §20.10 |

### 20.3 打蠟與解鎖

- 打蠟 4 種（各對應一種雪質），每場比賽消耗 1 個：選對 μ ×0.9、選錯 μ ×1.05；沒打蠟 ×1.0。
- 雪場解鎖：一開始開放八方、苗場、手稻；每個新雪場的條件＝「已開放的任一雪場的比賽模式拿到前 3 名」或「累積經驗」，依清單順序解鎖。
- 雪場收集章：自由滑行的雪道章（§17.8）；集滿一個雪場所有雪道得到該雪場的稱號。

### 20.4 S3 主人與好感度

- 好感度 0～100（每隻狗分開）：每場比賽 +2、照顧（餵食 10 狗幣、梳毛每天 1 次免費、溫泉 §20.9）各 +5。
- 效果：教練模式指令的效果 ×(1＋好感/200)、興奮度累積 ×(1＋好感/400)。

### 20.5 S4 犬種的主場

| 犬種 | 主場 | 加成 |
|---|---|---|
| 北海道犬、哈士奇、阿拉斯加雪橇犬、薩摩耶 | 北海道的雪場 | 全能力 +2 |
| 秋田犬 | 蔵王（東北） | 全能力 +2 |
| 甲斐犬、紀州犬、四國犬、柴犬 | 長野、新潟的雪場 | 全能力 +2 |

收集章另有「主場犬種限定」版本（用主場犬種拿到時換成特別圖案）。

### 20.6 S5 換裝

- 雪衣、雪鏡、毛帽、狗靴的外觀（不影響數值），在雪場商店用狗幣購買；3D 模型換顏色或加上帽子、靴子幾何。

### 20.7 M7 公園編輯器

- 在 Slopestyle 雪道上放 4～8 個地形（kicker S／M／L、rail、box、roller），位置以 5 m 為單位、側向 ±10 m；不能重疊、間隔 ≥ 40 m。
- 分享碼：`inup1|<resort>|<piste>|<地形清單>`；匯入後可以練習與比分數（本機最佳）。

### 20.8 R2 真實季節

- 依 JST 日期：12～3 月中旬一般季；3 月下旬～4 月春雪機率高；5～11 月「夢之雪」模式（所有雪場開放、雪面帶淡藍色、天氣只有晴）。

### 20.9 R3 溫泉與在地美食

- 溫泉（野沢、蔵王、白馬）：好感度 +5、清除疲勞（P5 新增疲勞：連續比賽 5 場後全能力 −3，溫泉或隔天 JST 清除）。
- 在地美食（每個雪場 1 種，例如野沢菜、成吉思汗烤肉、蔵王的玉蒟蒻）：30 狗幣，下一場比賽某一項能力 +4。

### 20.10 雙板（D5）

- 每隻狗可以選單板或雙板（裝備）。雙板物理差異（暫定）：抓地 ×1.1、轉向 ×1.08、轉體 ×0.85、出發初速 +1 m/s（雪杖）、蹲低減阻 0.5；**不能反腳滑行**（速度在板子後方超過 60°＝摔倒）。
- 3D：兩片細長的板，取代單板。紀錄與成績依雪具分開（`best` 的鍵加上 `/ski`）。

## 21. 第 6 階段規格（RMD 移植準備）

- **對照表**：新增 `tools/inusnow_check/vectors.js`，對每個雪場、每種賽事產生數十組（比賽參數、紀錄）→（狀態、時間或分數、最後位置）的 JSON，給 Go 實作做自動比對。
- **Go 實作範圍**：`terrain`（解碼、模糊、高度、法線、附加物）、`phys`、`core`（旗門、比賽、紀錄）、`slope`、`cross`、`bet`。每個乘法包 `float64(...)`（§11）。
- **伺服器驗證**：上傳（雪場、賽事、`raceSeed`、犬種與能力、裝備、紀錄）→ 伺服器重跑；結果一致才記錄成績。
- **排行榜**：雪場 × 賽事 × 雪質，每週與全期；每日挑戰（R1）。
- **競猜結算**：出賽表、賠率、結果、派彩都在伺服器；狗幣餘額存伺服器。
- **R1 真實雪況**：用氣象廳或 Open-Meteo 的降雪、氣溫決定每天各雪場的雪質與天氣（快取一天）。
- **R4 到現場解鎖**：在雪場 5 km 內定位一次（和約跑 runpo 一樣只用一次、不保存座標）→ 限定收集章或換裝。
- **ADR（在 RMD 寫）**：狗幣不能購買或換成有價物（D10）、資料授權（ODbL、地理院）、雪場與雪道真名的使用（D7）、外部 API 的條款與額度。
