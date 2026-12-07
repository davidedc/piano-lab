/* A small score builder. Positions and durations are written in beats; the tempo map turns them into seconds,
   so rubato and ritardando are just tempo points. Timing and velocity get a little seeded human unevenness. */
import { clamp, rng } from '../engine/util.js';

/* [[beat, bpm], ...] → beat ⇒ seconds. bpm moves linearly between points and holds outside them. */
export function tempoMap(points) {
  const pts = points.slice().sort((a, b) => a[0] - b[0]);
  if (pts[0][0] !== 0) pts.unshift([0, pts[0][1]]);
  const span = (s, b) => { const x = b - s.b0; return Math.abs(s.k) < 1e-12 ? 60 * x / s.v0 : 60 / s.k * Math.log((s.v0 + s.k * x) / s.v0); };
  const segs = []; let t = 0;
  for (let i = 0; i < pts.length; i++) {
    const [b0, v0] = pts[i], nx = pts[i + 1], s = { b0, v0, k: nx ? (nx[1] - v0) / (nx[0] - b0) : 0, t0: t };
    segs.push(s); if (nx) t += span(s, nx[0]);
  }
  return b => {
    if (b < 0) return b * 60 / segs[0].v0;
    let s = segs[0]; for (const q of segs) { if (b >= q.b0) s = q; else break; }
    return s.t0 + span(s, b);
  };
}

/* score({ bpm | tempo, seed, jitter (s), velJitter }) → builder with
     n(beat, midi, beats, velocity)                          one note
     p(beat, down)                                           sustain pedal
     chord(beat, midis, beats, velocity, roll, topAccent)    rolled upwards by `roll` beats per note */
export function score({ bpm, tempo, seed = 1, jitter = .016, velJitter = .05 }) {
  const time = tempoMap(tempo || [[0, bpm]]), r = rng(seed), S = { notes: [], ped: [], time };
  S.n = (b, m, d, v) => { const t0 = time(b); S.notes.push({ t: Math.max(0, t0 + (r() - .5) * jitter), m, d: time(b + d) - t0, v: clamp(v + (r() - .5) * velJitter, .03, 1) }); };
  S.p = (b, down) => S.ped.push({ t: Math.max(0, time(b)), down });
  S.chord = (b, ms, d, v, roll = 0, top = 0) => ms.forEach((m, k) => S.n(b + k * roll, m, d - k * roll, v + (k === ms.length - 1 ? top : 0)));
  return S;
}

/* finish: sorted notes, total duration (last release + tail seconds), plus metadata { id, group, title, label, hint } */
export function fin(S, tail, meta) {
  const notes = S.notes.slice().sort((a, b) => a.t - b.t), ped = S.ped.slice().sort((a, b) => a.t - b.t);
  return Object.assign({ notes, ped, dur: Math.max(...notes.map(n => n.t + n.d)) + tail }, meta);
}
