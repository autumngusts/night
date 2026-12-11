"""把 static_src/images/sprites/ 的 sheet 量化成 256 色調色盤 PNG，縮小容量。

    py -3 tools/sprite_check/sprite_shrink.py            # 只列出會縮多少（不寫檔）
    py -3 tools/sprite_check/sprite_shrink.py --write    # 實際覆寫

為什麼是 256 色 PNG（2026-12-08）：
- 每張 sheet 只有一隻生物，配色集中，256 色＋Floyd–Steinberg 抖色在遊戲顯示尺寸下
  肉眼看不出差別，容量約減 70〜75%（boss_maris.png 2.47 MB → 0.63 MB）。
- 檔名與格式（PNG）不變，midnight_sprite.js／登錄表／sprite_verify 都不用改。
  tools/sprite_check/png.js 已支援讀 ctype 3（調色盤＋tRNS）。
- 有損 WebP 也能縮，但要改所有引用的副檔名，所以不用。

色數一定要維持 256：色數少時 Pillow 可能寫出 1/2/4bit PNG，png.js 只讀 8bit，
sprite_verify 的薄格檢查會靜默跳過。

已經是調色盤模式（P）的檔案會跳過，所以重跑是安全的。
新產出的 sheet（sprite_sheet_relay.js 等輸出的是 RGBA PNG）放進來之後再跑一次 --write。
"""
import io
import os
import sys

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SPRITE_DIR = os.path.join(ROOT, "static_src", "images", "sprites")


def shrink(path):
    src = Image.open(path)
    if src.mode == "P":
        return None
    im = src.convert("RGBA")
    q = im.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)
    buf = io.BytesIO()
    q.save(buf, "PNG", optimize=True)
    return buf.getvalue()


def main():
    write = "--write" in sys.argv
    before = after = 0
    changed = 0
    for name in sorted(os.listdir(SPRITE_DIR)):
        if not name.lower().endswith(".png"):
            continue
        path = os.path.join(SPRITE_DIR, name)
        size = os.path.getsize(path)
        data = shrink(path)
        before += size
        if data is None or len(data) >= size:
            after += size
            continue
        after += len(data)
        changed += 1
        if write:
            with open(path, "wb") as f:
                f.write(data)
    mb = 1024 * 1024
    print("%s %d 張：%.1f MB → %.1f MB" % ("已縮編" if write else "可縮編", changed, before / mb, after / mb))


if __name__ == "__main__":
    main()
