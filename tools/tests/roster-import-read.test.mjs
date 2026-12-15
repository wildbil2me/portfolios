/* A file read that outlives its dialog (WO-1.15): app/shell/roster.js handleImportFile(), in bare Node,
   against a small stand-in for the page (backup.test.mjs's FakeElement, cut down) and the real store
   (app/shell/store.js) on an in-memory backend, with the fictional sample year in data/samples/.

     - a read that finishes after the dialog was cancelled, or cancelled and opened again, does nothing:
       the dialog keeps its own choose view and title, and nothing is announced about the first file;
     - a read overtaken by a second file chosen in the same dialog does nothing; the second one lands;
     - a read with nothing in its way still lands (the control, so the cases above are not passing on a
       stand-in that never draws anything);
     - and, through the same route, what the dialog shows for two more of WO-1.15's items: a file with a
       quote never closed is refused in the choose view, naming the row; the original CSV brought in
       again after a hand id edit draws the warning naming both ids in the class's card.

   What this cannot prove is a real multi-megabyte read on a real iPad, cancelled by a real tap:
   TESTING.md § WO-1.15 does that by hand.

   Run:  node tools/tests/roster-import-read.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const sample = (name) => readFileSync(join(REPO, 'data', 'samples', name), 'utf8');

/* ── the page, as little of it as roster.js, modal.js and live-region.js touch ── */

class FakeElement {
  constructor(tag, id) {
    this.tagName = tag; this.id = id || ''; this.ownText = ''; this.value = ''; this.disabled = false;
    this.children = []; this.parent = null; this.attrs = {}; this.title = '';
    this.classes = new Set();
    const self = this;
    this.classList = {
      add: (c) => self.classes.add(c), remove: (c) => self.classes.delete(c),
      contains: (c) => self.classes.has(c),
      toggle: (c, on) => { const want = on === undefined ? !self.classes.has(c) : !!on; if (want) self.classes.add(c); else self.classes.delete(c); return want; },
    };
  }
  get textContent() { return this.ownText; }
  set textContent(v) { this.ownText = String(v); this.children = []; }
  get className() { return [...this.classes].join(' '); }
  set className(v) { this.classes = new Set(String(v).split(/\s+/).filter(Boolean)); }
  append(...kids) { for (const k of kids) { k.parent = this; this.children.push(k); } }
  focus() {}
  setAttribute(k, v) { this.attrs[k] = v; }
  removeAttribute(k) { delete this.attrs[k]; }
  getAttribute(k) { return this.attrs[k]; }
  addEventListener() {}
  removeEventListener() {}
  querySelector() { return null; }
  querySelectorAll() { return []; }
  get text() { return this.textContent + this.children.map((c) => ' ' + c.text).join(''); }
}

const IDS = ['rosterImportModal', 'rosterImportTitle', 'rosterImportChoose', 'rosterImportCheck',
  'rosterImportPlanbook', 'rosterChooseError', 'rosterChooseFixed', 'rosterFile', 'srLive', 'rosterCheckLead',
  'rosterReconcileWrap', 'rosterReconcile'];
const page = { els: {} };
function resetPage() {
  page.els = {};
  for (const id of IDS) page.els[id] = new FakeElement('div', id);
  for (const id of ['rosterImportModal', 'rosterImportCheck', 'rosterImportPlanbook', 'rosterChooseError']) {
    page.els[id].classList.add('hidden');
  }
}
resetPage();
globalThis.document = {
  getElementById: (id) => page.els[id] || null,
  createElement: (tag) => new FakeElement(tag),
  body: new FakeElement('body'),
  activeElement: null,
  querySelector: () => null,
  addEventListener: () => {},
};
/* live-region.js writes a moment later; that timer must not hold the test open. */
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...rest) => { const t = realSetTimeout(fn, ms, ...rest); t.unref(); return t; };

const roster = await import('../../app/shell/roster.js');
const { closeModal } = await import('../../app/shell/modal.js');
const { createStore } = await import('../../app/shell/store.js');
const { parseBackup } = await import('../../app/shell/backup-file.js');

let failures = 0;
const results = [];
const check = async (label, fn) => {
  try { await fn(); results.push(`  ok    ${label}`); }
  catch (e) { failures++; results.push(`  FAIL  ${label}  — ${e.stack || e.message}`); }
};

function memoryBackend() {
  const records = new Map();
  return {
    records,
    async get(year) { const r = records.get(year); return r ? structuredClone(r) : undefined; },
    async keys() { return [...records.keys()]; },
    put(doc) { records.set(doc.year, structuredClone(doc)); return Promise.resolve(); },
  };
}

/* The 2026-2027 sample year: Sample Block A and Sample Block B. */
async function sampleYear() {
  let seq = 0;
  const prefs = { year: '' };
  const store = createStore({
    backend: memoryBackend(),
    rememberYear: (y) => { prefs.year = y; },
    rememberedYear: () => prefs.year,
    setTimer: (fn) => setImmediate(fn),
    clearTimer: (t) => clearImmediate(t),
    now: () => new Date(2026, 11, 14, 8, 40, 0),
    uuid: () => 'test-doc-' + (++seq),
    log: { error: () => {}, info: () => {} },
  });
  await store.boot();
  await store.restore(parseBackup(sample('portfolios-2026-2027-sample-backup.json'), 'sample.json').doc);
  await store.flush();
  return store;
}

/* A chosen file whose read finishes when the test says so: a large Planbook backup, mid-read. */
function slowFile(name, text, type = '') {
  let finish;
  const done = new Promise((resolve) => { finish = () => resolve(text); });
  return { file: { name, size: text.length, type, text: () => done }, finish };
}
const inputWith = (file) => ({ files: [file], value: 'C:\\fakepath\\' + file.name });
const hidden = (id) => page.els[id].classList.contains('hidden');
const said = () => new Promise((r) => realSetTimeout(() => r(page.els.srLive.textContent), 60));
const opener = new FakeElement('button');
const PLANBOOK = sample('planbook-sample-backup.json');
const CSV = sample('roster-two-periods-with-ids.csv');

await check('cancelled during the read, then a class\'s import opened: the late read lands nowhere, and says nothing', async () => {
  resetPage();
  const store = await sampleYear();
  roster.openImport(store, opener, '');
  const big = slowFile('planbook-year.json', PLANBOOK, 'application/json');
  const reading = roster.handleImportFile(store, inputWith(big.file));
  closeModal('rosterImportModal');                                        // Cancel, mid-read
  const blockA = store.getDoc().classes.find((c) => c.name === 'Sample Block A');
  roster.openImport(store, opener, blockA.id);                            // that class's import
  const title = page.els.rosterImportTitle.textContent;
  page.els.srLive.textContent = '';
  big.finish();
  assert.equal(await reading, false);
  assert.equal(hidden('rosterImportChoose'), false, 'the second dialog left its choose view');
  assert.equal(hidden('rosterImportPlanbook'), true, 'the first file filled the second dialog');
  assert.equal(hidden('rosterImportCheck'), true);
  assert.equal(page.els.rosterImportTitle.textContent, title);
  assert.equal(title, 'Import a class list into Sample Block A');
  assert.equal(hidden('rosterChooseError'), true);
  assert.equal(await said(), '', 'something was announced about the first file');
});

await check('cancelled during the read and not opened again: the late read does nothing', async () => {
  resetPage();
  const store = await sampleYear();
  roster.openImport(store, opener, '');
  const big = slowFile('planbook-year.json', PLANBOOK, 'application/json');
  const reading = roster.handleImportFile(store, inputWith(big.file));
  closeModal('rosterImportModal');
  page.els.srLive.textContent = '';
  big.finish();
  assert.equal(await reading, false);
  assert.equal(hidden('rosterImportPlanbook'), true);
  assert.equal(await said(), '');
});

await check('a second file chosen in the same dialog while the first is read: the first lands nowhere, the second does', async () => {
  resetPage();
  const store = await sampleYear();
  roster.openImport(store, opener, '');
  const first = slowFile('planbook-year.json', PLANBOOK, 'application/json');
  const second = slowFile('periods.csv', CSV);
  const one = roster.handleImportFile(store, inputWith(first.file));
  const two = roster.handleImportFile(store, inputWith(second.file));
  second.finish();
  assert.equal(await two, true);
  assert.equal(hidden('rosterImportCheck'), false);
  first.finish();
  assert.equal(await one, false);
  assert.equal(hidden('rosterImportCheck'), false, 'the first read replaced the second');
  assert.equal(hidden('rosterImportPlanbook'), true);
  assert.equal(page.els.rosterImportTitle.textContent, 'Import “periods.csv”');
});

await check('the control: a read with nothing in its way still fills the dialog', async () => {
  resetPage();
  const store = await sampleYear();
  roster.openImport(store, opener, '');
  const f = slowFile('periods.csv', CSV);
  const reading = roster.handleImportFile(store, inputWith(f.file));
  f.finish();
  assert.equal(await reading, true);
  assert.equal(hidden('rosterImportChoose'), true);
  assert.equal(hidden('rosterImportCheck'), false);
  assert.match(await said(), /read from periods\.csv/);
});

/* ── what the dialog shows for two more of WO-1.15's items ────────────────── */

await check('a file with a quote never closed: the choose view says so, naming the row, and no check view is drawn', async () => {
  resetPage();
  const store = await sampleYear();
  const rev = store.getDoc().rev;
  roster.openImport(store, opener, '');
  const f = slowFile('broken.csv', 'ID,Name,Class\nA1,"Smith, Bob,Block Q\nA2,"Jones, Ann",Block Q\n');
  const reading = roster.handleImportFile(store, inputWith(f.file));
  f.finish();
  assert.equal(await reading, false);
  assert.equal(hidden('rosterChooseError'), false);
  assert.match(page.els.rosterChooseError.textContent, /^✕ Row 2 of that file opens a quote mark/);
  assert.equal(hidden('rosterImportCheck'), true);
  assert.equal(hidden('rosterImportChoose'), false);
  await store.flush();
  assert.equal(store.getDoc().rev, rev, 'something was saved');
});

await check('the original CSV again after a hand id edit: the check view\'s class card warns, naming both ids', async () => {
  resetPage();
  const store = await sampleYear();
  const { readCsvFile, matchHeaders, importRoster } = await import('../../app/shell/roster-csv.js');
  const { editStudentId } = await import('../../app/shell/roster-id-edit.js');
  const before = readCsvFile(sample('roster-reimport-before.csv'));
  assert.equal(importRoster(store, before, matchHeaders(before.headers), '').ok, true);
  assert.equal(editStudentId(store, 'RB2026A', 'HAND7Q').ok, true);
  await store.flush();
  roster.openImport(store, opener, '');
  const f = slowFile('roster-reimport-before.csv', sample('roster-reimport-before.csv'));
  const reading = roster.handleImportFile(store, inputWith(f.file));
  f.finish();
  assert.equal(await reading, true);
  assert.equal(hidden('rosterReconcileWrap'), false);
  const card = page.els.rosterReconcile.text;
  assert.match(card, /⚠ 1 id typed by hand, and the file has the same name under another id/);
  assert.match(card, /Okonkwo, Nadia’s id was changed by hand to “HAND7Q”\. This file has Okonkwo, Nadia under “RB2026A”/);
  /* The add and the removal are still listed, beside the warning. */
  assert.match(card, /New to the year \(1\).*RB2026A/s);
  assert.match(card, /taken off the Sample Block R roster \(1\).*HAND7Q/s);
});

results.forEach((l) => console.log(l));
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
