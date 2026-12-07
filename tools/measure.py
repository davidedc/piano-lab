"""Measure piano-note physics in a recording: inharmonicity B, partial levels, decay rates (T60), attack.
Used to calibrate the model: run it on a reference recording of a real piano and on a render of the model
(tools/render.mjs), at the same notes, and compare the numbers.

usage: python3 tools/measure.py <file> t0:midi[:label] ...
  <file>  a .wav (any rate, mixed to mono) or raw mono float32 little-endian at 44.1 kHz
  t0      onset time of the note in seconds, midi its key number
needs numpy"""
import sys, wave
import numpy as np
SR = 44100
path = sys.argv[1]
if path.endswith('.wav'):
    w = wave.open(path, 'rb'); SR = w.getframerate()
    x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).reshape(-1, w.getnchannels()).astype(np.float32).mean(1) / 32768
else:
    x = np.fromfile(path, dtype=np.float32)

def peak_near(sp, fr, f, width):
    lo, hi = np.searchsorted(fr, f - width), np.searchsorted(fr, f + width)
    if hi <= lo + 2: return None
    j = lo + int(np.argmax(sp[lo:hi]))
    if j <= 0 or j >= len(sp) - 1: return None
    a, b, c = np.log(sp[j - 1] + 1e-12), np.log(sp[j] + 1e-12), np.log(sp[j + 1] + 1e-12)
    off = 0.5 * (a - c) / (a - 2 * b + c + 1e-12)
    return fr[j] + off * (fr[1] - fr[0]), sp[j]

for spec in sys.argv[2:]:
    parts = spec.split(':'); t0 = float(parts[0]); midi = float(parts[1]); label = parts[2] if len(parts) > 2 else ''
    f0n = 440 * 2 ** ((midi - 69) / 12)
    a = int(t0 * SR); seg = x[a:a + int(SR * 16)]
    pk = np.abs(seg[:SR // 2]).max()
    on = int(np.argmax(np.abs(seg[:SR // 2]) > 0.05 * pk))
    seg = seg[max(0, on - 64):]
    dur = len(seg) / SR
    # ---- partial frequencies from a long window
    N = 1 << 17
    win = seg[int(.03 * SR):int(.03 * SR) + min(N, int(SR * 1.5))]
    sp = np.abs(np.fft.rfft(win * np.hanning(len(win)), N)); fr = np.fft.rfftfreq(N, 1 / SR)
    r = peak_near(sp, fr, f0n, f0n * 0.04)
    f0 = r[0] if r else f0n
    B = 0.0; fs = []; ns = []
    nmax = int(min(60, 11000 / f0))
    for n in range(1, nmax + 1):
        pred = n * f0 * np.sqrt(1 + B * n * n)
        r = peak_near(sp, fr, pred, min(f0 * 0.35, 0.012 * pred + 4))
        if r is None: continue
        fs.append(r[0]); ns.append(n)
        if len(ns) >= 4:
            nn = np.array(ns, float); ff = np.array(fs)
            # (f/n)^2 = f0^2 (1 + B n^2)
            y = (ff / nn) ** 2; A = np.vstack([np.ones_like(nn), nn ** 2]).T
            c, _, _, _ = np.linalg.lstsq(A, y, rcond=None)
            if c[0] > 0: f0 = float(np.sqrt(c[0])); B = max(0.0, float(c[1] / c[0]))
    print(f"\n=== {label} midi {midi:.0f}  f0 {f0:.2f} Hz ({1200*np.log2(f0/f0n):+.1f} c vs ET)  B = {B:.2e}  partials found {len(ns)}  dur {dur:.1f}s")
    # ---- levels in early window (30-230 ms) and at 1 s
    def levels(tA, tB):
        w = seg[int(tA * SR):int(tB * SR)]
        if len(w) < 256: return None
        M = 1 << 16
        s = np.abs(np.fft.rfft(w * np.hanning(len(w)), M)) / (len(w) / 4); f = np.fft.rfftfreq(M, 1 / SR)
        out = []
        for n, fq in zip(ns, fs):
            r = peak_near(s, f, fq, max(6, fq * 0.006)); out.append(20 * np.log10(r[1] + 1e-12) if r else -200)
        return np.array(out)
    L0 = levels(.03, .23); L1 = levels(1.0, 1.4) if dur > 1.6 else None
    ref = L0.max()
    show = [n for n in ns if n <= 12 or n in (14, 16, 20, 24, 28, 32, 40, 48, 56)]
    print("  n      : " + " ".join(f"{n:5d}" for n in show))
    print("  f/nf0 c: " + " ".join(f"{1200*np.log2(fs[ns.index(n)]/(n*f0)):5.0f}" for n in show))
    print("  lvl 0.1s: " + " ".join(f"{L0[ns.index(n)]-ref:5.0f}" for n in show))
    if L1 is not None: print("  lvl 1.2s: " + " ".join(f"{L1[ns.index(n)]-ref:5.0f}" for n in show))
    # ---- decay per partial (dB/s) early and late
    W = 8192 if f0 < 120 else 4096; H = W // 4
    k = 1 + (len(seg) - W) // H
    if k > 8:
        idx = np.arange(W)[None, :] + H * np.arange(k)[:, None]
        S = np.abs(np.fft.rfft(seg[idx] * np.hanning(W), axis=1)); f = np.fft.rfftfreq(W, 1 / SR); tt = (np.arange(k) * H + W / 2) / SR
        def slope(n, ta, tb):
            fq = fs[ns.index(n)]; j = int(round(fq / (SR / W)))
            tr = 20 * np.log10(S[:, max(0, j - 1):j + 2].max(1) + 1e-9)
            m = (tt >= ta) & (tt <= tb)
            if m.sum() < 5 or tr[m].max() < tr.max() - 70: return None
            return np.polyfit(tt[m], tr[m], 1)[0]
        e = [slope(n, .15, min(1.4, dur * .25)) for n in show]
        l = [slope(n, min(3.5, dur * .4), min(8, dur * .9)) for n in show] if dur > 5 else None
        fmt = lambda v: "    -" if v is None or v >= -0.05 else f"{-60/v:5.1f}"
        print("  T60 early: " + " ".join(fmt(v) for v in e))
        if l: print("  T60 late : " + " ".join(fmt(v) for v in l))
    # ---- attack: time to peak of the envelope, and broadband level by band in first 20 ms vs 100-300 ms
    env = np.abs(seg[:int(.2 * SR)]); sm = np.convolve(env, np.ones(64) / 64, mode='same'); tp = np.argmax(sm) / SR
    t10 = np.argmax(sm > .1 * sm.max()) / SR; t90 = np.argmax(sm > .9 * sm.max()) / SR
    def bands(tA, tB):
        w = seg[int(tA * SR):int(tB * SR)]; s = np.abs(np.fft.rfft(w * np.hanning(len(w)), 8192)) ** 2 / len(w); f = np.fft.rfftfreq(8192, 1 / SR)
        return [10 * np.log10(s[(f >= lo) & (f < hi)].sum() + 1e-12) for lo, hi in ((20, 150), (150, 600), (600, 2400), (2400, 6000), (6000, 16000))]
    b0, b1 = bands(0, .02), bands(.1, .3)
    print(f"  attack 10-90% {1000*(t90-t10):.1f} ms, peak at {1000*tp:.1f} ms | band dB (20-150,150-600,600-2.4k,2.4-6k,6-16k) first20ms: " + " ".join(f"{v:.0f}" for v in b0) + "  100-300ms: " + " ".join(f"{v:.0f}" for v in b1))
    full = [20 * np.log10(np.sqrt(np.mean(seg[int(t * SR):int((t + .1) * SR)] ** 2)) + 1e-9) for t in (0.05, .5, 1, 2, 4, 8) if (t + .1) < dur]
    print("  level dB at 0.05,0.5,1,2,4,8 s: " + " ".join(f"{v:.0f}" for v in full))
