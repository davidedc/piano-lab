#!/usr/bin/env node
/* Render demo pieces offline in headless Chrome, write WAV files and print level statistics.

   node tools/render.mjs [--models grand,mellow | all] [--demos nocturne-1,run-3 | all] [--out renders] [--rate 44100] [--page dist/piano-lab.html]

   Defaults: --models grand --demos all. Exit code 2 if anything clipped, produced non-finite samples or logged an error. */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openPage } from './chrome.mjs';

const opt = { models: 'grand', demos: 'all', out: 'renders', rate: '44100', page: 'dist/piano-lab.html' };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i += 2) {
  const k = argv[i].replace(/^--/, '');
  if (!(k in opt) || argv[i + 1] == null) { console.error(`usage: node tools/render.mjs [--models a,b|all] [--demos a,b|all] [--out dir] [--rate hz] [--page file]`); process.exit(1); }
  opt[k] = argv[i + 1];
}
const db = x => (20 * Math.log10(Math.max(x, 1e-9))).toFixed(1);
const P = await openPage(opt.page);
let code = 0;
try {
  await P.waitFor('typeof PianoKit === "object"');
  const known = await P.evaluate('({ models: PianoKit.MODELS.map(m => m.id), demos: Object.keys(PianoKit.demos()) })');
  const pick = (v, all, what) => { const list = v === 'all' ? all : v.split(','); for (const x of list) if (!all.includes(x)) throw new Error(`unknown ${what} "${x}"; known: ${all.join(', ')}`); return list; };
  const models = pick(opt.models, known.models, 'model'), demos = pick(opt.demos, known.demos, 'demo');
  mkdirSync(opt.out, { recursive: true });
  for (const model of models) for (const demo of demos) {
    const t0 = Date.now();
    const m = await P.evaluate(`(async () => {
      const r = await PianoKit.offline(${JSON.stringify({ demo, model, sampleRate: +opt.rate })}), b = r.buf;
      let peak = 0, ss = 0, n = 0, clip = 0, bad = 0;
      for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) { const x = d[i]; if (!Number.isFinite(x)) { bad++; continue; } const a = Math.abs(x); if (a > peak) peak = a; if (a >= .999) clip++; ss += x * x; n++; } }
      window.__wav = new Uint8Array(await PianoKit.wav(b).arrayBuffer());
      return { len: window.__wav.length, dur: b.duration, peak, rms: Math.sqrt(ss / n), clip, bad, keys: r.keys };
    })()`);
    const parts = [], CH = 3 << 20;
    for (let a = 0; a < m.len; a += CH) parts.push(Buffer.from(await P.evaluate(`(() => { const s = window.__wav.subarray(${a}, ${Math.min(m.len, a + CH)}); let bin = ''; for (let i = 0; i < s.length; i += 8192) bin += String.fromCharCode.apply(null, s.subarray(i, i + 8192)); return btoa(bin); })()`), 'base64'));
    const file = join(opt.out, `${model}-${demo}.wav`); writeFileSync(file, Buffer.concat(parts));
    const warn = (m.clip ? `  CLIPPED ${m.clip} samples` : '') + (m.bad ? `  NON-FINITE ${m.bad}` : '');
    if (warn) code = 2;
    console.log(`${file.padEnd(36)} ${m.dur.toFixed(1).padStart(5)} s  peak ${db(m.peak).padStart(5)} dBFS  rms ${db(m.rms).padStart(5)} dBFS  ${String(m.keys).padStart(2)} keys  ${((Date.now() - t0) / 1000).toFixed(1).padStart(4)} s${warn}`);
  }
  if (P.problems.length) { console.log('PROBLEMS:\n' + [...new Set(P.problems)].slice(0, 30).join('\n')); code = 2; }
} catch (e) { console.error('FAILED:', e.message); code = 1; }
await P.close(); process.exit(code);
