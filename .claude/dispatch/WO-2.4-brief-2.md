# Brief 2 (correction) — WO-2.4: The app proposes, the teacher confirms

Dispatched 2026-12-16 by the wo-orchestrator, at the owner's explicit request, after the first pass came back
**PASS WITH MANUAL CHECKS** (`.claude/dispatch/WO-2.4-verdict.md`). This is a correction to the same work
order, not a new one. The status stays `🔍 AWAITING VERDICT`. Acceptance line 7 (🙋 👤, the live site) stays
open whatever happens here.

## 0. The correction, in one paragraph

In the folder-setup dialog (`app/shell/roster-folders.js`, drawn by `showFolderSetup()`), a proposed folder
that **another student already holds in the store** is still ticked by default. The row says "already the
folder of …", but saving leaves two students on one folder. The menus for giving a folder by hand give no
warning at all for a folder another student already holds. That breaks the phase's own rule ("No folder id
lands on a student without a person seeing that pairing first") and the work order's trap ("how one
student's folder goes to another"). The owner chose the fix below. Keep it consistent with the dialog's
existing `folder_twice` refusal ("one folder chosen for two students": Save disabled, both named, nothing
written).

### What to build (the owner's decision; do not re-decide it)

1. **A proposal whose folder another student already holds in the store starts unticked**, and shows a
   caution naming that student (in the style book's caution form, as the `changes` rows already do).
   `defaultTicks()` must not tick it, whatever its `kind`.
2. **Saving is refused, by name, if any folder would end up held by two students.** Count the stored record
   **after** the save: a ticked row or a hand choice that gives student B a folder still held by student A
   is a clash. It is **not** a clash if the same save moves A off that folder (A's own ticked change, or A's
   own hand choice of a different folder). While a clash stands, Save is disabled and the message names both
   students, as the in-dialog `folder_twice` case already does. `checkChoices()` and `saveFolderSetup()` both
   apply it (the save re-checks; on refusal nothing is called on the store).
   - "Held in the store" means every student in the year document's `students` with that `folderId`, not
     only the matching pool. A dropped student, or one in a class the pick never touched, still holds their
     folder. `matchFolders()`'s `heldBy` covers only the students handed to it, so the shell check must read
     the document itself.
   - A student "repeating" their own folder is not a clash with themselves.
3. **The menus for giving a folder by hand mark a folder another student already holds** (for example,
   "… — already the folder of <name>"). Choosing one triggers the same rule as in 2: refused, by name, Save
   disabled, unless the same save moves the holder off it.
4. **The matcher in core (`app/core/logic/folder-match.js`) is not changed** unless that is truly needed. This
   is a shell check against the store. If you do find it needed, say why in the result.
5. **Tests in `tools/tests/folder-setup.test.mjs`** cover at least:
   - a proposal whose folder another student holds starts unticked (`defaultTicks()` and the drawn toggle,
     `aria-pressed="false"`), with the caution naming the holder;
   - ticking it alone refuses the save, names both students, and writes nothing (no `put`, `rev` unchanged);
   - ticking it while the same save moves the holder off that folder saves (one `put`, `rev` + 1);
   - a hand choice of a held folder is refused the same way, and its menu option is marked;
   - a holder who is not in the matching pool (dropped, or in an untouched class) still counts.
   `node tools/test.mjs` passes.
6. **Bump the service-worker cache** (`app/sw.js` `CACHE`, now `portfolios-shell-v27`, unpushed) to
   `portfolios-shell-v28` if any shell file changes, so a browser holding v27 from the first pass takes the
   fix.
7. **Update `TESTING.md` § WO-2.4's evidence** where it changes (lines 4, 5 and 6 at least, and the test
   counts in line 8). Do not tick or fill line 7.

### Out of scope for this correction (literally)

- The `shell.css:259`/`:264` primary-button hover bug (it predates this work order).
- The sideways scroll at 420 px.
- The verifier's other notes (students in other classes counted not listed; re-run students in the hand-pick
  list; toggles instead of checkboxes). Leave them as they are.
- Anything else in the work order that the first pass already satisfied. Do not refactor it.

## 1. The work order, quoted in full from `plans/work-orders/phase-2-signin-folders.md`

> ## WO-2.4 — The app proposes, the teacher confirms
>
> **Ship** 1 · **Status** 🔍 AWAITING VERDICT — 2026-12-16 · **Size** L · 🚩 · **Depends on** WO-2.3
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
order too. The one this correction serves directly: "No folder id lands on a student without a person seeing
that pairing first, including a re-run of setup over students who already have one."

## 2. Read first

- `CLAUDE.md` (the repo root).
- `plans/work-orders/phase-2-signin-folders.md`: the phase header and WO-2.4.
- `.claude/dispatch/WO-2.4-verdict.md` § Notes, the third bullet ("A folder already held by another student
  starts ticked"): the defect this brief corrects.
- `.claude/dispatch/WO-2.4-result.md`: what the first pass built.
- `app/shell/roster-folders.js`: `planFolderSetup()` (rows carry `heldBy`), `defaultTicks()`,
  `planKey()`, `checkChoices()` (the existing `folder_twice` refusal, the model for the new one),
  `saveFolderSetup()`, and `showFolderSetup()` (where rows, menus, the error callout and Save's disabled
  state are drawn).
- `app/core/logic/folder-match.js` header: what `heldBy` does and does not cover (only students handed in).
- `tools/tests/folder-setup.test.mjs`: the existing 19 cases and their in-memory store.
- `design/RULES.md` and `design/tokens.json` for the caution and the menu marking. No new kind of element
  should be needed.
- `app/sw.js`: `CACHE`.
- rubricPrint `c:\dev\hwg-rubricPrint\docs\decisions.md` §15 (the silent re-point).

## 3. The state it starts from

- Last commit: `b12388d WO-2.3: done — live site 3 of 3, boxes ticked`.
- **The tree is not clean, on purpose:** WO-2.4's first pass is uncommitted. Modified: `TESTING.md`,
  `app/core/logic/README.md`, `app/index.html`, `app/shell/edit-strip.js`, `app/shell/roster.js`,
  `app/shell/shell.css`, `app/shell/shell.js`, `app/sw.js`, `docs/core-contract.md`, the phase file (Status
  line only), `tools/tests/picker.test.mjs`. New: `app/core/logic/folder-match.js`,
  `app/shell/roster-folders.js`, `tools/tests/folder-match.test.mjs`, `tools/tests/folder-setup.test.mjs`.
  All of it is this work order's own work; build on it.
- `node tools/test.mjs` passed at the end of the first pass (39 `ok`); conformance 0 violations, 1 old
  warning (`mockups/interface.html:96 [SHAPE-01]`).
- The shell cache is `portfolios-shell-v27` (origin/main has v26).
- **A dev server is already running** on http://localhost:5178 (`node tools/serve.mjs`, the owner's).
  Use it for any browser check. Do not start a second server on that port, and do not stop it.
- The Picker key in `app/shell/google-config.js`: do not change, clear, copy or quote it.
- Do not edit the phase file at all (its Status is the orchestrator's). Do not touch WO-2.2's lines.
- Fixtures and TESTING.md: fictional names only.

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

- The report: `.claude/dispatch/WO-2.4-result-2.md` (leave `WO-2.4-result.md` as it is). Say what changed,
  each of points 1–7 above with the command or file that shows it, each Acceptance line whose evidence moved,
  anything not done and why. Draft any change to the `CHANGELOG.md` entry in the result; do not edit
  `CHANGELOG.md`.
- `TESTING.md`: update the existing `### WO-2.4 — The app proposes, the teacher confirms` section under
  `## Phase 2 — Google sign-in & portfolio folders` where its evidence changes. Never tick line 7.
- Tick only lines you genuinely checked; never a 🙋 line.
