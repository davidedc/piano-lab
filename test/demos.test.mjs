/* The demo pieces are well-formed and playable by two hands on one keyboard. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demos } from '../src/demos/index.js';
import { tempoMap } from '../src/demos/score.js';

const D = demos();

test('five nocturnes, five slow-chord pieces, five runs, and the studies', () => {
  const count = g => Object.values(D).filter(d => d.group === g).length;
  assert.equal(count('Nocturnes'), 5); assert.equal(count('Slow chords'), 5); assert.equal(count('Runs'), 5);
  assert.ok(D.staccato && D.dynamics);
});

for (const [id, d] of Object.entries(D)) test(`${id} is well-formed`, () => {
  assert.equal(d.id, id);
  for (const k of ['group', 'title', 'label', 'hint']) assert.ok(typeof d[k] === 'string' && d[k].length, `${k} missing`);
  assert.ok(d.notes.length > 10);
  for (const n of d.notes) {
    assert.ok(Number.isInteger(n.m) && n.m >= 21 && n.m <= 108, `key ${n.m}`);
    assert.ok(n.v > 0 && n.v <= 1, `velocity ${n.v}`);
    assert.ok(n.d > 0 && n.t >= 0, `time ${n.t} duration ${n.d}`);
  }
  for (let i = 1; i < d.notes.length; i++) assert.ok(d.notes[i].t >= d.notes[i - 1].t, 'notes sorted');
  for (let i = 1; i < d.ped.length; i++) assert.notEqual(d.ped[i].down, d.ped[i - 1].down, `pedal events alternate (at ${d.ped[i].t.toFixed(2)} s)`);
  assert.ok(d.dur > Math.max(...d.notes.map(n => n.t + n.d)));
  /* no key struck twice at once (two hands cannot play the same key together) */
  const last = {};
  for (const n of d.notes) { const p = last[n.m]; assert.ok(!(p && n.t - p.t < .03), `key ${n.m} struck twice at ${n.t.toFixed(3)} s`); last[n.m] = n; }
});

test('tempo map: constant tempo is linear, a ritardando takes longer', () => {
  const flat = tempoMap([[0, 60]]); assert.ok(Math.abs(flat(10) - 10) < 1e-9);
  const rit = tempoMap([[0, 60], [4, 30]]); assert.ok(rit(4) > 4 && rit(4) < 8);
  assert.ok(Math.abs(rit(4) - 4 * Math.log(2) / (30 / 60)) < 1e-9);       // ∫ 60/(60 − 7.5b) db over 0..4 = 8 ln 2
});
