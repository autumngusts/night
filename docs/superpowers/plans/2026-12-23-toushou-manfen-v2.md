# 滿分男 規則 2 實作計畫

> 同一個 session 直接執行（superpowers:executing-plans）。介面與驗收寫在這裡，程式碼以檔案為準。

**Goal:** 新局改用規則 2：基礎版（系統出 1～9、爆料、選 1～9、達成度）為預設，其餘為可開關的擴張。

**Architecture:** 新引擎與新畫面放新檔，舊檔只在 `config.rules === 2` 時轉交，規則 1 的舊存檔照原樣打完。3D 演出以掛鉤接在既有展示台上。

**Tech Stack:** ES5（IIFE、`window.PriTest*`）、three.js（既有 vendor）、Python 建置、Node 單元檢查、Playwright。

## Global Constraints

- 規格：`docs/superpowers/specs/2026-12-23-toushou-manfen-v2-design.md`
- 數值一律以 ×10 整數存（平均、預測、目標）；門檻用 `unit = scale / 10` 換算。
- 隨機性只用 `state.rng`；錯誤以 `throw new Error(<i18n key>)`，不改 state。
- 經典、內線的規則與測試不變。字串前綴 `ts_m2_`、CSS 前綴 `.ts-m2-`。
- 目標數字在 `settle` 之前只能出現在爆料者的遮蔽畫面。

### Task 1：引擎

- 檔案：`toushou_data_manfen2.js`、`toushou_core_manfen2.js`（新）；`toushou_core_manfen.js`（轉交、匯出 `_internal`）；測試 `tools/toushou_check/manfen2_core_check.js`
- 產出 `PriTestToushouManfen2`：`normalizeExt(ext)`、`setupError(ext, n)`、`newGame(config)`、`apply(s, a)`、`ratings(s)`、`allowedRatings(s, pid)`、`pendingRaters(s)`、`rateError(s, pid, v)`、`guessRange(s)` → `{min,max}`（×10）、`pendingGuessers(s)`、`guessError(s, pid, amount, predict)`、`goalZone(s)` → `{from,to}`、`achievement(s, avg10, goal10)`、`pointsFor(s, diff10)`、`duel(bets, ids, avg10, reverse)` → `{net, ranks}`、`swanById(id)`、`swanDeckIds(ext)`、`standings(s)`、`summary(s)`
- [ ] 先寫檢查並確認失敗 → 實作 → 全部通過；`manfen_core_check`、`core_check` 維持通過

### Task 2：畫面與說明

- 檔案：`toushou_ui_manfen2.js`、`site_src/i18n_toushou.py`（新）；`toushou_ui_manfen.js`（匯出 `_shared`、轉交）、`toushou.js`（設定、整局結算）、`toushou.css`、`toushou_page.py`、`i18n_data.py`
- 產出 `PriTestToushouManfen2UI`：`render(K)`、`final(K, actions)`、`setup(draft, el, t, rerender)`、`help(K, where)`
- [ ] 實作 → `node --check`、`generate.py`、截圖確認

### Task 3：3D 演出

- 檔案：`toushou_3d_manfen.js`（新）、`toushou_3d.js`（`setHook({ show, frame })`）
- 資料由展示台元素的 `data-show`（JSON：`bars[{v,c}]`、`goal`、`pct`、`max`）傳入
- [ ] 實作 → 三種反應截圖；查明結算時畫布破圖的原因

### Task 4：整局檢查與收尾

- 檔案：`manfen2_ui_check.js`（新）、`manfen_ui_check.js`（改為載入規則 1 舊存檔）
- [ ] 全部檢查（可平行者平行跑）→ `split_css.py --check` → qa subagent → 修正 → 版本號
