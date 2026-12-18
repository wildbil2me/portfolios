**Verdict: PASS WITH MANUAL CHECKS**

Nothing failed. Three Acceptance lines need real Google Drive, so the owner has to run them. Before WO-3.12 there are also four boundary findings for the owner to decide on (listed below). None of them fails an Acceptance line.

## Acceptance (WO-3.9, read fresh from `plans/work-orders/phase-3-print.md:382-438`)

1. **🙋 A non-first tab exports to a PDF of exactly that tab, on the live site.**
   - Checked from here:
     - `app/_headers:151` `connect-src` allows `www.googleapis.com` and `docs.googleapis.com`. Route D passed live under this policy (`docs/spike-tab-export.md:82-87`).
     - The call order is in the code at `app/google/export-tab.js:220-299`: sweep, copy (tagged), tabs, trim, export, then delete in a `finally`.
     - `export-tab.test.mjs` printed `ok  a non-first tab: copy (tagged)… the PDF is exactly that tab`.
   - Still physical: Google's real copy, trim and export, and a person opening the PDF.
2. **🙋 No copy is left in Drive, and the leftover from a mid-export close is swept.**
   - Checked from here:
     - The sweep is at `export-tab.js:203-218`, and it runs first at `:231`.
     - The delete in the `finally` is at `:239-245`.
     - The tests printed `ok  the page closed mid-export … the next export deletes the leftover copy first`, `ok  a refusal after the copy …`, and `ok  files.delete is called only on the copy this export made and on files carrying the pfTemp tag`.
   - Still physical: real Drive. That means a Slow 3G close after `copy?fields=id`, then a Drive search.
3. **✅ A body that is not a PDF is refused as `export_not_pdf`.**
   - `tools/tests/export-tab.test.mjs:303-310`: the export step answers 200 `text/html`, and the result is `{ok:false, reason:'export_not_pdf', step:'export', copyDeleted:true}` with no bytes.
   - The check itself is `startsPdf()` at `export-tab.js:129-132`, used at `:183`.
4. **🙋 The snapshot is in the "Portfolios — print snapshots" folder, and `get` returns the same SHA-256.**
   - The work order doesn't mark this line 🙋, but only real Drive can prove it.
   - Checked from here:
     - `app/google/snapshots.js` finds the folder by its tag only (`:48-49`, `:71-85`) and uploads into it as `parents` (`:90`).
     - `get` hashes the returned bytes again (`:129`).
     - The tests printed `ok  put: the folder is made on first use… get returns the same bytes` and `ok  the folder is found by its tag, never its name`.
   - Still physical: the file actually sitting in that Drive folder, and a real `alt=media` read.
   - The implementer correctly left this unticked in TESTING.md.
5. **✅ The token is only ever in the `Authorization` header, and no address carries a name or id.**
   - `app/google/request.js:46` is the only place the token is used.
   - `tools/tests/addresses.test.mjs` has a new SINKS entry for `google/request.js`, listing all eleven address shapes.
   - `export-tab.test.mjs:551-567` checks every logged request for a Bearer header, no token or key in the address, a match against the allowed shapes, and no name. All printed `ok`.
   - My grep of `app/google/*.js` found only the three constant API bases.
6. **✅ `node tools/test.mjs` passes.**
   - I ran it: 49 `ok` lines and "all passed", exit 0.

## Mechanical pass

- **`node tools/test.mjs`:** `ok check-core.mjs: 11 file(s) under app/core/`, then `ok no dependency manifest outside .git/ (ARCH-10)`, then 47 test files all `ok` (including `export-tab.test.mjs`, `print-export.test.mjs`, `addresses`, `headers`, `sw`, `libs`). It ended "all passed", EXIT=0.
  - Run directly, `export-tab.test.mjs` printed 26 `ok` and `print-export.test.mjs` printed 20 `ok`.
- **Conformance:** "0 violations · 1 warning". The warning is the old `mockups/interface.html:96 [SHAPE-01]`. It printed "PASS", EXIT=0.
- **`git status --short`:** 14 tracked files modified and 8 untracked, exactly the set the result lists plus the brief and the result. `git log -1` is `e4ebcbf`, the brief's starting commit, so nothing was committed or pushed.
- **Standing sweep** (grep over the new and changed app files):
  - No `prefers-color-scheme`, `data-theme` or CSS custom property.
  - No storage use: the only `localStorage` hits are comments.
  - No manifest or lockfile, and no `.env` touched.
  - No changes under `data/`.
  - The core imports nothing new. The adapter (`app/google/export-tab.js:68`) imports `core/pdf/stamp.js` for `LETTER`, which is the allowed direction.
  - `sw.js` is at v38. Its SHELL list now has the four new files, and `core/pdf/stamp.js` and its imports were already on it (`sw.js:173`).
- **Browser:** I could not run a Playwright session.
  - The MCP browser profile was locked by another session ("Browser is already in use").
  - Port 5178 was already served by a process I did not start, so my `serve.mjs` exited with EADDRINUSE. I left that other server running.
  - Over HTTP, `/google/export-tab.js` and `/shell/print-export.js` both return 200, `sw.js` serves `portfolios-shell-v38`, and the CSP header is applied.
  - The implementer's own Chromium run is a claim I could not reproduce. The DOM and copy behaviour is covered by `print-export.test.mjs` only.

## Fixture assumptions

- **Snapshot dedupe.** `keptBySha` (`app/shell/print-export.js:62`, `:218-223`) skips uploading bytes it has already kept this session.
  - The test's stand-in builds its "PDF" with pdf-lib, so the same input gives the same bytes and the dedupe always fires.
  - A real Google export likely carries a creation date or document ID, so each re-export probably differs and every re-export uploads a new file.
  - The fixture hides this. Step 1 of the owner's run (choose a tab, re-pick the Doc, choose it again) and a look at the folder will show it.
- **`/Resources` answer.** The stand-in's pages are always `separate`. The `shared` cases are proven only on synthetic PDFs. Step 3 at the desk reads the real answer from `#printExport[data-resources]`.
- **Copy tab ids.** Most tests assume `files.copy` keeps the tab ids. A `copyNewIds` variant covers the other case by position. Real Docs behaviour is unproven either way, and the owner's run will show it.
- **Sweep.** The fixture has a single device. A copy that another device is still working on would be swept (the implementer flagged this), and no test can show it.

## Boundary findings for the owner (not ❌)

1. **The snapshot is uploaded on every successful export, not at print.**
   - `docs/DESIGN.md:270` says it is "kept as a snapshot at first print". With the dedupe caveat above, every tab chosen or Doc re-picked may leave a PDF in the teacher's snapshots folder.
   - This doesn't undo the work order's Why (a reprint is still exact), but it leaves files no print record points to.
   - Decide before WO-3.12 whether upload moves to the confirm step.
2. **Doc edits beyond what the work order allowed.** The work order allowed only § 2e and the roadmap box.
   - `docs/DESIGN.md` § Tabs and versions and § ~381 were rewritten for route D.
   - An "As built" note was added under `docs/core-contract.md` § 2d.
   - Both are accurate, and both go beyond the work order.
3. **The `plans/ROADMAP.md` box route was rewritten, not ticked.** The work order requests this; the implementer flagged that its standing rule says not to touch ROADMAP.md. It's the orchestrator's call.
4. **Unlisted additions:**
   - a Try again control (`data-print-export-retry`)
   - the `tab_not_found` refusal and its by-position fallback
   - a shared-drive 404 message

   All are tested and reasonable, but no Acceptance line covers them.

## Manual checklist (one sitting, laptop with Chrome, live site after deploy; TESTING.md § WO-3.9 "At the desk" steps 1–6)

- [ ] Steps 1–2: choose a non-first, two-page tab of a test multi-tab Letter Doc. The screen says "PDF ready: 2 pages". The snapshots folder holds a PDF that is exactly that tab. (Lines 1 and 4)
- [ ] Step 3: in the console, `document.getElementById('printExport').dataset.resources`. Record `shared`, `separate` or `one_page`.
- [ ] Step 4: searching Drive for "Portfolios export copy" and for the Doc's name finds no copy. (Line 2)
- [ ] Step 5: set Slow 3G, close the tab once `copy?fields=id` returns 200, and confirm one leftover is in Drive. Reopen and export again: the leftover is gone. (Line 2)
- [ ] Also: choose the same tab twice across a Doc re-pick, then count the PDFs in the snapshots folder (finding 1).

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-3-print.md`
- `c:\dev\portfolios\.claude\dispatch\WO-3.9-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-3.9-result.md`
- `c:\dev\portfolios\app\google\export-tab.js`
- `c:\dev\portfolios\app\google\request.js`
- `c:\dev\portfolios\app\google\snapshots.js`
- `c:\dev\portfolios\app\shell\print-export.js`
- diffs of `app\shell\print.js`, `app\shell\shell.js`, `app\shell\shell.css`, `app\index.html`, `app\sw.js`, `app\google\README.md`, `docs\DESIGN.md`, `docs\core-contract.md`, `plans\ROADMAP.md`, `TESTING.md`, `tools\tests\addresses.test.mjs`, `libs.test.mjs`, `print-prompt.test.mjs`
- `c:\dev\portfolios\tools\tests\export-tab.test.mjs` (selected checks)
- `c:\dev\portfolios\app\_headers:151`
- `c:\dev\portfolios\docs\spike-tab-export.md`

## What comes next

- WO-3.9 is not DONE until the owner runs the 🙋 lines.
- **Row 21, WO-3.10** (Warn when the stamp areas hold something) depends on WO-3.4 (✅) and WO-3.9 (awaiting the owner). It is blocked until WO-3.9 is marked done.
- **Row 22, WO-3.11** (Choose the students) depends on WO-3.5 (✅ 2026-12-15) and WO-2.7 (✅ 2026-12-17). Its dependencies are met, so it can be dispatched now if the owner chooses.
- **Row 23, WO-3.12** waits on WO-3.10 and WO-3.11.
