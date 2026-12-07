/* Short studies of one aspect of the instrument at a time. */
import { score, fin } from './score.js';

const G = 'Studies';

/* staccato chords loud then soft (how the dampers stop the strings), then the same chord held */
function staccato() {
  const S = score({ bpm: 96, seed: 556 }); let b = 0;
  const CH = [[[44, 51, 56, 60, 63], .7], [[42, 49, 54, 58, 61], .55], [[40, 47, 52, 56, 59], .7], [[37, 44, 49, 53, 56], .85]];
  for (const [c, v] of CH) { c.forEach(m => S.n(b, m, .22, v)); b += 1; }
  b += 1;
  for (const [c, v] of CH) { c.forEach(m => S.n(b, m, .22, v * .4)); b += 1; }
  b += .5; [37, 44, 49, 53, 56, 61, 65, 68].forEach((m, i) => S.n(b + i * .02, m, 4, .6));
  return fin(S, 2.5, { id: 'staccato', group: G, title: 'Staccato', label: 'Staccato', hint: 'short chords loud, then soft (damper release), then held' });
}

/* one key pp→ff, a chord pp→ff, every octave, a hard bass fifth under soft treble */
function dynamics() {
  const S = score({ bpm: 60, seed: 31 }); let b = 0;
  for (const v of [.1, .2, .32, .45, .6, .75, .9, 1]) { S.n(b, 60, 1, v); b += 1.1; }
  b += .6; for (const v of [.15, .4, .7, 1]) { [48, 55, 60, 64, 67].forEach((m, i) => S.n(b + i * .012, m, 1.5, v)); b += 1.8; }
  b += .4; for (const m of [21, 33, 45, 57, 69, 81, 93, 105, 108]) { S.n(b, m, .95, .62); b += 1; }
  b += .4; S.p(b - .1, true); S.n(b, 28, 5, .95); S.n(b + .01, 35, 5, .9); S.n(b + 1.6, 100, 2, .25); S.n(b + 2.1, 96, 2, .22); S.n(b + 2.6, 91, 2, .25); S.p(b + 5.2, false);
  return fin(S, 2.5, { id: 'dynamics', group: G, title: 'Dynamics & registers', label: 'Dynamics & registers', hint: 'one key pp→ff, a chord pp→ff, every octave, bass fifth' });
}

export const studies = () => [staccato(), dynamics()];
