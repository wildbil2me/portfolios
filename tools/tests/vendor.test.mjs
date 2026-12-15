/* The vendored libraries are byte for byte what docs/libraries.md records (WO-1.17).

   docs/libraries.md § Sources and checksums holds a `sha256sum -c` block: one line per file under
   app/vendor/, `<sha256>  <path under app/vendor/>`. This reads that block, hashes each file with
   node:crypto and fails naming every file that differs, is missing, or is in app/vendor/ without a
   line. So a changed library file, or a line-ending change that git or an editor made, fails
   `node tools/test.mjs` rather than waiting for someone to run sha256sum by hand. Upgrading a library
   means updating the block in the same change (CLAUDE.md, ARCH-10).

   The last check proves the comparison on a scratch copy with one byte changed, so app/vendor/ is
   never touched.

   Run:  node tools/tests/vendor.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, mkdtempSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const VENDOR = join(REPO, 'app', 'vendor');
const LIBRARIES = join(REPO, 'docs', 'libraries.md');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

/* The first fenced block after the "## Sources and checksums" heading, as [{ sha, path }]. */
function readChecksums(markdown) {
  const section = markdown.split(/^## Sources and checksums[ \t]*$/m)[1];
  if (section === undefined) throw new Error('docs/libraries.md has no "## Sources and checksums" heading');
  const block = /^```[^\n]*\n([\s\S]*?)^```/m.exec(section.split(/^## /m)[0]);
  if (!block) throw new Error('no fenced checksum block under "## Sources and checksums"');
  return block[1].split('\n').filter((l) => l.trim()).map((l) => {
    const m = /^([0-9a-f]{64}) [ *]([^\s].*)$/.exec(l.trimEnd());
    if (!m) throw new Error(`not a sha256sum line: ${l}`);
    return { sha: m[1], path: m[2] };
  });
}

const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

function filesUnder(dir, acc = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) filesUnder(p, acc); else acc.push(p);
  }
  return acc;
}

/* Every problem, as one line each: a file that differs, is missing or is not listed. */
function verify(vendorDir, sums) {
  const problems = [];
  for (const { sha, path } of sums) {
    let got;
    try { got = sha256(join(vendorDir, path)); } catch { problems.push(`${path}: listed in docs/libraries.md, missing from app/vendor/`); continue; }
    if (got !== sha) problems.push(`${path}: sha256 ${got}, docs/libraries.md says ${sha}`);
  }
  const listed = new Set(sums.map((s) => s.path));
  for (const f of filesUnder(vendorDir)) {
    const rel = relative(vendorDir, f).split(sep).join('/');
    if (!listed.has(rel)) problems.push(`${rel}: in app/vendor/ with no checksum in docs/libraries.md`);
  }
  return problems;
}

const SUMS = readChecksums(readFileSync(LIBRARIES, 'utf8'));

check('docs/libraries.md\'s checksum block reads, and names no file twice', () => {
  assert.ok(SUMS.length > 0, 'the block is empty');
  const paths = SUMS.map((s) => s.path);
  assert.deepEqual(paths.filter((p, i) => paths.indexOf(p) !== i), []);
});

check('every file in app/vendor/ matches its checksum in docs/libraries.md, and every file is listed', () => {
  assert.deepEqual(verify(VENDOR, SUMS), []);
});

/* Proven against the copy as it was, so a real mismatch (named by the check above) is not counted
   twice here. */
check('one byte changed in a scratch copy of a library is named, and nothing else is', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'portfolios-vendor-'));
  try {
    for (const { path } of SUMS) {
      mkdirSync(dirname(join(tmp, path)), { recursive: true });
      copyFileSync(join(VENDOR, path), join(tmp, path));
    }
    const before = verify(tmp, SUMS);
    const target = 'jsqr-1.4.0/jsQR.js';
    const bytes = readFileSync(join(tmp, target));
    bytes[100] ^= 1;
    writeFileSync(join(tmp, target), bytes);
    const problems = verify(tmp, SUMS).filter((p) => !before.includes(p));
    assert.equal(problems.length, 1, problems.join(' | '));
    assert.ok(problems[0].startsWith(`${target}: sha256 `), problems[0]);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
