/*
  The year document store: IndexedDB, and the save loop that keeps it current. Lifted from Planbook's
  src/store.js (Apache 2.0, same owner) WITHOUT ITS DRIVE SYNC PARTS (no sync store, no bookmark, no
  adopt). Restore (readStored() and restore()) came with WO-1.7, from Planbook's readStoredDocument()
  and restoreDocument(). What is Planbook's is said where it is; what differs is said where it differs.

  ── ONE OBJECT STORE, ONE RECORD PER YEAR, AND NOTHING NORMALIZED ──

  `years`, keyed by the year label, each record the whole document as one value (data-model.md
  § Conventions). Planbook's opening comment gives the reason and it holds here unchanged: a backup is
  one document written out, a restore is one document put back, and a future sync compares one thing
  and overwrites one thing. Splitting `students`, `assignments` or the core's `portfolios` block into
  stores of their own would look tidier and profile faster, and would quietly remove the property that
  keeps all three simple, without breaking anything you could test on a desk. Don't.

  ── THE SAVE LOOP ──

  update() mutates the live document and schedules a debounced write. Every write that lands bumps
  `rev` by exactly one and stamps `updatedAt`. `rev` counts SAVES, not edits: two edits inside the
  debounce window are one save and one rev, which is what debouncing is for. A failed write is retried
  once (the chip says ↻), then the chip goes red, the error is logged, and `rev` is put back, so memory
  never claims a save storage never saw.

  The pending write is flushed the moment the page stops being visible (flushWhenHidden() below): iOS
  kills a backgrounded installed app without warning, and a debounce timer that has not fired dies
  with it.

  ── WHY A FACTORY, WHICH PLANBOOK'S IS NOT ──

  Planbook's store is a module of top-level state that touches `document` and `indexedDB` as it loads.
  This one is createStore(deps): the persistence, the timers, the clock, the save chip and the
  remembered year are handed in. Node has no IndexedDB, and this is what lets tools/tests/store.test.mjs
  prove the rev, debounce, shape, read()/update() and two-year rules in bare Node, against an
  in-memory backend and a fake clock, with no dependency. app/shell/shell.js makes the one real
  instance, over indexedDbBackend() below, and is the only caller of createStore() in app/.

  This file is the only door to IndexedDB in the app (Planbook's rule): a second indexedDB.open()
  would be a second copy of openDb()'s careful behaviours, and two copies of a careful thing is one
  that will be edited and one that will not.

  ── THE CORE'S STORE ──

  `store.core` is the contract's two-function store (docs/core-contract.md § 2c): read() hands back the
  `portfolios` block or null, update(fn) creates the block if it is absent and hands it to fn. The core
  does every read-modify-write inside one update(fn) and never keeps the block across an await, so
  update() refuses an fn that returns a promise: by then the part after its first await is running
  outside the update, which is the stale-copy write the contract forbids.
*/

import {
  newYearDocument, normalizeYear, currentSchoolYear, yearToOpen, migrateDocument, localStamp,
} from './year-document.js';

/* Planbook's three numbers, and its reasons. Long enough to swallow a burst of typing, short enough
   that "✓ Saved" appears while the teacher is still looking. A pure debounce never fires while the
   teacher keeps going, so the ceiling makes the first save happen during the work, not after it.
   One retry after a short pause, because some IndexedDB failures (a transaction aborted while another
   tab upgraded the database) succeed a moment later, and a chip that goes straight to red for those
   trains the teacher to ignore red. */
export const DEBOUNCE_MS = 800;
export const MAX_WAIT_MS = 5000;
export const RETRY_AFTER_MS = 400;

/* ── the store ────────────────────────────────────────────────────────────── */

/*
  deps:
    backend        { get(year) → Promise<doc|undefined>, put(doc) → Promise, keys() → Promise<string[]> }.
                   put() must take its copy synchronously (IndexedDB's structured clone does), and
                   resolve only when the write has landed.
    onSaveState    (state) → void. The save chip's showSaveState(), in the app.
    rememberYear   (year) → void, and rememberedYear() → string. The `openYear` UI preference.
    setTimer, clearTimer, now, uuid, log    the clock, ids and console, so the tests can pin them.
*/
export function createStore(deps) {
  const backend = deps.backend;
  const onSaveState = deps.onSaveState || (() => {});
  const rememberYear = deps.rememberYear || (() => {});
  const rememberedYear = deps.rememberedYear || (() => '');
  const setTimer = deps.setTimer || ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = deps.clearTimer || ((t) => clearTimeout(t));
  const now = deps.now || (() => new Date());
  const uuid = deps.uuid;
  const log = deps.log || console;

  let current = null;        /* the open year document, live in memory */
  let dirty = false;         /* memory differs from what is stored */
  let saving = false;
  let inFlight = null;       /* the write that is running, for flush() to await */
  let debounceTimer = null;
  let maxWaitTimer = null;

  /* The open document, live. Read it directly (a plain object; array operations over it are the query
     layer). Write only through update(), or the change is in memory and nowhere else. */
  function getDoc() { return current; }

  /*
    Mutate the open document and schedule a save. Returns what `mutate` returned. The save is scheduled
    even if `mutate` throws part-way: whatever it changed is already in memory, and memory is what gets
    written, so a half-done edit is saved rather than left to be swept up by an unrelated later one.
  */
  function update(mutate) {
    if (!current) throw new Error('store: no year document is open');
    let out;
    try {
      out = mutate(current);
    } finally {
      schedule();
    }
    if (out && typeof out.then === 'function') {
      throw new Error('store: update() was handed a function that returned a promise. Every '
        + 'read-modify-write happens inside one synchronous update (core-contract.md § 2c): whatever '
        + 'ran after its first await changed a copy outside the update.');
    }
    return out;
  }

  function schedule() {
    dirty = true;
    clearTimer(debounceTimer);
    debounceTimer = setTimer(save, DEBOUNCE_MS);
    if (!maxWaitTimer) maxWaitTimer = setTimer(save, MAX_WAIT_MS);
  }

  function clearTimers() {
    clearTimer(debounceTimer); debounceTimer = null;
    clearTimer(maxWaitTimer); maxWaitTimer = null;
  }

  function save() {
    /* A timer that fires during a write is not dropped: the write re-checks `dirty` when it settles and
       schedules the next one itself (Planbook). Clearing the timers before this guard would lose it. */
    if (saving) return inFlight;
    clearTimers();
    if (!current || !dirty) return Promise.resolve(true);
    saving = true;
    dirty = false;
    inFlight = writeCurrent(current);
    return inFlight;
  }

  async function writeCurrent(doc) {
    /* rev and updatedAt advance once per save, before the write, and are put back if it never lands
       (Planbook). A retry of a failed write is the SAME save and does not bump again. */
    const prevRev = doc.rev;
    const prevUpdatedAt = doc.updatedAt;
    doc.rev = prevRev + 1;
    doc.updatedAt = localStamp(now());

    onSaveState('saving');
    let landed = false;
    try {
      await backend.put(doc);
      landed = true;
      onSaveState('saved');
    } catch (first) {
      onSaveState('retry');
      try {
        await new Promise((r) => setTimer(r, RETRY_AFTER_MS));
        await backend.put(doc);
        landed = true;
        onSaveState('saved');
      } catch (second) {
        doc.rev = prevRev;
        doc.updatedAt = prevUpdatedAt;
        /* Still unsaved, which is what `dirty` means. NOT rescheduled, and every timer cleared
           (Planbook's two reasons): a write that fails for a permanent reason fails again in 800ms,
           and a chip flapping red every second is worse than one that stays red. The next edit, or
           the next flush, tries again. NEVER SWALLOWED: the chip goes red, and announces itself
           (save-indicator.js, CHIP-04), and the console says why. */
        dirty = true;
        clearTimers();
        onSaveState('error');
        log.error('store: the year document for ' + doc.year + ' could not be saved, and the last '
          + 'change is only in memory. Storage may be full, or this may be a private browsing '
          + 'window. Cause:', second);
      }
    }

    saving = false;
    inFlight = null;
    /* An edit that arrived while the write was in the air. Only after a write that landed. */
    if (landed && dirty) schedule();
    return landed;
  }

  /* Write now, and resolve when there is nothing left to write. Never rejects (Planbook): a failure is
     on the chip and in the console, and a caller awaiting a flush is usually about to switch years or
     lose the page, where throwing helps nobody. Resolves true when nothing is left unsaved. */
  async function flush() {
    if (inFlight) await inFlight;
    clearTimers();
    await save();
    return !dirty;
  }

  /* For the tests and the year picker: is there a change in memory that storage has not got? */
  function hasUnsaved() { return dirty || saving; }

  /* ── years ── */

  async function listYears() {
    const keys = await backend.keys();
    return keys.slice().sort();
  }

  /* Whatever is pending belongs to the document that is about to stop being current, so it is written
     first, and if it would not write, the switch does not happen: dropping `current` with an unsaved
     change in it is the one way this store could lose an edit without a word (Planbook). */
  async function leaveCurrent() {
    await flush();
    if (current && dirty) {
      throw new Error('store: the ' + current.year + ' school year has a change that would not save, '
        + 'so Portfolios has not switched years: switching now would throw that change away. Free up '
        + 'storage on this device, then try again.');
    }
  }

  async function openYear(year) {
    await leaveCurrent();
    const stored = await backend.get(year);
    if (!stored) throw new Error('store: there is no ' + year + ' school year on this device.');
    const result = migrateDocument(stored);
    current = result.doc;
    dirty = false;
    rememberYear(current.year);
    if (result.applied.length) {
      /* Written back at once, so a document is migrated once and not on every open. A save like any
         other: it bumps rev. */
      dirty = true;
      await flush();
      log.info('store: migrated the ' + current.year + ' document (' + result.applied.join(', ') + ')');
    }
    return current;
  }

  /* An EMPTY document, opened. Nothing is carried over from the year that was open (Planbook's
     year-picker.js): a roster carried forward is wrong for most classes in September, and the record
     of prints and filings belongs to the year they happened in. */
  async function createYear(year) {
    const label = normalizeYear(year);
    if (!label) throw new Error('store: "' + year + '" is not a school year. Write it as 2027-2028.');
    if (await backend.get(label)) {
      throw new Error('store: there is already a ' + label + ' school year on this device.');
    }
    await leaveCurrent();
    current = newYearDocument(label, { uuid, now });
    rememberYear(current.year);
    dirty = true;
    await flush();
    return current;
  }

  /* Load on open: yearToOpen()'s answer (the remembered year, else the current school year, else the
     newest), or, on a device with no year at all, a new document for the current school year. */
  async function boot() {
    const years = await listYears();
    const year = yearToOpen(years, rememberedYear(), now());
    if (year) return openYear(year);
    return createYear(currentSchoolYear(now()));
  }

  /* ── restore (WO-1.7), lifted from Planbook's readStoredDocument() and restoreDocument() ── */

  /* The stored record for a year exactly as it sits on disk: NOT migrated, NOT opened, NOT made
     current. For the restore confirmation, which has to describe the record it is about to replace,
     and that record is sometimes one openYear() would refuse (a year written by a newer build still
     has a roster worth counting). Undefined when there is no record for that year. */
  function readStored(year) { return backend.get(year); }

  /*
    Replace one year's record with a document that app/shell/backup-file.js's parseBackup() has
    already read, migrated and checked, and open it. THE SWAP, and the order of its lines is WO-1.7's
    Traps line: never restore into the open document in place.

      - Whatever is pending for the open year is written first, and if it will not write the restore
        is refused, for the reason a year switch is (leaveCurrent()). It also means a restore of the
        SAME year does not race a debounced save of the document it replaces.
      - The incoming document is COPIED. Neither the caller's object nor the open document is ever
        the thing that changes, so a failure at any line below leaves both exactly as they were.
      - Nothing in memory moves until the backend has said the new record has landed (put() resolves
        on the transaction's `complete`). If the write throws, this throws, and the open document,
        the header and the stored record are all as they were: there is no half-restored state.

    WHICH YEAR: the one named in the file, never the one that happens to be open. A 2025-2026 backup
    restored while 2026-2027 is open replaces (or adds) 2025-2026 and opens it; 2026-2027 is not
    touched, and is not quietly relabelled either (Planbook).

    WHAT rev BECOMES: max(this computer's rev for the year, the file's) + 1, and updatedAt is now
    (Planbook, with this app's local stamp). rev never goes backwards for a year on a device, so a
    later sync never meets a rev this document never had. The content comes back exactly as the file
    holds it; rev and updatedAt are save bookkeeping, which is why WO-1.7's round trip is "identical
    in content".

    The save chip is left alone: a restore is not a save, as a year switch is not (Planbook). The
    restore reports in its own dialog, where the teacher is looking.
  */
  async function restore(incoming) {
    await leaveCurrent();
    const doc = structuredClone(incoming);
    const year = normalizeYear(doc && doc.year);
    if (!year || year !== doc.year) {
      throw new Error('store: the document to restore has no school year it can be filed under.');
    }
    const existing = await backend.get(year);
    const priorRev = Math.max(Number(existing && existing.rev) || 0, Number(doc.rev) || 0);
    doc.rev = priorRev + 1;
    doc.updatedAt = localStamp(now());

    await backend.put(doc);

    clearTimers();
    current = doc;
    dirty = false;
    rememberYear(current.year);
    return current;
  }

  /* ── the contract's store for the core (core-contract.md § 2c) ── */

  const core = {
    /* The block, or null if the core has never written one. A COPY, not the live block: a read is for
       looking, and a write that went through the copy would change nothing, loudly, instead of
       changing memory without scheduling a save, silently. Every write goes through update(). */
    read() {
      if (!current) throw new Error('store: no year document is open');
      return current.portfolios ? structuredClone(current.portfolios) : null;
    },
    /*
      Creates the block if it is absent, then hands it to fn, inside one document update.

      THE BLOCK IS CREATED AS `{}`, AND THE CORE FILLS IT. What goes inside (`v`, `prints`, `filings`,
      `runs`) is the core's shape (data-model.md § The block), and a shell that seeded it would be a
      second author of that shape: the module's shell in Planbook would have to seed it identically,
      forever. Created empty, the block's shape is decided in one place, the core, in both forms.
    */
    update(fn) {
      return update((doc) => {
        if (!doc.portfolios || typeof doc.portfolios !== 'object') doc.portfolios = {};
        return fn(doc.portfolios);
      });
    },
  };

  return {
    getDoc, update, flush, hasUnsaved, listYears, openYear, createYear, boot, readStored, restore, core,
  };
}

/*
  Flush the moment the page stops being visible (Planbook). Both events, because neither covers the
  other on iOS: `visibilitychange` fires when the teacher switches apps or locks the screen, `pagehide`
  when the page is navigated away or put in the back/forward cache. Firing twice is harmless: the
  second finds nothing dirty.

  The honest limit, Planbook's: an IndexedDB write is asynchronous, and a page killed before the
  transaction completes loses it anyway. Starting the write at the first sign of backgrounding is the
  most a page can do, which is why the debounce is 800ms and not 5s.

  `doc` and `win` are handed in (the page's document and window, from app/shell/shell.js) so the tests
  can fire the events at stand-ins.
*/
export function flushWhenHidden(store, doc, win) {
  doc.addEventListener('visibilitychange', () => {
    if (doc.visibilityState === 'hidden') store.flush();
  });
  win.addEventListener('pagehide', () => { store.flush(); });
}

/* ── IndexedDB ────────────────────────────────────────────────────────────── */

const DB_NAME = 'portfolios';
/* The IndexedDB version, which is NOT the document's schemaVersion and never tracks it. It changes only
   when the object stores themselves change; a document shape change goes through MIGRATIONS in
   year-document.js. */
const DB_VERSION = 1;
const STORE = 'years';

/*
  The backend createStore() is handed in the app. Planbook's openDb() and writeDocument(), with their
  three careful behaviours: the open can throw (Safari private browsing), another tab's upgrade is let
  through by closing this connection, and a blocked open is refused by name. Nothing touches indexedDB
  until the first call, so importing this file in Node is harmless.
*/
export function indexedDbBackend() {
  let dbPromise = null;

  function openDb() {
    return new Promise((resolve, reject) => {
      let req;
      try { req = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { reject(e); return; }
      req.onupgradeneeded = () => {
        const db = req.result;
        /* No index: a document loads whole and is written whole. An index on `years` would be the first
           half of splitting the document. Guarded by `contains`, so the step is safe from any version. */
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'year' });
      };
      req.onsuccess = () => {
        const db = req.result;
        /* Another tab upgrading the database waits on every open connection. Closing here lets it
           through, and this tab reconnects on its next call. */
        db.onversionchange = () => { db.close(); dbPromise = null; };
        resolve(db);
      };
      req.onerror = () => reject(req.error || new Error('IndexedDB refused to open'));
      req.onblocked = () => reject(new Error('another Portfolios tab is holding the database open'));
    });
  }

  function connect() {
    if (!dbPromise) dbPromise = openDb().catch((e) => { dbPromise = null; throw e; });
    return dbPromise;
  }

  function request(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('the IndexedDB request failed'));
    });
  }

  return {
    async get(year) {
      const db = await connect();
      return request(db.transaction(STORE, 'readonly').objectStore(STORE).get(year));
    },
    /* Just the labels, with getAllKeys: listing the years should not load every year's document. */
    async keys() {
      const db = await connect();
      return request(db.transaction(STORE, 'readonly').objectStore(STORE).getAllKeys());
    },
    put(doc) {
      return connect().then((db) => new Promise((resolve, reject) => {
        let t;
        try {
          t = db.transaction(STORE, 'readwrite');
          /* put() clones the document synchronously, here. A DataCloneError (a function or a DOM node
             that got into the document) throws from this line rather than arriving as an event, which
             is why it is inside the try. */
          t.objectStore(STORE).put(doc);
        } catch (e) { reject(e); return; }
        /* Resolve on `complete`, never on the request's `success`: a request can succeed and the
           transaction still abort (quota, a closing connection), and "✓ Saved" for a write that was
           then thrown away is the one lie the chip must never tell. */
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error || new Error('the save transaction failed'));
        t.onabort = () => reject(t.error || new Error('the save transaction was aborted'));
      }));
    },
  };
}
