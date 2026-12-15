/* The test runner. Run before every push (docs/DESIGN.md § Decisions, Testing).

   1. The seam check (check-core.mjs) on app/core/.
   2. The manifest check: no package.json, lockfile, deno.json or node_modules/ anywhere outside .git/
      (ARCH-10: vendored files, no package manager).
   3. Every *.test.mjs under tools/tests/, each in its own `node` process. Only that name runs:
      tools/tests/lib/ holds what the tests import (vendored.mjs, the Node loader for the vendored
      libraries, WO-3.2), and tools/tests/fixtures/ fake trees; neither is a test.

   One line per check and per test file; a failing one prints its output beneath. Exits 1 on any
   failure. No framework: a test file is a plain script that uses node:assert or sets a non-zero
   exit code.

   Run:  node tools/test.mjs */
import { readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { checkCore } from './check-core.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST_FILES = new Set(['package.json', 'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'deno.json']);
const shown = (p) => relative(REPO, p).split(sep).join('/') || '.';

/* Every dependency manifest under root, outside .git/. Returns absolute paths. */
export function findManifests(root) {
  const found = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir)) {
      if (e === '.git') continue;
      if (e.startsWith('.env')) continue;   // secrets: never opened, never named (CLAUDE.md)
      const p = join(dir, e);
      let st;
      try { st = statSync(p); } catch { continue; }   // a dangling link is not a manifest
      if (st.isDirectory()) {
        if (e === 'node_modules') found.push(p);      // reported once, not walked
        else walk(p);
      } else if (MANIFEST_FILES.has(e)) found.push(p);
    }
  };
  walk(resolve(root));
  return found.sort();
}

function testFiles(dir, acc = []) {
  let entries;
  try { entries = readdirSync(dir); } catch { return acc; }
  for (const e of entries) {
    const p = join(dir, e);
    if (e === 'fixtures') continue;                   // fake trees, not tests
    if (statSync(p).isDirectory()) testFiles(p, acc);
    else if (e.endsWith('.test.mjs')) acc.push(p);
  }
  return acc.sort();
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  let failures = 0;
  const line = (ok, label, detail = []) => {
    if (!ok) failures++;
    console.log(`${ok ? 'ok  ' : 'FAIL'}  ${label}`);
    for (const d of detail) console.log(`        ${d}`);
  };

  const seam = checkCore();
  line(seam.refusals.length === 0, `check-core.mjs: ${seam.files} file(s) under app/core/`,
    seam.refusals.map((r) => `${r.file}:${r.line}  ${r.message}`));

  const manifests = findManifests(REPO);
  line(manifests.length === 0, 'no dependency manifest outside .git/ (ARCH-10)',
    manifests.map((p) => `${shown(p)}  is a package-manager file; this app vendors its libraries (docs/libraries.md)`));

  for (const file of testFiles(join(REPO, 'tools', 'tests'))) {
    const r = spawnSync(process.execPath, [file], { cwd: REPO, encoding: 'utf8' });
    const out = `${r.stdout || ''}${r.stderr || ''}`.trimEnd();
    line(r.status === 0, shown(file),
      r.status === 0 ? [] : [...(out ? out.split('\n') : []), `exited with code ${r.status ?? r.signal}`]);
  }

  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exitCode = failures ? 1 : 0;
}
