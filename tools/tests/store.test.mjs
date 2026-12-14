/* The year document store (WO-1.6), in bare Node: app/shell/store.js and app/shell/year-document.js.

   Node has no IndexedDB, so the store is built with createStore() over an in-memory backend and a fake
   clock, both in this file. The backend copies a document on put() synchronously, with
   structuredClone, which is what IndexedDB's put() does, so a function in the document fails here
   with the same DataCloneError it raises in a browser. What this cannot prove is IndexedDB itself
   (indexedDbBackend()) and a real reload: TESTING.md § WO-1.6 does those in a browser.

   No student data: the years, ids and markers below are fictional and live only in this file.

   Run:  node tools/tests/store.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createStore, flushWhenHidden, DEBOUNCE_MS, MAX_WAIT_MS, RETRY_AFTER_MS,
} from '../../app/shell/store.js';
import {
  SCHEMA_VERSION, MIGRATIONS, newYearDocument, currentSchoolYear, normalizeYear, nextSchoolYear,
  yearToOffer, yearToOpen, migrateDocument, localStamp,
} from '../../app/shell/year-document.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

let failures = 0;
const results = [];
const check = async (label, fn) => {
  try { await fn(); results.push(`  ok    ${label}`); }
  catch (e) { failures++; results.push(`  FAIL  ${label}  — ${e.stack || e.message}`); }
};

/* ── fakes ──────────────────────────────────────────────────────────────── */

const settle = () => new Promise((r) => setImmediate(r));

/* Timers that run only when tick() says so, in due order, with every promise settled between them. */
function fakeClock(start = new Date(2026, 11, 14, 8, 40, 0)) {
  let t = start.getTime();
  let seq = 0;
  const timers = new Map();
  return {
    now: () => new Date(t),
    setTimer: (fn, ms) => { const id = ++seq; timers.set(id, { at: t + ms, fn, id }); return id; },
    clearTimer: (id) => { timers.delete(id); },
    pending: () => timers.size,
    async tick(ms) {
      const end = t + ms;
      await settle();
      for (;;) {
        const due = [...timers.values()].filter((x) => x.at <= end)
          .sort((a, b) => a.at - b.at || a.id - b.id)[0];
        if (!due) break;
        timers.delete(due.id);
        t = due.at;
        due.fn();
        await settle();
      }
      t = end;
      await settle();
    },
  };
}

/* IndexedDB's contract, in memory: put() clones synchronously and resolves when "landed". */
function memoryBackend() {
  const records = new Map();
  const b = {
    records,
    puts: 0,
    failing: 0,
    async get(year) { const r = records.get(year); return r ? structuredClone(r) : undefined; },
    async keys() { return [...records.keys()]; },
    put(doc) {
      if (b.failing > 0) { b.failing--; return Promise.reject(new Error('simulated: QuotaExceededError')); }
      const copy = structuredClone(doc);   // throws DataCloneError on a function, as IndexedDB does
      b.puts++;
      records.set(copy.year, copy);
      return Promise.resolve();
    },
  };
  return b;
}

let uuidSeq = 0;
function makeStore(backend, clock, prefs = { year: '' }) {
  const states = [];
  const errors = [];
  const store = createStore({
    backend,
    onSaveState: (s) => states.push(s),
    rememberYear: (y) => { prefs.year = y; },
    rememberedYear: () => prefs.year,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    now: clock.now,
    uuid: () => 'test-doc-' + (++uuidSeq),
    log: { error: (...a) => errors.push(a), info: () => {} },
  });
  return { store, states, errors, prefs };
}

const DOC_KEYS = ['assignments', 'classes', 'docId', 'rev', 'schemaVersion', 'students', 'updatedAt', 'year'];
const LOCAL_STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/;

/* ── the document ───────────────────────────────────────────────────────── */

await check("newYearDocument() is exactly data-model.md's shape, with no portfolios key", () => {
  const doc = newYearDocument('2026-2027', { uuid: () => 'test-doc-x', now: () => new Date(2026, 11, 14, 8, 40) });
  assert.deepEqual(Object.keys(doc).sort(), DOC_KEYS);
  assert.equal(doc.schemaVersion, 1);
  assert.equal(SCHEMA_VERSION, 1);
  assert.equal(doc.docId, 'test-doc-x');
  assert.equal(doc.year, '2026-2027');
  assert.equal(doc.rev, 0);
  assert.deepEqual([doc.classes, doc.students, doc.assignments], [[], [], []]);
  assert.equal('portfolios' in doc, false);
  assert.match(doc.updatedAt, LOCAL_STAMP);
  assert.equal(doc.updatedAt.endsWith('Z'), false);
});

await check('newYearDocument() makes a real uuid when none is handed in', () => {
  const a = newYearDocument('2026-2027');
  const b = newYearDocument('2026-2027');
  assert.match(a.docId, /^[0-9a-f-]{32,36}$/);
  assert.notEqual(a.docId, b.docId);
});

await check('localStamp() is local ISO with an offset, never Z', () => {
  const s = localStamp(new Date(2026, 11, 14, 8, 40, 5));
  assert.match(s, LOCAL_STAMP);
  assert.ok(s.startsWith('2026-12-14T08:40:05'));
});

/* ── school years (pure) ────────────────────────────────────────────────── */

await check('the current school year rolls over on 1 July', () => {
  assert.equal(currentSchoolYear(new Date(2026, 11, 14)), '2026-2027');
  assert.equal(currentSchoolYear(new Date(2027, 0, 4)), '2026-2027');
  assert.equal(currentSchoolYear(new Date(2027, 5, 30, 23, 59)), '2026-2027');
  assert.equal(currentSchoolYear(new Date(2027, 6, 1, 0, 0)), '2027-2028');
  assert.equal(currentSchoolYear(new Date(2027, 7, 20)), '2027-2028');
});

await check('normalizeYear() and nextSchoolYear()', () => {
  assert.equal(normalizeYear('2026-2027'), '2026-2027');
  assert.equal(normalizeYear('2026-27'), '2026-2027');
  assert.equal(normalizeYear('2026 – 2027'), '2026-2027');
  assert.equal(normalizeYear('2026'), '2026-2027');
  assert.equal(normalizeYear('2026-2028'), null);
  assert.equal(normalizeYear('Test block 1'), null);
  assert.equal(nextSchoolYear('2026-2027'), '2027-2028');
  assert.equal(nextSchoolYear('nonsense'), null);
});

await check('the picker offers the current year if missing, else the next, else nothing', () => {
  const dec = new Date(2026, 11, 14);
  assert.equal(yearToOffer([], dec), '2026-2027');
  assert.equal(yearToOffer(['2026-2027'], dec), '2027-2028');
  assert.equal(yearToOffer(['2026-2027', '2027-2028'], dec), null);
  /* August after a year on the iPad: the year she needs is this one, not the one after it. */
  assert.equal(yearToOffer(['2025-2026'], new Date(2026, 7, 20)), '2026-2027');
});

await check('a launch opens the remembered year, else the current one, else the newest', () => {
  const dec = new Date(2026, 11, 14);
  assert.equal(yearToOpen([], '', dec), null);
  assert.equal(yearToOpen(['2026-2027', '2027-2028'], '2027-2028', dec), '2027-2028');
  assert.equal(yearToOpen(['2025-2026', '2026-2027', '2027-2028'], '', dec), '2026-2027');
  assert.equal(yearToOpen(['2025-2026', '2026-2027'], '2024-2025', dec), '2026-2027');
  assert.equal(yearToOpen(['2023-2024', '2024-2025'], '', dec), '2024-2025');
});

/* ── the migration ladder ───────────────────────────────────────────────── */

await check('the ladder is empty and a current document passes through untouched', () => {
  assert.deepEqual(Object.keys(MIGRATIONS), []);
  const doc = newYearDocument('2026-2027', { uuid: () => 'test-doc-m' });
  const before = structuredClone(doc);
  const out = migrateDocument(doc);
  assert.equal(out.doc, doc);
  assert.deepEqual(out.applied, []);
  assert.deepEqual(doc, before);
});

await check('a step on the ladder runs, and the walk sets schemaVersion (proved with a test ladder)', () => {
  const doc = newYearDocument('2026-2027', { uuid: () => 'test-doc-m' });
  const out = migrateDocument(doc, { 1: (d) => { d.migratedMarker = true; return d; } }, 2);
  assert.equal(out.doc.schemaVersion, 2);
  assert.equal(out.doc.migratedMarker, true);
  assert.deepEqual(out.applied, ['1→2']);
});

await check('a newer, unplaceable or gapped document is refused, not guessed at', () => {
  assert.throws(() => migrateDocument({ year: '2026-2027', schemaVersion: 9 }), /newer version/);
  assert.throws(() => migrateDocument({ year: '2026-2027' }), /no schemaVersion/);
  assert.throws(() => migrateDocument({ year: '2026-2027', schemaVersion: 1 }, {}, 2), /no migration from schema 1/);
});

/* ── the store: boot, rev, debounce ─────────────────────────────────────── */

await check('a first launch creates the current school year, saved once at rev 1, remembered', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store, states, prefs } = makeStore(backend, clock);
  const doc = await store.boot();
  assert.equal(doc.year, '2026-2027');
  assert.equal(doc.rev, 1);
  assert.equal(backend.puts, 1);
  assert.deepEqual(Object.keys(backend.records.get('2026-2027')).sort(), DOC_KEYS);
  assert.equal(prefs.year, '2026-2027');
  assert.deepEqual(states, ['saving', 'saved']);
});

await check('rev rises by exactly one per save, and updatedAt is a local stamp', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  store.update((d) => { d.testMarker = 'one'; });
  assert.equal(backend.puts, 1, 'nothing written before the debounce');
  await clock.tick(DEBOUNCE_MS);
  assert.equal(backend.puts, 2);
  assert.equal(backend.records.get('2026-2027').rev, 2);
  assert.equal(store.getDoc().rev, 2);
  assert.match(store.getDoc().updatedAt, LOCAL_STAMP);
  store.update((d) => { d.testMarker = 'two'; });
  await clock.tick(DEBOUNCE_MS);
  assert.equal(backend.puts, 3);
  assert.equal(backend.records.get('2026-2027').rev, 3);
  assert.equal(backend.records.get('2026-2027').testMarker, 'two');
});

await check('two edits inside the debounce window are one save and one rev', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  store.update((d) => { d.testMarker = 'a'; });
  await clock.tick(DEBOUNCE_MS - 100);
  store.update((d) => { d.testMarker = 'b'; });
  await clock.tick(DEBOUNCE_MS - 100);
  assert.equal(backend.puts, 1, 'the second edit restarted the debounce');
  await clock.tick(100);
  assert.equal(backend.puts, 2);
  assert.equal(backend.records.get('2026-2027').rev, 2);
  assert.equal(backend.records.get('2026-2027').testMarker, 'b');
});

await check('a stream of edits is saved by the 5s ceiling, not held until it stops', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  for (let i = 0; i < 12; i++) { store.update((d) => { d.testMarker = i; }); await clock.tick(500); }
  assert.ok(backend.puts >= 2, 'saved during the stream');
  assert.equal(backend.records.get('2026-2027').rev, backend.puts);
  void MAX_WAIT_MS;
});

await check('a change persists across a reload: a new store over the same storage opens it', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const first = makeStore(backend, clock);
  await first.store.boot();
  first.store.update((d) => { d.testMarker = 'kept'; });
  await clock.tick(DEBOUNCE_MS);
  const second = makeStore(backend, clock, first.prefs);
  const doc = await second.store.boot();
  assert.equal(doc.testMarker, 'kept');
  assert.equal(doc.rev, 2);
  assert.equal(backend.puts, 2, 'opening is not a save');
});

await check('a flush on visibilitychange (hidden) and on pagehide writes at once', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  const doc = new EventTarget();
  doc.visibilityState = 'visible';
  const win = new EventTarget();
  flushWhenHidden(store, doc, win);

  store.update((d) => { d.testMarker = 'hide'; });
  doc.dispatchEvent(new Event('visibilitychange'));
  await settle();
  assert.equal(backend.puts, 1, 'visible: no flush');
  doc.visibilityState = 'hidden';
  doc.dispatchEvent(new Event('visibilitychange'));
  await settle();
  assert.equal(backend.puts, 2);
  assert.equal(backend.records.get('2026-2027').testMarker, 'hide');
  assert.equal(clock.pending(), 0, 'the debounce timer was cleared, so no second save');

  store.update((d) => { d.testMarker = 'pagehide'; });
  win.dispatchEvent(new Event('pagehide'));
  await settle();
  assert.equal(backend.puts, 3);
  assert.equal(backend.records.get('2026-2027').rev, 3);
});

/* ── save failure ───────────────────────────────────────────────────────── */

await check('a failed write is retried once; a retry that lands is one save and one rev', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store, states } = makeStore(backend, clock);
  await store.boot();
  states.length = 0;
  backend.failing = 1;
  store.update((d) => { d.testMarker = 'retry'; });
  await clock.tick(DEBOUNCE_MS);
  assert.deepEqual(states, ['saving', 'retry']);
  await clock.tick(RETRY_AFTER_MS);
  assert.deepEqual(states, ['saving', 'retry', 'saved']);
  assert.equal(store.getDoc().rev, 2);
  assert.equal(backend.records.get('2026-2027').rev, 2);
});

await check('a save that fails twice shows the error state, logs, puts rev back and keeps the change', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store, states, errors } = makeStore(backend, clock);
  await store.boot();
  states.length = 0;
  backend.failing = 2;
  store.update((d) => { d.testMarker = 'unsaved'; });
  await clock.tick(DEBOUNCE_MS + RETRY_AFTER_MS);
  assert.deepEqual(states, ['saving', 'retry', 'error']);
  assert.equal(errors.length, 1, 'logged once');
  assert.match(String(errors[0][0]), /could not be saved/);
  assert.equal(store.getDoc().rev, 1, 'rev put back: memory claims no save storage never saw');
  assert.equal(store.getDoc().testMarker, 'unsaved', 'the change is still in memory');
  assert.equal(backend.records.get('2026-2027').rev, 1);
  assert.equal(store.hasUnsaved(), true);
  /* Not rescheduled: the chip stays red rather than flapping. */
  await clock.tick(MAX_WAIT_MS * 3);
  assert.deepEqual(states, ['saving', 'retry', 'error']);
  /* The next edit tries again, and the save it makes is rev 2, not 3. */
  store.update((d) => { d.testMarker2 = 'next'; });
  await clock.tick(DEBOUNCE_MS);
  assert.deepEqual(states.slice(-2), ['saving', 'saved']);
  assert.equal(backend.records.get('2026-2027').rev, 2);
  assert.equal(backend.records.get('2026-2027').testMarker, 'unsaved');
});

await check('a real DataCloneError (a function in the document) reaches the error state', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store, states, errors } = makeStore(backend, clock);
  await store.boot();
  states.length = 0;
  store.update((d) => { d.testTrap = () => {}; });
  await clock.tick(DEBOUNCE_MS + RETRY_AFTER_MS);
  assert.deepEqual(states, ['saving', 'retry', 'error']);
  assert.equal(errors[0][1].name, 'DataCloneError');
  assert.equal(store.getDoc().rev, 1);
  store.update((d) => { delete d.testTrap; });
  await clock.tick(DEBOUNCE_MS);
  assert.equal(states[states.length - 1], 'saved');
  assert.equal(backend.records.get('2026-2027').rev, 2);
});

/* ── the contract's store (core-contract.md § 2c) ───────────────────────── */

await check('store.read() is null on a fresh year; one update() adds the block and changes nothing else', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  assert.equal(store.core.read(), null);
  const before = structuredClone(store.getDoc());

  const handed = [];
  store.core.update((block) => { handed.push(structuredClone(block)); block.v = 1; block.prints = []; });
  assert.deepEqual(handed, [{}], 'the block is created empty, then handed over');
  await clock.tick(DEBOUNCE_MS);

  const after = store.getDoc();
  assert.deepEqual(Object.keys(after).sort(), [...DOC_KEYS, 'portfolios'].sort());
  for (const k of ['schemaVersion', 'docId', 'year', 'classes', 'students', 'assignments']) {
    assert.deepEqual(after[k], before[k], k + ' unchanged');
  }
  assert.equal(after.rev, before.rev + 1, 'one save');
  assert.deepEqual(store.core.read(), { v: 1, prints: [] });
  assert.deepEqual(backend.records.get('2026-2027').portfolios, { v: 1, prints: [] });
});

await check('update(fn) hands over the existing block; read() is a copy, not the live block', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  store.core.update((b) => { b.v = 1; b.runs = []; });
  store.core.update((b) => { b.runs.push({ id: 'rn_test1' }); });
  assert.deepEqual(store.getDoc().portfolios, { v: 1, runs: [{ id: 'rn_test1' }] });
  const copy = store.core.read();
  copy.runs.push({ id: 'rn_test2' });
  assert.equal(store.getDoc().portfolios.runs.length, 1);
  assert.equal(store.core.update((b) => b.runs.length), 1, 'returns what fn returned');
});

await check('update() refuses an fn that returns a promise (no read-modify-write across an await)', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  assert.throws(() => store.core.update(async (b) => { b.v = 1; }), /returned a promise/);
});

/* ── two years ──────────────────────────────────────────────────────────── */

await check('two school years coexist, and switching shows the right one', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store, prefs } = makeStore(backend, clock);
  await store.boot();
  store.update((d) => { d.testMarker = 'this year'; });

  /* The pending edit is flushed before the switch, into the year it belongs to. */
  const next = await store.createYear('2027-2028');
  assert.equal(backend.records.get('2026-2027').testMarker, 'this year');
  assert.equal(next.year, '2027-2028');
  assert.equal(next.rev, 1);
  assert.equal(next.testMarker, undefined, 'a new year starts empty');
  assert.deepEqual(Object.keys(next).sort(), DOC_KEYS);
  assert.notEqual(next.docId, backend.records.get('2026-2027').docId);
  store.update((d) => { d.testMarker = 'next year'; });
  await clock.tick(DEBOUNCE_MS);

  assert.deepEqual(await store.listYears(), ['2026-2027', '2027-2028']);
  assert.equal((await store.openYear('2026-2027')).testMarker, 'this year');
  assert.equal(store.getDoc().year, '2026-2027');
  assert.equal(prefs.year, '2026-2027');
  assert.equal((await store.openYear('2027-2028')).testMarker, 'next year');
  assert.equal(prefs.year, '2027-2028');

  /* A reload reopens the year last open, not the current one. */
  const again = makeStore(backend, clock, prefs);
  assert.equal((await again.store.boot()).year, '2027-2028');
});

await check('a year that exists, or is not a year, is refused by name', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  await assert.rejects(store.createYear('2026-2027'), /already a 2026-2027 school year/);
  await assert.rejects(store.createYear('Test block 1'), /is not a school year/);
  await assert.rejects(store.openYear('2030-2031'), /no 2030-2031 school year/);
  assert.equal(store.getDoc().year, '2026-2027');
});

await check('a switch is refused while the open year has a change that will not save', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  await store.createYear('2027-2028');
  backend.failing = 2;
  store.update((d) => { d.testMarker = 'stuck'; });
  const attempt = store.openYear('2026-2027');
  const outcome = attempt.then(() => 'switched', (e) => e.message);
  await clock.tick(RETRY_AFTER_MS);
  assert.match(await outcome, /would not save/);
  assert.equal(store.getDoc().year, '2027-2028');
  assert.equal(store.getDoc().testMarker, 'stuck');
});

/* ── the door to IndexedDB ──────────────────────────────────────────────── */

await check('no file under app/ but shell/store.js names indexedDB', () => {
  const offenders = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir)) {
      const p = join(dir, e);
      if (statSync(p).isDirectory()) { if (e !== 'vendor') walk(p); continue; }
      if (!/\.(m?js|html)$/.test(e)) continue;
      const code = readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '');
      const rel = relative(join(REPO, 'app'), p).split(sep).join('/');
      if (rel !== 'shell/store.js' && /\bindexedDB\b/.test(code)) offenders.push(rel);
    }
  };
  walk(join(REPO, 'app'));
  assert.deepEqual(offenders, []);
});

for (const r of results) console.log(r);
if (failures) { console.log(`${failures} failed`); process.exitCode = 1; }
