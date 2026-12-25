# 我不會唱歌（utau）新題型實作計畫

> **給執行者：** 使用 superpowers:executing-plans 或 superpowers:subagent-driven-development 逐項執行。步驟用核取方塊追蹤。

**目標：** 讓使用者只要製作音檔、放進資料夾，就能把四種新題型加進現有題庫。

**做法：** 新增一支工具 `extra_kit.py`，負責匯出素材、自動做大小調互換、把成品打包成「追加包」。遊戲匯入追加包時合併，不覆蓋已有的版本。試聽通過的題型才加進遊戲。

**技術：** Python 3.11（`tools/utau_clips/.venv`）、Vanilla ES5、IndexedDB、Playwright。

**規格：** [utau_new_variants_spec.md](../../utau_new_variants_spec.md)

**狀態：** 尚未實作。以下程式碼已在專案外的副本實際執行過（2026-12-25），結果見文末。

## 共通限制

- 音檔、`work/`、`cache/`、`out/` 不進 Git；歌曲素材不公開。
- 改 `site_src/`、`static_src/` 後要跑 `py -3 generate.py`。
- 遊戲 JS 用 ES5；字串三語都要有，前綴 `ut_`。
- 提交訊息用繁體中文；每次推送遞增 `site_src/version.py`；只推 `private`。
- 改完程式要給 `qa` subagent 檢查。
- 不需要改 `build_pack.py`：現有題庫包的製作流程不受影響。

## 檔案

| 檔案 | 動作 | 內容 |
| --- | --- | --- |
| `tools/utau_clips/mode_swap.py` | 新增 | 大小調互換的純函式 |
| `tools/utau_clips/mode_swap_check.py` | 新增 | 上面的檢查 |
| `tools/utau_clips/extra_kit.py` | 新增 | 匯出素材、做 `mode_swap`、打包追加包 |
| `.gitignore` | 修改 | 忽略 `tools/utau_clips/work/` |
| `static_src/utau_pack.js` | 修改 | 合併匯入、保存製作工具 `by` |
| `static_src/utau.js` | 修改 | 依版本與 `by` 顯示標示 |
| `static_src/utau_songs.js` | 修改 | 新題型 |
| `site_src/i18n_data_{zh,ja,en}.py` | 修改 | 三則標示 |
| `tools/utau_check/ui_check.js` | 修改 | 追加包與標示的檢查 |

---

### Task 1：大小調互換

**介面：**
- `parse_key("A minor") -> (9, "minor")`
- `key_from_chroma(chroma) -> (主音, "major"|"minor")`
- `swap_mode(notes, tonic, mode) -> notes`
- `changed_ratio(before, after) -> float`

- [ ] **步驟 1：** 新增檢查 `tools/utau_clips/mode_swap_check.py`

```python
"""mode_swap 的檢查：python tools/utau_clips/mode_swap_check.py"""
import numpy as np

import mode_swap as m

scale = [(i * 0.5, 0.5, p) for i, p in enumerate([60, 62, 64, 65, 67, 69, 71])]
minor = m.swap_mode(scale, 0, "major")
assert [n[2] for n in minor] == [60, 62, 63, 65, 67, 68, 70]
assert [n[:2] for n in minor] == [n[:2] for n in scale], "節奏不變"
assert m.swap_mode(minor, 0, "minor") == scale, "換回來要一樣"
assert m.swap_mode([(0, 1, 59)], 0, "minor") == [(0, 1, 59)], "小調裡已升高的第 7 級不動"
assert abs(m.changed_ratio(scale, minor) - 3 / 7) < 1e-9
assert m.changed_ratio([], []) == 0.0
assert m.parse_key("F# minor") == (6, "minor")
for bad in ("H major", "A dorian"):
    try:
        m.parse_key(bad)
    except ValueError:
        pass
    else:
        raise AssertionError(bad)
for tonic in range(12):
    assert m.key_from_chroma(np.roll(m.MAJOR, tonic)) == (tonic, "major")
    assert m.key_from_chroma(np.roll(m.MINOR, tonic)) == (tonic, "minor")
print("mode_swap OK")
```

- [ ] **步驟 2：** 執行，確認失敗（`No module named 'mode_swap'`）

```powershell
tools\utau_clips\.venv\Scripts\python.exe tools\utau_clips\mode_swap_check.py
```

- [ ] **步驟 3：** 新增 `tools/utau_clips/mode_swap.py`

```python
"""大小調互換（mode_swap）：主音與節奏不變，只改第 3、6、7 級音。純函式，不碰檔案。"""

from __future__ import annotations

import numpy as np

NAMES = ("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B")
# 與主音的半音距離 → 改成的距離
TO_MINOR = {4: 3, 9: 8, 11: 10}
TO_MAJOR = {3: 4, 8: 9, 10: 11}
MIN_CHANGED = 0.15  # 被改到的音（以時間計）低於這個比例就聽不出差別，不做
# Krumhansl–Kessler 調性輪廓
MAJOR = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
MINOR = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])

Note = tuple[float, float, int]


def parse_key(text: str) -> tuple[int, str]:
    """"A minor" → (9, "minor")。songs.json 的 key 欄位用這個格式（升記號 #，不用降記號）。"""
    name, mode = text.split()
    if name not in NAMES or mode not in ("major", "minor"):
        raise ValueError(f"看不懂的調：{text}（格式例：A minor、F# major）")
    return NAMES.index(name), mode


def key_from_chroma(chroma: np.ndarray) -> tuple[int, str]:
    """12 個音級的能量 → 最像的調。"""
    best = max(
        (float(np.corrcoef(np.roll(profile, tonic), chroma)[0, 1]), tonic, mode)
        for mode, profile in (("major", MAJOR), ("minor", MINOR))
        for tonic in range(12)
    )
    return best[1], best[2]


def swap_mode(notes: list[Note], tonic: int, mode: str) -> list[Note]:
    table = TO_MINOR if mode == "major" else TO_MAJOR
    out = []
    for start, dur, pitch in notes:
        degree = (pitch - tonic) % 12
        out.append((start, dur, pitch + table.get(degree, degree) - degree))
    return out


def changed_ratio(before: list[Note], after: list[Note]) -> float:
    total = sum(n[1] for n in before)
    return sum(a[1] for a, b in zip(before, after) if a[2] != b[2]) / total if total else 0.0
```

- [ ] **步驟 4：** 再執行步驟 2 的指令，預期 `mode_swap OK`
- [ ] **步驟 5：** 提交 `feat(utau): 大小調互換的改音與調性判斷`

### Task 2：素材匯出與追加包

**介面：**
- 使用 Task 1 的四個函式，以及 `build_pack` 既有的 `separate`、`crepe_notes`、`synth_chip`、`finish`、`encode`、`write_pack`。
- 產出 `out/utau_pack_extra.zip`，`manifest.json` 多兩個欄位：最上層 `"merge": true`、歌曲的 `"by": {"zh_sing": "yingmusic"}`（只有含 `zh_sing` 的歌）。

- [ ] **步驟 1：** `.gitignore` 的 `tools/utau_clips/out/` 下一行加上 `tools/utau_clips/work/`
- [ ] **步驟 2：** 新增 `tools/utau_clips/extra_kit.py`

```python
"""新題型的素材匯出與追加包（規格：docs/utau_new_variants_spec.md）。

  extra_kit.py export --only <歌曲 id>   匯出 work/<來源雜湊>_<歌名>/（原曲、人聲、伴奏各 30 秒）
  extra_kit.py mode   --only <歌曲 id>   用匯出的素材做 mode_swap.wav
  extra_kit.py pack                      把 work/ 裡放好的成品打包成 out/utau_pack_extra.zip（合併匯入）
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

import build_pack as bp
import mode_swap
import zh_voice

WORK = bp.HERE / "work"
SECONDS = 30.0
EXTRA = ("zh_sing", "mode_swap", "cover_enka", "cover_jazz", "cover_metal", "backing")
SUFFIXES = (".wav", ".flac", ".m4a")
MIN_DB = -40  # 與 build_pack 的「幾乎沒有人聲」同一個門檻


def folder(song: dict) -> Path:
    """用來源雜湊開頭，歌名改了也找得到同一個資料夾。"""
    key = bp.source_key(song["source"])
    found = sorted(WORK.glob(f"{key}_*"))
    title = re.sub(r"[^\w-]+", "_", song["t"])[:40]
    return found[0] if found else WORK / f"{key}_{title}"


def deliverables(path: Path) -> dict[str, Path]:
    return {v: path / f"{v}{s}" for v in EXTRA for s in reversed(SUFFIXES) if (path / f"{v}{s}").exists()}


def fit(audio: np.ndarray, seconds: float) -> np.ndarray:
    n = int(seconds * bp.SR)
    return np.pad(audio[:n], ((0, max(0, n - len(audio))), (0, 0)))


def export(song: dict) -> Path:
    if song["start"] is None:
        raise ValueError("還沒有裁切起點，請先跑 build_pack.py")
    start = float(song["start"])
    audio = bp.load_audio(bp.fetch_source(song))
    a = max(0, int((start - bp.PAD) * bp.SR))
    segment = audio[a: int((start + SECONDS + bp.PAD) * bp.SR)]
    lead = int(start * bp.SR) - a
    stems = bp.separate(segment)
    out = folder(song)
    out.mkdir(parents=True, exist_ok=True)
    tracks = {"original30": segment, "vocal30": stems["vocals"],
              "instrumental30": stems["drums"] + stems["bass"] + stems["other"]}
    for name, data in tracks.items():
        sf.write(str(out / f"{name}.wav"), fit(data[lead:], SECONDS), bp.SR)
    info = {"id": song["id"], "start": start, "seconds": SECONDS}
    (out / "info.json").write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding="utf-8")
    return out


def make_mode(song: dict, clip: float = 15.0) -> str:
    """做 mode_swap.wav，回傳判斷出的調；不適合做時丟 ValueError。"""
    import librosa

    path = folder(song)
    notes = bp.crepe_notes(bp.load_audio(path / "vocal30.wav")[: int(clip * bp.SR)])
    if len(notes) < 8:
        raise ValueError(f"旋律音符只有 {len(notes)} 個")
    if song.get("key"):
        tonic, mode = mode_swap.parse_key(song["key"])
    else:
        mono = bp.load_audio(path / "instrumental30.wav").mean(axis=1)
        tonic, mode = mode_swap.key_from_chroma(librosa.feature.chroma_cqt(y=mono, sr=bp.SR).mean(axis=1))
    swapped = mode_swap.swap_mode(notes, tonic, mode)
    ratio = mode_swap.changed_ratio(notes, swapped)
    if ratio < mode_swap.MIN_CHANGED:
        raise ValueError(f"只有 {ratio:.0%} 的音被改到")
    sf.write(str(path / "mode_swap.wav"), bp.synth_chip(swapped, clip), bp.SR)
    return f"{mode_swap.NAMES[tonic]} {mode}，改動 {ratio:.0%}"


def build_clips(song: dict) -> dict[str, Path]:
    """成品 → 統一音量與長度的 .m4a。每次重做：成品可能換過，轉檔一首不到幾秒。"""
    src = folder(song)
    out = bp.CACHE / "extra" / bp.source_key(song["source"])
    out.mkdir(parents=True, exist_ok=True)
    tmp = out / "tmp.wav"
    made = {}
    for name, path in deliverables(src).items():
        audio = bp.load_audio(path)
        if bp.rms_db(audio) < MIN_DB:
            bp.log(f"    {name} 幾乎沒有聲音，略過")
            continue
        audio = fit(audio, min(SECONDS, len(audio) / bp.SR) if name == "mode_swap" else SECONDS)
        made[name] = out / f"{name}.m4a"
        bp.encode(bp.finish(audio), made[name], tmp)
        if name == "zh_sing":
            inst = fit(bp.load_audio(src / "instrumental30.wav"), SECONDS).mean(axis=1)
            made["zh_sing_inst"] = out / "zh_sing_inst.m4a"
            bp.encode(bp.finish(zh_voice.over_backing(audio.mean(axis=1), inst, 0.5)), made["zh_sing_inst"], tmp)
    tmp.unlink(missing_ok=True)
    return made


def pack(songs: list[dict], out: Path) -> int:
    manifest = {"format": bp.PACK_FORMAT, "version": bp.PACK_VERSION, "clipSeconds": SECONDS, "merge": True, "songs": []}
    files = []
    for song in songs:
        clips = build_clips(song)
        if not clips:
            continue
        bp.log(f"{song['t']}：{', '.join(clips)}")
        arcs = {name: f"clips/{bp.source_key(song['source'])}/{name}.m4a" for name in clips}
        files += [(clips[name], arcs[name]) for name in clips]
        item = {k: song[k] for k in ("id", "t", "a", "y", "r", "c", "start")}
        item["clips"] = arcs
        if "zh_sing" in clips:
            item["by"] = {"zh_sing": "yingmusic"}
        manifest["songs"].append(item)
    if manifest["songs"]:
        bp.write_pack(out, manifest, files)
    return len(manifest["songs"])


def main() -> None:
    parser = argparse.ArgumentParser(description="新題型：素材匯出與追加包")
    parser.add_argument("command", choices=("export", "mode", "pack"))
    parser.add_argument("--only", action="append", help="歌曲 id（可重複）；export、mode 必填")
    parser.add_argument("--out", default=str(bp.OUT / "utau_pack_extra.zip"))
    args = parser.parse_args()
    if args.command != "pack" and not args.only:
        parser.error("export、mode 需要 --only")
    catalog = bp.song_catalog()
    songs = []
    for entry in bp.load_entries(bp.HERE / "songs.json"):
        if entry.get("exclude") or not (entry.get("url") or entry.get("file")):
            continue
        song = {**bp.resolve_entry(entry, catalog), "key": entry.get("key")}
        if song["id"] in args.only if args.only else folder(song).exists():
            songs.append(song)
    if args.only and len(songs) != len(set(args.only)):
        sys.exit("找不到這些 id：" + ", ".join(set(args.only) - {s["id"] for s in songs}))
    if args.command == "pack":
        count = pack(songs, Path(args.out))
        sys.exit(None if count else "work/ 裡沒有成品")
    failed = False
    for song in songs:
        try:
            bp.log(f"{song['t']}：{export(song) if args.command == 'export' else make_mode(song)}")
        except Exception as exc:
            failed = True
            bp.log(f"{song['t']}：失敗（{exc}）")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
```

- [ ] **步驟 3：** 用一首歌走完流程

```powershell
$py = "tools\utau_clips\.venv\Scripts\python.exe"
& $py tools\utau_clips\extra_kit.py export --only "ja:海色"
& $py tools\utau_clips\extra_kit.py mode --only "ja:海色"
& $py tools\utau_clips\extra_kit.py pack
```

預期：`work/<來源雜湊>_海色/` 有 `original30.wav`、`vocal30.wav`、`instrumental30.wav`、`info.json`、`mode_swap.wav`；`out/utau_pack_extra.zip` 的 `manifest.json` 有 `"merge": true`。

- [ ] **步驟 4：** 錯誤處理：`export --only "ja:不存在"` 要顯示「找不到這些 id」並以代碼 1 結束
- [ ] **步驟 5：** `tools/utau_clips/README.md` 加上步驟 3 的三個指令，說明成品檔名照規格 2.2
- [ ] **步驟 6：** 提交 `feat(utau): 新題型素材匯出與追加包工具`

### Task 3：試做與試聽（關卡，由使用者決定）

- [ ] **步驟 1（Claude）：** 選 3 首（慢歌、快歌、和聲明顯各一首），匯出素材、做好 `mode_swap`，並各寫一份中文填詞存成該資料夾的 `lyrics.txt`
- [ ] **步驟 2（使用者）：** 依規格第 3、5 節做 `zh_sing.wav`、`cover_enka.wav`、`cover_jazz.wav`、`cover_metal.wav`，放回資料夾
- [ ] **步驟 3（Claude）：** 分離和聲。工具裝在獨立環境，避免動到現有的 torch 版本

```powershell
py -3 -m venv tools\utau_clips\work\.venv-sep
tools\utau_clips\work\.venv-sep\Scripts\pip install "audio-separator[cpu]"
tools\utau_clips\work\.venv-sep\Scripts\audio-separator "<資料夾>\vocal30.wav" --ensemble_preset karaoke --output_dir "<資料夾>\out_backing" --output_format WAV
```

兩個輸出檔都聽過，把沒有主唱的那個複製成 `backing.wav`。

- [ ] **步驟 4（使用者）：** 試聽，每種題型決定採用、修改或放棄。**沒有通過的題型不進 Task 4。**

### Task 4：遊戲端

- [ ] **步驟 1：** 先套用下面差異中 `tools/utau_check/ui_check.js` 的部分，建置後執行，確認失敗（畫面上沒有 `#ut-variant-cover_jazz`）
- [ ] **步驟 2：** 套用其餘差異。刪掉沒有通過試聽的題型：`VARIANTS` 的項目、對應標示、測試中的 id；若 `cover_jazz` 沒通過，測試改用任一個採用的新題型

```diff
diff --git a/site_src/i18n_data_en.py b/site_src/i18n_data_en.py
index 4017fbb..53ee2d8 100644
--- a/site_src/i18n_data_en.py
+++ b/site_src/i18n_data_en.py
@@ -2390,6 +2390,9 @@ STRINGS_EN: dict[str, str] = {
     "ut_hint_on": "Backing track added",
     "ut_hist_hint": "used a hint",
     "ut_ai_credit": "AI singing voice: Ria, Qixuan (DiffSinger)",
+    "ut_ym_credit": "AI singing voice: YingMusic-Singer-Plus (CC BY 4.0)",
+    "ut_cover_credit": "AI-generated cover: ACE-Step 1.5",
+    "ut_backing_credit": "Source separation: UVR",
     "ut_vv_credit": "AI singing voice: VOICEVOX:Kurono Takehiro, VOICEVOX:Shikoku Metan",
     "ut_acap_bbox_credit": "Beatbox samples: unfa (CC0)",
     "ut_acap_bass_credit": "AI singing voice: VOICEVOX:Aoyama Ryusei / Beatbox samples: unfa (CC0)",
diff --git a/site_src/i18n_data_ja.py b/site_src/i18n_data_ja.py
index 5f7051d..db8c269 100644
--- a/site_src/i18n_data_ja.py
+++ b/site_src/i18n_data_ja.py
@@ -2390,6 +2390,9 @@ STRINGS_JA: dict[str, str] = {
     "ut_hint_on": "伴奏を追加済み",
     "ut_hist_hint": "ヒント使用",
     "ut_ai_credit": "AI合成歌声：Ria／狸安、綺萱（DiffSinger）",
+    "ut_ym_credit": "AI合成歌声：YingMusic-Singer-Plus（CC BY 4.0）",
+    "ut_cover_credit": "AI生成カバー：ACE-Step 1.5",
+    "ut_backing_credit": "音源分離：UVR",
     "ut_vv_credit": "AI合成歌声：VOICEVOX:玄野武宏、VOICEVOX:四国めたん",
     "ut_acap_bbox_credit": "ボイパ音源：unfa（CC0）",
     "ut_acap_bass_credit": "AI合成歌声：VOICEVOX:青山龍星／ボイパ音源：unfa（CC0）",
diff --git a/site_src/i18n_data_zh.py b/site_src/i18n_data_zh.py
index 583338c..566ea4a 100644
--- a/site_src/i18n_data_zh.py
+++ b/site_src/i18n_data_zh.py
@@ -2397,6 +2397,9 @@ STRINGS_ZH: dict[str, str] = {
     "ut_hint_on": "已加上伴奏",
     "ut_hist_hint": "用了提示",
     "ut_ai_credit": "AI 合成歌聲：Ria／狸安、綺萱（DiffSinger）",
+    "ut_ym_credit": "AI 合成歌聲：YingMusic-Singer-Plus（CC BY 4.0）",
+    "ut_cover_credit": "AI 生成翻唱：ACE-Step 1.5",
+    "ut_backing_credit": "音源分離：UVR",
     "ut_vv_credit": "AI 合成歌聲：VOICEVOX:玄野武宏、VOICEVOX:四国めたん",
     "ut_acap_bbox_credit": "B-box 音源：unfa（CC0）",
     "ut_acap_bass_credit": "AI 合成歌聲：VOICEVOX:青山龍星／B-box 音源：unfa（CC0）",
diff --git a/static_src/utau.js b/static_src/utau.js
index dfbc899..471cafb 100644
--- a/static_src/utau.js
+++ b/static_src/utau.js
@@ -184,7 +184,7 @@
       categories: draft.categories.slice(),
       variants: draft.variants.slice(),
       packSongs: draft.mode === "advanced" ? (packSongs || []).map(function (s) {
-        return { id: s.id, t: s.t, a: s.a, y: s.y, r: s.r, c: s.c, clips: s.clips, variants: s.variants };
+        return { id: s.id, t: s.t, a: s.a, y: s.y, r: s.r, c: s.c, clips: s.clips, variants: s.variants, by: s.by };
       }) : [],
       clipSeconds: Number(draft.clipSeconds) || 0,
       randomSpeed: !!draft.randomSpeed
@@ -543,6 +543,16 @@
     return song.a + "（" + song.y + (region ? "・" + lt(region.name) : "") + (category ? "・" + lt(category.name) : "") + "）";
   }
 
+  // 目前版本要標示的製作工具（沒有就 null）。中文歌聲有新舊兩種做法，看題庫包記錄的 by
+  function creditKey(variant, song) {
+    if (variant === "zh_sing") return song && song.by && song.by.zh_sing === "yingmusic" ? "ut_ym_credit" : "ut_ai_credit";
+    if (variant === "ja_sing") return "ut_vv_credit";
+    if (/^acap_/.test(variant)) return "ut_" + variant + "_credit";
+    if (/^cover_/.test(variant)) return "ut_cover_credit";
+    if (variant === "backing") return "ut_backing_credit";
+    return null;
+  }
+
   function renderAdvancedTopic() {
     var cur = state.current;
     var song = currentPackSong();
@@ -596,9 +606,8 @@
       ]));
     }
     // 聲庫／角色的使用規約要求標示名稱
-    if (cur.variant === "zh_sing") panel.appendChild(el("p", { class: "ut-muted", id: "ut-ai-credit", text: t("ut_ai_credit") }));
-    if (cur.variant === "ja_sing") panel.appendChild(el("p", { class: "ut-muted", id: "ut-ai-credit", text: t("ut_vv_credit") }));
-    if (/^acap_/.test(cur.variant)) panel.appendChild(el("p", { class: "ut-muted", id: "ut-ai-credit", text: t("ut_" + cur.variant + "_credit") }));
+    var credit = creditKey(cur.variant, song);
+    if (credit) panel.appendChild(el("p", { class: "ut-muted", id: "ut-ai-credit", text: t(credit) }));
 
     // 提示：公開年代或歌手
     if (song && !ui.revealed) {
diff --git a/static_src/utau_pack.js b/static_src/utau_pack.js
index ee2656f..e4a81ed 100644
--- a/static_src/utau_pack.js
+++ b/static_src/utau_pack.js
@@ -159,6 +159,19 @@
     });
   }
 
+  // 追加包（manifest.merge）：保留這首歌已匯入的版本，只加上或換掉包裡有的版本；一般題庫包照舊整首覆蓋
+  function mergeSong(old, next) {
+    if (!old) return next;
+    var clips = Object.assign({}, old.clips, next.clips);
+    var by = Object.assign({}, old.by);
+    next.variants.forEach(function (v) { delete by[v]; });
+    return Object.assign({}, old, next, {
+      clips: clips,
+      variants: old.variants.concat(next.variants.filter(function (v) { return old.variants.indexOf(v) < 0; })),
+      by: Object.assign(by, next.by)
+    });
+  }
+
   // ---------------- 公開 API ----------------
 
   // 匯入題庫包 zip → { added, total, persisted }
@@ -193,7 +206,11 @@
           clips.put(file.slice(entry.offset, entry.offset + entry.size, "audio/mp4"), path);
           names.push(variant);
         });
-        songs.put({ id: song.id, t: song.t, a: song.a, y: song.y, r: song.r, c: song.c, clips: song.clips, variants: names });
+        var next = { id: song.id, t: song.t, a: song.a, y: song.y, r: song.r, c: song.c, clips: song.clips,
+          variants: names, by: song.by || {} };
+        if (!manifest.merge) { songs.put(next); return; }
+        var old = songs.get(song.id);
+        old.onsuccess = function () { songs.put(mergeSong(old.result, next)); };
       });
       return txDone(tx);
     }).then(function () {
diff --git a/static_src/utau_songs.js b/static_src/utau_songs.js
index 6111972..9dbd479 100644
--- a/static_src/utau_songs.js
+++ b/static_src/utau_songs.js
@@ -115,6 +115,36 @@
       name: { zh: "只有 B-box", ja: "ボイパのみ", en: "Beatbox only" },
       desc: { zh: "原曲的鼓改成口技，只剩節奏，超高難度", ja: "ドラムをボイパに置き換えたリズムだけ。超高難度", en: "The drums redone as beatbox, rhythm only. Very hard!" }
     },
+    {
+      id: "mode_swap",
+      level: "hard",
+      name: { zh: "大小調互換", ja: "長調・短調チェンジ", en: "Major/minor swap" },
+      desc: { zh: "明亮的歌變憂鬱、憂鬱的歌變明亮，節奏不變", ja: "明るい曲は切なく、切ない曲は明るく。リズムはそのまま", en: "Bright songs turn sad and sad songs turn bright. Same rhythm" }
+    },
+    {
+      id: "cover_enka",
+      level: "hard",
+      name: { zh: "翻唱：演歌", ja: "カバー：演歌", en: "Cover: enka" },
+      desc: { zh: "AI 改成演歌風", ja: "AIが演歌風にアレンジ", en: "AI cover in enka style" }
+    },
+    {
+      id: "cover_jazz",
+      level: "hard",
+      name: { zh: "翻唱：爵士", ja: "カバー：ジャズ", en: "Cover: jazz" },
+      desc: { zh: "AI 改成爵士風", ja: "AIがジャズ風にアレンジ", en: "AI cover in jazz style" }
+    },
+    {
+      id: "cover_metal",
+      level: "hard",
+      name: { zh: "翻唱：重金屬", ja: "カバー：メタル", en: "Cover: metal" },
+      desc: { zh: "AI 改成重金屬風", ja: "AIがメタル風にアレンジ", en: "AI cover in metal style" }
+    },
+    {
+      id: "backing",
+      level: "hard",
+      name: { zh: "只聽和聲", ja: "コーラスだけ", en: "Backing vocals only" },
+      desc: { zh: "拿掉主唱與伴奏，只剩和音", ja: "メインボーカルと伴奏を消してコーラスだけ", en: "No lead singer, no band. Just the harmonies" }
+    },
     {
       id: "reverse",
       level: "hard",
diff --git a/tools/utau_check/ui_check.js b/tools/utau_check/ui_check.js
index 0112b98..92c4c31 100644
--- a/tools/utau_check/ui_check.js
+++ b/tools/utau_check/ui_check.js
@@ -85,6 +85,22 @@ function makeTestPack() {
   return file;
 }
 
+// 追加包（merge）：只有新題型，紅蓮華的舊版本不能被蓋掉
+function makeMergePack() {
+  var names = ["zh_sing", "zh_sing_inst", "cover_jazz"];
+  var clips = {};
+  var files = names.map(function (v) {
+    clips[v] = "clips/aaa/" + v + ".m4a";
+    return { name: clips[v], data: Buffer.from("new-audio-" + v) };
+  });
+  var manifest = { format: "pritest-utau-pack", version: 1, clipSeconds: 30, merge: true, songs: [
+    { id: "ja:紅蓮華", t: "紅蓮華", a: "LiSA", y: 2019, r: "ja", c: "anime", clips: clips, by: { zh_sing: "yingmusic" } }] };
+  files.unshift({ name: "manifest.json", data: Buffer.from(JSON.stringify(manifest), "utf8") });
+  var file = path.join(os.tmpdir(), "utau_test_merge_pack.zip");
+  fs.writeFileSync(file, storedZip(files));
+  return file;
+}
+
 (async function main() {
   var packFile = makeTestPack();
   var browser = await chromium.launch();
@@ -158,6 +174,20 @@ function makeTestPack() {
     return m && m.textContent.indexOf("2") >= 0 && document.getElementById("ut-pool-size");
   });
   assert.ok((await page.textContent("#ut-pack-status")).indexOf("2") >= 0);
+  // 追加包：舊版本留著、同名版本換新、新版本加上去
+  await page.setInputFiles("#ut-pack-file", makeMergePack());
+  await page.waitForFunction(function () {
+    var box = document.getElementById("ut-variant-cover_jazz");
+    return box && box.parentNode.textContent.indexOf("（1）") >= 0;
+  });
+  var merged = await page.evaluate(async function () {
+    var all = await window.PriTestUtauPack.list();
+    var song = all.filter(function (s) { return s.id === "ja:紅蓮華"; })[0];
+    var text = async function (v) { return (await window.PriTestUtauPack.getClip(song, v)).text(); };
+    return { count: all.length, variants: song.variants.length, by: song.by, zh: await text("zh_sing"), acap: await text("acap_full") };
+  });
+  assert.deepStrictEqual(merged, { count: 2, variants: 18, by: { zh_sing: "yingmusic" },
+    zh: "new-audio-zh_sing", acap: "fake-audio-aaa-acap_full" });
   // 進階模式沒有出題者：3 人的計分表是 4 列（0〜3 人答對），沒有 AI 加分欄
   assert.strictEqual(await page.locator(".ut-score-input").count(), 4, "advanced table has players + 1 rows");
   assert.strictEqual(await page.locator("#ut-ai-bonus").count(), 0, "no AI bonus in advanced mode");
@@ -187,7 +217,8 @@ function makeTestPack() {
   var allIds = await page.evaluate(function () { return window.PriTestUtauSongs.variants.map(function (v) { return v.id; }); });
   for (var id of allIds) await page.check("#ut-variant-" + id);
   // 留純樂器、純人聲、極端變快、鼓＋貝斯（4 種，用來驗證最多挑 3 種）；只留動漫
-  for (var v of ["other", "chip", "vocal_rev", "reverse", "zh_sing", "ja_sing", "acap_full", "acap_bass", "acap_bbox"]) await page.uncheck("#ut-variant-" + v);
+  for (var v of ["other", "chip", "vocal_rev", "reverse", "zh_sing", "ja_sing", "acap_full", "acap_bass", "acap_bbox",
+    "mode_swap", "cover_enka", "cover_jazz", "cover_metal", "backing"]) await page.uncheck("#ut-variant-" + v);
   assert.strictEqual(await page.$("#ut-variant-zh_read"), null);  // 中文朗讀已拿掉（2026-10-17）
   await page.uncheck("#ut-cat-screen");
   assert.ok((await page.textContent("#ut-pool-size")).indexOf("1") >= 0);
@@ -263,6 +294,7 @@ function makeTestPack() {
   await page.waitForSelector("#ut-btn-play:not([disabled])");
   assert.ok(await page.locator("#ut-btn-hint[disabled]").isVisible(), "hint locked at first");
   assert.ok(await page.locator("#ut-ai-credit").isVisible(), "AI voice credit shown");
+  assert.ok((await page.textContent("#ut-ai-credit")).indexOf("YingMusic") >= 0, "credit follows the tool recorded in the pack");
   for (var n = 0; n < 5; n++) await page.dispatchEvent("#ut-btn-play", "click");
   s = await debugState(page);
   assert.strictEqual(s.current.plays, 5);
```

- [ ] **步驟 3：** 建置與檢查

```powershell
py -3 generate.py
node tools/utau_check/core_check.js
py -3 -m http.server 8942 --directory dist   # 另開一個視窗
node tools/utau_check/ui_check.js
```

預期 `utau core_check OK (530 songs)` 與 `utau ui_check OK`。

- [ ] **步驟 4：** 更新 `docs/utau_game_design.md`：1.4 的分級表、5.2 的 `merge`／`by`、5.3 第 5 點的合併規則
- [ ] **步驟 5：** 交給 `qa` 檢查，修正後遞增版本號、提交、推送 `private`

### Task 5：量產

- [ ] **步驟 1（Claude）：** 匯出使用者指定的歌，寫好中文填詞
- [ ] **步驟 2（使用者）：** 分批製作，每批約 30 首，試聽後放回資料夾
- [ ] **步驟 3：** `extra_kit.py pack` 打包，在遊戲匯入，抽查 3 首：新題型能播放，舊題型仍在

## 已驗證與未驗證

| 項目 | 結果 |
| --- | --- |
| `mode_swap_check.py` | 通過 |
| 匯出、`mode`、`pack` 實跑 2 首（三日月、海色） | 通過，長度與音量符合規格 |
| 調性判斷是否正確、聽起來是否好玩 | **未驗證**，要試聽 |
| 遊戲端差異：建置、`core_check`、`ui_check` | 通過（追加包用假音檔測合併） |
| YingMusic、ACE-Step、和聲分離 | **未執行** |
