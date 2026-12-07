/* Offline rendering (WAV export, tests) and WAV encoding. */
import { clamp } from './util.js';
import { outputStage } from './audio.js';
import { create } from './instruments.js';
import { schedule } from './schedule.js';

/* job: { model, params, seconds, sampleRate, dry, raw, gain, notes: [[t, m, v, d]], ped: [[t, down]] }; seq overrides notes/ped */
export async function offline(job, seq) {
  const sr = job.sampleRate || 44100;
  seq = seq || { notes: job.notes.map(([t, m, v, d]) => ({ t, m, v, d })), ped: (job.ped || []).map(([t, down]) => ({ t, down: !!down })) };
  const seconds = job.seconds || seq.dur || 10, ctx = new OfflineAudioContext(2, Math.ceil(seconds * sr), sr);
  const over = Object.assign({}, job.params || {}); if (job.dry) { over.room = 0; over.res = 0; over.chorus = 0; over.wow = 0; }
  const piano = create(ctx, job.raw ? ctx.destination : outputStage(ctx).input, job.model || 'grand', over);
  if (job.gain != null) piano.setFx({ level: job.gain });
  const t0 = performance.now(); schedule(piano, seq, .05); const tBuild = performance.now() - t0;
  const buf = await ctx.startRendering();
  return { buf, tBuild, keys: piano.cache.size, info: [...piano.cache.entries()].map(([m, e]) => ({ m, f0: e.info.f0, B: e.info.B, K: e.info.K, partials: e.info.partials, comps: e.info.comps, lenA: e.a.length / sr, lenD: e.d.length / sr })) };
}

/* 16-bit PCM WAV */
export function wav(buf) {
  const ch = buf.numberOfChannels, n = buf.length, ab = new ArrayBuffer(44 + n * ch * 2), v = new DataView(ab), W = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  W(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); W(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); W(36, 'data'); v.setUint32(40, n * ch * 2, true);
  const d = []; for (let c = 0; c < ch; c++) d.push(buf.getChannelData(c)); let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const s = clamp(d[c][i], -1, 1); v.setInt16(o, s < 0 ? s * 32768 : s * 32767, true); o += 2; }
  return new Blob([ab], { type: 'audio/wav' });
}
