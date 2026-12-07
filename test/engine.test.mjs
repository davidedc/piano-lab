/* The parts of the engine that need no audio device run under Node: tuning, inharmonicity, note synthesis. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tuning } from '../src/engine/tuning.js';
import { synthNote } from '../src/engine/note.js';
import { makeBody, makeKnock } from '../src/engine/body.js';
import { params } from '../src/engine/presets.js';

const SR = 44100;

test('A4 is 440 Hz with no tuning offset and no stretch', () => {
  assert.ok(Math.abs(tuning(69, { tune: 0, stretch: 0, inharm: 1 }).f0 - 440) < 1e-9);
});

test('octaves are stretched: the top is sharp, the bottom flat', () => {
  const P = params('grand'), et = m => 440 * Math.pow(2, (m - 69) / 12), cents = m => 1200 * Math.log2(tuning(m, P).f0 / et(m));
  assert.ok(cents(100) > 5 && cents(21) < -5, `C7 ${cents(100).toFixed(1)}, A0 ${cents(21).toFixed(1)} cents`);
});

test('inharmonicity follows the measured concert grand within ±40 %', () => {
  /* B measured on single notes of a sampled concert grand (see README, Calibration) */
  const measured = { 24: 8.4e-5, 36: 4.7e-5, 42: 7.0e-5, 46: 9.8e-5, 51: 1.33e-4, 57: 2.85e-4, 66: 5.4e-4, 69: 8.1e-4 };
  const P = params('grand');
  for (const [m, B] of Object.entries(measured)) {
    const r = tuning(+m, P).B / B;
    assert.ok(r > .6 && r < 1.4, `key ${m}: model B ${tuning(+m, P).B.toExponential(2)} vs measured ${B.toExponential(2)}`);
  }
});

const P = params('grand'), body = makeBody(P.body, P.bodySeed), knock = makeKnock(SR, P.body, 1003);
const notes = {};
for (const m of [21, 36, 48, 60, 72, 84, 96, 108]) notes[m] = synthNote(m, SR, P, body, knock);
const rms = (a, t0, t1) => { let s = 0; const i0 = Math.floor(t0 * SR), i1 = Math.min(a.length, Math.floor(t1 * SR)); for (let i = i0; i < i1; i++) s += a[i] * a[i]; return Math.sqrt(s / Math.max(1, i1 - i0)); };

test('every key renders finite, bounded samples', () => {
  for (const [m, n] of Object.entries(notes)) {
    for (const a of [n.A, n.D]) {
      let peak = 0; for (let i = 0; i < a.length; i++) { assert.ok(Number.isFinite(a[i]), `key ${m} sample ${i}`); peak = Math.max(peak, Math.abs(a[i])); }
      assert.ok(peak > 1e-3 && peak < 2, `key ${m} peak ${peak}`);
    }
    assert.ok(n.A.length > .4 * SR, `key ${m} lasts ${n.A.length / SR} s`);
  }
});

test('synthesis is deterministic', () => {
  const again = synthNote(60, SR, P, body, knock);
  assert.deepEqual(again.A.subarray(0, 4000), notes[60].A.subarray(0, 4000));
});

test('strings per key: one in the low bass, two above, three from the tenor up', () => {
  assert.equal(notes[21].K, 1); assert.equal(notes[36].K, 2); assert.equal(notes[60].K, 3);
});

test('treble notes die faster than bass notes', () => {
  const drop = m => 20 * Math.log10(rms(notes[m].A, .05, .15) / rms(notes[m].A, 1.9, 2.1));
  assert.ok(drop(84) > drop(48) + 6, `drop over 2 s: C6 ${drop(84).toFixed(1)} dB, C3 ${drop(48).toFixed(1)} dB`);
  assert.ok(drop(48) > 3, 'C3 decays');
});

test('the hard layer is brighter than the soft one', () => {
  /* spectral centroid of the first 100 ms of A (softest strike) vs A + D (hardest) */
  const centroid = a => { const N = 4096, x = a.subarray(0, N); let num = 0, den = 0;
    for (let k = 1; k < N / 2; k += 4) { let c = 0, s = 0; for (let i = 0; i < N; i++) { const w = x[i] * (.5 - .5 * Math.cos(2 * Math.PI * i / N)); c += w * Math.cos(2 * Math.PI * k * i / N); s += w * Math.sin(2 * Math.PI * k * i / N); } const p = c * c + s * s; num += k * p; den += p; }
    return num / den * SR / N; };
  const n = notes[60], hard = n.A.map((v, i) => v * n.kappa + (n.D[i] || 0));
  assert.ok(centroid(hard) > centroid(n.A) * 1.3, `soft ${centroid(n.A).toFixed(0)} Hz, hard ${centroid(hard).toFixed(0)} Hz`);
});
