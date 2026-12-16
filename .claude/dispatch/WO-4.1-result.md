# Result: WO-4.1, Field test on real paper (the part a machine can do)

Implementer, 2026-12-15. Nothing committed or pushed. Status, ROADMAP and CHANGELOG are untouched.

## 1. Acceptance lines

1. **[x] The check page reads a scanned PDF and reports hit rate, time and memory, with no name shown.**
   Built a "Read a scan" panel on `/spike/pdf-check/`. You can drop a PDF on `div#scanDrop` or choose it in `input#scanFile`. Every page goes through the core's `readCode()` and nothing else: no deep pass. There is one reused OffscreenCanvas, `page.cleanup()` runs on every page, and the document is destroyed at the end. `scan-report.js` adds the pages up.
   - **Shown per page:** the code or kind, the time, whether it read after Otsu or from the raw greys, and the box.
   - **Shown per run:** the hit rate against the build's 30 codes, misses by id, repeats, other codes, the total, mean and slowest time, memory, where the codes landed, and the page sizes.
   - **Memory sources:** `measureUserAgentSpecificMemory()` when Chrome allows it. Otherwise the report says why, and you type the Task Manager figure into an input. `performance.memory` is also shown, as a hint only.

   Verified in headless Chromium (Playwright, scratch script outside the repo) against `node tools/serve.mjs`. `#result` reached `state: pass` with no console errors, including two new checks:
   - `scan-read-class-30`: "30 of 30 covers read (100 %), from 60 scanned pages … 60 pages in 4.1 s; 67 ms a page on average … Names shown: none". Every cover was on its odd page.
   - `scan-read-synthetic`: the class of three, rasterised at 300 dpi to JPEG pages on grey paper, tilted 0.4°, with a pen stroke, a ruled page added, and P2X9HD's code inked over. It printed "2 of 3 … from 7 scanned pages … Missed: P2X9HD … Names shown: none".

   I then drove the panel itself:
   - Choosing the downloaded build through `#scanFile` gave "✓ Read 60 pages: 30 of 30 covers on the fast path." and 60 rows.
   - Typing 812 into `#scanTaskManager` updated the memory sentence and the JSON's `taskManagerMB`.
   - None of the tried names (Hương, Adeyemi, Żółć, Exampleton) was in `#scanPanel`'s text.
   - Dropping a text file gave "✕ That file could not be read as a PDF (InvalidPDFException …). Nothing was kept."; dropping two files was refused.

   In Node, `node tools/tests/scan-report.test.mjs` passed all 16 checks. They cover the hit-rate arithmetic, misses, repeats, `unexpected_code`/`unknown_format`/`unreadable_payload`, a not-ours QR keeping none of its text, every string in a report being a code, kind, assignment or page size, time, memory, position and sizes.

   **Caveats:**
   - Only generated and synthetic PDFs have been read. A real copier scan has not.
   - Headless Chromium has no `measureUserAgentSpecificMemory`. Real Chrome has it but refuses it here, because the page is not cross-origin isolated (`crossOriginIsolated` was false). So on the sitting, memory will come from the typed Task Manager figure.
   - `performance.memory` read 65 MB on every page. Chrome rounds and caches it, and I say so in the code comment and the template.

2. **[ ] 🙋 The owner's sitting …** Not done, and it cannot be until you are at the copier. I prepared `docs/field-test-TEMPLATE.md` and the step-by-step checklist in TESTING.md § WO-4.1.

3. **[ ] Hit rate recorded against 5 of 5, and § 8's verdict.** Not done: it needs the sitting's numbers. I added only a "Verdict: pending WO-4.1's sitting" paragraph to qr-spec.md § 8 and did not write a verdict.

4. **[x] No scan or sheet image is in the repo.**
   - `git status --short` shows only text files.
   - A `find` for `.pdf`, `.png`, `.jpg`, `.jpeg` and `.tif*` outside `.git/`, `app/` and `tools/tests/fixtures/` (ignored files included) found only `mockups/cover-sheets-mockup.pdf`. That is a generated mockup from the first commit (fef5adb), not a scan.
   - The synthetic scan is made in memory and never saved.
   - This must be re-run after the sitting; the TESTING checklist step 14 says so.

5. **[x] `node tools/test.mjs` passes.** Output: "check-core.mjs: 8 file(s) under app/core/", every file `ok` (including `scan-report.test.mjs`), `all passed`, exit 0 (checked with the output sent to a file and `$?`). The conformance check (`--skip design/`) gave `0 violations · 1 warning` (the old `mockups/interface.html:96 [SHAPE-01]`) and `PASS`.

## 2. Files changed

- `app/spike/pdf-check/scan-report.js` (new): pure report arithmetic, `scanReport()` and `summaryLines()`.
- `app/spike/pdf-check/pdf-check.js`: the scan reader `readScanPages()`, `measureMemory()`, the panel and drop handling, `synthScan()`, and the checks `scan-read-class-30` and `scan-read-synthetic`.
- `app/spike/pdf-check/index.html`: the "Read a scan" panel, and the header comment (what it is, ids for a script).
- `app/spike/spike.css`: `.scan-drop`, `.scan-file` and its button, `.scan-line`, `.scan-pages`. `.scan-file` and its button get 44px in the `(pointer: coarse)` block; the Task Manager field is the existing `.field-input`, which already had 44px.
- `tools/tests/scan-report.test.mjs` (new).
- `docs/field-test-TEMPLATE.md` (new).
- `docs/qr-spec.md`: § 8, the pending-verdict paragraph only.
- `TESTING.md`: `## Phase 4 — Split & review a scan` with `### WO-4.1 — Field test on real paper`.
- `plans/work-orders/phase-4-split-review.md`: the orchestrator's Status edit was already there before I started. I did not touch it.

`sw.js` was not bumped: no file on SHELL changed, and `/spike/` is not on it.

## 3. Decisions the work order did not settle

- **Where the reader lives: the spike page, not the core.** `app/core/pdf/read-scan.js` is WO-4.2's deliverable, so the page loop is `readScanPages()` in `pdf-check.js`. It is meant to be replaced by `readScan()`.
- **The pure arithmetic is `app/spike/pdf-check/scan-report.js`, tested from `tools/tests/`.** This sets a convention: a Node test importing a spike-page helper (it imports only `core/logic/payload.js`).
- **Hit rate is covers, not pages.** It is expected codes read on at least one page, divided by 30 (the field-test build's ids, assignment `a_k3j9x0q2mz`). Pages without a code, such as backs and lined paper, are neutral, not misses. A missed cover is named by its student id, which is printed on the sheet's third line, so you can find it in the stack without the report ever holding a name.
- **What "codes, never names" means in the report:** an `ours` code becomes its ids; `PF…` codes that are unknown or broken keep their text; `not_ours` keeps only its kind and page.
- **No cross-origin isolation.** I did not add COOP/COEP headers to make `measureUserAgentSpecificMemory()` work. That would change `_headers`/`serve.mjs`, and the work order explicitly allows the typed Task Manager figure.
- **Extras added because rubricPrint's field test measured them:** per-page position and tilt, page sizes, and Otsu versus raw greys. They are cheap and feed the verdict.
- **Template name: `docs/field-test-TEMPLATE.md`.** You rename it with `git mv` to `field-test-<date>.md` after the sitting. Every measured cell is marked ⏳.
- **qr-spec.md § 8:** I added one paragraph saying the verdict is pending. No verdict is written.
- **rubricPrint sources:** `field-test-2026-09-16.md` does not exist, and nothing in its git history or `decisions.md` mentions 09-16. `decisions.md` § Known limits has no memory figure, and the "~1.7 GB" the phase preamble cites does not appear in rubricPrint's docs or `tools/`. I compared against `field-test-2026-09-14.md` only (the 5 of 5 duplex scan and its position table).

## 4. Out-of-scope temptations declined; conventions set

**Declined:**
- A deep or full-page pass, or a rotated-180° retry (WO-4.2).
- A core `read-scan.js` (WO-4.2).
- A "download report JSON" button. It would add a blob address sink to `addresses.test.mjs`; the `pre` is copyable instead.
- COOP/COEP headers.
- Revising WO-4.2 or WO-4.10.
- Writing a verdict.

**Conventions set:**
- Spike-page pure helpers sit beside the page and are Node-tested from `tools/tests/`.
- The scan panel's drop and file controls copy `shell.css`'s `.backup-drop` and `.backup-file` under `.scan-*` names in `spike.css`.

## 5. Draft CHANGELOG entry (under `## [Unreleased]`)

```
### Added
- WO-4.1 (the build half): a "Read a scan" panel on /spike/pdf-check/ for the field test. Drop the
  copier's PDF; every page is read through readCode() alone (crop, Otsu, jsQR; no deep pass) and the page
  reports, per page, code or none and the time, and for the run the hit rate against the field-test
  build's 30 codes, misses by id, total and per-page time, and memory (Chrome's measurement where allowed,
  else the Task Manager figure typed in). Codes only, never names. Two new checks run it on the generated
  30-student build (30 of 30) and on a synthetic JPEG scan with a ruled page and an inked-over code
  (2 of 3, the miss named). app/spike/pdf-check/scan-report.js, tools/tests/scan-report.test.mjs.
- docs/field-test-TEMPLATE.md: the sitting's record, every measured cell awaiting the sitting.
### Changed
- docs/qr-spec.md § 8: the verdict is recorded as pending WO-4.1's sitting.
```
