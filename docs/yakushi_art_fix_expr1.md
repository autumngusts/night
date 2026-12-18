# 少女藥師的獨語：美術修改書（expr1）

> 日期：2026-12-18。對象：美術。
> 驗收對象：`yakushi_art_ref_20261218_expr1`（表情差分 69 張、地圖人偶試作 1 張）。
> 規格：表情差分見 `docs/yakushi_art_expressions.md`，地圖人偶見 `docs/yakushi_art_sprites.md`。詳細驗收紀錄在 `docs/yakushi_art_expressions.md` §8。

## 0. 總結

- 69 張表情差分裡，**68 張可以直接用**，對齊全部正確（和底圖 0 偏移）。
- **要修改 3 項**（§1）。修好就交，用同檔名覆蓋，不必等其他項目。
- 玄氏的人偶試作**通過**，請照同一規格畫其他人（§3）。

## 1. 要修改

| 優先 | 檔名 | 問題 | 修改方式 |
|---|---|---|---|
| 1 | `case0_atao_sick.webp`（阿桃・不舒服） | **整張圖被去掉顏色**：頭巾、衣服、碗、筷子都變成灰色 | 衣服和道具的顏色和底圖 `case0_atao` 完全一樣。只改臉：臉色蒼白、皺眉、冷汗。手上的碗可以照舊 |
| 2 | `char_maomao_fest.webp`、`char_maomao_fest_duanwu.webp`、`char_maomao_fest_chongyang.webp`、`char_maomao_fest_dongzhi.webp`（卯卯・節日化妝） | 紅色的**花鈿畫在右眼上方、瀏海邊緣**，看起來像臉上的胎記或傷 | 花鈿移到**額頭正中央、兩眉之間**。瀏海遮住的話，從瀏海的空隙露出來。4 張的位置要一致 |
| 3 | `char_xuanshi_cold.webp`（玄氏・冷峻） | 臉色整片偏灰白，和底圖及其他表情的膚色不一致 | 膚色照底圖 `char_xuanshi`。冷峻用眼神、眉毛、嘴角表現 |

## 2. 可改可不改（優先度低）

| 檔名 | 說明 |
|---|---|
| `case4_linclerk.webp`（林書吏・底圖） | 底圖本身就在打瞌睡（頭旁有泡泡），所以 `case4_linclerk_sleepy` 和底圖幾乎一樣。建議把**底圖改成醒著的平常表情**，`sleepy` 維持現在這張 |
| `case4_sujieyu.webp`（蘇婕妤・底圖） | fix3 時提過：臉的下半部偏灰。`case4_sujieyu_sad`、`case4_sujieyu_sick` 也沿用了同樣的膚色。想表現落寞可以保留，但膚色請和上半臉一致 |

下面 6 張和底圖差異比較小，但在遊戲的對白框裡看得出來，**不用重畫**：`case1_bitao_guarded`、`case1_guardchen_recall`、`case1_suneunuch_sniff`、`case4_shenyun_cold`、`char_handang_stern`、`char_xuejuan_soft`。

## 3. 地圖人偶：試作通過，請繼續畫

`sprite_xuanshi.webp` 規格全部符合：

- 5 格、每格 128×160、透明背景、深色描邊，13 KB。
- 腳底踩在離下緣 8px 的線上；第 3、5 格騰空，有彈跳感；身體水平置中。
- 在遊戲裡實測：走路動畫、往左翻轉、未認識時的剪影都正常。縮到 40px 高，靠深綠長髮和藍袍認得出是玄氏。

請照同一規格繼續畫（`docs/yakushi_art_sprites.md` §4 的第 2、3 步）：

1. 其餘 5 位主要人物：`sprite_handang`、`sprite_qin`、`sprite_xiaoman`、`sprite_zhou`、`sprite_liang`。
2. 6 種路人：`sprite_w_eunuch`、`sprite_w_maid`、`sprite_w_guard`、`sprite_w_old`、`sprite_w_peddler`、`sprite_w_runner`。路人的顏色比主要人物素一點。
3. 每個人在 40px 高時要分得出來：靠髮型、衣服顏色、手上拿的東西（韓當的佩刀、周太醫的藥箱、小宦官的卷軸等）。

## 4. 交圖

- 檔名不變，用同檔名覆蓋；新的人偶放在 `sprites/`。
- 照舊附 `index.html` 對照頁：表情差分排在底圖旁邊；人偶放一行，播放走路動畫，並標出腳底基準線。
