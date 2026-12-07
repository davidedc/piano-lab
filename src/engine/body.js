/* The parts of the instrument shared by every key: soundboard response and hammer / key-bed knock. */
import { TAU, lerp, hash, rng } from './util.js';

/* soundboard / body: one response for the whole instrument (log-frequency ripples, a few broad peaks, band limits) */
export function makeBody(kind, seed) {
  const rip = [[.55, 1.7], [1.1, 1.5], [1.9, 1.3], [3.1, 1.1], [5.2, .9], [8.3, .7]].map(([rho, amp], j) => ({ rho: rho * (.85 + .3 * hash(seed, j, 1)), amp, ph: TAU * hash(seed, j, 2) }));
  const B = { kind, rip, hp: 95, lp: 7000, ripAmt: 1, peaks: [[110, 2.5, .35], [185, 2, .3], [420, -2, .7], [2600, 2.5, 1]] };
  if (kind === 'upright') { B.hp = 125; B.lp = 5200; B.ripAmt = 1.5; B.peaks = [[260, 4, .5], [540, 3, .4], [1100, -3, .6]]; }
  else if (kind === 'pickup') { B.hp = 28; B.lp = 5200; B.ripAmt = .2; B.peaks = [[2300, 3, .8]]; }
  return B;
}

/* gain of the body at frequency f, in dB */
export function bodyDb(B, f) {
  const lf = Math.log2(f); let d = 0;
  for (const r of B.rip) d += r.amp * Math.cos(TAU * r.rho * lf + r.ph);
  d *= B.ripAmt;
  for (const [fc, g, w] of B.peaks) { const x = Math.log2(f / fc) / w; d += g * Math.exp(-x * x); }
  return d - 10 * Math.log10(1 + Math.pow(B.hp / f, 4)) - 10 * Math.log10(1 + Math.pow(f / B.lp, 2));
}

/* hammer / key-bed knock: what the body does when it is hit, with no string. th = low thump, tk = high tick */
export function makeKnock(sr, kind, seed) {
  const r = rng(seed), n = Math.floor(.45 * sr), th = new Float32Array(n), nt = Math.floor(.1 * sr), tk = new Float32Array(nt);
  const lo = kind === 'upright' ? 95 : 55, hi = kind === 'upright' ? 950 : 650, M = 28;
  for (let k = 0; k < M; k++) {
    const u = (k + r()) / M, f = lo * Math.pow(hi / lo, u), tau = lerp(.075, .012, Math.pow(u, .7)) * (.7 + .6 * r());
    const a = (1 - .55 * u) * (.4 + .6 * r()), ph = r() * TAU, w = TAU * f / sr, dec = Math.exp(-1 / (tau * sr));
    let e = a; for (let i = 0; i < n && e > 1e-5; i++) { th[i] += e * Math.sin(w * i + ph); e *= dec; }
  }
  let l1 = 0, l2 = 0; const a1 = 1 - Math.exp(-TAU * 1200 / sr), a2 = 1 - Math.exp(-TAU * 300 / sr), dc = Math.exp(-1 / (.012 * sr)); let e = 1;
  for (let i = 0; i < n && e > 1e-5; i++) { const w = r() * 2 - 1; l1 += a1 * (w - l1); l2 += a2 * (l1 - l2); th[i] += (l1 - l2) * e * 2.2; e *= dc; }
  const at = Math.floor(.0015 * sr); for (let i = 0; i < at; i++) th[i] *= i / at;
  let h1 = 0, h2 = 0; const b1 = 1 - Math.exp(-TAU * 6000 / sr), b2 = 1 - Math.exp(-TAU * 1600 / sr), dt = Math.exp(-1 / (.004 * sr)); e = 1;
  for (let i = 0; i < nt; i++) { const w = r() * 2 - 1; h1 += b1 * (w - h1); h2 += b2 * (h1 - h2); tk[i] = (h1 - h2) * e * Math.min(1, i / (.0003 * sr)); e *= dt; }
  const nrm = a => { let p = 0; for (let i = 0; i < a.length; i++) p = Math.max(p, Math.abs(a[i])); for (let i = 0; i < a.length; i++) a[i] /= p; };
  nrm(th); nrm(tk);
  return { th, tk };
}
