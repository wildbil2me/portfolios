# WO-1.16 result — Corrections from the Phase 1 review: the store

Implementer, 2026-12-14. Nothing committed or pushed. ROADMAP, dashboard and Status not touched.

## 1. Acceptance, line by line

1. **🙋 Second tab opens read-only, banner shows, every writing control disabled.** Not ticked (🙋). Built:
   `#editStrip` (`.presentation-strip`) plus `applyReadOnly()` (edit-strip.js). Headless Chrome (desktop,
   DevTools protocol, two tabs, `tools/serve.mjs`): tab B showed the strip, *Portfolios is open in another
   window, so this one is read-only.*, with the +, all 5 `[data-roster-import]` buttons and `#backupFile`
   disabled; tab A showed no strip and nothing disabled. TESTING.md step 1 is the hand check.
2. **🙋 Edit here instead.** Not ticked. Headless Chrome: B's click put A in read-only (strip shown,
   controls disabled) and made B the editor (strip gone, controls enabled), with A's class in B's tabs.
   Node: store.test *Edit here instead…*: A's unsaved edit is flushed before A answers, and B reloads it
   from storage. TESTING.md step 2.
3. **🙋 Closing the editing tab makes the reader the editor by itself.** Not ticked. Headless Chrome: closing
   A's target made B the editor within 2.5 s. Node: store.test *closing the editing window…*. Step 3.
4. **🙋 Reader shows a save without a reload.** Not ticked. Headless Chrome: a class added in A appeared in
   B's class tabs within 2 s. Node: store.test *a reader redraws…* (save and restore). Step 4.
5. **🙋 iPad: installed app and Safari tab, takeover from background.** Not ticked, not run: needs the iPad.
   Headless Chrome stand-in: A paused in the debugger (a frozen tab); after 4 s B's strip read *The other
   window has not answered.* / *Edit here anyway*; pressing it made B the editor, and A, resumed, threw
   `ReadOnlyError` on `update()`. TESTING.md steps 7–9, including the back-forward-cache question.
6. **[x] Steal with a write pending, refused by the rev check, stored copy is the new editor's.**
   `node tools/tests/store.test.mjs` → `ok ACCEPTANCE: the lock is stolen while the old editor has a write
   pending; the rev check refuses it`. A's put is held open (rev 2, expect 1), B steals, reloads rev 1, saves
   rev 2, A's put is released, rejected with `ConflictError` (*saved by another window*); stored `testMarker`
   is `'B'`, rev 2; A's chip `conflict`, A read-only.
7. **[x] update/createYear/restore in a read-only window throw a named error, write nothing.** store.test
   `ok a second window opens read-only…`: `ReadOnlyError` from `update()`, `core.update()`, `createYear()`,
   `restore()`; write count and stored record unchanged after `MAX_WAIT_MS`; no year added. Also seen in
   headless Chrome (`ReadOnlyError`).
8. **[x] `persist()` called once at boot, Settings shows the result.** backup.test `ok navigator.storage.persist()
   is asked once…` (one call per `askToKeep`; shell.js holds exactly one `askToKeep(` call, chained after
   `store.boot()`), and `ok Settings shows whether the storage is kept…` (`#storageKept` right after
   `#backupLast`). Headless Chrome's Settings read *This browser keeps Portfolios’ storage only as best it
   can…*.
9. **[x] update() during openYear/createYear/restore throws a named error; a test holds get() open.**
   store.test `ok update() during openYear() throws SWITCHING (backend.get() held open)…` and `ok update()
   during createYear() and restore() throws SWITCHING too…`: `YearSwitchingError`, naming the switch.
10. **🙋 Closing with the chip red asks; with nothing unsaved it doesn't.** Not ticked. Node: store.test `ok
    beforeunload asks only when something is unsaved`. Headless Chrome: a synthetic `beforeunload` was
    cancelled with an edit unsaved and not with none; a real navigation away with an edit unsaved opened a
    `beforeunload` dialog (after a user gesture; Chrome asks only on a page the person interacted with).
    TESTING.md step 5.
11. **[x] Duplicate ids or an id with a space refused, open year unchanged; extra student field dropped.**
    backup.test: `ok a backup with two students sharing an id, or an id holding a space, is refused by
    name`, `ok a refused backup leaves the open year as it was…`, `ok fields inside a student that
    data-model.md does not name are dropped, counted and said` (`dropped: 3`; the confirmation says *3 fields
    inside student records that Portfolios does not keep will be removed*; after Replace none of `nickname`,
    `testNote`, `seat` is stored).
12. **[x] The four in-flight save paths each have a test.** store.test `in flight 1` (edit during write), `2`
    (timer fires during write), `3` (`flush()` during write), `4` (edit during the retry wait), each with a
    held put (or a failing first put for 4).
13. **[x] tests pass, conformance no new violation.** `node tools/test.mjs` → `all passed` (21 test files),
    exit 0. `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` → `PASS — 0
    violations`, the one existing warning `mockups/interface.html:96 [SHAPE-01]`.

**Failing on the old code.** I ran the new store.test against `app/` from `HEAD` in a scratch copy, with the
new helper exports shimmed in. Every check of a defect FAILED there: the SWITCHING pair (*Missing expected
exception*), the review's no-locks example (*the import is still there*), the rev-check details, two windows
starting the same year, all the lock and channel checks, and beforeunload. The four in-flight checks passed
there too, which is right: they cover behaviour that already worked and had no test. The old
`parseBackup()` accepted all three new sample files whole: the duplicate-id one, the bad-id one, and the
extra-field one with `nickname` kept.

**Ticks.** The 7 non-🙋 lines are ticked `[x]` in TESTING.md § WO-1.16. My attempt to tick the same lines
in `plans/work-orders/phase-1-shell-store-roster.md` was **denied by the permission check**, so those boxes
are still `[ ]`. That file's only diff is the orchestrator's Status line from before I started. No 🙋 line is
ticked anywhere.

## 2. Files changed

- `app/shell/store.js`: the one-window lock, the channel, the takeover handshake, the backstop (`put(doc,
  expect)` in one readwrite transaction), `SWITCHING`, `askBeforeClosing()`, named errors, and the header
  section *ONE WINDOW EDITS*.
- `app/shell/edit-strip.js` (new): the strip's words and showing, `WRITE_CONTROLS`, `WRITING_DIALOGS`,
  `applyReadOnly()`.
- `app/shell/persist.js` (new): `askToKeep(storage)` and `keptWords(state)`.
- `app/shell/shell.js`: passes `navigator.locks`, `new BroadcastChannel(CHANNEL_NAME)`, `onEditState` and
  `onReload` to the store. Adds `editStateChanged()` (closes writing dialogs, cancels a pending restore
  confirmation, shows the strip, disables controls), `applyReadOnly` after every `paint()` and after the
  year picker and Settings are drawn, a click, drop and change guard for writing hooks while read-only, the
  `data-edit-here` route, `askToKeep(navigator.storage).then(setStorageKept)` after boot, and
  `askBeforeClosing(store, window)`.
- `app/shell/backup-file.js`: `parseBackup()` refuses bad or duplicate student ids (`shape`, naming the id,
  using roster-csv.js's `whyNotAnId`/`ID_RULE_WORDS`), drops unnamed student fields and returns `dropped`.
  Exports `STUDENT_FIELDS`.
- `app/shell/backup.js`: `#storageKept` line (`setStorageKept`, refreshed on `openSettings`); the
  confirmation's file side names the dropped-field count.
- `app/shell/save-indicator.js`: a `conflict` entry rendered with the `error` class: *✕ Save failed: another
  window*, announced.
- `app/index.html`: `#editStrip` (first under the header) and `#storageKept` (after `#backupLast`).
- `app/shell/shell.css`: `.presentation-strip` (+ `-text`, `-btn`, disabled) in banners, the touch-action
  group, the coarse block (44px), the 640 block and print. `:disabled` for `.cls-tab` (the +) and
  `.backup-file`. Hover/active on `.cls-tab` and `.cls-tab-add` now `:not(:disabled)`.
- `app/sw.js`: `CACHE` **`portfolios-shell-v14`**; `./shell/edit-strip.js` and `./shell/persist.js` added to
  `SHELL`.
- `tools/tests/store.test.mjs`: backend with the rev check and holdable put/get, `lockHub()`, `channelHub()`,
  `openWindow()`, and 19 new checks.
- `tools/tests/backup.test.mjs`: 5 new checks; `storageKept` added to the stand-in page.
- `tools/tests/edit-strip.test.mjs` (new): 7 checks (words, showing, control list, `applyReadOnly` marks,
  markup placement, CSS 44px and disabled, shell wiring).
- `tools/tests/install-banner.test.mjs`: the "directly under the header" check now allows the read-only
  strip, and only it, before the install banner. BANNER-03 puts a mode strip before a caution.
- `data/samples/portfolios-refused-duplicate-id-backup.json`, `portfolios-refused-bad-id-backup.json`,
  `portfolios-extra-student-field-backup.json` (new, fictional, derived from the 2026-2027 sample);
  `data/samples/README.md` rows for them.
- `TESTING.md`: § WO-1.16.

## 3. How it works

- **Injection.** `createStore` takes `locks` (Web Locks shape) and `channel` (`postMessage` and
  `addEventListener('message')`), as the timers are taken, plus `onEditState`, `onReload` and `windowId`. In
  tests, `lockHub()` fakes Web Locks: grant in order, `ifAvailable` gets null, `steal` makes the holder's
  promise reject with `AbortError`, and `closeWindow()` frees a closed tab's lock. `channelHub()` fakes the
  channel: messages go to the other members, never the sender, on the next turn, and a member can be
  `deaf` to stand for a frozen tab.
- **Boot.** `locks.request(LOCK_NAME, {ifAvailable:true})`. If granted, this window edits. If not, it is a
  reader: it opens the year read-only and queues one plain request. When that request is granted (the
  editor closed or let go), it calls `becomeEditor()`. If `request` throws, the store logs it and runs with
  no locks.
- **Handshake.** The reader's `askToEdit()` posts `{type:'ask'}` and starts `ASK_WAIT_MS` (4000). The editor's
  `handOver()` stops edits, `flush()`es, posts `{type:'ready', to}`, keeps the lock and queues to get it
  back. On `ready` the asker takes the lock with `steal: true`, so a third queued tab cannot slip in, then
  `becomeEditor()` reloads from storage. If the asker never steals, the old editor releases after
  `HANDOVER_HOLD_MS` (10000). If the editor's flush fails, it keeps editing and posts `refused`. With no
  answer in 4 s, the state is `noAnswer`, and the strip offers **Edit here anyway**, which is `editAnyway()`
  and steals at once. A window that loses the lock this way is read-only and writes nothing more.
- **Reload after the lock.** `becomeEditor()` always calls `openYear(current.year)`, which reads the stored
  record, or `openOrCreate()` when nothing was open.
- **Redraw.** Every landed write, and every restore, posts `{type:'saved', year, rev}`. A reader showing that
  year with a different `baseRev` reloads it and calls `onReload`, which is shell.js's `afterYearChange()`.
- **The rev check.** It sits in `indexedDbBackend().put(doc, expect)`: `records.get(year)` and then, in its
  `onsuccess`, `records.put(copy)` or `t.abort()`, all in **one** readwrite transaction. The copy is taken
  synchronously with `structuredClone` at `put()`.
  - `expect` is `baseRev`, the rev this window last loaded or wrote. It equals `doc.rev - 1` because
    `writeCurrent` bumps first, and it is captured once, so a retry is held to the same check.
  - A year made by `createYear` has `baseRev = null`, so its first write requires the record to be absent.
    Any other write that finds no record is a conflict.
  - `restore` expects the rev of the record it just read (`null` if none), writes max+1, sets
    `baseRev = doc.rev` and posts `saved`.
  - A conflict is not retried: chip `conflict`, rev put back, window read-only (`dropToReader`).
  - `putChecked()` also refuses with no transaction when the window has lost the lock or is `stopped`.
  - Named errors: `ReadOnlyError`, `YearSwitchingError`, `ConflictError` (exported `READ_ONLY`, `SWITCHING`,
    `CONFLICT`).
- **update() during a switch.** `openYear`, `createYear` and `restore` (and the reloads) run inside
  `during(what, fn)`. While that runs, `update()` throws `YearSwitchingError`: *Portfolios is opening the
  2026-2027 school year, so this change was not made. Make it again once the year is open.*
- **persist().** It is called once, in shell.js, chained after the boot promise. The Settings wording is in
  `keptWords()`, for kept, best-effort, unknown and asking.
- **beforeunload.** If `store.hasUnsaved()`, the handler starts `flush()`, calls `preventDefault()` and sets
  `returnValue = true`.
- **Restore id checks.** `checkStudentId` runs on each id, and a `Set` catches repeats. A failure throws
  `refuse('shape', …)` naming the id, before anything is written. Then fields not in `STUDENT_FIELDS`
  (data-model.md: `id, idFrom, first, last, folderId, folderName`) are deleted and counted.

## 4. Decisions the work order did not settle

- **The handover keeps the lock until the asker steals it.** The deliverable says the editor "releases the
  lock" and the asker "gets" it. A plain release would hand the lock to whichever window queued first,
  which may be a third tab, not the asker. So the old editor answers `ready` only after it has flushed and
  stopped, and keeps the lock; the asker then takes it with `steal`. This is still asked, not taken: the
  steal comes only after the answer. A 10 s fallback release keeps a vanished asker from leaving the lock
  held by a reader.
- **A refused handover.** If the editor's save will not land (storage full), it keeps editing and answers
  `refused`, rather than throwing away its unsaved change. The asker still gets **Edit here anyway**.
- **Strip wording.** It reads *Portfolios is open in another window, so this one is read-only.*, not the
  deliverable's *This year is open in another window*. The lock covers the whole app, and a reader may open
  a different year, so "this year" could be untrue. The button is the deliverable's **Edit here instead**,
  and the strip is the style book's mode strip (violet; tokens.json `special` means "read-only").
- **The red chip.** It is not a sixth state (CHIP-03). `conflict` renders with the `error` class and reads
  *✕ Save failed: another window*. It is short because the chip does not wrap.
- **Opening another year stays allowed in a reader.** It is a read. A migration found on open is kept in
  memory and not written back.
- **Writing dialogs close when a window becomes read-only.** An open restore confirmation is cancelled. A
  dialog left open would have a dead button and no word about why.
- **A reader with no year at all** (first launch while another tab is creating one) shows nothing until the
  editor's first `saved`.
- **Words for refused ids reuse roster-csv.js's `whyNotAnId`,** so the import and the restore describe the
  id rule one way. backup-file.js now imports roster-csv.js, which is a pure module.

## 5. Out-of-scope temptations declined, and conventions set

- Declined: letting the core await a landed write, merging, and the four store nits (`newId`, the `sw.js`
  network fallback, the uuid without dashes, `core.update`'s eager `{}`). Also declined: an editor
  proactively reloading when another window's `saved` arrives for its year; the backstop covers it.
  docs/data-model.md and core-contract.md are not edited, though data-model.md's "on import and on manual
  entry" now has a third case, restore. Worth a one-line doc note later.
- Conventions set:
  - Store errors carry `e.name`.
  - A backend `put` takes a second argument, `expect`. `undefined` means no check, which keeps older test
    fakes working.
  - The `data-read-only` mark means "disabled by read-only, enable me again".
  - `WRITE_CONTROLS` in edit-strip.js is the one list of writing hooks. A new writing hook must be added
    there; edit-strip.test.mjs checks every selector on it is still used.
  - The "Line N" numbering in TESTING.md follows the Acceptance order.
- Not checked: real iPad Safari (freezing, bfcache keeping the lock, the installed app plus a tab); the
  Firefox `persist()` prompt; IndexedDB's own behaviour with the in-transaction check (headless Chrome
  exercised it in normal saves only, with no conflict forced in a real browser).

## 6. Draft CHANGELOG entry

```
### Fixed
- **Two windows can no longer overwrite each other's saves (WO-1.16).** Only one window edits at a time,
  through a Web Locks lock for the whole app; any other window opens read-only, under a violet strip, with
  every writing control disabled. **Edit here instead** asks the editing window to save and let go, and
  **Edit here anyway** takes over from one that does not answer (a frozen background tab). A read-only
  window shows each save as it lands, and becomes the editor by itself when the editing window closes.
- **A write never overwrites a newer copy.** The stored `rev` is checked inside the same IndexedDB
  transaction as the write; a mismatch is refused, the chip goes red (*✕ Save failed: another window*) and
  the window turns read-only.
- **An edit made while a year switches or a backup restores is refused by name**, instead of being dropped.
- **Closing the page with an unsaved change asks first.**
- **A restore refuses duplicate student ids and ids that break the id rules**, naming the id, and drops
  fields inside a student record that the data model does not name, saying how many.
### Added
- Portfolios asks the browser to keep its storage (`navigator.storage.persist()`) once at launch, and
  Settings says whether it is kept or best-effort.
- Shell cache `portfolios-shell-v14`.
```
