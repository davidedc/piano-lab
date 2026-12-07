/* The build produces one self-contained page, and the committed dist/ matches the sources. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildHtml, OUT } from '../build.mjs';

const { html, modules } = buildHtml();
const js = html.split('<script>\n')[1].split('\n</script>')[0];

test('the bundle is one classic script with every module and no module syntax left', () => {
  assert.ok(!/type="module"|<link rel="stylesheet"/.test(html));
  assert.ok(modules.length >= 20, `${modules.length} modules`);
  assert.equal(js.split('\n').filter(l => /^\s*(import|export)\b/.test(l)).length, 0);
  assert.doesNotThrow(() => new Function(js));
});

test('dist/piano-lab.html is up to date (run npm run build)', () => {
  assert.equal(readFileSync(OUT, 'utf8'), html);
});
