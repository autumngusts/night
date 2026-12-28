# 少女藥師的獨語：美術需求表（案 4 的更夫）

> 版本：v1（2026-12-28，遊戲 v2.123.1）。對象：美術。共通規格：`docs/yakushi_art_brief.md` §5。
> **2026-12-28（v2.124.1）已交圖並接上**，以下是當時的需求，留作紀錄。
> 全遊戲可以問話的人物裡，**只有更夫沒有立繪**。現在用路人的 Q 版人偶 `sprite_w_old` 代替，和旁邊的人畫風不同；問話時畫面上也沒有大立繪。

## 0. 總表：必要 1 張

| 檔名 | 人物 | 放在 | 必要／候選 |
|---|---|---|---|
| `case4_gengfu.webp` | 老更夫 | `static_src/images/yakushi/portraits/` | 必要 |

表情差分、地圖人偶都**不用畫**：他只在案 4 出場一次，對白也沒有標表情。

## 1. 規格

- 640×935 WebP、80 KB 以內、**透明背景**、一個人站姿，頭頂離上緣約 15 px，畫滿整張。
- 畫風、線條、臉的比例和現有的案 4 配角一致（對照 `case4_linclerk`、`case4_wangmama`）。
- 同一張圖會用在三個地方，請都縮小看一次：

| 用在哪裡 | 怎麼顯示 | 要注意 |
|---|---|---|
| 問話時的大立繪 | 站在場景前面 | 平常的立繪標準 |
| 場景裡的小立繪（v2.123.0） | 縮到高約 50～130 px，**下半身淡出**，夜裡再變暗 | 臉和認人的重點都放在**上半身**；衣服不要太深，否則會和夜景混在一起 |
| 手機的圓形頭像 | 從圖的上方裁出圓形 | 頭上面不要留空 |

## 2. 人物

**老更夫**　晚香園的值夜人，六十多歲（年齡是這份新定的，劇本只寫「老更夫」）。

劇本裡的他：深秋的夜裡裹著棉襖，縮在門房打盹，被卯卯叫醒時一臉茫然。鑰匙掛在腰帶上，做事會老實記在巡夜簿上；講到想不通的事，會撓著頭嘀咕。

| 部位 | 樣子 |
|---|---|
| 衣服 | **洗舊的灰藍色厚棉襖**，鼓鼓的，有一兩塊補丁，領口裹緊。這是他的記號 |
| 頭 | 花白頭髮，戴一頂壓歪的舊棉帽或包頭布，露出幾根睡亂的頭髮 |
| 腰間 | 粗布腰帶，掛著**一把銅鑰匙**（只有一把） |
| 手 | 一手撓著後腦勺，另一手拿打更用的**小木梆** |
| 神情 | 剛睡醒：眼皮有點重，眉毛抬起來，嘴巴微微張開。老實、和氣、有點迷糊 |
| 體型 | 中等偏瘦，肩膀縮著怕冷，不是駝背的病弱老人 |

小木梆是劇本沒有寫的追加，用來讓人一眼認出是更夫。不好畫的話，可以改成雙手揣在袖子裡，鑰匙留著。

## 3. 要和這些人分得出來

| 既有的圖 | 他們的樣子 | 更夫的不同 |
|---|---|---|
| `case5_laochen`（看守藥庫的老陳頭） | 深褐長袍、毛線帽似的褐帽、灰鬍子、手舉**一串**鑰匙、表情嚴厲 | **最容易撞**：灰藍棉襖、鑰匙只有一把而且掛在腰上、表情迷糊。鬍子短一點，或只有鬍碴 |
| `char_bolao`（御花園的老花匠） | 黝黑高瘦、大草帽、土黃短褐、皺眉 | 不戴草帽、不拿花剪、皮膚不要那麼黑 |
| `case1_herbkeeper`（看守藥圃的趙老伯） | 禿頭、白鬍子、綠袍、提水壺 | 有頭髮、戴帽、不穿綠色 |
| `event_guard`（宮門守衛） | 年輕、紅棉袍、長棍 | 他是雜役不是侍衛：沒有盔甲、沒有長棍 |

## 4. 不要畫的東西

- **不要畫可疑**：他是證人，不是嫌疑人。也不要畫成知道內情的樣子。
- **不要畫麵碗、糕點、芝麻、棗子**：離開去領麵、聞到香味都是問話後才知道的線索，不能先從圖上看出來。
- 不要畫燈籠：場景的光已經固定，手上多一個光源，縮小後會很突兀。
- 不要有文字（木梆、補丁上也不要）；不要現代的羽絨外套、拉鍊、鈕扣、毛線帽。

## 5. 提示詞參考

```
old night watchman of a palace herb garden, man in his sixties, fictional ancient East Asia, just woken up, sleepy and puzzled but kind face,
messy grey hair under a crooked old cloth cap, short grey stubble, thick faded grey-blue quilted cotton jacket with patches, cloth sash with one brass key,
one hand scratching the back of his head, the other holding a small wooden night-watch clapper,
standing, single character, transparent background, same art style as the existing portraits
negative: lantern, food, bowl, armor, spear, straw hat, key ring, zipper, buttons, knitted cap, text
```

## 6. 交圖

- 放進 `portraits/`，附 `index.html` 對照頁：旁邊排 `case4_linclerk`、`case5_laochen`、`char_bolao`、`case1_herbkeeper`，並附一張縮到高 100 px、變暗的樣子。
- 去背後檢查灰白的頭髮和棉襖的淺色部分有沒有被挖掉；需要的話在 `tools/yakushi_cutout/overrides.json` 加保留框。

## 7. 交圖後程式端要做的事（美術不用處理）

**這張放進資料夾還不會自動出現**：更夫在劇本裡沒有宣告成人物，要先接上。

1. `site_src/yakushi_story/case4.txt` 的配角宣告加上【人物 gengfu】，名字寫「更夫」（調查點 `gar_guard` 的名稱「問值夜的藥圃更夫」就會對到他）。
2. 拿掉 `static_src/yakushi.js` 的 `SPOT_SPRITE`（人偶代替）與 `tools/yakushi_check/play_check.js` 裡 `gar_guard` 的例外。
3. 重新建置，跑 `play_check.js` 與 `script_check.py`，看晚香園夜景的大立繪與小立繪。

## 8. 交圖紀錄

**2026-12-28（v2.124.0）**　`portraits/case4_gengfu.webp`（640×935、63 KB、透明背景）

- 構圖：和 `case4_linclerk`、`case5_laochen` 一樣取到大腿的半身，頭頂離上緣 14 px。
- 一手撓後腦勺、一手拿小木梆；灰藍舊棉袍、交領裹緊、袖和下擺縫補丁；淺色粗布腰帶掛**一把**銅鑰匙；壓歪的深灰藍舊布帽，露出睡亂的花白頭髮；短鬍碴；眼皮重、眉毛抬起、嘴微張。
- 和老陳頭分開：沒有大鬍子、沒有一串鑰匙、不是深褐長袍；和柏老、趙老伯、宮門守衛也都分得開。
- 沒有燈籠、食物、文字；頭旁的「睡意泡泡」符號已擦掉。
- 縮到高 100 px、下半身淡出、變暗後還認得出灰藍棉袍與撓頭的姿勢；圓形頭像頭上沒有留空。
- 去背後花白頭髮的細毛大致保留，不需要另外加 `overrides.json`。
- 對照頁在 repo 外：`D:\txtToImg\更夫\成品\index.html`。

**程式端（v2.124.1）已照 §7 接上**：`case4.txt` 宣告【人物 gengfu】，拿掉 `SPOT_SPRITE` 與 `play_check.js` 的例外。
