/* The seam check refuses what it should and passes what it should (WO-1.2).

   The four fixture trees under fixtures/ are the named cases; the rest are written to a temporary
   folder, checked and removed, so nothing planted is ever left in the real app/core/.

   Run:  node tools/tests/check-core.test.mjs */
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkCore } from '../check-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => join(HERE, 'fixtures', name, 'app', 'core');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};
const only = (refusals) => {
  assert.equal(refusals.length, 1, `expected one refusal, got ${refusals.length}: ` +
    refusals.map((r) => `${r.file}:${r.line} ${r.message}`).join(' | '));
  return refusals[0];
};

/* ── The named fixtures ──────────────────────────────────────────────────────────────────── */

check('a clean core passes: relative imports, libs handed in, fetch only in app/google/', () => {
  const r = checkCore(fixture('clean'));
  assert.equal(r.files, 3);
  assert.deepEqual(r.refusals, []);
});

check('a core file importing from app/shell/ is refused, by file and line', () => {
  const r = only(checkCore(fixture('imports-shell')).refusals);
  assert.ok(r.file.endsWith('imports-shell/app/core/logic/imports-shell.js'), r.file);
  assert.equal(r.line, 4);
  assert.match(r.message, /shell\/screen\.js/);
});

check('fetch( in core/logic/ is refused; the same call in app/google/ is not read', () => {
  const r = only(checkCore(fixture('fetch-in-logic')).refusals);
  assert.ok(r.file.endsWith('fetch-in-logic/app/core/logic/uses-fetch.js'), r.file);
  assert.equal(r.line, 4);
  assert.match(r.message, /^fetch:/);
});

check('PDFLib. read as a global in core/pdf/ is refused; libs.PDFLib on the line above is not', () => {
  const r = only(checkCore(fixture('pdflib-global')).refusals);
  assert.ok(r.file.endsWith('pdflib-global/app/core/pdf/reads-global.js'), r.file);
  assert.equal(r.line, 5);
  assert.match(r.message, /^PDFLib:/);
});

/* ── Everything else, in a temporary tree ───────────────────────────────────────────────── */

const tmp = mkdtempSync(join(tmpdir(), 'portfolios-seam-'));
let n = 0;
/* Writes one file at core/<rel> in a fresh tree and returns that tree's refusals. */
const run = (rel, body) => {
  const core = join(tmp, String(++n), 'app', 'core');
  mkdirSync(join(core, 'logic'), { recursive: true });
  mkdirSync(join(core, 'pdf'), { recursive: true });
  writeFileSync(join(core, 'logic', 'helper.js'), 'export const h = 1;\n');
  mkdirSync(dirname(join(core, rel)), { recursive: true });
  writeFileSync(join(core, rel), body);
  return checkCore(core).refusals;
};
const refused = (label, rel, body, pattern) => check(label, () => {
  const r = run(rel, body);
  assert.ok(r.length >= 1, 'nothing was refused');
  if (pattern) assert.ok(r.some((x) => pattern.test(x.message)), r.map((x) => x.message).join(' | '));
});
const passes = (label, rel, body) => check(label, () => {
  const r = run(rel, body);
  assert.deepEqual(r.map((x) => `${x.line} ${x.message}`), []);
});

try {
  // Imports
  refused('a bare specifier is refused', 'logic/a.js', "import x from 'pdf-lib';\n", /not relative/);
  refused('an absolute path is refused', 'logic/a.js', "import x from '/vendor/x.js';\n", /not relative/);
  refused('a URL is refused', 'logic/a.js', "import x from 'https://example.com/x.js';\n", /not relative/);
  refused('a path into app/vendor/ is refused', 'pdf/a.js',
    "import * as pdfjs from '../../vendor/pdfjs-6.5.438/pdf.mjs';\n", /leaves/);
  refused('a path into app/google/ is refused', 'logic/a.js', "import { up } from '../../google/drive.js';\n", /leaves/);
  refused('a multi-line import is refused', 'logic/a.js',
    "import {\n  a,\n  b,\n} from '../../shell/x.js';\n", /leaves/);
  refused('export ... from outside is refused', 'logic/a.js', "export { a } from '../../shell/x.js';\n", /leaves/);
  refused('a side-effect import from outside is refused', 'logic/a.js', "import '../../shell/x.js';\n", /leaves/);
  refused('a dynamic import from outside is refused', 'logic/a.js',
    "export const f = () => import('../../shell/x.js');\n", /leaves/);
  refused('a computed dynamic import is refused', 'logic/a.js',
    'export const f = (p) => import(p);\n', /computed/);
  refused('require( is refused', 'logic/a.js', "const x = require('./helper.js');\n", /require/);
  passes('relative imports inside the core pass, from logic/ and from pdf/', 'pdf/a.js',
    "import { h } from '../logic/helper.js';\nexport const f = () => import('../logic/helper.js');\nexport const g = h;\n");
  // WO-1.17: computed and indirect ways to reach a file
  refused('a dynamic import of a template holding ${…} is refused, though it starts ./', 'logic/a.js',
    'export const f = (p) => import(`./${p}`);\n', /computed/);
  refused('new URL(…, import.meta.url) to app/shell/ is refused as an import, in core/pdf/ too', 'pdf/a.js',
    "export const u = new URL('../../shell/w.js', import.meta.url);\n", /leaves/);
  refused('new Worker(new URL(…shell…, import.meta.url)) is refused in core/logic/', 'logic/a.js',
    "export const w = () => new Worker(new URL('../../shell/w.js', import.meta.url));\n", /leaves/);
  refused('new URL(p, import.meta.url) with a computed path is refused', 'pdf/a.js',
    'export const u = (p) => new URL(p, import.meta.url);\n', /computed/);
  refused('import.meta.resolve to app/shell/ is refused as an import', 'pdf/a.js',
    "export const u = import.meta.resolve('../../shell/w.js');\n", /leaves/);
  refused('import.meta.resolve of a template holding ${…} is refused', 'pdf/a.js',
    'export const u = (p) => import.meta.resolve(`./${p}`);\n', /computed/);
  passes('new URL and import.meta.resolve to a file inside the core pass; a plain new URL is not read', 'pdf/a.js',
    "export const u = new URL('../logic/helper.js', import.meta.url);\n" +
    "export const v = import.meta.resolve('./a.js');\nexport const w = (s) => new URL(s, 'https://x/');\n");
  passes('an import named only in a comment passes', 'logic/a.js',
    "// import x from '../../shell/x.js';\n/* import '../../google/y.js' */\nexport const a = 1;\n");

  // logic/ is pure
  for (const name of ['document', 'window', 'localStorage', 'indexedDB', 'fetch', 'XMLHttpRequest'])
    refused(`${name} in core/logic/ is refused`, 'logic/a.js', `export const f = () => ${name};\n`,
      new RegExp(`^${name}:`));
  refused('globalThis.fetch in core/logic/ is refused', 'logic/a.js', 'export const f = () => globalThis.fetch;\n', /^fetch:/);
  refused('a shorthand { localStorage } is refused', 'logic/a.js', 'export const s = { localStorage };\n', /^localStorage:/);
  refused('a spread of a global is refused', 'logic/a.js', 'export const s = [...document.all];\n', /^document:/);
  refused('fetch inside a template interpolation is refused', 'logic/a.js',
    'export const s = `${fetch("x")}`;\n', /^fetch:/);
  refused("a file outside logic/ and pdf/ is held to logic/'s rules", 'misc/a.js', 'export const f = fetch;\n', /^fetch:/);
  passes('a property, an object key, a comment, a string and a regex pass in core/logic/', 'logic/a.js',
    "// fetch the roster\nexport const a = { fetch: 1, document: 2 };\nexport const b = (o) => o.fetch + o.window;\n" +
    "export const c = 'window.localStorage';\nexport const d = `fetch ${'x'}`;\nexport const e = /fetch'/;\n");
  // WO-1.17: the rest of the ways a page sends or stores, refused as bare names in core/logic/
  for (const name of ['navigator', 'sessionStorage', 'caches', 'WebSocket', 'EventSource', 'Worker',
    'SharedWorker', 'importScripts', 'location', 'open'])
    refused(`${name} in core/logic/ is refused`, 'logic/a.js', `export const f = () => ${name};\n`,
      new RegExp(`^${name}:`));
  refused('navigator.sendBeacon in core/logic/ is refused', 'logic/a.js',
    "export const f = (b) => navigator.sendBeacon('/x', b);\n", /^navigator:/);
  refused('new WebSocket in core/logic/ is refused', 'logic/a.js',
    "export const f = () => new WebSocket('wss://x');\n", /^WebSocket:/);
  refused('sessionStorage.setItem in core/logic/ is refused', 'logic/a.js',
    "export const f = (v) => sessionStorage.setItem('k', v);\n", /^sessionStorage:/);
  refused('self.open in core/logic/ is refused', 'logic/a.js', 'export const f = (u) => self.open(u);\n', /^open:/);
  refused('window?.location in core/logic/ is refused', 'logic/a.js', 'export const f = () => window?.location;\n', /^location:/);
  refused("globalThis['fetch'] is refused, in core/logic/", 'logic/a.js',
    "export const f = () => globalThis['fetch'];\n", /computed name/);
  refused('self[name] is refused, in core/pdf/ too', 'pdf/a.js', 'export const f = (n) => self[n];\n', /computed name/);
  refused('window?.[name] is refused', 'pdf/a.js', 'export const f = (n) => window?.[n];\n', /computed name/);
  passes('open and location as properties and keys pass in core/logic/ (dialog.open, doc.location)', 'logic/a.js',
    'export const a = (dialog, doc) => [dialog.open, doc.location, dialog?.open];\n' +
    "export const b = { open: true, location: 'Room 4' };\nexport const c = (o) => o.navigator + o.caches;\n" +
    'export const d = (x) => x[0] + x.self[0] + x.window[1];\n');
  check('a refusal names the right line', () => {
    const r = run('logic/a.js', 'export const a = 1;\n\n\nexport const b = indexedDB;\n');
    assert.equal(only(r).line, 4);
  });

  // core/pdf/ may touch a canvas but not read a library global
  passes('document, a canvas and libs.* pass in core/pdf/', 'pdf/a.js',
    "export const f = (libs) => { const c = document.createElement('canvas');\n" +
    '  return [c, libs.PDFLib.rgb, libs.fontkit, libs.pdfjs, libs.jsQR]; };\n');
  for (const name of ['PDFLib', 'fontkit', 'jsQR', 'pdfjsLib'])
    refused(`${name} read as a global in core/pdf/ is refused`, 'pdf/a.js',
      `export const f = () => ${name}.x;\n`, new RegExp(`^${name}:`));
  refused('window.PDFLib in core/pdf/ is refused', 'pdf/a.js', 'export const f = () => window.PDFLib;\n', /^PDFLib:/);
  refused('globalThis.jsQR in core/pdf/ is refused', 'pdf/a.js', 'export const f = () => globalThis.jsQR;\n', /^jsQR:/);
  refused('a library global in core/logic/ is refused too', 'logic/a.js', 'export const f = () => PDFLib;\n', /^PDFLib:/);
  refused('destructuring a library out of the handed object is refused (write libs.PDFLib)', 'pdf/a.js',
    'export const f = (libs) => { const { PDFLib } = libs; return PDFLib; };\n', /^PDFLib:/);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
