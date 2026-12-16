# Brief — WO-4.1 Field test on real paper

Dispatched 2026-12-15 by the wo-orchestrator (`/wo next`: row 6 of `plans/work-orders/run-order.md`; its
one dependency, WO-3.5, is ✅ DONE — 2026-12-15).

## 1. The work order, quoted in full from `plans/work-orders/phase-4-split-review.md`

> ## WO-4.1 — Field test on real paper
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** WO-3.5
> **Closes roadmap** Phase 4 → "🚩 **Field test on real paper before building the full pipeline**: print,
> mark, scan at 300 dpi on the school copier, decode in the browser. Measure hit rate, time and memory per
> page."
>
> **Why it exists.** qr-spec.md moved rubricPrint's field-tested symbol (higher, further right, version 3
> instead of 4) and has only been read off generated PDFs. Paper, a copier's feeder and a student's pen are
> what break codes. **This is the last moment the symbol's size or position can change**: after the first real
> class is printed, the reader must read those sheets forever (qr-spec.md § 8).
>
> **Reference.** qr-spec.md § 8; rubricPrint `docs/field-test-2026-09-14.md` and `field-test-2026-09-16.md`
> (the method and the table to compare against); `/spike/pdf-check/` (WO-3.2 to WO-3.5).
>
> **Deliverables**
> - **A scan-reading check on `/spike/pdf-check/`**: drop a scanned PDF; every page is read with WO-3.4's
>   `readCode()` (crop window, Otsu, jsQR), and the page reports, per page, decoded or not and the time, and
>   for the run, the hit rate, total time, and memory (`performance.measureUserAgentSpecificMemory()` where
>   Chrome allows it, else the task manager's figure typed in by the owner). It reports codes, never names.
> - **The owner's sitting** (👤), with fictional names only:
>   1. Print WO-3.5's 30-student build of the 2-page sample, duplex, on the school copier.
>   2. Mark the sheets as students would: pen across the page, one sheet folded, one with a sticky note near
>      the code, one crumpled and flattened, one with extra lined paper behind it.
>   3. Scan the stack face-up at 300 dpi into one PDF, as a teacher would.
>   4. Run the check, and repeat the scan once at the copier's default settings.
> - **`docs/field-test-<date>.md`**: the copier, settings, hit rate, time and memory per page, every miss with
>   what was on the sheet, and the comparison with rubricPrint's 5 of 5. **No scan, no image of a sheet** in
>   the repo (the names are fictional, but the rule is the rule).
> - **The verdict, written into qr-spec.md § 8**: the symbol stands, or the change it needs. A change to the
>   symbol is a new, owner-approved edit to qr-spec.md and WO-3.3, made before WO-3.12 prints a real class.
> - **WO-4.2 and WO-4.10 revised** in this work order's maintenance step, from the measurements.
>
> **Out of scope**
> - The deep pass (WO-4.2). This measures the fast path alone, which is the path that should catch every
>   sheet; a miss here is the number that matters.
>
> **Acceptance**
> - [ ] The check page reads a scanned PDF and reports hit rate, time and memory, with no name shown.
> - [ ] 🙋 The owner's sitting is done on the school copier at 300 dpi, and `docs/field-test-<date>.md`
>       records it, including every miss and its cause.
> - [ ] The hit rate on the fast path is recorded against rubricPrint's 5 of 5, and qr-spec.md § 8 states the
>       verdict: the symbol stands, or the owner-approved change.
> - [ ] No scan or sheet image is in the repo (`git status` and a search for `.pdf` and image files outside
>       `app/` and `tools/tests/fixtures/`).
> - [ ] `node tools/test.mjs` passes.
>
> **Traps**
> - **Testing with clean sheets.** The marks in step 2 are the test. A field test of untouched paper measures
>   the printer.
> - **Moving the symbol after a real print.** Once WO-3.12 prints a real class, the rectangle is frozen.

## What this run can and cannot do (orchestrator's note, not part of the work order)

The owner's sitting happens at the school copier, by Fri 2026-12-18. **You cannot run it, and you must not
invent its results.** Your job in this run is everything that makes the sitting a one-sitting job:

- Build the scan-reading check on `/spike/pdf-check/` (Acceptance line 1), tested as far as a machine can
  test it: e.g. on WO-3.5's generated class PDF (rasterised, or a synthesised "scan" made at test time and
  never committed), and with a unit test for any pure logic (hit-rate arithmetic, the report's shape, that it
  carries codes and no names).
- Make sure the owner can produce WO-3.5's 30-student, 2-page duplex build from the check page with fictional
  names only, and say exactly how in `TESTING.md`.
- Prepare `docs/field-test-<date>.md` as a **template** for the owner to fill: the table headings, the
  fields to record (copier model, settings, dpi, pages, hit rate, time and memory per page, each miss and
  what was on the sheet), the comparison row against rubricPrint's 5 of 5. Every measured cell left blank
  and plainly marked as awaiting the sitting. Name it with a placeholder date the owner replaces, or
  `docs/field-test-TEMPLATE.md`; say which in your report.
- **Do not write a verdict into qr-spec.md § 8.** It needs the sitting's numbers. Leave § 8 as it is, or add
  only a line saying the verdict is pending WO-4.1's sitting; say which.
- Do not revise WO-4.2 or WO-4.10: that is the maintenance step after the sitting.
- Do not tick Acceptance lines 2 or 3; they cannot be true yet.

Note: rubricPrint has `docs/field-test-2026-09-14.md` but **no** `field-test-2026-09-16.md` on disk
(checked 2026-12-15). Use what exists; search `docs/decisions.md` for the 09-16 results if you need them, and
say in your report what you found.

## 2. Read first

- `c:\dev\portfolios\CLAUDE.md`
- `c:\dev\portfolios\docs\qr-spec.md`, § 2 (reading a code), § 3 (the symbol), § 8 (the field test)
- `c:\dev\portfolios\plans\work-orders\phase-4-split-review.md` (the phase preamble: memory is the real
  limit; render the smallest thing, into one reused canvas, release each page)
- `c:\dev\portfolios\docs\core-contract.md` § 3 and § 5; `c:\dev\portfolios\docs\libraries.md`
- `c:\dev\hwg-rubricPrint\docs\field-test-2026-09-14.md` (method and table to compare against)
- `c:\dev\hwg-rubricPrint\docs\decisions.md` § Known limits (memory) and any field-test entries
- The code you build on: `app/core/pdf/read-code.js` (WO-3.4 `readCode()`), `app/core/pdf/class-pdf.js`
  (WO-3.5), `app/spike/pdf-check/index.html` and `pdf-check.js` (WO-3.2 to WO-3.5)
- `design/RULES.md` for anything visible on the check page

## 3. The state it starts from

- Last commit: `027eac6 WO-3.5: one PDF per class, padded for duplex` (2026-12-15), on `main`, tree clean.
- WO-3.1 to WO-3.5 are ✅ DONE. `/spike/pdf-check/` already stamps, reads and preflights generated PDFs
  and builds a class PDF; this work order adds a scan-reading check to the same page.
- `app/sw.js` is at `const CACHE = 'portfolios-shell-v21';`. Follow its header rules: if you change a shell
  file it lists, bump the string. `/spike/*` is localhost-only (`app/_redirects`).
- `TESTING.md` has no Phase 4 section yet; add `## Phase 4 — Split & review a scan` after Phase 3's last
  entry (WO-3.5).

## 4. Standing constraints

- Buildless: no `package.json`, no dependency, no bundler, no framework. Libraries only as `ARCH-10`
  allows, recorded in `docs/libraries.md` in the same change.
- The core never imports a shell, a roster source, a store or a library path (`docs/core-contract.md`).
  `node tools/test.mjs` passes before you report.
- Every visible element from the style book in `design/`, and the conformance check passes with 0 violations.
- No student data in the repo, `localStorage` or any web address. Fictional fixtures in `data/samples/` only.
- Never read, create or check for a `.env` file.
- Honor **Out of scope** literally.
- No `git commit` or `git push`.

## 5. Where to report

- Your report: `c:\dev\portfolios\.claude\dispatch\WO-4.1-result.md`, stating which Acceptance lines you
  checked and how, and which remain for the owner's sitting.
- `TESTING.md`: `### WO-4.1 — Field test on real paper` under `## Phase 4 — Split & review a scan`, written
  as the owner's one-sitting checklist at the copier (device: the school copier, and the laptop running
  Chrome at http://localhost:5178/spike/pdf-check/).
