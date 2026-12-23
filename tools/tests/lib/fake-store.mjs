/* The stand-ins the store's tests run on, for any test that needs the real store (app/shell/store.js) in bare
   Node: a fake clock, an in-memory backend whose writes can be held open, Web Locks and a BroadcastChannel.
   Moved here from store.test.mjs by WO-5.4, so file-job.test.mjs can steal the lock from a run that is filing.
   Not a test: tools/test.mjs runs only files named *.test.mjs. Nothing here is a real year. */
import { createStore, conflictError, storedMatches } from '../../../app/shell/store.js';

/* ── fakes ──────────────────────────────────────────────────────────────── */

export const settle = () => new Promise((r) => setImmediate(r));
export const settleAll = async (n = 12) => { for (let i = 0; i < n; i++) await settle(); };

/* Timers that run only when tick() says so, in due order, with every promise settled between them. */
export function fakeClock(start = new Date(2026, 11, 14, 8, 40, 0)) {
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
export function memoryBackend() {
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
export function lockHub() {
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
export function channelHub() {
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
export function makeStore(backend, clock, prefs = { year: '' }, extra = {}) {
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
export function openWindow(name, { backend, clock, prefs, locks, channels }) {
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

/* What two windows of the app at one origin share. */
export function windows() {
  return { backend: memoryBackend(), clock: fakeClock(), prefs: { year: '' }, locks: lockHub(), channels: channelHub() };
}
