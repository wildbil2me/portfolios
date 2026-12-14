# WO-1.7 result — Backup and restore

Implementer, 2026-12-14. Nothing committed or pushed. The work order's Status, its Acceptance boxes in the
phase file, `plans/ROADMAP.md` and `CHANGELOG.md` are untouched. (`plans/work-orders/phase-1-shell-store-roster.md`
shows as modified in `git status`; that is the orchestrator's 🔨 IN PROGRESS line from before I started.)

**Final runs, read after each exited:**

- `node tools/test.mjs` → every line `ok` (seam check, ARCH-10 manifests, addresses, **backup** (new),
  check-core, headers, install-banner, manifests, nav, prefs, store, sw), then `all passed`.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` →
  `0 violations · 1 warning`, `PASS — 0 violations across 1 app`. The one warning is the existing
  `mockups/interface.html:96 [SHAPE-01] border-radius: 9px`, the same as before I started. (My first pass
  added 6 warnings, COLOR-06 for `#8a9bb0` text and SHAPE-02 for a 2px dashed border, both lifted from
  Planbook. I fixed them to `#6b7a8d` and `1.5px dashed #d0d8e4`.)
- `node tools/tests/backup.test.mjs` → 24 `ok`, 0 failed, 0.4 s.
- Browser: headless Chrome 158 over CDP at http://localhost:5178 (`node tools/serve.mjs`, so the CSP was in
  force), a fresh profile, the real `<input type="file">` driven with `DOM.setFileInputFiles`, real
  downloads into a scratch folder (`Browser.setDownloadBehavior`), and site data cleared with
  `Storage.clearDataForOrigin`. The driver is a throwaway in my scratchpad and is not in the repo. Its
  final run is the one quoted below.

## 1. Acceptance, line by line

**[x] Download → clear site data → restore: the document comes back identical in content (`rev` and
`updatedAt` move by design).**
- Chrome: I restored the sample through the file input, then pressed the nag's *Download backup*. Chrome
  got `Portfolios 2026-2027 backup 2026-12-14.json` (3,169 bytes, completed) from
  `blob:http://localhost:5178/<uuid>`. I cleared all site data for the origin and reloaded: an empty
  2026-2027, *No classes yet.*, and `portfolios_lastBackupAt` gone. I chose the downloaded file in
  Settings and pressed Replace. The driver printed `7. identical in content (rev, updatedAt aside): true`,
  `7. IndexedDB record identical in content: true`, and
  `rev file → restored: 8 → 9 ; updatedAt 2026-12-14T06:10:44-05:00 → 2026-12-14T06:10:49-05:00`.
- Node: `backup.test.mjs` "download → clear site data → restore: the document comes back identical in
  content" does the same over an in-memory backend that is then replaced by an empty one. "rev never goes
  backwards: max(stored, file) + 1" covers the rev rule.
- Caveat: "clear site data" was the CDP call, not Chrome's own UI. The 👤 steps use DevTools → Application
  → *Clear site data*.

**[x] The confirmation names both sides with counts before anything is replaced; Cancel leaves the
document untouched.**
- Chrome: the confirmation replaced the Settings view, with the heading *Replace 2026-2027?* and focus on
  `restoreCancelBtn`. It showed `ON THIS COMPUTER NOW | 2026-2027 | 0 classes · 0 students | 0 students
  with a Drive folder | 0 prints · 0 filings | Last changed Dec 14, 2026, 6:10 am` beside `IN THE BACKUP
  FILE | 2026-2027 | 2 classes · 4 students | 3 students with a Drive folder | 1 print · 2 filings | Last
  changed Dec 10, 2026, 3:20 pm`. The button read `Replace 2026-2027 [class-action-btn danger]`.
- Cancel printed `✓ Restore cancelled. Nothing on this computer has been changed.`, plus
  `2c. stored record byte-identical to before the restore was offered: true` and
  `2c. open doc unchanged: true`.
- Escape during the confirmation closed the dialog (`storedUnchanged: true`). The next open was the main
  view with nothing pending.
- Node: "the confirmation names both sides with counts and dates before anything is replaced" checks the
  backend's put count before and after asking, and that the open document is the same object, deep-equal.
  "Cancel leaves the document untouched, and says so" also shows that `confirmRestore()` does nothing once
  the question is gone.
- Traps line ("never restore into the open document in place"): "a restore never writes into the open
  document" checks three things. A failed write leaves the open document (same object, deep-equal) and the
  stored record unchanged. The restored document is a new object, not the caller's. The old open document
  was never written into.

**[x] A malformed file, a non-Portfolios JSON file and a Planbook backup are each refused with their own
message, and nothing half-applies.**
- Chrome, through the real file input. The confirmation was not drawn for any of them, and
  `storedUnchanged: true` and `openUnchanged: true` held for each:
  - `malformed-backup.json` → `✕ "malformed-backup.json" could not be read: it is not a JSON file, or it is a damaged one (Bad control character … position 400 …). … Nothing on this computer has been changed.`
  - `not-a-portfolios-backup.json` → `✕ "…" is JSON, but it is not a Portfolios backup: it has no document id (`docId`) … Nothing on this computer has been changed.`
  - `planbook-shaped-backup.json` → `✕ "…" is a Planbook backup, not a Portfolios one. Restoring it here would replace a Portfolios school year with a gradebook. Bringing a class across from Planbook is a separate step, an import on the Roster screen, which is not built yet. Nothing on this computer has been changed.`
- Drop target: the Planbook file dropped on `#backupDrop` (a `DataTransfer` built in the page) gave the
  same refusal under the name `dropped-on-target.json`, and the zone went `.active` on dragover. A file
  dropped on `.main`, outside the target, was `defaultPrevented: true` and did nothing.
- Node: "three kinds, three messages" checks the kinds (`malformed`, `not-portfolios`, `planbook`), three
  distinct messages, and that each ends with `UNCHANGED`. "each refused file shows its own message on
  screen, and nothing half-applies" checks the four files through `backup.js`: put count unchanged, open
  document deep-equal. "the other refusals each say what is wrong" covers 14 more shapes: empty, a list, a
  number, null, a bad year, a missing schemaVersion, missing students, the wrong kinds, an array
  `portfolios`, and records without ids.
- Detection order: "ours is checked first: a Portfolios document also matches the Planbook fingerprint"
  shows that `looksLikePlanbookBackup(SAMPLE) === true`. That is why the check for our own format runs
  first.

**[x] A backup from a newer `schemaVersion` is refused, not half-loaded.**
- Chrome: `portfolios-newer-schema-backup.json` → `✕ "…": the document for 2026-2027 was written by a
  newer version of Portfolios (schema 2, this build reads 1). Update Portfolios and open it again: loading
  it here would drop whatever the newer version added. Nothing on this computer has been changed.` There
  was no confirmation, and stored and open were both unchanged.
- The refusal comes from `year-document.js`'s `migrateDocument()`, called inside `parseBackup()`, so a
  newer document is refused in one place (the brief's ask).
- Node: "a backup from a newer schemaVersion is refused by the migration ladder" checks the kind `newer`.
- One wording caveat: "open it again" comes from the ladder's existing message, written for a stored
  document. I kept that one message rather than writing a second.

**[x] The nag appears past 7 days on a document with something to lose, stays down on an empty one, and
clears on a download.**
- Chrome: the fresh empty year had the nag hidden. After the sample was restored, with no download ever,
  it read `There is no backup of 2026-2027 from this browser yet.` The nag's own button downloaded and
  hid it, and the pref became `{"2026-2027":<now>}`. With `lastBackupAt` set to 8 days ago it read
  `Your last 2026-2027 backup was 8 days ago.`, also after a `visibilitychange`. At 6 days it was hidden.
  A new empty 2027-2028 with no backup ever kept it hidden.
- Node: "the nag: due past 7 days …" covers the edges: exactly 7 days is down, 7 days + 1 ms is up, and a
  future timestamp is up. "the nag on screen …" runs the same through `backup.js`.
- "Something to lose" follows data-model.md's rule: any student, any folderId, any print, any filing.

**[ ] 👤 A real download lands in the laptop's Downloads and restores from there.**
- Not ticked. My download went to a CDP-chosen scratch folder, not the real Downloads folder, and my drop
  was a scripted `DataTransfer`, not a real drag from File Explorer.
- TESTING.md § WO-1.7 steps 3–5 are the hand-run steps for the owner: Chrome Guest window, localhost or
  the live site, a real drag from Explorer.

**Also checked:**
- Touch sizes: under `Emulation.setTouchEmulationEnabled`, `(pointer: coarse)` was true. The download
  button, file input, the file input's button, the dialog's ✕ and *Close*, the nag's button, and the
  confirmation's three buttons all measured or computed 44 px.
- Console over the whole run: only Chrome's existing `apple-mobile-web-app-capable` deprecation warning.
  No error and no CSP refusal.
- Screenshots of the Settings view, the confirmation and the 8-day nag looked right to me (scratchpad
  only).

## 2. Files changed

New:
- `app/shell/backup-file.js` — pure: the file name, the text, `parseBackup()` (recognise, ladder,
  validate), `describe()`, `hasSomethingToLose()`, `nagDue()`, `displayDate()`.
- `app/shell/backup.js` — the screen: download, the Settings view, the confirmation, the drop and file
  handlers, the nag.
- `tools/tests/backup.test.mjs` — 24 checks.
- `data/samples/` — `README.md` and five fictional fixtures: `portfolios-2026-2027-sample-backup.json`,
  `portfolios-newer-schema-backup.json`, `malformed-backup.json`, `not-a-portfolios-backup.json`,
  `planbook-shaped-backup.json`. The Planbook one is a small hand-made file, not a copy of rubricPrint's
  sample. Every name, id, folder id and hash is made up (`fakeFolderId0001`, "Ivy Sample").

Modified:
- `app/shell/store.js` — `readStored(year)` and `restore(incoming)`, exported from `createStore()`.
  Header updated.
- `app/shell/prefs.js` — new key `lastBackupAt` (a per-year map with a frozen default). `isYearLabel()` is
  now shared with `openYear`.
- `app/shell/shell.js` — hooks `data-settings-open`, `data-backup-download|keep|cancel|confirm`, delegated
  `change` and drag listeners, `refreshBackupNag` in `afterYearChange()` and on `visibilitychange`.
- `app/index.html`:
  - The gear uses `data-settings-open`.
  - The `#backupNag` aside after the install banner.
  - The Settings dialog now has a `#settingsMain` view and a `#restoreConfirm` view.
- `app/shell/shell.css`:
  - New styles: `.backup-nag`/`-btn`, `.class-action-btn.danger`, `.modal-section-label`, and the backup
    and restore section.
  - Coarse-block entries for every new control.
  - Touch-action selector, 640 px padding and print rule extended.
- `app/sw.js` — `backup.js` and `backup-file.js` on SHELL, CACHE `portfolios-shell-v4`.
- `tools/tests/addresses.test.mjs` — one listed sink: `shell/backup.js` `a.href = URL.createObjectURL(`.
  The reason given: a blob: address is a random id that is never sent anywhere, and the download name is
  the year and the date.
- `tools/tests/prefs.test.mjs` — whitelist now five keys, plus a `lastBackupAt` check. It refuses names,
  bad labels, non-integers, nested objects and more than 50 years.
- `TESTING.md` — `### WO-1.7 — Backup and restore`.

**Lifted, and from where:**
- Planbook `src/backup.js`:
  - `parseBackup()`: its order (empty → JSON → object → year → ladder → shape against `newYearDocument()`,
    extra keys kept) and its refusal style.
  - `describe()`, `hasSomethingToLose()`, `fileFor()`/`handToBrowser()` (an `<a download>` over a blob,
    revoked after 60 s).
  - `downloadBackup()` (flush, then build from memory, then stamp), the per-year `lastBackupAt`
    stamp/read, `restoreFromFile`/`restoreFromText`, `confirmRestore`/`cancelRestore`, the side cards,
    `handleChosenFile` (clear the input), `handleDropped`, `refreshBackupNag` (no "Not now"), and the
    64 MB guard.
- Planbook `src/store.js`: `readStoredDocument()` → `readStored()`, and `restoreDocument()` → `restore()`
  (`leaveCurrent()` first, rev = max + 1, write before swap). Planbook's `untouchedYear()` was read but not
  lifted, because nothing here needs it.
- Planbook `index.html` and `src/shell.css` § BACKUP & RESTORE: the markup and styles, with the
  style-book corrections above.
- rubricPrint `app/year.js` `looksLikePlanbookBackup()`: the Planbook fingerprint. rubricPrint
  `decisions.md` §26: "Nothing on this computer has been changed", the detection order, and the offer to
  download what is about to be replaced.

## 3. Decisions the work order did not settle

1. **Where the backup screen lives: the Settings dialog.** Since WO-1.3 the gear has been labelled
   "Settings: backup, restore, sign out", and its dialog said backup and restore would be there. It is not
   a fifth screen: the four screens are about a class, and backup is about the whole year.
2. **One dialog, two views, not a stacked confirmation.** Planbook stacks `restoreConfirmModal` over
   `backupModal`, but the style book now forbids that (MODAL-06: "Replace its contents instead"). The
   confirmation replaces `#settingsMain` and renames the heading. Escape or ✕ while it is showing counts as
   a cancel, because nothing was written. Focus lands on *Cancel*, not on the red button.
3. **How the app recognises its own files: a `docId` and none of Planbook's own keys.**
   - Planbook's own keys are `deviceId`, `letterScale`, `teacher`, `scores`, `attendance`; Planbook always
     writes them and this app never does.
   - The `docId` alone cannot tell the two apart: Planbook's current documents use a uuid too, and its
     older ones (rubricPrint's sample) a base36 id.
   - The work order says "by `docId` and shape", so the shape half is that exclusion list. Our check runs
     first. Planbook's looser fingerprint (`docId` plus `classes` and `students` arrays) runs only to name
     the refusal.
   - Recognition is deliberately loose and validation precise (rubricPrint §26): a damaged Portfolios
     file is told what is wrong with it, not called somebody else's.
4. **Validation depth.** Shape is checked against `newYearDocument()`. `portfolios` must be an object if
   present, and the shell does not look inside it, because the block's shape is the core's. Every class,
   student and assignment must be an object with a string `id`. I did **not** refuse dangling roster ids or
   duplicate student ids: a check stricter than the app's own writes could make one of its own backups
   unrestorable, which Planbook's notes warn against.
5. **`lastBackupAt` is per year, not one number**, as in Planbook since 2026-08-04, and the nag asks about
   the open year. Download time is recorded when the file is handed to the browser (Planbook's reasoning).
6. **Nag edge cases.** "Never downloaded" with something to lose counts as due. A future timestamp (a
   clock that was wrong) counts as due, following install-banner.js's rule. Exactly 7 days is not due;
   more than 7 is.
7. **The confirmation's counts** are the work order's list (year, classes, students, prints, filings, the
   date of each side) plus **students with a Drive folder**, because the folder mapping is the one thing
   the "Why it exists" says cannot be rebuilt. There are no names, since the dialog may be on a projector.
8. **The "before restore" download** (rubricPrint §26's second guard), named `Portfolios <year> backup
   <date> before restore.json` so it cannot share a name with the file about to replace it. It is offered
   only when there is a stored side.
9. **Red only when something is overwritten.** "Add <year>" (no stored year) is the primary button;
   "Replace <year>" is `.danger`. Both follow VOICE-07's verb-and-object rule.
10. **Restoring a different year** replaces or adds the year named in the file and opens it. The open year
    is not touched, and the confirmation says so (Planbook).
11. **Fixtures live in `data/samples/`**, as the brief's standing constraint says. `tools/tests/` holds
    only seam-check trees. The test and the hand steps read the same files.

## 4. Out-of-scope temptations declined, and conventions set

**Declined:**
- Planbook's WO-1.15 "you would lose N …" sentence.
- A multi-year "back up every year" zip (WO-1.11).
- Reaching restore from a boot-failure screen. This app has none: a failed boot leaves the header usable,
  and restore is reachable from the gear anyway.
- Refusing dangling roster ids.
- Recognising and naming a rubricPrint year export.
- Rewording the ladder's "open it again" message.
- Fixing Chrome's `apple-mobile-web-app-capable` warning.
- Scheduled backups and Drive (Out of scope).
- No UI path adds a class or student (phase rule 1): the test data comes from fixtures through restore,
  or from the store in the tests.

**Conventions set (deliberately, for later work orders to copy):**
- A destructive confirmation **replaces the open dialog's contents** (`#…Main` / `#…Confirm` views, with a
  heading change) rather than stacking, with focus on Cancel.
- `.class-action-btn.danger` and `.modal-section-label` exist now, at the style book's values.
- Download a file through `handToBrowser()` in `backup.js` (a blob: address, revoked after 60 s), listed
  once in the addresses test.
- Pure "what a file is" code lives in its own `*-file.js` beside the screen module, so Node can test it
  whole.
- Fictional fixtures for hand and Node tests go in `data/samples/` with a README table.
- Every refusal of a file ends with `UNCHANGED` (" Nothing on this computer has been changed.").

## 5. Draft `CHANGELOG.md` entry (under `## [Unreleased]`)

```
### Added
- Backup and restore (WO-1.7), in Settings. **Download backup** saves the open school year as
  `Portfolios <year> backup <date>.json`: students' names and ids, their Drive folder ids, classes,
  assignments, and every print and filing. The dialog says so plainly. **Restore** takes a file from the
  file chooser or dropped on the dashed box, checks it in full, then shows what is on this computer and
  what is in the file side by side (classes, students, Drive folders, prints, filings, the date of each).
  Nothing changes until you press **Replace <year>**. Cancel, or any refused file, leaves everything as
  it was and says so.
- A file that is damaged, is not a Portfolios backup, is a Planbook backup, or was written by a newer
  Portfolios is each refused with its own message.
- A gold reminder under the header when the open year holds students, folders, prints or filings and has
  not been backed up from this browser in more than 7 days. It clears when you download.
- `data/samples/`: fictional backup files for trying restore and its refusals.
```
