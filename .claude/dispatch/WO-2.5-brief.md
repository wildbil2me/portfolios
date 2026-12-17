# Brief — WO-2.5 One student's folder: a pasted link or one pick

Dispatched 2026-12-17 by the wo-orchestrator (`/wo next`, row 15 of `plans/work-orders/run-order.md`).
Rows 1-14 are done except row 8 (WO-2.2), which is `🔨 IN PROGRESS` with only a hand-run line owed (the real
revoke, moved to WO-5.6's hand run), so it is not a `⬜ NOT STARTED` row and `next` passed over it. No row was
skipped as blocked. WO-2.5's one dependency, WO-2.3, is `✅ DONE — 2026-12-16`.

## 1. The work order, quoted in full from `plans/work-orders/phase-2-signin-folders.md`

## WO-2.5 — One student's folder: a pasted link or one pick

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · **Depends on** WO-2.3
**Closes roadmap** Phase 2 → "Paste a folder link for one student (the mid-year arrival); a CSV's folder
column fills the same field."

**Why it exists.** A student who arrives in March, or one whose folder the range missed, needs a folder
without running setup again for the whole class. The spike showed a pasted id is enough to upload into
(test C), so a link copied from Drive is a complete answer, and one pick is the documented fallback.

**Reference.** `folderFrom()` in `app/shell/roster-csv.js` (already parses a Drive folder link or a bare
id, and refuses an `/open?id=` link); the add-student dialog in `app/shell/class-fill.js`, which already
takes a link.

**Deliverables**
- **A "Set folder" action on a student with no folder** on the Roster screen: paste a link or id, checked
  by `folderFrom()` and refused by name if it is not a Drive folder; or **Pick one folder**, which opens
  the Picker for a single folder and fills the field with its id and name.
- A pasted link stores `folderId` only (no name is known); a picked folder stores both.
- **The CSV half is checked, not rebuilt**: a test confirms a CSV's folder column and a pasted link of the
  same folder store the same `folderId`.
- Shell cache version bumped.

**Out of scope**
- Changing a folder a student already has (WO-2.6).
- Fetching a pasted folder's name from Drive: under `drive.file` an unpicked folder's details are refused
  (spike test C), so the screen shows the id until the teacher picks it.

**Acceptance**
- [ ] A Drive folder link pasted for a student with no folder saves its id, and the Roster screen shows it.
- [ ] A link that is not a folder (a Doc, an `/open?id=` link, a random address) is refused by name, and
      nothing is saved.
- [ ] Pick one folder saves the folder's id and name.
- [ ] The same folder given by a CSV row and by a pasted link stores the same `folderId` (a test).
- [ ] No address is opened or fetched from the pasted text (a grep, and `addresses.test.mjs` passes).
- [ ] `node tools/test.mjs` passes.

## 2. What to read first

- `CLAUDE.md` (the repo root), in particular "No student data in any web address" and the Content Security
  Policy paragraph: a pasted link is text, never navigated to or fetched.
- `plans/work-orders/phase-2-signin-folders.md`, from the top down to the end of "Owner decisions, settled
  2026-12-15": the three rules for this phase (the app proposes, the teacher confirms; the folder id is the
  only Drive thing stored per student, with the Picker's name beside it; sign-in is a foreground act).
- `plans/ROADMAP.md` Phase 2 (the box this closes, line ~290: "Paste a folder link for one student (the
  mid-year arrival); a CSV's folder column fills the same field.").
- `docs/spike-folder-access.md` (test C: a pasted id is enough to upload into, and an unpicked folder's
  details are refused under `drive.file`).
- `docs/core-contract.md` § 2a (`folderId`) and § 5 (what belongs in `app/shell/`); `docs/data-model.md`
  (student `folderId` / `folderName`: the name is "as the Picker returned it; for display and re-matching").
- `app/shell/roster-csv.js` `folderFrom()` (line ~313): the one parser of a Drive folder link or bare id,
  which refuses an `/open?id=` link. Reuse it; do not write a second parser.
- **The add-student dialog is in `app/shell/roster-hand.js`** (its `folder_not_a_folder` refusal, and how it
  uses `folderFrom()`), with its DOM in `app/shell/class-fill.js`. The work order's Reference names
  `class-fill.js`; both are relevant. Follow how that dialog refuses a non-folder by name.
- `app/shell/picker.js`: `pickFolders(options)`, `foldersFrom()`, `PICKER_REASONS`, and its header comment
  on call order (ensureToken() before any await, straight from the click handler). "Pick one folder" needs
  a single-folder pick; read how options are passed before adding one.
- `app/shell/roster-folders.js` (WO-2.4's plan and its one write, `saveFolderSetup()`): how a folder id and
  the Picker's name are written today, in one `store.update()`.
- `app/shell/roster.js` § "who has no folder yet (WO-2.7)" (line ~297 on): **each name's Set folder… button
  today carries `data-folders-setup` and opens Set up folders…, and the comment and the callout's
  `gap-note` text say so ("Pasting one student's folder link is coming in a later update").** WO-2.7 left
  that for this work order: "WO-2.5 points these buttons at its own dialog." Also the Roster table's
  per-row "No folder yet" badge (around lines 198-270).
- `app/shell/shell.js` (line ~42 and ~285: the Set folder… wiring and `applyReadOnly()`, which must still
  refuse a writing control in a read-only window), `app/shell/modal.js` (dialogs), `app/shell/folder-gaps.js`.
- `tools/tests/addresses.test.mjs` (every place in `app/` that sends or navigates to an address; a new
  one fails until listed) and `tools/tests/folder-gaps.test.mjs`, `tools/tests/` generally for the house
  test style (`node:assert`, plain functions, bare Node).
- `design/RULES.md` (start here for any visible element), `design/tokens.json`, `app/shell/shell.css`.
- `app/sw.js` header rules 1-2 (the hand-maintained `SHELL` list, the hand-bumped `CACHE`).
- Nothing to lift from Planbook or rubricPrint for this one.

## 3. The state it starts from

- Last commit: `afc1efa` "WO-2.2's owed revoke check moves to WO-5.6's hand run". The tree is clean.
- **WO-2.3 and WO-2.4 are done**: the Picker (`app/shell/picker.js`) and Set up folders… (range pick, then
  the confirm dialog, `roster-folders.js`). **WO-2.7 is done**: the "who has no folder yet" callouts on the
  Roster and Print screens, each name with a Set folder… that, until now, opens Set up folders…. This work
  order's "Set folder" action is what those buttons should open; update the button, the `roster.js`
  comment and the `gap-note` wording so nothing still says the paste route is "coming", and keep
  `folder-gaps.test.mjs` passing (amend its expectations only where they described the interim routing).
- **WO-2.2 is `🔨 IN PROGRESS`** with only a hand-run line owed; its code is in the tree. Do not touch it.
- **WO-2.6 (Change folder / Remove folder) is not built** and is out of scope: Set folder is offered only on
  a student with no folder.
- `app/sw.js`: the shell cache is `portfolios-shell-v32`. Bump it (the work order asks), and add any new
  shell file to `SHELL` (`tools/tests/sw.test.mjs` checks it).
- The Picker key in `app/shell/google-config.js` is pasted by the owner by hand; never ask for it, print it
  or change it. With it empty, `pickFolders()` answers `no_key`: say so to the teacher, as Set up folders…
  does.
- `TESTING.md` has `## Phase 2 — Google sign-in & portfolio folders`; its last entry is
  `### WO-2.7 — Who has no folder yet` (before `## Phase 3`).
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

(Out of scope here, literally: changing a folder a student already has (WO-2.6), and fetching a pasted
folder's name from Drive. A pasted link stores `folderId` only; the screen shows the id until the teacher
picks it.)

## 5. Where to report

- Your report: `.claude/dispatch/WO-2.5-result.md`.
- `TESTING.md`: under `## Phase 2 — Google sign-in & portfolio folders`, after the WO-2.7 entry, add
  `### WO-2.5 — One student's folder: a pasted link or one pick`. "Pick one folder" needs a real Google
  sign-in and the Picker key, so give it an "At the desk" hand-run step for the owner.
- Do not edit `CHANGELOG.md`, `plans/ROADMAP.md` or the phase file: the orchestrator drafts those for the owner.
