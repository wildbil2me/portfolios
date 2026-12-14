/* The service worker, held to its two rules without a browser (WO-1.4).

   1. THE PRECACHE IS COMPLETE. Every file app/ ships is on SHELL in app/sw.js, every entry on SHELL
      exists, the seven vendored library files are on it, and the spike pages and `./index.html` are
      not. This is the roadmap's "add a file to app/, add it to the shell cache in the same change",
      enforced rather than remembered.
   2. A DEPLOY REPLACES THE SHELL. sw.js is run in a node:vm context against a fake `caches`, and its
      own `install`, `activate` and `fetch` handlers are driven: install precaches SHELL past the HTTP
      cache; activate deletes every older `portfolios-shell-` cache and keeps the current one, a newer
      one and anything not ours; fetch answers the app and the shell from the current cache and leaves
      everything else (the spikes, Google, any other path) to the network.
   3. A SHELL CHANGE FORCES A BUMP. If any file on SHELL, or SHELL itself, differs from the last pushed
      build (the upstream branch, origin/main; HEAD if there is none), CACHE's version must be higher
      than that build's. Pages deploys on push, so the upstream is what a teacher's browser has.

   Run:  node tools/tests/sw.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP = join(REPO, 'app');
const ORIGIN = 'https://portfolios.test';

let failures = 0;
const pending = [];
const check = (label, fn) => {
  pending.push((async () => {
    try { await fn(); return `  ok    ${label}`; }
    catch (e) { failures++; return `  FAIL  ${label}  — ${e.message}`; }
  })());
};

/* ── a fake service-worker global ───────────────────────────────────────────────────────────── */

class FakeRequest {
  constructor(url, init = {}) {
    this.url = new URL(url, `${ORIGIN}/sw.js`).href;
    this.cache = init.cache || 'default';
    this.method = init.method || 'GET';
    this.mode = init.mode || 'cors';
  }
}
const keyOf = (k) => (typeof k === 'string' ? new URL(k, `${ORIGIN}/sw.js`).href : k.url);

function fakeCaches(initial = []) {
  const stores = new Map(initial.map((n) => [n, new Map()]));
  const added = [];   // every Request handed to addAll, for the `reload` check
  const open = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    return Promise.resolve({
      addAll: (reqs) => { for (const r of reqs) { added.push(r); m.set(keyOf(r), `cached:${name}:${keyOf(r)}`); } return Promise.resolve(); },
      match: (k) => Promise.resolve(m.get(keyOf(k))),
    });
  };
  return {
    stores, added,
    api: {
      open,
      keys: () => Promise.resolve([...stores.keys()]),
      delete: (n) => Promise.resolve(stores.delete(n)),
    },
  };
}

/* Runs a sw.js source in its own context. Returns its listeners, its consts and the fakes. */
export function loadWorker(source, initialCaches = []) {
  const listeners = {};
  const calls = { skipWaiting: 0, claim: 0, fetch: [] };
  const caches = fakeCaches(initialCaches);
  const self = {
    location: new URL(`${ORIGIN}/sw.js`),
    addEventListener: (type, fn) => { listeners[type] = fn; },
    skipWaiting: () => { calls.skipWaiting++; return Promise.resolve(); },
    clients: { claim: () => { calls.claim++; return Promise.resolve(); } },
  };
  const ctx = vm.createContext({
    self, caches: caches.api, URL, Request: FakeRequest, Promise, Set, Map, Number,
    fetch: (req) => { calls.fetch.push(keyOf(req)); return Promise.resolve(`network:${keyOf(req)}`); },
  });
  vm.runInContext(source, ctx, { filename: 'sw.js' });
  /* Through JSON, so the arrays belong to this realm and node:assert compares them as arrays. */
  const consts = JSON.parse(vm.runInContext('JSON.stringify({ CACHE, SHELL_PREFIX, SHELL })', ctx));
  return { listeners, calls, caches, consts };
}

/* Dispatches an event at a loaded worker. Returns what it waited on and what it answered with. */
async function dispatch(worker, type, request) {
  const waits = [];
  let responded = null;
  const event = {
    request,
    waitUntil: (p) => { waits.push(p); },
    respondWith: (p) => { responded = Promise.resolve(p); },
  };
  worker.listeners[type](event);
  await Promise.all(waits);
  return { responded: responded ? await responded : null, answered: responded !== null };
}

const versionOf = (cache) => {
  const m = /^portfolios-shell-v(\d+)$/.exec(cache);
  return m ? Number(m[1]) : null;
};

/* SHELL entry → path under app/, as git and the disk name it. './' is the document. */
const appPath = (entry) => {
  const rel = new URL(entry, `${ORIGIN}/sw.js`).pathname.slice(1);
  return rel === '' ? 'index.html' : rel;
};

const SOURCE = readFileSync(join(APP, 'sw.js'), 'utf8');
const worker = loadWorker(SOURCE);
const { CACHE, SHELL_PREFIX, SHELL } = worker.consts;
const VERSION = versionOf(CACHE);

/* ── 1. the precache is complete ────────────────────────────────────────────────────────────── */

const VENDORED = [
  'vendor/fontkit-1.1.1/fontkit.umd.min.js',
  'vendor/jsqr-1.4.0/jsQR.js',
  'vendor/noto-sans-2.015/NotoSans-Bold.ttf',
  'vendor/noto-sans-2.015/NotoSans-Regular.ttf',
  'vendor/pdf-lib-1.17.1/pdf-lib.min.js',
  'vendor/pdfjs-6.5.438/pdf.min.mjs',
  'vendor/pdfjs-6.5.438/pdf.worker.min.mjs',
];

/* What app/ ships that is not shell, and why each is left out (sw.js says the same at SHELL). */
function notShell(rel) {
  if (rel.startsWith('spike/')) return true;                       // Phase 0 test pages
  if (/(^|\/)README\.md$/.test(rel)) return true;                  // _redirects sends these to /
  if (rel === '_headers' || rel === '_redirects') return true;     // read by Pages, never served
  if (rel === 'sw.js') return true;                                // the worker itself
  if (/^vendor\/.+\/(LICENSE[^/]*|OFL\.txt)$/.test(rel)) return true;   // licences ride along
  return false;
}

function shipped() {
  const out = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir)) {
      const p = join(dir, e);
      if (statSync(p).isDirectory()) walk(p);
      else out.push(relative(APP, p).split(sep).join('/'));
    }
  };
  walk(APP);
  return out.filter((rel) => !notShell(rel)).sort();
}

check('CACHE is portfolios-shell-v<n>, under SHELL_PREFIX', () => {
  assert.equal(SHELL_PREFIX, 'portfolios-shell-');
  assert.ok(VERSION !== null && VERSION >= 1, `CACHE is "${CACHE}"`);
});

check('every file app/ ships is on SHELL (spike/, READMEs, _headers, _redirects, sw.js, licences aside)', () => {
  const listed = new Set(SHELL.map(appPath));
  const missing = shipped().filter((rel) => !listed.has(rel));
  assert.deepEqual(missing, [], `add to SHELL in app/sw.js and bump CACHE: ${missing.join(', ')}`);
});

check('every SHELL entry exists, and none is listed twice', () => {
  const absent = SHELL.filter((e) => !existsSync(join(APP, appPath(e))));
  assert.deepEqual(absent, []);
  assert.equal(new Set(SHELL.map(appPath)).size, SHELL.length);
});

check('the seven vendored library files are on SHELL', () => {
  const listed = new Set(SHELL.map(appPath));
  assert.deepEqual(VENDORED.filter((v) => !listed.has(v)), []);
  for (const v of VENDORED) assert.ok(existsSync(join(APP, v)), `${v} is not in app/`);
});

check('no spike page is on SHELL, and neither is ./index.html (a 308 on Pages)', () => {
  assert.deepEqual(SHELL.map(appPath).filter((rel) => rel.startsWith('spike/')), []);
  assert.ok(!SHELL.includes('./index.html'));
  assert.ok(SHELL.includes('./'));
});

check('every file index.html and the manifest link to is on SHELL', () => {
  const listed = new Set(SHELL.map(appPath));
  const html = readFileSync(join(APP, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const linked = [...html.matchAll(/\s(?:href|src)="([^"#:]+)"/g)].map((m) => m[1]);
  const manifest = JSON.parse(readFileSync(join(APP, 'manifest.webmanifest'), 'utf8'));
  for (const i of manifest.icons) linked.push(i.src);
  const missing = linked.map((h) => appPath(h.startsWith('.') ? h : `./${h}`)).filter((rel) => !listed.has(rel));
  assert.deepEqual(missing, []);
});

/* ── 2. a deploy replaces the shell ─────────────────────────────────────────────────────────── */

check('install precaches every SHELL entry into CACHE, past the HTTP cache, then skips waiting', async () => {
  const w = loadWorker(SOURCE);
  await dispatch(w, 'install', null);
  const stored = [...w.caches.stores.get(CACHE).keys()].sort();
  assert.deepEqual(stored, SHELL.map((e) => keyOf(e)).sort());
  assert.ok(w.caches.added.every((r) => r.cache === 'reload'), 'a precache request without cache: reload');
  assert.deepEqual([...w.caches.stores.keys()], [CACHE]);
  assert.equal(w.calls.skipWaiting, 1);
});

check('activate deletes every older portfolios-shell- cache and keeps the current one', async () => {
  const older = `portfolios-shell-v${VERSION - 1}`;
  const newer = `portfolios-shell-v${VERSION + 1}`;
  const w = loadWorker(SOURCE, [older, 'portfolios-shell-v0', 'portfolios-shell-draft', CACHE, newer, 'not-ours']);
  await dispatch(w, 'activate', null);
  assert.deepEqual([...w.caches.stores.keys()].sort(), [CACHE, newer, 'not-ours'].sort());
  assert.equal(w.calls.claim, 1);
});

check('a v1 -> v2 deploy, end to end: v2 installs beside v1, activates, and only v2 is left', async () => {
  const v1 = SOURCE.replace(/const CACHE = '[^']+';/, "const CACHE = 'portfolios-shell-v1';");
  const v2 = SOURCE.replace(/const CACHE = '[^']+';/, "const CACHE = 'portfolios-shell-v2';");
  const first = loadWorker(v1);
  await dispatch(first, 'install', null);
  await dispatch(first, 'activate', null);
  const second = loadWorker(v2, []);
  second.caches.stores.set('portfolios-shell-v1', first.caches.stores.get('portfolios-shell-v1'));
  await dispatch(second, 'install', null);
  assert.deepEqual([...second.caches.stores.keys()].sort(), ['portfolios-shell-v1', 'portfolios-shell-v2']);
  await dispatch(second, 'activate', null);
  assert.deepEqual([...second.caches.stores.keys()], ['portfolios-shell-v2']);
});

check('the bump line is the one the tests rewrite (const CACHE = \'...\';)', () => {
  assert.match(SOURCE, /^const CACHE = 'portfolios-shell-v\d+';$/m);
});

async function served(url, init = {}) {
  const w = loadWorker(SOURCE);
  await dispatch(w, 'install', null);
  const req = new FakeRequest(url, init);
  return dispatch(w, 'fetch', req);
}

check('a navigation to / or /index.html is answered from the current cache', async () => {
  for (const path of ['/', '/index.html']) {
    const r = await served(`${ORIGIN}${path}`, { mode: 'navigate' });
    assert.equal(r.responded, `cached:${CACHE}:${ORIGIN}/`, path);
  }
});

check('a shell file and a vendored library are answered cache-first', async () => {
  for (const path of ['/shell/shell.js', '/vendor/pdfjs-6.5.438/pdf.worker.min.mjs', '/icons/icon-180.png']) {
    const r = await served(`${ORIGIN}${path}`);
    assert.equal(r.responded, `cached:${CACHE}:${ORIGIN}${path}`, path);
  }
});

check('the spike pages, other pages and other origins are left to the network', async () => {
  const untouched = [
    [`${ORIGIN}/spike/`, { mode: 'navigate' }],
    [`${ORIGIN}/spike/tab-export/index.html`, { mode: 'navigate' }],
    [`${ORIGIN}/spike/index.html`, {}],
    [`${ORIGIN}/shell/README.md`, { mode: 'navigate' }],
    [`${ORIGIN}/anything-else.json`, {}],
    ['https://www.googleapis.com/drive/v3/files', {}],
    ['https://accounts.google.com/gsi/client', {}],
    [`${ORIGIN}/`, { method: 'POST' }],
  ];
  for (const [url, init] of untouched) {
    const r = await served(url, init);
    assert.equal(r.answered, false, `${init.method || 'GET'} ${url} (${init.mode || 'cors'}) was answered`);
  }
});

/* ── 3. a shell change forces a bump ────────────────────────────────────────────────────────── */

/* The rule, apart from git so it can be tested on made-up inputs. Returns null when fine, or the
   reason it is not. */
export function bumpVerdict({ baseSource, currentSource, changedFiles }) {
  if (baseSource === null) return null;   // nothing deployed yet: any version is the first
  const base = loadWorker(baseSource).consts;
  const cur = loadWorker(currentSource).consts;
  const bv = versionOf(base.CACHE);
  const cv = versionOf(cur.CACHE);
  if (cv === null) return `CACHE "${cur.CACHE}" is not portfolios-shell-v<n>`;
  if (bv !== null && cv < bv) return `CACHE went down, from ${base.CACHE} to ${cur.CACHE}`;
  const shellFiles = new Set(cur.SHELL.map(appPath).map((r) => `app/${r}`));
  const touched = changedFiles.filter((f) => shellFiles.has(f));
  const listChanged = JSON.stringify([...base.SHELL].sort()) !== JSON.stringify([...cur.SHELL].sort());
  if ((touched.length || listChanged) && !(bv === null || cv > bv)) {
    const why = [...touched, ...(listChanged ? ['the SHELL list itself'] : [])].join(', ');
    return `the shell changed since the last pushed build (${why}) and CACHE is still ${cur.CACHE}: bump it`;
  }
  return null;
}

check('bumpVerdict: a changed shell file without a bump is refused; with one it passes', () => {
  const at = (n) => SOURCE.replace(/const CACHE = '[^']+';/, `const CACHE = 'portfolios-shell-v${n}';`);
  assert.match(bumpVerdict({ baseSource: at(4), currentSource: at(4), changedFiles: ['app/shell/shell.css'] }), /bump it/);
  assert.equal(bumpVerdict({ baseSource: at(4), currentSource: at(5), changedFiles: ['app/shell/shell.css'] }), null);
  assert.match(bumpVerdict({ baseSource: at(4), currentSource: at(4), changedFiles: ['app/index.html'] }), /bump it/);
  assert.match(bumpVerdict({ baseSource: at(4), currentSource: at(3), changedFiles: [] }), /went down/);
});

check('bumpVerdict: a change outside the shell, or no deployed worker, needs no bump', () => {
  const at = (n) => SOURCE.replace(/const CACHE = '[^']+';/, `const CACHE = 'portfolios-shell-v${n}';`);
  assert.equal(bumpVerdict({ baseSource: at(4), currentSource: at(4), changedFiles: ['app/spike/index.html', 'app/sw.js', 'docs/x.md'] }), null);
  assert.equal(bumpVerdict({ baseSource: null, currentSource: at(1), changedFiles: ['app/shell/shell.css'] }), null);
});

check('bumpVerdict: a file added to SHELL without a bump is refused', () => {
  const base = SOURCE.replace("  './shell/install-banner.js',\n", '');
  assert.notEqual(base, SOURCE, 'the fixture edit did not apply');
  assert.match(bumpVerdict({ baseSource: base, currentSource: SOURCE, changedFiles: [] }), /SHELL list itself/);
});

function git(args) {
  const r = spawnSync('git', args, { cwd: REPO, encoding: 'utf8' });
  return r.status === 0 ? r.stdout : null;
}

check('this tree: CACHE is bumped if the shell differs from the last pushed build', () => {
  if (git(['rev-parse', '--is-inside-work-tree']) === null) {
    console.log('        (not a git checkout: the bump check is skipped)');
    return;
  }
  const upstream = git(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}']);
  const base = upstream ? upstream.trim() : 'HEAD';
  const baseSource = git(['show', `${base}:app/sw.js`]);
  const changed = [
    ...(git(['diff', '--name-only', base, '--', 'app']) || '').split('\n'),
    ...(git(['ls-files', '--others', '--exclude-standard', '--', 'app']) || '').split('\n'),
  ].map((s) => s.trim()).filter(Boolean);
  const verdict = bumpVerdict({ baseSource, currentSource: SOURCE, changedFiles: changed });
  assert.equal(verdict, null, `${verdict} (compared with ${base})`);
});

for (const line of await Promise.all(pending)) console.log(line);
if (failures) { console.log(`${failures} failed`); process.exitCode = 1; }
