/* The Print screen's export (WO-3.9), held without a browser: app/shell/print-export.js through
   app/shell/print.js, on a stand-in page, with the adapter and the snapshot store stood in for (their own
   calls are tools/tests/export-tab.test.mjs's).

   WHAT A GREEN HERE DOES NOT MEAN. No real Doc is exported and nothing reaches Drive: that is TESTING.md
   § WO-3.9's hand-run lines. What this proves is the screen around the call: the export starts when a tab
   is chosen (or by itself for a one-tab Doc), says it takes a few seconds, then shows the page count and
   that a copy is kept once printing is confirmed; a nested tab says the PDF holds its parents' text too; a
   failure says why with Try again; an export overtaken by another is dropped; the session's token is used
   and a 401 drops it; nothing is written to the year document; and (WO-3.12) NOTHING IS UPLOADED: the
   snapshot is kept on I printed it (print-confirm.js, tools/tests/print-record.test.mjs), so the stand-in
   snapshot store below must never be called.

   No real token: 'not-a-real-token'. Every name below is fictional.

   Run:  node tools/tests/print-export.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP = join(REPO, 'app');
const read = (r) => readFileSync(join(APP, r), 'utf8');
const FIXTURE = JSON.parse(readFileSync(join(REPO, 'data', 'samples', 'docs-tabs-nested.json'), 'utf8'));
const code = (src) => src
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
const TOKEN = 'not-a-real-token';

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

/* ── the stand-in page (print-tabs.test.mjs's) ─────────────────────────────────────────────── */

class FakeElement {
  constructor(tag, id) {
    this.tagName = tag; this.id = id || ''; this.ownText = ''; this.title = '';
    this.children = []; this.attrs = {};
    this.classes = new Set();
    const self = this;
    this.classList = {
      add: (c) => self.classes.add(c), remove: (c) => self.classes.delete(c),
      contains: (c) => self.classes.has(c),
      toggle: (c, on) => { const want = on === undefined ? !self.classes.has(c) : !!on; if (want) self.classes.add(c); else self.classes.delete(c); return want; },
    };
  }
  get textContent() { return this.ownText + this.children.map((k) => k.textContent).join(''); }
  set textContent(v) { this.ownText = String(v); this.children = []; }
  get className() { return [...this.classes].join(' '); }
  set className(v) { this.classes = new Set(String(v).split(/\s+/).filter(Boolean)); }
  append(...kids) { for (const k of kids) this.children.push(k); }
  focus() { document.activeElement = this; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  removeAttribute(k) { delete this.attrs[k]; }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  all() { return this.children.flatMap((k) => [k, ...k.all()]); }
}

const IDS = ['printDocName', 'printDocSub', 'printDocBtn', 'printDocNote', 'printTabStep', 'printTabStatus',
  'printTabList', 'printTabNote', 'printExport', 'printExportStatus', 'printExportNested', 'printExportNote',
  'printAreasFootprint', 'printAreasName', 'srLive'];
const els = {};
for (const id of IDS) els[id] = new FakeElement(id === 'printExportStatus' ? 'p' : 'div', id);
for (const id of ['printDocNote', 'printTabStep', 'printTabList', 'printTabNote', 'printExport', 'printExportNested', 'printExportNote',
  'printAreasFootprint', 'printAreasName'])
  els[id].classList.add('hidden');

globalThis.location = { hostname: 'localhost' };
globalThis.window = {};
globalThis.document = {
  activeElement: null,
  body: new FakeElement('body'),
  getElementById: (id) => els[id] || null,
  createElement: (tag) => new FakeElement(tag),
  querySelector: () => null,
  addEventListener: () => {},
  head: { appendChild: () => {} },
};
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true, writable: true });
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...rest) => { const t = realSetTimeout(fn, ms, ...rest); t.unref(); return t; };
const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => realSetTimeout(r, 0)); };
const spoken = async () => { await new Promise((r) => realSetTimeout(r, 40)); return els.srLive.textContent; };

const tabsAdapter = await import('../../app/google/list-tabs.js');
const print = await import('../../app/shell/print.js');
const pe = await import('../../app/shell/print-export.js');

/* A year with two classes: a store with getDoc() and NO update(), so a write on this path would throw. */
const doc = {
  docId: 'export-test-doc', year: '2026-2027', rev: 7,
  classes: [{ id: 'c_a', name: 'Block A', archived: false, roster: ['S1'] }, { id: 'c_b', name: 'Block B', archived: false, roster: ['S2'] }],
  students: [{ id: 'S1', idFrom: 'random', first: 'Avery', last: 'Example' }, { id: 'S2', idFrom: 'random', first: 'Bo', last: 'Sample' }],
};
const store = { getDoc: () => doc };
const year = JSON.stringify(doc);

const reply = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const listFrom = (fixture) => async (docId, opts) => tabsAdapter.listTabs(docId, { token: opts.token, fetch: async () => reply(200, fixture) });

const PDF = new TextEncoder().encode('%PDF-1.7 stand-in');
/* Each export's bytes differ, as Google's do. */
let made = 0;
const pdfBytes = () => new TextEncoder().encode('%PDF-1.7 stand-in ' + (++made));

/* checkStampAreas()'s answer for a page 1 with nothing in either box (WO-3.10). */
const CLEAR_AREAS = { page: 1, dpi: 150, nameBlock: { clear: true, pixels: 0, box: null }, footprint: { clear: true, pixels: 0, box: null } };

/* A stand-in export and store, counting their calls. `answer` is what the export answers; `gate`, when
   given, holds it until released. */
function stand(more = {}) {
  const calls = { export: [], put: [], libs: 0, refused: 0, areas: [] };
  const deps = {
    token: TOKEN,
    loadLibs: async () => { calls.libs++; return { PDFLib: { PDFDocument: {} } }; },
    exportTabPdf: async (docId, tabId, opts) => {
      calls.export.push({ docId, tabId, token: opts.token, tabs: opts.tabs });
      if (more.gate) await more.gate;
      return more.answer || { ok: true, bytes: more.bytes || pdfBytes(), pages: 3, parents: [], resources: 'separate', copyDeleted: true, swept: 0 };
    },
    snapshots: {
      put: async (bytes, meta) => { calls.put.push({ bytes, meta }); return more.put || { ok: true, ref: 'fakeSnapshot' + calls.put.length, sha256: 'ab'.repeat(32) }; },
      get: async () => ({ ok: false, reason: 'not_found' }),
    },
    refused: () => { calls.refused++; },
    /* WO-3.10: page 1's stamp areas, clear unless the test says otherwise. */
    checkStampAreas: async (libs, bytes) => { calls.areas.push(bytes); if (more.areas instanceof Error) throw more.areas; return more.areas || CLEAR_AREAS; },
    ...(more.deps || {}),
  };
  return { calls, deps };
}

/* Picks a Doc for a class, its tabs answered from `fixture`, and lets the read land. */
async function pick(classId, docOf, fixture, exportDeps) {
  print.showPromptPick({ ok: true, doc: docOf }, store, classId, els.printDocBtn,
    { token: TOKEN, listTabs: listFrom(fixture), refused: () => {}, export: exportDeps });
  await settle();
}

const calloutText = (el) => el.children.filter((k) => k.tagName === 'p').map((k) => k.textContent).join(' ');
const retryButton = () => els.printExportNote.all().find((k) => k.tagName === 'button');

/* ── 1. the export, on the screen ──────────────────────────────────────────────────────────── */

await check('a Doc of several tabs: nothing is exported until a tab is chosen, and the export\'s part is hidden', async () => {
  const s = stand();
  print.paintPrint(store, 'c_a');
  await pick('c_a', { id: 'fakeDocMulti', name: 'Sample Essay Prompt' }, FIXTURE, s.deps);
  assert.equal(s.calls.export.length, 0);
  assert.ok(els.printExport.classList.contains('hidden'));
});

await check('choosing a tab starts the export at once: the line says it takes a few seconds, aria-busy; then the page count and where it is kept', async () => {
  let release;
  const s = stand({ gate: new Promise((r) => { release = r; }), bytes: PDF });
  assert.equal(print.choosePromptTab(store, 'c_a', 't.c', s.deps), true);
  await settle();
  assert.ok(!els.printExport.classList.contains('hidden'));
  assert.equal(els.printExport.getAttribute('aria-busy'), 'true');
  assert.equal(els.printExportStatus.textContent, 'Making a PDF of “Version C (pageless)”. This takes a few seconds.');
  assert.deepEqual(s.calls.export.map((c) => [c.docId, c.tabId, c.token]), [['fakeDocMulti', 't.c', TOKEN]]);
  assert.equal(s.calls.export[0].tabs.length, 7, 'the tab list is handed on, for a copy whose ids differ');
  release();
  await settle();
  assert.equal(els.printExport.getAttribute('aria-busy'), 'false');
  assert.equal(els.printExportStatus.textContent,
    'PDF ready: 3 pages. When you confirm the sheets were printed, a copy is kept in “Portfolios — print snapshots” in your '
    + 'Google Drive, so a reprint is this exact PDF.');
  assert.equal(await spoken(), 'PDF ready: 3 pages.');
  assert.equal(els.printExport.getAttribute('data-resources'), 'separate');
  assert.ok(els.printExportNote.classList.contains('hidden'));
  assert.ok(els.printExportNested.classList.contains('hidden'), 'a top-level tab has no nested note');
  assert.equal(s.calls.put.length, 0, 'WO-3.12: nothing is uploaded at export');
  const kept = print.chosenPromptSnapshot(store, 'c_a');
  assert.deepEqual({ ...kept, bytes: kept.bytes === PDF },
    { docId: 'fakeDocMulti', tabId: 't.c', title: 'Version C (pageless)', bytes: true, pages: 3,
      sha256: '82a42d4083abee5afd0a8c5dbef6106c980983bb472342cde75675f84e262423',
      name: 'Sample Essay Prompt — Version C (pageless).pdf', stampAreas: { verdict: 'clear', areas: CLEAR_AREAS } });
  assert.ok(!('ref' in kept), 'no snapshot ref until I printed it keeps one');
});

await check('one page is "1 page"', () => {
  assert.match(pe.exportStatusWords({ status: 'ready', result: { pages: 1 } }), /^PDF ready: 1 page\./);
});

await check('the same tab again exports nothing more; another tab exports afresh', async () => {
  const s = stand();
  print.choosePromptTab(store, 'c_a', 't.c', s.deps);
  await settle();
  assert.equal(s.calls.export.length, 0);
  print.choosePromptTab(store, 'c_a', 't.0', s.deps);
  await settle();
  assert.equal(s.calls.export.length, 1);
  assert.equal(print.chosenPromptSnapshot(store, 'c_a').tabId, 't.0');
});

await check('a nested tab: a callout says the PDF holds its parents\' own text too, and how to print it alone', async () => {
  const s = stand({ answer: { ok: true, bytes: pdfBytes(), pages: 4, parents: ['t.0', 't.a1'], resources: 'shared', copyDeleted: true } });
  print.choosePromptTab(store, 'c_a', 't.a1x', s.deps);
  assert.ok(!els.printExportNested.classList.contains('hidden'), 'said while it exports, too');
  await settle();
  const said = calloutText(els.printExportNested);
  assert.equal(said, '“Version A – extended time, large print” is inside “Version A – extended time”. Google cannot take a tab '
    + 'out of a Doc without the tabs it is inside, so the PDF starts with the text of “Version A”, then “Version A – '
    + 'extended time”, then this tab’s. To print this tab alone, move it out of “Version A – extended time” in the Doc, '
    + 'then tap Change… and choose the Doc again.');
  assert.equal(els.printExport.getAttribute('data-resources'), 'shared');
  assert.deepEqual(pe.parentTitles(tabsAdapter.flattenTabs(FIXTURE), 't.c1'), ['Version C (pageless)']);
  assert.deepEqual(pe.parentTitles(tabsAdapter.flattenTabs(FIXTURE), 't.b'), []);
});

await check('an export overtaken by another tab is dropped when it lands, and never kept', async () => {
  let release;
  const slow = stand({ gate: new Promise((r) => { release = r; }) });
  print.choosePromptTab(store, 'c_a', 't.0', slow.deps);
  await settle();
  const fast = stand();
  print.choosePromptTab(store, 'c_a', 't.c1', fast.deps);
  await settle();
  release();
  await settle();
  assert.equal(slow.calls.put.length + fast.calls.put.length, 0, 'neither is uploaded (WO-3.12)');
  assert.equal(print.chosenPromptSnapshot(store, 'c_a').tabId, 't.c1');
});

await check('a one-tab Doc exports by itself as soon as its tab is read; picking it again exports afresh (it may have been edited)', async () => {
  const one = { tabs: [JSON.parse(JSON.stringify(FIXTURE.tabs[0]))] };
  delete one.tabs[0].childTabs;
  const s = stand();
  await pick('c_b', { id: 'fakeDocOne', name: 'One-tab prompt' }, one, s.deps);
  assert.deepEqual(s.calls.export.map((c) => c.tabId), ['t.0']);
  assert.equal(print.chosenPromptSnapshot(store, 'c_b').docId, 'fakeDocOne');
  await pick('c_b', { id: 'fakeDocOne', name: 'One-tab prompt' }, one, s.deps);
  assert.equal(s.calls.export.length, 2);
});

/* ── 2. failures ───────────────────────────────────────────────────────────────────────────── */

await check('a body that is not a PDF: the callout says so, with Try again; nothing is kept', async () => {
  const s = stand({ answer: { ok: false, reason: 'export_not_pdf', step: 'export', copyDeleted: true } });
  print.choosePromptTab(store, 'c_a', 't.0', s.deps);
  await settle();
  assert.ok(!els.printExportNote.classList.contains('hidden'));
  assert.equal(calloutText(els.printExportNote), 'Google sent back something that is not a PDF, so nothing was kept. Tap Try again.');
  assert.ok(els.printExportStatus.classList.contains('hidden'));
  assert.equal(s.calls.put.length, 0);
  assert.equal(print.chosenPromptSnapshot(store, 'c_a'), null);
  const btn = retryButton();
  assert.equal(btn.textContent, 'Try again');
  assert.equal(btn.getAttribute('data-print-export-retry'), '');
  assert.ok(btn.classes.has('class-action-btn'));
});

await check('Try again asks for the token first, runs the export again, and moves focus to the line while it runs', async () => {
  const s = stand();
  let asked = 0;
  document.activeElement = null;
  const run = print.retryPromptExport(store, 'c_a', { ...s.deps, ensure: () => { asked++; return { ok: true, token: 'a-fresh-stand-in' }; } });
  assert.equal(asked, 1, 'ensure() is called before any await');
  await run;
  assert.equal(s.calls.export[0].token, 'a-fresh-stand-in');
  assert.equal(document.activeElement, els.printExportStatus);
  assert.match(els.printExportStatus.textContent, /^PDF ready: 3 pages\./);
  assert.ok(els.printExportNote.classList.contains('hidden'));
});

await check('a 401 drops the session (refused()); no token at all is said at once, and neither the libraries nor Google is asked', async () => {
  const s = stand({ answer: { ok: false, reason: 'token_refused', step: 'sweep', status: 401 } });
  print.choosePromptTab(store, 'c_a', 't.c', s.deps);
  await settle();
  assert.equal(s.calls.refused, 1);
  assert.match(calloutText(els.printExportNote), /Google turned down the sign-in/);
  const none = stand({ deps: { token: null } });
  print.choosePromptTab(store, 'c_a', 't.0', none.deps);
  await settle();
  assert.equal(none.calls.libs, 0);
  assert.equal(none.calls.export.length, 0);
  assert.match(calloutText(els.printExportNote), /sign-in has run out\. Tap Try again\./);
});

await check('WO-3.12: choosing a tab and letting the export finish uploads nothing: print-export.js has no snapshot store at all', async () => {
  const s = stand({ put: { ok: false, reason: 'google_error', step: 'upload', status: 500 } });
  print.choosePromptTab(store, 'c_a', 't.c', s.deps);
  await settle();
  assert.equal(s.calls.put.length, 0);
  assert.match(els.printExportStatus.textContent, /^PDF ready: 3 pages. When you confirm/);
  const src = code(read('shell/print-export.js'));
  assert.ok(!/createSnapshots|\.put\(|keptBySha/.test(src), 'no put, no store, no page-only map');
});

await check('each refusal is said in words ending on what to tap', () => {
  const w = (r) => pe.exportFailWords({ ok: false, ...r });
  assert.match(w({ reason: 'not_letter', page: 2, width: 595.2756, height: 841.8898, rotation: 0 }), /on A4 \(page 2\).*File → Page setup.*Try again\.$/);
  assert.match(w({ reason: 'not_letter', page: 1, width: 612, height: 792, rotation: 90 }), /pages turned sideways/);
  assert.match(w({ reason: 'not_found', step: 'copy' }), /shared drive.*Tap Change…/);
  assert.match(w({ reason: 'no_access', step: 'copy' }), /would not let Portfolios copy this Doc/);
  assert.match(w({ reason: 'network' }), /could not be reached.*Try again/);
  assert.match(w({ reason: 'tab_not_found' }), /Tap Change…/);
  assert.match(w({ reason: 'libraries' }), /Reload the page/);
  assert.match(w({ reason: 'google_error', step: 'export' }), /Tap Try again\.$/);
  assert.equal(pe.exportFailWords({ ok: true }), null);
});

await check('a copy that would not delete is said, and when it goes', () => {
  assert.match(pe.exportStatusWords({ status: 'ready', result: { pages: 2, copyDeleted: false } }),
    /A temporary copy of the Doc could not be deleted just now; it is deleted the next time a PDF is made\.$/);
});

await check('nothing was written: the year is as it was, rev unchanged (the store here has no update())', () => {
  assert.equal(JSON.stringify(doc), year);
});

/* ── 3. read from the code and the markup ──────────────────────────────────────────────────── */

const imports = (s) => [...code(s).matchAll(/\bimport\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]/g)].map((m) => m[1] || m[2]);

await check('print-export.js reaches Google only through the adapter, and touches no store, storage or address', () => {
  assert.deepEqual(imports(read('shell/print-export.js')), ['../google/export-tab.js', '../google/snapshots.js', './libs.js',
    './auth.js', './google-config.js', './print-tabs.js', './live-region.js', '../core/pdf/stamp-areas.js', './print-stamp-areas.js']);
  const src = code(read('shell/print-export.js'));
  for (const api of ['update', 'localStorage', 'sessionStorage', 'indexedDB', 'caches', 'fetch', 'setPref', 'location', 'history'])
    assert.ok(!new RegExp(`\\b${api}\\b`).test(src), api);
});

await check('the adapter files import no shell, and touch no storage or DOM', () => {
  for (const f of ['google/export-tab.js', 'google/snapshots.js', 'google/request.js']) {
    for (const i of imports(read(f))) assert.ok(!i.includes('shell/'), f + ' imports ' + i);
    const src = code(read(f));
    for (const api of ['document', 'window', 'localStorage', 'sessionStorage', 'indexedDB', 'location', 'history'])
      assert.ok(!new RegExp(`\\b${api}\\b`).test(src), f + ': ' + api);
  }
});

await check('the markup: the export\'s part inside the tab step, after its callout, hidden; its line focusable; two callouts', () => {
  const html = read('index.html').replace(/<!--[\s\S]*?-->/g, '');
  const step = html.slice(html.indexOf('id="printTabStep"'), html.indexOf('id="printAssignStep"'));
  assert.ok(step.indexOf('id="printTabNote"') < step.indexOf('id="printExport"'));
  assert.match(step, /<div class="print-export hidden" id="printExport" aria-busy="false">/);
  assert.match(step, /<p class="pf-tab-status" id="printExportStatus" tabindex="-1"><\/p>/);
  assert.match(step, /<div class="pf-callout pf-callout-caution hidden" id="printExportNested"><\/div>/);
  assert.match(step, /<div class="pf-callout pf-callout-caution hidden" id="printExportNote"><\/div>/);
});

await check('shell.js routes Try again straight from the click listener; it is not a year-document write', async () => {
  const src = code(read('shell/shell.js'));
  assert.match(src, /if \(target\.closest\('\[data-print-export-retry\]'\)\) \{ retryPromptExport\(store, current\(\)\.classId\); return; \}/);
  const { WRITE_CONTROLS } = await import('../../app/shell/edit-strip.js');
  assert.ok(!WRITE_CONTROLS.includes('data-print-export-retry'));
});

await check('the coarse block: Try again is a .class-action-btn (44px there), and .pf-callout and .pf-tab-status read at 13px', () => {
  const css = read('shell/shell.css');
  const coarse = css.slice(css.indexOf('@media (pointer: coarse)'), css.indexOf('@media (max-width: 1024px)'));
  assert.match(coarse, /\.class-action-btn \{ min-height: 44px;/);
  assert.match(coarse, /\.pf-callout, \.modal-body \.pf-callout p \{ font-size: 13px; \}/);
  assert.match(coarse, /\.pf-tab-status, \.print-tab-list \.row-sub \{ font-size: 13px; \}/);
});

await check('the service worker caches the four new files', () => {
  const sw = read('sw.js');
  const shell = sw.slice(sw.indexOf('const SHELL = ['), sw.indexOf('];', sw.indexOf('const SHELL = [')));
  for (const f of ['./shell/print-export.js', './google/request.js', './google/export-tab.js', './google/snapshots.js'])
    assert.ok(shell.includes(`'${f}'`), f);
});

/* ── 4. WO-3.10: page 1's stamp areas, after the export ───────────────────────────────────── */

const inked = (box) => ({ clear: false, pixels: 120, box });
const NAME_LINE = { ...CLEAR_AREAS, nameBlock: inked({ left: 0.5, right: 2.4, top: 0.55, bottom: 0.7 }) };
const CORNER_IMAGE = { ...CLEAR_AREAS, footprint: inked({ left: 7.3, right: 8.2, top: 0.2, bottom: 1.0 }) };
const BOTH = { ...NAME_LINE, footprint: CORNER_IMAGE.footprint };

/* A fresh export of the multi-tab Doc's tab t.c for class c_a, its stamp areas answered by `areas`. */
let areasDocs = 0;
async function exportWith(areas) {
  const s = stand({ areas });
  /* A Doc not picked before, so no tab is kept from it and nothing exports until t.c is chosen. */
  await pick('c_a', { id: 'fakeDocAreas' + (++areasDocs), name: 'Sample Essay Prompt' }, FIXTURE, s.deps);
  print.choosePromptTab(store, 'c_a', 't.c', s.deps);
  await settle();
  return s;
}
const hidden = (el) => el.classList.contains('hidden');
const glyphOf = (el) => (el.children.find((k) => k.className === 'pf-callout-glyph') || {}).textContent;

await check('WO-3.10: a clean page 1 shows neither callout; the check ran once, on the exported bytes', async () => {
  const s = await exportWith(CLEAR_AREAS);
  assert.equal(s.calls.areas.length, 1);
  assert.equal(s.calls.areas[0], print.chosenPromptSnapshot(store, 'c_a').bytes, 'the bytes checked are the bytes handed on');
  assert.ok(hidden(els.printAreasFootprint) && hidden(els.printAreasName));
  assert.equal(print.chosenPromptSnapshot(store, 'c_a').stampAreas.verdict, 'clear');
  assert.equal(await spoken(), 'PDF ready: 3 pages.');
});

await check('WO-3.10: a "Name:" line warns in a caution callout (⚠) and allows printing (verdict warn)', async () => {
  await exportWith(NAME_LINE);
  assert.ok(hidden(els.printAreasFootprint));
  assert.ok(!hidden(els.printAreasName));
  assert.equal(glyphOf(els.printAreasName), '⚠');
  const said = calloutText(els.printAreasName);
  assert.match(said, /top left/);
  assert.match(said, /The name will print on top of it\. You can still print\./);
  assert.equal(print.chosenPromptSnapshot(store, 'c_a').stampAreas.verdict, 'warn');
  assert.equal(await spoken(), 'PDF ready: 3 pages. Page 1 already has something where the name is printed. You can still print.');
});

await check('WO-3.10: something in the top-right corner blocks in a danger callout (✕) naming the corner (verdict block)', async () => {
  await exportWith(CORNER_IMAGE);
  assert.ok(!hidden(els.printAreasFootprint));
  assert.ok(hidden(els.printAreasName));
  assert.equal(glyphOf(els.printAreasFootprint), '✕');
  const said = calloutText(els.printAreasFootprint);
  assert.match(said, /top-right corner/);
  assert.match(said, /cover sheets cannot be printed from this tab/);
  assert.match(said, /Empty that corner in the Doc/);
  assert.match(said, /tap Change… and choose the Doc again\.$/);
  assert.equal(print.chosenPromptSnapshot(store, 'c_a').stampAreas.verdict, 'block');
  assert.match(await spoken(), /top-right corner is not empty, so cover sheets cannot be printed/);
});

await check('WO-3.10: both at once show both callouts, and the corner still blocks', async () => {
  await exportWith(BOTH);
  assert.ok(!hidden(els.printAreasFootprint) && !hidden(els.printAreasName));
  assert.equal(print.chosenPromptSnapshot(store, 'c_a').stampAreas.verdict, 'block');
});

await check('WO-3.10: a check that throws is said in a caution callout and does not block (verdict unchecked); the PDF is still handed on', async () => {
  const s = await exportWith(new Error('render failed'));
  assert.equal(s.calls.put.length, 0);
  assert.ok(print.chosenPromptSnapshot(store, 'c_a'));
  assert.ok(hidden(els.printAreasFootprint));
  assert.match(calloutText(els.printAreasName), /could not check/);
  const kept = print.chosenPromptSnapshot(store, 'c_a');
  assert.deepEqual(kept.stampAreas, { verdict: 'unchecked', areas: null });
});

await check('WO-3.10: while the export runs, and after a refusal, neither callout shows', async () => {
  let release;
  const s = stand({ gate: new Promise((r) => { release = r; }), areas: CORNER_IMAGE });
  await pick('c_a', { id: 'fakeDocAreasGate', name: 'Sample Essay Prompt' }, FIXTURE, s.deps);
  print.choosePromptTab(store, 'c_a', 't.c', s.deps);
  await settle();
  assert.ok(hidden(els.printAreasFootprint) && hidden(els.printAreasName));
  release();
  await settle();
  assert.ok(!hidden(els.printAreasFootprint));
  const r = stand({ answer: { ok: false, reason: 'export_not_pdf', step: 'export' } });
  await pick('c_a', { id: 'fakeDocAreasRefused', name: 'Sample Essay Prompt' }, FIXTURE, r.deps);
  print.choosePromptTab(store, 'c_a', 't.c', r.deps);
  await settle();
  assert.equal(r.calls.areas.length, 0, 'nothing to check');
  assert.ok(hidden(els.printAreasFootprint) && hidden(els.printAreasName));
});

await check('WO-3.10: the markup: the two callouts in the export\'s part, after its note, hidden; danger first', () => {
  const html = read('index.html').replace(/<!--[\s\S]*?-->/g, '');
  const box = html.slice(html.indexOf('id="printExport"'), html.indexOf('id="printAssignStep"'));
  assert.match(box, /<div class="pf-callout pf-callout-danger hidden" id="printAreasFootprint"><\/div>/);
  assert.match(box, /<div class="pf-callout pf-callout-caution hidden" id="printAreasName"><\/div>/);
  assert.ok(box.indexOf('id="printExportNote"') < box.indexOf('id="printAreasFootprint"'));
  assert.ok(box.indexOf('id="printAreasFootprint"') < box.indexOf('id="printAreasName"'));
});

await check('WO-3.10: print-stamp-areas.js runs nothing and keeps nothing: it imports only the core\'s verdict', () => {
  assert.deepEqual(imports(read('shell/print-stamp-areas.js')), ['../core/pdf/stamp-areas.js']);
  const src = code(read('shell/print-stamp-areas.js'));
  for (const api of ['checkStampAreas', 'loadPdfLibs', 'localStorage', 'sessionStorage', 'indexedDB', 'fetch', 'location'])
    assert.ok(!new RegExp(`\\b${api}\\b`).test(src), api);
});

await check('WO-3.10: the service worker caches the two new files', () => {
  const sw = read('sw.js');
  const shell = sw.slice(sw.indexOf('const SHELL = ['), sw.indexOf('];', sw.indexOf('const SHELL = [')));
  for (const f of ['./shell/print-stamp-areas.js', './core/pdf/stamp-areas.js']) assert.ok(shell.includes(`'${f}'`), f);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
