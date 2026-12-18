**PASS**

Every Acceptance line checks out, the mechanical pass is clean, and no line needs a hand check. One limit: printing does not exist yet. A real confirmed print, with the new assignment written in the same save as the print record, can only be shown once WO-3.12 exists. The checks for that are carried forward below; they do not hold this one back.

## Acceptance

1. **✅ Printing the same Doc for a second class reuses the first class's assignment id.**
   - **The test:** `tools/tests/assignments.test.mjs:342-351` runs over a real `createStore()`. Sample Block B gets a proposal. A stand-in for WO-3.12's save (`store.update` → `addAssignment`) writes it, and `rev` goes up by one. Then Sample Block A picks the same Doc and gets the same id, with `isNew: false` and `record: null`.
   - **After a reload:** `:353-364` shows the sample year's own Doc giving `a_sample01` in both classes.
   - **Within one session, before anything is saved:** `:304-310` shows two classes sharing one proposal.
   - **The lookup:** `app/shell/print-assignment.js:88-103` (`findByDocId` first, a proposal only if there is none).
   - **What remains:** the confirmed print itself belongs to WO-3.12, which has to call `addAssignment(d, chosenAssignment().record)` inside its own `store.update()`.
2. **✅ A new assignment's title defaults to the Doc's name and can be edited before printing.**
   - **The test:** `assignments.test.mjs:259-302`.
   - **In the browser:** I served the app (v37 cache took over after one reload) and handed `print.showPromptPick()` a Picker-shaped answer, `{ id: 'fakeVerifierDoc01', name: '  Verifier Test Prompt ' }`.
     - The step appeared and the field held `Verifier Test Prompt` (trimmed).
     - Typing "Edited by verifier" in the real field changed `chosenAssignment().assignment.title` and kept id `a_3mz3ysybfa`.
     - Emptying the field and tabbing away showed the red field and "✕ An assignment needs a title. Type one before printing.", with `[invalid]` in the accessibility tree.
     - Enter in the field while it was empty did nothing, because Rename is hidden for a new assignment.
   - **The Doc's name from a real Picker:** it is the same `out.doc.name` that WO-3.6 already showed on the live site.
3. **✅ Picking a Doc and leaving the screen writes nothing (`rev` unchanged).**
   - **The test:** `assignments.test.mjs:312-324` compares the open document, `rev`, the stored record and the count of writes before and after.
   - **In the browser:** `rev` stayed at 17 and `assignments.length` at 0 through the pick, the edits, the empty title, Enter, and going to Roster and back to Print.
   - **The code:** `print-assignment.js` has no `update`, `addAssignment` or storage call. The test at `:421-427` enforces that.
4. **✅ Assignment ids are 12 bytes and pass `ids.js`'s assignment rule.**
   - `assignments.test.mjs:189-205` draws 1,000 ids: each matches `/^a_[0-9a-z]{10}$/`, is 12 bytes, passes `checkAssignmentId()`, and none repeats. An id that would fail the rule throws.
   - The check is in `app/shell/assignments.js:92-94`. The id I saw in the browser, `a_3mz3ysybfa`, fits.
5. **✅ `node tools/test.mjs` passes.** I ran it myself (output below).

## Mechanical pass

- **`node tools/test.mjs`:** every file `ok` (`assignments.test.mjs`, `print-prompt`, `print-tabs`, `sw`, among others), then "all passed", exit 0. No SKIP lines.
- **Conformance** (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`): "0 violations · 1 warning" (the old `mockups/interface.html:96 [SHAPE-01]`), then "PASS — 0 violations across 1 app".
- **`git status --short`:**
  - Changed: `TESTING.md`, `app/index.html`, `app/shell/{edit-strip,print,shell,shell.css}`, `app/sw.js`, `plans/work-orders/phase-3-print.md` (only the Status line, set to AWAITING VERDICT; the implementer says it was already changed before they started), and `tools/tests/print-{prompt,tabs}.test.mjs`.
  - New: `.claude/dispatch/WO-3.8-{brief,result}.md`, `app/shell/assignments.js`, `app/shell/print-assignment.js`, `tools/tests/assignments.test.mjs`.
- **`git log -1`:** `afd2ada WO-3.7: done…`, the brief's starting commit. Nothing was committed or pushed.
- **No boxes ticked:** the Acceptance boxes in the phase file and in TESTING.md are all `[ ]`.
- **Standing sweep:**
  - No dependency manifest, `node_modules` or `.env`.
  - No `prefers-color-scheme`, `data-theme` or CSS custom property.
  - No `localStorage` or address use in the new files.
  - Nothing under `app/core/` changed. `assignments.js` imports only `../core/logic/ids.js`, which is shell → core, the allowed direction.
  - No new URL.
  - The test data is the fictional `data/samples` year and made-up Doc ids.
- **Browser console:** 0 errors. The one warning is the existing `apple-mobile-web-app-capable` deprecation.
- **Server:** I started it and stopped it myself.

## Boundaries

- **Out of scope respected:**
  - No WO-3.12 confirm or print record was built.
  - No new assignment is written when a Doc is picked or a title is typed.
  - Rename of an assignment the year already has is a write. It is in scope ("its title editable, which renames it everywhere"), sits on `WRITE_CONTROLS` (`edit-strip.js:44`), and the read-only guard runs before it in `shell.js` (asserted at `assignments.test.mjs:443`).
- **The reasoning survived:** the core is still handed `{ id, title }` and creates nothing. A proposal is shared per Doc, not per class, which serves "one essay, not two" (the make-up list and `(2)`).
- **Changes to older tests:** WO-3.6's "no input" check now allows exactly one input, `#printAssignTitle`, and adds a "no link wording" check. WO-3.6's rule (no box to paste a link into) still holds.

**A note, not a finding:** with the title empty, the hint and the error show together. FORM-01 says "hint *or* error", but the existing roster and new-class fields already do the same, so this is the app's existing pattern and not something WO-3.8 introduced.

## Where the test data could hide a bug

- **Reuse across classes:** the reuse test would prove nothing if the year held just one assignment, or one class that had already printed. The test makes a fresh Doc, writes it, then switches class. The unit test `:160-169` looks a Doc up in a two-assignment year, so the lookup has more than one Doc to choose from.
- **The Doc renamed in Drive:** a bug that took the title from the Doc's current name instead of the saved assignment would not show if the two matched. `:356-359` hands a Doc renamed in Drive ("Renamed in Drive since") and checks that the saved title "Sample essay" wins. The test data breaks that assumption.
- **Not covered:** two years open in one session. Proposals are keyed by the year's `docId`, so this reads as safe, but no test exercises it.

## Carry into WO-3.12's brief

1. Call `addAssignment(d, chosenAssignment().record, now)` inside the same `store.update()` as the print record, and only when `isNew` is true.
2. Decide what `unsavedRename: true` does at confirm. Today the print uses the saved title.
3. Prove "a second class's confirmed print reuses the first's id" end to end.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-3-print.md`
- `c:\dev\portfolios\.claude\dispatch\WO-3.8-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-3.8-result.md`
- `c:\dev\portfolios\app\shell\assignments.js`
- `c:\dev\portfolios\app\shell\print-assignment.js`
- `c:\dev\portfolios\app\shell\print.js` (diff)
- `c:\dev\portfolios\app\shell\shell.js` (diff)
- `c:\dev\portfolios\app\shell\edit-strip.js` (diff)
- `c:\dev\portfolios\app\shell\shell.css` (diff)
- `c:\dev\portfolios\app\index.html` (diff)
- `c:\dev\portfolios\app\sw.js` (diff)
- `c:\dev\portfolios\tools\tests\assignments.test.mjs`
- `c:\dev\portfolios\tools\tests\print-prompt.test.mjs` (diff)
- `c:\dev\portfolios\tools\tests\print-tabs.test.mjs` (diff)
- `c:\dev\portfolios\TESTING.md` § WO-3.8
- `c:\dev\portfolios\docs\data-model.md` (prints and assignments shape)
- `c:\dev\portfolios\design\RULES.md` FORM-01 to FORM-04
- `c:\dev\portfolios\plans\work-orders\run-order.md`

## What comes next

Row 20 of `plans/work-orders/run-order.md`: **WO-3.9, Export the chosen tab, kept as the snapshot** (M). Its one dependency, WO-3.7, is ✅ DONE (2026-12-17), so it is ready to start. WO-3.12 (row 23) still needs WO-3.10, WO-3.11 and WO-4.1. I have not dispatched anything.
