/* The instrument's parameters and the models built from them. */

export const BASE = {
  tune: 0,          // cents, whole instrument
  stretch: .6,      // octave stretching (Railsback) amount
  inharm: 1,        // string stiffness multiplier (short strings = more)
  detune: .6,       // cents of mistuning between the strings of one key
  hard: .5,         // hammer felt hardness 0..1
  tilt: 0,          // dB per octave around 500 Hz
  decay: 1,         // sustain length multiplier
  prompt: 1,        // strength of the fast first decay stage
  knock: 1,         // hammer / key-bed noise
  body: 'grand', bodySeed: 3,
  strike: 0, rag: 1, phantom: .6, maxStrings: 3,
  velTimbre: 2.2, velGain: 1.4, release: 1, width: .35,
  room: .2, res: 1, chorus: 0, wow: 0, level: 1.5, hall: .12,
};

export const PRESETS = {
  grand: { label: 'Concert grand', note: 'Long sustain, clear attack, full bass. The reference model.', detune: .4 },
  mellow: { label: 'Mellow studio grand', note: 'Softer felt and a darker top: close to the measured reference instrument.', hard: .3, tilt: -.5, knock: .8, decay: 1.1, detune: .4, velTimbre: 2.6 },
  memory: { label: 'Detuned memory piano', note: 'Mellow grand, unisons drifted apart, slightly flat, through tape wow and a little chorus.', hard: .36, tilt: -.4, detune: 3.2, tune: -9, decay: 1.05, knock: .9, chorus: .3, wow: .55, room: .25, hall: .4 },
  upright: { label: 'Upright', note: 'Shorter strings (more inharmonic), boxier body, shorter sustain, more action noise.', body: 'upright', inharm: 2.3, decay: .55, detune: 1.5, knock: 1.9, phantom: .3, width: .2, room: .28 },
  felt: { label: 'Felt piano', note: 'Felt strip between hammers and strings: very soft, intimate, lots of mechanism.', body: 'upright', inharm: 2, decay: .5, detune: 1.2, knock: 3.2, hard: .06, tilt: -1.2, room: .14, velGain: 1.25, hall: .06 },
  electric: { label: 'Electric grand', note: 'Real strings and hammers but pickups instead of a soundboard (CP-70 family), chorused.', body: 'pickup', maxStrings: 2, hard: .72, decay: 1.5, knock: .12, detune: 1.6, inharm: 1.4, chorus: .5, phantom: .2, room: .1, res: .3 },
};

/* parameters that are baked into the computed keys: changing one means recomputing them */
export const BAKED = ['tune', 'stretch', 'inharm', 'detune', 'hard', 'tilt', 'decay', 'prompt', 'knock', 'body', 'bodySeed', 'strike', 'rag', 'phantom', 'maxStrings'];

export const params = (id, overrides) => Object.assign({}, BASE, PRESETS[id] || {}, overrides || {});
