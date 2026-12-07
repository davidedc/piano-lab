/* One key → two mono sample arrays: A (softest strike) and D (hardest − κ·softest).
   Playing A·(1 + w(κ−1)) + D·w morphs continuously from the softest to the hardest timbre as w goes 0 → 1.

   Per partial n of a stiff string: f_n = n·f0·√(1+B·n²). Each partial is a "prompt" component (fast decay) plus
   one or two "aftersound" components a fraction of a cent away (slow decay): the coupled-unison double decay.
   Decay rate in dB/s: σ = σ1(m)·(×R for the prompt part) + b3(m)·(f_n² − f_1²)/10⁶, so the tone darkens as it rings. */
import { TAU, K20, clamp, lerp, sstep, dB, hash } from './util.js';
import { tuning } from './tuning.js';
import { bodyDb } from './body.js';

export function synthNote(m, sr, P, body, knock) {
  const { f0, B } = tuning(m, P);
  const K = Math.min(P.maxStrings, m <= 28 ? 1 : m <= 40 ? 2 : 3);
  const nAft = K >= 3 ? 2 : 1, offs = [], rateMul = [], aftBoost = clamp(.22 * P.detune * (K > 1 ? 1 : .3), 0, .45);
  for (let j = 0; j < nAft; j++) {
    const sgn = nAft === 2 ? (j ? 1 : -1) : (hash(m, 5, 11) < .5 ? -1 : 1);
    const cents = .1 + (K > 1 ? .9 * P.detune : .2) * (.35 + .65 * hash(m, j, 11));          /* tuners work in beats per second, not cents: cap the beat rate */
    offs.push(sgn * Math.min(cents, (.12 + .5 * P.detune) / f0 * 1731)); rateMul.push(.8 + .45 * hash(m, j, 13));
  }
  const beta = clamp(.122 - .05 * sstep((m - 40) / 60) + P.strike, .04, .2);
  const fgS = Math.max((380 + 260 * P.hard) * Math.pow(2, Math.max(0, m - 60) / 48), 1.4 * f0);
  const fgH = Math.max((900 + 2000 * P.hard) * Math.pow(2, (m - 60) / 40), 2.2 * f0);
  const hF = .06 + .1 * P.hard;
  const sig1 = (.6 + .35 * Math.pow(2, (m - 60) / 12) + 25 * Math.pow(sstep((m - 92) / 16), 2)) / P.decay;
  const R = 1 + (1.3 + 1.8 * sstep((48 - m) / 24)) * P.prompt;
  const b3 = lerp(2.5, 6, sstep((m - 30) / 45)) / Math.sqrt(P.decay), f1sq = f0 * f0 * (1 + B), aftLo = m < 40 ? -14 : -12;
  const fmax = Math.min(sr * .45, 15000);
  const parts = []; let ref = 0, loud = 0;
  for (let n = 1; n < 200; n++) {
    const fn = n * f0 * Math.sqrt(1 + B * n * n); if (fn > fmax) break;
    const s = Math.sin(Math.PI * n * beta) / Math.sin(Math.min(Math.PI * n * beta, Math.PI / 2)), comb = (s < 0 ? -1 : 1) * Math.sqrt(s * s * .95 + .05);
    const g = comb * dB(bodyDb(body, fn) + P.rag * (hash(m, n, 21) * 2 - 1) * 4 + P.tilt * Math.log2(fn / 500));
    const x = fn / fgS, y = fn / fgH;
    const aS = g * (Math.exp(-x * x) + .0035 / (1 + Math.pow(fn / 1500, 2)));
    const aH = g * ((1 - hF) * Math.exp(-y * y) + hF * Math.pow(1 + Math.pow(fn / (2.2 * fgH), 2), -1.25));
    const k2 = (fn * fn - f1sq) / 1e6, vr = .75 + .5 * hash(m, n, 31);
    parts.push({ n, fn, aS, aH, sA: sig1 * vr + b3 * k2 * .85, sP: sig1 * R * vr + b3 * k2 });
    const aM = aS + .25 * (aH - aS), wl = Math.pow(1 + Math.pow(150 / fn, 2), -.7) / (1 + Math.pow(fn / 5000, 2));
    loud += aM * aM * wl; ref = Math.max(ref, Math.abs(aH), Math.abs(aS));
  }
  let num = 0, den = 0; for (const p of parts) if (p.fn < 700 || p.n === 1) { num += p.aH * p.aS; den += p.aS * p.aS; }
  const kappa = num / den;
  const maxLen = Math.floor(lerp(12, 4.5, sstep((m - 30) / 70)) * sr), maxD = Math.min(maxLen, Math.floor(5 * sr)), thr = ref * 1e-4;
  const comps = []; let lenA = 0, lenD = 0;
  const add = (f, sig, aS, aH) => {
    if (f > fmax) return;
    const lnr = -sig * K20 / sr, aD = aH - kappa * aS;
    const LA = Math.abs(aS) > thr ? Math.min(maxLen, Math.ceil(Math.log(thr / Math.abs(aS)) / lnr)) : 0;
    const LD = Math.abs(aD) > thr ? Math.min(maxD, Math.ceil(Math.log(thr / Math.abs(aD)) / lnr)) : 0;
    if (LA < 3 && LD < 3) return;
    comps.push({ w: TAU * f / sr, r: Math.exp(lnr), aS, aD, LA, LD }); if (LA > lenA) lenA = LA; if (LD > lenD) lenD = LD;
  };
  for (const p of parts) {
    const key = m * 256 + p.n, aT = clamp(dB(lerp(aftLo - 2, aftLo + 10, hash(key, 0, 51))) + aftBoost, .05, .74), split = nAft === 2 ? .2 + .22 * hash(key, 1, 52) : 1;
    add(p.fn, p.sP, p.aS * (1 - aT), p.aH * (1 - aT));
    for (let j = 0; j < nAft; j++) {
      const a = aT * (nAft === 2 ? (j ? 1 - split : split) : 1), c = offs[j] * (1 + (hash(key, j, 41) - .5) * .4);
      add(p.fn * Math.pow(2, c / 1200), p.sA * rateMul[j], p.aS * a, p.aH * a);
    }
  }
  if (P.phantom > 0 && m < 66) {           // longitudinal "phantom" partials: the growl of hard-struck bass strings
    const ph = P.phantom * .045 * sstep((66 - m) / 24);
    for (let i = 2; i + 1 < parts.length && i < 22; i++) { const a = parts[i], b = parts[i + 1], q = a.aH * b.aH; add(a.fn + b.fn, a.sP + b.sP, 0, ph * Math.sqrt(Math.abs(q)) * (q < 0 ? -1 : 1)); }
  }
  /* render: every component is a decaying sinusoid, y[i] = 2r·cos(ω)·y[i−1] − r²·y[i−2] */
  const nK = knock.th.length;
  const A = new Float32Array(Math.max(lenA, nK)), D = new Float32Array(Math.max(lenD, nK));
  for (const c of comps) {
    const k = 2 * c.r * Math.cos(c.w), r2 = c.r * c.r, aS = c.aS, aD = c.aD, both = Math.min(c.LA, c.LD), L = Math.max(c.LA, c.LD);
    let y2 = 0, y1 = c.r * Math.sin(c.w), i = 2;
    if (c.LA > 1) A[1] += aS * y1; if (c.LD > 1) D[1] += aD * y1;
    for (; i < both; i++) { const y = k * y1 - r2 * y2; y2 = y1; y1 = y; A[i] += aS * y; D[i] += aD * y; }
    if (c.LA > c.LD) for (; i < L; i++) { const y = k * y1 - r2 * y2; y2 = y1; y1 = y; A[i] += aS * y; }
    else for (; i < L; i++) { const y = k * y1 - r2 * y2; y2 = y1; y1 = y; D[i] += aD * y; }
  }
  const norm = .2 / Math.sqrt(loud) * dB(-3 * sstep((m - 84) / 24));
  const fade = (a, len, cap, sec) => { if (len < cap) return; const nf = Math.floor(sec * sr); for (let i = 0; i < nf; i++) a[len - 1 - i] *= i / nf; };
  fade(A, lenA, maxLen, 1.5); fade(D, lenD, maxD, 1.5);
  for (let i = 0; i < A.length; i++) A[i] *= norm;
  for (let i = 0; i < D.length; i++) D[i] *= norm;
  const kb = P.knock * (1 + 1.4 * sstep((m - 66) / 36)) * (m < 45 ? 1.3 : 1);
  const thS = .016 * kb, thD = .045 * kb - kappa * thS, tkS = .0012 * kb, tkD = .012 * kb - kappa * tkS, nT = knock.tk.length;
  for (let i = 0; i < nK; i++) { const t = knock.th[i]; A[i] += thS * t; D[i] += thD * t; }
  for (let i = 0; i < nT; i++) { const t = knock.tk[i]; A[i] += tkS * t; D[i] += tkD * t; }
  return { A, D, kappa, f0, B, K, partials: parts.length, comps: comps.length };
}
