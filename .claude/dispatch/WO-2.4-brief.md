# Brief — WO-2.4: The app proposes, the teacher confirms

Dispatched 2026-12-16 by the wo-orchestrator, from `/wo next`. Run order row 10
(`plans/work-orders/run-order.md`). Rows 1–7 and 9 are `✅ DONE`; row 8 (WO-2.2) is `🔨 IN PROGRESS`, owing
only its line 4 (a real revoke mid-session), which is not this work order's to close and is not `⬜`, so
`next` passes it. WO-2.4's one dependency, WO-2.3, is `✅ DONE — 2026-12-16`.

## 1. The work order, quoted in full from `plans/work-orders/phase-2-signin-folders.md`

> ## WO-2.4 — The app proposes, the teacher confirms
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** L · 🚩 · **Depends on** WO-2.3
> **Closes roadmap** Phase 2 → "🚩 **The app proposes, the teacher confirms**: folders matched to students by
> name, each match shown for confirmation; unmatched folders and unmatched students listed, nothing assigned
> silently."
>
> **Why it exists.** The Picker hands back thirty names like "Adeyemi, Joy – Portfolio". Turning them into
> thirty folder ids on thirty students is the moment this phase can put one student's work in front of
> another, so the app does the tedious part and the teacher makes the decision (rubricPrint §6, DESIGN.md
> § Direction). Anything the app is not sure of is shown as unsure, not guessed.
>
> **Reference.** DESIGN.md § Direction (the setup in one selection); data-model.md § The standalone's year
> document (`folderId`, `folderName`); `app/shell/roster-reconcile.js` for the plan-then-apply shape and its
> confirmation dialog, which this should follow.
>
> **Deliverables**
> - **`app/core/logic/folder-match.js`**, pure: `matchFolders(folders, students)` → `{ matched, ambiguous,
>   unmatchedFolders, unmatchedStudents }`. Each `matched` entry carries the student, the folder and whether
>   it **sets** a folder, **changes** one (the student already had a different folder) or **repeats** one
>   (the same folder again). Rules:
>   - A folder name and a student match when their names agree after normalising: case, accents (`José` =
>     `Jose`), punctuation and runs of spaces, and either order (`Adeyemi, Joy` = `Joy Adeyemi`). Common
>     trailing words such as `Portfolio` and separators (`-`, `–`, `—`, `|`, `:`) are ignored.
>   - **Only a one-to-one match is proposed.** Two students who normalise to the same name, two folders that
>     match one student, or one folder that matches two students: all of them go to `ambiguous`, never to
>     `matched`. No partial or nearest match, no edit distance.
>   - Students are matched against **every student on a current roster** (not dropped ones), so one range
>     covering several classes works.
> - **The confirmation dialog**, after the Picker returns: the proposed matches grouped by class (the class
>   it was opened from first), each with a checkbox, ticked by default only for `sets` and `repeats`; every
>   `changes` shown as old folder → new folder and **unticked**. Ambiguous, unmatched folders and unmatched
>   students are listed by name below, each with why. An ambiguous or unmatched student can be given one of
>   the unmatched folders by hand, from a list.
> - **One save**: what is ticked is written in one `store.update()`, `folderId` and `folderName` on each
>   student. Nothing else on the student changes. Cancel writes nothing.
> - **core-contract.md § 1** gains the row "proposing folder-to-student matches by name" on the core's side,
>   and § 4's "the core never writes `folderId`" is kept and cited in the file's header.
> - `tools/tests/folder-match.test.mjs`: every rule above, including the ambiguous cases, a student with an
>   apostrophe or hyphen (`O'Brien`, `Smith-Jones`), two students with the same name in different classes,
>   and a range of 30 folders against a 30-student roster that matches cleanly.
> - Shell cache version bumped.
>
> **Out of scope**
> - Fuzzy matching, nicknames or initials. A teacher fixes the odd one by hand in the dialog; a guess that is
>   wrong is worse than a blank.
> - Reading anything inside a folder, or its sharing. The app cannot, and filing does not need it.
> - Pasting one link (WO-2.5).
>
> **Acceptance**
> - [ ] `matchFolders()` proposes only one-to-one matches; every ambiguous case in the tests lands in
>       `ambiguous`, never `matched`.
> - [ ] `folder-match.js` imports nothing, and the seam check passes.
> - [ ] After a pick, the dialog shows every folder returned, each as matched, ambiguous or unmatched; the
>       counts add up to the number picked.
> - [ ] A student who already has a different folder is shown old → new and unticked; saving without ticking
>       it leaves their folder unchanged.
> - [ ] An unmatched student can be given an unmatched folder by hand, and it saves.
> - [ ] Saving writes `folderId` and `folderName` for exactly the ticked rows, in one save (`rev` up by one);
>       Cancel writes nothing.
> - [ ] 🙋 On the laptop, on the live site, with the owner's real folders for one class: the proposals are
>       checked against the folder names by eye, every ambiguous or unmatched entry is resolved, and the
>       class's Roster screen then shows no student with "No folder yet".
> - [ ] `node tools/test.mjs` passes, and the conformance check shows no new violation.
>
> **Traps**
> - **Ticking a change by default** is the silent re-point rubricPrint §15 warns of. A change is always the
>   teacher's tick.
> - **Matching on first name alone, or on a surname shared by siblings**, is how one student's folder goes to
>   another. One-to-one on the whole name, or ambiguous.
> - **The folder name is not the student's name.** Store the Picker's name as `folderName` for display; never
>   copy it into `first` or `last`.
>
> ---

The phase file's **Three rules for this phase** and **Owner decisions, settled 2026-12-15** bind this work
order too; read them in the phase header. The ones that bear on it directly: "No folder id lands on a student
without a person seeing that pairing first, including a re-run of setup over students who already have one";
"The folder id is the only Drive thing stored per student, with the name the Picker returned beside it for
display"; and "**Name matching goes in the core** (WO-2.4) ... pure and writes nothing: it returns proposals,
and the shell writes what the teacher confirms. This adds one row to core-contract.md § 1's table."

## 2. Read first

- `CLAUDE.md` (the repo root): layout, the student-data rules, the Content Security Policy, the `ARCH-10` fence.
- `plans/work-orders/phase-2-signin-folders.md`: the phase header (rules and owner decisions) and WO-2.4.
- `docs/DESIGN.md` § Direction (the setup in one selection; the Drive setup table and its consequences).
- `docs/data-model.md` § The standalone's year document (`folderId`, `folderName`).
- `docs/core-contract.md` § 1 (the table that gains a row), § 4 ("the core never writes `folderId`", to be
  cited in `folder-match.js`'s header) and § 5 (what belongs in `app/core/logic/` vs `app/shell/`).
- `app/core/logic/README.md`, and an existing pure module such as `app/core/logic/ids.js`, for the shape of
  a core file and its header comment.
- `app/shell/roster-reconcile.js`: the plan-then-apply shape and its confirmation dialog, which the new
  dialog should follow.
- `app/shell/roster.js` § "Set up folders: the Picker, and what came back (WO-2.3)" (around line 1278) and
  `app/shell/shell.js` (the `data-folders-setup` listener, around lines 38 and 391): the WO-2.3 dialog that
  this work order replaces with the confirmation dialog. Note that shell.js says the entry "writes nothing
  until WO-2.4, so it is not on WRITE_CONTROLS and works in a read-only window too": once it saves, that
  reasoning changes, and the read-only-window case must be handled as the other write controls are.
- `app/shell/class-fill.js` (around line 188): where Set up folders is offered.
- `app/shell/picker.js`: `pickFolders()` and its answers (`{ id, name }` list, or a named reason).
- `app/shell/store.js` / `app/shell/year-document.js`: `store.update()` and `rev`.
- `app/shell/modal.js`: the dialog helper.
- `tools/check-core.mjs` and an existing `tools/tests/*.test.mjs` for test style (`node:assert`, plain functions).
- `app/sw.js`: the hand-maintained `SHELL` list (add any new shell file; `core/logic/folder-match.js` too
  if core files are listed there) and the hand-bumped `CACHE` string.
- `design/RULES.md` and `design/tokens.json`: every visible element (the grouped list, checkboxes, the
  old → new rows, the by-hand assignment list) from the style book.
- rubricPrint: `c:\dev\hwg-rubricPrint\docs\decisions.md` §6 (the app proposes, the teacher confirms) and
  §15 (the silent re-point). Read them before deciding anything they already decided.
- No Planbook file to lift from: Planbook has no Picker or folder matching.

## 3. The state it starts from

- Last commit: `b12388d WO-2.3: done — live site 3 of 3, boxes ticked`. Tree clean.
- WO-2.3 left `app/shell/picker.js` (`pickFolders()`), a **Set up folders…** entry on the Roster screen
  (`app/shell/roster.js`, `app/shell/class-fill.js`, `app/shell/shell.js`) and a dialog that lists what came
  back and **saves nothing**. This work order replaces that list with the confirmation dialog and the one
  save. Keep WO-2.3's handling of `cancelled`, `no_key`, `not_signed_in`, `network` and the blocked pop-up
  as it is; WO-2.3's Acceptance lines must still hold.
- **The Picker key is filled in** (`PICKER_API_KEY` in `app/shell/google-config.js`). Do not change, clear,
  copy or quote it: not in code, a test fixture, `TESTING.md`, the result, or a log line.
- WO-2.2 is `🔨 IN PROGRESS` only for its line 4. Do not tick or edit WO-2.2's lines or its `TESTING.md` section.
- `app/core/logic/` holds `ids.js`, `otsu.js`, `payload.js`, `qr-encode.js` and `README.md`; `folder-match.js` is new.
- `TESTING.md` has `## Phase 2 — Google sign-in & portfolio folders` with `### WO-2.1`, `### WO-2.2` and
  `### WO-2.3`; the new section goes after WO-2.3's, before `## Phase 3 — Print cover sheets`.
- The shell cache is `portfolios-shell-v26` in `app/sw.js`; bump it.
- `plans/HANDOFF.md` exists (a moving-machines note). Leave it alone.
- Test names and folders in fixtures are fictional; real folder names never appear in the repo.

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

## 5. Where to report

- The report: `.claude/dispatch/WO-2.4-result.md`. Say what was built, each Acceptance line with the
  command or file that shows it (or why it is 🙋), anything not done and why. Draft a `CHANGELOG.md` entry
  in the result; do not add it to `CHANGELOG.md`.
- `TESTING.md`: `### WO-2.4 — The app proposes, the teacher confirms`, under
  `## Phase 2 — Google sign-in & portfolio folders`, with the owner's live-site check on real folders for
  one class (counts may be recorded; folder and student names never are).
- Tick only Acceptance lines you genuinely checked; never a 🙋 line.
