/* Generated impulse responses: a small room / soundboard, a big hall, and the sympathetic ring of the strings. */
import { TAU, clamp, hash, rng } from './util.js';
import { tuning } from './tuning.js';

/* filtered exponential noise; t60 = [low, mid, high] seconds; unit energy per channel */
export function noiseIR(sr, sec, t60, seed, build) {
  const r = rng(seed), n = Math.floor(sec * sr), out = [new Float32Array(n), new Float32Array(n)], pre = Math.floor(.002 * sr);
  const a1 = 1 - Math.exp(-TAU * 320 / sr), a2 = 1 - Math.exp(-TAU * 2800 / sr);
  const dL = Math.exp(-6.908 / (t60[0] * sr)), dM = Math.exp(-6.908 / (t60[1] * sr)), dH = Math.exp(-6.908 / (t60[2] * sr)), dB_ = Math.exp(-1 / (build * sr));
  for (let ch = 0; ch < 2; ch++) {
    const d = out[ch]; let lo = 0, md = 0, eL = 1, eM = 1, eH = 1, eB = 1, en = 0;
    for (let i = pre; i < n; i++) {
      const w = r() * 2 - 1; lo += a1 * (w - lo); md += a2 * (w - md);
      d[i] = (1 - eB) * (lo * 2.6 * eL + (md - lo) * 1.5 * eM + (w - md) * .7 * eH); eL *= dL; eM *= dM; eH *= dH; eB *= dB_;
    }
    const fade = Math.floor(.15 * n); for (let i = 0; i < fade; i++) d[n - 1 - i] *= i / fade;
    for (let i = 0; i < n; i++) en += d[i] * d[i];
    const s = 1 / Math.sqrt(en); for (let i = 0; i < n; i++) d[i] *= s;
  }
  return out;
}

/* the ring of every string when the dampers are lifted: a few partials per key, slow to speak, long to die */
export function resonanceIR(sr, P, sec) {
  const n = Math.floor(sec * sr), L = new Float32Array(n), Rr = new Float32Array(n);
  for (let m = 21; m <= 100; m++) {
    const { f0, B } = tuning(m, P);
    for (let k = 1; k <= 10; k++) {
      const f = k * f0 * Math.sqrt(1 + B * k * k); if (f > 5200) break;
      const t60 = clamp(11 * Math.sqrt(200 / Math.max(f, 60)), .5, 10) * Math.sqrt(clamp(P.decay, .4, 1.6)), tau = t60 / 6.908;
      const a = .5 / (tau * sr) * Math.pow(k, -.5) / (1 + Math.pow(f / 3000, 2));
      const p = clamp((m - 62) / 44 * .9 + (hash(m, k, 71) - .5) * .5, -1, 1), gl = a * Math.cos((p + 1) * Math.PI / 4), gr = a * Math.sin((p + 1) * Math.PI / 4);
      const w = TAU * f / sr, r = Math.exp(-1 / (tau * sr)), c = 2 * r * Math.cos(w), r2 = r * r, ph = TAU * hash(m, k, 72);
      let y2 = Math.sin(ph - w) / r, y1 = Math.sin(ph); const len = Math.min(n, Math.floor(t60 * sr));
      L[0] += gl * y1; Rr[0] += gr * y1;
      for (let i = 1; i < len; i++) { const y = c * y1 - r2 * y2; y2 = y1; y1 = y; L[i] += gl * y; Rr[i] += gr * y; }
    }
  }
  const at = Math.floor(.04 * sr), fd = Math.floor(.5 * sr);
  for (let i = 0; i < at; i++) { const g = i / at; L[i] *= g; Rr[i] *= g; }
  for (let i = 0; i < fd; i++) { const g = i / fd; L[n - 1 - i] *= g; Rr[n - 1 - i] *= g; }
  return [L, Rr];
}
