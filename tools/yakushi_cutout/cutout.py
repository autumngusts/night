"""少女藥師（yakushi）立繪離線去背：不透明的白底立繪 → 透明背景 WebP。

用法：
  py -3 tools/yakushi_cutout/cutout.py                 處理 static_src/images/yakushi/portraits 裡所有還不透明的立繪（直接覆寫）
  py -3 tools/yakushi_cutout/cutout.py --src A --out B 從 A 讀、寫到 B（不動原圖）
  個別修正寫在 overrides.json（檔名，結尾 * 表示同一人的所有表情；方框 [左, 上, 右, 下]，原圖像素）：
    grey  true＝灰白頭髮（髮絲間的淺色是頭髮的亮部，不當成縫隙）
    hair  頭髮到第幾列為止（預設 400），長髮的人要加大
    keep  方框裡被包圍的淺色區塊是人物（白衣領、眼白）    drop  方框裡被包圍的淺色區塊是底色
    skin  方框裡比底色暖的都是人物（沒有輪廓線的淺色手指）
    white 方框裡比底色亮的都是人物（沒有輪廓線的白布、毛領；第 5 個數字＝要亮多少，預設 3）
    clear 多邊形 [[x, y], …] 裡的淺色一律去掉（多淺算淺：clear_min，預設 185）

作法：1. 由邊緣往內找底色，擬合平滑的底色場（漸層底也可以）；2. 被頭髮、手臂包住的底色區塊另外判斷；
3. 和外側相連、比底色更亮的白色光邊也當底色；4. 邊緣像素解出透明度並扣掉混進去的底色（細髮絲保留、沒有白邊）。
2026-12-22 之前的白底原圖在 git 紀錄裡（git show 58311f9:static_src/images/yakushi/portraits/<檔名>），改規則要重做時從那裡取回。
新立繪：白底圖放進 portraits 後跑一次本工具即可；沒跑也能玩，瀏覽器會用 yakushi_cutout.js 即時去背（較粗糙）。
只需要 numpy、opencv-python、Pillow；部署流程（generate.py）不會用到。
"""
from __future__ import annotations

import argparse
import json
from multiprocessing import Pool
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
PORTRAITS = HERE.parents[1] / "static_src" / "images" / "yakushi" / "portraits"
NEAR = 7        # 和底色差多少以內算「可能是底色」
MIN_HOLE = 6    # 被包圍的區塊至少幾個像素才處理
HOLE_MED = 3.0  # 被包圍的區塊：色差中位數在這以內就是底色
HOLE_EDGE = 14  # 被包圍的亮塊離外側幾 px 以內，當成頭髮外圍的光邊去掉


def fit_poly(rgb: np.ndarray, mask: np.ndarray) -> np.ndarray:
    h, w = mask.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    yy, xx = yy / h, xx / w
    basis = np.stack([np.ones_like(xx), xx, yy, xx * yy, xx**2, yy**2, yy**3], -1)
    a = basis[mask][::7]
    return np.stack([basis @ np.linalg.lstsq(a, rgb[..., c][mask][::7], rcond=None)[0] for c in range(3)], -1)


def border_flood(near: np.ndarray) -> np.ndarray:
    """和上緣、左右緣相連的區域（下緣是衣服，不當起點）。"""
    _, lab = cv2.connectedComponents(near.astype(np.uint8), connectivity=4)
    ids = np.unique(np.concatenate([lab[0], lab[:, 0], lab[:, -1]]))
    return np.isin(lab, ids[ids > 0])


def local_bg(rgb: np.ndarray, mask: np.ndarray, fallback: np.ndarray) -> np.ndarray:
    m = mask.astype(np.float32)
    k = (0, 0)
    den = cv2.GaussianBlur(m, k, 14)
    num = cv2.GaussianBlur(rgb * m[..., None], k, 14)
    t = np.clip(den / 0.05, 0, 1)[..., None]
    return num / np.maximum(den, 1e-4)[..., None] * t + fallback * (1 - t)


def analyse(rgb: np.ndarray):
    h, w = rgb.shape[:2]
    sm = cv2.medianBlur(rgb.astype(np.uint8), 3).astype(np.float32)
    ref = np.median(rgb[:4].reshape(-1, 3), 0)
    bg = np.broadcast_to(ref, rgb.shape).astype(np.float32)
    # 由上往下逐列追蹤底色，再擬合成平滑的底色場
    track = np.zeros((h, 3), np.float32)
    r = ref.copy()
    for y in range(h):
        cands = [s.mean(0) for s in (sm[y, :4], sm[y, -4:]) if np.ptp(s, 0).max() <= 3]
        cands = [c for c in cands if np.abs(c - r).max() <= 6]
        if cands:
            r = r + 0.3 * (min(cands, key=lambda c: np.abs(c - r).max()) - r)
        track[y] = r
    bg = np.repeat(track[:, None], w, 1)
    for _ in range(3):
        mask = border_flood(np.abs(sm - bg).max(-1) <= NEAR)
        bg = local_bg(rgb, mask, fit_poly(rgb, mask) if mask.sum() > 5000 else bg)
    d = np.abs(sm - bg).max(-1)
    # 和底色一樣、或更亮的無彩色都算：原圖常在頭髮外圍畫一圈純白光邊
    df = sm - bg
    light = (df.min(-1) >= -NEAR) & ((np.ptp(df, -1) <= 12) | (sm.min(-1) >= 244))
    return sm, bg, d, light


def holes(d, light, outer):
    n, lab, st, _ = cv2.connectedComponentsWithStats((light & ~outer).astype(np.uint8), connectivity=4)
    out = []
    for i in range(1, n):
        if st[i, 4] >= MIN_HOLE:
            x, y, w, h, area = (int(v) for v in st[i])
            out.append({"id": i, "box": (x, y, w, h), "area": area, "med": float(np.median(d[y:y + h, x:x + w][lab[y:y + h, x:x + w] == i]))})
    return lab, out


def cut(rgb: np.ndarray, rule: dict) -> np.ndarray:
    rgb = rgb.astype(np.float32)
    h, w = rgb.shape[:2]
    sm, bg, d, light = analyse(rgb)
    for x0, y0, x1, y1, *margin in rule.get("white", []):   # 沒有輪廓線的白布、毛領：比底色亮就是人物
        light[y0:y1, x0:x1] &= (sm - bg).max(-1)[y0:y1, x0:x1] < (margin[0] if margin else 3)
    warm = (sm[..., 0] - sm[..., 2]) - (bg[..., 0] - bg[..., 2])
    for x0, y0, x1, y1 in rule.get("skin", []):    # 沒有輪廓線的淺膚色手指：比底色暖就是人物
        light[y0:y1, x0:x1] &= warm[y0:y1, x0:x1] < 5
    outer = border_flood(light)
    lab, hs = holes(d, light, outer)
    is_bg = outer.copy()
    near_out = cv2.distanceTransform((~outer).astype(np.uint8), cv2.DIST_L2, 5)
    for o in hs:
        x, y, bw, bh = o["box"]
        m = lab[y:y + bh, x:x + bw] == o["id"]
        py, px = np.argwhere(m)[o["area"] // 2] + (y, x)
        within = lambda key: any(x0 <= px <= x1 and y0 <= py <= y1 for x0, y0, x1, y1, *_ in rule.get(key, []))
        # 顏色就是底色，或貼著輪廓（髮絲圈住的光邊）→ 底色；keep 方框裡的白衣領、眼白等保留
        if within("drop") or (not within("keep") and (o["med"] <= HOLE_MED or near_out[y:y + bh, x:x + bw][m].min() <= HOLE_EDGE)):
            is_bg[y:y + bh, x:x + bw] |= m
    # 手動指定：多邊形內的淺色像素一律是底色（原圖把髮絲之間塗成白色、米色的地方）
    clear = np.zeros((h, w), np.uint8)
    for p in rule.get("clear", []):
        cv2.fillPoly(clear, [np.array(p, np.int32)], 1)
    is_bg |= (clear > 0) & (sm.min(-1) > rule.get("clear_min", 185))
    # 邊緣解混色：F＝附近最不像底色的顏色，alpha＝像素落在 底色→F 的哪裡
    b = is_bg.astype(np.uint8)
    band = cv2.dilate(b, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))) > 0
    diff = rgb - bg
    dist = np.sqrt((diff**2).sum(-1))
    best, F = np.where(is_bg, -1, dist), rgb.copy()
    for _ in range(3):
        nb, nF = best.copy(), F.copy()
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                s = np.roll(best, (dy, dx), (0, 1))
                m = s > nb
                nb[m] = s[m]
                nF[m] = np.roll(F, (dy, dx), (0, 1))[m]
        best, F = nb, nF
    v = F - bg
    a = np.clip((diff * v).sum(-1) / np.maximum((v**2).sum(-1), 1), 0, 1)
    a = np.clip((a - 0.06) / 0.86, 0, 1)
    # 淡色的人物邊緣（膚色、白衣）和底色差太小，解不準：改用離底色的距離，平滑地收 1px
    far = cv2.distanceTransform((~is_bg).astype(np.uint8), cv2.DIST_L2, 5)
    far = cv2.GaussianBlur(far, (0, 0), 0.8)
    geo = np.clip((far - 0.9) / 1.3, 0, 1)
    contrast = np.sqrt((v**2).sum(-1))
    t = np.clip((contrast - 60) / 60, 0, 1)
    alpha = np.where(band, a * t + geo * (1 - t), 1.0)
    alpha = np.where((far > 2.6) & ~is_bg, 1.0, alpha)
    lighter = (diff.min(-1) > -4) & (np.ptp(rgb, -1) < 30)      # 和底色一樣亮或更亮的像素，不可能是深色線條的邊緣
    alpha[is_bg & (lighter | (dist < 10))] = 0
    # 貼著底色的零星白點（光邊的殘餘、WebP 雜訊）
    df = rgb - bg
    dot = (alpha > 0) & (df.min(-1) >= -14) & (np.ptp(rgb, -1) < 34)
    for key in ("keep", "white"):
        for x0, y0, x1, y1, *_ in rule.get(key, []):
            dot[y0:y1, x0:x1] = False
    touch = cv2.dilate((alpha < 0.05).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    n, l2, st, _ = cv2.connectedComponentsWithStats(dot.astype(np.uint8), connectivity=8)
    hit = np.unique(l2[touch & dot])
    alpha[np.isin(l2, [i for i in hit if i and st[i, 4] < 60])] = 0
    # 輪廓線不透明，線的內側就一定不透明：白皮膚和黑線之間的過渡色剛好和底色一樣亮，不能挖掉
    raw = alpha.copy()
    for _ in range(4):
        up = alpha.copy()
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                nearer = np.roll(far, (dy, dx), (0, 1)) < far - 0.3
                up = np.where(nearer & ~is_bg, np.maximum(up, np.roll(alpha, (dy, dx), (0, 1))), up)
        alpha = up
    filled = (alpha - raw) > 0.3
    # 深色頭髮之間的細縫：底色和頭髮的混色，照比例變透明（灰白頭髮的人物不套用）
    if not rule.get("grey"):
        pale = ((rgb.min(-1) > 150) & (np.ptp(rgb, -1) < 34) & ~is_bg).astype(np.uint8)
        wide = cv2.morphologyEx(pale, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
        slit = (pale > 0) & (cv2.dilate(wide, np.ones((5, 5), np.uint8)) == 0) & (far < 7) & (F.max(-1) < 110)
        slit[rule.get("hair", 400):] = False
        for key in ("keep", "white"):
            for x0, y0, x1, y1, *_ in rule.get(key, []):
                slit[y0:y1, x0:x1] = False
        alpha[slit] = a[slit]
        filled |= slit
        dot |= slit
    # 零星碎點
    n, l2, st, _ = cv2.connectedComponentsWithStats((alpha > 0.1).astype(np.uint8), connectivity=8)
    for i in range(1, n):
        if st[i, 4] < 60:
            alpha[l2 == i] = 0
    A = alpha[..., None]
    col = np.where(A > 0.02, (rgb - (1 - A) * bg) / np.maximum(A, 0.02), F)
    # 半透明處改用旁邊人物的顏色（避免又變成白邊）
    col = np.where(((A < 0.95) & (A > 0.02)) | (filled & dot)[..., None], F, col)
    out = np.dstack([np.clip(col, 0, 255), alpha * 255]).round().astype(np.uint8)
    out[out[..., 3] == 0] = 0
    return out


def rule_for(rules: dict, name: str) -> dict:
    """overrides.json 的鍵可以是完整檔名，或結尾加 * 的前綴（同一人的各種表情共用）。"""
    out: dict = {}
    for k, v in rules.items():
        if k == name or (k.endswith("*") and name.startswith(k[:-1])):
            for kk, vv in v.items():
                out[kk] = out.get(kk, []) + vv if isinstance(vv, list) else vv
    return out


def job(args) -> str:
    f, dst, rule = args
    im = Image.open(f)
    if im.mode == "RGBA" and im.getextrema()[3][0] < 250:
        return ""   # 已經是透明圖
    res = cut(np.array(im.convert("RGB")), rule)
    Image.fromarray(res).save(dst, "WEBP", quality=90, alpha_quality=100, method=4)
    return f.stem


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", type=Path, default=PORTRAITS)
    ap.add_argument("--out", type=Path)
    ap.add_argument("names", nargs="*", help="只處理這些（不含副檔名，可用 * 結尾）")
    a = ap.parse_args()
    out = a.out or a.src
    out.mkdir(parents=True, exist_ok=True)
    rules = json.loads((HERE / "overrides.json").read_text(encoding="utf-8"))
    fs = [f for f in sorted(a.src.glob("*.webp")) if not a.names or any(f.match(n + ".webp") for n in a.names)]
    with Pool() as pool:
        done = [n for n in pool.imap(job, [(f, out / f.name, rule_for(rules, f.stem)) for f in fs]) if n]
    print(f"{len(done)} 張去背完成，{len(fs) - len(done)} 張已經是透明圖")


if __name__ == "__main__":
    main()
