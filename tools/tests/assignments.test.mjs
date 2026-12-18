/* The assignment (WO-3.8), held without a browser: app/shell/assignments.js (find by Doc, create, add,
   rename) and the Print screen's assignment step, app/shell/print-assignment.js through app/shell/print.js,
   over a REAL store (store.js createStore() on an in-memory backend, roster-hand.test.mjs's), so `rev` and
   every write are counted, not assumed.

   WHAT A GREEN HERE DOES NOT MEAN. No test picks a real Doc on Google: a Doc is handed to print.js's
   showPromptPick() as the Picker would hand it, and its tabs read is answered by a stand-in. And WO-3.12,
   the confirm that writes a new assignment in the same save as the print record, is not built: its save
   is stood in for below by one store.update() that calls addAssignment(), the function it is to call.
   TESTING.md § WO-3.8 says which Acceptance lines that leaves to WO-3.12.

   No student data: the year is data/samples/portfolios-2026-2027-sample-backup.json (fictional), and
   every Doc id and name below is made up.

   Run:  node tools/tests/assignments.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP = join(REPO, 'app');
const read = (r) => readFileSync(join(APP, r), 'utf8');
const sample = (name) => readFileSync(join(REPO, 'data', 'samples', name), 'utf8');
/* Comments out, crudely: block and HTML comments, and // comments that are not part of a URL. */
const code = (src) => src
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.stack || e.message}`); }
};

/* ── the stand-in page ──────────────────────────────────────────────────────────────────────── */

class FakeElement {
  constructor(tag, id) {
    this.tagName = tag; this.id = id || ''; this.ownText = ''; this.title = ''; this.value = '';
    this.children = []; this.attrs = {}; this.disabled = false;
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
}

const IDS = ['printDocName', 'printDocSub', 'printDocBtn', 'printDocNote', 'printTabStep', 'printTabStatus',
  'printTabList', 'printTabNote', 'printAssignStep', 'printAssignStatus', 'printAssignField', 'printAssignTitle',
  'printAssignHint', 'printAssignError', 'printAssignRenameBtn', 'srLive'];
const els = {};
for (const id of IDS) els[id] = new FakeElement(id === 'printAssignTitle' ? 'input' : 'div', id);
for (const id of ['printDocNote', 'printTabStep', 'printTabList', 'printTabNote', 'printAssignStep', 'printAssignError',
  'printAssignRenameBtn']) els[id].classList.add('hidden');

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
const tick = () => new Promise((r) => realSetTimeout(r, 0));

const A = await import('../../app/shell/assignments.js');
const step = await import('../../app/shell/print-assignment.js');
const print = await import('../../app/shell/print.js');
const { checkAssignmentId, ASSIGNMENT_ID_MAX_BYTES } = await import('../../app/core/logic/ids.js');
const { createStore } = await import('../../app/shell/store.js');
const { parseBackup } = await import('../../app/shell/backup-file.js');
const { WRITE_CONTROLS } = await import('../../app/shell/edit-strip.js');

/* ── a real store over memory (roster-hand.test.mjs's) ──────────────────────────────────────── */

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
const NOW = new Date(2026, 11, 17, 9, 15, 0);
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
/* The sample year: Sample Block A (c_samplea1, printed for, assignment a_sample01 on Doc fakeDocId0001)
   and Sample Block B (c_sampleb2, never printed). */
async function sampleYear() {
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  await store.restore(parseBackup(sample('portfolios-2026-2027-sample-backup.json'), 'sample.json').doc);
  await store.flush();
  return { store, backend };
}
const BLOCK_A = 'c_samplea1';
const BLOCK_B = 'c_sampleb2';

const oneTab = async () => ({ ok: true, tabs: [{ id: 't.0', title: 'Tab 1', depth: 0, pageSize: { width: 612, height: 792 } }] });
async function pick(store, classId, doc) {
  print.paintPrint(store, classId);
  print.showPromptPick({ ok: true, doc }, store, classId, els.printDocBtn, { token: 'not-a-real-token', listTabs: oneTab, refused: () => {} });
  for (let i = 0; i < 5; i++) await tick();
}
function type(store, classId, value) {
  els.printAssignTitle.value = value;
  print.typePromptAssignmentTitle(store, classId, els.printAssignTitle);
}
/* Nothing written: the open document, the stored record and the number of writes all as they were. */
async function assertNoWrite(store, backend, act) {
  const doc = structuredClone(store.getDoc());
  const stored = structuredClone(backend.records.get(doc.year));
  const puts = backend.puts;
  await act();
  await store.flush();
  assert.deepEqual(store.getDoc(), doc, 'the open document changed');
  assert.equal(store.getDoc().rev, doc.rev, 'rev moved');
  assert.deepEqual(backend.records.get(doc.year), stored, 'the stored record changed');
  assert.equal(backend.puts, puts, 'something was written');
}

/* ── 1. assignments.js ──────────────────────────────────────────────────────────────────────── */

await check('findByDocId / findById: the year\'s assignment for a Doc, or null; a year with no array has none', () => {
  const doc = { assignments: [{ id: 'a_1', title: 'One', docId: 'd1' }, { id: 'a_2', title: 'Two', docId: 'd2' }] };
  assert.equal(A.findByDocId(doc, 'd2').id, 'a_2');
  assert.equal(A.findByDocId(doc, 'd3'), null);
  assert.equal(A.findByDocId(doc, ''), null);
  assert.equal(A.findByDocId({}, 'd1'), null);
  assert.equal(A.findByDocId(null, 'd1'), null);
  assert.equal(A.findById(doc, 'a_1').title, 'One');
  assert.equal(A.findById(doc, 'a_9'), null);
});

await check('a title is trimmed and never empty; a Doc\'s name, trimmed, is the proposed title', () => {
  assert.deepEqual(A.checkTitle('  Crucible essay '), { ok: true, title: 'Crucible essay' });
  assert.deepEqual(A.checkTitle('   '), { ok: false, reason: 'empty' });
  assert.deepEqual(A.checkTitle(undefined), { ok: false, reason: 'empty' });
  assert.equal(A.titleFromDocName('  Sample Essay Prompt  '), 'Sample Essay Prompt');
  assert.equal(A.titleFromDocName(null), '');
});

await check('createAssignment(): { id: newId(\'a\'), title, docId, created }, made and not written', () => {
  const made = A.createAssignment({ title: ' Sample Essay ', docId: 'fakeDoc01' }, { now: NOW });
  assert.deepEqual(Object.keys(made), ['id', 'title', 'docId', 'created']);
  assert.equal(made.title, 'Sample Essay');
  assert.equal(made.docId, 'fakeDoc01');
  assert.equal(made.created, '2026-12-17T09:15:00' + made.created.slice(19));
  assert.match(made.created, /[+-]\d\d:\d\d$/, 'local time with its offset, never a Z');
  assert.throws(() => A.createAssignment({ title: 'x', docId: '' }), TypeError);
});

await check('assignment ids are 12 bytes and pass ids.js\'s assignment rule (1,000 drawn)', () => {
  assert.equal(ASSIGNMENT_ID_MAX_BYTES, 12);
  const seen = new Set();
  for (let i = 0; i < 1000; i++) {
    const { id } = A.createAssignment({ title: 't', docId: 'd' }, { taken: seen });
    assert.match(id, /^a_[0-9a-z]{10}$/);
    assert.equal(Buffer.byteLength(id, 'utf8'), 12);
    assert.deepEqual(checkAssignmentId(id), { ok: true });
    assert.ok(!seen.has(id), 'a taken id is never drawn again');
    seen.add(id);
  }
});

await check('an id the core would refuse is a thrown bug, never a record', () => {
  assert.throws(() => A.createAssignment({ title: 't', docId: 'd' }, { recordId: () => 'a_waytoolong01' }), /fails the assignment rule \(too_long\)/);
  assert.throws(() => A.createAssignment({ title: 't', docId: 'd' }, { recordId: () => 'a b' }), /bad_character/);
});

await check('addAssignment(): adds once, stamped when written; the same id again adds nothing; an empty title throws', () => {
  const d = { assignments: [] };
  const rec = { id: 'a_0000000001', title: ' Essay ', docId: 'dX', created: 'earlier' };
  const later = new Date(2026, 11, 18, 10, 0, 0);
  const w = A.addAssignment(d, rec, later);
  assert.deepEqual(w, { id: 'a_0000000001', title: 'Essay', docId: 'dX', created: w.created });
  assert.match(w.created, /^2026-12-18T10:00:00[+-]\d\d:\d\d$/);
  assert.equal(A.addAssignment(d, { ...rec, title: 'Other' }, later), d.assignments[0], 'already there');
  assert.equal(d.assignments.length, 1);
  assert.throws(() => A.addAssignment(d, { id: 'a_0000000002', title: '  ', docId: 'dY' }), TypeError);
  const none = {};
  A.addAssignment(none, { id: 'a_0000000003', title: 'T', docId: 'dZ' });
  assert.equal(none.assignments.length, 1, 'a year with no array gets one');
});

await check('planRename(): not_found, empty, unchanged, or the new title', () => {
  const doc = { assignments: [{ id: 'a_1', title: 'Essay', docId: 'd' }] };
  assert.deepEqual(A.planRename(doc, 'a_9', 'x'), { ok: false, reason: 'not_found' });
  assert.deepEqual(A.planRename(doc, 'a_1', ' '), { ok: false, reason: 'empty' });
  assert.equal(A.planRename(doc, 'a_1', ' Essay ').reason, 'unchanged');
  assert.deepEqual(A.planRename(doc, 'a_1', ' Essay 2 '), { ok: true, title: 'Essay 2' });
});

await check('renameAssignment(): one save, rev up by one; a refused rename writes nothing', async () => {
  const { store, backend } = await sampleYear();
  const rev = store.getDoc().rev;
  const puts = backend.puts;
  assert.deepEqual(A.renameAssignment(store, 'a_sample01', '  Sample essay, revised '), { ok: true, title: 'Sample essay, revised' });
  await store.flush();
  assert.equal(store.getDoc().rev, rev + 1);
  assert.equal(backend.puts, puts + 1);
  assert.equal(backend.records.get('2026-2027').assignments[0].title, 'Sample essay, revised');
  assert.equal(backend.records.get('2026-2027').assignments[0].id, 'a_sample01', 'the id never changes');
  for (const typed of ['', '   ', 'Sample essay, revised']) {
    await assertNoWrite(store, backend, () => { assert.equal(A.renameAssignment(store, 'a_sample01', typed).ok, false); });
  }
});

/* ── 2. the step on the Print screen ───────────────────────────────────────────────────────── */

const NEW_DOC = { id: 'fakeDocNew0001', name: '  Sample Persuasive Essay  ' };

await check('with no Doc chosen, the step is hidden and the print has no assignment', async () => {
  const { store } = await sampleYear();
  print.paintPrint(store, BLOCK_B);
  assert.ok(els.printAssignStep.classList.contains('hidden'));
  assert.deepEqual(print.chosenAssignment(store, BLOCK_B), { ok: false, reason: 'no_prompt' });
});

/* One year for the rest of section 2: proposals live in the page for the session, as the Doc does. */
const { store, backend } = await sampleYear();

await check('a new Doc: a new assignment is proposed, titled from the Doc\'s name, and NOTHING is written', async () => {
  await assertNoWrite(store, backend, () => pick(store, BLOCK_B, NEW_DOC));
  assert.ok(!els.printAssignStep.classList.contains('hidden'));
  assert.equal(els.printAssignTitle.value, 'Sample Persuasive Essay');
  assert.match(els.printAssignStatus.textContent, /^A new assignment for this Doc\. It is saved when you confirm/);
  assert.match(els.printAssignHint.textContent, /^Taken from the Doc’s name\./);
  assert.ok(els.printAssignRenameBtn.classList.contains('hidden'), 'no Rename for a new one: nothing to rename');
  const out = print.chosenAssignment(store, BLOCK_B);
  assert.equal(out.ok, true);
  assert.equal(out.isNew, true);
  assert.equal(out.assignment.title, 'Sample Persuasive Essay');
  assert.deepEqual(checkAssignmentId(out.assignment.id), { ok: true });
  assert.equal(out.assignment.id.length, 12);
  assert.equal(out.record.docId, NEW_DOC.id);
  assert.equal(A.findByDocId(store.getDoc(), NEW_DOC.id), null, 'not in the year');
});

await check('its title can be edited before printing: the print takes the edited title, and still nothing is written', async () => {
  const id = print.chosenAssignment(store, BLOCK_B).assignment.id;
  await assertNoWrite(store, backend, () => { type(store, BLOCK_B, 'Persuasive essay, unit 3'); });
  const out = print.chosenAssignment(store, BLOCK_B);
  assert.equal(out.assignment.title, 'Persuasive essay, unit 3');
  assert.equal(out.assignment.id, id, 'editing the title keeps the id');
  assert.equal(els.printAssignTitle.value, 'Persuasive essay, unit 3');
  print.paintPrint(store, BLOCK_B);
  assert.equal(els.printAssignTitle.value, 'Persuasive essay, unit 3', 'a repaint keeps what was typed');
});

await check('an empty title is said on leaving the field (FORM-04), cleared when one is typed, and offers no print', async () => {
  await assertNoWrite(store, backend, () => {
    type(store, BLOCK_B, '   ');
    assert.ok(!els.printAssignField.classList.contains('invalid'), 'not while typing (FORM-08)');
    print.leavePromptAssignmentTitle(store, BLOCK_B);
  });
  assert.ok(els.printAssignField.classList.contains('invalid'));
  assert.equal(els.printAssignTitle.getAttribute('aria-invalid'), 'true');
  assert.equal(els.printAssignError.textContent, '✕ An assignment needs a title. Type one before printing.');
  assert.ok(!els.printAssignError.classList.contains('hidden'));
  assert.deepEqual(print.chosenAssignment(store, BLOCK_B), { ok: false, reason: 'empty_title' });
  type(store, BLOCK_B, 'Persuasive essay, unit 3');
  assert.ok(!els.printAssignField.classList.contains('invalid'), 'cleared once it holds a title');
  assert.equal(els.printAssignTitle.getAttribute('aria-invalid'), null);
  assert.ok(els.printAssignError.classList.contains('hidden'));
});

await check('the same new Doc for another class in the session: the same proposal, id and title', async () => {
  const b = print.chosenAssignment(store, BLOCK_B);
  await assertNoWrite(store, backend, () => pick(store, BLOCK_A, NEW_DOC));
  const a = print.chosenAssignment(store, BLOCK_A);
  assert.equal(a.assignment.id, b.assignment.id);
  assert.equal(a.assignment.title, 'Persuasive essay, unit 3');
});

await check('picking a Doc and leaving the screen writes nothing (rev unchanged): class switches, another Doc, back', async () => {
  const rev = store.getDoc().rev;
  await assertNoWrite(store, backend, async () => {
    await pick(store, BLOCK_B, { id: 'fakeDocAbandoned', name: 'Abandoned Prompt' });
    type(store, BLOCK_B, 'Never printed');
    print.paintPrint(store, BLOCK_A);
    print.paintPrint(store, '');
    await pick(store, BLOCK_B, NEW_DOC);
  });
  assert.equal(store.getDoc().rev, rev);
  assert.equal(A.findByDocId(store.getDoc(), 'fakeDocAbandoned'), null, 'a Doc picked and abandoned leaves nothing');
  assert.equal(store.getDoc().assignments.length, 1, 'only the sample year\'s own');
});

let firstId = '';
await check('WO-3.12\'s save, stood in for: addAssignment() of the proposal in one store.update() is one save', async () => {
  const out = print.chosenAssignment(store, BLOCK_B);
  firstId = out.assignment.id;
  const rev = store.getDoc().rev;
  const puts = backend.puts;
  store.update((d) => { A.addAssignment(d, out.record, NOW); });
  await store.flush();
  assert.equal(store.getDoc().rev, rev + 1);
  assert.equal(backend.puts, puts + 1);
  const saved = backend.records.get('2026-2027').assignments.find((a) => a.id === firstId);
  assert.deepEqual(Object.keys(saved), ['id', 'title', 'docId', 'created']);
  assert.equal(saved.title, 'Persuasive essay, unit 3');
  assert.equal(saved.docId, NEW_DOC.id);
});

await check('printing the same Doc for a second class reuses the first class\'s assignment id', async () => {
  await assertNoWrite(store, backend, () => pick(store, BLOCK_A, NEW_DOC));
  const out = print.chosenAssignment(store, BLOCK_A);
  assert.equal(out.ok, true);
  assert.equal(out.isNew, false);
  assert.equal(out.record, null, 'nothing for WO-3.12 to add');
  assert.equal(out.assignment.id, firstId);
  assert.equal(els.printAssignTitle.value, 'Persuasive essay, unit 3');
  assert.match(els.printAssignStatus.textContent, /^This Doc already has an assignment this year, so this class gets the same one/);
});

await check('and after a reload (a year that already holds the assignment): the sample\'s Doc gets a_sample01 in every class', async () => {
  const fresh = await sampleYear();
  for (const cls of [BLOCK_A, BLOCK_B]) {
    await assertNoWrite(fresh.store, fresh.backend, () => pick(fresh.store, cls, { id: 'fakeDocId0001', name: 'Renamed in Drive since' }));
    const out = print.chosenAssignment(fresh.store, cls);
    assert.equal(out.assignment.id, 'a_sample01', cls);
    assert.equal(out.assignment.title, 'Sample essay', 'the assignment\'s title, not the Doc\'s name now');
    assert.equal(out.isNew, false);
  }
  assert.equal(els.printAssignStatus.textContent, 'This Doc was printed before, for Sample Block A, so this class gets the same assignment: its sheets are counted and filed together with the others.');
  assert.match(els.printAssignHint.textContent, /^Renaming it changes its name everywhere in Portfolios/);
});

await check('an existing title edited shows Rename and writes nothing until Rename; Rename renames it everywhere, in one save', async () => {
  const fresh = await sampleYear();
  await pick(fresh.store, BLOCK_B, { id: 'fakeDocId0001', name: 'x' });
  assert.ok(els.printAssignRenameBtn.classList.contains('hidden'), 'nothing changed, nothing to rename');
  await assertNoWrite(fresh.store, fresh.backend, () => { type(fresh.store, BLOCK_B, 'Sample essay (final)'); });
  assert.ok(!els.printAssignRenameBtn.classList.contains('hidden'));
  assert.equal(print.chosenAssignment(fresh.store, BLOCK_B).assignment.title, 'Sample essay', 'the saved title until Rename');
  assert.equal(print.chosenAssignment(fresh.store, BLOCK_B).unsavedRename, true);
  print.paintPrint(fresh.store, BLOCK_B);
  assert.equal(els.printAssignTitle.value, 'Sample essay (final)', 'a repaint keeps what was typed');

  const rev = fresh.store.getDoc().rev;
  document.activeElement = null;
  const out = print.renamePromptAssignment(fresh.store, BLOCK_B);
  assert.deepEqual(out, { ok: true, title: 'Sample essay (final)' });
  await fresh.store.flush();
  assert.equal(fresh.store.getDoc().rev, rev + 1, 'one save');
  assert.equal(A.findById(fresh.backend.records.get('2026-2027'), 'a_sample01').title, 'Sample essay (final)');
  assert.ok(els.printAssignRenameBtn.classList.contains('hidden'));
  assert.equal(document.activeElement, els.printAssignStatus, 'focus to the step\'s line (A11Y-07)');
  await new Promise((r) => realSetTimeout(r, 40));
  assert.equal(els.srLive.textContent, 'Renamed the assignment to “Sample essay (final)”.');
  for (const cls of [BLOCK_A, BLOCK_B]) {
    await pick(fresh.store, cls, { id: 'fakeDocId0001', name: 'x' });
    assert.equal(print.chosenAssignment(fresh.store, cls).assignment.title, 'Sample essay (final)', cls);
    assert.equal(print.chosenAssignment(fresh.store, cls).unsavedRename, false);
  }
});

await check('Rename with the title emptied is refused on the field, focused and said, and writes nothing', async () => {
  const fresh = await sampleYear();
  await pick(fresh.store, BLOCK_A, { id: 'fakeDocId0001', name: 'x' });
  await assertNoWrite(fresh.store, fresh.backend, () => {
    type(fresh.store, BLOCK_A, '  ');
    const out = print.renamePromptAssignment(fresh.store, BLOCK_A);
    assert.deepEqual(out, { ok: false, reason: 'empty' });
  });
  assert.ok(els.printAssignField.classList.contains('invalid'));
  assert.equal(els.printAssignError.textContent, '✕ An assignment needs a title. Type one, then Rename.');
  assert.equal(document.activeElement, els.printAssignTitle);
});

/* ── 3. read from the code and the markup ──────────────────────────────────────────────────── */

const imports = (s) => [...code(s).matchAll(/\bimport\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]/g)]
  .map((m) => m[1] || m[2]);

await check('assignments.js imports ids.js, the core\'s id rule and year-document.js only, and touches no DOM or storage', () => {
  assert.deepEqual(imports(read('shell/assignments.js')), ['./ids.js', '../core/logic/ids.js', './year-document.js']);
  const src = code(read('shell/assignments.js'));
  assert.ok(!/(?<![-\w])document\b/.test(src), 'document (the DOM; year-document.js is a file name)');
  for (const api of ['window', 'localStorage', 'sessionStorage', 'indexedDB', 'fetch', 'location', 'history'])
    assert.ok(!new RegExp(`\\b${api}\\b`).test(src), api);
});

await check('print-assignment.js writes only through renameAssignment(): no update(), no storage, no network', () => {
  assert.deepEqual(imports(read('shell/print-assignment.js')), ['./live-region.js', './assignments.js']);
  const src = code(read('shell/print-assignment.js'));
  for (const api of ['update', 'addAssignment', 'localStorage', 'sessionStorage', 'indexedDB', 'caches', 'fetch', 'setPref', 'location', 'history'])
    assert.ok(!new RegExp(`\\b${api}\\b`).test(src), api);
  assert.equal((src.match(/\brenameAssignment\(/g) || []).length, 1, 'one call, in renameFromStep()');
});

await check('Rename is a write, so it is on WRITE_CONTROLS; the title field is not (a new title is no write)', () => {
  const list = WRITE_CONTROLS.split(',').map((s) => s.trim());
  assert.ok(list.includes('[data-print-assignment-rename]'));
  assert.ok(!list.includes('[data-print-assignment-title]'));
});

await check('shell.js routes Rename, the title\'s input and focusout, and Enter in the field to a shown Rename', () => {
  const src = code(read('shell/shell.js'));
  assert.match(src, /if \(target\.closest\('\[data-print-assignment-rename\]'\)\) \{ renamePromptAssignment\(store, current\(\)\.classId\); return; \}/);
  assert.match(src, /if \(assignTitle\) typePromptAssignmentTitle\(store, current\(\)\.classId, assignTitle\);/);
  assert.match(src, /document\.addEventListener\('focusout'[\s\S]*?leavePromptAssignmentTitle\(store, current\(\)\.classId\)/);
  assert.match(src, /target\.closest\('\[data-print-assignment-title\]'\) \? 'printAssignRenameBtn'/);
  assert.match(src, /!button\.classList\.contains\('hidden'\)\) button\.click\(\)/);
  /* The read-only guard comes before Rename's route. */
  assert.ok(src.indexOf("if (readOnly && target.closest(WRITE_CONTROLS))") < src.indexOf("[data-print-assignment-rename]"));
});

await check('the markup: the step after the tab step, hidden; a labelled, required field (FORM-01, -05, -06); Rename hidden', () => {
  const html = read('index.html').replace(/<!--[\s\S]*?-->/g, '');
  const at = html.indexOf('<section data-screen-panel="print"');
  const panel = html.slice(at, html.indexOf('</section>', at));
  assert.ok(panel.indexOf('id="printTabStep"') < panel.indexOf('id="printAssignStep"'), 'after the tab step');
  assert.match(panel, /<div class="print-assign-step hidden" id="printAssignStep">/);
  assert.match(panel, /<label class="field-label" for="printAssignTitle">Assignment title <span class="req" aria-hidden="true">\*<\/span><\/label>/);
  assert.match(panel, /<input class="field-input" type="text" id="printAssignTitle" data-print-assignment-title required autocomplete="off"\s+aria-describedby="printAssignHint printAssignError">/);
  assert.match(panel, /<button class="class-action-btn hidden" type="button" id="printAssignRenameBtn" data-print-assignment-rename aria-label="Rename the assignment">Rename<\/button>/);
  assert.match(panel, /<p class="pf-tab-status" id="printAssignStatus" tabindex="-1"><\/p>/);
  assert.match(panel, /<div class="field-error hidden" id="printAssignError"><\/div>/);
});

await check('the coarse block covers the step: the field 44px/16px, Rename 44px, its lines at 13px', () => {
  const css = read('shell/shell.css');
  const coarse = css.slice(css.indexOf('@media (pointer: coarse)'), css.indexOf('@media (max-width: 1024px)'));
  assert.match(coarse, /\.field-input, \.field-select \{ min-height: 44px; font-size: 16px; \}/);
  assert.match(coarse, /\.class-action-btn \{ min-height: 44px;/);
  assert.match(coarse, /\.print-assign-step \.field-hint, \.print-assign-step \.field-error \{ font-size: 13px; \}/);
});

await check('the service worker caches assignments.js and print-assignment.js', () => {
  const sw = read('sw.js');
  const list = sw.slice(sw.indexOf('const SHELL = ['), sw.indexOf('];', sw.indexOf('const SHELL = [')));
  assert.ok(list.includes("'./shell/assignments.js'"));
  assert.ok(list.includes("'./shell/print-assignment.js'"));
});

await new Promise((r) => realSetTimeout(r, 50));
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
