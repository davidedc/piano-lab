/* Sequenced playing. A sequence is { notes: [{ t, m, d, v }], ped: [{ t, down }], dur } in seconds.
   The sustain pedal is folded into each note's damping time: a note released while the pedal is down rings until the next lift. */
export function schedule(piano, seq, t0) {
  const ped = (seq.ped || []).slice().sort((a, b) => a.t - b.t), voices = [];
  const downAt = t => { let d = false; for (const p of ped) { if (p.t > t) break; d = p.down; } return d; };
  const nextUp = t => { for (const p of ped) if (p.t > t && !p.down) return p.t; return Infinity; };
  for (const p of ped) piano.pedalAt(p.down, t0 + p.t);
  for (const n of seq.notes) { const end = n.t + n.d, off = downAt(end) ? nextUp(end) : end; voices.push(piano.play(n.m, n.v, t0 + n.t, isFinite(off) ? t0 + off : Infinity)); }
  return voices;
}
