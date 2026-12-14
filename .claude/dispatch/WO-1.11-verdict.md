**PASS**

All five Acceptance lines for WO-1.11 check out: through the Node tests, the code, and my own run in headless Chrome. Both automated checks are clean and no line needs a person. Three small extras the work order didn't ask for need your yes or no (under Boundaries). I couldn't use the Playwright browser because another session had it open, so I drove a fresh headless Chrome myself with a script in my scratchpad.

## Acceptance

1. **Fixture pair: an added, a removed and a renamed student are each shown before saving, and handled as above after.** ✅
   - **Before saving**, with `roster-reimport-before.csv` imported and then `roster-reimport-after.csv` chosen, the dialog showed:
     - the summary line: "This file updates Sample Block R (4 rows)…";
     - the card line: "2 unchanged, 1 new, 1 name change, 1 taken off the roster. No id changes.";
     - "＋ New to the year (1): Castellano, Wren · RB2026E";
     - "✎ Name changes (1): Lindqvist, Rosa → Lindqvist-Hale, Rosa · RB2026C";
     - "⚠ Not in this file, so taken off the Sample Block R roster (1): Marchetti, Felix · RB2026B";
     - a badge on each preview row, and the button "Update Sample Block R".
   - **Cancel** left the roster as it was (Marchetti still on it, Lindqvist unchanged).
   - **After saving**, the status line read "✓ Updated Sample Block R …: 1 added, 1 name changed and 1 taken off the roster and kept in the year. No id changed." The roster showed Okonkwo, Lindqvist-Hale, Achebe, Castellano.
   - Choosing the same file again showed "Nothing to change", with the button disabled.
   - In code: `app/shell/roster-reconcile.js:75-127` makes the plan, `:145-202` applies it.
2. **A removed student stays in `students` with their id and folder, off the class roster.** ✅
   - `tools/tests/roster-reconcile.test.mjs:182-185` checks that RB2026B's record is the same as before, with `folderId:'fakeFolderIdForReimportFM02'`, and on no roster.
   - `applyReconcile` only filters `cls.roster` (`roster-reconcile.js:191-199`) and never deletes from `doc.students`.
3. **No existing student's id changes on any re-import.** ✅
   - `applyReconcile` never assigns `s.id` or `s.idFrom` to a student it matched (`:174-188`).
   - The test (`roster-reconcile.test.mjs:203-228`) re-imports over random codes plus one id hand-edited through WO-1.10 to `HAND01`. Every id and `idFrom` survives, `HAND01` stays `manual`, and a second identical import draws no random code.
4. **A no-id-column re-import over a class with generated ids does not mint a second set.** ✅
   - **Test:** wraps `getRandomValues` and counts **0** calls (`:89-92`).
   - **Code:** `roster-csv.js` refuses it as `reimport_no_id_column`, and `codesToMake` leaves out existing classes unless they have no students (`canMint`).
   - **In the browser:**
     - `roster-block-c-no-ids.csv` imported as Block C made 5 codes.
     - The same file typed as `block c` was refused ("…has no id column, so its 5 rows for it cannot be matched…").
     - Each row was badged "✕ No id", the button read "Update Block C" and was disabled, and the "what changes" card was hidden.
5. **A file with `Period 1` and `period 1` makes one class, and a re-import naming either finds it.** ✅
   - **In the browser:**
     - `roster-class-name-case.csv` gave "This file makes 1 class: Period 1 (3 students)".
     - `roster-name-only.csv` with `PERIOD 1` typed gave "This file updates Period 1". It was then refused for having no ids, as intended.
     - The class tabs read "All classes / Sample Block R / Block C / Period 1".
   - **In code:** the one rule is `app/shell/class-name.js:27-43`. Its only callers are `roster-csv.js:415, 419, 423, 555, 571, 576, 597`.
   - **Search of `app/`:** no other place compares or groups class names. `classKey` is gone, and `tools/tests/class-name.test.mjs` fails if a second copy appears.

The name-matching decision (refused, not offered row by row) is written down as a dated paragraph inside the work order, `plans/work-orders/phase-1-shell-store-roster.md:477-484`. Per `git diff`, the only other change in that file is the Status line, now `🔍 AWAITING VERDICT — 2026-12-14` (the pipeline's wording). No Acceptance box is ticked, there or in TESTING.md. The one 👤 line (the iPad step) is unticked.

## Automated checks

- `node tools/test.mjs` printed `all passed` and exited 0. That covers the seam check (1 file under `app/core/`), the no-dependency-manifest check (ARCH-10), and all 16 test files, including `class-name.test.mjs` and `roster-reconcile.test.mjs`.
- The style-book conformance check printed `PASS — 0 violations across 1 app`. Its 1 warning, `mockups/interface.html:96 [SHAPE-01]`, was there before this work order.
- `git status --short` shows 9 files changed and 9 new, all in scope: `.claude/dispatch/` brief and result, `class-name.js`, `roster-reconcile.js`, three sample CSVs, two tests. There is no `.env`.
- `git log -1` is `9eaf222 WO-1.10…`, the commit the brief started from, so nothing was committed or pushed.
- **Standing sweep:** clean on every point.
  - No `package.json` or lockfile, no `prefers-color-scheme`, `data-theme` or CSS custom property.
  - `localStorage` is used only in `prefs.js`.
  - No `fetch`, address or navigation in the new files, and no student data in any address.
  - The fixtures are fictional.
  - `sw.js` is bumped to `portfolios-shell-v8`, with both new files added to the precache list.
- **Browser console:** only the deprecation warning about the `apple-mobile-web-app-capable` meta tag, which predates this work order. No Content Security Policy errors, no exceptions.
- **Server:** port 5178 was already being served by a process I didn't start (my `node tools/serve.mjs` failed with EADDRINUSE). I used that server and left it running. Probably the implementer's.

## Fixture assumption

- **The re-import fixture pair holds up.** For a bug to hide, the removed student would need no folder, or every id would need to be kept. The pair breaks both: the removed student (RB2026B) has a folder, and the after-file adds a new id.
- **The renamed student has no folder.** So a folder change at the same time as a rename isn't exercised. That is minor.
- **The no-id test keeps the class name the same apart from case. This is the gap that matters.**
  - If the teacher's no-id file renames the class (say "Block C" becomes "Block C S2"), it is a new class.
  - Every row then gets a fresh code, a second set of ids for children whose sheets are already printed. That is rubricPrint §21's failure by another route.
  - This is the expected result of "match on ids only, never names", and the work order's Acceptance line ("over a class") doesn't cover it. No fixture tests it; it's worth knowing before WO-1.13.
- **`canMint` is `roster.length === 0`.** A CSV can't empty a roster, so this is safe today. WO-1.13's empty classes are the first place it comes into play.

## Boundaries (the work order has no Out of scope paragraph)

Three extras no Acceptance line covers, for you to keep or strike:

- **Re-import also updates an existing student's folder** when the file gives a different one, and drops `folderName` (`roster-reconcile.js:92-93, 180-185`). It is shown before saving ("✎ Folders the file sets"), but the work order only mentions name changes.
- **`class_archived` refusal:** a file can't be brought into an archived class.
- **Stale-plan guard in `commitImport`** (`roster.js` `changeKey`): if the year changed while the dialog was open, nothing is saved and the dialog is redrawn.

These are consequences the work order forces rather than additions: the `joins` status (a student in the year joining this class), and `class_name_twice` (a year made under the old WO-1.9 bug holding two "Period 1"s).

**Nothing undoes the work order's reasoning.** No student is ever deleted, and missing students are named before saving.

**Found, outside this work order:**

- `id="rosterIdTitle"` is used twice in `app/index.html` (`:385` and `:425`). That came from WO-1.10, but it breaks the Edit-id dialog's heading and its `aria-labelledby`.
- WO-1.9's `id_not_encodable` message says "leave the cell empty for a new code". On a re-import into a class with students, an empty cell is now refused, so the message is wrong there.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md`
- `c:\dev\portfolios\.claude\dispatch\WO-1.11-brief.md` and `c:\dev\portfolios\.claude\dispatch\WO-1.11-result.md`
- `c:\dev\portfolios\app\shell\class-name.js`, `c:\dev\portfolios\app\shell\roster-reconcile.js`, `c:\dev\portfolios\app\shell\roster-csv.js`, `c:\dev\portfolios\app\shell\roster.js`, `c:\dev\portfolios\app\shell\store.js`
- `c:\dev\portfolios\app\index.html`, `c:\dev\portfolios\app\shell\shell.css`, `c:\dev\portfolios\app\sw.js`
- `c:\dev\portfolios\tools\tests\roster-reconcile.test.mjs`, `c:\dev\portfolios\tools\tests\roster-csv.test.mjs`
- `c:\dev\portfolios\data\samples\roster-reimport-before.csv`, `c:\dev\portfolios\data\samples\roster-reimport-after.csv`, `c:\dev\portfolios\data\samples\roster-class-name-case.csv`, `c:\dev\portfolios\data\samples\README.md`
- `c:\dev\portfolios\TESTING.md`
- Browser script: `C:\Users\wtoomey\AppData\Local\Temp\claude\s\407179563542\scratchpad\cdp\drive.mjs`

## What comes next

Next in the running order is **WO-1.12, Import from a Planbook year backup**. It depends only on WO-1.11, so it is unblocked once you accept this verdict and mark WO-1.11 done. The reconcile it needs is a reusable function, `planReconcile` / `applyReconcile`, which already takes `idFrom: 'planbook'`. WO-1.13 also depends only on WO-1.11 and comes after WO-1.12; both are candidates to defer at the Dec 23 review.
