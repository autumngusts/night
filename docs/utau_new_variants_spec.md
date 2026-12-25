# 我不會唱歌（utau）新題型規格書：題庫製作用

- 日期：2026-12-25
- 狀態：**規格已寫，尚未實作、尚未試聽**。工具用法是查官方頁面得到的，沒有在本專案實際跑過。
- 使用者選定的四種題型：換中文歌聲、大小調互換、換曲風翻唱、只聽和聲。
- 分工：**使用者主要負責製作題庫（音檔）**，遊戲與打包程式由 Claude 負責。
- 相關文件：[utau_game_design.md](utau_game_design.md)（既有版本與題庫包格式）、[製作工具 README](../tools/utau_clips/README.md)

## 1. 總覽

| 題型 | 版本 id | 級別 | 長度 | 工具 | 在哪裡跑 | 使用者要做的事 |
| --- | --- | --- | --- | --- | --- | --- |
| 換中文歌聲 | `zh_sing`（沿用） | 中級 | 30 秒 | YingMusic-Singer-Plus | 有 NVIDIA GPU 的環境（例如 Colab） | 跑合成、試聽、放回成品 |
| 大小調互換 | `mode_swap` | 高級 | 15 秒 | 現有的 CREPE＋方波音色 | 本機 CPU | 只要試聽，調性判錯時填正確的調 |
| 翻唱：演歌 | `cover_enka` | 高級 | 30 秒 | ACE-Step 1.5 | GPU 較適合；官方也列出 CPU 支援 | 跑生成、試聽、放回成品 |
| 翻唱：爵士 | `cover_jazz` | 高級 | 30 秒 | 同上 | 同上 | 同上 |
| 翻唱：重金屬 | `cover_metal` | 高級 | 30 秒 | 同上 | 同上 | 同上 |
| 只聽和聲 | `backing` | 高級 | 30 秒 | python-audio-separator 的 karaoke 模型 | 本機 CPU | 試聽，標記不能用的歌 |

- 三種曲風是三個獨立版本，各占一次挑選額度，與阿卡貝拉相同。
- 遊戲只列出「這首歌有做」的版本，所以**不必每首歌都做滿**。

## 2. 共同流程

```
程式匯出工作資料夾 → 使用者製作 → 成品放回同一個資料夾 → 試聽 → 程式打包 → 匯入遊戲
```

### 2.1 工作資料夾（程式匯出，尚未實作）

```
tools/utau_clips/work/<編號>_<歌名>/
  info.json          歌曲 id、起點、秒數（不要改）
  original30.wav     原曲 30 秒
  vocal30.wav        純人聲 30 秒
  instrumental30.wav 伴奏 30 秒
  lyrics.txt         中文填詞（只有要做 zh_sing 的歌）
```

起點使用 `songs.json` 的 `start`，和現有版本是同一段副歌。`work/` 不進 Git。

### 2.2 成品放回的規則

| 項目 | 規定 |
| --- | --- |
| 檔名 | `<版本 id>.wav`，例如 `cover_jazz.wav`；也接受 `.flac`、`.m4a` |
| 位置 | 同一首歌的工作資料夾 |
| 開頭 | 與 `original30.wav` 的 0 秒對齊，不要剪頭 |
| 長度 | 30 秒；較長會剪掉，較短補靜音 |
| 音量、淡入淡出、轉檔 | 不用處理，打包程式會統一（RMS −18dBFS、AAC 128kbps） |

### 2.3 先試 3 首，再量產

每種題型先做 3 首給大家試聽：一首慢歌、一首快歌、一首和聲明顯的歌。
試聽後才決定採用、改參數或放棄，不要一開始就做整份歌單。

## 3. 換中文歌聲（`zh_sing`）

**目標**：旋律與節奏和原曲相同，歌詞換成中文。

**對象**：日文、韓文、英文歌。華語歌本來就是中文，不做。

**與現有做法的關係**：沿用同一個版本 id，只是把 DiffSinger 換成 YingMusic-Singer-Plus。兩者都有時以新的優先。

### 3.1 需要準備

| 項目 | 說明 |
| --- | --- |
| `vocal30.wav` | 旋律來源。官方要求必須是純人聲 |
| 中文填詞 | 由 Claude 撰寫，句子之間用 `\|` 分隔 |
| 參考歌聲與它的歌詞 | 決定唱的人聲音色。官方指令的必填欄位 |

**參考歌聲**請用本人錄音，或明確同意提供聲音的人（男、女各一段）。
不要用原唱或知名歌手的聲音，這是專案既有的決定。全部歌曲共用這兩段，聲音才會一致。

### 3.2 填詞規則

- 一個中文字對一個音，每句字數不超過原曲該句的音數。
- 不出現歌名、歌手名，以及會直接洩漏答案的作品名。
- 依原曲主題重新填詞，不照抄官方中文版歌詞。
- 只寫這 30 秒裡有唱的句子。

### 3.3 製作

安裝與指令以[官方說明](https://github.com/ASLP-lab/YingMusic-Singer-Plus)為準。單首的形式：

```bash
python infer_api.py --ref_audio ref_female.wav --ref_text "參考歌聲的歌詞|第二句" --melody_audio vocal30.wav --target_text "中文填詞|第二句" --output zh_sing.wav --seed 1
```

- `vocal30.wav` 已經是純人聲，不要加 `--separate_vocals`。
- 唱錯字或走音時，先換 `--seed` 重跑 2～3 次，再回報哪一句要改詞。
- 只交出純歌聲。「加上伴奏」的提示音檔 `zh_sing_inst` 由打包程式混音。

### 3.4 驗收

- 聽得出每句大致的中文字。
- 和 `original30.wav` 同時播放時，節奏對得上。
- 沒有明顯走音、斷句或雜音。

### 3.5 要先用試做確認的事

- 官方只標示支援中文與英文，沒有說明旋律來源可以是日文或韓文歌聲。
- 官方沒有寫顯示卡記憶體需求，也沒有寫一次能處理幾秒。30 秒不行時，拆成兩段再接起來。

## 4. 大小調互換（`mode_swap`）

### 4.1 這是什麼

**不是升降 key，也不是中文的聲調。** 差別如下：

| 做法 | 例子（C 大調的 Do Re Mi） | 聽起來 |
| --- | --- | --- |
| 升降 key（不採用） | 全部一起升高：Re Mi ♯Fa | 同一首歌，只是變高，太好猜 |
| **大小調互換（採用）** | 只改部分音：Do Re ♭Mi | 明亮變憂鬱，或憂鬱變明亮 |

節奏與主音都不變。

### 4.2 規則

以原曲主音為準，只改第 3、6、7 級音：

| 原曲 | 改法 |
| --- | --- |
| 大調 → 小調 | 第 3、6、7 級各降半音 |
| 小調 → 大調 | 第 3、6、7 級各升半音（已經是升高的音不動） |

### 4.3 製作（全自動）

1. 用現有的 `crepe_notes()` 取出人聲旋律。
2. 從伴奏判斷原曲的調。
3. 依 4.2 改音，用現有的 8bit 柔和方波播放。
4. 第一版**只有旋律，不加原伴奏**：伴奏仍是原本的調，一起播會打架。

不做的情況：音符少於 8 個；被改到的音少於 15%（聽不出差別，此門檻是暫定值，試聽後再調）。

### 4.4 使用者要做的事

試聽。若覺得「怪」而不是「變憂鬱／變明亮」，多半是調判斷錯了：在 `songs.json` 該首加上正確的原曲調，例如 `"key": "A minor"`，再重做。

## 5. 換曲風翻唱（`cover_enka`／`cover_jazz`／`cover_metal`）

**目標**：旋律還認得出來，但樂器與唱腔換成另一種曲風。

### 5.1 製作

工具：[ACE-Step 1.5](https://github.com/ace-step/ACE-Step-1.5) 的 `cover` 任務。輸入 `original30.wav`，只換曲風描述：

| 版本 | `caption` |
| --- | --- |
| `cover_enka` | `Japanese enka ballad, dramatic vibrato vocals, shamisen, strings, slow tempo feel` |
| `cover_jazz` | `smooth jazz trio, piano, upright bass, brushed drums, relaxed vocals` |
| `cover_metal` | `heavy metal, distorted guitars, double bass drums, powerful vocals` |

| 參數 | 起始值 | 說明 |
| --- | --- | --- |
| `task_type` | `cover` | |
| `src_audio` | `original30.wav` | |
| `audio_cover_strength` | 0.8 | 0～1，越高越貼近原曲結構 |

- 試做時同一首做 0.5、0.8、1.0 三種，選「曲風有變、旋律還在」的那個，之後固定使用。
- 描述裡不寫歌手名或樂團名。

### 5.2 驗收

- 知道答案的人能認出是這首歌。認不出來就不收，因為等於沒有題目。
- 曲風一聽就不同。聽起來像原曲就調低 `audio_cover_strength`。
- 旋律沒有被整段改寫。

### 5.3 要先用試做確認的事

官方只說「保留結構」，**沒有保證保留旋律**。這是四種裡最可能失敗的；3 首試做若都認不出來，就不採用。

## 6. 只聽和聲（`backing`）

**目標**：拿掉主唱與伴奏，只留下和音、合唱與疊唱。

### 6.1 製作（本機）

工具：[python-audio-separator](https://github.com/nomadkaraoke/python-audio-separator) 的 `karaoke` 模型組合（移除主唱用）。

```bash
audio-separator vocal30.wav --ensemble_preset karaoke --output_dir out_backing --output_format WAV
```

- 輸入用**純人聲**，不要用原曲。這樣拿掉主唱後，剩下的就是和聲。
- 會輸出兩個檔。聽一下，把**沒有主唱**的那個改名為 `backing.wav`。官方沒有寫檔名對應，試做時確認後會寫死在程式裡。
- 第一次執行會下載模型。

### 6.2 不做的情況

- 幾乎沒有和聲：音量低於 −40dB，與現有版本的門檻相同。
- 主唱殘留很明顯，或只剩殘響與氣音。
- 多人齊唱的偶像團體歌：分不出誰是主唱，結果常常不穩定，試聽後再決定。

獨唱抒情歌很多都會做不出來，這是正常的。

## 7. 授權與標示

| 工具 | 授權（官方頁面） | 遊戲內標示 |
| --- | --- | --- |
| YingMusic-Singer-Plus | CC BY 4.0；VAE 權重與部分程式為 Stability AI Community License | 播放 `zh_sing` 時顯示「AI 合成歌聲：YingMusic-Singer-Plus（CC BY 4.0）」 |
| ACE-Step 1.5 | MIT | 播放翻唱時顯示「AI 生成翻唱：ACE-Step 1.5」 |
| python-audio-separator | MIT，要求標示 UVR | 播放 `backing` 時顯示「音源分離：UVR」 |

- 歌曲的著作權不因換成 AI 歌聲而改變。成品維持既有原則：**只放在本機題庫包，不進 Git、不公開**。
- 使用 Colab 等雲端時，歌曲片段會上傳到該服務；用完請刪除。

## 8. 分工與順序

| 順序 | 負責 | 內容 | 狀態 |
| --- | --- | --- | --- |
| 1 | Claude | 匯出工作資料夾、打包時讀取放回的成品 | 未開始 |
| 2 | Claude | 選 3 首試做歌、寫中文填詞 | 未開始 |
| 3 | 使用者 | 準備男、女參考歌聲各一段與歌詞 | 未開始 |
| 4 | 使用者 | 用 GPU 環境試做 `zh_sing` 與三種翻唱 | 未開始 |
| 5 | Claude | 實作 `mode_swap` 與 `backing`，本機試做 3 首 | 未開始 |
| 6 | 使用者 | 試聽，決定每種採用／修改／放棄 | 未開始 |
| 7 | Claude | 遊戲端加入採用的版本（名稱、級別、標示、測試） | 未開始 |
| 8 | 使用者 | 量產、試聽、匯入遊戲 | 未開始 |

### 8.1 遊戲端要改的地方（Claude）

- `static_src/utau_songs.js`：`VARIANTS` 加入 `mode_swap`、`cover_enka`、`cover_jazz`、`cover_metal`、`backing`，級別皆為 `hard`。`zh_sing` 不變。
- `static_src/utau.js` 與三語字串：新增第 7 節的標示。`zh_sing` 目前固定顯示 DiffSinger 聲庫名，要改成依題庫包記錄的來源顯示，否則舊包會標錯。
- `tools/utau_clips/build_pack.py`：讀取 `work/` 的成品；`manifest.json` 記錄 `zh_sing` 的製作工具。
- `tools/utau_check/`：新增版本與標示的檢查。

沒有採用的題型不加進遊戲，避免設定畫面出現永遠 0 首的選項。
