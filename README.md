# Piano lab

Modelled pianos in the browser, with no recordings in them. Every key is computed from a physical description of a piano: stiff strings, coupled unisons, hammer felt, soundboard, dampers and sustain pedal. It is then played back like a sample, so the instrument is computed once and plays with no further synthesis load.

**Play it online:** https://davidedc.github.io/piano-lab/

**Or run it locally:** download [`dist/piano-lab.html`](dist/piano-lab.html) and open it in a browser. It is a single self-contained file that works from `file://`, with no server, no network and no dependencies. Click *Open the piano lab*. The keys are computed in the background in about 3 seconds.

## In the lab

- **Seven models**, switchable with keys `1`–`7` while a piece plays, for quick A/B comparisons:
  - Synth piano: a typical oscillator patch, the baseline.
  - Concert grand.
  - Mellow studio grand.
  - Detuned memory piano: drifted unisons, tape wow, chorus.
  - Upright.
  - Felt piano.
  - Electric grand: strings and pickups, no soundboard.
- **Seventeen pieces**, all written for this project:
  - Nocturnes I–V: a theme in A minor and four variations on it.
    - II is in A major, in 12/8.
    - III puts the melody in the tenor.
    - IV is a slow, sparse "memory" in octaves.
    - V is an agitato in D minor.
  - Slow chords I–V:
    - wide voicings in D♭;
    - open fifths and quartal chords;
    - low and dark C minor;
    - a four-part chorale;
    - high and glassy E major.
  - Runs I–V:
    - a pedalled arpeggio;
    - scales in octaves;
    - a diminished-seventh cascade;
    - pentatonic ripples;
    - a toccata with repeated notes and a trill.
  - Studies: staccato, and dynamics & registers.
- **Play it yourself:**
  - An 88-key on-screen keyboard, where clicking lower on a key plays harder.
  - Computer keys `A W S E D F …`, with `Z`/`X` for octave and `C`/`V` for touch.
  - `space` for the sustain pedal.
  - A MIDI keyboard, including the sustain pedal (CC 64).
- **Sliders:**
  - Rebuilding the keys: hammer hardness, unison detune, sustain, string stiffness, action noise, tone tilt, tuning.
  - Applied immediately: room, pedal resonance, hall, chorus, tape wow, touch curve.
- **Save as WAV:** renders the current piece offline. **Copy settings:** gives the model and slider values as JSON.

## How the piano is modelled

Each key is rendered by additive (modal) synthesis into two phase-coherent mono layers. Mixing those two layers by velocity gives a continuous change of timbre with touch.

- **Stiff strings.** Partial *n* sits at *f*ₙ = *n*·*f*₀·√(1 + *B*·*n*²). The inharmonicity *B* follows a concert grand's curve: high for the short treble strings, lowest around the bass break, rising again for the lowest wound strings. Octaves are stretched (Railsback) to match.
- **Coupled unisons, double decay.** Each partial is a fast *prompt* component plus one or two *aftersound* components a fraction of a cent away. Notes therefore bloom, drop, then sing, and the tail beats slowly. Unison mistuning is capped in beats per second, as a tuner works, and the `detune` slider widens it.
- **Frequency-dependent loss.** The decay rate is σ = σ₁(key) + *b*₃(key)·(*f*ₙ² − *f*₁²) dB/s, so upper partials die progressively faster and the tone darkens as it rings.
- **Hammer.** A strike-position comb (notches only), a felt low-pass that opens with force, and a power-law floor for the hard layer. The softest strike *A* and the difference layer *D* = hardest − κ·softest are rendered with identical phases. Playback mixes *A*·(1 + *w*(κ−1)) + *D*·*w*, with *w* = velocity^`velTimbre`.
- **Body.** One fixed soundboard response is shared by every key, which is what makes separate notes sound like one instrument. It has log-frequency ripples, a few broad peaks and band limits. On top of that there is per-partial raggedness, phantom (longitudinal) partials in the bass, and the knock of hammer and key-bed (a modal thump and a high tick).
- **Pedal.** With the sustain pedal down, the sound is convolved with the generated ring of all the strings. Three convolvers are used in rotation, so lifting the pedal really damps the old wash.
- **Playback.** Dampers release with a key-dependent time constant; keys from F♯6 up have no dampers, as on a real grand. A restruck key damps its previous strike. The signal then passes through tape wow (a modulated delay), chorus, a small room and an optional hall, then a gentle limiter.
- **Cost.** All 88 keys take about 3 s to compute and about 190 MB of memory per model. Keys are cached, least recently used first out, within a 220 MB budget.

## Calibration

The physical constants were fitted to single notes of a multisampled concert grand from a commercial sample library. Only numbers were taken from it; no audio is included or derived. Values measured with [`tools/measure.py`](tools/measure.py):

| key | C1 | C2 | F♯2 | A♯2 | D♯3 | A3 | F♯4 | A4 |
|---|---|---|---|---|---|---|---|---|
| measured *B* | 8.4e-5 | 4.7e-5 | 7.0e-5 | 9.8e-5 | 1.33e-4 | 2.85e-4 | 5.4e-4 | 8.1e-4 |

- **Spectra:** soft notes have a near-Gaussian spectral roll-off around 350–500 Hz.
- **Sustain:** soft sustained notes fall only 12–18 dB in 8 s, with several dB of beating.
- **Upper partials:** they decay about 5–8 dB/s per kHz² faster than the fundamental.
- **Attack:** the first 20 ms carry a low thump about 24 dB down and high noise about 50 dB down.

The reference was a fairly mellow instrument, so the brighter presets (concert grand, electric grand) extrapolate from it using general piano acoustics. `npm test` checks the model's *B* curve against the table.

## Project layout

```
src/
  index.html, style.css     the page (works as ES modules when served over http)
  main.js                   entry point
  kit.js                    PianoKit: the engine's public API (also window.PianoKit)
  engine/                   util, presets, tuning, body (soundboard, knock), note (key synthesis),
                            impulse (room, hall, pedal resonance), piano (the playable instrument),
                            synth-piano (baseline), instruments, schedule, offline (render, WAV)
  demos/                    score (builder with tempo map), nocturnes, chords, runs, studies
  ui/                       app, keyboard, sliders
build.mjs                   bundler: src/ → dist/piano-lab.html (no dependencies)
dist/piano-lab.html         the built page, committed so it can be downloaded and opened directly
test/                       node --test: engine physics, demo pieces, build
tools/                      render.mjs (offline renders to WAV with levels), smoke.mjs (UI test),
                            chrome.mjs (headless Chrome helper), measure.py (note physics from recordings)
```

## Develop

Requires Node 22 or later. There is nothing to install.

```sh
npm run build    # src/ → dist/piano-lab.html
npm run watch    # rebuild on every change; reload dist/piano-lab.html in the browser
npm test         # engine, pieces and build checks (also fails if dist/ is stale)
npm run render -- --models grand,upright --demos nocturne-1,run-3   # WAVs + levels into renders/ (needs Chrome)
npm run smoke    # drives the page in headless Chrome, fails on any console error
```

`src/index.html` also runs unbundled when served over http, for example with `python3 -m http.server -d src`. Browsers refuse ES modules over `file://`, which is why the bundle exists.

The bundler is deliberately small, and it relies on a few rules that it checks:

- imports are relative, one per line;
- exports are declared inline (`export function`, `export class`, `export const x = …`, one name each) or listed with `export { a, b as c }`;
- there are no default exports and no import cycles.

Each module becomes a function scope returning its exports, evaluated in dependency order.

`tools/render.mjs` and `tools/smoke.mjs` find Chrome in the usual places; set `CHROME=/path/to/chrome` to choose another.

GitHub Pages serves the `main` branch as it is: the root `index.html` forwards to `dist/piano-lab.html`, so pushing a rebuilt `dist/` publishes it. Run `npm test` before pushing.

## License

MIT, see [LICENSE](LICENSE).
