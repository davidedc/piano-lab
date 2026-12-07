/* The lab page: model cards, demo pieces, keyboard, computer keys, MIDI, sliders, WAV export. */
import { PianoKit as K } from '../kit.js';
import { keyboard } from './keyboard.js';
import { slider } from './sliders.js';

const BUILD = [['hard', 'Hammer hardness', 0, 1, .01], ['detune', 'Unison detune (cents)', 0, 8, .05], ['decay', 'Sustain length', .3, 2, .01], ['inharm', 'String stiffness', 0, 3, .05], ['knock', 'Hammer and action noise', 0, 4, .05], ['tilt', 'Tone tilt (dB/oct)', -2, 2, .05], ['tune', 'Tuning (cents)', -50, 50, 1]];
const FX = [['level', 'Volume', 0, 3, .01], ['velTimbre', 'Touch curve (high = darker soft notes)', 1, 3.5, .05], ['room', 'Soundboard and room', 0, .8, .01], ['res', 'Pedal resonance', 0, 2.5, .05], ['hall', 'Big hall', 0, 1, .01], ['chorus', 'Chorus', 0, 1, .01], ['wow', 'Tape wow', 0, 1, .01]];
const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const KEYMAP = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ';': 16, "'": 17 };

export function startLab() {
  const $ = id => document.getElementById(id);
  const MODELS = K.MODELS, DEMOS = K.demos(), FIRST = Object.keys(DEMOS)[0];
  const S = { ctx: null, master: null, hallSend: null, inst: null, model: 'grand', over: {}, hall: K.params('grand').hall, token: 0, demo: null, demoT0: 0, demoEnd: 0, demoVoices: [], marks: [], octave: 60, touch: .62, held: new Map(), keys: {}, pedal: false, rebuildTimer: 0 };
  const demoButtons = () => document.querySelectorAll('#demos button');

  /* ---------- model cards ---------- */
  MODELS.forEach(({ id, label, note }, i) => {
    const b = document.createElement('button'); b.className = 'card' + (id === 'synth' ? ' old' : ''); b.dataset.id = id;
    b.innerHTML = `<kbd>${i + 1}</kbd><b></b><span></span>`; b.querySelector('b').textContent = label; b.querySelector('span').textContent = note;
    b.onclick = () => choose(id); $('cards').appendChild(b);
  });

  /* ---------- demo pieces, one row per group ---------- */
  const groups = [...new Set(Object.values(DEMOS).map(d => d.group))];
  for (const g of groups) {
    const row = document.createElement('div'); row.className = 'dg';
    const h = document.createElement('span'); h.className = 'dgl'; h.textContent = g; row.appendChild(h);
    for (const d of Object.values(DEMOS)) if (d.group === g) {
      const b = document.createElement('button'); b.className = 'demo'; b.dataset.id = d.id; b.textContent = d.label; b.title = d.hint;
      b.onclick = () => playDemo(d.id); b.onmouseenter = b.onfocus = () => hint(d.id); b.onmouseleave = b.onblur = () => hint(S.demo);
      row.appendChild(b);
    }
    $('demos').appendChild(row);
  }
  function hint(id) { const d = id && DEMOS[id]; $('dhint').textContent = d ? `${d.title} — ${d.hint} (${Math.round(d.dur)} s)` : 'Pick a piece. Hover for a description.'; }

  /* ---------- sliders ---------- */
  const sliders = {};
  BUILD.forEach(def => sliders[def[0]] = slider($('sl-build'), def, (k, v) => { S.over[k] = v; clearTimeout(S.rebuildTimer); S.rebuildTimer = setTimeout(() => rebuild(), 350); }));
  FX.forEach(def => sliders[def[0]] = slider($('sl-fx'), def, (k, v) => { S.over[k] = v; if (k === 'hall') { S.hall = v; if (S.hallSend) S.hallSend.gain.setTargetAtTime(v, S.ctx.currentTime, .03); } else if (S.inst) S.inst.setFx({ [k]: v }); }));
  function syncSliders() {
    const P = K.params(S.model, S.over), synth = S.model === 'synth';
    for (const [k, s] of Object.entries(sliders)) { s.set(k === 'hall' ? S.hall : P[k]); s.inp.disabled = synth && k !== 'level' && k !== 'hall'; }
  }

  /* ---------- keyboard, computer keys, pedal ---------- */
  const kb = keyboard($('kb'), { onDown: down, onUp: up }); S.keys = kb.keys;
  function down(m, v) { if (!S.inst || m < 21 || m > 108) return; if (S.ctx.state !== 'running') S.ctx.resume(); S.inst.noteOn(m, v); kb.light(m, true); }
  function up(m) { if (!S.inst) return; S.inst.noteOff(m); kb.light(m, false); }
  function setPedal(on) { if (S.pedal === on) return; S.pedal = on; $('ped').classList.toggle('on', on); if (S.inst) S.inst.pedal(on); }
  const showOct = () => { $('oct').textContent = `— computer keys start at ${NAMES[S.octave % 12]}${Math.floor(S.octave / 12) - 1}, touch ${Math.round(S.touch * 100)}%`; };
  addEventListener('keydown', ev => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey || /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName) && ev.target.type !== 'range') return;
    const k = ev.key.toLowerCase();
    if (k === ' ') { ev.preventDefault(); if (!ev.repeat) setPedal(true); return; }
    if (ev.repeat) return;
    if (k in KEYMAP) { const m = S.octave + KEYMAP[k]; S.held.set(k, m); down(m, S.touch); }
    else if (k === 'z') { S.octave = Math.max(24, S.octave - 12); showOct(); } else if (k === 'x') { S.octave = Math.min(84, S.octave + 12); showOct(); }
    else if (k === 'c') { S.touch = Math.max(.1, S.touch - .1); showOct(); } else if (k === 'v') { S.touch = Math.min(1, S.touch + .1); showOct(); }
    else if (k >= '1' && k <= String(MODELS.length)) choose(MODELS[+k - 1].id);
    else if (k === 'escape') stopDemo();
  });
  addEventListener('keyup', ev => { const k = ev.key.toLowerCase(); if (k === ' ') setPedal(false); else if (S.held.has(k)) { up(S.held.get(k)); S.held.delete(k); } });
  addEventListener('blur', () => { for (const m of S.held.values()) up(m); S.held.clear(); setPedal(false); });
  $('ped').onpointerdown = () => setPedal(!S.pedal);

  /* ---------- audio ---------- */
  function boot() {
    if (S.ctx) return;
    const ctx = S.ctx = new AudioContext({ latencyHint: 'interactive' });
    const st = K.outputStage(ctx), lim = st.limiter; S.master = st.input;
    const hall = ctx.createConvolver(); hall.normalize = false; const ir = K.noiseIR(ctx.sampleRate, 7, [8, 6, 2.4], 9001, .05), b = new AudioBuffer({ length: ir[0].length, numberOfChannels: 2, sampleRate: ctx.sampleRate }); b.copyToChannel(ir[0], 0); b.copyToChannel(ir[1], 1); hall.buffer = b;
    S.hallSend = ctx.createGain(); S.hallSend.gain.value = S.hall; S.master.connect(S.hallSend).connect(hall).connect(lim);   /* the hall goes through the same limiter */
    $('gate').remove(); choose(S.model, true); requestAnimationFrame(frame);
  }
  $('begin').onclick = boot;

  function status(t, frac) { $('status').textContent = t; $('bar').firstChild.style.width = (frac == null ? 0 : frac * 100) + '%'; }
  /* build order: the keys a piece needs first, then outwards from middle C */
  function order(first) { const seen = new Set(), out = []; const add = m => { if (m >= 21 && m <= 108 && !seen.has(m)) { seen.add(m); out.push(m); } }; (first || []).forEach(add); for (let d = 0; d < 50; d++) { add(60 + d); add(60 - d); } return out; }
  function markCold() { const synth = S.model === 'synth'; for (let m = 21; m <= 108; m++) S.keys[m].classList.toggle('cold', !synth && !(S.inst && S.inst.cache.has(m))); }

  function choose(id, force) {
    if (!S.ctx) { S.model = id; return boot(); }
    if (id === S.model && !force) return;
    S.model = id; S.over = {}; S.hall = K.params(id).hall; S.hallSend.gain.setTargetAtTime(S.hall, S.ctx.currentTime, .03);
    rebuild();
  }
  async function rebuild() {
    const token = ++S.token, demo = S.demo; stopDemo(true);
    if (S.inst) { const old = S.inst; old.panic(); setTimeout(() => old.dispose(), 400); }
    for (const b of $('cards').children) b.classList.toggle('on', b.dataset.id === S.model);
    S.inst = K.create(S.ctx, S.master, S.model, S.over); if (S.pedal) S.inst.pedal(true);
    syncSliders(); markCold();
    const label = MODELS.find(x => x.id === S.model).label;
    if (demo) playDemo(demo);
    if (S.model === 'synth') return status(label + ' — oscillators, nothing to build');
    const list = order(demo ? DEMOS[demo].notes.map(n => n.m) : null), t0 = performance.now();
    const ok = await S.inst.prebuild(list, f => { if (token === S.token) { status(`${label} — computing keys ${Math.round(f * 88)}/88`, f); if (Math.round(f * 88) % 8 === 0) markCold(); } }, () => token === S.token);
    if (ok && token === S.token) { markCold(); status(`${label} — 88 keys ready in ${((performance.now() - t0) / 1000).toFixed(1)} s, ${(S.inst.bytes / 1048576).toFixed(0)} MB of generated samples`); }
  }

  /* ---------- demos ---------- */
  async function playDemo(id) {
    if (!S.ctx) boot();
    stopDemo(true); const token = S.token, d = DEMOS[id], inst = S.inst; S.demo = id; hint(id);
    for (const b of demoButtons()) b.classList.toggle('on', b.dataset.id === id);
    if (S.ctx.state !== 'running') await S.ctx.resume();
    await inst.prebuild([...new Set(d.notes.map(n => n.m))], null, () => token === S.token && S.demo === id && S.inst === inst);
    if (token !== S.token || S.demo !== id || S.inst !== inst) return;
    const t0 = S.ctx.currentTime + .12; S.demoT0 = t0; S.demoVoices = K.schedule(inst, d, t0);
    S.marks = d.notes.map(n => ({ m: n.m, a: t0 + n.t, b: t0 + n.t + Math.max(.12, n.d) })); S.demoEnd = t0 + d.dur;
  }
  function stopDemo(keep) {
    if (S.inst && S.demoVoices.length) { S.inst.panic(); S.inst.pedalAt(false); if (S.pedal) S.inst.pedalAt(true); }
    S.demoVoices = []; for (const k of S.marks) kb.light(k.m, false); S.marks = [];
    if (!keep) { S.demo = null; for (const b of demoButtons()) b.classList.remove('on'); hint(null); }
  }
  $('stop').onclick = () => stopDemo();
  function frame() {
    if (S.ctx && S.marks.length) {
      const t = S.ctx.currentTime, on = new Set();
      for (const k of S.marks) if (t >= k.a && t < k.b) on.add(k.m);
      for (const k of S.marks) kb.light(k.m, on.has(k.m));
      if (t > S.demoEnd) stopDemo();
    }
    requestAnimationFrame(frame);
  }

  /* ---------- extras ---------- */
  $('reset').onclick = () => { S.over = {}; S.hall = K.params(S.model).hall; if (S.hallSend) S.hallSend.gain.value = S.hall; if (S.ctx) rebuild(); else syncSliders(); };
  $('copy').onclick = async () => {
    const txt = JSON.stringify({ model: S.model, settings: Object.assign({ hall: S.hall }, S.over) });
    try { await navigator.clipboard.writeText(txt); $('copied').textContent = 'copied: ' + txt; } catch (e) { $('copied').textContent = txt; }
  };
  $('wav').onclick = async () => {
    const id = S.demo || FIRST, btn = $('wav'), was = btn.textContent; btn.disabled = true; btn.textContent = 'Rendering…';
    try {
      const params = Object.assign({}, S.over); delete params.hall;
      const r = await K.offline({ demo: id, model: S.model, params, sampleRate: 48000 }), a = document.createElement('a');
      a.href = URL.createObjectURL(K.wav(r.buf)); a.download = `piano-lab-${S.model}-${id}.wav`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } finally { btn.disabled = false; btn.textContent = was; }
  };
  if (navigator.requestMIDIAccess) {
    $('midi').hidden = false;
    $('midi').onclick = async () => {
      try {
        const acc = await navigator.requestMIDIAccess(); let n = 0;
        const hook = () => { n = 0; for (const inp of acc.inputs.values()) { n++; inp.onmidimessage = ev => { const [st, d1, d2] = ev.data, c = st & 0xf0; if (c === 0x90 && d2 > 0) down(d1, Math.pow(d2 / 127, 1.15)); else if (c === 0x80 || c === 0x90) up(d1); else if (c === 0xb0 && d1 === 64) setPedal(d2 >= 64); }; } $('midi').textContent = n ? `MIDI: ${n} input${n > 1 ? 's' : ''} connected` : 'MIDI: no inputs found'; $('midi').classList.toggle('on', n > 0); };
        acc.onstatechange = hook; hook(); if (!S.ctx) boot();
      } catch (e) { $('midi').textContent = 'MIDI not permitted'; }
    };
  }
  syncSliders(); showOct(); hint(null); for (const b of $('cards').children) b.classList.toggle('on', b.dataset.id === S.model);
  window.PianoLab = S;
}
