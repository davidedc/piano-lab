/* Model ids → instruments. 'synth' is the oscillator baseline, every other id is a preset of the modelled piano. */
import { PRESETS } from './presets.js';
import { Piano } from './piano.js';
import { SynthPiano } from './synth-piano.js';

export const MODELS = [
  { id: 'synth', label: 'Synth piano', note: 'Baseline: three detuned oscillators through a swept filter, the usual synth-patch piano. For comparison.' },
  ...Object.entries(PRESETS).map(([id, p]) => ({ id, label: p.label, note: p.note })),
];

export function create(ctx, dest, id, overrides) {
  return id === 'synth' ? new SynthPiano(ctx, dest) : new Piano(ctx, dest, Object.assign({}, PRESETS[id] || {}, overrides || {}));
}
