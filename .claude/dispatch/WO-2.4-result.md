# Result — WO-2.4: The app proposes, the teacher confirms

Implementer, 2026-12-16. Nothing committed or pushed. ROADMAP, the dashboard, the work order's Status and
CHANGELOG.md are not touched. The Picker key in `google-config.js` is untouched and not quoted anywhere.

## 1. Acceptance, line by line

1. **[x] `matchFolders()` proposes only one-to-one matches; every ambiguous case in the tests lands in
   `ambiguous`, never `matched`.**
   Built `app/core/logic/folder-match.js`. Folders and students are nodes in a graph, joined when a name
   agrees (and students joined to each other when they share a name). A group of exactly one folder and
   one student is `matched`. Any larger group goes to `ambiguous`, whole, with a reason: `same_name`,
   `several_folders`, `several_students` or `several_each`.
   Verified with `node tools/tests/folder-match.test.mjs`: 30 `ok`, "all passed". The tests cover:
   - Two students of one name, with one folder of that name, with two, and with none.
   - Two folders for one student.
   - One folder for two students.
   - A knot of both.
   - Lee Kim and Kim Lee.
   - Two Maria Garcias in different classes.
   - One case that runs four tangles and asserts each lands in `ambiguous` and in no other list.
   - Every normalising rule; no partial or nearest match; the dropped left out.
   - A clean range of 30 folders against 30 students.
2. **[x] `folder-match.js` imports nothing, and the seam check passes.**
   `node tools/test.mjs` printed `ok    check-core.mjs: 9 file(s) under app/core/`. The last case in
   `folder-match.test.mjs` strips the comments and asserts:
   - no `import` or `require`;
   - no DOM, storage, network or `store` name;
   - no assignment to `folderId`;
   - the header cites core-contract.md § 4 ("THE CORE NEVER WRITES `folderId` (core-contract.md § 4 …").
3. **[ ] After a pick, the dialog shows every folder returned, each as matched, ambiguous or unmatched; the
   counts add up to the number picked.** Left unticked: there is evidence, but no real Picker pick. The
   dialog is `showFolderSetup()`, which Set up folders… calls with `pickFolders()`'s answer. Two checks:
   - `folder-setup.test.mjs` gave it 7 fictional folders. The dialog showed 3 proposal rows, 1 folder in
     the unsure card and 3 rows of folders with no student: 7 in all, each name on screen. The tiles read
     Matched 3, Unsure 1, No student 3.
   - Headless Chrome at http://localhost:5178, with a fictional year set through the page's own store and
     6 fictional folders: heading "6 folders chosen", tiles 3 / 1 / 2, and 3 + 1 + 2 rows or entries.

   The pick from Google's real Picker is the owner's 🙋 line.
4. **[x] A student who already has a different folder is shown old → new and unticked; saving without
   ticking it leaves their folder unchanged.** `defaultTicks()` ticks only `sets` and `repeats`. Checks:
   - In `folder-setup.test.mjs`, the change's toggle starts `aria-pressed="false"` and its row is not
     `.selected`.
   - Its line reads "Liam (old) → O’Brien, Liam – Portfolio", under a caution callout.
   - Saving the default ticks on the real store leaves that student's `folderId` and `folderName` as they
     were. Ticked, it saves.
   - The Chrome screenshot shows it with "Confirm" off and the ⚠ Changes badge.
5. **[x] An unmatched student can be given an unmatched folder by hand, and it saves.**
   - Each listed student gets a `<select class="field-select">`, with a real `<label for>` (sr-only).
     Its options are every picked folder not in `matched`, the unsure ones included.
   - In `folder-setup.test.mjs`, Sam was given "Okafor S – Portfolio" and it saved. One folder chosen for
     two students is refused by name and writes nothing.
   - In Chrome, through `shell.js`'s `change` listener: choosing one folder for two students disabled
     Save and named both. Two students given folders then saved.
6. **[x] Saving writes `folderId` and `folderName` for exactly the ticked rows, in one save (`rev` up by
   one); Cancel writes nothing.** `saveFolderSetup()` plans again, checks, then makes one `store.update()`.
   - In `folder-setup.test.mjs` (real store, in-memory backend), saving made one `put` and `rev` went up
     by one.
   - Every other student and every roster stayed byte-for-byte the same.
   - Cancel, nothing ticked, a changed year, a store that refuses (read-only) and a folder chosen twice
     each leave the stored record and the number of writes unchanged.
   - In Chrome, a real `.click()` on Save through `shell.js` took `rev` from 2 to 3 and changed exactly the
     4 chosen students. The dialog closed and focus went back to Set up folders….
   - Cancel in Chrome left `rev` and the document unchanged.
7. **[ ] 🙋 Owner, live site, real folders.** Not mine to tick. The count line and a 7-step desk check
   are written in TESTING.md.
8. **[x] `node tools/test.mjs` passes, and the conformance check shows no new violation.**
   - `node tools/test.mjs`: exit 0, 39 `ok` lines, "all passed".
   - `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`: "0 violations
     · 1 warning". The warning is the old `mockups/interface.html:96 [SHAPE-01]`.

Further evidence, not tied to one line:
- With touch emulated in Chrome, `(pointer: coarse)` matched. The toggles, the menus, Save, Cancel and ✕
  all measured 44px tall.
- At 420px wide the dialog rows wrap as the Planbook view's do.
- `no_key` still opens the narrow dialog with Close only (WO-2.3's words are unchanged).

## 2. Files changed

New:
- `app/core/logic/folder-match.js`: `matchFolders()`, `studentsOnRosters()`, `nameWords()`,
  `studentKeys()`, `folderKeys()` and `TRAILING_WORDS`.
- `app/shell/roster-folders.js`: `planFolderSetup()`, `defaultTicks()`, `planKey()`, `checkChoices()`,
  `saveFolderSetup()` and `savedWords()`.
- `tools/tests/folder-match.test.mjs`
- `tools/tests/folder-setup.test.mjs`

Changed:
- `app/shell/roster.js`: the Set up folders section is rewritten as the confirmation dialog, and the
  header and `forgetImport()` are updated.
- `app/shell/shell.js`: the new hooks `data-folder-tick`, `data-folder-setup-save` and `data-folder-hand`,
  and `afterFolderSetup()`.
- `app/shell/edit-strip.js`: `[data-folders-setup]` and `[data-folder-setup-save]` are added to
  WRITE_CONTROLS, and `folderSetupModal` to WRITING_DIALOGS.
- `app/index.html`: the `#folderSetupModal` markup.
- `app/shell/shell.css`: two rules for `.folder-plan .row-sub` and `.row-actions .folder-hand`.
- `app/sw.js`: CACHE is `portfolios-shell-v27`, and the two new files are on SHELL.
- `docs/core-contract.md` § 1: the new row.
- `app/core/logic/README.md`: one line.
- `tools/tests/picker.test.mjs`: WO-2.3's dialog and "writes nothing" cases are brought to the new
  dialog. They still assert that the pick writes nothing.
- `TESTING.md`: the WO-2.4 section, plus a dated note under WO-2.3's desk step 2, because
  `showFolderSetup()`'s signature changed.

## 3. Decisions the work order did not settle

- **Normalising.**
  - Apostrophes are dropped, so O'Brien is one word. Every other mark becomes a space, so Smith-Jones =
    Smith Jones on both sides.
  - Accents are removed through NFKD.
  - Either order means first+last or last+first exactly. It is not any permutation of the words.
- **Trailing words** are `portfolio(s)` and `folder(s)`, stripped only from the end. The whole name is
  also tried, so a student called "Sam Folder" still matches; if both readings hit different students,
  the group is ambiguous. Leading words ("Portfolio – Joy Adeyemi") are not stripped, because the work
  order says trailing.
- **Two students of one name with no folder of it in the pick** go to `ambiguous` (reason `same_name`, no
  folders). This follows the rule's wording, and the counts still add up, since they count folders.
- **Who is matched.** Students on the roster of a class that is not archived. The core takes the list
  from `studentsOnRosters(classes, students)`, and the shell decides what "current" means.
- **Who is listed by hand.** Students in the class it was opened from, or in a class the pick matched or
  was unsure in. The rest are counted in a note ("N students in other classes are not listed…"), so one
  class's range does not list four other classes.
- **What can be given by hand.** Every picked folder not in `matched`, which includes the unsure folders.
  The work order says "the unmatched folders", but a same-name pair or a several-folders case cannot be
  resolved otherwise, and the 🙋 line requires every ambiguous entry to be resolved.
- **Grouping.** A student in two classes is listed once, under the opened class if they are in it, else
  their first class.
- **Toggle, not checkbox.** The style book has no checkbox. TOGGLE-01's toggle is its independent switch,
  and the Planbook import view already uses it for "in or out". It reads "✓ Confirm" / "Confirm", keeps
  `aria-pressed`, and has an aria-label naming the folder and the student.
- **`heldBy`.** On each proposal and unmatched folder, the other students whose folder it already is. It
  is shown as a line ("already the folder of …"); the default ticks are unchanged.
- **Read-only.** Set up folders… is now a writing control, so a read-only window cannot open the Picker.
  WO-2.3 allowed that, and the brief asked for it to be handled like the other writing controls.
- **Staleness.** Save plans again and compares `planKey()`. If the year changed, nothing is saved and the
  dialog is redrawn with fresh default ticks. A year switch (`forgetImport()`) drops the pending plan, and
  Save then says so.
- **A folder with no name.** Chosen for a student, it writes `folderId` and deletes any old
  `folderName`.

## 4. Out of scope, and conventions set

Declined:
- Any fuzzy, nickname or initial matching.
- Reading folder contents or sharing.
- WO-2.5's pasted link.
- Pre-ticking or warning more loudly when a proposed folder is already another student's (`heldBy` is
  shown, nothing more).
- Leading-word stripping.
- An ø/ß-style transliteration (Søren ≠ Soren today).

Noticed and not touched: at 420px the Roster screen itself overflows sideways (its `.row-actions` and
table) with the dialog closed. That was there before.

Conventions set:
- A core helper that turns classes into a matching pool (`studentsOnRosters`) and leaves the meaning of
  "current" to the caller.
- `kebab-case` shell plan/save module beside its dialog, as roster-id-edit.js does.
- Hooks `data-folder-tick`, `data-folder-hand` and `data-folder-setup-save`.

## 5. Draft CHANGELOG entry

```
### Added
- **Folders matched to students, confirmed by the teacher** (WO-2.4). After a Set up folders… pick, the
  app matches each folder to a student by name (case, accents, punctuation, either order, trailing
  "Portfolio" ignored) and proposes only one-to-one pairings; anything unsure or unmatched is listed with
  why, never guessed. Proposals are grouped by class; a new or repeated folder starts ticked, a change of
  folder is shown old → new and starts unticked. A student with no folder in the pick can be given a
  left-over folder by hand. Save writes `folderId` and `folderName` for exactly what is ticked, in one save.
  The matcher is core (`core/logic/folder-match.js`, proposals only; core-contract.md § 1 gains its row).
### Changed
- Set up folders… now saves, so it is disabled in a read-only window, like the other writing controls.
  Shell cache `portfolios-shell-v27`.
```
