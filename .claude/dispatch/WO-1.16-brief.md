# Brief — WO-1.16: Corrections from the Phase 1 review: the store

Dispatched 2026-12-14 by the wo-orchestrator. Build exactly this work order, nothing else.

## 1. The work order, quoted in full from `plans/work-orders/phase-1-shell-store-roster.md`

## WO-1.16 — Corrections from the Phase 1 review: the store

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** WO-1.14
**Closes roadmap** (no box)
*(Added 2026-12-14, the owner's call, from the Phase 1 code review. Can run alongside WO-1.15: no file in
common. The owner chose one editing window over refuse-and-reload the same day, because a refusal comes
only after the teacher has made a change it then throws away.)*

**Why it exists.** The review found that the record can be lost without the chip going red.

1. **Two open windows overwrite each other.** Each window loads the year once and later writes its whole
   copy (`store.js:142-185`, `:432-449`). Nothing compares `rev` with what is stored, and nothing in `app/`
   uses BroadcastChannel, `navigator.locks` or `storage` events.
   - Example: the installed app and a forgotten browser tab both have 2026-2027 open. Window A imports a
     class and saves. Window B renames a class and saves its own older copy over A's.
   - The import is gone, the chip says "✓ Saved", and both copies carry the same `rev`, so the loss can't
     even be detected afterwards. In Phase 5 the same thing would lose filing records.
2. **The browser is never asked to keep the storage.** Nothing calls `navigator.storage.persist()`. The
   eviction warning (`backup-file.js:15-18`) names the risk, but the store does nothing about it.
3. **An edit made while a year switches or a backup restores is dropped.** `openYear` (`store.js:219-225`)
   awaits `leaveCurrent()` and `backend.get()`, then sets `dirty = false`, which throws away an `update()`
   made in between. `restore` and `createYear` have the same window. The dialogs make this unlikely today;
   nothing enforces it.
4. **No warning on closing with unsaved changes.** If the chip is red (storage full) and the teacher closes
   the tab, the last change is gone without a prompt. Only `visibilitychange` and `pagehide` flush.
5. **A restore skips the id checks.** `parseBackup` (`backup-file.js:235-247`) accepts duplicate student
   ids and ids that fail `checkStudentId` (qr-spec § 1). It also keeps any extra fields inside a student
   record. data-model.md requires the id checks "on import and on manual entry", and a restore is a third
   way in.

**Deliverables**
- **Only one window edits at a time.** The editing window holds one Web Locks lock
  (`navigator.locks.request`) for the whole app, not one per year: switching years, starting a year and
  restoring all write.
  - The first window to open takes the lock and edits as today.
  - A window that can't get the lock opens **read-only**. The store refuses `update()`, `createYear` and
    `restore` there with a named error. The screens disable every control that would write: import, +,
    add student, edit id, delete, new year, restore. A banner says: *"This year is open in another
    window. Edit here instead?"* Exact wording follows design/RULES.md.
  - **Edit here instead** asks the editing window, over a BroadcastChannel, to let go. That window flushes,
    goes read-only with the same banner, and releases the lock. The asking window then gets the lock,
    reloads the year from storage, and becomes the editor.
  - If the editing window doesn't answer within a few seconds (frozen in the background, or crashed), the
    banner offers **Edit here anyway**. That takes the lock with `steal: true`, and the backstop below
    stops the old window's writes.
  - When the editing window closes, its lock is freed. A read-only window takes it, reloads, and becomes
    the editor without the teacher doing anything.
  - A read-only window redraws when the editing window saves (a BroadcastChannel message after each landed
    write), so what it shows is never older than the store.
- **Backstop: a write never overwrites a newer copy.** Inside `put()`'s readwrite transaction, read the
  stored record first. If its `rev` isn't the one this window last loaded or wrote, abort with a named
  error. The chip goes red, saying another window changed this year, and the window drops to read-only.
  This catches anything that gets past the lock: a stolen lock, a browser without Web Locks, or an older
  version of the app still open during an update.
- **`navigator.storage.persist()` is called once after boot.** Settings shows, next to the backup line,
  whether the storage is kept or best-effort, worded per design/RULES.md.
- **`update()` throws while a year is switching or a backup is restoring**, with a message naming the
  switch. Nothing is silently dropped.
- **A `beforeunload` handler asks before closing** when `store.hasUnsaved()` is true.
- **A restore refuses a file with duplicate student ids, or ids that fail `checkStudentId`.** It is
  refused as `shape`, naming the id, and the open year is left as it was. Fields inside a student record
  that data-model.md doesn't name are dropped, and the restore confirmation says how many were removed.
- **Tests** for each, using a fake backend whose `put()` can be held open, and fakes for the lock and the
  channel. These also cover the save-loop paths no test reaches today: an edit while a write is in flight,
  a timer firing during a write, `flush()` during a write, and an edit during the retry wait
  (`store.test.mjs:74-77` resolves at once).
- **Shell cache version bumped.**

**Out of scope**
- **Letting the core wait for a write to land.** A filing record must be durable as the upload lands
  (data-model.md § Filings), and `core.update()` only starts the debounce. That needs a core-contract
  amendment, and it belongs with Phase 5's "Record each filing" box (a note is left there).
- **Merging two windows' changes.** Only one window ever edits, so there is nothing to merge.
- **The review's store nits.** These are: `newId` accepting a prefix that makes a 13-byte assignment id,
  `sw.js` not falling back to the network when Cache Storage fails, the fallback uuid without dashes, and
  `core.update` creating `portfolios: {}` before `fn` runs.

**Acceptance**
- [ ] 🙋 With the app open, a second tab opens read-only: the banner shows, and every writing control is
      disabled.
- [ ] 🙋 **Edit here instead** in the second tab: the first tab saves, goes read-only and shows the
      banner. The second tab loads that save and can edit. An import made in the first tab just before is
      still there.
- [ ] 🙋 Closing the editing tab lets the read-only tab become the editor by itself, holding the latest
      save.
- [ ] 🙋 A read-only tab shows a change saved in the editing tab without a reload.
- [ ] 🙋 On the iPad: the installed app and a Safari tab on the same device behave as above, including a
      takeover from a tab left in the background.
- [ ] A test steals the lock while the old editor has a write pending. The old editor's write is refused
      by the `rev` check, and the stored copy is the new editor's.
- [ ] `update()`, `createYear` and `restore` in a read-only window throw a named error and write nothing.
- [ ] `navigator.storage.persist()` is called once at boot, and Settings shows the result.
- [ ] An `update()` during `openYear`, `createYear` or `restore` throws a named error; a test holds
      `backend.get()` open to prove it.
- [ ] 🙋 Closing the tab with the chip red asks first; with nothing unsaved it doesn't.
- [ ] A backup with two students sharing an id, or an id holding a space, is refused, and the open year is
      unchanged. A backup with an extra field inside a student restores without that field.
- [ ] The four in-flight save paths each have a test.
- [ ] `node tools/test.mjs` passes, and the conformance check shows no new violation.

**Traps**
- **Takeover is asked for, not taken.** A `steal: true` straight away leaves the old window's pending save
  landing after the new window has loaded, and only the backstop stops it. Ask first, and steal only when
  no answer comes.
- **The new editor reloads from storage after it gets the lock**, never trusting the copy it read while
  read-only. The old editor's last flush lands between the two.
- **iPad Safari freezes background tabs.** A frozen editor can't answer the takeover request, which is why
  **Edit here anyway** exists. Check too whether a page in the back-forward cache keeps its lock. Prove it
  on the device, not in desktop Chrome.
- **The `rev` check:**
  - `writeCurrent` bumps `rev` **before** `put()` (`store.js:146`), so the stored record should hold
    `doc.rev - 1`, not `doc.rev`. A retry is the same save and must pass the same check.
  - A newly created year has no stored record yet. A missing record is not a conflict for `createYear`'s
    first write, but it is one for any other write: the year was deleted elsewhere.
  - Read and write in **one** transaction. A `get()` in its own transaction followed by a `put()` leaves
    open the gap the check is meant to close.
  - Restore writes a new `rev` (max + 1). A read-only window must treat that as a change like any other
    save.
- **Keep the lock and the channel testable in Node.** Put them behind the store's injected dependencies, as
  the timers are, so the tests in Node can fake them.


## 2. Read first

- `CLAUDE.md` (project root), all of it, especially § The Content Security Policy (no inline script or
  handler; every script a file) and § Student data stays out of the repo.
- `plans/work-orders/phase-1-shell-store-roster.md`: the phase preamble (lines 1–56), then WO-1.6 (the year
  document store) and WO-1.7 (backup and restore), which this corrects, and WO-1.16 itself. WO-1.15 and
  WO-1.17 only to know what you must **not** build; they are separate work orders.
- `docs/core-contract.md` § the store (`store.read()` / `store.update(fn)`, around lines 90–107): the core's
  interface must not change (Out of scope: letting the core wait for a write).
- `docs/data-model.md` § The standalone's year document: the fields a student record may hold (anything
  else is dropped on restore) and the rule that id checks apply "on import and on manual entry".
- `docs/qr-spec.md` § 1, and `app/core/logic/ids.js` / `app/shell/ids.js` for `checkStudentId`.
- `app/shell/store.js` (451 lines). Line numbers have drifted slightly from the work order's:
  `createStore(deps)` at `:75` (injected deps documented from `:63`; the backend contract at `:68`);
  `update` at `:102`; the save loop and `writeCurrent` around `:131–185` (rev bumped at `:145–147`,
  `backend.put` at `:153` and retry at `:160`, rev put back at `:164`); `hasUnsaved` at `:198`;
  `leaveCurrent` at `:210`; `openYear` at `:219` (`dirty = false` at `:225`); `createYear` at `:240`;
  `restore` at `:298` (rev = max + 1 at `:306–307`); `flushWhenHidden` at `:363`;
  `indexedDbBackend` at `:385` (`get` at `:423`, `put` with its `readwrite` transaction at `:432–440`).
  The `rev` check belongs **inside** that one `readwrite` transaction (Traps).
- `app/shell/shell.js`: the store is made once at `:122` (`createStore({ backend: indexedDbBackend(), … })`)
  and `flushWhenHidden` wired at `:510`; boot order and the `visibilitychange` handler at `:516`.
- `app/shell/save-indicator.js`: the chip (✓ Saved / ↻ / red).
- `app/shell/backup-file.js`: `parseBackup` at `:150` (the student-record handling the work order cites at
  `:235–247`), the eviction warning near `:15–18` and `:50`.
- `app/shell/backup.js` and `app/index.html` `#settingsModal` (from `:267`): the Settings dialog, its backup
  line and the restore confirmation view (`#restoreConfirm`), where the persist status and the
  "N fields removed" count go.
- The screens whose writing controls must disable when read-only: `app/shell/roster.js`, `roster-hand.js`,
  `roster-id-edit.js`, `class-fill.js`, `year-picker.js`, `backup.js` (restore), and the + / import / new
  year entry points in `app/index.html`.
- `app/sw.js`: hand-bumped `CACHE`, currently `portfolios-shell-v13`; `tools/tests/sw.test.mjs` checks it
  against origin/main. If you add a shell file, add it to the hand-maintained `SHELL` list too.
- Tests: `tools/test.mjs` runs every `tools/tests/*.test.mjs`. Relevant: `store.test.mjs` (its fake backend;
  `:74–77` resolves at once, which is why the in-flight paths are untested), `backup.test.mjs`.
  `node:assert`, plain functions. Fakes for the lock and the channel go through the store's injected deps
  (Traps), so the tests run in bare Node.
- `tools/tests/addresses.test.mjs` and `headers.test.mjs`: a BroadcastChannel and Web Locks send no address
  and need no CSP change; if either test objects, read why before changing anything.
- The style book for the banner, the disabled controls, the Settings line and any wording:
  `design/RULES.md`, `design/tokens.json`, `design/style-guide.html`. "Exact wording follows
  design/RULES.md" (Deliverables).
- Conformance: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`. At
  recent work orders it printed `PASS — 0 violations`, with one pre-existing warning
  (`mockups/interface.html:96 [SHAPE-01]`).

No Planbook or rubricPrint code lift is named by this work order, and no local Planbook checkout exists.
WO-1.6 and WO-1.7 were lifted from Planbook's `src/` (`github.com/wildbil2me/planbook`); the store's own
header comment records what came from where. Web Locks (`navigator.locks.request`, `steal: true`,
`ifAvailable`) and `BroadcastChannel` are platform APIs, not libraries: `ARCH-10` and `docs/libraries.md`
are not touched by using them.

## 3. The state it starts from

- Last commit: `1528c45 WO-1.15: corrections from the Phase 1 review: the roster`. Tree clean.
  WO-1.1 through WO-1.14 are ✅ DONE. WO-1.15 is `🔨 IN PROGRESS — the 🙋 cancelled-read check owed`: its
  code is committed; only a hand check is owed. It touched the roster files (`csv.js`, `roster-csv.js`,
  `roster-reconcile.js`, `roster-planbook.js`, `roster.js`) and bumped `CACHE` to `v13`. The work order says
  WO-1.16 has no file in common with WO-1.15; `roster.js` and `sw.js` are the exceptions you will touch
  (disabling controls; the cache bump). Do not change WO-1.15's behaviour.
- WO-1.6 built the store (one year in memory, debounced whole-document `put`, `rev` per save, one retry then
  red). WO-1.7 built backup and restore (`parseBackup`, `restore` writing `rev` = max + 1). Nothing in `app/`
  uses BroadcastChannel, `navigator.locks`, `storage` events, `navigator.storage.persist()` or
  `beforeunload` today.
- `plans/ROADMAP.md` Phase 5 "Record each filing" already carries the note Out of scope refers to
  (lines 351–353). Do not edit ROADMAP.md.
- Fictional fixtures only, in `data/samples/` or `tools/tests/fixtures/`.
- `TESTING.md` has `## Phase 1 — Shell, store, roster import` with sections through
  `### WO-1.15 — Corrections from the Phase 1 review: the roster` (line 1052, to the end of the file,
  line 1158). Leave earlier sections' open steps alone. Add your section after WO-1.15's.

## 4. Standing constraints (verbatim)

- Buildless: no `package.json`, no dependency, no bundler, no framework. Libraries only as `ARCH-10`
  allows, recorded in `docs/libraries.md` in the same change.
- The core never imports a shell, a roster source, a store or a library path (`docs/core-contract.md`).
  `node tools/test.mjs` passes before you report.
- Every visible element from the style book in `design/`, and the conformance check passes with 0 violations.
- No student data in the repo, `localStorage` or any web address. Fictional fixtures in `data/samples/` only.
- Never read, create or check for a `.env` file.
- Honor **Out of scope** literally.
- No `git commit` or `git push`.

## 5. Where to report

- Your report: `.claude/dispatch/WO-1.16-result.md`. Say what you changed, file by file; how the lock and
  the channel are injected and faked; the takeover handshake (messages, timeout, when **Edit here anyway**
  appears) and the reload-after-lock; how a read-only window redraws on a save; where the `rev` check sits
  in `put()`'s transaction, what it compares against (`doc.rev - 1`, retries, a new year's first write, a
  restore's rev), and the named errors; how `update()` refuses during a switch; the `persist()` call and the
  Settings wording; the `beforeunload` handler; the restore's id checks and dropped-field count; the new
  tests, and for each defect, that you saw the test fail on the old code; the new `CACHE` value; each
  Acceptance line with what you ran or opened to check it; what you could not check and why (the 🙋 lines
  need two real windows and the iPad); anything you left or doubted. Tick a line in the phase file only if
  you genuinely checked it; never tick a 🙋/👤 line.
- `TESTING.md`: `### WO-1.16 — Corrections from the Phase 1 review: the store` under
  `## Phase 1 — Shell, store, roster import`, with the hand-run steps for every 🙋 line (two tabs on a
  desktop browser; the installed app plus a Safari tab on the iPad, including a backgrounded takeover and
  the back-forward-cache question; closing with the chip red), each naming its device and browser.
