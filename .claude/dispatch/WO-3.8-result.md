# Result: WO-3.8 — The assignment

Implementer, 2026-12-17. Nothing committed or pushed. No box ticked: every Acceptance line in TESTING.md is
left `[ ]` with its evidence, for the verifier.

## What I built

- **`app/shell/assignments.js`** (new, pure, Node-tested): `findByDocId`, `findById`, `checkTitle` (trimmed,
  never empty), `titleFromDocName`, `createAssignment({ title, docId }, { taken, now, recordId })` →
  `{ id: newId('a', taken), title, docId, created }` (made, not written; the id is checked against the
  core's `checkAssignmentId()` as it is made and a failing one throws), `addAssignment(d, record, now)`
  (for **inside WO-3.12's `store.update()`**: pushes once, stamps `created` at write time, keyed on the id
  so a second call adds nothing, refuses an empty title), `planRename`, `renameAssignment(store, id, title)`
  (one save).
- **`app/shell/print-assignment.js`** (new): the Print screen's third step. With a Doc chosen: the year's
  assignment for that Doc, reused (the line names the classes it was printed for, from `portfolios.prints`),
  or a new one proposed, titled from the Doc's name, held in module memory. `assignmentForPrint()` is what
  WO-3.12 reads.
- **`app/shell/print.js`**: paints the step after the tab step; new exports `chosenAssignment(store,
  classId)` (for WO-3.12: `{ ok, assignment: { id, title }, isNew, record, unsavedRename }` or `{ ok:
  false, reason: 'no_prompt' | 'empty_title' }`), `typePromptAssignmentTitle`, `leavePromptAssignmentTitle`,
  `renamePromptAssignment`. Header updated (steps after it are now WO-3.11 and WO-3.12).
- **`app/index.html`**: the step's markup after `#printTabStep`: micro label, status line (`tabindex="-1"`),
  FORM-01 field (`<label for>`, `required`, `aria-hidden` `*`, `aria-describedby` hint and error), and
  a hidden outline Rename button. The "Next, not built yet" note now reads "the students, then printing.
  Nothing is printed from this screen yet, and a new assignment is kept only once its sheets are printed."
- **`app/shell/shell.js`**: routes Rename (click, after the read-only guard), the title's `input`, a new
  delegated `focusout` (FORM-08: empty title said on blur), and Enter in the field to Rename only when
  Rename is shown. Hook list in the header updated.
- **`app/shell/edit-strip.js`**: `[data-print-assignment-rename]` on `WRITE_CONTROLS`.
- **`app/shell/shell.css`**: `.print-assign-step`, `.pf-assign-row` (field + Rename), field capped at 560px;
  coarse block: hint and error at 13px (the field is already 44px/16px, Rename already 44px via
  `.class-action-btn`); 640 block: Rename wraps under the field.
- **`app/sw.js`**: both new files on SHELL; `portfolios-shell-v36` → `v37` with its note.
- **Tests**: `tools/tests/assignments.test.mjs` (new, 26 checks). `print-prompt.test.mjs` and
  `print-tabs.test.mjs` had markup and import assertions that the new step changes, updated (see below).
- **`TESTING.md`**: `### WO-3.8 — The assignment` after WO-3.7, each Acceptance line with its evidence,
  and an At the desk run.

## Acceptance, line by line

What a test shows now and what can only be shown once WO-3.12 exists: WO-3.12 is not built, so nothing in
the app writes a new assignment yet. In the test, WO-3.12's save is stood in for by one `store.update()`
calling `addAssignment()` on the step's proposal, the function WO-3.12 is to call.

1. **Printing the same Doc for a second class reuses the first class's assignment id.** Tested over a
   real store (`createStore()` on an in-memory backend, the fictional sample year): Block B proposes an id
   for a new Doc; the stand-in save writes it (rev + 1); Block A picking the same Doc gets that id,
   `isNew: false`, `record: null`. The sample year's own Doc gives `a_sample01` in both classes under its
   saved title. Within a session, before any confirm, two classes share one proposal (one id and one
   title). **Waits for WO-3.12:** an actual confirmed print. **Waits for the owner:** a real Doc picked on
   Google.
2. **A new assignment's title defaults to the Doc's name and can be edited before printing.** Tested: the
   field holds the trimmed Doc name; typing changes what `chosenAssignment()` hands the print, keeps the
   id, survives a repaint, and writes nothing; an emptied title is refused on blur (FORM-04) and answers
   `empty_title`. **Waits for WO-3.12:** the edited title in a print record. **Waits for the owner:** a
   real Doc's name from the Picker.
3. **Picking a Doc and leaving the screen writes nothing (`rev` unchanged).** Tested: pick, type, switch
   class, All classes, another Doc. The document, `rev`, the stored record and the count of writes are
   all unchanged, and the abandoned Doc has no assignment. Every step test runs under the same no-write
   helper. This holds now, with no WO-3.12.
4. **Assignment ids are 12 bytes and pass `ids.js`'s assignment rule.** Tested: 1,000 ids from
   `createAssignment()`, each `/^a_[0-9a-z]{10}$/`, 12 bytes, `checkAssignmentId()` ok, none repeated. An
   id that would fail the rule throws.
5. **`node tools/test.mjs` passes.** Last run after the final edit: exit 0, "all passed" (the seam check,
   the manifest check and 45 test files). Conformance:
   `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` →
   "0 violations · 1 warning" (the existing `mockups/interface.html:96 [SHAPE-01]`), PASS.

**Not done: no browser run.** Playwright is not installed on this machine (no global module), so the
step has not been seen in Chromium. The At the desk steps cover it.

## Files changed

- New: `app/shell/assignments.js`, `app/shell/print-assignment.js`, `tools/tests/assignments.test.mjs`
- Changed: `app/index.html`, `app/shell/print.js`, `app/shell/shell.js`, `app/shell/edit-strip.js`,
  `app/shell/shell.css`, `app/sw.js`, `tools/tests/print-prompt.test.mjs`,
  `tools/tests/print-tabs.test.mjs`, `TESTING.md`
- `plans/work-orders/phase-3-print.md` was already modified before I started (the Status line); I did not
  touch it.

## Decisions the work order did not settle

1. **Renaming an existing assignment saves on Rename, a button.** It does not save as you type, and it is
   not held for the print. The rename is about the assignment, not this class's print. A rename held for
   a print the teacher never made would be lost without a word, and saving on each keystroke would mean
   a save per letter. Rename only appears once the title differs from the saved one. It is on
   `WRITE_CONTROLS`, so it is disabled and refused in a read-only window. The title field itself is not
   on `WRITE_CONTROLS`: typing writes nothing, and a new assignment's title is not a write (the same
   reasoning as the Doc and tab choices). A title typed but not renamed is kept for the session. The
   print uses the saved title, and `chosenAssignment()` reports `unsavedRename: true` so WO-3.12 can
   decide what to do with it.
2. **The id is minted when the proposal is first shown, not at confirm.** WO-3.12's "Make the PDF"
   happens before "I printed it", and the PDF's codes need the id. The proposal is memory-only.
3. **Proposals are kept per Doc in the open year, not per class.** Two classes choosing one new Doc in a
   session share one id and one title, so the "(2)" and make-up problem cannot arise before the first
   confirm either.
4. **`addAssignment()` is idempotent on the id, not the Doc.** The id is what is printed on paper. A
   print confirmed under an id that is not in the year would quarantine every sheet as
   `unknown_assignment`. The step never proposes a second assignment for a Doc the year already has, so
   a second record for one Doc needs a restore between Make and confirm.
5. **`created` is stamped when the record is written** (`addAssignment`). `createAssignment` also stamps
   one, which is replaced at write time.
6. **Title rules: trimmed and non-empty only.** There is no length limit and no uniqueness check across
   Docs. Whether filing must tell two same-titled assignments apart is a filing question for Phase 5.
7. **Reused the `.pf-tab-status` class for the step's line.** Same job, same look, so no new CSS for it.

## Out of scope, declined, and conventions set

- **Not built:** WO-3.12's confirm and print record. The step only exposes `chosenAssignment()` plus
  `addAssignment()` for it.
- **Not built:** an Assignments screen, and choosing a different assignment for a Doc that already has
  one (for example, the same prompt reused as a separate assignment later in the year).
- **Not built:** Escape to undo an unsaved rename. FORM-07's "Escape cancels" is written for forms with a
  Cancel button; this field has none. Noting it in case the verifier reads FORM-07 as covering it.
- **Not handled:** an existing assignment whose id fails `checkAssignmentId()` (only possible from a
  hand-edited backup). The backup check validates student ids, not assignment ids. The core will refuse
  that id at stamping time.
- **Convention set:** the first delegated `focusout` listener in `shell.js`, for validate-on-blur
  (FORM-08). Later fields can route through it.
- **Convention set:** in `keydown`, Enter-to-submit now skips a button with `.hidden`, so a field whose
  submit button is conditionally shown can share the table.
- **Test changes outside my own file, needed because the screen changed:**
  - `print-prompt.test.mjs`'s "no input of any kind on the Print screen" now asserts exactly one input,
    `#printAssignTitle`, after the prompt step, with no textarea and no link wording in the step. WO-3.6's
    rule (no box to paste a link into) still holds.
  - Its import list gains `./print-assignment.js`.
  - `print-tabs.test.mjs`'s note regex now reads "the students, then printing."
- **Line endings:** my first scripted edits turned six files into CRLF. I put them back to LF (`git
  ls-files --eol` shows `w/lf` for all of them) before the test run reported above.

## Draft CHANGELOG entry (under `## [Unreleased]`)

```
### Added
- **The assignment** on the Print screen (WO-3.8). After the Doc's tab: if the year already has an
  assignment for the chosen Doc, it is reused, id and all, and the screen says which classes it was
  printed for; its title can be changed with Rename, one save, which renames it everywhere. Otherwise a
  new assignment is proposed, titled from the Doc's name and editable, and held in the page: nothing is
  saved until printing is confirmed (WO-3.12), so a Doc picked and abandoned leaves nothing. Two classes
  choosing the same new Doc share one assignment. Ids are `a_` and 10 characters, 12 bytes, checked
  against the core's assignment rule. `app/shell/assignments.js`, `app/shell/print-assignment.js`;
  Rename is disabled in a read-only window. Service worker cache v37.
```
