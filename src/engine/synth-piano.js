/* Baseline for comparison: the usual synth-patch piano (three detuned PeriodicWave oscillators through a swept
   low-pass, plus a noise thump). Same interface as Piano. */
import { clamp, hash, rng } from './util.js';
import { BASE } from './presets.js';
import { toBuffer } from './audio.js';

export class SynthPiano {
  constructor(ctx, dest) {
    this.ctx = ctx; this.P = { level: BASE.level }; this.voices = []; this.pedalDown = false; this.cache = new Map(); this.bytes = 0;
    const N = 28, re = new Float32Array(N + 1), im = new Float32Array(N + 1);
    for (let n = 1; n <= N; n++) im[n] = Math.pow(n, -1.1) * (Math.abs(Math.sin(Math.PI * n / 7.6)) + .22);
    this.wave = ctx.createPeriodicWave(re, im);
    const nb = new Float32Array(Math.floor(ctx.sampleRate * .1)), r = rng(5); for (let i = 0; i < nb.length; i++) nb[i] = r() * 2 - 1; this.noise = toBuffer([nb], ctx.sampleRate);
    this.out = ctx.createGain(); this.out.gain.value = this.P.level * .18; this.out.connect(dest);      /* .18 = loudness-matched to the modelled pianos */
  }
  setFx(o) { if (o.level != null) { this.P.level = o.level; this.out.gain.value = o.level * .18; } }
  ensure() { }
  async prebuild(list, onProgress) { if (onProgress) onProgress(1); return true; }
  noteOn(m, vel, t) {
    const c = this.ctx; t = Math.max(t ?? 0, c.currentTime);
    const f = 440 * Math.pow(2, (m - 69) / 12), lvl = .5 * (.25 + .75 * vel), slow = clamp(3.4 - (m - 40) * .045, .7, 3.6);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = .6; const amp = c.createGain(), srcs = [];
    for (const d of [-11, 1.5, 9.5]) { const os = c.createOscillator(); os.setPeriodicWave(this.wave); os.frequency.value = f; os.detune.value = d + (hash(m, Math.round(t * 1000), d) - .5) * 6; os.connect(lp); os.start(t); srcs.push(os); }
    lp.frequency.setValueAtTime(Math.min(9000, f * (4 + 9 * vel) + 600), t); lp.frequency.setTargetAtTime(f * 2.2 + 250, t, .42);
    amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(lvl, t + .004); amp.gain.setTargetAtTime(lvl * .42, t + .004, .16); amp.gain.setTargetAtTime(0, t + .5, slow);
    const th = c.createBufferSource(); th.buffer = this.noise; const tl = c.createBiquadFilter(); tl.type = 'lowpass'; tl.frequency.value = 1400; const tg = c.createGain();
    tg.gain.setValueAtTime(lvl * .5, t); tg.gain.setTargetAtTime(0, t, .012); th.connect(tl).connect(tg).connect(amp); th.start(t);
    lp.connect(amp).connect(this.out);
    const v = { m, t, srcs, amp, lp, off: null, sus: false, nodes: [lp, amp, th, tl, tg, ...srcs] };
    srcs[0].onended = () => { const i = this.voices.indexOf(v); if (i >= 0) this.voices.splice(i, 1); for (const n of v.nodes) try { n.disconnect(); } catch (e) { } };
    this.voices.push(v); return v;
  }
  _release(v, t) { if (v.off != null) return; t = Math.max(t, v.t + .51); v.off = t; v.amp.gain.setTargetAtTime(0, t, .12); for (const s of v.srcs) try { s.stop(t + .9); } catch (e) { } }
  noteOff(m, t) { t = Math.max(t ?? 0, this.ctx.currentTime); for (const v of this.voices) if (v.m === m && v.off == null) { if (this.pedalDown) v.sus = true; else this._release(v, t); } }
  play(m, vel, t, tOff) { const v = this.noteOn(m, vel, t); this._release(v, isFinite(tOff) ? tOff : t + 12); return v; }
  pedalAt() { }
  pedal(down, t) { t = Math.max(t ?? 0, this.ctx.currentTime); this.pedalDown = down; if (!down) for (const v of this.voices) if (v.sus && v.off == null) this._release(v, t); }
  panic(t) { t = Math.max(t ?? 0, this.ctx.currentTime); for (const v of this.voices) { v.amp.gain.cancelScheduledValues(t); v.amp.gain.setTargetAtTime(0, t, .03); for (const s of v.srcs) try { s.stop(t + .3); } catch (e) { } } }
  dispose() { for (const v of this.voices.slice()) for (const s of v.srcs) try { s.stop(); } catch (e) { } try { this.out.disconnect(); } catch (e) { } }
}
