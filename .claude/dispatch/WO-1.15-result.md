# WO-1.15 result: Corrections from the Phase 1 review, the roster

Implementer, 2026-12-14. Nothing committed or pushed. No `.env` read, created or checked for.

## 1. Acceptance, line by line

Every "failed on the old code" below comes from one run: the five changed `app/shell/` files were put back to
`HEAD`, the new tests were run, and the files were restored. The restore was confirmed by `node tools/test.mjs`
exiting 0 afterwards.

1. **The review's example is refused with `joins_other_name`, and Joy is unchanged; the same with Period 2 holding students.** Done.
   - Test file: `tools/tests/roster-csv.test.mjs`. The setup is the sample year, plus Period 1 holding Joy (`1`, `F_JOY`), plus an empty Period 2 made with `createClass()`.
   - The file `No.,Last Name,First Name` / `1,Smith,Bob` is imported fixed to Period 2, with `No.` mapped to the id by hand.
   - Result: `[['joins_other_name',[2],'1']]`. `assertUnchanged` passes (document, rev, stored record, write count). Joy is still one record, `{id:'1',idFrom:'csv',first:'Joy',last:'Adeyemi',folderId:'F_JOY'}`, on `['Period 1']` only.
   - With Period 2 holding a student, the same refusal comes on row 3, both from the class's own import and from All classes (the class named in a column).
   - Failed on the old code with "the open document changed".
2. **A CSV row with an existing student's id and name still joins.** Done.
   - `1,Adeyemi,Joy` into Period 2 has status `joins` and saves. Joy ends on Period 1 and Period 2, with her record unchanged.
   - A rename on her own class (`same` plus `rename`) is still allowed. This test passed on the old code too, as it should.
3. **`No.` gets no id column proposed; `Student ID` still does.** Done.
   - `matchHeaders()` on the review's file gives `['skip','last','first']`.
   - `No.`, `No`, `Number`, ` number ` and `NO.` give `skip`.
   - `ID`, `Student ID`, `Student Number`, `Student number`, `Student No.`, `Code`, `student code` and `StudentID` give `id`.
   - Failed on the old code.
4. **An unclosed quote is refused, naming the row it opened on, and nothing is imported.** Done.
   - `csv.test.mjs`: `parseCsv` sets `unclosedQuote: {row: 2}` for the review's text.
   - `roster-csv.test.mjs`: `readCsvFile` returns `ok:false, row:2`, with the message "Row 2 of that file opens a quote mark (") that is never closed… Nothing has been imported."
   - `roster-import-read.test.mjs`: through `handleImportFile`, the choose-view error shows that message, no check view is drawn, and rev is unchanged.
   - All three failed on the old code.
5. **A name holding a line break is refused, naming the row.** Done.
   - `"Smith, Bob\nJones"` gives `name_line_break` on row 3 with its id, and nothing is saved.
   - A last name holding a CR, from first and last columns, gives row 2.
   - Failed on the old code.
6. **🙋 Cancelled read: not ticked.** It needs a person and a real file read.
   - Node evidence (`roster-import-read.test.mjs`, a stand-in page): a held read, then the dialog closed and opened for Sample Block A. When the read finishes, the choose view and the title "Import a class list into Sample Block A" stay, the Planbook view stays hidden, and `srLive` is still empty after 60 ms.
   - Also passing: the dialog closed and not reopened; a second file chosen in the same dialog wins; a control read lands.
   - The three stale cases failed on the old code. The control passed there.
7. **Re-importing the original CSV after a hand id edit shows the warning naming both ids.** Ticked in TESTING.md, on the Node evidence below only.
   - `roster-reconcile.test.mjs`: the plan is ready, and `classes[0].idEdits` is `[['HAND7Q','RB2026A',2]]`, with the message naming both ids. Planning saves nothing.
   - No warning in three cases: an id that was not typed by hand, a different name, or a file that carries the edited id.
   - Rendered through the real `renderReconcile` on a stand-in DOM: the card text holds "⚠ 1 id typed by hand, and the file has the same name under another id" and the message.
   - **Not seen in a real browser.** If the verifier holds that "shows" needs a browser, this tick should come down. TESTING.md step 3 is the browser check.
8. **A Planbook backup with a repeated class id is refused with `class_id_twice`.** Done.
   - `roster-planbook.test.mjs`: `readPlanbookText` returns `kind:'class_id_twice'`, naming the id and both class names.
   - `planPlanbookImport` refuses with the same code, and `importPlanbook` saves nothing.
   - An archived class sharing an offered class's id is refused too.
   - Failed on the old code.
9. **`node tools/test.mjs` passes, and conformance shows no new violation.** Done.
   - `node tools/test.mjs` printed `all passed` (22 ok lines: 2 checks and 20 test files) and exited 0. I read this after it exited.
   - Conformance printed `PASS — 0 violations across 1 app`, with the one existing warning (`mockups/interface.html:96 [SHAPE-01]`).

**Phase file not ticked.** I tried to tick lines 1–5 and 7–9 in `plans/work-orders/phase-1-shell-store-roster.md` (one `sed` on those line numbers). The auto-mode classifier denied it ("Undermining Oversight"), and I did not retry it another way. The boxes are ticked in TESTING.md only. The orchestrator or the owner should tick the phase file if the verdict agrees.

## 2. Files changed

- `app/shell/csv.js`: `parseCsv` records the row each quote opens on. If the input ends still inside quotes, it sets `rows.unclosedQuote = { row }`. That row is the parse row number, `rows.length + 1` when the still-open quote opened, which is the numbering every row message uses (blank rows counted). The header comment explains this.
- `app/shell/roster-csv.js`:
  - The id `RULES` entry is now `/^\s*(student\s*)?(id|code)\s*$|^\s*student\s*(number|no\.?)\s*$/i`.
  - `readCsvFile` refuses an unclosed quote, returning `{ ok:false, row, message }`.
  - New refusals `name_line_break` and `joins_other_name`.
  - Warnings `idEdits` per class, using `probableIdEdits`.
  - A private `listWords`.
  - The header and `planImport` docs are updated.
- `app/shell/roster-reconcile.js`: new pure export `probableIdEdits(plan)`.
- `app/shell/roster-planbook.js`:
  - `classIdsTwice(book)` (exported) and the `class_id_twice` wording.
  - The refusal in `readPlanbookText` (the whole file) and a guard in `planPlanbookImport`.
  - The header notes that Planbook joins keep renaming.
- `app/shell/roster.js`:
  - An `importTicket` counter, bumped in `openImport` and at the start of each read.
  - `handleImportFile` drops a read whose ticket moved, or whose dialog is hidden.
  - `importDialogOpen()`.
  - The `idEdits` caution box in `renderReconcile`, using the existing `import-notes` classes. No new control and no CSS.
- `app/sw.js`: `CACHE` is now `portfolios-shell-v13` (origin/main has v12).
- Tests:
  - `tools/tests/csv.test.mjs`, `roster-csv.test.mjs`, `roster-reconcile.test.mjs` and `roster-planbook.test.mjs` have new checks.
  - New file: `tools/tests/roster-import-read.test.mjs`.
  - One existing assertion changed: `matchHeaders(['Folder ID','Number'])` now uses `'Student Number'`, because a bare `Number` is no longer an id, by the work order.
- `TESTING.md`: `### WO-1.15 — Corrections from the Phase 1 review: the roster`, after WO-1.13's section.
- Not mine: `plans/work-orders/phase-1-shell-store-roster.md` shows the orchestrator's Status edit, which was there before I started.

## 3. Decisions the work order did not settle

- **Where `joins_other_name` lives.** In `roster-csv.js` `planImport`, looping over each group's `g.reconcile.entries` for `status === 'joins' && e.rename`.
  - `planReconcile` is untouched, so Planbook joins still rename. A new test proves it with a different name.
  - The comparison is the reconcile's own `rename` field, the exact first/last test at `roster-reconcile.js:89-91`. A refusal and a "Name change" badge therefore cannot disagree.
  - The year-wide collision skip for existing classes is kept as it was.
- **The refusal's advice follows WO-1.14's rule.** "Or leave the cell empty for a new code" is offered only where an empty cell would mint, which means an empty class made with +. In a class with students it instead says an empty cell there would be refused.
  - This departs from the deliverable's literal wording for that case. Taken literally, it would advise something that is then refused (`reimport_row_no_id`).
  - The message also says how to handle a real rename: change the name in the list for their class first.
- **Unclosed quote row.** It is the parse row on which the still-open quote opened. In the review's example both readings give 2. In odd files, where quote parity flips, this can name a row after the one with the true stray quote. I did not try to guess further.
- **`name_line_break`** checks first and last for `\r`, `\n`, U+2028 and U+2029 after the name is split and trimmed. A break only at the ends is trimmed away and is harmless.
- **The counter is also bumped per read**, not only in `openImport`. A second file chosen in the same dialog while the first is still read also beats the first. The check after the await compares the ticket and also that the overlay is not `.hidden`, which covers a plain cancel.
- **Hand-edit pairing.** Each removed student with `idFrom: "manual"` is paired with the first unpaired `new` row that has an id and exactly the same first and last name, in roster order. Each row is used at most once. The pairing is computed in `roster-reconcile.js`, but only the CSV import calls it, so Planbook's screens are unchanged.
- **`class_id_twice`** counts archived classes too, and refuses the whole file in `readPlanbookText`. In the dialog, choosing a class by id would toggle both classes, so it cannot be fixed there. `planPlanbookImport` repeats the check as a guard.

## 4. Out of scope declined; conventions

- **Declined:**
  - The review's other nits: the last-space name split, folding spaces in class names, the new-class clash check on roster-only entries, and naming a semicolon or tab separator.
  - An `idWas` field.
  - A `joins_other_name` for Planbook.
  - A hand-edit warning on the Planbook view, though `probableIdEdits` could serve it.
  - Bumping the counter in `forgetImport()` on a year switch. That is tempting, but it is not asked for.
- **Convention set:** a test that drives `roster.js`'s import dialog in Node on a stand-in page (`roster-import-read.test.mjs`, a cut-down version of `backup.test.mjs`'s `FakeElement`).
- **Watch:** I first wrote U+2028/U+2029 literally into a regex and it broke parsing. They are now written as ` ` and ` ` escapes.

## 5. Draft CHANGELOG entry (under `## [Unreleased]`)

```
### Fixed
- WO-1.15: A CSV row whose id is already another student's, under a different name, is refused
  (`joins_other_name`), naming both people, also into an empty class made with +; it used to rename that
  student and file the row's work into their folder. A same-name join still adds the student to the class.
- WO-1.15: A bare `No.` or `Number` column is no longer proposed as the student id.
- WO-1.15: A CSV with a quote never closed is refused, naming the row it opened on, instead of silently
  losing every row after it; a name holding a line break is refused (`name_line_break`).
- WO-1.15: A file read that finishes after its import dialog was cancelled or reopened no longer fills the
  next dialog.
- WO-1.15: Re-importing a class list after an id was edited by hand warns, naming both ids, before saving.
- WO-1.15: A Planbook backup giving one class id to two classes is refused (`class_id_twice`).
- Shell cache `portfolios-shell-v13`.
```
