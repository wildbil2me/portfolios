# Brief — WO-2.6 Change a student's folder later

Orchestrator, 2026-12-17. Picked by `/wo next`: row 16 of `plans/work-orders/run-order.md`, the first
`⬜ NOT STARTED` row whose dependencies (WO-2.4, WO-2.5) are both `✅ DONE`. Row 8 (WO-2.2) is
`🔨 IN PROGRESS` with only a hand-run line owed, not `⬜`, so `next` does not take it.

You build this one work order and nothing else. A read-only verifier will grade the tree cold against the
Acceptance list below.

## 1. The work order, quoted in full from `plans/work-orders/phase-2-signin-folders.md`

## WO-2.6 — Change a student's folder later

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · **Depends on** WO-2.4, WO-2.5
**Closes roadmap** Phase 2 → "Change a student's folder later; filing always uses the current mapping, never
the one at print time (rubricPrint §15)."

**Why it exists.** Folders get replaced: a teacher remakes one, a student's is moved to a new parent, a
folder was matched wrong. rubricPrint welded each sheet to the folder id of the morning it printed, and a
term of sheets pointed at placeholder folders (rubricPrint §15). Here the code on paper never holds a
folder, and the folder is read from the student at filing time, so a change made today is where tomorrow's
filing goes. This work order makes the change possible and proves nothing else holds a stale copy.

**Reference.** rubricPrint `docs/decisions.md` §15; core-contract.md § 2a (`folderId` read at filing time,
never at print time, never in the code); data-model.md § Prints (no folder field) and § Filings (`folderId`
as evidence, not a lookup).

**Deliverables**
- **"Change folder" and "Remove folder"** on a student who has one: the same paste-or-pick field as
  WO-2.5, then a confirmation showing old → new (or old → none). Saved in one `store.update()`.
- **A test that no record carries a folder id forward**: the `prints` record shape has no folder field,
  the QR payload builder takes no folder, and nothing outside the shell's student record writes
  `folderId` (a grep over `app/core/` for any write to it).

**Out of scope**
- Re-filing work already filed into an old folder. A filing records where it went (data-model.md
  § Filings); moving files is not something the app does.

**Acceptance**
- [ ] Change folder shows old → new before saving, and saves the new id (and name, if picked).
- [ ] Remove folder shows the student as "No folder yet" afterwards, and the backup nag still counts the
      other students' folders.
- [ ] Cancelling either writes nothing.
- [ ] The test proves no print record and no payload carries a folder id, and nothing in `app/core/` writes
      `folderId`.
- [ ] `node tools/test.mjs` passes.

---

## 2. What to read first

- `CLAUDE.md` (the repo root), in particular "No student data in any web address" and the Content Security
  Policy paragraph: a pasted link is text, never navigated to or fetched.
- `plans/work-orders/phase-2-signin-folders.md`, from the top down to the end of "Owner decisions, settled
  2026-12-15": the three rules for this phase (the app proposes, the teacher confirms; the folder id is the
  only Drive thing stored per student, with the Picker's name beside it; sign-in is a foreground act).
- `plans/ROADMAP.md` Phase 2, the box this closes (line ~292): "Change a student's folder later; filing
  always uses the current mapping, never the one at print time (rubricPrint §15)."
- **rubricPrint `c:\dev\hwg-rubricPrint\docs\decisions.md` § 15** (the work order's Reference): why a sheet
  must never be welded to the folder of the morning it printed.
- `docs/core-contract.md` § 2a (`folderId` read at filing time, never at print time, never in the code) and
  § 5 (what belongs in `app/shell/` vs `app/core/`).
- `docs/data-model.md` § Students (`folderId` / `folderName`; "absent = no folder yet"), § Prints (no folder
  field) and § Filings (`folderId` as evidence, not a lookup).
- `docs/spike-folder-access.md` (test C: a pasted id is enough to upload into; an unpicked folder's details
  are refused under `drive.file`, so a pasted link stores the id only).
- **`app/shell/folder-one.js`** (WO-2.5): `planFolderOne()`, `saveFolderOne()`, its refusal codes
  (`has_folder`, `folder_held`, `folder_not_a_folder`), and its header section "ONLY A STUDENT WITH NO
  FOLDER (WO-2.6 IS NOT HERE)". This is the paste-or-pick field the work order says to reuse. Extend or
  share it rather than writing a second parser or a second "folder belongs to one student" check; then
  update that header comment so it no longer says WO-2.6 is not here.
- `app/shell/roster.js`: the Roster table's folder cell (line ~264, `pf-folder` / "No folder yet" badge),
  the Set folder… dialog section WO-2.5 added (line ~490 on, which today refuses a student with a folder
  as "changing one is WO-2.6's"), and the row-action pattern the id's "Edit id" button uses (WO-1.10).
- `app/shell/roster-csv.js` `folderFrom()` (line ~313): the one parser of a Drive folder link or bare id.
- `app/shell/picker.js`: `pickFolders({ single: true, beforeShow })` and its header comment on call order
  (ensureToken() before any await, straight from the click handler).
- `app/shell/roster-folders.js` (`saveFolderSetup()`, WO-2.4): how a folder id and name are written in one
  `store.update()`.
- `app/shell/backup-file.js` (`STUDENT_FIELDS`, the folder count at line ~300, `nagDue()`) and
  `app/shell/backup.js` § the nag: Acceptance line 2 asks that the nag still counts the other students'
  folders after one is removed. Decide, and say in your report, whether "Remove" deletes the fields or
  empties them; data-model.md says absent = no folder yet.
- `app/shell/folder-gaps.js` (WO-2.7): a removed folder should put the student back in the "who has no
  folder yet" callout.
- `app/core/logic/payload.js` (the QR payload builder) and whatever writes `prints` records today (grep
  `prints` under `app/`): the deliverable's test proves neither carries a folder id, and that nothing in
  `app/core/` writes `folderId`.
- `app/shell/shell.js` `applyReadOnly()`: a new writing control must still be refused in a read-only window.
  `app/shell/modal.js` for dialogs.
- `tools/tests/addresses.test.mjs`, `tools/tests/folder-one.test.mjs`, `tools/tests/folder-gaps.test.mjs`,
  `tools/tests/payload.test.mjs`, and `tools/tests/` generally for the house test style (`node:assert`,
  plain functions, bare Node).
- `design/RULES.md` (start here for any visible element, including the old → new confirmation and a
  destructive "Remove" action), `design/tokens.json`, `app/shell/shell.css`.
- `app/sw.js` header rules 1-2 (the hand-maintained `SHELL` list, the hand-bumped `CACHE`).
- Nothing to lift from Planbook for this one.

## 3. The state it starts from

- Last commit: `66e2134` "WO-2.5: owner's run on the live site passes". The tree is clean.
- **WO-2.3, WO-2.4, WO-2.5 and WO-2.7 are done.** WO-2.5 left a Set folder… dialog (`#folderOneModal`,
  `folder-one.js` plus a section of `roster.js`) that is offered only on a student with no folder, and
  refuses one who has a folder by name (`has_folder`). This work order adds Change folder and Remove folder
  on a student who has one, with an old → new (or old → none) confirmation before the one `store.update()`.
- **WO-2.2 is `🔨 IN PROGRESS`** with only a hand-run line owed; its code is in the tree. Do not touch it.
- `app/sw.js`: the shell cache is `portfolios-shell-v33`. Bump it if any shell file changes, and add any
  new shell file to `SHELL` (`tools/tests/sw.test.mjs` checks it).
- The Picker key in `app/shell/google-config.js` is pasted by the owner by hand; never ask for it, print it
  or change it. With it empty, `pickFolders()` answers `no_key`: say so to the teacher, as Set folder… does.
- `TESTING.md` has `## Phase 2 — Google sign-in & portfolio folders`; its last entry is
  `### WO-2.5 — One student's folder: a pasted link or one pick` (before `## Phase 3`).
- The conformance check, as previous verdicts ran it:
  `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` — the last run
  printed `0 violations · 1 warning` (the existing `mockups/interface.html:96 [SHAPE-01]` warning).

## 4. Standing constraints

- Buildless: no `package.json`, no dependency, no bundler, no framework. Libraries only as `ARCH-10`
  allows, recorded in `docs/libraries.md` in the same change.
- The core never imports a shell, a roster source, a store or a library path (`docs/core-contract.md`).
  `node tools/test.mjs` passes before you report.
- Every visible element from the style book in `design/`, and the conformance check passes with 0 violations.
- No student data in the repo, `localStorage` or any web address. Fictional fixtures in `data/samples/` only.
- Never read, create or check for a `.env` file.
- Honor **Out of scope** literally.
- No `git commit` or `git push`.

(Out of scope here, literally: re-filing work already filed into an old folder, or moving any file in
Drive. Also not here: fetching a pasted folder's name from Drive.)

## 5. Where to report

- Your report: `.claude/dispatch/WO-2.6-result.md`, Acceptance line by line with evidence (a command and
  its output, or a file and line), and any line you could not check left unticked and said so.
- `TESTING.md`: under `## Phase 2 — Google sign-in & portfolio folders`, after the WO-2.5 entry, add
  `### WO-2.6 — Change a student's folder later`. "Pick" in the change dialog needs a real Google sign-in
  and the Picker key, so give it an "At the desk" hand-run step for the owner.
- Do not edit `CHANGELOG.md`, `plans/ROADMAP.md` or the phase file: the orchestrator drafts those for the owner.
