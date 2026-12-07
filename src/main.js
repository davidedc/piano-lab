/* Entry point. The build bundles this and everything it imports into dist/piano-lab.html. */
import { PianoKit } from './kit.js';
import { startLab } from './ui/app.js';

window.PianoKit = PianoKit;        // for the console and for tools/render.mjs, tools/smoke.mjs
startLab();
