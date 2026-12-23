/* The library loader, app/shell/libs.js (WO-3.2), without a browser.

   1. ONCE. createLoader() is driven over a fake page that counts every script it inserts, every fetch
      and every import: the first call loads the three classic scripts, pdf.js and the two fonts, and
      hands over all five; a second call, or two at once, loads nothing again.
   2. A MISSING LIBRARY IS NAMED. A refused script, a script that sets nothing, a pdf.js that will not
      import, a font answered 404 or with bytes that are not a font: each is a MissingLibraryError
      naming the library, at the hand-over. A failed load is forgotten, so the next call tries again,
      and does not insert a second copy of a script that did arrive.
   3. IMPORTING IT LOADS NOTHING, and only the screens that print or file import it. IMPORTERS below
      is the list of files in app/ allowed to; the Print and File screens join it as they arrive
      (Phase 3, Phase 4). Nothing else in app/ names a vendored file, except sw.js's precache list.
   4. ONE SET OF FILES. VENDORED names files that exist, are checksummed in docs/libraries.md and are
      precached by sw.js, and the one literal import() path in libs.js is VENDORED.pdfjs.

   What this cannot show is a real browser loading them: /spike/pdf-check/ does that (TESTING.md
   § WO-3.2).

   Run:  node tools/tests/libs.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLoader, handOver, loadPdfLibs, VENDORED, PARTS, MISSING_LIBRARY } from '../../app/shell/libs.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP = join(REPO, 'app');
const BASE = 'https://portfolios.test/vendor/';

let failures = 0;
const pending = [];
const check = (label, fn) => {
  pending.push((async () => {
    try { await fn(); return `  ok    ${label}`; }
    catch (e) { failures++; return `  FAIL  ${label}  — ${e.message}`; }
  })());
};

/* ── a fake page ───────────────────────────────────────────────────────────────────────────── */

const TTF = () => new Uint8Array([0, 1, 0, 0, 0, 9, 9, 9]);   // a TrueType header; enough for the shape check

/* The library each classic script defines when it runs. */
const GOOD = {
  [VENDORED.PDFLib]: ['PDFLib', { PDFDocument: function PDFDocument() {}, rgb: () => ({}) }],
  [VENDORED.fontkit]: ['fontkit', { create: () => ({}) }],
  [VENDORED.jsQR]: ['jsQR', function jsQR() {}],
};

/* `fail` says what goes wrong: { script: { file: 'error' | 'empty' }, font: { file: status | 'bytes' },
   pdfjs: true }. Every load is counted in `counts`, every address in `asked`. */
function fakePage(fail = {}) {
  const counts = { scripts: 0, fetches: 0, imports: 0 };
  const asked = [];
  const global = {};
  const head = {
    children: [],
    appendChild(s) {
      this.children.push(s);
      counts.scripts++;
      asked.push(s.src);
      const file = s.src.slice(BASE.length);
      const how = (fail.script || {})[file];
      queueMicrotask(() => {
        if (how === 'error') { s.fire('error'); return; }
        if (how !== 'empty') { const [name, lib] = GOOD[file]; global[name] = lib; }
        s.fire('load');
      });
    },
  };
  const document = {
    head,
    createElement(tag) {
      assert.equal(tag, 'script');
      const on = {};
      return {
        src: '',
        addEventListener: (type, fn) => { on[type] = fn; },
        fire: (type) => on[type] && on[type](),
        remove() { head.children = head.children.filter((c) => c !== this); },
      };
    },
  };
  const pdfjsModule = { version: '6.5.438', getDocument: () => {}, GlobalWorkerOptions: { workerSrc: '' } };
  const env = {
    document, global, base: BASE,
    fetch: async (u) => {
      counts.fetches++;
      asked.push(u);
      const how = (fail.font || {})[u.slice(BASE.length)];
      if (typeof how === 'number') return { ok: false, status: how, arrayBuffer: async () => new ArrayBuffer(0) };
      const bytes = how === 'bytes' ? new TextEncoder().encode('<!DOCTYPE html>') : TTF();
      return { ok: true, status: 200, arrayBuffer: async () => bytes.buffer };
    },
    importPdfjs: async () => {
      counts.imports++;
      if (fail.pdfjs) throw new TypeError('Failed to fetch dynamically imported module');
      return pdfjsModule;
    },
  };
  return { env, counts, asked, global, head, pdfjsModule };
}

const rejectsNamed = async (promise, library) => {
  await assert.rejects(promise, (e) => {
    assert.equal(e.name, MISSING_LIBRARY);
    assert.equal(e.library, library);
    return true;
  });
};

/* ── 1. once ───────────────────────────────────────────────────────────────────────────────── */

check('the first call loads three scripts, pdf.js and two fonts, and hands over all five', async () => {
  const page = fakePage();
  const load = createLoader(page.env);
  assert.deepEqual(page.counts, { scripts: 0, fetches: 0, imports: 0 }, 'making the loader loaded something');
  const libs = await load();
  assert.deepEqual(page.counts, { scripts: 3, fetches: 2, imports: 1 });
  assert.deepEqual(Object.keys(libs), PARTS);
  assert.ok(Object.isFrozen(libs));
  assert.equal(libs.PDFLib, page.global.PDFLib);
  assert.equal(libs.pdfjs, page.pdfjsModule);
  assert.ok(libs.fonts.regular instanceof Uint8Array && libs.fonts.bold instanceof Uint8Array);
  assert.equal(page.pdfjsModule.GlobalWorkerOptions.workerSrc, BASE + VENDORED.pdfjsWorker);
  assert.deepEqual(page.asked.sort(), [VENDORED.PDFLib, VENDORED.fontkit, VENDORED.jsQR, VENDORED.fontRegular, VENDORED.fontBold].map((f) => BASE + f).sort());
});

check('a second call loads nothing again and hands back the same object', async () => {
  const page = fakePage();
  const load = createLoader(page.env);
  const first = await load();
  const before = { ...page.counts };
  const second = await load();
  assert.equal(second, first);
  assert.deepEqual(page.counts, before);
  assert.equal(page.head.children.length, 3, 'a script was inserted twice');
});

check('two calls at once share one load', async () => {
  const page = fakePage();
  const load = createLoader(page.env);
  const [a, b] = await Promise.all([load(), load()]);
  assert.equal(a, b);
  assert.deepEqual(page.counts, { scripts: 3, fetches: 2, imports: 1 });
});

/* ── 2. a missing library is named ─────────────────────────────────────────────────────────── */

check('a refused script is a MissingLibraryError naming it, and its file', async () => {
  const page = fakePage({ script: { [VENDORED.PDFLib]: 'error' } });
  const load = createLoader(page.env);
  await rejectsNamed(load(), 'PDFLib');
  await assert.rejects(load(), /pdf-lib \(vendor\/pdf-lib-1\.17\.1\/pdf-lib\.min\.js\) did not load/);
});

check('a script that loads but sets no global is named at the hand-over', async () => {
  const page = fakePage({ script: { [VENDORED.jsQR]: 'empty' } });
  await rejectsNamed(createLoader(page.env)(), 'jsQR');
});

check('a pdf.js that will not import is named', async () => {
  await rejectsNamed(createLoader(fakePage({ pdfjs: true }).env)(), 'pdfjs');
});

check('a font answered 404, or with bytes that are not a font, is named', async () => {
  await rejectsNamed(createLoader(fakePage({ font: { [VENDORED.fontBold]: 404 } }).env)(), 'fonts');
  await rejectsNamed(createLoader(fakePage({ font: { [VENDORED.fontRegular]: 'bytes' } }).env)(), 'fonts');
});

check('a failed load is forgotten: the next call tries again, without a second copy of a script that arrived', async () => {
  const fail = { script: { [VENDORED.fontkit]: 'error' } };
  const page = fakePage(fail);
  const load = createLoader(page.env);
  await rejectsNamed(load(), 'fontkit');
  await new Promise((done) => setTimeout(done, 0));   // let pdf-lib and jsQR finish arriving
  assert.equal(page.counts.scripts, 3);
  assert.equal(page.head.children.length, 2, 'the refused script was left in the page');
  fail.script = {};                                   // the network is back
  const libs = await load();                          // the same loader, called again
  assert.deepEqual(Object.keys(libs), PARTS);
  assert.equal(page.counts.scripts, 4, 'only fontkit should be inserted again');
  assert.equal(page.head.children.length, 3);
});

check('handOver() refuses an unknown part, and names a missing one', () => {
  assert.throws(() => handOver({}, ['pdfLib']), /not one of/);
  assert.throws(() => handOver({ PDFLib: null }, ['PDFLib']), (e) => e.name === MISSING_LIBRARY && e.library === 'PDFLib');
  assert.throws(() => handOver({ fonts: { regular: TTF(), bold: new Uint8Array(3) } }, ['fonts']), (e) => e.name === MISSING_LIBRARY);
});

/* ── 3. importing it loads nothing; only the print and file screens import it ──────────────── */

check('importing libs.js in a place with no page touched nothing (no document here, and no throw)', () => {
  assert.equal(typeof globalThis.document, 'undefined');
  assert.equal(typeof loadPdfLibs, 'function');
});

/* The files in app/ that may import shell/libs.js. The Print and File screens are added as they are
   written; Roster, Assignments, the header and shell.js never are. */
const IMPORTERS = ['spike/pdf-check/pdf-check.js',
  /* WO-3.9: the Print screen's export, which hands pdf-lib to the adapter to count pages and check Letter. */
  'shell/print-export.js',
  /* WO-3.12: the Print step, which builds the class PDF (pdf-lib, fontkit, the fonts) and reads it back (pdf.js, jsQR). */
  'shell/print-confirm.js',
  /* WO-4.7: the File screen, which reads a scan (pdf.js, jsQR) with core/pdf/read-scan.js. */
  'shell/file.js',
  /* WO-5.2: File N confirmed sections, which copies each section's pages out of the scan (pdf-lib). */
  'shell/file-send.js'];

function appFiles(dir = APP, acc = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) { if (e !== 'vendor') appFiles(p, acc); }
    else if (/\.(?:m?js|html)$/.test(e)) acc.push(p);
  }
  return acc;
}
const relApp = (p) => relative(APP, p).split(sep).join('/');
const stripComments = (src) => src.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');

check('only the listed files import shell/libs.js, and none of them with import()', () => {
  const LIBS = join(APP, 'shell', 'libs.js');
  const importers = new Set();
  const dynamic = [];
  for (const f of appFiles()) {
    const src = stripComments(readFileSync(f, 'utf8'));
    // import … from '…', export … from '…', import '…', and an HTML <script src="…">
    for (const m of src.matchAll(/(?:\bfrom\s*|\bimport\s+|\bsrc\s*=\s*)(['"])([^'"]+)\1/g))
      if (resolve(dirname(f), m[2]) === LIBS) importers.add(relApp(f));
    for (const m of src.matchAll(/\bimport\s*\(\s*(['"`])([^'"`]+)\1/g))
      if (resolve(dirname(f), m[2]) === LIBS) dynamic.push(relApp(f));
  }
  assert.deepEqual(dynamic, [], "imported with import(): sw.js's skipWaiting needs every dynamic import's path to carry a version");
  assert.deepEqual([...importers].sort(), [...IMPORTERS].sort());
});

check('nothing in app/ but shell/libs.js, sw.js\'s precache list and the spike pages names a vendored file', () => {
  const naming = appFiles()
    .map(relApp)
    .filter((r) => !r.startsWith('spike/') && r !== 'shell/libs.js' && r !== 'sw.js')
    .filter((r) => /vendor\//.test(stripComments(readFileSync(join(APP, r), 'utf8'))));
  assert.deepEqual(naming, []);
});

/* ── 4. one set of files ───────────────────────────────────────────────────────────────────── */

check('every VENDORED file exists, is checksummed in docs/libraries.md and is on sw.js\'s SHELL', () => {
  const sums = readFileSync(join(REPO, 'docs', 'libraries.md'), 'utf8');
  const sw = readFileSync(join(APP, 'sw.js'), 'utf8');
  for (const file of Object.values(VENDORED)) {
    assert.ok(existsSync(join(APP, 'vendor', file)), `${file} is not in app/vendor/`);
    assert.match(sums, new RegExp(`^[0-9a-f]{64}  ${file.replace(/\./g, '\\.')}$`, 'm'), `${file} has no checksum line`);
    assert.ok(sw.includes(`'./vendor/${file}'`), `${file} is not on SHELL`);
  }
});

check('libs.js\'s one import() is pdf.js, by the path VENDORED names', () => {
  const src = stripComments(readFileSync(join(APP, 'shell', 'libs.js'), 'utf8'));
  const dynamic = [...src.matchAll(/\bimport\s*\(\s*(['"])([^'"]+)\1\s*\)/g)].map((m) => m[2]);
  assert.deepEqual(dynamic, [`../vendor/${VENDORED.pdfjs}`]);
});

for (const line of await Promise.all(pending)) console.log(line);
if (failures) { console.log(`${failures} failed`); process.exitCode = 1; }
else console.log('\nall passed');
