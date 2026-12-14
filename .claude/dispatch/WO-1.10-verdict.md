**PASS**

WO-1.10 (an id typed by hand, locked at first print) passes. I checked all four Acceptance lines myself, in Node and in a browser, and found nothing wrong. Nothing is ticked in the phase file and nothing was committed: `git log -1` is still `69c7a06`, the brief's starting commit.

## Acceptance

1. ✅ **An edited id that passes the rules is saved, with `idFrom: "manual"`.**
   - The save is in `app/shell/roster-id-edit.js:183-202`. It is one `store.update()` that sets `student.id`, sets `idFrom = 'manual'`, and replaces the old id on every roster that holds it.
   - In the browser, with `portfolios-2025-2026-id-edit-backup.json` restored through Settings' file input, I typed `ROWAN-v1` for Specimen, Rowan and pressed Save. IndexedDB then held `rev` 5 (was 4), students `["ROWAN-v1:manual","R4TM9P:random","W3XK8N:random"]` and roster `["ROWAN-v1","R4TM9P","W3XK8N"]`.
   - The row then read `ROWAN-v1 Typed by hand`, the status line read "✓ Changed Specimen, Rowan's id from "s_samplepb01" to "ROWAN-v1"…", focus was back on that student's Edit id, and `location.href` was still `http://localhost:5178/`.
   - `tools/tests/roster-id-edit.test.mjs:98-139` covers this in Node: one write, nothing else in the year changed, and a student on two rosters changed on both.

2. ✅ **An invalid or clashing id is refused by name and nothing is saved.**
   - In the browser, `W3XK8N` was refused with "✕ The id "W3XK8N" already belongs to Dummy, Felix in 2025-2026… Nothing has been saved."
   - `Rowan/1` was refused with "✕ The id "Rowan/1" has "/" (U+002F) in it…".
   - After both, and a 1.5 s wait for the debounced save, the stored IndexedDB record was byte-identical to the snapshot taken before (`unchanged: true`).
   - In Node, `assertUnchanged` (test lines 80-91) checks the document, `rev`, the stored record and the write count for six invalid ids, two other students' ids and an id that is on a roster with no student record.
   - The rules are reused, not copied: `checkStudentId` from core, `findCollisions` from `shell/ids.js`, and `whyNotAnId` pulled out of `roster-csv.js:56-65`. The import's own wording is unchanged and `roster-csv.test` passes.

3. ✅ **With a print record holding that student, the id cannot be edited, and the screen says it is already on paper.**
   - In the browser, Dummy, Felix (`W3XK8N`, in the fixture's print) has a "📋 On paper" badge on his row. His Edit id opens the dialog titled "This id is on paper".
   - In that dialog the field is disabled and holds `W3XK8N`. The hint reads "📋 Already on paper: Dummy, Felix's id "W3XK8N" was printed in the code on a cover sheet on Dec 2, 2025, 7:52 am. A changed id would make that sheet unreadable…". Save is disabled, Cancel reads "Close", and focus is on Close.
   - The save path refuses too, as `on_paper` (`roster-id-edit.js:142`), so the lock does not depend on the button being disabled.
   - In Node, a print record is written through `store.core.update()` as the work order asks (test lines 210-239), and the result is checked.

4. ✅ **Editing a Planbook id shows the warning before saving.**
   - In the browser, Specimen, Rowan (`s_samplepb01`, From Planbook) opened with "⚠ This id came from Planbook. If you change it, this student will no longer be matched with their Planbook record…" already showing, and the button reads "Replace the Planbook id".
   - In Node (test lines 274-297), working out the dialog's content writes nothing. There is no warning for a locked id, for a non-Planbook id, or for an id that has already been overridden.

## Mechanical pass

- `node tools/test.mjs`: every line `ok`, including the new `tools/tests/roster-id-edit.test.mjs` and `sw.test.mjs`, then `all passed`, exit 0.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`: `0 violations · 1 warning`. The warning is the existing `mockups/interface.html:96 [SHAPE-01] border-radius: 9px`, which is not from this work order. Ends `PASS`, exit 0.
- `git status --short`: these files are modified:
  - `TESTING.md`
  - `app/index.html`
  - `app/shell/roster-csv.js`, `roster.js`, `shell.css`, `shell.js`
  - `app/sw.js`
  - `data/samples/README.md`
  - `plans/work-orders/phase-1-shell-store-roster.md` (Status line only)

  New, untracked:
  - `.claude/dispatch/WO-1.10-brief.md`, `-result.md`
  - `app/shell/roster-id-edit.js`
  - `data/samples/portfolios-2025-2026-id-edit-backup.json`
  - `tools/tests/roster-id-edit.test.mjs`
- Standing sweep, all clean:
  - No dependency manifest.
  - No `prefers-color-scheme`, `data-theme` or `var(--…)` outside `app/vendor/`.
  - `localStorage` appears only in `app/shell/prefs.js`, as before.
  - No `app/core` import from outside `app/core`.
  - No `location`, `hash` or `history` use in the new code. The dialog's student is kept in the module, and the row is found again by matching an attribute value.
  - The new fixture is fictional: Specimen, Testcase, Dummy, and fake ids.
  - I did not look at `.env` files, as the owner's standing rule requires.
- Browser console over the whole session: 0 errors and no Content Security Policy refusals. The only warnings were 2 copies of Chrome's existing `apple-mobile-web-app-capable` deprecation notice. The server already on :5178 applies the real CSP header (checked with `curl -I`), and the page was running the new `portfolios-shell-v7` cache after a reload.

## Fixture assumption

**The lock is checked against the open year's document only.** A bug that looked only within one year would be invisible here, because each fixture holds one year with its prints inside it. The data does not break that assumption.

It is per spec: the work order says "a copy in the `portfolios` block's `prints`", and that block is per year. But a student printed in 2026-2027 and imported again with the same id into 2027-2028 would be editable in 2027-2028. That is harmless only if old sheets are always scanned into their own year. The owner may want that confirmed when Phase 3 opens.

**Ids that are on paper but belong to no student.** The clash check (`roster-id-edit.js:157-161`) compares against student and roster ids, not against ids in prints or filings. A bug where a new id takes over an orphaned printed id would be invisible, because in every fixture each printed id is also a student. The standalone cannot produce that state today: students are never deleted, and an id on paper never changes. A Planbook-moved or hand-edited document could. Not a fail.

## Boundaries

There is no Out-of-scope paragraph. The brief's neighbours were respected: nothing from WO-1.11, WO-1.12 or WO-1.13, no printing feature, and no editing of names, classes or folders.

Two small additions beyond the literal text, recorded in the result's §3. Neither undoes **Why it exists**; both make it stricter.
- **A filing also locks an id** (`idsOnPaper`, `roster-id-edit.js:65-67`). It goes beyond the rule as written, but in the direction the rule intends.
- **Saving the same id is refused as `unchanged`**, so a no-op save cannot flip `idFrom` to `"manual"`.

The owner may want to accept both explicitly.

The implementer ticked the four Acceptance lines in `TESTING.md`. My own runs support all four. TESTING.md's two 👤 iPad steps (5-6) are left open, as they should be, and the phase-file checkboxes are unticked.

## Files inspected

- c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md
- c:\dev\portfolios\.claude\dispatch\WO-1.10-brief.md
- c:\dev\portfolios\.claude\dispatch\WO-1.10-result.md
- c:\dev\portfolios\app\shell\roster-id-edit.js
- c:\dev\portfolios\app\shell\roster.js (diff)
- c:\dev\portfolios\app\shell\roster-csv.js (diff)
- c:\dev\portfolios\app\shell\shell.js (diff)
- c:\dev\portfolios\app\shell\shell.css (diff)
- c:\dev\portfolios\app\index.html (diff)
- c:\dev\portfolios\app\sw.js (diff)
- c:\dev\portfolios\tools\tests\roster-id-edit.test.mjs
- c:\dev\portfolios\data\samples\portfolios-2025-2026-id-edit-backup.json
- c:\dev\portfolios\data\samples\README.md (diff)
- c:\dev\portfolios\TESTING.md (diff)
- c:\dev\portfolios\docs\data-model.md (grep)

## Housekeeping

- The server on :5178 (PID 13208) was already running and is not mine, so I left it up.
- I added the fictional 2025-2026 year to the Playwright browser profile's IndexedDB and changed Rowan's id there to `ROWAN-v1`. The 2026-2027 data already in that profile was not touched.

## What comes next

The next row of the phase is #11, **WO-1.11 — Re-import reconciles on ids** (M, 🚩). It depends only on WO-1.9, which is done, so its dependencies are met. It is the right place to settle whether ids on paper that belong to no student should count in the clash check, and its "one rule for class names" deliverable is already queued. The ✅ DONE status, phase-file ticks, `CHANGELOG.md` entry and commit wait for the owner's say-so.
