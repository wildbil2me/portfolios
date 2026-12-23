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

  A SAVE THE CORE CAN WAIT FOR (WO-5.1). store.core.update(fn) returns a promise, so the core can make
  a filing's intent durable before its upload starts, and the filing durable as it lands. The rules:

    - It resolves true once a write that CARRIES the change has landed: the first write whose copy was
      taken after the edit (a retry takes a fresh copy, so an edit made during the retry wait is in it).
      A change made while a write is in the air is not in that write, and waits for the next one.
    - It resolves false when that write fails (both attempts, or a conflict), and so does every promise
      still waiting then, including one for an edit made while the failed write was in the air: after a
      failure the store does not write again by itself (the chip is red), so there is nothing to wait
      for. False means "not on disk now". The change stays in memory, and a later write may still carry
      it, but this promise has already answered.
    - A change that landed is never answered false by a later failure: each promise settles once, with
      the first write that decides it.
    - It also resolves false when no write is coming: a window that lost the lock or met a conflict,
      and a document replaced under it (a reload). A LOCK STOLEN WHILE A WRITE IS IN THE AIR settles
      false at once, for that write's edits and any made during it (WO-5.4): the write may still land,
      and false then errs on the side a caller can recover from. It never rejects, and never waits
      forever.
    - IT DOES NOT HURRY THE WRITE. The change is scheduled like any other, and the promise settles when
      the debounced write lands (DEBOUNCE_MS after the last edit, MAX_WAIT_MS at most) or sooner when
      something flushes. So a core write nobody awaits (a print record) costs no extra write of the
      whole year document, and a burst of edits is still one save. A caller that awaits waits up to
      DEBOUNCE_MS for that, unless it flushes. Filing does (WO-5.4, file-send.js recordStore()): it
      awaits two saves a section, which the debounce would make a minute for a class of thirty.

  The shell's own update() is unchanged: it returns what `mutate` returned, and the screens ignore saves.

  ── ONE WINDOW EDITS (WO-1.16) ──

  Each window loads a year once and writes its whole copy back, so two windows editing at once would
  each write over the other, and the chip would say "✓ Saved" in both. The installed app and a forgotten
  browser tab are two windows. So only one window edits at a time, and the rest are read-only.

    - THE LOCK. The editing window holds one Web Locks lock (LOCK_NAME) for the whole app, not one per
      year: switching years, starting one and restoring all write. The first window to open takes it
      (`ifAvailable`). A window that cannot is a READER: update(), createYear() and restore() throw
      READ_ONLY there, and it queues for the lock, so when the editing window closes, the reader is
      handed the lock by the browser, reloads the year from storage and becomes the editor by itself.
    - TAKEOVER IS ASKED FOR, NOT TAKEN. askToEdit() asks the editing window over the BroadcastChannel.
      That window stops taking edits, flushes, answers `ready`, and keeps the lock until the asker
      takes it with `steal` (a third window queued for the lock cannot slip in between; if the asker
      never takes it, the old editor lets go after HANDOVER_HOLD_MS). Only if no answer comes within
      ASK_WAIT_MS (a frozen background tab, a crashed one) does the reader offer editAnyway(), which
      steals at once. A steal straight away would let the old window's pending save land after the new
      window had loaded; that is what the backstop below is for, and why it is not the first resort.
    - THE NEW EDITOR RELOADS FROM STORAGE after it gets the lock, never trusting the copy it read while
      read-only: the old editor's last flush lands between the two.
    - A READER REDRAWS ON EVERY SAVE. Each landed write (and a restore) posts `saved` on the channel;
      a reader showing that year reloads it and calls onReload, so it is never older than the store.
    - THE BACKSTOP. Every write is put(doc, expect): the backend reads the stored record in the SAME
      readwrite transaction and aborts with CONFLICT unless its `rev` is `expect`, the rev this window
      last loaded or wrote (doc.rev - 1, since writeCurrent bumps first; `null` for a year never yet
      stored). A window that has lost the lock does not write at all. Either way the chip goes red,
      saying another window changed the year, and the window drops to read-only. That catches what
      gets past the lock: a stolen lock, a browser with no Web Locks, an older build still open.

  The lock and the channel are handed in (deps.locks, deps.channel), as the timers are, so the tests
  fake both in bare Node. With neither (an old browser), every window is an editor and the backstop is
  the only guard.

  ── NOTHING IS DROPPED DURING A SWITCH ──

  openYear(), createYear() and restore() replace `current` after awaiting storage. An update() made in
  between would change a document about to be thrown away, so update() throws SWITCHING then, by name,
  instead of being silently lost.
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

/* One editing window (WO-1.16). The lock's and the channel's names are this app's, at this origin.
   ASK_WAIT_MS: long enough for a busy but awake window to flush and answer, short enough that a teacher
   looking at a frozen one is not left wondering. HANDOVER_HOLD_MS: how long an old editor that has
   answered keeps the lock for the asker to take, before it lets go so the lock is never held by a
   window that is not editing. */
export const LOCK_NAME = 'portfolios-editor';
export const CHANNEL_NAME = 'portfolios-editor';
export const ASK_WAIT_MS = 4000;
export const HANDOVER_HOLD_MS = 10000;

/* The store's named errors (`e.name`), so a caller and a test can tell them apart without reading
   the sentence. */
export const READ_ONLY = 'ReadOnlyError';
export const SWITCHING = 'YearSwitchingError';
export const CONFLICT = 'ConflictError';

function named(name, message) {
  const e = new Error(message);
  e.name = name;
  return e;
}

/* The backstop's refusal, made in one place for indexedDbBackend() below and the tests' backend.
   `found` is the stored rev (undefined when there is no record); `expected` is what this window last
   loaded or wrote (null for a year it has never stored). */
export function conflictError(year, found, expected) {
  const what = found === undefined
    ? 'is no longer on this device'
    : 'was saved by another window (it is at save ' + found + ', and this window last saw save '
      + (expected === null ? 'none' : expected) + ')';
  return named(CONFLICT, 'store: the ' + year + ' school year ' + what + ', so this window has not '
    + 'written its copy over it.');
}

/* Does a stored record match what a write expects? `expect` undefined is no check (a backend that
   predates the backstop); null means the record must be absent (a new year's first write). */
export function storedMatches(stored, expect) {
  if (expect === undefined) return true;
  if (expect === null) return stored === undefined;
  return stored !== undefined && stored.rev === expect;
}

/* ── the store ────────────────────────────────────────────────────────────── */

/*
  deps:
    backend        { get(year) → Promise<doc|undefined>, put(doc, expect) → Promise,
                   keys() → Promise<string[]> }. put() must take its copy synchronously (IndexedDB's
                   structured clone does), and resolve only when the write has landed. It must read
                   the stored record in the same transaction as the write, and reject with
                   conflictError() unless storedMatches(stored, expect) (WO-1.16's backstop).
    onSaveState    (state) → void. The save chip's showSaveState(), in the app. 'conflict' is the
                   backstop's refusal (the chip's red state, saying another window changed the year).
    rememberYear   (year) → void, and rememberedYear() → string. The `openYear` UI preference.
    setTimer, clearTimer, now, uuid, log    the clock, ids and console, so the tests can pin them.
    locks          Web Locks (`navigator.locks`): request(name, options?, callback). Absent: every
                   window edits, and only the backstop guards.
    channel        A BroadcastChannel (postMessage, addEventListener('message')). Absent: no takeover
                   by asking and no redraw on another window's save.
    onEditState    (state) → void: { editing, asking, noAnswer, refused }, whenever it changes. The
                   read-only banner, in the app.
    onReload       (doc) → void: the open document was replaced from storage (a reader redrawing on
                   another window's save, or this window becoming the editor). Repaint everything.
    windowId       This window's name on the channel; random when absent.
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
  let locks = deps.locks || null;
  const channel = deps.channel || null;
  const onEditState = deps.onEditState || (() => {});
  const onReload = deps.onReload || (() => {});
  const me = deps.windowId || ('w' + Math.random().toString(36).slice(2) + Date.now().toString(36));

  let current = null;        /* the open year document, live in memory */
  let dirty = false;         /* memory differs from what is stored */
  let saving = false;
  let inFlight = null;       /* the write that is running, for flush() to await */
  let debounceTimer = null;
  let maxWaitTimer = null;

  /* A save the core can wait for (WO-5.1; the rules are in the header, under THE CORE'S STORE).
     `editSeq` counts update() calls; `waitingFor` holds { seq, resolve } for each store.core.update()
     whose promise has not settled. */
  let editSeq = 0;
  let waitingFor = [];

  /* The backstop: the stored rev of the open year as this window last loaded or wrote it. null for a
     year this window made and has not yet stored. */
  let baseRev = null;
  /* What is switching, said in words, while openYear/createYear/restore are between their awaits. */
  let switching = '';
  let switchDepth = 0;

  /* One editing window. `editing` is whether update() is allowed here. `held` is the lock, when this
     window has it ({ token, release }). `stopped` is set when this window lost the right to write (a
     conflict, a stolen lock) and cleared when it becomes the editor again by reloading. */
  let editing = !locks;
  let held = null;
  let waiting = false;
  let stopped = false;
  let asking = false;
  let noAnswer = false;
  let refused = false;
  let askTimer = null;
  let handoverTimer = null;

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
    if (switching) {
      throw named(SWITCHING, 'store: Portfolios is ' + switching + ', so this change was not made. Make '
        + 'it again once the year is open.');
    }
    if (!editing) throw readOnlyError();
    editSeq++;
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
    /* A window that lost the right to write has already said so on the chip, once. Trying again on
       every flush would only say it again. */
    if (stopped) { settleWaiting(false); return Promise.resolve(false); }
    saving = true;
    dirty = false;
    inFlight = writeCurrent(current);
    return inFlight;
  }

  async function writeCurrent(doc) {
    /* rev and updatedAt advance once per save, before the write, and are put back if it never lands
       (Planbook). A retry of a failed write is the SAME save and does not bump again, and it is held
       to the SAME check: `expect` is taken once, here (WO-1.16's backstop). */
    const prevRev = doc.rev;
    const prevUpdatedAt = doc.updatedAt;
    const expect = baseRev;
    doc.rev = prevRev + 1;
    doc.updatedAt = localStamp(now());

    onSaveState('saving');
    let landed = false;
    let failure = null;
    /* The last edit this write carries: read on the same turn as put(), which copies the document
       synchronously, so every update() up to here is in the copy and none after it is. A retry copies
       the document again, as it is then, so it reads this again. */
    let carried = editSeq;
    try {
      await putChecked(doc, expect);
      landed = true;
    } catch (first) {
      if (first && first.name === CONFLICT) {
        /* Not retried: the stored copy is newer, and it will still be newer in 400ms. */
        failure = first;
      } else {
        onSaveState('retry');
        try {
          await new Promise((r) => setTimer(r, RETRY_AFTER_MS));
          carried = editSeq;
          await putChecked(doc, expect);
          landed = true;
        } catch (second) {
          failure = second;
        }
      }
    }

    if (landed) {
      baseRev = doc.rev;
      onSaveState('saved');
      post({ type: 'saved', year: doc.year, rev: doc.rev });
      settleWaiting(true, carried);
    } else {
      /* Every promise still waiting says false, the ones this write carried and the ones made while it
         was in the air: after a failure the store does not write again by itself, so nothing is
         coming that a caller could wait for. */
      settleWaiting(false);
      doc.rev = prevRev;
      doc.updatedAt = prevUpdatedAt;
      /* Still unsaved, which is what `dirty` means. NOT rescheduled, and every timer cleared
         (Planbook's two reasons): a write that fails for a permanent reason fails again in 800ms,
         and a chip flapping red every second is worse than one that stays red. The next edit, or
         the next flush, tries again. NEVER SWALLOWED: the chip goes red, and announces itself
         (save-indicator.js, CHIP-04), and the console says why. */
      dirty = true;
      clearTimers();
      if (failure && failure.name === CONFLICT) {
        onSaveState('conflict');
        log.error('store: the last change to ' + doc.year + ' was not saved, because another window '
          + 'changed this year or is editing it. This window is now read-only. Cause:', failure);
        dropToReader();
      } else {
        onSaveState('error');
        log.error('store: the year document for ' + doc.year + ' could not be saved, and the last '
          + 'change is only in memory. Storage may be full, or this may be a private browsing '
          + 'window. Cause:', failure);
      }
    }

    saving = false;
    inFlight = null;
    /* An edit that arrived while the write was in the air. Only after a write that landed. */
    if (landed && dirty) schedule();
    return landed;
  }

  /* A write, if this window may still make one. A window that has lost the lock (stolen) or met a
     conflict does not write at all: the backstop's refusal, without a transaction. */
  function putChecked(doc, expect) {
    if (stopped || (locks && !held)) {
      return Promise.reject(named(CONFLICT, 'store: this window is no longer the one editing '
        + doc.year + ', so it has not written its copy.'));
    }
    return backend.put(doc, expect);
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

  /* A promise for the edit just made: resolved by settleWaiting(), never rejected. */
  function whenWritten() {
    const seq = editSeq;
    return new Promise((resolve) => { waitingFor.push({ seq, resolve }); });
  }

  /* Settle the waiting promises with `ok`: those whose edit is at or before `upTo`, or all of them.
     The rest keep waiting, for the next write. */
  function settleWaiting(ok, upTo = Infinity) {
    if (!waitingFor.length) return;
    const due = waitingFor.filter((w) => w.seq <= upTo);
    waitingFor = waitingFor.filter((w) => w.seq > upTo);
    for (const w of due) w.resolve(ok);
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

  /* Run a year switch with update() refused by name until it is over (WO-1.16): every await in it is
     a gap an edit could fall into, and the edit would land in a document about to be replaced. Nested
     switches (boot opening a year, a takeover reopening one) keep the outer one's words. */
  async function during(what, fn) {
    if (!switchDepth) switching = what;
    switchDepth++;
    try {
      return await fn();
    } finally {
      switchDepth--;
      if (!switchDepth) switching = '';
    }
  }

  /* Read a year's record into `current`, as stored. Returns the migration steps applied in memory;
     the caller writes them back when this window is the editor. */
  async function load(year) {
    const stored = await backend.get(year);
    if (!stored) throw new Error('store: there is no ' + year + ' school year on this device.');
    const storedRev = stored.rev;
    const result = migrateDocument(stored);
    clearTimers();
    /* The document any waiting edit changed is being replaced, so its write is not coming. A switch
       flushes first, so this only ever finds a promise a lost lock or a reload left behind. */
    settleWaiting(false);
    current = result.doc;
    baseRev = storedRev;
    dirty = false;
    return result.applied;
  }

  function openYear(year) {
    return during('opening the ' + year + ' school year', async () => {
      await leaveCurrent();
      const applied = await load(year);
      rememberYear(current.year);
      if (applied.length && editing) {
        /* Written back at once, so a document is migrated once and not on every open. A save like any
           other: it bumps rev. A read-only window keeps the migration in memory and writes nothing;
           the editor writes it back. */
        dirty = true;
        await flush();
        log.info('store: migrated the ' + current.year + ' document (' + applied.join(', ') + ')');
      }
      return current;
    });
  }

  /* An EMPTY document, opened. Nothing is carried over from the year that was open (Planbook's
     year-picker.js): a roster carried forward is wrong for most classes in September, and the record
     of prints and filings belongs to the year they happened in. */
  function createYear(year) {
    if (!editing) return Promise.reject(readOnlyError());
    return during('starting the ' + year + ' school year', async () => {
      const label = normalizeYear(year);
      if (!label) throw new Error('store: "' + year + '" is not a school year. Write it as 2027-2028.');
      if (await backend.get(label)) {
        throw new Error('store: there is already a ' + label + ' school year on this device.');
      }
      await leaveCurrent();
      current = newYearDocument(label, { uuid, now });
      /* Never stored: its first write expects no record, and finds one only if another window made
         the same year in the meantime. */
      baseRev = null;
      rememberYear(current.year);
      dirty = true;
      await flush();
      return current;
    });
  }

  /* The year to open at launch or on taking over with nothing open: yearToOpen()'s answer (the
     remembered year, else the current school year, else the newest), or, on a device with no year at
     all, a new document for the current school year (the editor only: a reader waits for the editor's
     first save, and shows nothing until then). */
  async function openOrCreate() {
    const years = await listYears();
    const year = yearToOpen(years, rememberedYear(), now());
    if (year) return openYear(year);
    if (!editing) return null;
    return createYear(currentSchoolYear(now()));
  }

  /* Load on open. With Web Locks, the lock decides first whether this window edits or reads. */
  async function boot() {
    if (locks) {
      let got = false;
      try {
        got = await takeLock({ ifAvailable: true });
      } catch (e) {
        /* A browser whose Web Locks refuse outright (not "taken": broken) is treated as one with none,
           and the backstop is the guard. */
        log.error('store: Web Locks refused, so this window edits without the one-window lock. Cause:', e);
        locks = null;
        got = true;
      }
      editing = got;
      notify();
      if (!got) {
        const doc = await openOrCreate();
        waitForLock();
        return doc;
      }
    } else {
      editing = true;
      notify();
    }
    return openOrCreate();
  }

  /* ── one editing window (WO-1.16; see the header) ── */

  function readOnlyError() {
    return named(READ_ONLY, 'store: Portfolios is open in another window, and only one window can make '
      + 'changes at a time, so this change was not made here. Choose Edit here instead, or make it in '
      + 'the other window.');
  }

  function editState() {
    return { editing, asking, noAnswer, refused };
  }

  function notify() { onEditState(editState()); }

  function post(message) {
    if (!channel) return;
    try {
      channel.postMessage(Object.assign({ from: me }, message));
    } catch (e) {
      log.error('store: a message to the other Portfolios windows could not be sent. Cause:', e);
    }
  }

  /*
    Ask for the lock. Resolves true once granted, false when `ifAvailable` found it taken. The grant
    is held by a promise this window resolves only when it lets go (releaseHeld()). If the browser
    takes it back (another window's `steal`), the request's promise rejects and lostLock() runs. Each
    grant carries a token, so a stale rejection never clears a newer grant.
  */
  function takeLock(options) {
    return new Promise((resolve, reject) => {
      const token = {};
      let granted = false;
      let request;
      try {
        request = locks.request(LOCK_NAME, options, (lock) => {
          if (!lock) { resolve(false); return undefined; }
          granted = true;
          return new Promise((release) => {
            held = { token, release };
            resolve(true);
          });
        });
      } catch (e) {
        reject(e);
        return;
      }
      Promise.resolve(request).then(() => {}, (e) => {
        if (!granted) { reject(e); return; }
        if (held && held.token === token) {
          held = null;
          lostLock();
        }
      });
    });
  }

  function releaseHeld() {
    clearTimer(handoverTimer); handoverTimer = null;
    if (!held) return;
    const h = held;
    held = null;
    h.release();
  }

  /* Queue for the lock, once. Granted when the window holding it lets go or closes: this window then
     becomes the editor by itself. */
  function waitForLock() {
    if (!locks || waiting) return;
    waiting = true;
    takeLock({}).then((got) => {
      waiting = false;
      if (got) becomeEditor();
    }, (e) => {
      waiting = false;
      log.error('store: this window could not queue for the editing lock. Cause:', e);
    });
  }

  /* Another window stole the lock (Edit here anyway). This window writes nothing more: a change not
     yet saved is said on the chip and stays only in memory. */
  function lostLock() {
    clearTimer(handoverTimer); handoverTimer = null;
    clearTimers();
    const hadEdits = dirty && !saving;
    editing = false;
    stopped = true;
    notify();
    /* Whatever is waiting answers false NOW, a write in the air included (WO-5.4): it is not on disk yet,
       the new editor's save may refuse it, and nothing this window does next can depend on it. Filing
       awaits these, and must stop at once rather than when that write settles. */
    settleWaiting(false);
    if (hadEdits) {
      onSaveState('conflict');
      log.error('store: another window took over editing, and the last change here was not saved.');
    }
    waitForLock();
  }

  /* The backstop refused a write. This window stops writing and reads; if it still holds the lock it
     keeps it, so askToEdit() can reload and edit again at once. */
  function dropToReader() {
    editing = false;
    stopped = true;
    notify();
    waitForLock();
  }

  /*
    This window becomes the editor: it RELOADS the open year from storage (Traps: never trusting the
    copy it read while read-only, because the old editor's last flush lands between the two), or opens
    one if it had none, then says so to the screens.
  */
  async function becomeEditor() {
    clearTimer(askTimer); askTimer = null;
    asking = false; noAnswer = false; refused = false;
    editing = true;
    stopped = false;
    dirty = false;
    clearTimers();
    try {
      await during('taking over editing', async () => {
        const year = current ? current.year : null;
        if (year && await backend.get(year)) await openYear(year);
        else await openOrCreate();
      });
    } catch (e) {
      log.error('store: this window became the editor, but could not reload the year. Cause:', e);
    }
    notify();
    onReload(current);
    return true;
  }

  /* "Edit here instead": ask the editing window to save and let go. If this window still holds the
     lock (it dropped to read-only on a conflict) there is nobody to ask: it reloads and edits. */
  function askToEdit() {
    if (editing) return Promise.resolve(true);
    if (held || (!locks && !channel)) return becomeEditor();
    if (!channel) return editAnyway();
    asking = true; noAnswer = false; refused = false;
    notify();
    post({ type: 'ask' });
    clearTimer(askTimer);
    askTimer = setTimer(() => {
      askTimer = null;
      if (!asking) return;
      asking = false;
      noAnswer = true;
      notify();
    }, ASK_WAIT_MS);
    return Promise.resolve(false);
  }

  /* "Edit here anyway": take the lock without an answer (`steal`). The old window's writes are then
     stopped by losing the lock and, for one already in the air, by the backstop. */
  async function editAnyway() {
    clearTimer(askTimer); askTimer = null;
    asking = false;
    if (locks && !held) {
      try {
        await takeLock({ steal: true });
      } catch (e) {
        log.error('store: the editing lock could not be taken. Cause:', e);
        noAnswer = true;
        notify();
        return false;
      }
    }
    return becomeEditor();
  }

  /* The editing window, asked to let go: no more edits from here, the pending save flushed, then
     `ready`. If the save will not land (storage full), it keeps editing and says `refused`: handing
     over now would throw that change away. */
  async function handOver(to) {
    if (!editing && !held) return;
    if (editing) {
      editing = false;
      notify();
      const clean = await flush();
      if (!clean && !stopped) {
        editing = true;
        notify();
        post({ type: 'refused', to });
        return;
      }
    }
    post({ type: 'ready', to });
    if (held) {
      const mine = held;
      clearTimer(handoverTimer);
      handoverTimer = setTimer(() => { if (held === mine) releaseHeld(); }, HANDOVER_HOLD_MS);
    }
    waitForLock();
  }

  /* A reader shows the year the editor just saved: reloaded from storage, then repainted. */
  async function showSaved(message) {
    if (editing) return;
    try {
      if (!current) {
        if (await openOrCreate()) onReload(current);
        return;
      }
      if (message.year !== current.year || message.rev === baseRev) return;
      await during('showing the latest save', () => load(current.year));
      onReload(current);
    } catch (e) {
      log.error('store: the latest save from the other window could not be shown here. Cause:', e);
    }
  }

  function onMessage(message) {
    if (!message || typeof message !== 'object' || message.from === me) return;
    if (message.type === 'saved') { showSaved(message); return; }
    if (message.type === 'ask') { handOver(message.from); return; }
    if (message.to !== me) return;
    if (message.type === 'ready' && (asking || noAnswer)) { editAnyway(); return; }
    if (message.type === 'refused' && asking) {
      clearTimer(askTimer); askTimer = null;
      asking = false; noAnswer = true; refused = true;
      notify();
    }
  }

  if (channel) channel.addEventListener('message', (e) => onMessage(e && e.data));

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
  function restore(incoming) {
    if (!editing) return Promise.reject(readOnlyError());
    return during('restoring a backup', async () => {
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

      /* The backstop holds a restore too: the record replaced must still be the one just read. */
      await putChecked(doc, existing ? existing.rev : null);

      clearTimers();
      settleWaiting(false);   /* as in load(): the document they changed has been replaced */
      current = doc;
      baseRev = doc.rev;
      dirty = false;
      rememberYear(current.year);
      /* A new rev like any save's, so a reader showing this year reloads it (WO-1.16, Traps). */
      post({ type: 'saved', year: doc.year, rev: doc.rev });
      return current;
    });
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

      RETURNS A PROMISE (WO-5.1): true once a write holding this change has landed, false if that write
      failed. The write is the ordinary debounced one; nothing here hurries it (see the header). What
      fn returned is not passed on: the core reads what it needs inside fn. update() still throws, at
      once and with no promise, for a closed year, a switch, a read-only window and an fn that
      returned a promise.
    */
    update(fn) {
      update((doc) => {
        if (!doc.portfolios || typeof doc.portfolios !== 'object') doc.portfolios = {};
        return fn(doc.portfolios);
      });
      return whenWritten();
    },
  };

  return {
    getDoc, update, flush, hasUnsaved, listYears, openYear, createYear, boot, readStored, restore, core,
    editState, askToEdit, editAnyway,
  };
}

/*
  Ask before the page closes with a change storage has not got (WO-1.16): the chip red (storage full),
  or a save still on its way. Only `visibilitychange` and `pagehide` flushed before, and neither can
  stop a close. Nothing unsaved, no question: a prompt on every close is one a teacher learns to click
  through. The write is started too, so a teacher who chooses to stay has it on its way.

  `win` is handed in, as flushWhenHidden()'s is, so the tests can fire the event at a stand-in.
*/
export function askBeforeClosing(store, win) {
  win.addEventListener('beforeunload', (e) => {
    if (!store.hasUnsaved()) return;
    store.flush();
    e.preventDefault();
    /* The older browsers' way of asking (Chrome and Edge before 119). No text is ever shown. */
    e.returnValue = true;
  });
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
    /*
      THE BACKSTOP (WO-1.16) is here: the stored record is read and the document written in ONE
      readwrite transaction, so no other window's write can land between the check and the put (a
      get() in a transaction of its own, then a put(), would leave open exactly that gap). If the
      stored rev is not `expect`, the transaction is aborted and nothing is written.

      The copy is taken HERE, synchronously, with structuredClone, as the store's contract asks: the
      write itself now waits for the read's answer, and the document may change in memory meanwhile.
      A DataCloneError (a function or a DOM node that got into the document) is thrown by that line,
      which is why it is inside the try.
    */
    put(doc, expect) {
      let copy;
      try { copy = structuredClone(doc); } catch (e) { return Promise.reject(e); }
      return connect().then((db) => new Promise((resolve, reject) => {
        let t;
        let refusal = null;
        try {
          t = db.transaction(STORE, 'readwrite');
          const records = t.objectStore(STORE);
          const read = records.get(copy.year);
          read.onsuccess = () => {
            const stored = read.result;
            if (!storedMatches(stored, expect)) {
              refusal = conflictError(copy.year, stored === undefined ? undefined : stored.rev, expect);
              t.abort();
              return;
            }
            records.put(copy);
          };
        } catch (e) { reject(e); return; }
        /* Resolve on `complete`, never on the request's `success`: a request can succeed and the
           transaction still abort (quota, a closing connection), and "✓ Saved" for a write that was
           then thrown away is the one lie the chip must never tell. */
        t.oncomplete = () => resolve();
        t.onerror = () => reject(refusal || t.error || new Error('the save transaction failed'));
        t.onabort = () => reject(refusal || t.error || new Error('the save transaction was aborted'));
      }));
    },
  };
}
