# WO-1.14 result: Corrections from the WO-1.10 and WO-1.11 verdicts

Implementer, 2026-12-14. Nothing committed or pushed. No box ticked anywhere, neither in the phase file nor in TESTING.md. I followed WO-1.11's precedent and left them for the verifier, with the evidence written beside each one. Status, ROADMAP and CHANGELOG are untouched. Note that `plans/work-orders/phase-1-shell-store-roster.md` was already modified (by the orchestrator) before I started, and I did not edit it.

## 1. Acceptance, line by line

**[ ] No `id` appears twice in `app/index.html`, and a Node test fails if one does.**
- What I did: the import dialog's Ids card is now `id="rosterImportIdTitle"` and `id="rosterImportIdSub"` (`app/index.html:385-386`). The Edit-id heading keeps `rosterIdTitle` (`:425`), and its `aria-labelledby` (`:423`) was already pointing at that id.
- The test: new `tools/tests/html-ids.test.mjs`. It reads every `id` attribute on every tag (double-quoted, single-quoted or bare), blanks out comments first, and fails on any repeat, naming each id and its lines.
- I saw it fail on the old file. I saved `git show HEAD:app/index.html` to the scratchpad and ran `node tools/tests/html-ids.test.mjs <that copy>` (the script takes an optional path). It printed `FAIL  no id appears twice in app/index.html — ids used more than once: "rosterIdTitle" on lines 385, 425` and four failures in all, exit 1. On the current file: `all passed`, exit 0.
- In headless Chrome, a count of every `[id]` in the live page found none repeated (`idsTwice: []`).

**[ ] Opening Edit id sets the Edit-id dialog's own heading ("Edit id", or "This id is on paper" for a locked student), and its `aria-labelledby` names that heading. The import dialog's Ids card is untouched by it.**
- In `app/shell/roster.js` I added `IMPORT_ID_TITLE_ID = 'rosterImportIdTitle'` and `IMPORT_ID_SUB_ID = 'rosterImportIdSub'` beside the other import constants (`:61-63`). The import preview now reads `$(IMPORT_ID_TITLE_ID)` and `$(IMPORT_ID_SUB_ID)`, where it used the literals `'rosterIdTitle'` and `'rosterIdSub'`. `ID_TITLE_ID = 'rosterIdTitle'` is unchanged and now names only the Edit-id `<h2>`. `openIdEdit` is unchanged: it was right all along and only the duplicate broke it.
- Every reader of either id:
  - `ID_TITLE_ID`, used in `openIdEdit`.
  - `aria-labelledby="rosterIdTitle"` in index.html.
  - `IMPORT_ID_TITLE_ID` and `IMPORT_ID_SUB_ID`, used in the import preview's Ids card.
  - grep finds no other reference in `app/`, `tools/` or `docs/`.
- Static evidence, from three further checks in `html-ids.test.mjs`. All three failed on the old file and pass now.
  - Every `role="dialog"` with an `aria-labelledby` names an element inside that dialog.
  - `ID_TITLE_ID` resolves to an `<h2>` inside `ID_MODAL_ID`, and that dialog has `aria-labelledby` set to it.
  - `IMPORT_ID_TITLE_ID` and `IMPORT_ID_SUB_ID` resolve to elements inside `MODAL_ID`.
  - A fourth check makes sure no literal `$('…')` in roster.js reads any of those three ids around its constant.
- Browser evidence, from headless Chrome over the DevTools protocol at http://localhost:5178 with a fresh profile. The script is `C:\Users\wtoomey\AppData\Local\Temp\claude\s\407179563542\scratchpad\cdp-wo114.mjs`.
  - I imported a fictional two-student class. The Ids card read "Ids from the “ID” column".
  - I pressed Edit id on a row. The `<h2>` read "Edit id", `aria-labelledby` resolved to that H2 inside `#rosterIdModal`, and Chrome's accessibility tree named the dialog "Edit id". The Ids card still read "Ids from the “ID” column".
  - I restored `data/samples/portfolios-2025-2026-id-edit-backup.json` through Settings and pressed Edit id on `W3XK8N`, which is on paper. The heading read "This id is on paper", it sits inside the Edit-id dialog, and the accessible name was "This id is on paper". The Ids card was unchanged.
- Not checked: a real screen reader. That is the 👤 step 3 in TESTING.md.

**[ ] An import with a bad id in a row for a class that has students is refused with a message that does not suggest leaving the cell empty. The same bad id in a row for a new class still offers it.**
- `app/shell/roster-csv.js`: the `id_not_encodable` loop moved from before the class grouping to just after the reconcile loop, so each row's group and `g.reconcile` exist when the message is written.
- One closure, `emptyCellMints(r)`, asks "would this row, with its id cell empty, get a new code?" The answer is `!g || !g.existing || !!(g.reconcile && g.reconcile.canMint)`, the expression that was inline in `codesToMake`. `codesToMake` now calls the same closure: `!r.id && emptyCellMints(r)`. The advice and the count therefore ask the planner one question, and the rule itself is still `planReconcile`'s `canMint` (`roster.length === 0`). I made no second copy of it.
- Wording where an empty cell would not mint: "…Fix the id in the spreadsheet. “<class>” is already in <year> and is matched on each student’s id, so an empty id cell there would be refused; Portfolios never changes an id to make it fit." Where it would mint, the message is the old wording unchanged.
- The test: `tools/tests/roster-csv.test.mjs`, the new check "a bad id offers "leave the cell empty" only where an empty cell would get a new code (WO-1.14)". It covers:
  - Sample Block A (has students): the refusal has no "leave the cell empty", it has the new wording, and nothing is saved (`assertUnchanged`).
  - That warning is true: the same row with an empty cell is refused `reimport_row_no_id` with `codesToMake` 0.
  - A new class (Block Z): the refusal offers "leave the cell empty for a new code", and an empty cell there gives `codesToMake` 1.
  - A class in the year with no students (`canMint` true): it also offers it.
  - One file with both kinds of row: each row gets its own wording.
- I ran this check against the old `roster-csv.js` (`git show HEAD:…`, swapped in temporarily, then restored). It failed with the old message. With the new code: `all passed`.
- In Chrome, I chose a file with `RL 2026` for the class just made and `OE|2026` for a new class. The red box showed both wordings, and the import button was disabled.

**[ ] `node tools/test.mjs` passes, and the conformance check shows no new violation.**
- `node tools/test.mjs` printed `all passed`, exit 0. That covers the seam check, the manifest check and 19 test files, including the new `html-ids.test.mjs`. `sw.test.mjs` passed with CACHE at v9.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed `0 violations · 1 warning` and `PASS — 0 violations across 1 app`, exit 0. The warning is the existing `mockups/interface.html:96 [SHAPE-01]`.
- The browser console during the run held only Chrome's existing `apple-mobile-web-app-capable` deprecation warning.

## 2. Files changed

- `app/index.html`: the Ids card's two ids renamed (lines 385-386).
- `app/shell/roster.js`: the `IMPORT_ID_TITLE_ID` and `IMPORT_ID_SUB_ID` constants, and the import preview reads them.
- `app/shell/roster-csv.js`: `emptyCellMints`, the moved and reworded `id_not_encodable` refusal, and `codesToMake` using it.
- `app/sw.js`: `CACHE` bumped from `portfolios-shell-v8` to `portfolios-shell-v9`, with a history note.
- `tools/tests/html-ids.test.mjs`: new.
- `tools/tests/roster-csv.test.mjs`: one new check.
- `TESTING.md`: `### WO-1.14 — Corrections from the WO-1.10 and WO-1.11 verdicts`, after WO-1.11's section.

No fixture was added. The browser CSVs were fictional and written only to the scratchpad.

## 3. Decisions the work order did not settle

- **I renamed the card's subtitle id too** (`rosterIdSub` to `rosterImportIdSub`). It was not a duplicate, but it sat in the Edit-id dialog's `rosterId*` namespace and was read by a literal. The card's two ids now move together, through constants.
- **Rows in a class refused for its name.** A row in a class refused as `class_name_twice` or `class_archived` (`g.existing` true, no reconcile) gets the "fix the id" wording. `codesToMake` already treated those rows as not minting, so the two agree. For an archived class with no students, the phrase "is matched on each student’s id" is loose, but the row is refused whatever its id cell holds, so the advice not to empty the cell is still true. I left it rather than add a third wording.
- **Order of refusals within one row.** Moving the loop means that, on the same row, `id_not_encodable` now comes after a class refusal or a `reimport_*` refusal. The sort by first row is stable, so refusals across rows are ordered as before. No existing test depended on the old order.
- **What the duplicate-id test covers.** It covers `app/index.html` only, as the work order says. The spike pages are left out.
- **Where the browser checks ran.** Port 5178 was already being served by a process I did not start (PID 13208). I confirmed it served the edited files (the new id and CACHE v9) and used it. I left it running.

## 4. Out of scope, declined, and conventions set

- **Declined: the other literal reads in roster.js.** There are 11 other literal `$('…')` reads (`rosterStatus`, `rosterPreview` and others). Converting them all to constants was tempting, and so was a test refusing every literal. I wrote that test first and it flagged them all, so I narrowed it to the three ids this work order concerns.
- **Declined: a broader reference check.** A test that every `aria-labelledby`, `aria-describedby` and `for` names an existing id would be a general idref check. I kept to `aria-labelledby` on dialogs.
- **Not touched:** WO-1.11's other verdict notes (the no-id file that renames a class, `canMint` and empty classes, the 800 ms save-delay loss), and `roster-id-edit.js`'s own `id_not_encodable` message.
- **Convention set:** `tools/tests/html-ids.test.mjs` takes an optional path argument (`node tools/tests/html-ids.test.mjs <file>`), so it can be pointed at an older copy to show it fails. `tools/test.mjs` runs it with no argument.

## 5. Draft CHANGELOG entry (under `## [Unreleased]`)

```
### Fixed
- The Edit-id dialog's heading now reads "Edit id" or "This id is on paper", and a screen reader names the
  dialog by it. The import dialog's Ids card had the same id, so the heading was written into the import
  dialog instead (WO-1.14).
- A refused id in a class list no longer suggests leaving the cell empty for a class that already has
  students, where an empty cell is refused too. It still offers it for a new class or an empty one
  (WO-1.14).

### Added
- `tools/tests/html-ids.test.mjs`: fails if any id appears twice in `app/index.html`, or a dialog's
  `aria-labelledby` names something outside it (WO-1.14).

### Changed
- Shell cache `portfolios-shell-v9` (WO-1.14).
```
