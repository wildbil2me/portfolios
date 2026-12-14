# Result — WO-1.6, the year document store

Implementer, 2026-12-14. Nothing committed or pushed. I did not change the work order's Status, did not
tick anything in `plans/work-orders/phase-1-shell-store-roster.md`, and did not touch `ROADMAP.md` or
`CHANGELOG.md`. The one diff in the phase file is the orchestrator's own Status edit from before dispatch.

## 1. Acceptance, line by line

Commands run after the last code change: `node tools/test.mjs` printed `ok` for every line and `all passed`
(including the new `tools/tests/store.test.mjs`: 26 checks, all `ok`). The conformance check printed
`0 violations · 1 warning`, and `PASS`. The warning is the existing `mockups/interface.html:96 [SHAPE-01]`;
nothing I wrote raises one. The browser runs used headless Chrome 158 over CDP at http://localhost:5178
(`node tools/serve.mjs`, CSP in force), with a throwaway profile, against the final code. The driver script
is in the scratchpad and is not in the repo.

- **Line 1: a change persists across a reload, and 👤 across a force-quit on the iPad.** Reload half: met.
  The line stays `[ ]` because of the 👤 half.
  - Node: *"a change persists across a reload: a new store over the same storage opens it"*. The second store's
    `boot()` returns `testMarker: 'kept'` at `rev` 2, and opening the year does not count as a save.
  - Chrome: `store.update((d) => { d.testProbe = … })` brought the chip to `✓ Saved` at `rev` 2. After
    `Page.reload`, step 4 printed `{"probe":"kept across a reload","rev":3,"storedRev":3,"storedProbe":"kept across a reload"}`.
    `storedRev` and `storedProbe` were read straight from `indexedDB.open('portfolios')` → `years`.
  - iPad half: written as hand-run steps 6–9 in TESTING.md § WO-1.6. Not run.
- **Line 2: `rev` rises by exactly one per save, and two edits inside the debounce window are one save.** Met.
  - Node checks: *"rev rises by exactly one per save"*, *"two edits inside the debounce window are one save
    and one rev"* (the second edit lands at 700 ms of the 800 ms window and restarts it, giving one put and
    `rev` 2), *"a stream of edits is saved by the 5s ceiling"*, and *"a retry that lands is one save and one
    rev"*.
  - Chrome: two edits 300 ms apart printed `{"before":2,"after":3}`.
  - Mutation check: I made `rev` bump twice when a marker was present. The debounce check failed, and passed
    again once I restored the file.
- **Line 3: a save failure shows the error state and is never silently swallowed.** Met.
  - Chrome, with a real `DataCloneError` and no stub (`d.testTrap = () => {}`), printed
    `seen: ["saving:⏳ Saving…","retry:↻ Retrying…","error:✕ Save failed"]`. The live region said
    `"Save failed. Your last change may not be stored."` and `rev` stayed at 3 (put back). The console showed
    `store: the year document for 2026-2027 could not be saved… Cause: DataCloneError: Failed to execute 'put' on 'IDBObjectStore': () => {} could not be cloned.`
    After I removed the trap, the next save landed at `rev` 4 with `✓ Saved`.
  - Node checks:
    - *"a save that fails twice shows the error state, logs, puts rev back and keeps the change"*. This one
      also confirms the store does not retry again on its own, so the chip stays red instead of flapping.
    - *"a real DataCloneError … reaches the error state"*.
  - Additional check: I replaced IndexedDB with a stand-in that throws at launch. The chip showed
    `✕ Save failed`, the year button showed `—`, and both the dialog and the live region gave the reason.
- **Line 4: `store.read()` returns `null` on a fresh year, and one `store.update()` adds a `portfolios`
  block and changes nothing else's shape.** Met.
  - Node: the block is handed over as `{}`. The document's keys are data-model.md's eight plus `portfolios`.
    `schemaVersion`, `docId`, `year`, `classes`, `students` and `assignments` are deep-equal to before, and
    `rev` went up by 1.
  - Chrome: `readBefore: null`. The only new key was `portfolios`, with `block: {"testProbeBlock":1}`.
  - Mutation check: I made `update` add a stray key. The check failed, and passed again once restored.
- **Line 5: two school years coexist, and switching shows the right one.** Met.
  - Node: *"two school years coexist…"*. The pending edit is flushed into 2026-2027 before 2027-2028 is
    created. The new year is empty with a new `docId`, `openYear` returns each year's own marker, and a reload
    reopens the remembered year.
  - Chrome, steps 8–12: pressing *Start 2027-2028* opened an empty 2027-2028 (`rev` 1, `probe: null`).
    Switching back showed 2026-2027 with its own marker, and switching forward showed 2027-2028's
    (`"next year only"`). A reload kept 2027-2028. With both years present, the dialog offered nothing.
- **Deliverable with no line of its own: flush on `visibilitychange`.**
  - Node: *"a flush on visibilitychange (hidden) and on pagehide writes at once"*.
  - Chrome: the edit was in IndexedDB 150 ms after `visibilitychange` (hidden), before the debounce would
    have fired (`storedProbe3: "hidden flush"`).

In TESTING.md I ticked lines 2–5, following the sheet's own convention ("tick only what you actually ran"),
each with its evidence. Line 1 stays `[ ]`. If the owner prefers the verifier to tick, untick them.

## 2. Files changed

New:
- `app/shell/year-document.js`: pure code covering the shape (`newYearDocument`), `localStamp`, school years
  (`currentSchoolYear`, `normalizeYear`, `nextSchoolYear`, `yearToOffer`, `yearToOpen`) and the empty
  `MIGRATIONS` with `migrateDocument`.
- `app/shell/store.js`: `createStore(deps)`, which holds the save loop, years, and `store.core` (the
  contract's `read`/`update`). Also `flushWhenHidden(store, doc, win)` and `indexedDbBackend()`. It is the
  only file in `app/` that names `indexedDB`.
- `app/shell/year-picker.js`: the header year button and the year dialog.
- `tools/tests/store.test.mjs`: 26 checks, using an in-memory backend and a fake clock.

Changed outside the deliverables:
- `app/shell/shell.js`:
  - creates and **exports** the one `store`, wired to `showSaveState` and the `openYear` pref;
  - `store.boot()` runs after the first paint, then `afterYearChange()` calls `setClasses(doc.classes)` and
    refreshes the year button;
  - if boot fails, it shows `error` on the chip plus the dialog message;
  - adds the year hooks to the delegated click listener and calls `flushWhenHidden`;
  - **removes** `window.portfoliosStub` and the `demoSaveCycle` import.
- `app/shell/save-indicator.js`: removed `demoSaveCycle()`, and updated the header comment, which now answers
  its open modal/z-index question.
- `app/index.html`: added the `.hdr-year-btn` in the header actions and the `#yearModal`.
- `app/shell/shell.css`:
  - added `.hdr-year-btn` (to the touch-action group and the coarse block at 44px);
  - added `.class-action-btn.primary`;
  - added the row grammar `.row-list`/`.row`/`.row-main`/`.row-name`/`.row-sub`/`.row-actions`;
  - added `.badge`/`.badge-info` and `.field-error`.

  All values except `.hdr-year-btn` are copied from `design/style-guide.html`. `.hdr-year-btn` is Planbook's,
  built from `.hdr-icon-btn`'s values.
- `app/shell/prefs.js`: new `openYear` preference. Its check allows only `''` or two consecutive years
  `YYYY-YYYY`.
- `tools/tests/prefs.test.mjs`: the whitelist is now four keys, plus a check for `openYear`.
- `app/sw.js`: added `store.js`, `year-document.js` and `year-picker.js` to `SHELL`, and bumped `CACHE` to
  `portfolios-shell-v3`, with a note.
- `TESTING.md`: added `### WO-1.6 — The year document store`, covering evidence, console steps for the desk,
  and 👤 iPad steps 6–9.

## 3. Decisions the work order did not settle

- **What I lifted from Planbook.**
  - From `src/store.js`: the opening comment's argument for one document; `update(mutate)`; the 800 / 5000 /
    400 ms numbers; the bump of `rev` before the write, put back on failure; one retry, then the error state,
    with no reschedule; `flush()`; the `visibilitychange` + `pagehide` flush; `leaveCurrent()`, which refuses
    to switch away from an unsaved change; `openYear`/`createYear`/`boot`; `MIGRATIONS` and
    `migrateDocument`'s three refusals; `newYearDocument`'s collections-present rule; `currentSchoolYear`;
    `normalizeYear`; and the `openDb` / `writeDocument` behaviours (private-mode throw, `onversionchange`,
    `onblocked`, resolving on `complete`).
  - From `src/log.js`: `localStamp()`.
  - From `src/year-picker.js` and `index.html` `#yearModal`: the year button and dialog, and their behaviour.
  - From `src/shell.css`: `.hdr-year-btn`.
  - Not lifted: the sync store, `readSyncState`/`writeSyncState`, `adoptRemoteDocument`, `restoreDocument`,
    `untouchedYear` and `yearDatabaseListed`. These are Drive/backup parts that belong to WO-1.7 or later.
- **A factory, not module state.** I split the code into `createStore(deps)` plus a pure `year-document.js`
  so that Node can prove the rev, debounce, shape and two-year rules without IndexedDB. shell.js is the only
  caller.
- **`updatedAt` is a local ISO stamp with an offset** (data-model.md § Conventions). Planbook uses
  `toISOString()`, which ends in Z.
- **No `deviceId`.** It is not in data-model.md's standalone shape.
- **The block is created as `{}`.** The core owns everything inside it (`v`, `prints`…). If the shell seeded
  it, a second author of the core's shape would appear, and Planbook's module shell would have to copy that.
- **`core.read()` returns a copy (`structuredClone`).** All writes go through `update`. `update(fn)` refuses
  an `fn` that returns a promise: it throws after scheduling the save of whatever ran before the first
  await. This enforces the Trap at runtime.
- **The save is scheduled even if `mutate` throws part-way.** Whatever changed is already in memory, and
  memory is what gets saved.
- **The current school year rolls over on 1 July** (Planbook's rule). This is tested as a pure function:
  30 June 2027 is 2026-2027, and 1 July 2027 is 2027-2028.
- **Which year a launch opens** (`yearToOpen`): the year remembered on this browser, else the current school
  year, else the newest. A device with no years creates the current one.
- **The year UI.**
  - The header gets Planbook's year button.
  - The dialog has one style-book row per year: `.selected` plus an "Open now" badge, or an Open button.
    The current school year is labelled as such.
  - There is a single `.primary` *Start <year>* button and **no free-text field.** The button offers the
    current year if the device lacks it, else the next one, else nothing (`yearToOffer`). It is one button
    rather than Planbook's text field because the work order asks only for "create the next one". It also
    means FORM-01..09 have nothing to hold, and no mistyped year can be created.
  - A new year starts empty, and nothing is copied over.
- **The remembered year** is the `openYear` UI preference, going through prefs.js. The document never goes
  near `localStorage`.
- **Console access, not a window global.** Nothing is put on `window`, and no fault-injection hook ships.
  `const { store } = await import('/shell/shell.js')` from DevTools gets the page's single instance. It works
  under the CSP (confirmed over CDP). A real save failure is forced with a function in the document, which
  raises a genuine `DataCloneError`.
- **Boot failure.** If IndexedDB refuses at launch, the chip shows `error` (nothing can be saved), the year
  button shows `—`, and the reason is spoken and shown in the dialog.
- **The chip above modals: not needed.** The only save a dialog causes is a new year's first save, and the
  dialog closes as soon as that save settles. I recorded this in save-indicator.js.

## 4. Declined, and conventions set

- **Declined:**
  - backup, restore, sync and a "something to lose" count (WO-1.7);
  - a delete-year button;
  - a free-text year field;
  - any way to add a class or student (rule 1: nothing in the UI puts a student in the document);
  - fixing Chrome's `apple-mobile-web-app-capable` deprecation warning seen in the console (WO-1.4's
    follow-up);
  - writing the 1 July rule into docs/data-model.md. It is documented in `year-document.js`. The owner may
    want a line in data-model.md later.
- **A side effect to expect:** the iPad 👤 check creates an empty 2027-2028 year on the owner's iPad, and
  there is no delete. It is harmless and will be the real next year.
- **Conventions set:**
  - stateful shell services are factories with their dependencies handed in (persistence, timers, clock,
    chip), and are tested in Node with fakes;
  - `store.js` is the only door to `indexedDB` (enforced by a test in store.test.mjs);
  - shell code reaches the store as a parameter, not an import (shell.js owns the instance), which avoids
    import cycles;
  - nothing goes on `window` for testing; the console uses `import('/shell/shell.js')`;
  - lists drawn from the document use the style book's `.row` grammar, built with createElement and
    textContent.

## 5. Draft CHANGELOG.md entry

```
### Added
- The year document store (WO-1.6): one IndexedDB record per school year, the whole document as one
  value, in data-model.md's shape with no `portfolios` key until the core's first write. Debounced save
  (800 ms, 5 s ceiling), flushed when the page is hidden; `rev` rises by exactly one per save and is put
  back if a save fails. A failed save is retried once, then the save chip shows ✕ Save failed, announces it
  and logs the cause. The contract's two-function store for the core (`read()`, `update(fn)`), and an empty
  migration ladder keyed on `schemaVersion`.
- School years: the header shows the open year; its dialog lists the years on this device, switches
  between them, and starts the current or next school year, empty (the year rolls over on 1 July). The
  last-open year is remembered as a UI preference.

### Removed
- The save chip's console stub (`portfoliosStub.saveCycle()`): the chip now shows real save state.
```
