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
  createStore, flushWhenHidden, askBeforeClosing, DEBOUNCE_MS, MAX_WAIT_MS, RETRY_AFTER_MS,
  ASK_WAIT_MS, HANDOVER_HOLD_MS, READ_ONLY, SWITCHING, CONFLICT, conflictError, storedMatches,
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

/*
  IndexedDB's contract, in memory: put() clones synchronously and resolves when "landed". Since
  WO-1.16 it is also indexedDbBackend()'s backstop: put(doc, expect) reads the stored record and writes
  in one step (one transaction, in the real one), refusing with conflictError() unless the stored rev
  is `expect`. And any put() or get() can be HELD OPEN (holdPuts / holdGets): it waits in `heldPuts` /
  `heldGets` until the test lets it go, which is how a write in flight, a timer firing during it and a
  switch with an await in the middle are proved. A held put has taken its copy already, as the real one
  has; its check and its write happen together when it is let go.
*/
function memoryBackend() {
  const records = new Map();
  const b = {
    records,
    puts: 0,
    failing: 0,
    holdPuts: 0,
    holdGets: 0,
    heldPuts: [],
    heldGets: [],
    get(year) {
      const answer = () => { const r = records.get(year); return r ? structuredClone(r) : undefined; };
      if (b.holdGets > 0) {
        b.holdGets--;
        return new Promise((resolve) => b.heldGets.push(() => resolve(answer())));
      }
      return Promise.resolve(answer());
    },
    async keys() { return [...records.keys()]; },
    put(doc, expect) {
      if (b.failing > 0) { b.failing--; return Promise.reject(new Error('simulated: QuotaExceededError')); }
      const copy = structuredClone(doc);   // throws DataCloneError on a function, as IndexedDB does
      const land = () => {
        const stored = records.get(copy.year);
        if (!storedMatches(stored, expect)) {
          throw conflictError(copy.year, stored === undefined ? undefined : stored.rev, expect);
        }
        b.puts++;
        records.set(copy.year, copy);
      };
      if (b.holdPuts > 0) {
        b.holdPuts--;
        return new Promise((resolve, reject) => b.heldPuts.push((failWith) => {
          if (failWith) { reject(failWith); return; }
          try { land(); resolve(); } catch (e) { reject(e); }
        }));
      }
      try { land(); return Promise.resolve(); } catch (e) { return Promise.reject(e); }
    },
    /* Let the held write go: it lands, or, handed an error (WO-5.1), fails with it, writing nothing. */
    releasePut(failWith) { b.heldPuts.shift()(failWith); },
    releaseGet() { b.heldGets.shift()(); },
  };
  return b;
}

/*
  Web Locks for one origin, in memory: the semantics the store relies on. A request is granted when
  the lock is free, else queued in order; `ifAvailable` answers null at once when it is taken; `steal`
  takes it from the holder at once (the holder's request rejects with an AbortError) and is granted
  ahead of the queue. A grant is held until the callback's promise settles. closeWindow() is a tab
  closing: its grant is freed and its queued requests are dropped.
*/
function lockHub() {
  let holder = null;
  const queue = [];
  function grant(entry) {
    holder = entry;
    let p;
    try { p = Promise.resolve(entry.cb({ name: 'fake-lock' })); } catch (e) { p = Promise.reject(e); }
    p.then((v) => { if (holder === entry) { holder = null; next(); } entry.resolve(v); },
      (e) => { if (holder === entry) { holder = null; next(); } entry.reject(e); });
  }
  function next() {
    while (!holder && queue.length) {
      const entry = queue.shift();
      if (!entry.dead) grant(entry);
    }
  }
  const hub = {
    holderWindow: () => (holder ? holder.win : null),
    forWindow(win) {
      return {
        request(name, options, cb) {
          if (typeof options === 'function') { cb = options; options = {}; }
          return new Promise((resolve, reject) => {
            const entry = { cb, resolve, reject, win };
            if (options && options.steal) {
              if (holder) {
                const old = holder;
                holder = null;
                const e = new Error('the lock was stolen'); e.name = 'AbortError';
                old.reject(e);
              }
              grant(entry);
              return;
            }
            if (options && options.ifAvailable && (holder || queue.length)) {
              Promise.resolve(cb(null)).then(resolve, reject);
              return;
            }
            if (!holder) grant(entry); else queue.push(entry);
          });
        },
      };
    },
    closeWindow(win) {
      for (const e of queue) if (e.win === win) e.dead = true;
      if (holder && holder.win === win) { holder = null; next(); }
    },
  };
  return hub;
}

/* BroadcastChannel at one origin, in memory: a message goes to every OTHER member, never back to the
   sender, a turn later, as a structured clone. A member can be deafened (a frozen background tab, which
   cannot answer) or closed. */
function channelHub() {
  const members = new Set();
  return {
    join() {
      const ch = {
        listeners: [], deaf: false, closed: false,
        postMessage(data) {
          if (ch.closed) return;
          for (const m of members) {
            if (m === ch || m.closed || m.deaf) continue;
            const copy = structuredClone(data);
            setImmediate(() => { if (!m.closed && !m.deaf) m.listeners.forEach((fn) => fn({ data: copy })); });
          }
        },
        addEventListener(type, fn) { if (type === 'message') ch.listeners.push(fn); },
        close() { ch.closed = true; members.delete(ch); },
      };
      members.add(ch);
      return ch;
    },
  };
}

let uuidSeq = 0;
function makeStore(backend, clock, prefs = { year: '' }, extra = {}) {
  const states = [];
  const errors = [];
  const edits = [];
  const reloads = [];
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
    onEditState: (s) => edits.push(s),
    onReload: (doc) => reloads.push(doc ? structuredClone(doc) : null),
    ...extra,
  });
  return { store, states, errors, prefs, edits, reloads };
}

/* A window of the app: a store over the shared storage, with its own lock handle and channel. */
function openWindow(name, { backend, clock, prefs, locks, channels }) {
  const channel = channels ? channels.join() : undefined;
  const w = makeStore(backend, clock, prefs, {
    locks: locks ? locks.forWindow(name) : undefined,
    channel,
    windowId: name,
  });
  w.name = name;
  w.channel = channel;
  w.close = () => { if (channel) channel.close(); if (locks) locks.closeWindow(name); };
  return w;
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
  /* Changed by WO-5.1, deliberately: this line asserted `returns what fn returned` (1). The contract's
     update(fn) now returns a promise for the save instead (core-contract.md § 2c); the core reads what
     it needs inside fn. */
  let seen = null;
  const out = store.core.update((b) => { seen = b.runs.length; return seen; });
  assert.equal(seen, 1, 'fn ran, synchronously, on the live block');
  assert.ok(out instanceof Promise, 'returns a promise, not what fn returned');
  await clock.tick(DEBOUNCE_MS);
  assert.equal(await out, true);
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

/* ── the save loop with a write in the air (WO-1.16) ────────────────────── */
/* The four paths no test reached while the fake backend answered at once: each holds a put() open. */

const settleAll = async (n = 12) => { for (let i = 0; i < n; i++) await settle(); };
const YEAR = '2026-2027';

await check('in flight 1: an edit made while a write is in the air is saved by the next write', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  backend.holdPuts = 1;
  store.update((d) => { d.testMarker = 'first'; });
  await clock.tick(DEBOUNCE_MS);
  assert.equal(backend.heldPuts.length, 1, 'the write is in the air');
  store.update((d) => { d.testMarker = 'second'; });
  backend.releasePut();
  await settleAll();
  assert.equal(backend.records.get(YEAR).testMarker, 'first', 'the held write carried the copy taken when it started');
  assert.equal(store.hasUnsaved(), true, 'the second edit is still owed');
  await clock.tick(DEBOUNCE_MS);
  assert.equal(backend.records.get(YEAR).testMarker, 'second');
  assert.equal(backend.records.get(YEAR).rev, 3, 'two saves, two revs');
  assert.equal(store.hasUnsaved(), false);
});

await check('in flight 2: a timer that fires during a write starts no second write, and is not lost', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  backend.holdPuts = 1;
  store.update((d) => { d.testMarker = 'first'; });
  await clock.tick(DEBOUNCE_MS);
  store.update((d) => { d.testMarker = 'second'; });
  await clock.tick(MAX_WAIT_MS);   // the debounce and the ceiling both fire while the write is held
  assert.equal(backend.heldPuts.length, 1, 'still one write in the air, none started beside it');
  assert.equal(backend.puts, 1);
  backend.releasePut();
  await settleAll();
  await clock.tick(DEBOUNCE_MS);
  assert.equal(backend.records.get(YEAR).testMarker, 'second', 'the edit the timer was for was saved after all');
  assert.equal(backend.records.get(YEAR).rev, 3);
  assert.equal(store.hasUnsaved(), false);
});

await check('in flight 3: flush() during a write waits for it, then writes what came after', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  backend.holdPuts = 1;
  store.update((d) => { d.testMarker = 'first'; });
  await clock.tick(DEBOUNCE_MS);
  store.update((d) => { d.testMarker = 'second'; });
  let done = null;
  store.flush().then((clean) => { done = clean; });
  await settleAll();
  assert.equal(done, null, 'flush waits for the write in the air');
  backend.releasePut();
  await settleAll();
  assert.equal(done, true, 'and resolves true with nothing left unsaved');
  assert.equal(backend.records.get(YEAR).testMarker, 'second');
  assert.equal(backend.records.get(YEAR).rev, 3);
  assert.equal(clock.pending(), 0, 'no timer left to write it a third time');
});

await check('in flight 4: an edit during the retry wait is in the retried write, and nothing is lost', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store, states } = makeStore(backend, clock);
  await store.boot();
  states.length = 0;
  backend.failing = 1;
  store.update((d) => { d.testMarker = 'first'; });
  await clock.tick(DEBOUNCE_MS);
  assert.deepEqual(states, ['saving', 'retry']);
  store.update((d) => { d.testMarker = 'during the wait'; });
  await clock.tick(RETRY_AFTER_MS);
  assert.equal(states[states.length - 1], 'saved');
  assert.equal(backend.records.get(YEAR).testMarker, 'during the wait', 'the retry copies the document as it is then');
  assert.equal(backend.records.get(YEAR).rev, 2, 'the retry is the same save: one rev');
  await clock.tick(DEBOUNCE_MS);
  assert.equal(store.hasUnsaved(), false);
  assert.equal(store.getDoc().rev, backend.records.get(YEAR).rev, 'memory and storage agree');
});

/* ── nothing dropped during a switch (WO-1.16) ──────────────────────────── */

await check('update() during openYear() throws SWITCHING (backend.get() held open), and the year opens clean', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  await store.createYear('2027-2028');
  backend.holdGets = 1;
  const opening = store.openYear(YEAR);
  await settleAll();
  assert.equal(backend.heldGets.length, 1, 'the switch is waiting on storage');
  assert.throws(() => store.update((d) => { d.testMarker = 'lost?'; }),
    (e) => e.name === SWITCHING && /opening the 2026-2027 school year/.test(e.message));
  backend.releaseGet();
  const doc = await opening;
  assert.equal(doc.year, YEAR);
  assert.equal(doc.testMarker, undefined);
  assert.equal(store.hasUnsaved(), false, 'nothing was half-made and then dropped');
  assert.equal(backend.records.get('2027-2028').testMarker, undefined);
  store.update((d) => { d.testMarker = 'after'; });   // allowed again once it is over
});

await check('update() during createYear() and restore() throws SWITCHING too, naming the switch', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();

  backend.holdGets = 1;
  const creating = store.createYear('2027-2028');
  await settleAll();
  assert.throws(() => store.update((d) => { d.testMarker = 'x'; }),
    (e) => e.name === SWITCHING && /starting the 2027-2028 school year/.test(e.message));
  backend.releaseGet();
  await creating;

  const incoming = structuredClone(backend.records.get(YEAR));
  incoming.testMarker = 'restored';
  backend.holdGets = 1;
  const restoring = store.restore(incoming);
  await settleAll();
  assert.throws(() => store.update((d) => { d.testMarker = 'x'; }),
    (e) => e.name === SWITCHING && /restoring a backup/.test(e.message));
  backend.releaseGet();
  const doc = await restoring;
  assert.equal(doc.testMarker, 'restored');
  assert.equal(store.hasUnsaved(), false);
});

/* ── the backstop: a write never overwrites a newer copy (WO-1.16) ──────── */

await check('the review\'s example, with no Web Locks: B saving its older copy is refused, and A\'s import stays', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const prefs = { year: '' };
  const a = openWindow('A', { backend, clock, prefs });
  await a.store.boot();
  const b = openWindow('B', { backend, clock, prefs });
  await b.store.boot();
  a.store.update((d) => { d.classes.push({ id: 'c_test1', name: 'Imported in A', archived: false, roster: [] }); });
  await clock.tick(DEBOUNCE_MS);
  b.store.update((d) => { d.testMarker = 'renamed in B'; });
  await clock.tick(DEBOUNCE_MS);
  const stored = backend.records.get(YEAR);
  assert.equal(stored.classes.length, 1, 'the import is still there');
  assert.equal(stored.testMarker, undefined, "B's older copy was not written over it");
  assert.equal(stored.rev, 2);
  assert.equal(b.states[b.states.length - 1], 'conflict', "B's chip is red, saying another window changed it");
  assert.ok(b.errors.some((e) => e[1] && e[1].name === CONFLICT), 'logged, with the named error');
  assert.equal(b.store.editState().editing, false, 'B dropped to read-only');
  assert.throws(() => b.store.update(() => {}), (e) => e.name === READ_ONLY);
  assert.equal(b.store.getDoc().rev, 1, "B's rev was put back: memory claims no save storage never saw");
});

await check('the check: a retry passes the same check, a new year expects no record, a missing record is a conflict', async () => {
  assert.equal(storedMatches(undefined, null), true);
  assert.equal(storedMatches({ rev: 1 }, null), false);
  assert.equal(storedMatches({ rev: 4 }, 4), true);
  assert.equal(storedMatches({ rev: 5 }, 4), false);
  assert.equal(storedMatches(undefined, 4), false);
  assert.equal(conflictError(YEAR, 5, 4).name, CONFLICT);

  const backend = memoryBackend();
  const clock = fakeClock();
  const { store, states } = makeStore(backend, clock);
  await store.boot();   // a new year's first write: no record, expected none
  assert.equal(backend.records.get(YEAR).rev, 1);
  states.length = 0;
  backend.failing = 1;
  store.update((d) => { d.testMarker = 'retried'; });
  await clock.tick(DEBOUNCE_MS + RETRY_AFTER_MS);
  assert.deepEqual(states, ['saving', 'retry', 'saved'], 'the retry is the same save and passes the same check');
  assert.equal(backend.records.get(YEAR).rev, 2);

  backend.records.delete(YEAR);   // deleted elsewhere
  store.update((d) => { d.testMarker = 'orphan'; });
  await clock.tick(DEBOUNCE_MS);
  assert.equal(states[states.length - 1], 'conflict');
  assert.equal(backend.records.has(YEAR), false, 'a missing record is not quietly made again');
});

await check('a year started in two windows at once: the second first write finds a record, and is refused', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const a = makeStore(backend, clock);
  await a.store.boot();
  backend.holdGets = 0;
  const b = makeStore(backend, clock);
  await b.store.boot();
  backend.holdPuts = 1;
  const first = a.store.createYear('2027-2028');
  await settleAll();
  await b.store.createYear('2027-2028');   // lands first
  backend.releasePut();
  await first;
  assert.equal(a.states[a.states.length - 1], 'conflict');
  assert.equal(backend.records.get('2027-2028').docId, b.store.getDoc().docId);
});

/* ── one editing window: the lock and the channel (WO-1.16) ─────────────── */

function windows() {
  return { backend: memoryBackend(), clock: fakeClock(), prefs: { year: '' }, locks: lockHub(), channels: channelHub() };
}

await check('a second window opens read-only: update(), createYear and restore throw READ_ONLY and write nothing', async () => {
  const env = windows();
  const a = openWindow('A', env);
  await a.store.boot();
  const b = openWindow('B', env);
  await b.store.boot();
  assert.equal(a.store.editState().editing, true);
  assert.equal(b.store.editState().editing, false);
  assert.equal(b.edits[b.edits.length - 1].editing, false, 'the banner was told');
  assert.equal(b.store.getDoc().year, YEAR, 'it shows the year, read-only');
  const before = structuredClone(env.backend.records.get(YEAR));
  const puts = env.backend.puts;
  assert.throws(() => b.store.update((d) => { d.testMarker = 'x'; }), (e) => e.name === READ_ONLY);
  assert.throws(() => b.store.core.update((blk) => { blk.v = 1; }), (e) => e.name === READ_ONLY);
  await assert.rejects(b.store.createYear('2027-2028'), (e) => e.name === READ_ONLY);
  await assert.rejects(b.store.restore({ ...before, testMarker: 'r' }), (e) => e.name === READ_ONLY);
  await env.clock.tick(MAX_WAIT_MS);
  assert.equal(env.backend.puts, puts, 'nothing written');
  assert.deepEqual(env.backend.records.get(YEAR), before);
  assert.deepEqual(await b.store.listYears(), [YEAR]);
  assert.equal(b.store.getDoc().testMarker, undefined);
});

await check('Edit here instead: the editor saves, goes read-only, and the asker reloads that save and edits', async () => {
  const env = windows();
  const a = openWindow('A', env);
  await a.store.boot();
  const b = openWindow('B', env);
  await b.store.boot();
  a.store.update((d) => { d.testMarker = 'imported in A just before'; });   // not saved yet
  await b.store.askToEdit();
  assert.equal(b.store.editState().asking, true);
  await settleAll();
  assert.equal(a.store.editState().editing, false, 'A is read-only');
  assert.equal(a.edits[a.edits.length - 1].editing, false, "A's banner was told");
  assert.equal(env.backend.records.get(YEAR).testMarker, 'imported in A just before', 'A flushed first');
  assert.equal(env.locks.holderWindow(), 'B');
  assert.equal(b.store.editState().editing, true);
  assert.equal(b.store.getDoc().testMarker, 'imported in A just before', 'B reloaded that save');
  assert.equal(b.store.getDoc().rev, env.backend.records.get(YEAR).rev);
  assert.ok(b.reloads.length >= 1, "B's screens were told to repaint");
  assert.throws(() => a.store.update(() => {}), (e) => e.name === READ_ONLY);

  b.store.update((d) => { d.testMarker2 = 'B edits'; });
  await env.clock.tick(DEBOUNCE_MS);
  const stored = env.backend.records.get(YEAR);
  assert.equal(stored.testMarker2, 'B edits');
  assert.equal(stored.testMarker, 'imported in A just before');
  assert.equal(b.states.includes('conflict'), false);
  await settleAll();
  assert.equal(a.store.getDoc().testMarker2, 'B edits', 'A, now reading, shows B\'s save');
});

await check('no answer (a frozen editor): Edit here anyway is offered, steals the lock, and the old editor stops', async () => {
  const env = windows();
  const a = openWindow('A', env);
  await a.store.boot();
  const b = openWindow('B', env);
  await b.store.boot();
  a.channel.deaf = true;   // asleep in the background: cannot answer
  await b.store.askToEdit();
  await settleAll();
  assert.equal(b.store.editState().asking, true);
  assert.equal(b.store.editState().editing, false, 'nothing is taken while the question is open');
  await env.clock.tick(ASK_WAIT_MS);
  assert.deepEqual(b.store.editState(), { editing: false, asking: false, noAnswer: true, refused: false });
  await b.store.editAnyway();
  await settleAll();
  assert.equal(env.locks.holderWindow(), 'B');
  assert.equal(b.store.editState().editing, true);
  assert.equal(a.store.editState().editing, false, 'A lost the lock, and knows');
  assert.throws(() => a.store.update(() => {}), (e) => e.name === READ_ONLY);
});

await check('ACCEPTANCE: the lock is stolen while the old editor has a write pending; the rev check refuses it', async () => {
  const env = windows();
  const a = openWindow('A', env);
  await a.store.boot();
  const b = openWindow('B', env);
  await b.store.boot();
  env.backend.holdPuts = 1;
  a.store.update((d) => { d.testMarker = 'A, late'; });
  await env.clock.tick(DEBOUNCE_MS);
  assert.equal(env.backend.heldPuts.length, 1, "A's write is in the air (rev 2, expecting 1)");

  a.channel.deaf = true;
  await b.store.editAnyway();   // the steal
  await settleAll();
  assert.equal(b.store.getDoc().rev, 1, 'B reloaded what storage holds');
  b.store.update((d) => { d.testMarker = 'B'; });
  await env.clock.tick(DEBOUNCE_MS);
  assert.equal(env.backend.records.get(YEAR).rev, 2);

  env.backend.releasePut();   // A's write finally reaches storage
  await settleAll();
  const stored = env.backend.records.get(YEAR);
  assert.equal(stored.testMarker, 'B', "the stored copy is the new editor's");
  assert.equal(stored.rev, 2);
  assert.equal(a.states[a.states.length - 1], 'conflict', "A's chip is red");
  assert.ok(a.errors.some((e) => e[1] && e[1].name === CONFLICT && /saved by another window/.test(e[1].message)),
    'refused by the rev check, inside the write');
  assert.equal(a.store.editState().editing, false);
});

await check('a stolen lock with a save not yet started: the old window writes nothing, and says so', async () => {
  const env = windows();
  const a = openWindow('A', env);
  await a.store.boot();
  const b = openWindow('B', env);
  await b.store.boot();
  a.store.update((d) => { d.testMarker = 'A, debounced'; });
  a.channel.deaf = true;
  await b.store.editAnyway();
  await settleAll();
  const puts = env.backend.puts;
  await env.clock.tick(MAX_WAIT_MS);
  await a.store.flush();
  assert.equal(env.backend.puts, puts, 'A wrote nothing after losing the lock');
  assert.equal(env.backend.records.get(YEAR).testMarker, undefined);
  assert.equal(a.states[a.states.length - 1], 'conflict');
  assert.equal(a.store.hasUnsaved(), true, 'the change is said to be unsaved, which it is');
});

await check('closing the editing window lets a reader become the editor by itself, holding the latest save', async () => {
  const env = windows();
  const a = openWindow('A', env);
  await a.store.boot();
  const b = openWindow('B', env);
  await b.store.boot();
  a.store.update((d) => { d.testMarker = 'last save in A'; });
  await env.clock.tick(DEBOUNCE_MS);
  a.close();
  await settleAll();
  assert.equal(env.locks.holderWindow(), 'B');
  assert.equal(b.store.editState().editing, true);
  assert.equal(b.edits[b.edits.length - 1].editing, true, "B's banner was told");
  assert.equal(b.store.getDoc().testMarker, 'last save in A');
  b.store.update((d) => { d.testMarker = 'B carries on'; });
  await env.clock.tick(DEBOUNCE_MS);
  assert.equal(env.backend.records.get(YEAR).testMarker, 'B carries on');
  assert.equal(b.states.includes('conflict'), false);
});

await check('a reader redraws on every save of its year, and on a restore (a new rev like any save)', async () => {
  const env = windows();
  const a = openWindow('A', env);
  await a.store.boot();
  const b = openWindow('B', env);
  await b.store.boot();
  a.store.update((d) => { d.testMarker = 'one'; });
  await env.clock.tick(DEBOUNCE_MS);
  await settleAll();
  assert.equal(b.store.getDoc().testMarker, 'one');
  assert.equal(b.reloads[b.reloads.length - 1].testMarker, 'one', 'and the screens were told');
  const incoming = structuredClone(env.backend.records.get(YEAR));
  incoming.testMarker = 'restored';
  await a.store.restore(incoming);
  await settleAll();
  assert.equal(b.store.getDoc().testMarker, 'restored');
  assert.equal(b.store.getDoc().rev, env.backend.records.get(YEAR).rev, 'max + 1, as stored');
});

await check('a handover the editor cannot make (its save fails) is refused, and it keeps editing', async () => {
  const env = windows();
  const a = openWindow('A', env);
  await a.store.boot();
  const b = openWindow('B', env);
  await b.store.boot();
  env.backend.failing = 2;
  a.store.update((d) => { d.testMarker = 'stuck'; });
  await b.store.askToEdit();
  await settleAll();
  await env.clock.tick(RETRY_AFTER_MS);
  await settleAll();
  assert.equal(a.store.editState().editing, true, 'A did not throw its unsaved change away');
  assert.equal(env.locks.holderWindow(), 'A');
  assert.deepEqual(b.store.editState(), { editing: false, asking: false, noAnswer: true, refused: true });
});

await check('an asker that goes away: the old editor lets go after a while, and takes the lock back', async () => {
  const env = windows();
  const a = openWindow('A', env);
  await a.store.boot();
  const b = openWindow('B', env);
  await b.store.boot();
  await b.store.askToEdit();
  b.close();
  await settleAll();
  assert.equal(a.store.editState().editing, false, 'A answered and stopped editing');
  await env.clock.tick(HANDOVER_HOLD_MS);
  await settleAll();
  assert.equal(env.locks.holderWindow(), 'A');
  assert.equal(a.store.editState().editing, true, 'nobody took it, so A edits again, reloaded');
});

/* ── a save the core can wait for (WO-5.1) ──────────────────────────────── */
/* Each promise is watched with track(), which records what it settled to, or null while it has not. */

const track = (p) => { const t = { value: null }; p.then((v) => { t.value = v; }); return t; };
const heldFailure = () => new Error('simulated: the transaction was aborted');

await check('WO-5.1: core.update() resolves true only once the write holding the change lands (held write)', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  backend.holdPuts = 1;
  const saved = track(store.core.update((b) => { b.v = 1; }));
  await clock.tick(DEBOUNCE_MS - 1);
  assert.equal(backend.heldPuts.length, 0, 'nothing hurried: no write before the debounce');
  assert.equal(saved.value, null);
  await clock.tick(1);
  assert.equal(backend.heldPuts.length, 1, 'the write is in the air');
  await settleAll();
  assert.equal(saved.value, null, 'not resolved while the write is held');
  backend.releasePut();
  await settleAll();
  assert.equal(saved.value, true, 'resolved true once it landed');
  assert.deepEqual(backend.records.get(YEAR).portfolios, { v: 1 });
});

await check('WO-5.1: false when the write holding the change fails, after its retry, and not before', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store, states } = makeStore(backend, clock);
  await store.boot();
  states.length = 0;
  backend.holdPuts = 1;
  const saved = track(store.core.update((b) => { b.v = 1; }));
  await clock.tick(DEBOUNCE_MS);
  backend.failing = 1;   // the retry fails too
  backend.releasePut(heldFailure());
  await settleAll();
  assert.equal(saved.value, null, 'the retry is the same save: still waiting');
  await clock.tick(RETRY_AFTER_MS);
  assert.equal(saved.value, false);
  assert.deepEqual(states, ['saving', 'retry', 'error'], 'the chip says why');
  assert.equal(store.getDoc().portfolios.v, 1, 'the change is still in memory');
});

await check('WO-5.1: a held write that fails and a retry that lands is true', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  backend.holdPuts = 1;
  const saved = track(store.core.update((b) => { b.v = 1; }));
  await clock.tick(DEBOUNCE_MS);
  backend.releasePut(heldFailure());
  await settleAll();
  await clock.tick(RETRY_AFTER_MS);
  assert.equal(saved.value, true);
  assert.equal(backend.records.get(YEAR).portfolios.v, 1);
});

await check('WO-5.1: an edit made during a held write is in the next write, and its promise waits for that one', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  backend.holdPuts = 2;
  const first = track(store.core.update((b) => { b.open = ['first']; }));
  await clock.tick(DEBOUNCE_MS);
  assert.equal(backend.heldPuts.length, 1);
  const second = track(store.core.update((b) => { b.open.push('second'); }));
  backend.releasePut();
  await settleAll();
  assert.equal(first.value, true, 'the first change landed');
  assert.equal(second.value, null, 'the second was not in that write: still waiting');
  assert.deepEqual(backend.records.get(YEAR).portfolios.open, ['first']);
  await clock.tick(DEBOUNCE_MS);
  assert.equal(backend.heldPuts.length, 1, 'the next write is in the air');
  await settleAll();
  assert.equal(second.value, null, 'not resolved while the next write is held');
  backend.releasePut();
  await settleAll();
  assert.equal(second.value, true, 'resolved once the following write landed');
  assert.deepEqual(backend.records.get(YEAR).portfolios.open, ['first', 'second']);
});

await check('WO-5.1: an earlier change that landed is not made false by a later failure; the later one is false', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  const p1 = store.core.update((b) => { b.v = 1; });
  await clock.tick(DEBOUNCE_MS);
  assert.equal(await p1, true);
  backend.failing = 2;
  const p2 = track(store.core.update((b) => { b.v = 2; }));
  await clock.tick(DEBOUNCE_MS + RETRY_AFTER_MS);
  assert.equal(p2.value, false);
  assert.equal(await p1, true, 'settled once, with the write that carried it');
});

await check('WO-5.1: an edit made during a write that then fails is false too, and the next edit\'s write is true', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  backend.holdPuts = 2;   // the write and its retry, both held
  const first = track(store.core.update((b) => { b.v = 1; }));
  await clock.tick(DEBOUNCE_MS);
  backend.releasePut(heldFailure());
  await settleAll();
  await clock.tick(RETRY_AFTER_MS);
  assert.equal(backend.heldPuts.length, 1, 'the retry is in the air, its copy taken');
  const during = track(store.core.update((b) => { b.w = 1; }));   // not in the retry's copy
  backend.releasePut(heldFailure());
  await settleAll();
  assert.equal(first.value, false);
  assert.equal(during.value, false, 'the store will not write again by itself, so nothing is coming to wait for');
  await clock.tick(MAX_WAIT_MS * 2);
  const next = track(store.core.update((b) => { b.x = 1; }));
  await clock.tick(DEBOUNCE_MS);
  assert.equal(next.value, true);
  assert.deepEqual(backend.records.get(YEAR).portfolios, { v: 1, w: 1, x: 1 }, 'the next write carried all three');
});

await check('WO-5.1: an edit made during the retry wait is in the retried write, and is true when it lands', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  backend.failing = 1;
  const first = track(store.core.update((b) => { b.v = 1; }));
  await clock.tick(DEBOUNCE_MS);
  const during = track(store.core.update((b) => { b.w = 1; }));
  await clock.tick(RETRY_AFTER_MS);
  assert.equal(first.value, true);
  assert.equal(during.value, true, 'the retry copied the document as it was then');
  assert.equal(backend.records.get(YEAR).portfolios.w, 1);
});

await check('WO-5.1: a flush settles it at once; the shell\'s update() still returns what mutate returned', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  const saved = track(store.core.update((b) => { b.v = 1; }));
  await store.flush();
  await settle();
  assert.equal(saved.value, true, 'no debounce to wait out after a flush');
  assert.equal(store.update((d) => { d.testMarker = 'screen'; return 'mutate said'; }), 'mutate said');
});

await check('WO-5.1: false, never a hang, when no write is coming: a conflict, and a stolen lock', async () => {
  /* A conflict: B's older copy is refused (the review's example, above). */
  const backend = memoryBackend();
  const clock = fakeClock();
  const prefs = { year: '' };
  const a = openWindow('A', { backend, clock, prefs });
  await a.store.boot();
  const b = openWindow('B', { backend, clock, prefs });
  await b.store.boot();
  a.store.update((d) => { d.testMarker = 'A'; });
  await clock.tick(DEBOUNCE_MS);
  const refused = track(b.store.core.update((blk) => { blk.v = 1; }));
  await clock.tick(DEBOUNCE_MS);
  assert.equal(refused.value, false);

  /* A stolen lock with the change still in its debounce: nothing will write it. */
  const env = windows();
  const c = openWindow('C', env);
  await c.store.boot();
  const d = openWindow('D', env);
  await d.store.boot();
  const pending = track(c.store.core.update((blk) => { blk.v = 1; }));
  c.channel.deaf = true;
  await d.store.editAnyway();
  await settleAll();
  assert.equal(pending.value, false);
  assert.equal(env.backend.records.get(YEAR).portfolios, undefined, 'and it was not written');
});

/* ── asking before the page closes (WO-1.16) ────────────────────────────── */

await check('beforeunload asks only when something is unsaved', async () => {
  const backend = memoryBackend();
  const clock = fakeClock();
  const { store } = makeStore(backend, clock);
  await store.boot();
  const win = new EventTarget();
  askBeforeClosing(store, win);
  const close = () => { const e = new Event('beforeunload', { cancelable: true }); win.dispatchEvent(e); return e; };

  assert.equal(close().defaultPrevented, false, 'nothing unsaved: no question');
  backend.failing = 2;
  store.update((d) => { d.testMarker = 'stuck'; });
  await clock.tick(DEBOUNCE_MS + RETRY_AFTER_MS);   // the chip is red
  backend.failing = 2;
  const asked = close();
  assert.equal(asked.defaultPrevented, true, 'the chip is red: ask first');
  await clock.tick(RETRY_AFTER_MS);
  store.update((d) => { delete d.testMarker; });
  await clock.tick(DEBOUNCE_MS);
  assert.equal(store.hasUnsaved(), false);
  assert.equal(close().defaultPrevented, false);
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
