/* Nocturne in A minor, and four variations on its theme. Written for this project. */
import { score, fin } from './score.js';

/* the theme: per bar one bass note and a five-note arpeggio; the melody as [bar, beat, midi, beats, velocity]
   harmony: Am – Fmaj7 – Dm(add9) – E7 – C – Fmaj7♯11 – Bø7 → E7 – Am */
const BARS = [[45, [52, 57, 59, 60, 64]], [41, [48, 53, 57, 60, 64]], [38, [45, 50, 53, 57, 64]], [40, [47, 52, 56, 59, 62]], [36, [43, 52, 55, 60, 64]], [41, [48, 52, 57, 59, 64]], [35, [47, 50, 53, 57, 62]], [33, [45, 52, 57, 60, 64]]];
const MEL = [[0, 0, 76, 2, .62], [0, 2, 74, .5, .5], [0, 2.5, 72, .5, .5], [0, 3, 71, 1, .55], [1, 0, 69, 1.5, .58], [1, 1.5, 72, .5, .5], [1, 2, 76, 2, .66], [2, 0, 77, 2, .7], [2, 2, 76, .5, .56], [2, 2.5, 74, .5, .52], [2, 3, 69, 1, .5],
  [3, 0, 71, 2.5, .6], [3, 2.5, 68, .5, .45], [3, 3, 71, .5, .5], [3, 3.5, 74, .5, .56], [4, 0, 72, 1, .6], [4, 1, 76, 1, .66], [4, 2, 81, 1.5, .8], [4, 3.5, 79, .5, .6], [5, 0, 76, 2, .66], [5, 2, 71, 1, .5], [5, 3, 72, 1, .54],
  [6, 0, 74, 1.5, .6], [6, 1.5, 77, .5, .58], [6, 2, 76, 1, .6], [6, 3, 74, 1, .5], [7, 0, 72, 1, .52], [7, 1, 71, 1, .46], [7, 2, 69, 2, .5]];
const G = 'Nocturnes';

/* I: the theme. Melody over pedalled arpeggios. */
function theme() {
  const S = score({ bpm: 58, seed: 11 });
  BARS.forEach(([root, tn], b) => {
    const o = b * 4; if (b) S.p(o - .1, false); S.p(o + .14, true);
    S.n(o, root, 4, .42);
    const pat = b === 6 ? [tn[0], tn[1], tn[2], null, 47, 56, 62, 59] : [tn[0], tn[1], tn[2], tn[3], tn[4], tn[3], tn[2], tn[1]];
    pat.forEach((m, i) => { if (m != null && i) S.n(o + i * .5, m, .9, .26 + .05 * Math.sin(i * .9) + (i === 4 ? .04 : 0)); });
    if (b === 6) { S.p(o + 1.9, false); S.p(o + 2.12, true); S.n(o + 2, 40, 2, .4); }
  });
  for (const [b, bt, m, d, v] of MEL) S.n(b * 4 + bt, m, d * .96, v);
  S.p(31.9, false); S.p(32.15, true);
  [33, 40, 45, 52, 57, 60, 64, 69].forEach((m, i) => S.n(32.3 + i * .16 + i * i * .012, m, 7, .3 + .02 * i)); S.n(34.6, 88, 4, .3);
  S.p(39.6, false);
  return fin(S, 3.5, { id: 'nocturne-1', group: G, title: 'Nocturne I', label: 'I', hint: 'the theme: melody over pedalled arpeggios, A minor' });
}

/* II: in A major, in a 12/8 lilt. The left hand rocks in triplets, the melody gains a second voice in thirds and sixths.
   harmony: A – F♯m7 – D(add9) – E7 – A/C♯ – Dmaj7 – Bm7 → E7 – A */
function maggiore() {
  const S = score({ seed: 102, tempo: [[0, 58], [14, 62], [24, 60], [28, 52], [32, 48]] });
  const MAJ = { 0: 1, 5: 6, 7: 8 };                                        // C→C♯, F→F♯, G→G♯
  const sw = x => { const i = Math.floor(x + 1e-9), f = x - i; return i + (Math.abs(f - .5) < 1e-6 ? 2 / 3 : f); };   // straight eighths → long-short triplets
  const LH = [[45, 52, 57, 61, 64], [42, 49, 52, 57, 61], [38, 45, 52, 54, 57], [40, 47, 50, 56, 59], [37, 45, 52, 57, 61], [38, 45, 49, 54, 57], [35, 42, 45, 50, 54], [33, 45, 52, 57, 61]];
  const E7 = [40, 47, 50, 56, 59], WAVE = [0, 1, 2, 3, 4, 3, 2, 3, 4, 3, 2, 1];
  for (let bar = 0; bar < 8; bar++) {
    const o = bar * 4; if (bar) S.p(o - .08, false); S.p(o + .12, true);
    if (bar === 6) { S.p(o + 1.92, false); S.p(o + 2.1, true); }
    for (let i = 0; i < 12; i++) {
      const second = bar === 6 && i >= 6, v = second ? E7 : LH[bar], k = second ? WAVE[i - 6] : WAVE[i], b = o + i / 3;
      const end = o + (bar === 6 && !second ? 2 : 4);
      S.n(b, v[k], k === 0 ? end - b : 1, k === 0 ? .38 : .2 + (i % 3 === 0 ? .03 : 0) + .03 * Math.sin(i * .7));
    }
  }
  for (const [bar, bt, m, d, v] of MEL) {
    const p = m % 12, mm = m - p + (MAJ[p] ?? p), b = bar * 4 + sw(bt), e = bar * 4 + sw(bt + d);
    S.n(b, mm, (e - b) * .97, v + .05);
  }
  [[6, 73, 2, .4], [8, 74, 2, .42], [18, 73, 1.6, .46], [20, 73, 2, .4]].forEach(([b, m, d, v]) => S.n(b, m, d, v));   // the second voice
  S.p(31.92, false); S.p(32.12, true);
  [33, 40, 45, 52, 57, 61, 64, 69].forEach((m, i) => S.n(32.3 + i * .16 + i * i * .012, m, 6, .28 + .02 * i)); S.n(34.6, 85, 3.5, .24); S.n(35.2, 88, 3, .22);
  S.p(38.5, false);
  return fin(S, 3, { id: 'nocturne-2', group: G, title: 'Nocturne II · maggiore', label: 'II · maggiore', hint: 'the theme in A major, rocking 12/8 left hand, melody in thirds and sixths' });
}

/* III: the melody moves down to the tenor (the warm middle of the piano); the right hand answers with soft
   off-beat chords above it, the bass holds the harmony. */
function tenor() {
  const S = score({ seed: 203, tempo: [[0, 54], [28, 52], [32, 40]] });
  const UP = [[72, 76, 81], [72, 76, 81], [74, 77, 81], [74, 80, 83], [72, 76, 79], [71, 76, 81], [74, 77, 81], [72, 76, 81]], E7UP = [74, 80, 83];
  BARS.forEach(([root], bar) => {
    const o = bar * 4; if (bar) S.p(o - .08, false); S.p(o + .12, true);
    S.n(o, root, 4, .4); if (bar === 0 || bar === 4) S.n(o + .02, root - 12, 4, .28);
    if (bar === 6) { S.p(o + 1.92, false); S.p(o + 2.1, true); S.n(o + 2, 40, 2, .38); S.n(o + 2.02, 28, 2, .26); }
    else S.n(o + 2, root + 7, 2, .24);
    [.5, 1.5, 2.5, 3.5].forEach((x, i) => {
      if (bar === 7 && x > 2) return;
      const ch = bar === 6 && x > 2 ? E7UP : UP[bar];
      ch.forEach((m, k) => S.n(o + x + k * .01, m, .4, [.17, .15, .18, .14][i] + (k === 2 ? .02 : 0)));
    });
  });
  for (const [bar, bt, m, d, v] of MEL) S.n(bar * 4 + bt, m - 12, d * .97, v + .06);
  S.p(31.92, false); S.p(32.12, true);
  [33, 45, 52, 57, 60, 64].forEach((m, i) => S.n(32.25 + i * .14, m, 6, .28 + .02 * i));
  [81, 84, 88].forEach((m, i) => S.n(34.2 + i * .22, m, 4, .2 - .02 * i));
  S.p(39, false);
  return fin(S, 3, { id: 'nocturne-3', group: G, title: 'Nocturne III · in the tenor', label: 'III · tenor', hint: 'melody in the warm middle register, soft off-beat chords above' });
}

/* IV: memory. Very slow and breathing: deep open fifths, a soft inner third and seventh, the melody thinned out and
   doubled at the octave, a few distant echoes. Lots of pedal and air. */
function memory() {
  const tempo = []; for (let k = 0; k < 8; k++) tempo.push([k * 4, 48], [k * 4 + 3.4, 41]); tempo.push([32, 40]);
  const S = score({ seed: 304, tempo, jitter: .03 });
  const BASS = [[33, 40], [29, 36], [26, 33], [28, 35], [36, 43], [29, 36], [35, 41], [33, 40]];
  const SHELL = [[60, 67], [57, 64], [53, 60], [56, 62], [52, 59], [57, 64], [50, 57], [60, 67]];
  const LINE = [[0, 0, 76, 3], [0, 3, 71, 1], [1, 0, 69, 1.5], [1, 1.5, 72, .5], [1, 2, 76, 2], [2, 0, 77, 2], [2, 2, 76, 1], [2, 3, 69, 1], [3, 0, 71, 3], [3, 3, 74, 1],
    [4, 0, 72, 1], [4, 1, 76, 1], [4, 2, 81, 2], [5, 0, 76, 2], [5, 2, 71, 1], [5, 3, 72, 1], [6, 0, 74, 2], [6, 2, 76, 1], [6, 3, 74, 1], [7, 0, 72, 1], [7, 1, 71, 1], [7, 2, 69, 2]];
  BASS.forEach(([a, b], bar) => {
    const o = bar * 4; if (bar) S.p(o - .06, false); S.p(o + .1, true);
    S.n(o, a, 4, .4); S.n(o + .03, b, 4, .31);
    if (bar === 6) {
      S.n(o + .75, 50, 1.2, .21); S.n(o + .8, 57, 1.1, .19);
      S.p(o + 1.94, false); S.p(o + 2.1, true); S.n(o + 2, 28, 2, .36); S.n(o + 2.03, 35, 2, .27); S.n(o + 2.5, 56, 1.5, .2); S.n(o + 2.55, 62, 1.4, .18);
    } else { S.n(o + 1.5, SHELL[bar][0], 2.5, .21); S.n(o + 1.56, SHELL[bar][1], 2.4, .19); }
  });
  for (const [bar, bt, m, d] of LINE) { const b = bar * 4 + bt, v = .34 + .1 * Math.sin(Math.PI * b / 32); S.n(b, m, d * .98, v); S.n(b, m + 12, d * .98, v - .03); }
  [[7.5, 100], [15.5, 98], [31.5, 93]].forEach(([b, m]) => S.n(b, m, 1.5, .15));                       // echoes
  S.p(31.94, false); S.p(32.1, true);
  S.n(32, 21, 6, .36); S.n(32.04, 33, 6, .29);
  [57, 60, 64].forEach((m, i) => S.n(32.6 + i * .2, m, 5, .2));
  S.n(34.2, 88, 4, .16); S.n(34.5, 93, 4, .14);
  S.p(38.5, false);
  return fin(S, 3, { id: 'nocturne-4', group: G, title: 'Nocturne IV · memory', label: 'IV · memory', hint: 'very slow, sparse octaves over deep fifths, rubato, long pedal' });
}

/* V: agitato, in D minor. Rolling sextuplets over two octaves in the left hand, the melody in octaves, filled into
   chords at the climax, then subsiding. */
function agitato() {
  const S = score({ seed: 405, jitter: .008, tempo: [[0, 66], [14, 72], [18, 74], [21, 68], [28, 60], [32, 44]] });
  const LH = [[38, 45, 50, 53, 57, 62], [34, 41, 46, 50, 53, 57], [31, 38, 43, 46, 50, 57], [33, 40, 45, 49, 52, 55], [29, 41, 48, 53, 57, 60], [34, 41, 45, 50, 52, 57], [28, 34, 40, 43, 46, 50], [26, 33, 38, 41, 45, 50]];
  const A7 = [33, 40, 45, 49, 52, 55], TRI = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1];
  const PCS = [[2, 5, 9], [10, 2, 5], [7, 10, 2], [9, 1, 4, 7], [5, 9, 0], [10, 2, 5], [4, 7, 10, 2], [2, 5, 9]];  // chord tones that may fill the octaves
  const DYN = [.36, .42, .52, .62, .8, .62, .48, .36];
  for (let bar = 0; bar < 8; bar++) {
    const o = bar * 4; if (bar) S.p(o - .06, false); S.p(o + .1, true);
    if (bar === 6) { S.p(o + 1.94, false); S.p(o + 2.1, true); }
    for (let i = 0; i < 24; i++) {
      if (bar === 7 && i >= 18) break;
      const half = bar === 6 && i >= 12, v = half ? A7 : LH[bar], j = half ? i - 12 : i, k = TRI[j % 10], b = o + i / 6;
      const end = o + (bar === 6 && !half ? 2 : 4);
      S.n(b, v[k], k === 0 ? end - b : .4, DYN[bar] * .6 + (j % 6 === 0 ? .07 : 0) + (k === 0 ? .05 : 0));
    }
  }
  for (const [bar, bt, m, d, v0] of MEL) {
    const b = bar * 4 + bt, lo = m - 7, hi = m + 5, v = DYN[bar] + .1 + (v0 - .55) * .5;
    S.n(b, lo, d * .95, v); S.n(b, hi, d * .95, v - .03);
    if (bar >= 2 && bar <= 5 && d >= 1) {
      let last = hi; const fill = [];
      for (let x = hi - 3; x >= lo + 3 && fill.length < 2; x--) if (PCS[bar].includes(x % 12) && last - x >= 3) { fill.push(x); last = x; }
      fill.forEach(x => S.n(b + .01, x, d * .95, v - .12));
    }
  }
  S.p(31.94, false); S.p(32.1, true);
  [26, 33, 38, 45, 50, 53].forEach((m, i) => S.n(32 + i * .1, m, 6, .34 - .02 * i));
  [62, 65, 69, 74].forEach((m, i) => S.n(33.6 + i * .12, m, 5, .2));
  S.p(38, false);
  return fin(S, 3, { id: 'nocturne-5', group: G, title: 'Nocturne V · agitato', label: 'V · agitato', hint: 'D minor, rolling left-hand sextuplets, melody in octaves, builds to forte' });
}

export const nocturnes = () => [theme(), maggiore(), tenor(), memory(), agitato()];
