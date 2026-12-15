/* app/_redirects keeps the Phase 0 spike pages off the live site (WO-1.17).

   app/spike/ holds working Google sign-in and Drive-write test pages that keep a client id and an API
   key in this origin's localStorage. They stay in the repo and run on localhost (tools/serve.mjs does
   not apply _redirects), and the live site sends /spike/* to /. On Pages a redirect wins over a
   matching file, which the README rules in the same file already rely on. This reads the file and
   fails if that rule goes, or no longer sends every /spike/ address to the app.

   WHAT A GREEN HERE DOES NOT MEAN: this reads a file on disk. Only the live site proves the redirect
   (TESTING.md § WO-1.17: https://portfolios.hwgteach.com/spike/ lands on the app).

   Run:  node tools/tests/redirects.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const TEXT = readFileSync(join(REPO, 'app', '_redirects'), 'utf8');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

/* Pages' format: `source destination [status]` per line, whitespace between; # starts a comment line. */
const rules = TEXT.split('\n')
  .map((line, i) => ({ line: i + 1, text: line.trim() }))
  .filter((r) => r.text && !r.text.startsWith('#'))
  .map((r) => { const [from, to, status, ...rest] = r.text.split(/\s+/); return { ...r, from, to, status, rest }; });

check('every rule is source, destination and an optional status, nothing more', () => {
  const bad = rules.filter((r) => !r.to || r.rest.length || (r.status && !/^(?:301|302|303|307|308)$/.test(r.status)));
  assert.deepEqual(bad.map((r) => `line ${r.line}: ${r.text}`), []);
});

check('/spike/* is sent to / with a 301', () => {
  const spike = rules.filter((r) => r.from === '/spike/*');
  assert.equal(spike.length, 1, 'expected exactly one /spike/* rule');
  assert.equal(spike[0].to, '/');
  assert.equal(spike[0].status, '301');
});

check('nothing narrower under /spike/ comes first and sends a spike page anywhere else', () => {
  // Pages applies the first rule that matches, so an earlier /spike/... rule would win over /spike/*.
  const at = rules.findIndex((r) => r.from === '/spike/*');
  const earlier = rules.slice(0, at).filter((r) => r.from.startsWith('/spike'));
  assert.deepEqual(earlier.map((r) => `line ${r.line}: ${r.text}`), []);
});

check('every page under app/spike/, the PDF check page (WO-3.2) among them, is sent to / by that rule', () => {
  // Pages' splat: /spike/* matches /spike/ followed by anything, so each folder's page and its files.
  const spike = rules.find((r) => r.from === '/spike/*');
  const matches = (path) => path.startsWith(spike.from.slice(0, -1));
  const pages = ['/spike/', ...readdirSync(join(REPO, 'app', 'spike'))
    .filter((e) => statSync(join(REPO, 'app', 'spike', e)).isDirectory())
    .map((e) => `/spike/${e}/`)];
  assert.ok(pages.includes('/spike/pdf-check/'), 'app/spike/pdf-check/ is missing');
  assert.deepEqual(pages.filter((p) => !matches(p)), []);
  assert.ok(matches('/spike/pdf-check/pdf-check.js'));
  assert.equal(spike.to, '/');
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
