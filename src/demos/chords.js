/* Slow chords: sustained voicings for hearing the sound of chords, the long decay and the pedal resonance. */
import { score, fin } from './score.js';

const G = 'Slow chords';

/* I: soft wide voicings in D♭, each answered by a high note */
function wide() {
  const S = score({ bpm: 50, seed: 23 });
  const ch = [[[37, 44, 53], [60, 63, 68, 77]], [[34, 46, 53], [61, 63, 68, 72]], [[30, 42, 49], [58, 60, 65, 68]], [[32, 44, 51], [54, 61, 65, 70]], [[25, 37, 44, 53], [58, 63, 65, 68, 75]]];
  ch.forEach(([lh, rh], i) => {
    const o = i * 4; if (i) S.p(o - .12, false); S.p(o + .1, true);
    lh.concat(rh).forEach((m, k) => S.n(o + k * .055, m, 3.7, (k < lh.length ? .34 : .3) + (k === lh.length + rh.length - 1 ? .16 : 0)));
    const top = rh[rh.length - 1]; S.n(o + 2.25, top + 12, 1.6, .3); if (i % 2 === 0) S.n(o + 3, rh[1] + 12, 1, .24); else S.n(o + 3.25, rh[2] + 12, .75, .22);
  });
  S.p(23.5, false);
  return fin(S, 3, { id: 'chords-1', group: G, title: 'Slow chords I', label: 'I', hint: 'soft wide voicings in D♭, pedal, long tails' });
}

/* II: open fifths and fourths, no thirds in the bass: Dsus – B♭maj9 – Csus2 – Fmaj7 – Gadd9 – Dsus2 */
function openFifths() {
  const S = score({ seed: 211, tempo: [[0, 44], [20, 44], [24, 38]] });
  const CH = [[38, 45, 52, 57, 62, 67, 72], [34, 41, 48, 57, 62, 65, 69], [36, 43, 50, 55, 62, 67, 72], [29, 41, 48, 57, 60, 64, 69], [31, 43, 50, 57, 59, 62, 67], [26, 38, 45, 52, 57, 62, 64, 69]];
  const TOP = [76, 74, 79, 76, 74, 81], DYN = [.3, .34, .38, .42, .36, .28];
  CH.forEach((c, i) => {
    const o = i * 4; if (i) S.p(o - .1, false); S.p(o + .1, true);
    S.chord(o, c, i === 5 ? 8 : 3.8, DYN[i], .045, .06);
    S.n(o + 2.5, TOP[i], 1.5, DYN[i] - .06);
  });
  S.p(29.5, false);
  return fin(S, 3, { id: 'chords-2', group: G, title: 'Slow chords II · open fifths', label: 'II · open fifths', hint: 'suspended quartal voicings over open fifths, modal D' });
}

/* III: low and dark, C minor: Cm(add9) – A♭maj7♯11 – Fm9 – Gsus → G7♭9 – Cm. The bass strings at work. */
function lowDark() {
  const S = score({ seed: 223, tempo: [[0, 40], [16, 40], [20, 34]] });
  const steps = [[0, [24, 36, 43, 51, 55, 62], .26], [4, [32, 44, 51, 55, 60, 62], .34], [8, [29, 41, 48, 51, 56, 60, 67], .5], [12, [31, 43, 50, 53, 60, 65], .44], [14, [31, 43, 53, 59, 68], .36], [16, [24, 36, 43, 48, 51, 55, 63], .3]];
  steps.forEach(([b, c, v], i) => {
    if (i) S.p(b - .08, false); S.p(b + .1, true);
    S.chord(b, c, i === steps.length - 1 ? 6 : steps[i + 1][0] - b - .1, v, .05, .05);
  });
  S.n(18, 79, 3, .15); S.n(18.4, 84, 3, .13);
  S.p(22.5, false);
  return fin(S, 3, { id: 'chords-3', group: G, title: 'Slow chords III · low and dark', label: 'III · low and dark', hint: 'C minor in the bass register, swelling to mezzo-forte and back' });
}

/* IV: a chorale in F, four voices with the bass doubled, legato pedalling (lift as the new chord sounds).
   F – B♭/D – C/E – F – Dm – Gm7 – C7sus – C7 ‖ F/A – B♭ – B♭m – F/C – C7 – F */
function chorale() {
  const S = score({ seed: 237, jitter: .01, tempo: [[0, 52], [22, 50], [28, 40]] });
  const CH = [[41, 60, 65, 69], [38, 62, 65, 70], [40, 60, 64, 72], [41, 57, 65, 72], [38, 57, 65, 74], [43, 58, 65, 74], [36, 58, 65, 72], [36, 58, 64, 72],
    [45, 60, 65, 72], [46, 62, 65, 74], [46, 61, 65, 73], [48, 57, 60, 65, 72], [36, 48, 55, 58, 64, 70], [29, 41, 57, 60, 65, 69]];
  const LEN = [2, 2, 2, 2, 2, 2, 2, 4, 2, 2, 2, 2, 2, 8], DYN = [.32, .36, .4, .38, .44, .48, .44, .36, .34, .42, .4, .36, .32, .28];
  const TIE = new Set([7, 10]);                                           // common tones are held into these chords, not restruck
  const LOW = new Set([0, 3, 4, 5, 9, 10]);                               // root-position chords get the bass doubled an octave down
  const voiced = (c, i) => LOW.has(i) ? [c[0] - 12, ...c] : c;
  const start = []; let b = 0; for (const l of LEN) { start.push(b); b += l; }
  CH.forEach((c, i) => {
    const notes = voiced(c, i), o = start[i], roll = i === CH.length - 1 ? .06 : .012;
    if (i) { S.p(o + .02, false); S.p(o + .16, true); } else S.p(.1, true);
    const held = TIE.has(i + 1) ? voiced(CH[i + 1], i + 1) : [], prev = TIE.has(i) ? voiced(CH[i - 1], i - 1) : [];
    notes.forEach((m, k) => { if (!prev.includes(m)) S.n(o + k * roll, m, LEN[i] + (held.includes(m) ? LEN[i + 1] : 0) - k * roll, DYN[i] + (k === notes.length - 1 ? .06 : 0)); });
  });
  S.p(b - .5, false);
  return fin(S, 3, { id: 'chords-4', group: G, title: 'Slow chords IV · chorale', label: 'IV · chorale', hint: 'four-part chorale in F, legato pedalling, minor-iv turn' });
}

/* V: high and glassy, E major: Emaj9 – C♯m9 – Amaj7♯11 – B9sus – Emaj9, open voicings in the treble with glints above */
function glassy() {
  const S = score({ seed: 251, tempo: [[0, 46], [16, 46], [20, 38]] });
  const CH = [[[52, 59, 64], [75, 78, 80, 83]], [[49, 56, 61], [71, 75, 76, 80]], [[45, 52, 57], [68, 73, 75, 80]], [[47, 54, 59], [69, 73, 76, 81]], [[40, 52, 59], [75, 78, 80, 83, 87]]];
  const GLINT = [[87, 92, 95], [88, 92, 87], [85, 92, 87], [85, 88, 93], [90, 92, 99]], DYN = [.3, .28, .34, .36, .26];
  CH.forEach(([lh, rh], i) => {
    const o = i * 4, last = i === CH.length - 1; if (i) S.p(o - .1, false); S.p(o + .1, true);
    S.chord(o, lh, last ? 7 : 3.8, DYN[i] + .04, .04);
    S.chord(o + .12, rh, last ? 7 : 3.7, DYN[i], .05, .05);
    GLINT[i].forEach((m, k) => S.n(o + 2 + k * .5 + (k === 2 ? .25 : 0), m, 1.5, .2 - .025 * k));
  });
  S.p(23, false);
  return fin(S, 3, { id: 'chords-5', group: G, title: 'Slow chords V · high and glassy', label: 'V · high and glassy', hint: 'E major in the treble, open voicings, glints near the top' });
}

export const chords = () => [wide(), openFifths(), lowDark(), chorale(), glassy()];
