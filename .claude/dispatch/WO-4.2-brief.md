# Brief — WO-4.2: Read every page: the crop first, then the deep pass

Dispatched 2026-12-21 by the wo-orchestrator (`/wo next`). You build this one work order, write its
`TESTING.md` section, and report. You never commit or push.

## 1. The work order, quoted in full from `plans/work-orders/phase-4-split-review.md`

## WO-4.2 — Read every page: the crop first, then the deep pass

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · **Depends on** WO-4.1 · *revised 2026-12-16 from the
field test ([`../../docs/field-test-2026-12-16.md`](../../docs/field-test-2026-12-16.md) § For WO-4.2 and
WO-4.10)*
**Closes roadmap** Phase 4 → "Decode the fixed rectangle first, Otsu-threshold the crop, then decode; a deep
full-page pass only for pages that fail (rubricPrint §12)."

**Why it exists.** The crop path is fast and cheap, and on the school copier it read 30 of 30 covers in each
of two passes. That included a pen cross over the code, a crumpled sheet and a sheet folded in quarters. A
code it misses (a crooked feed, a sheet fed upside down) still has to be found. But a full-page pass costs
far more time and memory, so it runs only when the crop came up short (rubricPrint § Known limits).

**What the field test settled (2026-12-16).**
- **A page printed at "Fit to printable area" is the normal input**, not an edge case. That's the copier's
  default, buried in a hidden setting. It shrank every code by up to 8% and moved it up to 0.3 in: the codes
  landed at x 7.07–7.92, y 0.51–1.39 in, against the placed 7.30–8.10, 0.30–1.10. The crop window
  (qr-spec.md § 4: x 0.65–1.00, y 0.00–0.30 of the page) held them all, with at least 0.5 in to spare on
  every side. **The window is not narrowed.**
- **The copier saves each page sideways**, 11.00 × 8.50 in with a rotation in the file. pdf.js applied it,
  and the reader handled it.
- **No cover needed the deep pass**, so the field test sets no resolution for it. Use rubricPrint's
  **200 dpi** (`tools/split.mjs`), and revisit it only if a real miss shows a reason.

**When the deep pass runs.** As first written, this work order sent every page with no code in the crop to
the deep pass. **That is almost every page**: only covers carry a code, so on a two-page assignment half
the stack, and on a five-page one four fifths of it, would be read twice. rubricPrint's split rules this
out in so many words (`tools/split.mjs`: "most pages are meant to have no code, so falling back on every
miss would spend the expensive pass on the large majority of the stack"). So, as rubricPrint does:
1. Every page is read through the crop.
2. **Only if fewer covers were found than expected**, the deep pass runs on the pages that found none, and
   the count is checked again. **Expected is the number of covers printed for this assignment and not yet
   filed**, from the record (WO-3.12, WO-5.4); the caller passes it in.
3. **A make-up scan** carries a few of those, so it always looks short, and its pages without a code are
   all deep-read. That's intended: the scan is small, so it costs little.
4. A cover still missed after that joins the previous student's section. The review shows it, and the
   teacher fixes it by hand with WO-4.8's move, split and assign. **There is no "Look harder" button**
   (decided 2026-12-16; easy to add if testers ask for it).

**A cover seen but not read** (opened here 2026-12-16): decided by the owner 2026-12-21, and split out as
[WO-4.12](#wo-412--a-cover-seen-but-not-read) so this reader, which the rest of the phase waits on, is not
held up by tuning a detector. Here `path` has no `'seen'`.

**Reference.** WO-3.4's `readCode()` and `CROP`; rubricPrint `tools/split.mjs` (the two passes and when the
second runs) and `tools/lib/pdf.mjs`; the field-test record above.

**Deliverables**
- `app/core/pdf/read-scan.js`: `readScan(libs, scanBytes, canvas, { expected, onProgress })` → one result
  per page, `{ page, text | null, path: 'crop' | 'deep' | 'none' }`. It follows the steps above. The
  deep pass is the full page at 200 dpi, Otsu then the raw greys, as `readCode()` does, and tried rotated
  180° too. Progress is reported per page and per pass.
- **Memory, kept flat from the start** (moved here from WO-4.10, 2026-12-16): one canvas for the crop reads
  and one for the deep pass, reused across pages, and `page.cleanup()` after each page. A tab that runs out
  of memory reloads, and the review is lost.
- On `/spike/pdf-check/`: a scan read end to end, with the count found on each path.

**Out of scope**
- What a result means (WO-4.3, WO-4.5). Measuring memory and stating it on screen (WO-4.10).
- Changing the crop window or the symbol: qr-spec.md § 8, the field test's verdict, keeps both.

**Acceptance**
- [ ] A test page shrunk to 92% about its centre, as Fit to printable area does, is read on the crop path.
      So is one shrunk to 90%, as margin.
- [ ] A page saved sideways (11 × 8.5 in with a rotation in the file, as the copier writes it) is read on
      the crop path.
- [ ] With `expected` met by the crop, no page is deep-read (every `path` is `crop` or `none`). With one
      cover short, only the pages the crop found nothing on are deep-read.
- [ ] A cover fed upside down, and one whose code was moved outside the crop window, are found by the deep
      pass and marked `deep`.
- [ ] A make-up scan (fewer covers than expected) deep-reads only its pages with no code, and finds every
      cover on them.
- [ ] One crop canvas and one deep canvas are created per scan, whatever its length, and every page is
      cleaned up after it's read (a test counts both).
- [ ] `CROP` is unchanged (x 0.65–1.00, y 0.00–0.30): a test holds it to qr-spec.md § 4.
- [ ] 🙋 On the laptop, a real scan of a class at the copier's defaults is read end to end. Every cover is
      found, and the counts per path are recorded in `TESTING.md` (a re-read of a field-test scan kept in
      `data/` will do).
- [ ] `node tools/test.mjs` passes, and the seam check passes.

---

The phase file's own preamble (lines 1–35 of the same file) holds four rules for this phase and the
memory rule ("Every work order that renders pages renders the smallest thing it can, into one reused
canvas, and releases each page"). Read it.

## 2. Read first

- `CLAUDE.md` (the project rules: the seam, no student data in addresses, the CSP, the ARCH-10 fence).
- `plans/work-orders/phase-4-split-review.md`, lines 1–62 (the phase preamble and rules) and WO-4.2 above.
- `docs/field-test-2026-12-16.md` § For WO-4.2 and WO-4.10 (the measured numbers this work order was
  revised from).
- `docs/qr-spec.md` § 2 (reading a code), § 4 (the crop window), § 7, § 8 (the field test's verdict).
- `docs/DESIGN.md` § Part 2 (splitting rules).
- `docs/core-contract.md` § 3 (a split writes nothing) and § 5 (what belongs in `app/core/pdf/`).
- `docs/libraries.md` § How the core gets them (libraries are handed in as `libs`, never globals).
- `app/core/pdf/README.md`, `app/core/pdf/read-code.js` (WO-3.4's `readCode()` and `CROP`, the crop path
  you build on) and `app/core/logic/otsu.js`.
- rubricPrint, the source to lift from: `c:\dev\hwg-rubricPrint\tools\split.mjs` (the two passes, and when
  the second runs) and `c:\dev\hwg-rubricPrint\tools\lib\pdf.mjs` (rendering and reading);
  `c:\dev\hwg-rubricPrint\docs\decisions.md` §3, §5, §12, §28 and § Known limits.
- `app/spike/pdf-check/` (`index.html`, `pdf-check.js`, `scan-report.js`): the check page WO-3.2 opened and
  WO-4.1 added a "Read a scan" panel to. This work order adds its end-to-end read there.

## 3. The state it starts from

- Last commit: `0f25bb7 Plan: split "a cover seen but not read" out of WO-4.2 into WO-4.12` (2026-12-21).
  Tree clean.
- WO-3.4 (done) made `app/core/pdf/read-code.js`: `readCode(libs, page, canvas)` and `CROP` (x 0.65–1.00,
  y 0.00–0.30), crop at 300 dpi, Otsu first then raw greys. Its header says the deep pass is WO-4.2's.
  `app/core/pdf/preflight.js` calls `readCode()`; do not change its behaviour.
- WO-4.1 (done) added `app/spike/pdf-check/scan-report.js` and the check page's "Read a scan" panel
  (tested by `tools/tests/scan-report.test.mjs`). It reads the crop path only; it is a check page helper,
  not the core.
- WO-4.3 (done) `app/core/logic/split.js` `splitPages()` and WO-4.5 (done) quarantine: what a result means.
  Out of scope here, but `readScan()`'s results are what they will consume.
- WO-3.12 (done) records printed covers; `expected` is passed in by the caller, so `readScan()` itself does
  not read the record.
- WO-4.12 (not started) owns "a cover seen but not read": here `path` has no `'seen'`.
- Two real field-test scans sit in `data/` (git-ignored): `data/scan_wtoomey_2026-12-16-08-11-54.pdf` and
  `data/scan_wtoomey_2026-12-16-08-31-22.pdf`. They carry real student codes: never copy them into the repo,
  `data/samples/`, a test fixture or a report. Test fixtures must be generated from fictional ids.
- `app/sw.js` CACHE is `portfolios-shell-v41`. If you add or change a shell file, follow the rules in its
  header (the SHELL list and the CACHE bump); `tools/tests/sw.test.mjs` checks them.
- Node cannot render with pdf.js (no canvas). Follow how WO-3.4 and WO-4.1 split their checks: pure logic
  and counting in Node tests, rendering checked in a browser on `/spike/pdf-check/`. If an Acceptance line
  can only be proved in a browser, say so plainly in your report and in `TESTING.md`, and name the check id
  on the page that proves it.

## 4. Standing constraints (verbatim)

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

- Your report: `.claude/dispatch/WO-4.2-result.md`. For each Acceptance line: what you did, and the command
  or file that proves it, or why it is owed to a person (🙋). Say what you did not do.
- `TESTING.md`: add `### WO-4.2 — Read every page: the crop first, then the deep pass` under
  `## Phase 4 — Split & review a scan`, in work-order order (after `### WO-4.1`, before `### WO-4.3`), with
  the hand-run steps ("At the desk", on the laptop) the 🙋 line needs, written so the owner can run them
  cold.
- Do not edit the work order's Status, the roadmap, the dashboard or `CHANGELOG.md`: the orchestrator
  proposes those after the verdict. You may tick an Acceptance line only if you genuinely checked it; never
  a 🙋 line.
