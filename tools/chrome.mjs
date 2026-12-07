/* Headless Chrome over the DevTools protocol, no dependencies (Node 22+, for the built-in WebSocket).
   Set CHROME=/path/to/chrome to choose the browser. */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const sleep = ms => new Promise(r => setTimeout(r, ms));

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const apps = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'];
  for (const p of apps) if (existsSync(p)) return p;
  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    const r = spawnSync('which', [name]); if (r.status === 0) return r.stdout.toString().trim();
  }
  throw new Error('Chrome not found; set CHROME=/path/to/chrome');
}

/* opens `page` (a local file) and returns { send, evaluate, waitFor, problems, close } */
export async function openPage(page, { width = 1280, height = 1500 } = {}) {
  const port = 9300 + Math.floor(Math.random() * 600), profile = mkdtempSync(join(tmpdir(), 'piano-lab-chrome-'));
  const chrome = spawn(findChrome(), ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--autoplay-policy=no-user-gesture-required',
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio', `--window-size=${width},${height}`, 'about:blank'], { stdio: 'ignore' });
  let target, ws;
  const close = async () => {
    try { ws && ws.close(); } catch (e) { }
    const gone = new Promise(r => chrome.once('exit', r)); chrome.kill(); await Promise.race([gone, sleep(3000)]);
    try { rmSync(profile, { recursive: true, force: true }); } catch (e) { }
  };
  for (let i = 0; i < 80 && !target; i++) {
    try { const r = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(pathToFileURL(resolve(page)).href)}`, { method: 'PUT' }); if (r.ok) target = await r.json(); } catch (e) { }
    if (!target) await sleep(250);
  }
  if (!target) { await close(); throw new Error('could not reach headless Chrome'); }
  ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map(), problems = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') problems.push('EXCEPTION: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) problems.push(`CONSOLE ${m.params.type}: ` + m.params.args.map(a => a.value ?? a.description).join(' '));
    else if (m.method === 'Log.entryAdded' && !['verbose', 'info'].includes(m.params.entry.level)) problems.push('LOG: ' + m.params.entry.text);
  };
  const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async expression => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
    return r.result.result.value;
  };
  const waitFor = async (expression, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await evaluate(expression)) return true; await sleep(200); } throw new Error('timed out waiting for ' + expression); };
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  return { send, evaluate, waitFor, problems, close };
}
