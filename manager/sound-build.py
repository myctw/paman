"""產生 snd/*.mp3。用法: python3 sound-build.py <素材資料夾> <暫存資料夾>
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
    # 觀眾
    big = rd("bigleague", 1, 24, 90); air = rd("clap", 2, 24, 300); roar = rd("football", 6, 14, 90); mur = rd("r05", 11.5, 9.5, 120); r38 = rd("r38", 4, 100, 100)
    N = lambda x, d=-20: x * (10 ** (d / 20) / rms(x))
    bed = N(level(r38[:int(26 * SR)], 2)) * .75 + N(level(rd("r38", 60, 26, 100), 2))[:, ::-1] * .6; b2 = np.vstack([mur, mur[::-1] * 0 + mur])[:len(bed)]; bed[:len(b2)] += N(b2) * .5
    out("bed", loop(level(bed, 1.5), 20, 3), -25, 56)
    c = put(7.5, (0, fade(N(big[int(4.2 * SR):int(12.2 * SR)]), .12, 0), 1), (.15, fade(N(roar[:int(7.3 * SR)]), .4, 0), .75), (.3, fade(N(air[:int(7.1 * SR)]), .6, 0), .5)); out("cheer", fade(c, .05, 3), -15, 80)
    c = put(3.6, (0, fade(N(rd("football", 7, 4, 90)), .1, 0), .8), (0, fade(N(rd("clap", 12, 4, 250)), .15, 0), .8)); out("clap", fade(c, .04, 2), -19, 72)
    c = put(3.2, (0, fade(N(rd("oohs", 14, 3.2, 90)), .08, 0), .9), (.05, fade(N(rd("unhappy", 9, 3.1, 90)), .3, 0), .45)); out("groan", fade(c, .06, 1.9), -19, 72)
    c = put(3, (0, fade(N(rd("oohs", 51, 3, 90)), .5, 0), 1), (0, fade(N(big[int(3.2 * SR):int(6.2 * SR)]), .7, 0), .7)); out("rise", fade(c, .3, 1), -20, 72)
    # 擊球:手球脆響當起音,斧頭劈樹的木頭聲當身體
    def one(n, t, d, hp, lp=16000): x = rd(n, t - .012, d, hp, lp); k = np.abs(x).max(); return fade(x, .002, d * .6) / k
    axe, hb, hb2, gf, bag = one("axes", 4.365, .16, 140), one("handball", 26.335, .12, 700), one("handball", 9.199, .1, 600), one("golfhit", 2.499, .1, 300), one("bag", 17.834, .16, 90, 3000)
    out("bat1", wet(put(.25, (0, speed(axe, 1.5), .8), (0, speed(hb, 1.25), 1), (.001, speed(gf, 1.4), .5)), .1, .35), -17, 80)
    out("bat2", wet(put(.25, (0, speed(axe, 1.25), .9), (0, speed(hb2, 1.05), .7), (.001, gf, .4)), .08, .3), -19, 80)
    out("bunt", wet(put(.2, (0, speed(axe, 1.05), 1), (0, hb2, .2)), .04, .2), -25, 72)
    out("mitt", wet(put(.25, (0, speed(bag, 1.15), 1), (0, speed(hb2, .8), .55)), .05, .25), -21, 72)
    # 音樂:小號和長號主奏,大鼓、小鼓、拍手
    m = "0:67:.5 .5:67:.5 1:72:1 2:74:.5 2.5:76:1 4:74:.5 4.5:72:.5 5:74:1.5 8:67:.5 8.5:67:.5 9:72:1 10:74:.5 10.5:76:1 12:79:1 13:76:.5 13.5:74:.5 14:72:1.5 16:77:1 17:77:.5 17.5:76:.5 18:74:1 19:77:.5 20:76:1 21:76:.5 21.5:74:.5 22:72:1 24:74:.5 24.5:74:.5 25:76:.5 25.5:77:.5 26:79:1.5 28:79:.5 28.5:79:.5 29:81:.5 29.5:79:1"
    bass = [(b * 4 + t, p, .8, 96) for b, p in enumerate([36, 43, 36, 36, 41, 36, 43, 43]) for t in (0, 2)] ; bpm = 144; L = 32 * 60 / bpm
    x = midi("rally", bpm, brass(m, 102) + [(4, 58, 100, 64, bass), dr(beat(8))], L + 2); y = x[:int(L * SR)].copy(); y[:int(2 * SR)] += x[int(L * SR):int(L * SR) + int(2 * SR)]; k = np.vstack([y, y]); k = (k * .8 + conv(k, PARK) * .8)[int(L * SR):]; k = far(k, loop(level(rd("r32", 1, 20, 120), 1), L, 2)[int(.25 * SR):], .34)
    out("rally", np.vstack([k[-int(.25 * SR):], k, k[:int(.25 * SR)]]), -20, 88)
    bpm = 92; L = 16 * 60 / bpm; d = [(b * 4 + t, p, .5, v) for b in range(4) for t, p, v in [(0, 41, 112), (0, 35, 100), (.5, 41, 66), (2, 41, 100), (2.75, 41, 60), (3, 45, 82), (3.5, 45, 64)]] + [(b * 4 + t, 39, .2, 78) for b in range(4) for t in (1, 3)]; org = [(b * 4, p, 3.9, 58) for b, c3 in enumerate([(45, 52, 57), (45, 53, 57), (43, 50, 55), (44, 52, 56)]) for p in c3]
    x = midi("tense", bpm, [(0, 16, 62, 58, org), (1, 47, 92, 64, [(b * 4 + t, 33, .8, 88) for b in range(4) for t in (0, 2)]), dr(d)], L + 2); y = x[:int(L * SR)].copy(); y[:int(2 * SR)] += x[int(L * SR):int(L * SR) + int(2 * SR)]; k = np.vstack([y, y]); k = (k + conv(k, PARK) * .5)[int(L * SR):]
    out("tense", np.vstack([k[-int(.25 * SR):], k, k[:int(.25 * SR)]]), -23, 72)
    o = lambda s, v=92: [(0, 16, 104, 56, mel(s, v)), (1, 18, 62, 74, mel(s, v - 14, -12))]
    x = midi("key", 132, o("0:60:.4 .5:64:.4 1:67:.4 1.5:72:.9 2.5:67:.4 3:72:1.4") + [dr([(4.5, 39, .2, 110), (5, 39, .2, 112), (5.5, 39, .2, 118), (4.5, 35, .3, 90), (5.5, 35, .3, 110)])], 3.6); out("key", fade(wet(x, .5), .003, .6), -20, 72)
    x = midi("score", 150, brass("0:67:.33 .33:67:.33 .67:67:.33 1:72:1 2:76:.67 2.67:74:.33 3:76:.5 3.5:77:.5 4:79:2.6", 112) + [(4, 58, 100, 64, mel("0:43:1 1:48:1 2:48:1 3:41:1 4:48:2.6")), (5, 61, 84, 40, mel("4:72:2.6 4:76:2.6 1:64:1 1:67:1")), dr([(0, 38, .1, 90), (.33, 38, .1, 90), (.67, 38, .1, 96), (1, 49, 1, 104), (1, 35, .3, 118), (2, 35, .3, 100), (3, 38, .2, 100), (3.5, 38, .2, 106), (4, 49, 2, 118), (4, 35, .4, 124), (4, 41, .4, 118), (5, 39, .2, 100), (5.5, 39, .2, 100), (6, 39, .2, 110)])], 4.6); out("score", far(fade(wet(x, .7), .003, 1.4), fade(big[int(5 * SR):], .2, 0), .22) * fade(np.ones((int(4.6 * SR), 2)), 0, 1.4), -18, 88)
    x = midi("bad", 100, o("0:67:.5 .5:65:.5 1:63:.5 1.5:62:.5 2:60:1.6 2:55:1.6", 84), 3.2); out("bad", fade(wet(x, .5), .003, .9), -23, 72)
    w = "0:67:.5 .5:72:.5 1:76:.5 1.5:79:1 2.5:76:.5 3:79:1 4:81:.75 4.75:79:.25 5:77:.5 5.5:76:.5 6:74:1 7:67:.5 7.5:67:.5 8:72:.5 8.5:76:.5 9:79:.5 9.5:84:1.5 11:81:.5 11.5:83:.5 12:84:3.5"
    x = midi("win", 146, brass(w, 112) + [(4, 58, 104, 64, mel("0:36:1 1:43:1 2:36:1 3:43:1 4:41:1 5:41:1 6:43:1 7:43:1 8:36:1 9:43:1 10:41:1 11:43:1 12:36:3.5")), (5, 61, 88, 36, mel("12:72:3.5 12:76:3.5 12:79:3.5 4:65:2 4:69:2 6:62:2 6:67:2")), dr(beat(3) + [(0, 49, 2, 112), (8, 49, 2, 104), (12, 49, 3, 122), (12, 35, .5, 125), (12, 41, .5, 120)])], 8.4); out("win", fade(far(wet(x, .7), np.vstack([big[int(4.2 * SR):int(12 * SR)], air])[:len(x)], .32), .003, 2), -18, 88)
if __name__ == "__main__": main()
