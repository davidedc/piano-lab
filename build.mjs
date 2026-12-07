#!/usr/bin/env node
/* Build: src/index.html + its stylesheets + the ES modules reachable from its module script
   → dist/piano-lab.html, one self-contained file that runs from file:// (browsers refuse ES modules over file://,
   so they are bundled into a single classic script). No dependencies.

     node build.mjs            build once
     node build.mjs --watch    rebuild on every change in src/

   The bundler is deliberately small. It relies on these rules, and fails loudly when one is broken:
     import { a, b as c } from './x.js';    one import per line, at the start of the line, relative paths only
     import * as ns from './x.js';
     export function f… | export async function f… | export class C… | export const x = … | export let x = …
                                             (one name per export statement)
     export { a, b as c };
   No default exports, no import cycles, no dynamic import().
   Each module becomes a function scope that returns its exports, in dependency order, so names never collide. */
import { readFileSync, writeFileSync, mkdirSync, watch } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
export const SRC = join(ROOT, 'src');
export const OUT = join(ROOT, 'dist', 'piano-lab.html');

const RX_IMPORT = /^import\s+(?:\{([^}]*)\}|\*\s+as\s+([A-Za-z_$][\w$]*))\s+from\s+(['"])(\.{1,2}\/[^'"]+)\3;?\s*$/;
const RX_EXPORT_DECL = /^export\s+((?:async\s+)?function\*?|class|const|let)\s+([A-Za-z_$][\w$]*)/;
const RX_EXPORT_LIST = /^export\s*\{([^}]*)\};?\s*$/;

const rel = f => relative(SRC, f).split(sep).join('/');
const ident = f => '__' + rel(f).replace(/\.js$/, '').replace(/[^A-Za-z0-9_$]/g, '_');
const pairs = list => list.split(',').map(s => s.trim()).filter(Boolean).map(s => {
  const m = s.match(/^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/);
  if (!m) throw new Error(`cannot parse "${s}" in an import or export list`);
  return [m[1], m[2] || m[1]];
});

/* entry file → { js, modules: [relative paths in evaluation order] } */
export function bundle(entry) {
  const done = new Map(), order = [], active = [];
  const visit = (file, from) => {
    if (done.has(file)) return;
    if (active.includes(file)) throw new Error(`import cycle: ${[...active, file].map(rel).join(' → ')}`);
    active.push(file);
    let src;
    try { src = readFileSync(file, 'utf8'); } catch (e) { throw new Error(`cannot read ${rel(file)}${from ? ` (imported by ${rel(from)})` : ''}`); }
    const head = [], body = [], exp = [];
    src.split('\n').forEach((line, i) => {
      const where = `${rel(file)}:${i + 1}`;
      let m;
      if ((m = line.match(RX_IMPORT))) {
        const dep = resolve(dirname(file), m[4]); visit(dep, file);
        head.push(m[2] ? `const ${m[2]} = ${ident(dep)};` : `const { ${pairs(m[1]).map(([a, b]) => a === b ? a : `${a}: ${b}`).join(', ')} } = ${ident(dep)};`);
      } else if (/^\s*import[\s{*'"]/.test(line)) throw new Error(`${where}: unsupported import form: ${line.trim()}`);
      else if ((m = line.match(RX_EXPORT_DECL))) { exp.push([m[2], m[2]]); body.push(line.replace(/^export\s+/, '')); }
      else if ((m = line.match(RX_EXPORT_LIST))) exp.push(...pairs(m[1]));
      else if (/^\s*export\b/.test(line)) throw new Error(`${where}: unsupported export form: ${line.trim()}`);
      else body.push(line);
    });
    const seen = new Set(); for (const [, name] of exp) { if (seen.has(name)) throw new Error(`${rel(file)}: "${name}" is exported twice`); seen.add(name); }
    active.pop();
    const ret = exp.map(([local, name]) => local === name ? local : `${name}: ${local}`).join(', ');
    const code = `/* ---------- ${rel(file)} ---------- */\nconst ${ident(file)} = (() => {\n${head.join('\n')}${head.length ? '\n' : ''}${body.join('\n').trim()}\nreturn { ${ret} };\n})();`;
    done.set(file, code); order.push(file);
  };
  visit(resolve(entry));
  return { js: `(() => {\n'use strict';\n${order.map(f => done.get(f)).join('\n\n')}\n})();`, modules: order.map(rel) };
}

/* src/index.html → the self-contained page */
export function buildHtml() {
  let html = readFileSync(join(SRC, 'index.html'), 'utf8');
  html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, href) => `<style>\n${readFileSync(join(SRC, href), 'utf8').trimEnd()}\n</style>`);
  const scripts = [...html.matchAll(/<script type="module" src="([^"]+)"><\/script>/g)];
  if (scripts.length !== 1) throw new Error('src/index.html must contain exactly one <script type="module" src="…"></script>, the entry point');
  const { js, modules } = bundle(join(SRC, scripts[0][1]));
  if (/<\/script/i.test(js)) throw new Error('the bundle contains "</script", which would end the inline script early');
  const banner = `/* Piano lab, built by build.mjs from ${modules.length} modules in src/. Edit those, not this file. */\n`;
  html = html.replace(scripts[0][0], () => `<script>\n${banner}${js}\n</script>`);
  return { html, modules };
}

export function build() {
  const t0 = performance.now(), { html, modules } = buildHtml();
  mkdirSync(dirname(OUT), { recursive: true }); writeFileSync(OUT, html);
  return `${relative(ROOT, OUT)}: ${(Buffer.byteLength(html) / 1024).toFixed(1)} KB from ${modules.length} modules in ${(performance.now() - t0).toFixed(0)} ms`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--watch')) {
    let timer = null;
    const run = () => { try { console.log(`${new Date().toLocaleTimeString()}  ${build()}`); } catch (e) { console.error(`${new Date().toLocaleTimeString()}  build failed: ${e.message}`); } };
    run(); console.log('watching src/ …');
    watch(SRC, { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(run, 80); });
  } else {
    try { console.log(build()); } catch (e) { console.error('build failed: ' + e.message); process.exit(1); }
  }
}
