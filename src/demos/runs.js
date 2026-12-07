/* Runs: fast passage work, for hearing attacks, evenness across the registers, dampers and pedal wash. */
import { score, fin } from './score.js';

const G = 'Runs';

/* I: A♭maj7 arpeggio over five octaves and back, pedalled, swelling in the middle */
function arpeggio() {
  const S = score({ bpm: 96, seed: 47 }); let b = 0; const run = [];
  for (let o = 0; o < 5; o++) for (const s of [0, 4, 7, 11]) run.push(32 + o * 12 + s);
  const up = run.concat([92]), all = up.concat(up.slice(0, -1).reverse());
  S.p(0, true); all.forEach((m, i) => { S.n(b, m, .3, .32 + .5 * Math.sin(Math.PI * i / all.length)); b += .25; }); S.p(b + .5, false);
  return fin(S, 2.5, { id: 'run-1', group: G, title: 'Run I · arpeggio', label: 'I · arpeggio', hint: 'pedalled A♭maj7 arpeggio over five octaves, then the dampers fall' });
}

/* II: D harmonic minor in octaves, three octaves up and down with no pedal, then contrary motion to a full chord */
function scales() {
  const S = score({ bpm: 120, seed: 512, jitter: .006 });
  const HM = [0, 2, 3, 5, 7, 8, 11], deg = k => 38 + 12 * Math.floor(k / 7) + HM[((k % 7) + 7) % 7], N = 21;
  const steps = []; for (let k = 0; k <= N; k++) steps.push(k); for (let k = N - 1; k >= 0; k--) steps.push(k);
  let b = 0;
  steps.forEach((k, i) => { const x = i <= N ? i / N : (steps.length - 1 - i) / N, v = .28 + .55 * x; S.n(b, deg(k), .3, v); S.n(b, deg(k) + 12, .3, v - .03); b += .25; });
  b += .75; S.n(b, deg(14), .3, .35); b += .25;
  for (let j = 1; j <= 14; j++) { const v = .35 + .45 * j / 14; S.n(b, deg(14 + j), .3, v); S.n(b, deg(14 - j), .3, v); b += .25; }
  b += .25; S.p(b - .05, true); S.chord(b, [26, 38, 50, 57, 62, 65, 69, 74, 86], 4, .8, .01); S.p(b + 4.5, false);
  return fin(S, 2.5, { id: 'run-2', group: G, title: 'Run II · scales in octaves', label: 'II · scales', hint: 'D harmonic minor in octaves, dry, crescendo and back; contrary motion to a chord' });
}

/* III: a diminished seventh falls from the top of the keyboard into C minor; a quiet C minor shimmer falls over
   the ringing chord; F♯°7 rises to G7 and home */
function cascade() {
  const S = score({ bpm: 60, seed: 523, jitter: .004 });       // at 60 bpm a beat is a second
  S.p(0, true);
  let i = 0; for (let m = 107; m >= 35; m -= 3, i++) S.n(i / 16, m, .5, .3 + .5 * i / 24);
  let t = 25 / 16 + .06;
  S.p(t - .03, false); S.p(t + .1, true); S.chord(t, [24, 36, 43, 48, 51, 55, 60], 3, .84, .008);
  t += 1.3; [108, 103, 99, 96, 91, 87, 84, 79, 75, 72, 67, 63, 60].forEach((m, k) => S.n(t + k / 12, m, .5, .3 - .01 * k));
  t += 13 / 12 + .5;
  S.p(t - .03, false); S.p(t + .1, true); [42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75].forEach((m, k) => S.n(t + k / 14, m, .4, .32 + .03 * k));
  t += 12 / 14 + .06;
  S.p(t - .03, false); S.p(t + .1, true); S.chord(t, [31, 43, 50, 53, 59, 65, 71], 1.2, .74, .006);
  t += 1.25;
  S.p(t - .03, false); S.p(t + .1, true); S.chord(t, [24, 36, 43, 51, 55, 60, 63, 72], 4, .62, .02);
  S.p(t + 4.4, false);
  return fin(S, 2.5, { id: 'run-3', group: G, title: 'Run III · cascade', label: 'III · cascade', hint: 'diminished seventh falling from the top into C minor, pedalled, loud to soft' });
}

/* IV: very fast, very soft black-key (pentatonic) ripples over a low F♯, Debussy-like water */
function ripples() {
  const S = score({ bpm: 60, seed: 534, jitter: .003, velJitter: .04 });
  const PC = [1, 3, 6, 8, 10], keys = (lo, hi) => { const a = []; for (let m = lo; m <= hi; m++) if (PC.includes(m % 12)) a.push(m); return a; };
  const wave = (t, lo, hi, back, rate, v0, v1) => {
    const all = keys(lo, hi).concat(keys(back, hi).reverse().slice(1));
    all.forEach((m, k) => S.n(t + k / rate, m, .35, v0 + (v1 - v0) * Math.sin(Math.PI * k / all.length)));
    return t + all.length / rate;
  };
  S.p(0, true); S.n(0, 30, 6, .3); S.n(.02, 42, 6, .24);
  let t = wave(.3, 49, 87, 61, 18, .14, .34);
  t = wave(t + .25, 54, 94, 66, 20, .14, .38);
  S.p(t + .1, false); S.p(t + .22, true); S.n(t + .2, 27, 5, .28); S.n(t + .22, 39, 5, .22);
  t = wave(t + .4, 46, 92, 51, 18, .12, .3);
  S.p(t + .1, false); S.p(t + .24, true);
  S.chord(t + .25, [30, 42, 49, 54, 58, 61, 63, 68], 5, .3, .05, .04);
  [85, 90, 94].forEach((m, k) => S.n(t + 1.4 + k * .3, m, 3, .15));
  S.p(t + 6, false);
  return fin(S, 2.5, { id: 'run-4', group: G, title: 'Run IV · pentatonic ripples', label: 'IV · ripples', hint: 'very fast, very soft black-key waves over a low F♯, pedalled' });
}

/* V: toccata in A minor. Repeated notes, a growing trill on the leading tone, a fast falling scale into a full chord. */
function toccata() {
  const S = score({ bpm: 132, seed: 545, jitter: .004 });
  let b = 0;
  for (let i = 0; i < 16; i++) S.n(b + i * .25, 69, .18, i % 4 ? .34 : .5);
  for (let i = 0; i < 4; i++) { S.n(b + i, 45, .4, .44); S.n(b + i + .5, 52, .3, .3); }
  b += 4;
  for (let i = 0; i < 16; i++) S.n(b + i * .25, i < 8 ? 74 : 76, .18, i % 4 ? .38 : .55);
  for (let i = 0; i < 4; i++) { S.n(b + i, i < 2 ? 38 : 40, .4, .46); S.n(b + i + .5, i < 2 ? 57 : 56, .3, .32); }
  b += 4;
  S.n(b, 28, 4, .5); S.n(b, 40, 4, .45);
  for (let i = 0; i < 24; i++) S.n(b + i / 6, i % 2 ? 69 : 68, .14, .3 + .4 * i / 23);
  b += 4;
  const AHM = [0, 2, 3, 5, 7, 8, 11], deg = k => 45 + 12 * Math.floor(k / 7) + AHM[((k % 7) + 7) % 7];
  for (let k = 25, j = 0; k >= 0; k--, j++) S.n(b + j / 6, deg(k), .2, .45 + .35 * j / 25);
  b += 26 / 6 + 1 / 6;
  S.p(b - .05, true); S.chord(b, [33, 45, 52, 57, 60, 64, 69, 72, 76], 4, .9, .008); S.p(b + 4.5, false);
  return fin(S, 2.5, { id: 'run-5', group: G, title: 'Run V · toccata', label: 'V · toccata', hint: 'repeated notes, a growing trill, a fast falling scale into a full A minor chord' });
}

export const runs = () => [arpeggio(), scales(), cascade(), ripples(), toccata()];
