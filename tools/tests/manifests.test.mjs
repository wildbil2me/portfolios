/* The manifest check finds every package-manager file and nothing else (WO-1.2, ARCH-10).

   Plants files in a temporary folder, never in the repo.

   Run:  node tools/tests/manifests.test.mjs */
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, relative, sep } from 'node:path';
import { findManifests } from '../test.mjs';

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const tmp = mkdtempSync(join(tmpdir(), 'portfolios-manifests-'));
const put = (rel, body = '{}') => {
  const p = join(tmp, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, body);
};
const found = () => findManifests(tmp).map((p) => relative(tmp, p).split(sep).join('/'));

try {
  put('app/index.html', '<!doctype html>');
  put('tools/serve.mjs', '');
  put('app/vendor/pdf-lib-1.17.1/LICENSE.md', '');
  put('.git/package.json');                 // inside .git/: not ours to judge
  put('.git/node_modules/x.js', '');

  check('a clean tree has none, and .git/ is not read', () => assert.deepEqual(found(), []));

  put('app/vendor/x/package.json');
  put('package-lock.json');
  put('tools/yarn.lock', '');
  put('docs/deep/er/pnpm-lock.yaml', '');
  put('deno.json');
  put('mockups/node_modules/a/package.json');

  check('every kind is found, at any depth, by path', () => assert.deepEqual(found(), [
    'app/vendor/x/package.json',
    'deno.json',
    'docs/deep/er/pnpm-lock.yaml',
    'mockups/node_modules',
    'package-lock.json',
    'tools/yarn.lock',
  ]));
  check('node_modules/ is reported once, not walked', () =>
    assert.ok(!found().some((p) => p.includes('node_modules/')), found().join(', ')));
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
