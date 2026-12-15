**PASS**

WO-3.2 passes. All five Acceptance lines are verified, the tests and conformance check are clean, and nothing needs a person to check it.

## Acceptance (from `c:\dev\portfolios\plans\work-orders\phase-3-print.md`, lines 144–149)

- ✅ **`loadPdfLibs()` returns all five, and a second call does not load anything again.**
  - **The code:** `c:\dev\portfolios\app\shell\libs.js:165-168` keeps one promise and drops it only if the load fails. `handOver()` at :93-103 checks the shape of each of the five parts and returns them as one frozen object.
  - **In Node:** `libs.test.mjs` passed. It counts loads on a fake page: 3 scripts, 2 fetches and 1 import on the first call, and no change on the second call or on two concurrent calls.
  - **In the browser (Playwright, run by me):** `/spike/pdf-check/` reached `data-state="pass"` with all 9 checks ok. The `load` check fetched 6 `/vendor/` files: pdf-lib, jsQR, fontkit, pdf.min.mjs, Regular and Bold.
    - `once` reported "same object: true; 6 then 6".
    - After I clicked "Run again", `/vendor/` resource entries stayed at 6 then 6, and `document.scripts.length` stayed at 4 then 4.
    - Globals: PDFLib and fontkit are objects, and jsQR is a function.
- ✅ **Opening Roster or Assignments loads no PDF library.** In Playwright on `http://localhost:5178/`, with the service worker controlling the page, I opened:
  - Sample Block P, then Roster
  - Assignments
  - All classes with Assignments

  The page's resource timing listed no `/vendor/` entries and no `/shell/libs.js` (29 entries, all shell, core or icons). PDFLib, fontkit, jsQR and pdfjsLib were all `undefined`, and the only script was `shell/shell.js`. Static guard: `libs.test.mjs` IMPORTERS is `['spike/pdf-check/pdf-check.js']` only.
- ✅ **The Node loader works with no `package.json` or `node_modules`, and `node tools/test.mjs` passes.**
  - `c:\dev\portfolios\tools\tests\lib\vendored.mjs` loads pdf-lib, fontkit and jsQR from `app/vendor/` with `createRequire`, and reads the fonts as bytes, through the same `handOver()`.
  - `vendored.test.mjs` passed: no manifests, fontkit reads Noto Sans Regular and Bold, and jsQR returns null on a blank image.
  - A `find` for package.json, node_modules, lockfiles and deno.json returned nothing.
  - The runner prints `ok no dependency manifest outside .git/ (ARCH-10)` and `all passed`.
- ✅ **`/spike/pdf-check/` loads on localhost and redirects to `/` on the live site.**
  - On localhost it loaded and passed, with 0 console errors and one warning, the `apple-mobile-web-app-capable` deprecation that already appeared before this work.
  - `redirects.test.mjs` passed, including a new check that lists every folder in `app/spike/` (pdf-check among them) and confirms `/spike/*` sends it to `/`.
  - The Acceptance line names that test as the evidence. The redirect itself will only show on the live site after a deploy, as WO-1.17 already says.
- ✅ **The conformance check shows no new violation:** `0 violations · 1 warning`. The warning is the existing `mockups/interface.html:96 [SHAPE-01]`, and the result was `PASS`.

## Mechanical pass

- **`node tools/test.mjs`:** all 30 lines `ok` (check-core: 3 files under app/core/; manifest check; 28 test files including the new libs and vendored tests), `all passed`, EXIT=0.
- **Conformance:** `9 files checked, 1 excluded by --skip`, `0 violations · 1 warning`, `PASS`, EXIT=0.
- **`git status --short`:**
  - 13 files modified: TESTING.md, _redirects, core/pdf/README.md, shell/README.md, sw.js, libraries.md, phase-3-print.md, serve.mjs, test.mjs, and the addresses, headers, qr-encode and redirects tests.
  - Untracked: the brief and result, libs.js, `spike/pdf-check/`, `tools/tests/lib/`, and the libs and vendored tests.
  - My Playwright logs went to `.playwright-mcp/`, which `.gitignore:22` already excludes.
- **`git log -1`:** `213e365`, the commit the brief started from. Nothing was committed or pushed.
- **Standing sweep:**
  - In the new files: no `prefers-color-scheme`, `data-theme`, CSS custom property, `localStorage` or `sessionStorage`.
  - Nothing in `app/core/` imports from outside it, and no manifest anywhere.
  - No student data: the check page uses none, and the Roster run used the existing fictional classes.
  - Addresses: every new address is a constant `vendor/` path, each listed in `addresses.test.mjs` with a reason. No `.env` was touched.
- **Server:** I started `node tools/serve.mjs` and stopped it (PID 7012).

## Boundaries

- **Out of scope honoured:** the check page only proves each library arrived. No stamp, render or decode; `PDFDocument.create` is only checked to be a function.
- **Additions are within the deliverables:** the `.workerSrc =` sink pattern in `addresses.test.mjs` (with the existing `spike/csp/csp.js` line now listed), `/spike/pdf-check/` added to `headers.test.mjs` PATHS, and the folder check in `redirects.test.mjs` all serve "updated for whatever they ask about the new loads".
- **`sw.test.mjs`** is unchanged and passes; nothing new in it needed updating.
- **Ticks:**
  - The phase file's Acceptance boxes are still unticked. Its Status reads "AWAITING VERDICT", which is the orchestrator's change.
  - TESTING.md § WO-3.2 has [x] on lines the brief allowed ticking "by command", each with evidence I reproduced.
  - There are no 👤 lines.
- **Why it exists is kept:** importing `libs.js` loads nothing, only listed files may import it, and Roster and Assignments loaded nothing.
- **Offline cache:** the implementer kept the vendored files on SHELL and added only `shell/libs.js`, bumping the cache to v18 (`app/sw.js`). That matches the deliverable's "if the screens must work offline", and the reason is given in sw.js and the result.
- **One thing to tell the owner:** because the files are on SHELL, the service worker downloads all seven at install. In DevTools' network panel those requests are marked with a gear, as the worker's own, not the page's. The page itself loads none of them on Roster or Assignments.

## Fixture assumption

- **The "once" check in the browser:** a bug that inserted the scripts again could hide in Chrome's memory cache, which creates no resource timing entry. I closed that gap by counting `document.scripts` (4 then 4), and the Node test counts insertions directly.
- **"Roster loads nothing":** this would be invisible if Roster were opened on an empty roster that renders no code. The run used a class with students (Sample Block P).
- **Not covered by any fixture:** no Print or File screen exists yet, so whether it actually calls `loadPdfLibs()` is untested. WO-3.6 onward must add each screen to IMPORTERS in `libs.test.mjs`.

## Files inspected

- c:\dev\portfolios\app\shell\libs.js
- c:\dev\portfolios\app\spike\pdf-check\index.html
- c:\dev\portfolios\app\spike\pdf-check\pdf-check.js
- c:\dev\portfolios\tools\tests\lib\vendored.mjs
- c:\dev\portfolios\tools\tests\libs.test.mjs
- c:\dev\portfolios\tools\tests\vendored.test.mjs
- Diffs of:
  - c:\dev\portfolios\app\sw.js
  - c:\dev\portfolios\app\_redirects
  - c:\dev\portfolios\docs\libraries.md
  - c:\dev\portfolios\tools\tests\addresses.test.mjs
  - c:\dev\portfolios\tools\tests\redirects.test.mjs
  - c:\dev\portfolios\tools\tests\headers.test.mjs
  - c:\dev\portfolios\tools\tests\qr-encode.test.mjs
  - c:\dev\portfolios\tools\test.mjs
  - c:\dev\portfolios\tools\serve.mjs
  - both READMEs
  - c:\dev\portfolios\plans\work-orders\phase-3-print.md
- c:\dev\portfolios\TESTING.md § WO-3.2
- c:\dev\portfolios\.claude\dispatch\WO-3.2-brief.md and WO-3.2-result.md

## What comes next

Row 3 of `c:\dev\portfolios\plans\work-orders\run-order.md` is **WO-3.3 Stamp page 1** (M, 🚩). It depends only on WO-3.2, so it can be dispatched once the owner accepts this verdict and WO-3.2 is marked done. One small doc gap: the Layout table in `c:\dev\portfolios\CLAUDE.md` does not mention `/spike/pdf-check/`. The implementer flagged it as a one-line update for the orchestrator; it is not part of this work order.
