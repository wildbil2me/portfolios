/* Print, confirm, record (WO-3.12), held without a browser: the core's print record
   (app/core/logic/print-record.js), and the Print screen's last step (app/shell/print-confirm.js through
   app/shell/print.js) over a REAL store (store.js createStore() on an in-memory backend, as
   assignments.test.mjs's), so `rev` and every write are counted, not assumed, and a REAL snapshot store
   (google/snapshots.js) over the stand-in Drive (tools/tests/lib/fake-google.mjs), so every upload is
   counted too.

   The class PDF is built by the REAL core (core/pdf/class-pdf.js, the vendored pdf-lib and fonts), from a
   three-page Letter "export" made here, so the record's `pages` and `padded` come from buildClassPdf()
   itself. The preflight is stood in for: it renders, and rendering needs a canvas Node does not have
   (tools/tests/lib/vendored.mjs); the real one runs in the browser (TESTING.md § WO-3.12).

   WHAT A GREEN HERE DOES NOT MEAN. No real Doc, no real Drive, no printer. That is TESTING.md § WO-3.12's
   hand-run lines.

   No student data: the year is data/samples/portfolios-2026-2027-sample-backup.json (fictional), and every
   Doc id and name below is made up. No real token.

   Run:  node tools/tests/print-record.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadVendored } from './lib/vendored.mjs';
import { fakeGoogle, reply, TOKEN } from './lib/fake-google.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP = join(REPO, 'app');
const read = (r) => readFileSync(join(APP, r), 'utf8');
const sample = (name) => readFileSync(join(REPO, 'data', 'samples', name), 'utf8');
const code = (src) => src
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.stack || e.message}`); }
};

/* ── the stand-in page ──────────────────────────────────────────────────────────────────────── */

class FakeElement {
  constructor(tag, id) {
    this.tagName = tag; this.id = id || ''; this.ownText = ''; this.title = ''; this.value = '';
    this.children = []; this.attrs = {}; this.disabled = false; this.type = '';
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
  hasAttribute(k) { return k in this.attrs; }
  all() { return this.children.flatMap((k) => [k, ...k.all()]); }
  querySelectorAll() { return []; }
}

const IDS = ['printDocName', 'printDocSub', 'printDocBtn', 'printDocNote', 'printTabStep', 'printTabStatus',
  'printTabList', 'printTabNote', 'printExport', 'printExportStatus', 'printExportNested', 'printExportNote',
  'printAreasFootprint', 'printAreasName', 'printAssignStep', 'printAssignStatus', 'printAssignField',
  'printAssignTitle', 'printAssignHint', 'printAssignError', 'printAssignRenameBtn', 'printStudentsStep',
  'printStudentsStatus', 'printStudentsCounts', 'printStudentsPages', 'printStudentsList', 'printStudentsAsk',
  'printConfirmStep', 'printConfirmStatus', 'printMakeBtn', 'printOpenBtn', 'printDoneBtn', 'printConfirmProblem',
  'printConfirmNote', 'printConfirmDone', 'srLive'];
const els = {};
for (const id of IDS) els[id] = new FakeElement(/Btn$/.test(id) ? 'button' : id === 'printAssignTitle' ? 'input' : 'div', id);
for (const id of ['printDocNote', 'printTabStep', 'printTabList', 'printTabNote', 'printExport', 'printExportNested',
  'printExportNote', 'printAreasFootprint', 'printAreasName', 'printAssignStep', 'printAssignError', 'printAssignRenameBtn',
  'printStudentsAsk', 'printConfirmStep', 'printOpenBtn', 'printDoneBtn', 'printConfirmProblem', 'printConfirmNote',
  'printConfirmDone']) els[id].classList.add('hidden');

globalThis.location = { hostname: 'localhost' };
globalThis.window = { open: () => { throw new Error('the tests hand in deps.open'); } };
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
/* The timers above are unref'd (the live region's must not hold the process open), and pdf-lib waits on
   setTimeout while it stamps: with nothing else pending Node would exit mid-stamp. This holds it open until
   the last check. */
const keepAlive = setInterval(() => {}, 1000);
const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => realSetTimeout(r, 0)); };
const hidden = (el) => el.classList.contains('hidden');
const glyphOf = (el) => (el.children.find((k) => k.className === 'pf-callout-glyph') || {}).textContent;
const calloutText = (el) => el.all().filter((k) => k.tagName === 'p' || k.tagName === 'li').map((k) => k.textContent).join(' ');

const core = await import('../../app/core/logic/print-record.js');
const print = await import('../../app/shell/print.js');
const pc = await import('../../app/shell/print-confirm.js');
const { createSnapshots } = await import('../../app/google/snapshots.js');
const { createStore } = await import('../../app/shell/store.js');
const { parseBackup } = await import('../../app/shell/backup-file.js');
const { WRITE_CONTROLS } = await import('../../app/shell/edit-strip.js');
const { describeIdEdit, editStudentId, idsOnPaper } = await import('../../app/shell/roster-id-edit.js');
const { buildClassPdf } = await import('../../app/core/pdf/class-pdf.js');

const libs = loadVendored();

/* ── a real store over memory (assignments.test.mjs's) ──────────────────────────────────────── */

function memoryBackend() {
  const records = new Map();
  const b = {
    records, puts: 0,
    async get(year) { const r = records.get(year); return r ? structuredClone(r) : undefined; },
    async keys() { return [...records.keys()]; },
    put(doc) { b.puts++; records.set(doc.year, structuredClone(doc)); return Promise.resolve(); },
  };
  return b;
}
const NOW = new Date(2026, 11, 21, 7, 52, 10);
function makeStore(backend) {
  let seq = 0;
  const prefs = { year: '' };
  return createStore({
    backend,
    rememberYear: (y) => { prefs.year = y; },
    rememberedYear: () => prefs.year,
    setTimer: (fn) => setImmediate(fn),
    clearTimer: (t) => clearImmediate(t),
    now: () => NOW,
    uuid: () => 'test-doc-' + (++seq),
    log: { error: () => {}, info: () => {} },
  });
}
/* The sample year: Sample Block A (c_samplea1: Ivy, Omar; printed once, assignment a_sample01 on Doc
   fakeDocId0001) and Sample Block B (c_sampleb2: Lena, and Theo who has no folder; never printed). */
const { store, backend } = await (async () => {
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  await store.restore(parseBackup(sample('portfolios-2026-2027-sample-backup.json'), 'sample.json').doc);
  await store.flush();
  return { store, backend };
})();
const BLOCK_A = 'c_samplea1';
const BLOCK_B = 'c_sampleb2';
/* print.js's key for a class: the year document's docId and the class id. */
const keyOf = (classId) => store.getDoc().docId + '\n' + classId;

/* Nothing written: the open document, the stored record and the number of writes all as they were. */
async function assertNoWrite(act) {
  const doc = structuredClone(store.getDoc());
  const stored = structuredClone(backend.records.get(doc.year));
  const puts = backend.puts;
  const out = await act();
  await store.flush();
  assert.deepEqual(store.getDoc(), doc, 'the open document changed');
  assert.equal(store.getDoc().rev, doc.rev, 'rev moved');
  assert.deepEqual(backend.records.get(doc.year), stored, 'the stored record changed');
  assert.equal(backend.puts, puts, 'something was written');
  return out;
}

/* ── the stand-in export: a real three-page Letter PDF, as Google's export would be ─────────── */

async function promptPdf(text) {
  const { PDFDocument, StandardFonts } = libs.PDFLib;
  const doc = await PDFDocument.create({ updateMetadata: false });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let n = 1; n <= 3; n++) {
    const page = doc.addPage([612, 792]);
    page.drawText(`${text}, page ${n}`, { x: 72, y: 600, size: 14, font });
  }
  return doc.save();
}
const PROMPT = await promptPdf('Sample persuasive prompt (fictional)');
const CLEAR = { page: 1, dpi: 150, nameBlock: { clear: true, pixels: 0, box: null }, footprint: { clear: true, pixels: 0, box: null } };
const inked = (box) => ({ clear: false, pixels: 120, box });
const CORNER = { ...CLEAR, footprint: inked({ left: 7.3, right: 8.2, top: 0.2, bottom: 1.0 }) };
const NAME_LINE = { ...CLEAR, nameBlock: inked({ left: 0.5, right: 2.4, top: 0.55, bottom: 0.7 }) };

const oneTab = async () => ({ ok: true, tabs: [{ id: 't.0', title: 'Prompt', depth: 0, pageSize: { width: 612, height: 792 } }] });
function exportDeps(areas, bytes = PROMPT) {
  return {
    token: TOKEN,
    loadLibs: async () => libs,
    exportTabPdf: async () => ({ ok: true, bytes, pages: 3, parents: [], resources: 'separate', copyDeleted: true, swept: 0 }),
    checkStampAreas: async () => { if (areas instanceof Error) throw areas; return areas; },
    refused: () => {},
  };
}
/* Picks a Doc for a class; its one tab is exported by itself (WO-3.9), page 1 answered by `areas`. */
async function pick(classId, doc, areas, bytes) {
  print.paintPrint(store, classId);
  print.showPromptPick({ ok: true, doc }, store, classId, els.printDocBtn,
    { token: TOKEN, listTabs: oneTab, refused: () => {}, export: exportDeps(areas, bytes) });
  await settle();
}

/* The preflight, stood in: passes unless told to fail. Records what it was handed. */
const seenByPreflight = [];
const passing = async (l, bytes, expected) => { seenByPreflight.push({ bytes, expected }); return { ok: true, pages: 0, copies: [], failures: [] }; };
const urls = { made: [], revoked: [] };
const makeDeps = (more = {}) => ({
  loadLibs: async () => libs,
  preflight: passing,
  createUrl: (blob) => { const u = 'blob:http://localhost:5178/' + '0f3c'.repeat(8) + urls.made.length; urls.made.push({ u, blob }); return u; },
  revokeUrl: (u) => { urls.revoked.push(u); },
  ...more,
});
const confirmDeps = (g, more = {}) => ({
  ensure: () => ({ ok: true, token: TOKEN }),
  snapshots: createSnapshots({ token: TOKEN, fetch: g.fetch }),
  now: () => NOW,
  refused: () => {},
  revokeUrl: (u) => { urls.revoked.push(u); },
  ...more,
});
const uploads = (g) => g.log.filter((r) => r.step === 'upload' || r.step === 'find' || r.step === 'folder');
const snapshotFiles = (g) => [...g.files.values()].filter((f) => f.mimeType === 'application/pdf' && f.appProperties.pfRole === 'snapshot');

/* ── 1. the core: the record ────────────────────────────────────────────────────────────────── */

const JOB = {
  assignmentId: 'a_fake000001', classId: 'c_fakeclass1', docId: 'fakeDocId0042',
  tabs: [{ id: 't.fake', title: 'Prompt 3' }], pages: 3, padded: true,
  snapshot: 'fakeSnapshotRef', sha256: 'ab'.repeat(32),
  copies: [{ id: 'S1', first: 'Avery', last: 'Example' }, { id: 'S2', first: 'Bo', last: 'Sample' }, { id: 'S2', first: 'Bo', last: 'Sample' }],
};
const DEPS = { now: () => '2026-12-21T07:52:10-05:00', newId: (p) => p + '_0123456789' };

await check('the record: every data-model.md § Prints field, in its order; `at` and `id` from the handed-in now() and newId(\'pj\')', () => {
  const out = core.buildPrintRecord(JOB, DEPS);
  assert.equal(out.ok, true);
  assert.deepEqual(Object.keys(out.record), ['id', 'at', 'assignmentId', 'classId', 'docId', 'tabs', 'pages', 'padded', 'snapshot', 'sha256', 'copies']);
  assert.deepEqual(out.record, {
    id: 'pj_0123456789', at: '2026-12-21T07:52:10-05:00', assignmentId: 'a_fake000001', classId: 'c_fakeclass1',
    docId: 'fakeDocId0042', tabs: [{ id: 't.fake', title: 'Prompt 3' }], pages: 3, padded: true,
    snapshot: 'fakeSnapshotRef', sha256: 'ab'.repeat(32),
    copies: [{ studentId: 'S1' }, { studentId: 'S2' }, { studentId: 'S2' }],
  });
});

await check('one copy entry per sheet, in print order (a +1 is a second entry), and only the id: the record holds no name', () => {
  const { record } = core.buildPrintRecord(JOB, DEPS);
  assert.equal(record.copies.length, JOB.copies.length);
  for (const c of record.copies) assert.deepEqual(Object.keys(c), ['studentId']);
  assert.ok(!/Avery|Example|Sample|Bo/.test(JSON.stringify(record)), 'no name');
});

await check('`padded` is written only when true (absent = no blank page); `pages` is one copy before padding, and must agree with it', () => {
  const even = core.buildPrintRecord({ ...JOB, pages: 2, padded: false }, DEPS).record;
  assert.ok(!('padded' in even));
  assert.equal(even.pages, 2);
  assert.deepEqual(core.buildPrintRecord({ ...JOB, pages: 2, padded: true }, DEPS), { ok: false, reason: 'bad_job', field: 'padded' });
  assert.deepEqual(core.buildPrintRecord({ ...JOB, pages: 3, padded: false }, DEPS), { ok: false, reason: 'bad_job', field: 'padded' });
});

await check('every refusal is a value naming the field; `reprintOf` is never written (Phase 6\'s)', () => {
  const bad = (more, field) => assert.deepEqual(core.buildPrintRecord({ ...JOB, ...more }, DEPS), { ok: false, reason: 'bad_job', field });
  bad({ assignmentId: '' }, 'assignmentId');
  bad({ classId: undefined }, 'classId');
  bad({ docId: 7 }, 'docId');
  bad({ tabs: [] }, 'tabs');
  bad({ tabs: [{ id: '', title: 'x' }] }, 'tabs');
  bad({ pages: 0 }, 'pages');
  bad({ pages: 2.5 }, 'pages');
  bad({ snapshot: '' }, 'snapshot');
  bad({ sha256: 'AB'.repeat(32) }, 'sha256');
  bad({ copies: [] }, 'copies');
  bad({ copies: [{ first: 'No', last: 'Id' }] }, 'copies');
  assert.deepEqual(core.buildPrintRecord(JOB, { now: DEPS.now }), { ok: false, reason: 'bad_job', field: 'newId' });
  assert.ok(!('reprintOf' in core.buildPrintRecord({ ...JOB, reprintOf: 'pj_old' }, DEPS).record));
});

await check('recordPrint(): one store.update(); the block gets `v` and `prints` when it has none; a block whose prints is not a list is refused, nothing written', () => {
  let block = null;
  let updates = 0;
  const bare = { read: () => (block ? structuredClone(block) : null), update: (fn) => { updates++; block = block || {}; fn(block); return Promise.resolve(true); } };
  const out = core.recordPrint(bare, JOB, DEPS);
  assert.equal(out.ok, true);
  assert.equal(updates, 1);
  assert.deepEqual(Object.keys(block), ['v', 'prints']);
  assert.equal(block.v, 1);
  assert.deepEqual(block.prints, [out.record]);
  assert.notEqual(block.prints[0], out.record, 'the block holds its own copy');
  assert.ok(out.saved instanceof Promise);
  core.recordPrint(bare, JOB, DEPS);
  assert.equal(block.prints.length, 2, 'appended, never replaced');
  block = { v: 1, prints: 'not a list' };
  updates = 0;
  assert.deepEqual(core.recordPrint(bare, JOB, DEPS), { ok: false, reason: 'prints_unreadable', field: 'prints' });
  assert.equal(updates, 0);
  block = null;
  assert.equal(core.recordPrint(bare, { ...JOB, sha256: 'x' }, DEPS).ok, false);
  assert.equal(block, null, 'a bad job writes nothing, not even the block');
});

/* ── 2. the Print step, before anything is made ──────────────────────────────────────────────── */

const NEW_DOC = { id: 'fakeDocNew0001', name: 'Sample Persuasive Prompt' };

await check('with no Doc chosen the Print step is hidden; with one chosen and its tab exported, Make the PDF waits for the no-folder question', async () => {
  print.paintPrint(store, BLOCK_B);
  assert.ok(hidden(els.printConfirmStep));
  await pick(BLOCK_B, NEW_DOC, CLEAR);
  assert.ok(!hidden(els.printConfirmStep));
  assert.equal(print.chosenPromptSnapshot(store, BLOCK_B).sha256, sha(PROMPT));
  assert.equal(els.printMakeBtn.disabled, true, 'Theo has no folder: the question is open');
  assert.ok(!hidden(els.printMakeBtn), 'disabled, never hidden (BTN-03)');
  assert.equal(els.printConfirmStatus.textContent, 'Answer the question about students with no folder first, under the list.');
  assert.ok(hidden(els.printOpenBtn) && hidden(els.printDoneBtn), 'nothing to print yet');
  assert.equal(await print.makeClassPdf(store, BLOCK_B, makeDeps()), null, 'and makeClassPdf() refuses too');
  print.answerPrintQuestion(store, BLOCK_B, 'anyway');
  print.togglePrintExtra(store, BLOCK_B, 'H2N5ZC');
  assert.equal(els.printMakeBtn.disabled, false);
  assert.ok(els.printMakeBtn.classes.has('primary'));
  assert.equal(els.printConfirmStatus.textContent,
    'One PDF of 3 cover sheets (12 pages) for Sample Block B. Every code is read back before anything is offered to print.');
});

await check('the gate\'s words: no tab, exporting, export refused, empty title, nobody ticked', () => {
  const g = (r) => pc.gateWords({ ok: false, reason: r });
  assert.equal(g('no_tab'), 'Choose the tab above first.');
  assert.match(g('exporting'), /still being made into a PDF/);
  assert.match(g('export_refused'), /could not be made into a PDF/);
  assert.equal(g('empty_title'), 'Give the assignment a title first.');
  assert.match(g('nobody_ticked'), /Tick at least one student/);
  assert.match(g('block'), /top-right corner has to be emptied first, as the red callout above says/);
});

/* ── 3. Make the PDF writes nothing; I printed it writes one record and the new assignment ─────── */

const drive = fakeGoogle();
let made;

await check('Make the PDF builds the class PDF with the real core and writes nothing: rev unchanged, no save, no Drive call', async () => {
  made = await assertNoWrite(() => print.makeClassPdf(store, BLOCK_B, makeDeps()));
  assert.equal(made.status, 'ready');
  assert.equal(uploads(drive).length, 0, 'nothing sent to Drive');
  const handed = seenByPreflight.at(-1);
  assert.deepEqual(handed.expected.map((c) => c.studentId), ['H2N5ZC', 'H2N5ZC', 'D9F6GJ'], 'the students step\'s copies, as they are');
  assert.deepEqual(handed.expected.map((c) => c.pages), [4, 4, 4], 'three pages and the blank, a copy');
  assert.equal(made.made.pages, 3);
  assert.equal(made.made.padded, true);
  assert.equal(made.made.pagesTotal, 12);
  const again = await buildClassPdf(libs, PROMPT, [{ id: 'H2N5ZC', first: 'Lena', last: 'Fixture' }, { id: 'H2N5ZC', first: 'Lena', last: 'Fixture' },
    { id: 'D9F6GJ', first: 'Theo', last: 'Placeholder' }], 'Sample Block B', made.made.assignmentId);
  assert.deepEqual(made.made.bytes, again.bytes, 'the bytes offered are the core\'s class PDF, byte for byte');
});

await check('a passed preflight offers Open to print (primary) and I printed it; the line says what to do', () => {
  assert.ok(!hidden(els.printOpenBtn) && !hidden(els.printDoneBtn));
  assert.ok(els.printOpenBtn.classes.has('primary'));
  assert.ok(!els.printDoneBtn.classes.has('primary') && !els.printMakeBtn.classes.has('primary'), 'one primary (BTN-04)');
  assert.equal(els.printConfirmStatus.textContent,
    'PDF ready and checked: every code reads back. 3 cover sheets, 12 pages. Tap Open to print and print it two-sided on US Letter, then come back and tap I printed it.');
  assert.ok(hidden(els.printConfirmProblem));
  assert.equal(document.activeElement, els.printOpenBtn, 'focus on the next thing to do');
});

await check('Open to print opens the PDF from its blob: address in a new tab; the address carries no name or id', () => {
  let opened = null;
  const out = print.openClassPdf(store, BLOCK_B, { open: (u) => { opened = u; return {}; } });
  assert.equal(out, true);
  assert.equal(opened, made.made.url);
  assert.match(opened, /^blob:/);
  for (const s of ['H2N5ZC', 'D9F6GJ', 'Lena', 'Theo', 'Fixture', 'Placeholder', made.made.assignmentId, 'c_sampleb2'])
    assert.ok(!opened.includes(s), s + ' in ' + opened);
  assert.equal(urls.made.at(-1).blob.type, 'application/pdf');
  assert.ok(els.printDoneBtn.classes.has('primary'), 'after opening, I printed it is the primary');
  assert.ok(!els.printOpenBtn.classes.has('primary'));
  const blocked = print.openClassPdf(store, BLOCK_B, { open: () => null });
  assert.equal(blocked, false);
  assert.equal(calloutText(els.printConfirmNote), pc.POPUP_WORDS);
});

await check('leaving the screen with the PDF made (another class shown, then back) uploads nothing and writes nothing', async () => {
  await assertNoWrite(async () => { print.paintPrint(store, BLOCK_A); print.paintPrint(store, BLOCK_B); });
  assert.equal(uploads(drive).length, 0);
});

await check('a snapshot upload that fails at I printed it records nothing (rev unchanged) and offers Try again', async () => {
  const down = fakeGoogle({ on: { upload: () => reply(500, {}) } });
  const out = await assertNoWrite(() => print.confirmClassPrinted(store, BLOCK_B, confirmDeps(down)));
  assert.equal(out.status, 'save_failed');
  assert.ok(down.log.some((r) => r.step === 'upload'), 'the upload was tried');
  assert.equal(snapshotFiles(down).length, 0);
  assert.ok(!hidden(els.printConfirmProblem));
  assert.match(calloutText(els.printConfirmProblem), /^Keeping the PDF’s copy in your Google Drive failed, so nothing was recorded yet/);
  const retry = els.printConfirmProblem.all().find((k) => k.tagName === 'button');
  assert.equal(retry.textContent, 'Try again');
  assert.ok(retry.hasAttribute('data-print-record-retry'));
  assert.ok(retry.classes.has('class-action-btn'));
  assert.ok(hidden(els.printDoneBtn), 'Try again, in the callout, is the way on');
  assert.ok(!hidden(els.printOpenBtn), 'the PDF can still be opened');
  assert.equal(document.activeElement, els.printConfirmStatus);
  /* No sign-in, and a search Drive refuses: nothing recorded either. */
  const noSign = await assertNoWrite(() => print.confirmClassPrinted(store, BLOCK_B, confirmDeps(drive, { ensure: () => ({ ok: false, reason: 'popup_blocked' }) })));
  assert.match(pc.saveFailWords(noSign.problem), /needs you signed in to Google/);
  const findDown = fakeGoogle({ on: { find: () => reply(503, {}) } });
  const f = await assertNoWrite(() => print.confirmClassPrinted(store, BLOCK_B, confirmDeps(findDown)));
  assert.equal(f.problem.step, 'find');
  assert.ok(!findDown.log.some((r) => r.step === 'upload'));
});

let firstRecord;
await check('I printed it (Try again): uploads the snapshot, then writes one print record and the new assignment in ONE save', async () => {
  const before = structuredClone(store.getDoc());
  const puts = backend.puts;
  const assignment = print.chosenAssignment(store, BLOCK_B);
  assert.equal(assignment.isNew, true, 'a Doc with no assignment yet');
  let asked = 0;
  const out = await print.confirmClassPrinted(store, BLOCK_B, confirmDeps(drive, { ensure: () => { asked++; return { ok: true, token: TOKEN }; } }));
  assert.equal(asked, 1);
  assert.equal(out.status, 'recorded');
  await store.flush();
  assert.equal(backend.puts, puts + 1, 'one save');
  assert.equal(store.getDoc().rev, before.rev + 1, 'rev up by one');
  const stored = backend.records.get(before.year);
  assert.equal(stored.portfolios.prints.length, before.portfolios.prints.length + 1, 'one print record');
  assert.equal(stored.assignments.length, before.assignments.length + 1, 'one assignment, in the same stored write');
  firstRecord = stored.portfolios.prints.at(-1);
  const a = stored.assignments.at(-1);
  assert.deepEqual(a, { id: assignment.assignment.id, title: 'Sample Persuasive Prompt', docId: NEW_DOC.id, created: firstRecord.at });
  assert.deepEqual(snapshotFiles(drive).map((f) => f.id), [firstRecord.snapshot], 'the snapshot the record names is in Drive');
  assert.deepEqual(stored.portfolios.filings, before.portfolios.filings, 'nothing else in the block touched');
  assert.deepEqual(stored.portfolios.runs, before.portfolios.runs);
});

await check('the record holds the assignment, class, Doc, tab, pages, padded, snapshot, SHA-256 and one copy per sheet', () => {
  const r = firstRecord;
  assert.deepEqual(Object.keys(r), ['id', 'at', 'assignmentId', 'classId', 'docId', 'tabs', 'pages', 'padded', 'snapshot', 'sha256', 'copies']);
  assert.match(r.id, /^pj_[0-9a-z]{10}$/);
  assert.match(r.at, /^2026-12-21T07:52:10[+-]\d\d:\d\d$/, 'when I printed it was tapped, local time with its offset');
  assert.equal(r.assignmentId, made.made.assignmentId);
  assert.equal(r.classId, BLOCK_B);
  assert.equal(r.docId, NEW_DOC.id);
  assert.deepEqual(r.tabs, [{ id: 't.0', title: 'Prompt' }]);
  assert.equal(r.pages, 3, 'one copy, before padding');
  assert.equal(r.padded, true);
  const file = drive.files.get(r.snapshot);
  assert.equal(file.appProperties.pfSha256, r.sha256);
  assert.equal(r.sha256, sha(PROMPT), 'the SHA-256 of the exported tab\'s bytes');
  assert.deepEqual(file.bytes, PROMPT, 'the snapshot is the exported tab, not the stamped class PDF');
  assert.deepEqual(r.copies, [{ studentId: 'H2N5ZC' }, { studentId: 'H2N5ZC' }, { studentId: 'D9F6GJ' }], 'one per sheet, the +1 too');
  assert.ok(!('reprintOf' in r));
});

await check('recorded: the positive callout says so, the PDF is put away (its address revoked), focus to the line', () => {
  assert.ok(!hidden(els.printConfirmDone));
  assert.equal(calloutText(els.printConfirmDone),
    'Recorded: 3 cover sheets of “Sample Persuasive Prompt” for Sample Block B. Those students’ ids are locked now, since they are on paper, and the tab’s PDF is kept in “Portfolios — print snapshots” in your Google Drive, so a reprint matches it exactly.');
  assert.ok(urls.revoked.includes(made.made.url));
  assert.ok(hidden(els.printOpenBtn) && hidden(els.printDoneBtn));
  assert.ok(hidden(els.printConfirmProblem));
  assert.equal(els.printConfirmStatus.textContent, 'Printed and recorded.');
});

await check('the assignment step now shows the Doc\'s assignment as the year\'s, printed for Sample Block B', () => {
  const a = print.chosenAssignment(store, BLOCK_B);
  assert.equal(a.isNew, false);
  assert.equal(a.assignment.id, firstRecord.assignmentId);
  assert.match(els.printAssignStatus.textContent, /^This Doc was printed before, for Sample Block B/);
});

await check('after printing, a printed student\'s id cannot be edited (WO-1.10\'s lock): Theo was unprinted, and is locked now', async () => {
  assert.ok(idsOnPaper(store.getDoc()).has('D9F6GJ'));
  const about = describeIdEdit(store.getDoc(), 'D9F6GJ');
  assert.equal(about.locked, true);
  assert.match(about.lockedWhy, /printed/i);
  const out = await assertNoWrite(() => editStudentId(store, 'D9F6GJ', 'NEWID9'));
  assert.equal(out.ok, false);
  assert.equal(out.code, 'on_paper');
});

/* ── 4. the same bytes kept once, across two loads ───────────────────────────────────────────── */

await check('two confirmed prints of the same bytes, in two separate loads (a fresh print-confirm.js and a fresh snapshot store), keep ONE file in Drive', async () => {
  /* A second load of the step: a new module instance, so nothing of the first page's memory, and a new
     snapshot store over the same stand-in Drive. Block A prints the same Doc's same bytes. */
  const load2 = await import('../../app/shell/print-confirm.js?second-load');
  assert.notEqual(load2.confirmFor, pc.confirmFor, 'a separate module instance');
  const key = 'load2\n' + BLOCK_A;
  const input = {
    classId: BLOCK_A, className: 'Sample Block A', prompt: NEW_DOC, tab: { id: 't.0', title: 'Prompt' }, exportStatus: 'ready',
    snapshot: { docId: NEW_DOC.id, tabId: 't.0', title: 'Prompt', bytes: new Uint8Array(PROMPT), pages: 3, sha256: sha(PROMPT),
      name: 'Sample Persuasive Prompt — Prompt.pdf', stampAreas: { verdict: 'clear', areas: CLEAR } },
    assignment: { ok: true, assignment: { id: firstRecord.assignmentId, title: 'Sample Persuasive Prompt' }, isNew: false, record: null, unsavedRename: false },
    students: { ok: true, copies: [{ id: 'K7M3QX', first: 'Ivy', last: 'Sample' }, { id: 'P4R8TW', first: 'Omar', last: 'Example' }], students: 2, sheets: 2, pages: 8, padded: true, printedAnyway: [] },
  };
  const m = await assertNoWrite(() => load2.makePdf(key, input, makeDeps()));
  assert.equal(m.status, 'ready');
  const assignments = store.getDoc().assignments.length;
  drive.log.length = 0;
  const out = await load2.confirmPrinted(key, input, store, confirmDeps(drive));
  assert.equal(out.status, 'recorded');
  assert.equal(out.recorded.reused, true);
  await store.flush();
  const prints = store.getDoc().portfolios.prints;
  const second = prints.at(-1);
  assert.equal(second.classId, BLOCK_A);
  assert.equal(second.snapshot, firstRecord.snapshot, 'the same snapshot, reused');
  assert.equal(second.sha256, firstRecord.sha256);
  assert.equal(snapshotFiles(drive).length, 1, 'one file after two confirmed prints of the same bytes');
  assert.ok(!drive.log.some((r) => r.step === 'upload'), 'the second uploaded nothing');
  assert.equal(store.getDoc().assignments.length, assignments, 'an existing assignment is not added again');
  assert.notEqual(second.id, firstRecord.id);
});

/* ── 5. nothing to print: a failed preflight, a stamping refusal, a block verdict ──────────────── */

const DOC_C = { id: 'fakeDocNew0003', name: 'Another Sample Prompt' };

await check('a failed preflight names the student and page, offers no way to print, and I printed it records nothing', async () => {
  await pick(BLOCK_A, DOC_C, CLEAR, await promptPdf('Another sample prompt'));
  const failing = async (l, bytes, expected) => ({
    ok: false, pages: 8, copies: [],
    failures: [
      { reason: 'preflight_decode', studentId: 'P4R8TW', page: 5, expected: 'x', found: null },
      { reason: 'preflight_extra_code', studentId: 'K7M3QX', page: 3, found: 'PF1|x|y', kind: 'ours' },
    ],
  });
  const out = await assertNoWrite(() => print.makeClassPdf(store, BLOCK_A, makeDeps({ preflight: failing })));
  assert.equal(out.status, 'blocked');
  assert.ok(hidden(els.printOpenBtn) && hidden(els.printDoneBtn), 'no Open to print, no I printed it');
  assert.ok(!hidden(els.printConfirmProblem));
  assert.equal(glyphOf(els.printConfirmProblem), '✕');
  const said = calloutText(els.printConfirmProblem);
  assert.match(said, /^Nothing can be printed: 2 problems were found when every code was read back/);
  assert.match(said, /Example, Omar, page 5: the code did not read back\./);
  assert.match(said, /Sample, Ivy, page 3: a page after the cover holds a code the scanner would take for another sheet\./);
  assert.ok(!els.printConfirmProblem.all().some((k) => k.tagName === 'button'), 'no Try again either');
  assert.equal(pc.openPdf(keyOf(BLOCK_A), { open: () => ({}) }), null, 'Open to print has nothing to open');
  assert.equal(await assertNoWrite(() => print.confirmClassPrinted(store, BLOCK_A, confirmDeps(drive))), null, 'nothing to record');
  assert.equal(els.printMakeBtn.disabled, false, 'Make the PDF may be tried again');
});

await check('a stamping refusal names the student, and offers nothing to print', async () => {
  const refusing = async () => ({ ok: false, refused: [{ reason: 'name_not_drawable', studentId: 'K7M3QX', field: 'name', character: '☃', codePoint: 0x2603 }] });
  const out = await assertNoWrite(() => print.makeClassPdf(store, BLOCK_A, makeDeps({ buildClassPdf: refusing })));
  assert.equal(out.status, 'refused');
  assert.match(calloutText(els.printConfirmProblem), /Sample, Ivy: their name has a character the cover sheet’s font cannot print \(“☃”\)\./);
  assert.ok(hidden(els.printOpenBtn) && hidden(els.printDoneBtn));
});

await check('a `block` stamp-area verdict: Make the PDF offers nothing to print and the red callout stays; `warn` and `unchecked` allow printing', async () => {
  await pick(BLOCK_A, { id: 'fakeDocCorner1', name: 'Prompt with a logo' }, CORNER, await promptPdf('Logo in the corner'));
  assert.equal(print.chosenPromptSnapshot(store, BLOCK_A).stampAreas.verdict, 'block');
  assert.equal(els.printMakeBtn.disabled, true);
  assert.match(els.printConfirmStatus.textContent, /top-right corner has to be emptied first/);
  assert.ok(!hidden(els.printAreasFootprint), 'the red callout stays');
  assert.equal(glyphOf(els.printAreasFootprint), '✕');
  assert.equal(await assertNoWrite(() => print.makeClassPdf(store, BLOCK_A, makeDeps())), null, 'the second lock: makeClassPdf() refuses');
  assert.ok(hidden(els.printOpenBtn) && hidden(els.printDoneBtn));
  assert.ok(!hidden(els.printAreasFootprint), 'still there');

  await pick(BLOCK_A, { id: 'fakeDocName01', name: 'Prompt with a Name line' }, NAME_LINE, await promptPdf('Name line'));
  assert.equal(print.chosenPromptSnapshot(store, BLOCK_A).stampAreas.verdict, 'warn');
  assert.equal(els.printMakeBtn.disabled, false);
  assert.equal((await print.makeClassPdf(store, BLOCK_A, makeDeps())).status, 'ready');

  await pick(BLOCK_A, { id: 'fakeDocUnch01', name: 'Prompt not checked' }, new Error('render failed'), await promptPdf('Unchecked'));
  assert.equal(print.chosenPromptSnapshot(store, BLOCK_A).stampAreas.verdict, 'unchecked');
  assert.equal(els.printMakeBtn.disabled, false);
  assert.equal((await print.makeClassPdf(store, BLOCK_A, makeDeps())).status, 'ready');
});

await check('a choice changed after the PDF was made puts it away: unticking a student revokes its address and offers Make the PDF again', () => {
  const url = pc.confirmFor(keyOf(BLOCK_A)).made.url;
  print.togglePrintStudent(store, BLOCK_A, 'P4R8TW');
  assert.equal(pc.confirmFor(keyOf(BLOCK_A)), null);
  assert.ok(urls.revoked.includes(url));
  assert.ok(hidden(els.printOpenBtn) && hidden(els.printDoneBtn));
  assert.equal(els.printMakeBtn.disabled, false);
  print.togglePrintStudent(store, BLOCK_A, 'P4R8TW');
});

await check('a read-only window: I printed it records nothing and uploads nothing, and says why', async () => {
  const g = fakeGoogle();
  await print.makeClassPdf(store, BLOCK_A, makeDeps());
  const ro = new Proxy(store, { get: (t, k) => (k === 'editState' ? () => ({ editing: false }) : t[k]) });
  const out = await assertNoWrite(() => print.confirmClassPrinted(ro, BLOCK_A, confirmDeps(g)));
  assert.equal(out.problem.reason, 'read_only');
  assert.equal(g.log.length, 0);
  assert.match(calloutText(els.printConfirmProblem), /read-only/);
});

/* ── 6. read from the code and the markup ─────────────────────────────────────────────────────── */

const imports = (s) => [...code(s).matchAll(/\bimport\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);

await check('the core\'s print-record.js imports nothing and touches no store module, DOM, storage or network', () => {
  const src = code(read('core/logic/print-record.js'));
  assert.deepEqual(imports(read('core/logic/print-record.js')), []);
  for (const api of ['document', 'window', 'localStorage', 'indexedDB', 'fetch', 'Date'])
    assert.ok(!new RegExp(`\\b${api}\\b`).test(src), api);
});

await check('Make the PDF never reaches the store or Drive: makePdf() names neither', () => {
  const src = code(read('shell/print-confirm.js'));
  const body = src.slice(src.indexOf('export async function makePdf'), src.indexOf('export function openPdf'));
  for (const api of ['store', 'snapshots', 'put', 'update', 'recordPrint']) assert.ok(!new RegExp(`\\b${api}\\b`).test(body), api);
});

await check('I printed it asks for the token before any await, and keeps the snapshot before it records', () => {
  const src = code(read('shell/print-confirm.js'));
  const body = src.slice(src.indexOf('export function confirmPrinted'), src.indexOf('/* ── the screen'));
  assert.ok(body.indexOf('ensureToken(CLIENT_ID)') < body.indexOf('await'), 'the token first');
  assert.ok(body.indexOf('snaps.put(') < body.indexOf('recordPrint('), 'put, then record');
});

await check('the markup: the Print step after the students, hidden, its line focusable, three buttons, three callouts; the note stays true', () => {
  const html = read('index.html').replace(/<!--[\s\S]*?-->/g, '');
  const panel = html.slice(html.indexOf('data-screen-panel="print"'), html.indexOf('data-screen-panel="file"'));
  assert.ok(panel.indexOf('id="printStudentsStep"') < panel.indexOf('id="printConfirmStep"'));
  assert.match(panel, /<div class="print-confirm-step hidden" id="printConfirmStep" aria-busy="false">/);
  assert.match(panel, /<p class="pf-tab-status" id="printConfirmStatus" tabindex="-1"><\/p>/);
  assert.match(panel, /<button class="class-action-btn primary" type="button" id="printMakeBtn" data-print-make>Make the PDF<\/button>/);
  assert.match(panel, /<button class="class-action-btn hidden" type="button" id="printOpenBtn" data-print-open>Open to print<\/button>/);
  assert.match(panel, /<button class="class-action-btn hidden" type="button" id="printDoneBtn" data-print-done>I printed it<\/button>/);
  assert.match(panel, /<div class="pf-callout pf-callout-danger hidden" id="printConfirmProblem"><\/div>/);
  assert.match(panel, /<div class="pf-callout pf-callout-positive hidden" id="printConfirmDone"><\/div>/);
  assert.ok(!/not built yet: printing/.test(panel));
  assert.match(panel, /A print is recorded only when you tap I printed it/);
});

await check('shell.js routes the four hooks; I printed it and Try again are WRITE_CONTROLS, Make the PDF and Open to print are not', () => {
  const src = code(read('shell/shell.js'));
  assert.match(src, /target\.closest\('\[data-print-make\]'\)\) \{ makeClassPdf\(store, current\(\)\.classId\)/);
  assert.match(src, /target\.closest\('\[data-print-open\]'\)\) \{ openClassPdf\(store, current\(\)\.classId\);/);
  assert.match(src, /target\.closest\('\[data-print-done\], \[data-print-record-retry\]'\)\) \{\s*confirmClassPrinted\(store, current\(\)\.classId\)/);
  assert.ok(WRITE_CONTROLS.includes('[data-print-done]'));
  assert.ok(WRITE_CONTROLS.includes('[data-print-record-retry]'));
  assert.ok(!WRITE_CONTROLS.includes('data-print-make'));
  assert.ok(!WRITE_CONTROLS.includes('data-print-open'));
});

await check('the coarse block: the step\'s buttons are .class-action-btn (44px there); the positive callout uses tokens.json accent.positive', () => {
  const css = read('shell/shell.css');
  const coarse = css.slice(css.indexOf('@media (pointer: coarse)'), css.indexOf('@media (max-width: 1024px)'));
  assert.match(coarse, /\.class-action-btn \{ min-height: 44px;/);
  assert.match(coarse, /\.pf-callout-list \{ font-size: 13px; \}/);
  const tokens = JSON.parse(readFileSync(join(REPO, 'design', 'tokens.json'), 'utf8')).accent.positive;
  assert.ok(css.includes(`.pf-callout-positive { background: ${tokens.wash}; color: ${tokens.deep}; border-left-color: ${tokens.strong}; }`));
});

await check('the service worker caches the two new files', () => {
  const sw = read('sw.js');
  const shell = sw.slice(sw.indexOf('const SHELL = ['), sw.indexOf('];', sw.indexOf('const SHELL = [')));
  for (const f of ['./shell/print-confirm.js', './core/logic/print-record.js']) assert.ok(shell.includes(`'${f}'`), f);
});

clearInterval(keepAlive);
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
