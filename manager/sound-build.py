"""產生 snd/*.mp3。用法: python3 sound-build.py <素材資料夾> <暫存資料夾> [cheer 只做全場應援]
素材:南加大電影學院音效庫(archive.org 的 SSE Library、Red Library,CC0)＋ FluidR3 GM 取樣音色(MIT)。曲子都是原創。
素材資料夾的檔名對照寫在 README。需要 ffmpeg、fluidsynth、numpy。"""
import subprocess, sys, struct
import numpy as np
RAW, TMP = sys.argv[1:3]; SR = 44100; SF = "/usr/share/sounds/sf2/FluidR3_GM.sf2"; rng = np.random.default_rng(7)
def rd(n, a=0, d=None, hp=60, lp=16000):
    b = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(a)] + (["-t", str(d)] if d else []) + ["-i", f"{RAW}/{n}.wav", "-af", f"highpass=f={hp},lowpass=f={lp}", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(b, "f4").reshape(-1, 2).astype(float)
def fade(x, i, o):
    x = x.copy(); n, m = int(i * SR), int(o * SR)
    if n: x[:n] *= np.sin(np.linspace(0, np.pi / 2, n))[:, None]
    if m: x[-m:] *= np.cos(np.linspace(0, np.pi / 2, m))[:, None]
    return x
def rms(x): return np.sqrt((x ** 2).mean()) + 1e-9
def put(L, *parts):
    o = np.zeros((int(L * SR), 2))
    for t, x, g in parts:
        i = int(t * SR); x = x[:max(0, len(o) - i)]; o[i:i + len(x)] += x * g
    return o
def conv(x, h):
    n = 1 << int(np.ceil(np.log2(len(x) + len(h)))); return np.fft.irfft(np.fft.rfft(x, n, axis=0) * np.fft.rfft(h, n, axis=0), n, axis=0)[:len(x)]
def room(sec, bright, pre=.03, slap=()):   # 球場殘響:看台反射＋逐漸變悶的尾音
    n = int(sec * SR); t = np.arange(n) / SR; h = rng.standard_normal((n, 2)) * np.exp(-6.9 * t / sec)[:, None]
    F = np.fft.rfft(h, axis=0); f = np.fft.rfftfreq(n, 1 / SR); F *= (1 / (1 + (f / bright) ** 2) * (f > 180))[:, None]; h = np.fft.irfft(F, n, axis=0); h /= np.sqrt((h ** 2).sum(0)); h = np.vstack([np.zeros((int(pre * SR), 2)), h])
    for a, l, r in slap: h[int(a * SR)] += [l, r]
    return h
PARK = room(1.5, 2600, .04, [(.085, .35, .1), (.13, .1, .3), (.21, .18, .15)])
def wet(x, g, tail=0): x = np.vstack([x, np.zeros((int(tail * SR), 2))]); return x + conv(x, PARK) * g
def speed(x, r): n = int(len(x) / r); i = np.arange(n) * r; return np.stack([np.interp(i, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
def loop(x, L, cf):   # 做成可以無縫接起來的一段,前後各多 .25 秒給播放器裁
    n, c = int(L * SR), int(cf * SR); y = x[:n + c].copy(); u = np.linspace(0, np.pi / 2, c)[:, None]; y[:c] = y[:c] * np.sin(u) + y[n:n + c] * np.cos(u); y = y[:n]; k = int(.25 * SR); return np.vstack([y[-k:], y, y[:k]])
def calm(x, top=15):   # 去口哨:1.2~5kHz 裡比周圍突出太多的尖音壓回周圍的高度
    N = 2048; H = 512; w = np.hanning(N)[:, None]; o = np.zeros((len(x) + N, 2)); nrm = np.zeros((len(x) + N, 1)); f = np.fft.rfftfreq(N, 1 / SR); b = np.where((f > 1100) & (f < 5200))[0]
    for i in range(0, len(x) - N, H):
        F = np.fft.rfft(x[i:i + N] * w, axis=0); m = np.abs(F).mean(1); med = np.array([np.median(m[max(0, k - 24):k + 25]) for k in b[::6]]); med = np.interp(b, b[::6], med) * 10 ** (top / 20); g = np.ones(len(f)); g[b] = np.minimum(1, med / (m[b] + 1e-9)); g = np.minimum(g, np.minimum(np.roll(g, 1), np.roll(g, -1))); o[i:i + N] += np.fft.irfft(F * g[:, None], N, axis=0) * w; nrm[i:i + N] += w * w
    return o[:len(x)] / np.maximum(nrm[:len(x)], .05)
def join(xs, cf):   # 幾段接起來,交叉淡化
    n = int(cf * SR); o = xs[0]; u = np.linspace(0, np.pi / 2, n)[:, None]
    for x in xs[1:]: o = np.vstack([o[:-n], o[-n:] * np.cos(u) + x[:n] * np.sin(u), x[n:]])
    return o
def level(x, sec=1.0):   # 慢速壓平音量起伏
    e = np.sqrt(np.convolve((x ** 2).mean(1), np.ones(int(sec * SR)) / int(sec * SR), "same")) + 1e-4; return x * (np.median(e) / e)[:, None] ** .8
def out(name, x, db, kbps=80, peak=.89):
    x = x * (10 ** (db / 20) / rms(x)); m = np.abs(x).max()
    if m > peak: x = np.tanh(x / peak * 1.0) * peak if m < peak * 2.5 else np.tanh(x * 2.5 / m / 1) * peak
    w = f"{TMP}/{name}.f32"; x.astype("f4").tofile(w); subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", w, "-b:a", f"{kbps}k", "-ar", "44100", f"snd/{name}.mp3"], check=True); print(name, round(len(x) / SR, 2), "秒", "峰", round(np.abs(x).max(), 2))

# ---------- MIDI ----------
def midi(name, bpm, tracks, sec):   # tracks: [(channel, program, volume, pan, [(拍, 音高, 長度, 力度)])]
    T = 480; ev = []
    for ch, pr, vol, pan, notes in tracks:
        if pr is not None: ev.append((0, 0, bytes([0xC0 | ch, pr])))
        ev += [(0, 1, bytes([0xB0 | ch, 7, vol])), (0, 1, bytes([0xB0 | ch, 10, pan])), (0, 1, bytes([0xB0 | ch, 91, 0]))]
        for b, p, l, v in notes:
            a = max(0, int(b * T + rng.normal(0, 7))); v = int(np.clip(v + rng.normal(0, 5), 1, 127)); ev += [(a, 3, bytes([0x90 | ch, p, v])), (a + max(30, int(l * T)), 2, bytes([0x80 | ch, p, 0]))]
    ev.sort(key=lambda e: e[:2]); us = int(6e7 / bpm); d = b"\0\xff\x51\x03" + us.to_bytes(3, "big"); t = 0
    for a, _, m in ev:
        x = a - t; t = a; q = [x & 127]; x >>= 7
        while x: q.insert(0, x & 127 | 128); x >>= 7
        d += bytes(q) + m
    d += b"\0\xff\x2f\0"; open(f"{TMP}/{name}.mid", "wb").write(b"MThd" + struct.pack(">IHHH", 6, 0, 1, T) + b"MTrk" + struct.pack(">I", len(d)) + d)
    subprocess.run(["fluidsynth", "-ni", "-q", "-g", "0.6", "-R", "0", "-C", "0", "-r", str(SR), "-F", f"{TMP}/{name}.wav", SF, f"{TMP}/{name}.mid"], check=True, capture_output=True)
    b = subprocess.run(["ffmpeg", "-v", "error", "-i", f"{TMP}/{name}.wav", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout; x = np.frombuffer(b, "f4").reshape(-1, 2).astype(float); return put(sec, (0, x, 1))
def mel(s, v=100, up=0):   # "拍:音:長 ..."
    return [(float(a), int(p) + up, float(l) * .92, v) for a, p, l in (x.split(":") for x in s.split())]
def brass(m, v=100): return [(0, 56, 100, 50, mel(m, v)), (1, 56, 84, 78, mel(m, v - 12)), (2, 57, 92, 60, mel(m, v - 6, -12)), (3, 61, 70, 70, mel(m, v - 14))]
def dr(ch10): return (9, None, 118, 64, ch10)
def far(x, crowd, g):   # 從看台傳來:悶一點、幾把樂器不完全整齊,底下有觀眾
    y = sum(np.roll(speed(x, q), int(t * SR), 0)[:len(x)] * a if q == 1 else put(len(x) / SR, (t, speed(x, q), a)) for q, t, a in [(1, 0, 1), (1.003, .017, .5), (.997, .031, .45)]); n = len(y)
    F = np.fft.rfft(y, axis=0); f = np.fft.rfftfreq(n, 1 / SR); F *= (1 / (1 + (f / 5200) ** 4) * (1 / (1 + (90 / (f + 1)) ** 4)))[:, None]; y = np.fft.irfft(F, n, axis=0); c = crowd[:n]; return y / rms(y) + c / rms(c) * g
def beat(bars, fill=True):   # 應援團大鼓、小鼓、拍手
    o = []
    for b in range(bars):
        k = b * 4
        for t, v in [(0, 118), (1, 84), (1.5, 96), (2, 116), (3, 92)]: o += [(k + t, 35, .3, v), (k + t, 41, .3, v - 12)]
        for t, v in [(1, 88), (3, 92), (3.5, 60)]: o.append((k + t, 38, .2, v))
        for t in (0, 1, 2, 2.5, 3): o.append((k + t, 39, .2, 86))
    if fill: k = bars * 4 - 1; o += [(k + i / 4, 38, .1, 70 + i * 12) for i in range(4)]
    return o
def main():
    # 觀眾:口哨少的球場錄音,再去口哨
    N = lambda x, d=-20: x * (10 ** (d / 20) / rms(x)); park = lambda n, a, d: calm(rd(n, a, d, 90))
    amb = level(park("fs112266", 0, 19.2), 1); out("bed", loop(amb, 16, 3), -25, 64)
    ch, ch2, ch3, ap = park("fs191916", 7.4, 5), park("fs191918", 6.2, 7), park("fs191913", 6, 8), park("fs424295", 0, 5)
    c = put(7, (0, fade(N(ch), .08, 2), 1), (.3, fade(N(ch2[int(1.2 * SR):]), .4, 1.5), .8), (.5, fade(N(ch3), .5, 2), .7), (.6, fade(N(ap), .8, 2), .45)); out("cheer", fade(c, .05, 2.8), -16, 80)
    c = put(3.6, (0, fade(N(park("fs191913", 7, 4)), .1, 0), 1), (0, fade(N(ap[:int(3.6 * SR)]), .1, 0), .5)); out("clap", fade(c, .04, 2), -20, 72)
    c = put(3.2, (0, fade(N(park("fs191916", 9.9, 3.2)), .08, 0), 1)); out("groan", fade(c, .05, 1.8), -19, 72)
    c = put(3, (0, fade(N(park("fs191916", 5.8, 3)), .5, 0), 1)); out("rise", fade(c, .4, .8), -20, 72)
    for i, (n, t, d) in enumerate([("f423287", 0, 2.4), ("f42197", 0, 1.03)]): x = rd(n, t, d, 500, 6000); out(f"whistle{i + 1}", fade(wet(fade(x / np.abs(x).max(), .01, .1) * .5, .9, .8), .003, .5), -24, 72)
    # 擊球:木棒打硬式球的實錄(4 下),不變調、不疊加,只補很輕的看台回音
    def one(n, t, d, lp=16000, hp=70): x = rd(n, max(0, t - .02), d + .02, hp, lp); k = np.argmax(np.abs(x).max(1) > np.abs(x).max() * .12); x = x[max(0, k - 500):]; return fade(x, .004, d * .5) / np.abs(x).max()
    for i, t in enumerate([4.894, 10.780, 15.724, 20.843]):
        x = one("f93136", t - .02, .32); out(f"bat{i + 1}", wet(x, .025, .2), -17, 112, .95)
        if i < 2: out(f"tap{i + 1}", wet(one("f93136", [10.78, 20.843][i] - .02, .22, 2600), .03, .15), -25, 96)
    # 接球:硬式球進手套的實錄,四種音色給玩家選;野手接球用同一組,播放時調悶、調小
    for k, L in {"a": [("f432502", 3.521), ("f432502", 2.447), ("f432502", 8.599), ("f432502", .510)], "b": [("f266594", .170), ("f85542", .494), ("f85542", .898)], "c": [("f164499", .234), ("f120063", 2.624)], "d": [("f810793", 13.544), ("f810793", 11.639), ("f810793", 9.244)]}.items():
        for i, (n, t) in enumerate(L): out(f"mitt-{k}{i + 1}", one(n, t - .03, .42, 16000, 75), -18, 112, .95)
    # 音樂:小號和長號主奏,大鼓、小鼓、拍手
    m = "0:67:.5 .5:67:.5 1:72:1 2:74:.5 2.5:76:1 4:74:.5 4.5:72:.5 5:74:1.5 8:67:.5 8.5:67:.5 9:72:1 10:74:.5 10.5:76:1 12:79:1 13:76:.5 13.5:74:.5 14:72:1.5 16:77:1 17:77:.5 17.5:76:.5 18:74:1 19:77:.5 20:76:1 21:76:.5 21.5:74:.5 22:72:1 24:74:.5 24.5:74:.5 25:76:.5 25.5:77:.5 26:79:1.5 28:79:.5 28.5:79:.5 29:81:.5 29.5:79:1"
    bass = [(b * 4 + t, p, .8, 96) for b, p in enumerate([36, 43, 36, 36, 41, 36, 43, 43]) for t in (0, 2)] ; bpm = 144; L = 32 * 60 / bpm
    x = midi("rally", bpm, brass(m, 102) + [(4, 58, 100, 64, bass), dr(beat(8))], L + 2); y = x[:int(L * SR)].copy(); y[:int(2 * SR)] += x[int(L * SR):int(L * SR) + int(2 * SR)]; k = np.vstack([y, y]); k = (k * .8 + conv(k, PARK) * .8)[int(L * SR):]; k = far(k, loop(np.vstack([amb]), L, 2)[int(.25 * SR):], .3)
    out("rally", np.vstack([k[-int(.25 * SR):], k, k[:int(.25 * SR)]]), -20, 88)
    bpm = 92; L = 16 * 60 / bpm; d = [(b * 4 + t, p, .5, v) for b in range(4) for t, p, v in [(0, 41, 112), (0, 35, 100), (.5, 41, 66), (2, 41, 100), (2.75, 41, 60), (3, 45, 82), (3.5, 45, 64)]] + [(b * 4 + t, 39, .2, 78) for b in range(4) for t in (1, 3)]; org = [(b * 4, p, 3.9, 58) for b, c3 in enumerate([(45, 52, 57), (45, 53, 57), (43, 50, 55), (44, 52, 56)]) for p in c3]
    x = midi("tense", bpm, [(0, 16, 62, 58, org), (1, 47, 92, 64, [(b * 4 + t, 33, .8, 88) for b in range(4) for t in (0, 2)]), dr(d)], L + 2); y = x[:int(L * SR)].copy(); y[:int(2 * SR)] += x[int(L * SR):int(L * SR) + int(2 * SR)]; k = np.vstack([y, y]); k = (k + conv(k, PARK) * .5)[int(L * SR):]
    out("tense", np.vstack([k[-int(.25 * SR):], k, k[:int(.25 * SR)]]), -23, 72)
    o = lambda s, v=92: [(0, 16, 104, 56, mel(s, v)), (1, 18, 62, 74, mel(s, v - 14, -12))]
    x = midi("key", 132, o("0:60:.4 .5:64:.4 1:67:.4 1.5:72:.9 2.5:67:.4 3:72:1.4") + [dr([(4.5, 39, .2, 110), (5, 39, .2, 112), (5.5, 39, .2, 118), (4.5, 35, .3, 90), (5.5, 35, .3, 110)])], 3.6); out("key", fade(wet(x, .5), .003, .6), -20, 72)
    x = midi("score", 150, brass("0:67:.33 .33:67:.33 .67:67:.33 1:72:1 2:76:.67 2.67:74:.33 3:76:.5 3.5:77:.5 4:79:2.6", 112) + [(4, 58, 100, 64, mel("0:43:1 1:48:1 2:48:1 3:41:1 4:48:2.6")), (5, 61, 84, 40, mel("4:72:2.6 4:76:2.6 1:64:1 1:67:1")), dr([(0, 38, .1, 90), (.33, 38, .1, 90), (.67, 38, .1, 96), (1, 49, 1, 104), (1, 35, .3, 118), (2, 35, .3, 100), (3, 38, .2, 100), (3.5, 38, .2, 106), (4, 49, 2, 118), (4, 35, .4, 124), (4, 41, .4, 118), (5, 39, .2, 100), (5.5, 39, .2, 100), (6, 39, .2, 110)])], 4.6); out("score", far(fade(wet(x, .7), .003, 1.4), fade(ch3, .2, 0), .22) * fade(np.ones((int(4.6 * SR), 2)), 0, 1.4), -18, 88)
    x = midi("bad", 100, o("0:67:.5 .5:65:.5 1:63:.5 1.5:62:.5 2:60:1.6 2:55:1.6", 84), 3.2); out("bad", fade(wet(x, .5), .003, .9), -23, 72)
    w = "0:67:.5 .5:72:.5 1:76:.5 1.5:79:1 2.5:76:.5 3:79:1 4:81:.75 4.75:79:.25 5:77:.5 5.5:76:.5 6:74:1 7:67:.5 7.5:67:.5 8:72:.5 8.5:76:.5 9:79:.5 9.5:84:1.5 11:81:.5 11.5:83:.5 12:84:3.5"
    x = midi("win", 146, brass(w, 112) + [(4, 58, 104, 64, mel("0:36:1 1:43:1 2:36:1 3:43:1 4:41:1 5:41:1 6:43:1 7:43:1 8:36:1 9:43:1 10:41:1 11:43:1 12:36:3.5")), (5, 61, 88, 36, mel("12:72:3.5 12:76:3.5 12:79:3.5 4:65:2 4:69:2 6:62:2 6:67:2")), dr(beat(3) + [(0, 49, 2, 112), (8, 49, 2, 104), (12, 49, 3, 122), (12, 35, .5, 125), (12, 41, .5, 120)])], 8.4); out("win", fade(far(wet(x, .7), np.vstack([ch3, ch2])[:len(x)], .32), .003, 2), -18, 88)
# ---------- 全場應援 ----------
# 每拍 .52 秒(play.js 的 gap 要一樣):3 拍哨子預備 + 8 拍打鼓 + 尾奏
CB = 60 / .52
def taiko(notes): return (6, 116, 127, 64, notes)
def shout(L, k=0):   # 真人球場歡呼剪成短促的齊聲吶喊
    o = np.zeros((int((L + .45) * SR), 2)); n = len(o); e = np.minimum(np.arange(n) / SR / .035, 1) * np.where(np.arange(n) / SR < L, 1, np.exp(-(np.arange(n) / SR - L) / .09))
    for f, t, g in [("fs191918", 7.2 + k * .7, 1), ("fs191916", 8 + k * .5, .8), ("fs191913", 7.5 + k * .6, .6)]: x = rd(f, t, L + .5, 260, 7000)[:n]; o[:len(x)] += x / rms(x) * g
    return o * e[:, None] / rms(o)
TUNE = {   # 8 拍一句,都是原創
    1: ("0:72:.5 .5:72:.5 1:76:.9 2:74:.5 2.5:74:.5 3:77:.9 4:79:.5 4.5:77:.5 5:76:.5 5.5:74:.5 6:76:1 7:84:.9", [36, 43, 41, 43]),
    2: ("0:69:.75 .75:72:.25 1:76:.9 2:74:.75 2.75:72:.25 3:69:.9 4:72:.5 4.5:74:.5 5:76:.5 5.5:79:.5 6:81:1 7:81:.9", [45, 41, 43, 45]),
    3: ("0:79:.5 .5:76:.5 1:79:.9 2:77:.5 2.5:74:.5 3:77:.9 4:76:.33 4.33:77:.33 4.67:79:.33 5:81:.5 5.5:79:.5 6:83:1 7:84:.9", [36, 38, 43, 36])}
def drums(k, n, light=0):   # 大鼓跟著每一拍,中間加小鼓和鈸
    o = []
    for i in range(n):
        o += [(k + i, 35, .3, 112 - light), (k + i, 41, .3, 96 - light), (k + i, 39, .2, 92), (k + i + .5, 42, .1, 70), (k + i + .5, 38, .1, 46 + 26 * (i % 2))]
    return o
def cheer_song():
    CROWD = N1(rd("fs191913", 5, 9, 90))
    an, an2, hr = shout(.34), shout(.34, 1), shout(.8, 2); b = 60 / CB
    def words(L, at): return put(L, *[(t * b, w, g) for t, w, g in at])
    for k, (m, bs) in TUNE.items():
        L = 14.5 * b; up = [(float(a) + 3, p, l, v) for a, p, l, v in mel(m, 108)]; T = [(0, 56, 100, 50, up), (1, 56, 86, 78, [(a, p, l, v - 10) for a, p, l, v in up]), (2, 57, 94, 60, [(a, p - 12, l, v - 4) for a, p, l, v in up]), (3, 61, 74, 70, [(a, p - 5, l, v - 22) for a, p, l, v in up if a % 1 == 0]), (4, 58, 104, 64, [(3 + i * 2 + j, p, .9, 104) for i, p in enumerate(bs) for j in (0, 1)])]
        end = [(3 + 8, 49, 2, 116), (3 + 8, 35, .5, 122), (11, 41, .5, 116)]; T += [(5, 61, 90, 40, [(11, p, 2, 96) for p in ((60, 64, 67) if k != 2 else (57, 60, 64))]), taiko([(3 + i, 45 if i % 4 else 41, .8, 116) for i in range(8)] + [(11, 41, 1, 127)])]
        x = midi(f"chant{k}", CB, T + [dr([(i, 72 if i < 2 else 71, .3, 116) for i in range(3)] + [(i, 37, .1, 112) for i in range(3)] + drums(3, 8) + end)], L)
        v = words(L, [(4, an, 1), (6, an2, 1), (8, hr, 1.15), (11.05, fade(CROWD[:int(2 * SR)], .1, 1), .5)]); y = wet(x, .55); y = y / rms(y) + (v + conv(v, PARK) * .5) * .6 + words(L, [(0, fade(CROWD[:int(L * SR)], .3, .8), .16)]); out(f"chant{k}", np.vstack([np.zeros((int(.05 * SR), 2)), fade(y, 0, 1.2)]), -16, 88)
    # 應援後的循環曲:三句輪流,最後一句大家一起喊
    n = 32; L = n * b; o = [("0", 1), ("8", 3), ("16", 1), ("24", 2)]; T = {c: [] for c in range(5)}; bars = []
    for a, k in o:
        m, bs = TUNE[k]; a = int(a); q = [(t + a, p, l, v) for t, p, l, v in mel(m, 98)]; T[0] += q; T[1] += [(t, p, l, v - 12) for t, p, l, v in q]; T[2] += [(t, p - 12, l, v - 6) for t, p, l, v in q]; T[4] += [(a + i * 2 + j, p, .9, 96) for i, p in enumerate(bs) for j in (0, 1)]
    x = midi("fever", CB, [(0, 56, 96, 50, T[0]), (1, 56, 82, 78, T[1]), (2, 57, 90, 60, T[2]), (4, 58, 100, 64, T[4]), taiko([(i, 45 if i % 4 else 41, .8, 112) for i in range(n)]), dr(drums(0, n, 8) + [(i * 8, 49, 1, 88) for i in range(4)] + [(n - 1 + i / 4, 38, .1, 70 + i * 12) for i in range(4)])], L + 2)
    v = words(L + 2, [(t + d, w, g) for t in (0, 8, 16, 24) for d, w, g in ((1, an, 1), (3, an2, 1), (5, hr, 1.1))]); y = wet(x, .5); y = y / rms(y) + (v + conv(v, PARK) * .5) * .45; w = y[:int(L * SR)].copy(); w[:int(2 * SR)] += y[int(L * SR):int(L * SR) + int(2 * SR)]; w += loop(np.vstack([CROWD, CROWD, CROWD]), L, 1)[int(.25 * SR):][:len(w)] * .14
    out("fever", np.vstack([w[-int(.25 * SR):], w, w[:int(.25 * SR)]]), -19, 88)
    # 玩家打的鼓:大太鼓加木頭邊聲,起音不能延遲
    for i, (p, v) in enumerate([(41, 127), (43, 122), (40, 125)]):
        x = midi(f"drum{i + 1}", 120, [taiko([(0, p, 1.5, v)]), dr([(0, 35, .4, 120), (0, 41, .4, 100), (0, 37, .1, 70)])], 1.2); a = np.abs(x).max(1); x = x[max(0, np.argmax(a > a.max() * .08) - 40):]; out(f"drum{i + 1}", fade(wet(x, .28), .0005, .6), -15, 80, .95)
def N1(x, d=-20): return x / rms(x)
if __name__ == "__main__": cheer_song() if sys.argv[3:] == ["cheer"] else (main(), cheer_song())
