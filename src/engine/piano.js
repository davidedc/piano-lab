/* The playable modelled piano: keys are computed on demand (or ahead of time with prebuild) and played like samples.

   signal path:  voices → dry → tape wow (modulated delay) → pre ┬→ direct ─────────────┬→ out (level) → dest
                                                                ├→ chorus (2 delays L/R) ┤
                                                                ├→ room convolver ───────┤
                                                                └→ 3 pedal-resonance convolvers (rotated) */
import { clamp, hash } from './util.js';
import { BASE } from './presets.js';
import { makeBody, makeKnock } from './body.js';
import { synthNote } from './note.js';
import { noiseIR, resonanceIR } from './impulse.js';
import { toBuffer } from './audio.js';

export class Piano {
  constructor(ctx, dest, params = {}) {
    const P = this.P = Object.assign({}, BASE, params), sr = this.sr = ctx.sampleRate; this.ctx = ctx;
    this.body = makeBody(P.body, P.bodySeed);
    this.knocks = [0, 1, 2, 3].map(i => makeKnock(sr, P.body, 1000 + i * 17 + P.bodySeed));
    this.cache = new Map(); this.bytes = 0; this.budget = (params.budgetMB || 220) * 1048576; this.voices = []; this.pedalDown = false; this.gen = 0; this.nodes = []; this.lfos = [];
    const G = v => { const g = ctx.createGain(); g.gain.value = v; this.nodes.push(g); return g; };
    this.dry = G(1); this.pre = G(1); this.out = G(P.level); this.out.connect(dest);
    /* tape wow: a fully wet, slowly modulated short delay = pure pitch drift */
    this.wowDelay = ctx.createDelay(.05); this.wowDelay.delayTime.value = .006; this.nodes.push(this.wowDelay);
    this.wowDepth = [[.55, .0008], [.21, .0012], [6.1, .00003]].map(([f, d]) => { const o = ctx.createOscillator(); o.frequency.value = f; const g = G(0); g._d = d; o.connect(g).connect(this.wowDelay.delayTime); o.start(); this.lfos.push(o); return g; });
    this.dry.connect(this.wowDelay).connect(this.pre);
    this.direct = G(1); this.pre.connect(this.direct).connect(this.out);
    /* chorus: two modulated delays, hard left and right */
    this.chorusGain = G(0);
    [[.013, .33, -.8], [.017, .47, .8]].forEach(([d, f, p]) => {
      const dl = ctx.createDelay(.05); dl.delayTime.value = d; const o = ctx.createOscillator(); o.frequency.value = f; const g = G(.0022); const pn = ctx.createStereoPanner(); pn.pan.value = p;
      o.connect(g).connect(dl.delayTime); o.start(); this.lfos.push(o); this.pre.connect(dl).connect(pn).connect(this.chorusGain); this.nodes.push(dl, pn);
    });
    this.chorusGain.connect(this.out);
    /* soundboard + small room */
    this.roomSend = G(0); this.room = ctx.createConvolver(); this.room.normalize = false; this.room.buffer = toBuffer(noiseIR(sr, .9, [.62, .45, .2], 4242 + P.bodySeed, .004), sr);
    this.pre.connect(this.roomSend).connect(this.room).connect(this.out); this.nodes.push(this.room);
    /* sympathetic resonance: three convolvers used in rotation so that lifting the pedal really damps the old wash */
    this.resMaster = G(0); this.resMaster.connect(this.out); this.res = [];
    this.setFx(P);
  }
  _resReady() {
    if (this.res.length || !(this.P.res > 0)) return;
    const ctx = this.ctx, buf = toBuffer(resonanceIR(this.sr, this.P, 6), this.sr);
    for (let i = 0; i < 3; i++) {
      const send = ctx.createGain(), conv = ctx.createConvolver(), out = ctx.createGain(); conv.normalize = false; conv.buffer = buf;
      send.gain.value = i === 0 ? .1 : 0; out.gain.value = i === 0 ? .25 : 0;
      this.pre.connect(send).connect(conv).connect(out).connect(this.resMaster); this.res.push({ send, out }); this.nodes.push(send, conv, out);
    }
  }
  setFx(o) {
    const P = this.P, t = this.ctx.currentTime;
    for (const k of ['room', 'res', 'chorus', 'wow', 'level', 'velTimbre', 'velGain', 'release', 'width']) if (o[k] != null) P[k] = o[k];
    this.out.gain.setTargetAtTime(P.level, t, .02); this.roomSend.gain.setTargetAtTime(P.room, t, .02);
    this.chorusGain.gain.setTargetAtTime(P.chorus * .7, t, .02); this.direct.gain.setTargetAtTime(1 - P.chorus * .25, t, .02);
    for (const g of this.wowDepth) g.gain.setTargetAtTime(g._d * P.wow, t, .05);
    if (P.res > 0) this._resReady(); this.resMaster.gain.setTargetAtTime(P.res, t, .02);
  }
  /* the computed key, built if needed; least recently used keys are dropped beyond the memory budget */
  ensure(m) {
    let e = this.cache.get(m);
    if (!e) {
      const n = synthNote(m, this.sr, this.P, this.body, this.knocks[m & 3]); e = { a: toBuffer([n.A], this.sr), d: toBuffer([n.D], this.sr), kappa: n.kappa, info: n, bytes: (n.A.length + n.D.length) * 4 }; n.A = n.D = null;
      this.cache.set(m, e); this.bytes += e.bytes;
      if (this.bytes > this.budget) for (const [k, o] of this.cache) { if (this.bytes <= this.budget * .9) break; if (k !== m && !this.voices.some(v => v.m === k)) { this.cache.delete(k); this.bytes -= o.bytes; } }
    } else { this.cache.delete(m); this.cache.set(m, e); }
    return e;
  }
  async prebuild(list, onProgress, alive = () => true) {
    let done = 0, last = performance.now();
    for (const m of list) {
      if (!alive()) return false;
      if (!this.cache.has(m)) { this.ensure(m); if (performance.now() - last > 24) { await new Promise(r => setTimeout(r, 0)); last = performance.now(); } }
      if (onProgress) onProgress(++done / list.length);
    }
    return true;
  }
  tauRel(m) { return (.045 + .2 * Math.pow(clamp((62 - m) / 40, 0, 1), 1.3)) * this.P.release; }
  hasDamper(m) { return m < 90; }
  noteOn(m, vel, t, o = {}) {
    const ctx = this.ctx, P = this.P; m = clamp(Math.round(m), 21, 108); t = Math.max(t ?? 0, ctx.currentTime); vel = clamp(vel, .02, 1);
    const hv = hash(m, Math.round(t * 977), 91), e = this.ensure(m), g = Math.pow(vel, P.velGain) * (o.level ?? 1) * (.97 + .06 * hv), w = Math.min(1, Math.pow(vel, P.velTimbre) * (.9 + .2 * hash(m, Math.round(t * 977), 92)));
    const sa = ctx.createBufferSource(), sd = ctx.createBufferSource(), ga = ctx.createGain(), gd = ctx.createGain(), env = ctx.createGain(), pan = ctx.createStereoPanner();
    sa.buffer = e.a; sd.buffer = e.d; ga.gain.value = g * (1 + w * (e.kappa - 1)); gd.gain.value = g * w; pan.pan.value = clamp((m - 64) / 44 * P.width + (o.pan || 0), -1, 1);
    sa.connect(ga).connect(env); sd.connect(gd).connect(env); env.connect(pan).connect(this.dry); sa.start(t); sd.start(t);
    const v = { m, t, sa, sd, ga, gd, env, pan, off: null, sus: false };
    sa.onended = () => this._free(v);
    /* restriking a sounding key damps the old strike; beyond 64 overlapping voices the oldest is released */
    let live = 0, first = null;
    for (const u of this.voices) if (u.t <= t && (u.off == null || u.off > t)) { if (u.m === m) this._release(u, t, .25); else { live++; first = first || u; } }
    if (live > 64 && first) this._release(first, t, .06);
    this.voices.push(v);
    return v;
  }
  _release(v, t, tau) {
    if (v.off != null && v.off <= t) return;
    if (v.off != null) v.env.gain.cancelScheduledValues(t);
    v.off = t; v.env.gain.setTargetAtTime(0, t, tau);
    try { v.sa.stop(t + tau * 9 + .02); v.sd.stop(t + tau * 9 + .02); } catch (e) { }
  }
  _free(v) { const i = this.voices.indexOf(v); if (i >= 0) this.voices.splice(i, 1); for (const n of [v.sa, v.sd, v.ga, v.gd, v.env, v.pan]) try { n.disconnect(); } catch (e) { } }
  noteOff(m, t) {
    t = Math.max(t ?? 0, this.ctx.currentTime);
    for (const v of this.voices) if (v.m === m && v.off == null && !v.sus) { if (!this.hasDamper(m)) continue; if (this.pedalDown) v.sus = true; else this._release(v, t, this.tauRel(m)); }
  }
  /* scheduled note with a known damping time (sequenced music): the caller has already folded the pedal into tOff */
  play(m, vel, t, tOff, o) { const v = this.noteOn(m, vel, t, o); if (this.hasDamper(v.m) && tOff != null && isFinite(tOff)) this._release(v, Math.max(tOff, t + .03), this.tauRel(v.m)); return v; }
  /* the pedal's effect on the resonance convolvers only (sequenced music computes the dampers itself) */
  pedalAt(down, t) {
    t = Math.max(t ?? 0, this.ctx.currentTime);
    if (!this.res.length) return;
    if (down) { this.gen = (this.gen + 1) % 3; this.res.forEach((r, i) => { if (i === this.gen) { r.send.gain.setTargetAtTime(1, t, .02); r.out.gain.setTargetAtTime(1, t, .02); } else r.send.gain.setTargetAtTime(0, t, .01); }); }
    else { const r = this.res[this.gen]; r.send.gain.setTargetAtTime(.1, t, .03); r.out.gain.setTargetAtTime(.25, t, .12); }
  }
  pedal(down, t) {
    t = Math.max(t ?? 0, this.ctx.currentTime); if (down === this.pedalDown) return;
    this.pedalDown = down; this.pedalAt(down, t);
    if (!down) for (const v of this.voices) if (v.sus && v.off == null) { v.sus = false; this._release(v, t, this.tauRel(v.m) * 1.3); }
  }
  panic(t) { t = Math.max(t ?? 0, this.ctx.currentTime); for (const v of this.voices.slice()) { v.env.gain.cancelScheduledValues(t); v.off = null; this._release(v, t, .03); } }
  dispose() {
    for (const v of this.voices.slice()) { try { v.sa.stop(); v.sd.stop(); } catch (e) { } this._free(v); }
    for (const o of this.lfos) try { o.stop(); o.disconnect(); } catch (e) { }
    for (const n of this.nodes) try { n.disconnect(); } catch (e) { }
    this.cache.clear();
  }
}
