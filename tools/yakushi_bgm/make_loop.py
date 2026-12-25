"""少女藥師的獨語（yakushi）：把背景音樂剪成可循環的 mp3。

用法（借用 tools/utau_clips 的虛擬環境，裡面有 librosa 與 ffmpeg）：
  tools/utau_clips/.venv/Scripts/python.exe tools/yakushi_bgm/make_loop.py 原曲.mp3 輸出.mp3

做法：
1. 以拍為單位比較音色與和聲，找「前後文」與音量最像的兩個拍點 a（前段）、b（後段）。
2. 用波形互相關把 b 對齊到 a，循環長度 L＝b－a。
3. b 前面的 XFADE 秒淡入 a 前面的聲音，所以播到 b 時剛好接回 a。
4. 輸出＝開頭到 b（去掉最前面的靜音），後面再接 PAD 秒的 a 之後的內容。播放時從頭播，到 loopEnd 就跳回 loopStart。
   loopStart、loopEnd 都比 a、b 晚 PAD/2：mp3 編碼會讓內容整體偏移數十毫秒，這樣接縫兩邊仍是同一段聲音。
印出的 start、len 要填進 static_src/yakushi_bgm.js 的 TRACKS。
"""
import subprocess
import sys

import imageio_ffmpeg
import librosa
import numpy as np

SR, PAD, XFADE = 44100, 0.25, 0.4
CTX = 8          # 前後各比較 8 拍
MIN_LOOP = 70.0  # 至少這麼長，才不會太快重複


def decode(path):
    raw = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2)


def find_loop(x):
    y = librosa.resample(x.mean(axis=1), orig_sr=SR, target_sr=22050)
    hop = 512
    _, beats = librosa.beat.beat_track(y=y, sr=22050, hop_length=hop)
    chroma = librosa.feature.chroma_cqt(y=y, sr=22050, hop_length=hop)
    mfcc = librosa.feature.mfcc(y=y, sr=22050, hop_length=hop, n_mfcc=13)
    mfcc = (mfcc - mfcc.mean(axis=1, keepdims=True)) / mfcc.std(axis=1, keepdims=True)
    n = min(chroma.shape[1], mfcc.shape[1])
    f = np.vstack([librosa.util.normalize(chroma[:, :n], axis=0, norm=2) * 2, mfcc[:, :n] / np.sqrt(13)])
    f = librosa.util.sync(f, beats)[:, 1:]   # 第 i 欄＝第 i 拍到第 i+1 拍
    t = beats * hop / 22050
    db = librosa.amplitude_to_db(librosa.feature.rms(y=y, hop_length=hop)[:, :n], ref=1.0)
    lv = librosa.util.sync(db, beats)[0, 1:]
    best = []
    for i in range(CTX, len(t) - CTX):
        for j in range(i + 1, len(t) - CTX):
            if t[j] - t[i] < MIN_LOOP or (j - i) % 4:
                continue
            d = np.linalg.norm(f[:, i - CTX:i + CTX] - f[:, j - CTX:j + CTX], axis=0).mean()
            # 接縫前（b 的前文）與接縫後（a 的後文）、以及 a、b 兩處的音量差，每 1 dB 加 0.05
            gap = abs(lv[j - CTX:j].mean() - lv[i - CTX:i].mean()) + abs(lv[i:i + CTX].mean() - lv[j:j + CTX].mean())
            best.append((d + gap * 0.05, t[i], t[j]))
    best.sort()
    for b in best[:5]:
        print("候選 距離 %.3f  %.2f → %.2f 秒（長 %.2f）" % (b + (b[2] - b[1],)))
    return best[0][1], best[0][2]


def align(x, a, b):
    m = x.mean(axis=1)
    ia, ib, w, s = int(a * SR), int(b * SR), int(0.5 * SR), int(0.08 * SR)
    ref = m[ia - w:ia + w]
    seg = m[ib - w - s:ib + w + s]
    c = np.correlate(seg[::2], ref[::2], "valid")
    e = np.convolve(seg[::2] ** 2, np.ones(len(ref[::2])), "valid")
    c = c / np.sqrt(e * (ref[::2] ** 2).sum())
    k = int(np.argmax(c))
    print("對齊 %.1f ms，波形相關 %.2f" % ((k * 2 - s) * 1000 / SR, c[k]))
    return ia, ib - s + k * 2, max(0.0, float(c[k]))


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    src, dst = sys.argv[1:3]
    x = decode(src)
    a, b = find_loop(x)
    ia, ib, r = align(x, a, b)
    n = int(XFADE * SR)
    loop = x[ia:ib].copy()
    k = np.linspace(0, 1, n)[:, None]
    # 依波形相關補償音量：相關 1＝等增益，相關 0＝等功率
    g = 1 / np.sqrt(k ** 2 + (1 - k) ** 2 + 2 * r * k * (1 - k))
    loop[-n:] = (loop[-n:] * (1 - k) + x[ia - n:ia] * k) * g
    p = int(PAD * SR)
    t0 = max(0, int(np.argmax(np.abs(x).max(axis=1) > 0.01)) - SR // 50)   # 前面的靜音
    out = np.vstack([x[t0:ia], loop, loop[:p]])
    out = out * min(1.0, 0.89 / np.abs(out).max())
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-i", "-",
                    "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "128k", dst], input=out.astype(np.float32).tobytes(), check=True)
    s0 = ia - t0 + p // 2
    s1 = s0 + len(loop)
    print("start: %.6f, len: %.6f" % (s0 / SR, len(loop) / SR))
    # 驗證：解回輸出檔，接縫的落差要和曲子裡一般的落差差不多
    y = decode(dst)
    q = int(0.05 * SR)
    print("接縫前後內容相關 %.3f（應接近 1）" % np.corrcoef(y[s0 - q:s0 + q, 0], y[s1 - q:s1 + q, 0])[0, 1])
    db = lambda z: 20 * np.log10(np.sqrt((z ** 2).mean()) + 1e-9)
    print("接縫前 1 秒 %.1f dB／後 1 秒 %.1f dB" % (db(y[s1 - SR:s1]), db(y[s0:s0 + SR])))


if __name__ == "__main__":
    main()
