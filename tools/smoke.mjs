#!/usr/bin/env node
/* Real-time smoke test of the page in headless Chrome: opens it, builds a model, plays pieces, switches models
   with the number keys, plays computer keys with the pedal, clicks a key, moves sliders. Prints the page state after
   each step, saves screenshots, and fails on any console error or exception.

   node tools/smoke.mjs [page = dist/piano-lab.html] [screenshot dir = renders] */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openPage, sleep } from './chrome.mjs';

const [page = 'dist/piano-lab.html', dir = 'renders'] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const P = await openPage(page);
let code = 0;
try {
  const shot = async name => { const r = await P.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }); writeFileSync(join(dir, name), Buffer.from(r.result.data, 'base64')); };
  const key = (k, code, type) => P.send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: k.toUpperCase().charCodeAt(0), text: type === 'keyDown' ? k : undefined });
  const tap = async (k, code) => { await key(k, code, 'keyDown'); await key(k, code, 'keyUp'); };
  const state = () => P.evaluate(`JSON.stringify({ model: PianoLab.model, ctx: PianoLab.ctx && PianoLab.ctx.state, keys: PianoLab.inst && PianoLab.inst.cache.size, voices: PianoLab.inst && PianoLab.inst.voices.length, demo: PianoLab.demo, lit: document.querySelectorAll('.key.down').length, status: document.getElementById('status').textContent })`);
  const step = async label => console.log(label.padEnd(18), await state());
  const click = sel => P.evaluate(`document.querySelector(${JSON.stringify(sel)}).click()`);

  await P.waitFor('typeof PianoLab === "object"');
  const demos = await P.evaluate('Object.keys(PianoKit.demos())');
  console.log(`${demos.length} pieces: ${demos.join(' ')}`);
  await shot('smoke-gate.png');
  await click('#begin'); await sleep(500); await step('after begin');
  await P.waitFor(`/ready/.test(document.getElementById('status').textContent)`, 30000); await step('keys built');
  await click('#demos [data-id="nocturne-1"]'); await sleep(2500); await step('nocturne-1'); await shot('smoke-lab.png');
  await tap('3', 'Digit3'); await sleep(2500); await step('model 3 (mellow)');
  await tap('1', 'Digit1'); await sleep(1500); await step('model 1 (synth)');
  await tap('2', 'Digit2'); await sleep(1500);
  for (const id of demos) { await click(`#demos [data-id="${id}"]`); await sleep(900); }
  await step('every piece');
  await click('#stop'); await tap('5', 'Digit5'); await sleep(400);
  await key(' ', 'Space', 'keyDown'); for (const k of ['a', 'd', 'g']) { await key(k, 'Key' + k.toUpperCase(), 'keyDown'); await sleep(120); } await sleep(300); await step('3 keys + pedal');
  for (const k of ['a', 'd', 'g']) await key(k, 'Key' + k.toUpperCase(), 'keyUp'); await sleep(300); await step('keys up, pedal');
  await key(' ', 'Space', 'keyUp'); await sleep(900); await step('pedal up');
  const box = JSON.parse(await P.evaluate(`JSON.stringify(document.querySelector('.key[data-m="64"]').getBoundingClientRect())`));
  const at = { x: box.x + box.width / 2, y: box.y + box.height * .85, button: 'left', clickCount: 1 };
  await P.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...at }); await sleep(250); await step('mouse on E4');
  await P.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...at }); await sleep(500);
  await P.evaluate(`(() => { for (const [id, v] of [['s-detune', 5], ['s-room', .5]]) { const s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event('input')); } })()`); await sleep(2500);
  await step('detune slider'); console.log('detune / room now', await P.evaluate('PianoLab.inst.P.detune + " / " + PianoLab.inst.P.room'));
  await click('#demos [data-id="chords-2"]'); await sleep(2000); await step('chords-2'); await shot('smoke-lab2.png');
  if (P.problems.length) { console.log('PROBLEMS:\n' + [...new Set(P.problems)].slice(0, 30).join('\n')); code = 2; } else console.log('no console errors or exceptions');
} catch (e) { console.error('FAILED:', e.message); code = 1; }
await P.close(); process.exit(code);
