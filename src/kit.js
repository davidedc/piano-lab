/* PianoKit: the engine's public face, used by the page, by the tools in tools/ and from the browser console. */
import { BASE, PRESETS, BAKED, params } from './engine/presets.js';
import { makeBody, makeKnock } from './engine/body.js';
import { tuning } from './engine/tuning.js';
import { synthNote } from './engine/note.js';
import { noiseIR, resonanceIR } from './engine/impulse.js';
import { outputStage } from './engine/audio.js';
import { Piano } from './engine/piano.js';
import { SynthPiano } from './engine/synth-piano.js';
import { MODELS, create } from './engine/instruments.js';
import { schedule } from './engine/schedule.js';
import { offline as render, wav } from './engine/offline.js';
import { demos } from './demos/index.js';

/* offline({ demo: 'nocturne-1', model: 'grand', params: {...}, sampleRate }) → { buf, ... }; or give notes/ped instead of demo */
function offline(job) {
  if (job.demo && !demos()[job.demo]) throw new Error(`unknown demo "${job.demo}"; known: ${Object.keys(demos()).join(', ')}`);
  return render(job, job.demo ? demos()[job.demo] : null);
}

export const PianoKit = {
  BASE, PRESETS, BAKED, MODELS, params, create, Piano, SynthPiano, outputStage, schedule, demos, offline, wav,
  synthNote, makeBody, makeKnock, tuning, noiseIR, resonanceIR,
};
