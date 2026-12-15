/* Backup and restore (WO-1.7), in bare Node: app/shell/backup-file.js (the file, its checks, the counts
   and the nag rule), the store's restore() and readStored() in app/shell/store.js, and app/shell/backup.js
   (the screen) against a small stand-in for the page.

   The year documents are the fictional fixtures in data/samples/ (README there), plus documents made
   here. The store runs over an in-memory backend whose put() copies synchronously, as IndexedDB's does.
   What this cannot prove is a real download landing in a real Downloads folder, a real drag, and
   IndexedDB itself: TESTING.md § WO-1.7 does those in a browser.

   Run:  node tools/tests/backup.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SAMPLES = join(REPO, 'data', 'samples');
const sample = (name) => readFileSync(join(SAMPLES, name), 'utf8');

/* ── the page, as little of it as backup.js, modal.js, prefs.js and live-region.js touch ── */

const storage = new Map();
globalThis.localStorage = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => { storage.set(k, String(v)); },
};

class FakeElement {
  constructor(tag, id) {
    this.tagName = tag; this.id = id || ''; this.ownText = ''; this.value = ''; this.disabled = false;
    this.children = []; this.parent = null; this.attrs = {}; this.href = ''; this.download = '';
    this.classes = new Set();
    const self = this;
    this.classList = {
      add: (c) => self.classes.add(c), remove: (c) => self.classes.delete(c),
      contains: (c) => self.classes.has(c),
      toggle: (c, on) => { const want = on === undefined ? !self.classes.has(c) : !!on; if (want) self.classes.add(c); else self.classes.delete(c); return want; },
    };
  }
  /* As the DOM's: setting textContent replaces every child. */
  get textContent() { return this.ownText; }
  set textContent(v) { this.ownText = String(v); for (const c of this.children) c.parent = null; this.children = []; }
  get className() { return [...this.classes].join(' '); }
  set className(v) { this.classes = new Set(String(v).split(/\s+/).filter(Boolean)); }
  append(...kids) { for (const k of kids) { k.parent = this; this.children.push(k); } }
  appendChild(k) { this.append(k); return k; }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); this.parent = null; }
  contains(other) { for (let n = other; n; n = n.parent) if (n === this) return true; return false; }
  focus() { page.activeElement = this; }
  click() { page.clicks.push({ href: this.href, download: this.download }); }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener() {}
  removeEventListener() {}
  querySelector() { return null; }
  querySelectorAll() { return []; }
  get text() { return this.textContent + this.children.map((c) => ' ' + c.text).join(''); }
}

const IDS = ['settingsModal', 'settingsTitle', 'settingsMain', 'restoreConfirm', 'backupStatus', 'restoreStatus',
  'backupLast', 'backupDownloadBtn', 'backupFile', 'backupDrop', 'backupNag', 'backupNagLead', 'restoreLead',
  'restoreCompare', 'restoreNote', 'restoreKeepBtn', 'restoreCancelBtn', 'restoreConfirmBtn', 'srLive',
  'storageKept'];
const page = { els: {}, activeElement: null, clicks: [], blobs: [] };
function resetPage() {
  page.els = {}; page.clicks = []; page.blobs = []; page.activeElement = null;
  for (const id of IDS) page.els[id] = new FakeElement('div', id);
  page.els.settingsModal.classList.add('hidden');
  page.els.restoreConfirm.classList.add('hidden');
  page.els.backupNag.classList.add('hidden');
}
resetPage();
globalThis.document = {
  getElementById: (id) => page.els[id] || null,
  createElement: (tag) => new FakeElement(tag),
  body: new FakeElement('body'),
  get activeElement() { return page.activeElement; },
  querySelector: () => null,
  addEventListener: () => {},
};
globalThis.URL.createObjectURL = (blob) => { page.blobs.push(blob); return 'blob:fake/' + page.blobs.length; };
globalThis.URL.revokeObjectURL = () => {};
/* backup.js revokes a download's blob: address a minute later; that timer must not hold the test open. */
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...rest) => { const t = realSetTimeout(fn, ms, ...rest); t.unref(); return t; };

const {
  parseBackup, backupFileName, backupText, describe, hasSomethingToLose, nagDue, displayDate,
  isPortfoliosDocument, looksLikePlanbookBackup, UNCHANGED, NAG_AFTER_MS, PLANBOOK_ONLY,
} = await import('../../app/shell/backup-file.js');
const { createStore } = await import('../../app/shell/store.js');
const { newYearDocument, SCHEMA_VERSION } = await import('../../app/shell/year-document.js');
const backup = await import('../../app/shell/backup.js');
const { getPref } = await import('../../app/shell/prefs.js');
const { askToKeep, keptWords } = await import('../../app/shell/persist.js');

let failures = 0;
const results = [];
const check = async (label, fn) => {
  try { await fn(); results.push(`  ok    ${label}`); }
  catch (e) { failures++; results.push(`  FAIL  ${label}  — ${e.stack || e.message}`); }
};

/* ── fakes: the clock and the backend, store.test.mjs's ─────────────────── */

const settle = () => new Promise((r) => setImmediate(r));

function memoryBackend() {
  const records = new Map();
  const b = {
    records, puts: 0, failing: 0,
    async get(year) { const r = records.get(year); return r ? structuredClone(r) : undefined; },
    async keys() { return [...records.keys()]; },
    put(doc) {
      if (b.failing > 0) { b.failing--; return Promise.reject(new Error('simulated: QuotaExceededError')); }
      const copy = structuredClone(doc);
      b.puts++;
      records.set(copy.year, copy);
      return Promise.resolve();
    },
  };
  return b;
}

/* Timers fire on the next turn whatever their delay (a restore and a flush are what is under test here,
   not the debounce, which store.test.mjs proves), and the clock is pinned. */
function makeStore(backend, { now = new Date(2026, 11, 14, 8, 40, 0), prefs = { year: '' } } = {}) {
  let seq = 0;
  return createStore({
    backend,
    rememberYear: (y) => { prefs.year = y; },
    rememberedYear: () => prefs.year,
    setTimer: (fn) => setImmediate(fn),
    clearTimer: (t) => clearImmediate(t),
    now: () => now,
    uuid: () => 'test-doc-' + (++seq),
    log: { error: () => {}, info: () => {} },
  });
}

const CONTENT = (doc) => { const c = structuredClone(doc); delete c.rev; delete c.updatedAt; return c; };
const SAMPLE_TEXT = sample('portfolios-2026-2027-sample-backup.json');
const SAMPLE = JSON.parse(SAMPLE_TEXT);

/* ── the file ───────────────────────────────────────────────────────────── */

await check('the file name carries the year and the date, and nothing about any student', () => {
  const name = backupFileName('2026-2027', new Date(2026, 11, 14, 8, 40));
  assert.equal(name, 'Portfolios 2026-2027 backup 2026-12-14.json');
  assert.equal(backupFileName('2026-2027', new Date(2027, 0, 3), 'before restore'),
    'Portfolios 2026-2027 backup 2027-01-03 before restore.json');
  for (const s of SAMPLE.students) {
    for (const v of [s.id, s.first, s.last, s.folderId]) if (v) assert.ok(!name.includes(v), v);
  }
});

await check('the file is the whole document, pretty-printed, with nothing filtered out', () => {
  const text = backupText(SAMPLE);
  assert.deepEqual(JSON.parse(text), SAMPLE);
  assert.ok(text.includes('\n  "students": ['));
  /* What the backup screen says the file holds is genuinely in it: names, ids, folder ids, history. */
  for (const piece of ['"first": "Ivy"', '"id": "K7M3QX"', '"folderId": "fakeFolderId0001"', '"prints": [', '"filings": [']) {
    assert.ok(text.includes(piece), piece);
  }
});

/* ── recognising and refusing ───────────────────────────────────────────── */

await check('the sample Portfolios backup is recognised, checked and read whole', () => {
  const { doc, applied } = parseBackup(SAMPLE_TEXT, 'sample.json');
  assert.deepEqual(doc, SAMPLE);
  assert.deepEqual(applied, []);
});

await check('ours is checked first: a Portfolios document also matches the Planbook fingerprint', () => {
  /* rubricPrint §26's detection-order lesson: the general test says yes to both, so order decides. */
  assert.equal(looksLikePlanbookBackup(SAMPLE), true);
  assert.equal(isPortfoliosDocument(SAMPLE), true);
  const planbook = JSON.parse(sample('planbook-shaped-backup.json'));
  assert.equal(isPortfoliosDocument(planbook), false);
  assert.equal(looksLikePlanbookBackup(planbook), true);
  /* Any one of Planbook's own keys makes it Planbook's, even with a portfolios block in it. */
  for (const key of PLANBOOK_ONLY) {
    assert.equal(isPortfoliosDocument({ ...SAMPLE, [key]: {} }), false, key);
  }
});

const refusal = (text, name) => {
  try { parseBackup(text, name); } catch (e) { return e; }
  throw new Error('not refused: ' + name);
};

await check('a malformed file, a non-Portfolios JSON file and a Planbook backup: three kinds, three messages', () => {
  const malformed = refusal(sample('malformed-backup.json'), 'malformed-backup.json');
  const foreign = refusal(sample('not-a-portfolios-backup.json'), 'not-a-portfolios-backup.json');
  const planbook = refusal(sample('planbook-shaped-backup.json'), 'planbook-shaped-backup.json');
  assert.equal(malformed.kind, 'malformed');
  assert.equal(foreign.kind, 'not-portfolios');
  assert.equal(planbook.kind, 'planbook');
  assert.match(malformed.message, /could not be read: it is not a JSON file, or it is a damaged one/);
  assert.match(foreign.message, /is JSON, but it is not a Portfolios backup/);
  assert.match(planbook.message, /is a Planbook backup, not a Portfolios one/);
  const messages = [malformed, foreign, planbook].map((e) => e.message);
  assert.equal(new Set(messages).size, 3);
  for (const m of messages) assert.ok(m.endsWith(UNCHANGED), m);
  assert.equal(UNCHANGED, ' Nothing on this computer has been changed.');
});

await check('a backup from a newer schemaVersion is refused by the migration ladder, not half-loaded', () => {
  const e = refusal(sample('portfolios-newer-schema-backup.json'), 'newer.json');
  assert.equal(e.kind, 'newer');
  assert.match(e.message, /written by a newer version of Portfolios \(schema 2, this build reads 1\)/);
  assert.ok(e.message.endsWith(UNCHANGED));
  assert.equal(SCHEMA_VERSION, 1);
});

await check('the other refusals each say what is wrong, and end with the same sentence', () => {
  const cases = [
    ['', 'empty'],
    ['   \n', 'empty'],
    ['[1, 2]', 'not-portfolios'],
    ['42', 'not-portfolios'],
    ['null', 'not-portfolios'],
    [JSON.stringify({ ...SAMPLE, year: '' }), 'shape'],
    [JSON.stringify({ ...SAMPLE, year: 'Sample Block A' }), 'shape'],
    [JSON.stringify((({ schemaVersion, ...rest }) => rest)(SAMPLE)), 'shape'],
    [JSON.stringify((({ students, ...rest }) => rest)(SAMPLE)), 'shape'],
    [JSON.stringify({ ...SAMPLE, classes: {} }), 'shape'],
    [JSON.stringify({ ...SAMPLE, rev: '7' }), 'shape'],
    [JSON.stringify({ ...SAMPLE, portfolios: [] }), 'shape'],
    [JSON.stringify({ ...SAMPLE, students: ['K7M3QX'] }), 'shape'],
    [JSON.stringify({ ...SAMPLE, classes: [{ name: 'Sample Block A' }] }), 'shape'],
  ];
  for (const [text, kind] of cases) {
    const e = refusal(text, 'case.json');
    assert.equal(e.kind, kind, text.slice(0, 60));
    assert.ok(e.message.startsWith('“case.json”'), e.message);
    assert.ok(e.message.endsWith(UNCHANGED), e.message);
  }
});

await check('unknown extra keys are kept, and a tolerant year spelling is filed under the strict one', () => {
  const { doc } = parseBackup(JSON.stringify({ ...SAMPLE, laterField: { kept: true }, year: '2026-27' }));
  assert.deepEqual(doc.laterField, { kept: true });
  assert.equal(doc.year, '2026-2027');
});

/* ── counts and the nag ─────────────────────────────────────────────────── */

await check('the confirmation counts: year, classes, students, folders, prints, filings, date', () => {
  assert.deepEqual(describe(SAMPLE), {
    year: '2026-2027', classes: 2, students: 4, folders: 3, assignments: 1, prints: 1, filings: 2,
    updatedAt: '2026-12-10T15:20:00-05:00', rev: 7,
  });
  const empty = newYearDocument('2027-2028', { uuid: () => 'x', now: () => new Date(2026, 11, 14) });
  assert.deepEqual(
    [describe(empty).classes, describe(empty).students, describe(empty).prints, describe(empty).filings],
    [0, 0, 0, 0]);
});

await check('dates read as the style book writes them (VOICE-06)', () => {
  assert.equal(displayDate(new Date(2026, 11, 10, 15, 20).getTime()), 'Dec 10, 2026, 3:20 pm');
  assert.equal(displayDate(new Date(2027, 2, 4, 0, 5).getTime()), 'Mar 4, 2027, 12:05 am');
  assert.equal(displayDate('not a date'), 'an unknown date');
});

await check('"something to lose" is any student, any folder, any print, any filing, and nothing else', () => {
  const base = newYearDocument('2026-2027', { uuid: () => 'x', now: () => new Date(2026, 11, 14) });
  assert.equal(hasSomethingToLose(base), false);
  assert.equal(hasSomethingToLose({ ...base, classes: [{ id: 'c_x', name: 'Sample', roster: [] }] }), false);
  assert.equal(hasSomethingToLose({ ...base, assignments: [{ id: 'a_x', title: 'Sample' }] }), false);
  assert.equal(hasSomethingToLose({ ...base, portfolios: {} }), false);
  assert.equal(hasSomethingToLose({ ...base, students: [{ id: 'K7M3QX', first: 'Ivy', last: 'Sample' }] }), true);
  assert.equal(hasSomethingToLose({ ...base, portfolios: { prints: [{ id: 'pj_x' }] } }), true);
  assert.equal(hasSomethingToLose({ ...base, portfolios: { filings: [{ id: 'fl_x' }] } }), true);
  assert.equal(hasSomethingToLose(SAMPLE), true);
  assert.equal(hasSomethingToLose(null), false);
});

await check('the nag: due past 7 days on a year with something to lose, never on an empty one', () => {
  const now = new Date(2026, 11, 14, 8, 40).getTime();
  const empty = newYearDocument('2026-2027', { uuid: () => 'x', now: () => new Date(now) });
  assert.equal(nagDue({ doc: SAMPLE, lastAt: 0, now }), true, 'never downloaded');
  assert.equal(nagDue({ doc: SAMPLE, lastAt: now - NAG_AFTER_MS - 1, now }), true, 'past 7 days');
  assert.equal(nagDue({ doc: SAMPLE, lastAt: now - NAG_AFTER_MS, now }), false, 'exactly 7 days');
  assert.equal(nagDue({ doc: SAMPLE, lastAt: now - 60000, now }), false, 'a minute ago');
  assert.equal(nagDue({ doc: SAMPLE, lastAt: now + 86400000, now }), true, 'a clock that was wrong');
  assert.equal(nagDue({ doc: empty, lastAt: 0, now }), false, 'empty, never downloaded');
  assert.equal(nagDue({ doc: empty, lastAt: now - 30 * 86400000, now }), false, 'empty, a month');
});

/* ── the swap ───────────────────────────────────────────────────────────── */

await check('download → clear site data → restore: the document comes back identical in content', async () => {
  /* The laptop with a year in it: the sample, restored into a store, then a change made there. */
  const laptop = memoryBackend();
  const before = makeStore(laptop);
  await before.boot();
  await before.restore(parseBackup(SAMPLE_TEXT).doc);
  before.update((d) => { d.students[3].folderId = 'fakeFolderId0004'; });
  await before.flush();
  const held = before.getDoc();

  /* The download: what downloadBackup() writes is backupText() of the open document after a flush. */
  const file = backupText(held);

  /* Clear site data: a new, empty backend. A launch creates an empty current year. */
  const wiped = memoryBackend();
  const after = makeStore(wiped);
  await after.boot();
  assert.equal(after.getDoc().students.length, 0);

  const back = await after.restore(parseBackup(file, 'download.json').doc);
  assert.deepEqual(CONTENT(back), CONTENT(held));
  assert.deepEqual(CONTENT(wiped.records.get('2026-2027')), CONTENT(held));
  /* rev and updatedAt move by design: max(this computer's, the file's) + 1, stamped now. */
  assert.equal(back.rev, held.rev + 1);
  assert.match(back.updatedAt, /^2026-12-14T08:40:00[+-]\d{2}:\d{2}$/);
});

await check('a restore never writes into the open document: a new object, and nothing moves if the write fails', async () => {
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  const open = store.getDoc();
  const openCopy = structuredClone(open);
  const storedBefore = structuredClone(backend.records.get(open.year));

  backend.failing = 1;
  await assert.rejects(store.restore(parseBackup(SAMPLE_TEXT).doc), /QuotaExceededError/);
  assert.equal(store.getDoc(), open, 'the open document is still the same object');
  assert.deepEqual(store.getDoc(), openCopy, 'and unchanged');
  assert.deepEqual(backend.records.get(open.year), storedBefore, 'the stored record is unchanged');

  const incoming = parseBackup(SAMPLE_TEXT).doc;
  const incomingCopy = structuredClone(incoming);
  const restored = await store.restore(incoming);
  assert.notEqual(restored, open);
  assert.notEqual(restored, incoming, 'the caller\'s object is copied, not adopted');
  assert.deepEqual(incoming, incomingCopy, 'and not changed');
  assert.deepEqual(open, openCopy, 'the old open document was never written into');
});

await check('rev never goes backwards: max(stored, file) + 1', async () => {
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  const high = { ...structuredClone(SAMPLE), rev: 3 };
  backend.records.set('2026-2027', { ...structuredClone(SAMPLE), rev: 40 });
  assert.equal((await store.restore(high)).rev, 41);
  assert.equal((await store.restore({ ...structuredClone(SAMPLE), rev: 90 })).rev, 91);
});

await check('the year named in the file is replaced and opened; the open year is not touched', async () => {
  const prefs = { year: '' };
  const backend = memoryBackend();
  const store = makeStore(backend, { prefs, now: new Date(2027, 8, 1) });
  await store.boot();
  assert.equal(store.getDoc().year, '2027-2028');
  const other = structuredClone(backend.records.get('2027-2028'));
  await store.restore(parseBackup(SAMPLE_TEXT).doc);
  assert.equal(store.getDoc().year, '2026-2027');
  assert.equal(prefs.year, '2026-2027', 'remembered, so a reload reopens it');
  assert.deepEqual(backend.records.get('2027-2028'), other);
  assert.deepEqual((await store.listYears()), ['2026-2027', '2027-2028']);
});

await check('a restore is refused while the open year has a change that will not save', async () => {
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  store.update((d) => { d.testProbe = 'unsaved'; });
  backend.failing = 2;
  await assert.rejects(store.restore(parseBackup(SAMPLE_TEXT).doc), /would throw that change away/);
  assert.equal(store.getDoc().testProbe, 'unsaved');
  assert.equal(store.getDoc().students.length, 0);
});

await check('readStored() reads a record raw, without opening or migrating it', async () => {
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  const open = store.getDoc();
  backend.records.set('2030-2031', { ...structuredClone(SAMPLE), year: '2030-2031', schemaVersion: 9 });
  const raw = await store.readStored('2030-2031');
  assert.equal(raw.schemaVersion, 9);
  assert.equal(store.getDoc(), open);
  assert.equal(await store.readStored('1999-2000'), undefined);
});

/* ── the screen (backup.js), against the stand-in page ──────────────────── */

const DAY = 86400000;

await check('the confirmation names both sides with counts and dates before anything is replaced', async () => {
  resetPage();
  storage.clear();
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  store.update((d) => { d.students.push({ id: 'Q3W4E5', idFrom: 'random', first: 'Pia', last: 'Sample' }); });
  await store.flush();
  const puts = backend.puts;
  const open = store.getDoc();
  const openCopy = structuredClone(open);

  backup.openSettings(store);
  assert.equal(await backup.restoreFromText(store, SAMPLE_TEXT, 'sample.json'), true);
  assert.equal(page.els.settingsMain.classList.contains('hidden'), true, 'the main view is replaced (MODAL-06)');
  assert.equal(page.els.restoreConfirm.classList.contains('hidden'), false);
  assert.equal(page.els.settingsTitle.textContent, 'Replace 2026-2027?');
  assert.equal(page.els.restoreConfirmBtn.textContent, 'Replace 2026-2027');
  assert.ok(page.els.restoreConfirmBtn.classList.contains('danger'));
  assert.equal(page.activeElement, page.els.restoreCancelBtn, 'Cancel has focus on arrival');
  assert.match(page.els.restoreLead.textContent, /What is here now is overwritten/);

  const [now, file] = page.els.restoreCompare.children.map((c) => c.text);
  assert.match(now, /On this computer now/);
  assert.match(now, /0 classes · 1 student/);
  assert.match(now, /0 students with a Drive folder/);
  assert.match(now, /0 prints · 0 filings/);
  assert.match(now, /Last changed Dec 14, 2026, 8:40 am/);
  assert.match(file, /In the backup file/);
  assert.match(file, /2 classes · 4 students/);
  assert.match(file, /3 students with a Drive folder/);
  assert.match(file, /1 print · 2 filings/);
  assert.match(file, /Last changed Dec 10, 2026, \d+:20 [ap]m/);

  assert.equal(backend.puts, puts, 'nothing written by reading, checking and asking');
  assert.equal(store.getDoc(), open);
  assert.deepEqual(store.getDoc(), openCopy);
});

await check('Cancel leaves the document untouched, and says so', async () => {
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  const open = store.getDoc();
  const openCopy = structuredClone(open);
  const storedCopy = structuredClone(backend.records.get(open.year));
  const puts = backend.puts;
  backup.openSettings(store);
  await backup.restoreFromText(store, SAMPLE_TEXT, 'sample.json');
  backup.cancelRestore();
  assert.equal(page.els.settingsMain.classList.contains('hidden'), false);
  assert.equal(page.els.restoreConfirm.classList.contains('hidden'), true);
  assert.equal(page.els.backupStatus.textContent, '✓ Restore cancelled. Nothing on this computer has been changed.');
  /* The confirmation's button does nothing once the question is gone. */
  assert.equal(await backup.confirmRestore(store), false);
  assert.equal(backend.puts, puts);
  assert.equal(store.getDoc(), open);
  assert.deepEqual(store.getDoc(), openCopy);
  assert.deepEqual(backend.records.get(open.year), storedCopy);
});

await check('each refused file shows its own message on screen, and nothing half-applies', async () => {
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  const openCopy = structuredClone(store.getDoc());
  const puts = backend.puts;
  const seen = [];
  for (const name of ['malformed-backup.json', 'not-a-portfolios-backup.json', 'planbook-shaped-backup.json',
    'portfolios-newer-schema-backup.json']) {
    backup.openSettings(store);
    assert.equal(await backup.restoreFromText(store, sample(name), name), false);
    assert.equal(page.els.restoreConfirm.classList.contains('hidden'), true, 'no confirmation for ' + name);
    const msg = page.els.backupStatus.textContent;
    assert.ok(page.els.backupStatus.classList.contains('error'));
    assert.ok(msg.startsWith('✕ “' + name + '”'), msg);
    assert.ok(msg.endsWith('Nothing on this computer has been changed.'), msg);
    seen.push(msg);
    assert.equal(await backup.confirmRestore(store), false);
  }
  assert.equal(new Set(seen).size, 4);
  assert.equal(backend.puts, puts);
  assert.deepEqual(store.getDoc(), openCopy);
});

await check('Replace restores, opens the year and reports it; "Download what is here first" leaves the question open', async () => {
  storage.clear();
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  store.update((d) => { d.students.push({ id: 'Q3W4E5', idFrom: 'random', first: 'Pia', last: 'Sample' }); });
  backup.openSettings(store);
  await backup.restoreFromText(store, SAMPLE_TEXT, 'sample.json');
  assert.equal(page.els.restoreKeepBtn.classList.contains('hidden'), false);
  page.clicks = [];
  assert.equal(await backup.downloadReplaced(store), true);
  assert.equal(page.clicks.length, 1);
  assert.match(page.clicks[0].download, /^Portfolios 2026-2027 backup \d{4}-\d{2}-\d{2} before restore\.json$/);
  const kept = JSON.parse(await page.blobs[page.blobs.length - 1].text());
  assert.equal(kept.students[0].first, 'Pia', 'the copy is the year about to be replaced, with its unsaved change');
  assert.equal(page.els.restoreConfirm.classList.contains('hidden'), false, 'still asking');
  assert.equal(store.getDoc().students.length, 1);

  assert.equal(await backup.confirmRestore(store), true);
  assert.deepEqual(CONTENT(store.getDoc()), CONTENT(SAMPLE));
  assert.equal(page.els.restoreConfirm.classList.contains('hidden'), true);
  assert.equal(page.els.backupStatus.textContent,
    '✓ Restored 2026-2027 from “sample.json”: 2 classes, 4 students, 1 print and 2 filings. It is the year open now.');
});

await check('adding a year that is not here says so, and its button is not the red one', async () => {
  const backend = memoryBackend();
  const store = makeStore(backend, { now: new Date(2027, 8, 1) });
  await store.boot();
  backup.openSettings(store);
  await backup.restoreFromText(store, SAMPLE_TEXT, 'sample.json');
  assert.equal(page.els.restoreConfirmBtn.textContent, 'Add 2026-2027');
  assert.ok(!page.els.restoreConfirmBtn.classList.contains('danger'));
  assert.equal(page.els.restoreKeepBtn.classList.contains('hidden'), true);
  assert.match(page.els.restoreNote.textContent, /The year you have open, 2027-2028, is not touched/);
  assert.match(page.els.restoreCompare.children[0].text, /Nothing for 2026-2027 is stored here/);
});

await check('the nag on screen: up past 7 days with something to lose, down when empty, cleared by a download', async () => {
  resetPage();
  storage.clear();
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  const now = Date.now();
  const nag = page.els.backupNag;

  backup.refreshBackupNag(store, now);
  assert.ok(nag.classList.contains('hidden'), 'an empty year: down');

  await store.restore(parseBackup(SAMPLE_TEXT).doc);
  backup.refreshBackupNag(store, now);
  assert.ok(!nag.classList.contains('hidden'), 'something to lose, never downloaded: up');
  assert.equal(page.els.backupNagLead.textContent, 'There is no backup of 2026-2027 from this browser yet.');

  page.clicks = [];
  assert.equal(await backup.downloadBackup(store), true);
  assert.equal(page.clicks.length, 1);
  assert.match(page.clicks[0].download, /^Portfolios 2026-2027 backup \d{4}-\d{2}-\d{2}\.json$/);
  assert.match(page.clicks[0].href, /^blob:/);
  assert.ok(nag.classList.contains('hidden'), 'a download clears it');
  const stamped = getPref('lastBackupAt')['2026-2027'];
  assert.ok(Math.abs(stamped - Date.now()) < 5000);
  assert.deepEqual(Object.keys(JSON.parse(storage.get('portfolios_lastBackupAt'))), ['2026-2027'],
    'the preference holds a year label and a time, nothing else');

  backup.refreshBackupNag(store, stamped + 7 * DAY + 1);
  assert.ok(!nag.classList.contains('hidden'), 'past 7 days: up again');
  assert.equal(page.els.backupNagLead.textContent, 'Your last 2026-2027 backup was 7 days ago.');
  backup.refreshBackupNag(store, stamped + 6 * DAY);
  assert.ok(nag.classList.contains('hidden'), 'six days: down');

  /* The file that download handed over restores. */
  const text = await page.blobs[0].text();
  assert.deepEqual(CONTENT(parseBackup(text).doc), CONTENT(store.getDoc()));
});

/* ── WO-1.16: the id checks on a restore, the fields dropped, the storage kept ── */

await check('a backup with two students sharing an id, or an id holding a space, is refused by name', () => {
  const dup = refusal(sample('portfolios-refused-duplicate-id-backup.json'), 'dup.json');
  assert.equal(dup.kind, 'shape');
  assert.match(dup.message, /2 students with the id “K7M3QX”/);
  assert.ok(dup.message.endsWith(UNCHANGED));
  const bad = refusal(sample('portfolios-refused-bad-id-backup.json'), 'bad.json');
  assert.equal(bad.kind, 'shape');
  assert.match(bad.message, /“H2N 5ZC” has a space \(U\+0020\) in it/);
  assert.ok(bad.message.endsWith(UNCHANGED));
  const long = refusal(JSON.stringify({ ...SAMPLE, students: [{ ...SAMPLE.students[0], id: 'A'.repeat(25) }] }), 'long.json');
  assert.equal(long.kind, 'shape');
  assert.match(long.message, /25 characters long/);
});

await check('a refused backup leaves the open year as it was: nothing read in, nothing written', async () => {
  resetPage();
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  const open = store.getDoc();
  const openCopy = structuredClone(open);
  const storedCopy = structuredClone(backend.records.get(open.year));
  const puts = backend.puts;
  for (const name of ['portfolios-refused-duplicate-id-backup.json', 'portfolios-refused-bad-id-backup.json']) {
    backup.openSettings(store);
    assert.equal(await backup.restoreFromText(store, sample(name), name), false);
    assert.equal(page.els.restoreConfirm.classList.contains('hidden'), true, 'no confirmation offered');
    assert.ok(page.els.backupStatus.classList.contains('error'));
    assert.equal(await backup.confirmRestore(store), false);
  }
  assert.equal(backend.puts, puts);
  assert.equal(store.getDoc(), open);
  assert.deepEqual(store.getDoc(), openCopy);
  assert.deepEqual(backend.records.get(open.year), storedCopy);
});

await check('fields inside a student that data-model.md does not name are dropped, counted and said', async () => {
  const text = sample('portfolios-extra-student-field-backup.json');
  const parsed = parseBackup(text, 'extra.json');
  assert.equal(parsed.dropped, 3);
  for (const s of parsed.doc.students) {
    assert.deepEqual(Object.keys(s).filter((k) => !['id', 'idFrom', 'first', 'last', 'folderId', 'folderName'].includes(k)), []);
  }
  assert.equal(parseBackup(SAMPLE_TEXT).dropped, 0, 'the clean sample loses nothing');

  resetPage();
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  backup.openSettings(store);
  assert.equal(await backup.restoreFromText(store, text, 'extra.json'), true);
  const file = page.els.restoreCompare.children[1].text;
  assert.match(file, /3 fields inside student records that Portfolios does not keep will be removed/);
  assert.equal(await backup.confirmRestore(store), true);
  const stored = backend.records.get('2026-2027');
  assert.equal(stored.students[0].nickname, undefined);
  assert.equal(stored.students[0].testNote, undefined);
  assert.equal(stored.students[3].seat, undefined);
  assert.equal(stored.students[0].folderId, SAMPLE.students[0].folderId, 'the named fields are all kept');
});

await check('navigator.storage.persist() is asked once, and each answer has its words', async () => {
  let calls = 0;
  assert.equal(await askToKeep({ persist: async () => { calls++; return true; } }), 'kept');
  assert.equal(calls, 1);
  assert.equal(await askToKeep({ persist: async () => false }), 'best-effort');
  assert.equal(await askToKeep({ persist: async () => { throw new Error('refused'); } }), 'unknown');
  assert.equal(await askToKeep(undefined), 'unknown');
  assert.match(keptWords('kept'), /agreed to keep/);
  assert.match(keptWords('best-effort'), /may erase it/);
  assert.match(keptWords('unknown'), /cannot say/);
  assert.match(keptWords('asking'), /Asking/);

  /* shell.js asks exactly once, in the chain after boot. */
  const shell = readFileSync(join(REPO, 'app', 'shell', 'shell.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal((shell.match(/askToKeep\(/g) || []).length, 1, 'one call');
  assert.match(shell, /store\.boot\(\)\.then\([\s\S]*?\}\)\.then\(\(\) => askToKeep\(navigator\.storage\)\)\.then\(setStorageKept\);/);
});

await check('Settings shows whether the storage is kept, beside the backup line', async () => {
  resetPage();
  const store = makeStore(memoryBackend());
  await store.boot();
  backup.openSettings(store);
  assert.match(page.els.storageKept.textContent, /Asking this browser/);
  backup.setStorageKept('best-effort');
  assert.equal(page.els.storageKept.textContent, keptWords('best-effort'));
  backup.setStorageKept('kept');
  backup.openSettings(store);
  assert.equal(page.els.storageKept.textContent, keptWords('kept'));
  const html = readFileSync(join(REPO, 'app', 'index.html'), 'utf8');
  assert.match(html, /id="backupLast"><\/p>\s*(<!--[\s\S]*?-->\s*)?<p class="backup-last" id="storageKept"><\/p>/, 'next to the backup line');
});

for (const r of results) console.log(r);
if (failures) { console.log(`${failures} failed`); process.exitCode = 1; }
