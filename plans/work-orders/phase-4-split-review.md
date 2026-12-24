# Phase 4 work orders — Split & review a scan

**Phase goal:** a scan becomes per-student sections the teacher has checked, with every page accounted for
([`../ROADMAP.md`](../ROADMAP.md) Phase 4).

Read before starting anything here: [`../../docs/qr-spec.md`](../../docs/qr-spec.md) § 2 (reading a code)
and § 8 (the field test), [`../../docs/DESIGN.md`](../../docs/DESIGN.md) § Part 2 (splitting rules and the
review screen), [`../../docs/core-contract.md`](../../docs/core-contract.md) § 3 (a split and a review write
nothing), and rubricPrint `docs/decisions.md` §3, §5, §12, §28 and § Known limits.

*Written 2026-12-15, before the phase opened (the owner's call), so the Dec 23 review can size Ship 1 on
work orders. **WO-4.2 and WO-4.10 were provisional** until the field test (WO-4.1) measured what they
needed; both were revised from it on 2026-12-16. The rest depend only on the rules, which the
field test does not move.*

**What this phase rests on.** A split is a **proposal**, and the review is where a person accepts it
(rubricPrint §6). Nothing in this phase writes to the record or reaches Drive: the core returns sections,
the screen shows them, and filing (Phase 5) takes only what the teacher confirmed (core-contract.md § 4).
That is what lets the review be thorough without being careful about side effects.

**Four rules for this phase, all rubricPrint's, all field-tested:**

1. **A code starts a section; every page after it belongs to that student until the next code. Nothing else
   is inferred** (§3). Not page counts, not blank pages, not handwriting.
2. **Every page is kept, blanks included and labelled** (§5, which deleted a whole drop-blanks subsystem).
3. **The run always finishes, and quarantines what it is unsure of** (§28). One absent student never blocks
   thirty correct sections, and an unsure section is never filed until the teacher resolves it.
4. **The arithmetic is on screen on every run**: pages ready + pages unresolved = pages scanned.

**Memory is the real limit, not time** (rubricPrint § Known limits: ~1.7 GB for a 35-student scan in Node,
doubled when a code needs the deep pass). Filing is a laptop job. Every work order that renders pages
renders the smallest thing it can, into one reused canvas, and releases each page.

## Running order

*This table gives the phase's dependencies. The order work orders are run in, across Phases 2–5, is
[`run-order.md`](run-order.md) (2026-12-15).*

| # | Work order | Size | 🚩 | Depends on |
|---|---|---|---|---|
| 1 | [WO-4.1](#wo-41--field-test-on-real-paper) Field test on real paper | M | 🚩 | WO-3.5 |
| 2 | [WO-4.2](#wo-42--read-every-page-the-crop-first-then-the-deep-pass) Read every page: the crop first, then the deep pass | M | | WO-4.1 |
| 3 | [WO-4.3](#wo-43--the-boundary-rule) The boundary rule | S | 🚩 | WO-3.1 |
| 4 | [WO-4.4](#wo-44--every-page-kept-blanks-labelled) Every page kept, blanks labelled | S | 🚩 | WO-4.2, WO-4.3 |
| 5 | [WO-4.5](#wo-45--quarantine-dont-refuse) Quarantine, don't refuse | M | 🚩 | WO-4.3 |
| 6 | [WO-4.6](#wo-46--the-arithmetic-on-screen) The arithmetic on screen | S | 🚩 | WO-4.5, WO-4.7 |
| 7 | [WO-4.7](#wo-47--the-review-screen) The review screen | M | | WO-4.2, WO-4.5 |
| 8 | [WO-4.8](#wo-48--assign-split-confirm-a-cover) Assign, split, confirm a cover | M | | WO-4.7, WO-4.12 |
| 9 | [WO-4.9](#wo-49--mixed-classes-and-assignments-in-one-scan) Mixed classes and assignments in one scan | S | | WO-4.7 |
| 10 | [WO-4.10](#wo-410--memory-measured-and-said) Memory, measured and said | S | | WO-4.2, WO-4.7 |
| 11 | [WO-4.11](#wo-411--already-filed-shown-as-2) Already filed, shown as `(2)` | S | | WO-4.7 |
| 12 | [WO-4.12](#wo-412--a-cover-seen-but-not-read) A cover seen but not read | S | | WO-4.2 |
| 13 | [WO-4.13](#wo-413--move-pages-merge-undo) Move pages, merge, undo | M | | WO-4.8 |
| 14 | [WO-4.14](#wo-414--keep-both-copies) Keep both copies | S | | WO-4.11 |
| 15 | [WO-4.15](#wo-415--choose-the-assignment-when-a-scan-holds-more-than-one) Choose the assignment when a scan holds more than one | S | | WO-4.8, WO-4.9 |
| 16 | [WO-4.16](#wo-416--confirm-all-ready-leaves-the--long-sections-to-you) Confirm all ready leaves the ⚠ Long sections to you | S | 🚩 | WO-4.8, WO-5.8 |

*WO-4.3 and WO-4.5 are pure logic and can be built as soon as WO-3.1 exists, in parallel with Phase 3's
screens; they are tested on lists of per-page results, with no scan.*

**At the Dec 23 review**, WO-4.9 (mixed classes in one scan) is the roadmap's named deferral candidate: one
class per scan is the normal case. WO-4.13 (moving pages, merging any two
sections, undo) could follow Ship 1 if needed; WO-4.8 cannot: without assigning by hand, an
absent-then-late student's sheet has no way to file, and without a split, a missed cover files two students
as one. *(2026-12-22, the owner: WO-4.10 and WO-4.13 deferred to Ship 2; WO-4.9 still open.)*

---

## WO-4.1 — Field test on real paper

**Ship** 1 · **Status** ✅ DONE — 2026-12-16 *(WO-4.2 and WO-4.10 revised from it, 2026-12-16)* · **Size** M · 🚩 · **Depends on** WO-3.5
**Closes roadmap** Phase 4 → "🚩 **Field test on real paper before building the full pipeline**: print,
mark, scan at 300 dpi on the school copier, decode in the browser. Measure hit rate, time and memory per
page."

**Why it exists.** qr-spec.md moved rubricPrint's field-tested symbol (higher, further right, version 3
instead of 4) and has only been read off generated PDFs. Paper, a copier's feeder and a student's pen are
what break codes. **This is the last moment the symbol's size or position can change**: after the first real
class is printed, the reader must read those sheets forever (qr-spec.md § 8).

**Reference.** qr-spec.md § 8; rubricPrint `docs/field-test-2026-09-14.md` and `field-test-2026-09-16.md`
(the method and the table to compare against); `/spike/pdf-check/` (WO-3.2 to WO-3.5).

**Deliverables**
- **A scan-reading check on `/spike/pdf-check/`**: drop a scanned PDF; every page is read with WO-3.4's
  `readCode()` (crop window, Otsu, jsQR), and the page reports, per page, decoded or not and the time, and
  for the run, the hit rate, total time, and memory (`performance.measureUserAgentSpecificMemory()` where
  Chrome allows it, else the task manager's figure typed in by the owner). It reports codes, never names.
- **The owner's sitting** (👤), with fictional names only:
  1. Print WO-3.5's 30-student build of the 2-page sample, duplex, on the school copier.
  2. Mark the sheets as students would: pen across the page, one sheet folded, one with a sticky note near
     the code, one crumpled and flattened, one with extra lined paper behind it.
  3. Scan the stack face-up at 300 dpi into one PDF, as a teacher would.
  4. Run the check, and repeat the scan once at the copier's default settings.
- **`docs/field-test-<date>.md`**: the copier, settings, hit rate, time and memory per page, every miss with
  what was on the sheet, and the comparison with rubricPrint's 5 of 5. **No scan, no image of a sheet** in
  the repo (the names are fictional, but the rule is the rule).
- **The verdict, written into qr-spec.md § 8**: the symbol stands, or the change it needs. A change to the
  symbol is a new, owner-approved edit to qr-spec.md and WO-3.3, made before WO-3.12 prints a real class.
- **WO-4.2 and WO-4.10 revised** in this work order's maintenance step, from the measurements.

**Out of scope**
- The deep pass (WO-4.2). This measures the fast path alone, which is the path that should catch every
  sheet; a miss here is the number that matters.

**Acceptance**
- [x] The check page reads a scanned PDF and reports hit rate, time and memory, with no name shown.
- [x] 🙋 The owner's sitting is done on the school copier at 300 dpi, and `docs/field-test-<date>.md`
      records it, including every miss and its cause. *(2026-12-16, `docs/field-test-2026-12-16.md`: no
      misses. Printed at "Fit to printable area", the copier's hidden default, not Actual size; no sticky
      note, the owner's choice; scan B is a second pass, because the copier's defaults are scan A's
      settings.)*
- [x] The hit rate on the fast path is recorded against rubricPrint's 5 of 5, and qr-spec.md § 8 states the
      verdict: the symbol stands, or the owner-approved change. *(30 of 30 on both passes; the symbol
      stands, the owner, 2026-12-16.)*
- [x] No scan or sheet image is in the repo (`git status` and a search for `.pdf` and image files outside
      `app/` and `tools/tests/fixtures/`).
- [x] `node tools/test.mjs` passes.

**Traps**
- **Testing with clean sheets.** The marks in step 2 are the test. A field test of untouched paper measures
  the printer.
- **Moving the symbol after a real print.** Once WO-3.12 prints a real class, the rectangle is frozen.

---

## WO-4.2 — Read every page: the crop first, then the deep pass

**Ship** 1 · **Status** ✅ DONE — 2026-12-22 · **Size** M · **Depends on** WO-4.1 · *revised 2026-12-16 from the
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
   teacher fixes it by hand with WO-4.8's split and assign. **There is no "Look harder" button**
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
- [x] A test page shrunk to 92% about its centre, as Fit to printable area does, is read on the crop path.
      So is one shrunk to 90%, as margin.
- [x] A page saved sideways (11 × 8.5 in with a rotation in the file, as the copier writes it) is read on
      the crop path.
- [x] With `expected` met by the crop, no page is deep-read (every `path` is `crop` or `none`). With one
      cover short, only the pages the crop found nothing on are deep-read.
- [x] A cover fed upside down, and one whose code was moved outside the crop window, are found by the deep
      pass and marked `deep`.
- [x] A make-up scan (fewer covers than expected) deep-reads only its pages with no code, and finds every
      cover on them.
- [x] One crop canvas and one deep canvas are created per scan, whatever its length, and every page is
      cleaned up after it's read (a test counts both).
- [x] `CROP` is unchanged (x 0.65–1.00, y 0.00–0.30): a test holds it to qr-spec.md § 4.
- [x] 🙋 On the laptop, a real scan of a class at the copier's defaults is read end to end. Every cover is
      found, and the counts per path are recorded in `TESTING.md` (a re-read of a field-test scan kept in
      `data/` will do).
- [x] `node tools/test.mjs` passes, and the seam check passes.

---

## WO-4.3 — The boundary rule

**Ship** 1 · **Status** ✅ DONE — 2026-12-16 · **Size** S · 🚩 · **Depends on** WO-3.1
**Closes roadmap** Phase 4 → "🚩 The boundary rule: a code starts a section; every page after it belongs to
that student until the next code. Nothing else is inferred (rubricPrint §3)."

**Why it exists.** This one rule is the whole split. It is simple on purpose: every inference added to it
(page counts, blank pages, a guess at a missing cover) is a way for one student's pages to end up in
another's section without anyone seeing why.

**Reference.** rubricPrint `docs/decisions.md` §3 and `tools/lib/packets.mjs`; qr-spec.md § 2 (only `ours`
starts a section; `not_ours` is a picture; `unknown_format` and `unreadable_payload` quarantine).

**Deliverables**
- `app/core/logic/split.js`: `splitPages(results)` → sections, each `{ from, to, code: { studentId,
  assignmentId } | null, issue? }`, in page order. A page whose code `readPayload()` calls `ours` starts a
  section; `not_ours` and `null` do not; `unknown_format` and `unreadable_payload` start a section marked with
  that issue (so the pages after it are not given to the previous student). Pages before the first code are
  one section with the issue `leading_pages`.
- `tools/tests/split.test.mjs`: the rule and every way it goes wrong — no codes at all, a code on every page,
  a code on the last page, a student's QR pasted into their work (`not_ours`), a `PF2` sheet, two codes for
  the same student in a row (`duplicate_code`, for WO-4.5), and a scan of 210 pages.

**Acceptance**
- [x] Every section starts at a page with a code, or is the leading section.
- [x] `not_ours` never starts a section; `unknown_format` and `unreadable_payload` always do, marked.
- [x] No page is in two sections, and no page is in none (the test sums them).
- [x] `split.js` imports only inside `app/core/logic/`, and the seam check passes.
- [x] `node tools/test.mjs` passes.

---

## WO-4.4 — Every page kept, blanks labelled

**Ship** 1 · **Status** ✅ DONE — 2026-12-22 · **Size** S · 🚩 · **Depends on** WO-4.2, WO-4.3
**Closes roadmap** Phase 4 → "🚩 Every page kept, blanks labelled, never dropped (rubricPrint §5)."

**Why it exists.** A blank side is evidence: the scanner caught it, and it really was empty. rubricPrint
first dropped blanks and later deleted that whole subsystem, because a "blank" that held faint pencil was
work thrown away (§5). Here a blank is labelled so the review is easier to read, and it is filed with the
rest.

**Reference.** rubricPrint `docs/decisions.md` §5.

**Deliverables**
- `app/core/logic/blank.js`: `looksBlank(histogram)` from a page's grey levels (ink fraction under a
  threshold), pure and Node-tested; the threshold chosen from the field-test scan's real blanks and marked
  pages, and recorded in the file.
- `read-scan.js` reports each page's grey histogram from a whole-page draw at 50 dpi, made on the crop
  pass from the page already open, into one canvas reused for the scan. *(Reworded 2026-12-22, owner
  approved: the "thumbnail it already renders" did not exist; `read-code.js` draws only the corner.)*
- Sections carry, per page, `blank: true` where it looks blank. **No function removes a page.**

**Acceptance**
- [x] 🙋 On the field-test scan, the duplex backs are labelled blank and the marked pages are not; misses are
      recorded with the threshold in `TESTING.md`. *(2026-12-22: both field-test scans, 31 labelled blank,
      every even page and no odd one; run in Playwright from the owner's session and accepted by the owner.)*
- [x] The page count of every section is the same with blank detection on or off (a test).
- [x] No code path drops or skips a blank page (a grep for any filter on `blank`).
- [x] `node tools/test.mjs` passes.

---

## WO-4.5 — Quarantine, don't refuse

**Ship** 1 · **Status** ✅ DONE — 2026-12-16 · **Size** M · 🚩 · **Depends on** WO-4.3
**Closes roadmap** Phase 4 → "🚩 **Quarantine, don't refuse**: unreadable code, unknown or other-year student,
pages before the first code, suspicious length → unresolved, shown by page range, never filed until resolved
(rubricPrint §28)."

**Why it exists.** rubricPrint once wrote nothing when one student was missing; the common cause turned out
to be an absent student, which is Tuesday, not a defect (§28). So the run finishes: every clean section is
ready, every unsure one is held as unresolved, shown by its page range, and never filed until a person says
whose it is.

**Reference.** rubricPrint `docs/decisions.md` §28; data-model.md § Runs (the reasons are the core's error
names); DESIGN.md § Review screen (the flags); Phase 2's decisions (`no_folder`).

**Deliverables**
- `app/core/logic/quarantine.js`: `classify(sections, roster, assignments, prints)` → each section `ready` or
  `unresolved` with a reason:
  - `leading_pages`, `unknown_format`, `unreadable_payload` (from WO-4.3);
  - `unknown_student` (not in the roster snapshot's `students` at all, dropped students included, so a
    dropped student's late work is **not** unknown), `unknown_assignment`;
  - `duplicate_code` (the same student and assignment twice in one scan: both held);
  - `suspicious_length`: **fewer pages than printed** (the newest print record's `pages`) is firm; **more
    than the class norm in this scan** is soft, shown as a flag on a ready section, never a quarantine. A
    section long enough to have swallowed a printed classmate who has no section of their own gets a
    second soft flag, `may_hold_missing`, naming them (`swallowed`), and **is still ready** (revised
    2026-12-16, owner's call: from length alone, a cover whose code was never found looks the same as an
    absent student next to a long writer, and an absent student is the common case. The direct signal, a
    cover recognised without its code, is WO-4.2's);
  - `no_folder`: the student has no folder now (Phase 2's decisions). Held, with "set their folder" as the
    fix, not left to fail at upload.
- data-model.md § Runs gains `no_folder` and `unknown_format` in its list of reasons.
- `tools/tests/quarantine.test.mjs`: each reason, a dropped student's late work resolving, the soft and firm
  length cases, and a class of 30 with one absent student giving 29 ready sections and no unresolved one.

**Acceptance**
- [x] Each reason has a test, and the tests pass.
- [x] A dropped student's sheet is `ready`, not `unknown_student`.
- [x] An absent student (no code in the scan) holds nothing back: every other section is ready.
- [x] A section short of its printed page count is unresolved; one longer than the class norm is ready with
      a soft flag, and one long enough to hold a missing classmate is ready with `may_hold_missing` and
      their name (revised 2026-12-16; was "unless it swallowed a missing neighbour", which held it).
- [x] `quarantine.js` imports only inside `app/core/logic/`, and `node tools/test.mjs` passes.

**Traps**
- **"Other-year student" has no separate check.** A student from another year's document is simply not in
  this year's `students`, so it is `unknown_student`. Do not add a year field to the code.
- **Quarantining a soft flag.** More pages than the norm is usually lined paper. Flag it; do not hold it.
  That includes twice the norm with a classmate missing: it is a guess, and a guess never holds a section.

---

## WO-4.6 — The arithmetic on screen

**Ship** 1 · **Status** ✅ DONE — 2026-12-22 *(line 2 closed with WO-4.8 alone once WO-4.13 was deferred; ticked by the owner)* · **Size** S · 🚩 · **Depends on** WO-4.5, WO-4.7
**Closes roadmap** Phase 4 → "🚩 The arithmetic on screen: pages ready + pages unresolved = pages scanned."

**Why it exists.** It is the check a teacher can do by hand, on every run, without trusting the app: the
pages it will file plus the pages it is holding equal the pages in the scan. If the sum is ever wrong, a page
has vanished, and that must be impossible to miss (rubricPrint §28, Ship 1 criterion "Every page accounted
for").

**Deliverables**
- `tally(sections)` in `app/core/logic/`: `{ scanned, ready, unresolved }`, and a thrown error (a bug, by
  core-contract.md § 4) if `ready + unresolved !== scanned`.
- **On the review screen**, always visible: "64 pages ready + 6 unresolved = 70 scanned", recomputed after
  every change in WO-4.8 and WO-4.13.

**Acceptance**
- [x] The sum shows on every review, and matches the scan's page count.
- [x] After any split, assignment, exclusion or merge (WO-4.8), or a keep-both (WO-4.14), it is recomputed and
      still balances. *(Reworded 2026-12-22 when WO-4.13 was deferred to Ship 2, as WO-4.13 said it would
      be; moves and undo are checked in WO-4.13’s own Acceptance. Evidence: WO-4.8-verdict.md line 1, and
      WO-4.14-verdict.md’s browser run, 55 + 7 = 62 to 59 + 3 = 62 and back.)*
- [x] A test shows `tally()` throws if a page is missing or doubled.
- [x] With a `cover_unread` section held (WO-4.12), `tally()` counts its pages as unresolved and still
      balances. *(Added 2026-12-22, moved from WO-4.12; `tally()` may replace `quarantine.test.mjs`'s
      `balances()` helper.)*
- [x] `node tools/test.mjs` passes.

---

## WO-4.7 — The review screen

**Ship** 1 · **Status** ✅ DONE — 2026-12-22 · **Size** M · **Depends on** WO-4.2, WO-4.5
**Closes roadmap** Phase 4 → "Review screen: thumbnails, target file name, flags (short count is firm, long
count is soft)."

**Why it exists.** Nothing is filed without this screen (ROADMAP § The risk, the first of three load-bearing
rules). It is where the teacher sees, for every section, whose it is, what it will be called, and what the
app was unsure of, and confirms it.

**Reference.** DESIGN.md § Review screen; the File panel in `app/index.html` (a placeholder today).

**Deliverables**
- **The File screen**: drop a scanned PDF (or choose it); progress per page while reading; then the review.
- **Per section**: student and class, assignment, page range and count, a strip of small thumbnails (blanks
  labelled), the target file name, and its flags. Unresolved sections first, then ready ones by class and
  name. Each ready section has a **Confirm** tick; **Confirm all ready** ticks them together.
- `fileName(student, assignment, suffix)` in `app/core/logic/naming.js`: the default pattern
  `{assignment} - {last}, {first}` and characters Drive cannot hold replaced. The suffix comes from WO-4.11.
- **Nothing is written** to the record or sent anywhere from this screen.

**Out of scope**
- Changing a section (WO-4.8). Uploading (Phase 5). Custom naming patterns (later, if asked for).

**Acceptance**
- [x] A 30-student scan with one leading page and one unreadable code shows 28 ready sections, 2 unresolved
      ones first, each with its page range and reason.
- [x] Each section shows its thumbnails, file name and flags; a short section's flag reads as firm, a long
      one's as soft.
- [x] Reviewing writes nothing (`rev` unchanged) and makes no request to Google (the network panel).
- [x] `naming.js` is Node-tested, including a name with `/` and `:`.
- [x] `node tools/test.mjs` passes, and the conformance check shows no new violation.

---

## WO-4.8 — Assign, split, confirm a cover

**Ship** 1 · **Status** ✅ DONE — 2026-12-22 *(line 4’s paper check deferred by the owner to WO-5.10’s copier visit, 2026-12-22)* · **Size** M · **Depends on** WO-4.7, WO-4.12 (for the confirm
step, added 2026-12-21)
**Closes roadmap** Phase 4 → "Move pages between sections, merge, split, assign an unresolved range to a
student", **with WO-4.13** (split 2026-12-22: this half is the one Ship 1 cannot do without; WO-4.13 has
moving pages, merging any two neighbours, and undo).

**Why it exists.** An unresolved range must be assignable by hand, or a late student's unreadable sheet can
never be filed. And a cover the reader missed outright joins the student before it (§ the read path, step 4)
under a soft ⚠ Long flag that does not hold it: without a split, two students' pages would be filed as one.
rubricPrint never closed this gap (DESIGN.md § Lessons); here it is in the review from the start.

**Reference.** DESIGN.md § Review screen; core-contract.md § 1 (review logic is the core's).

**Deliverables**
- `app/core/logic/review.js`, pure: `splitAt(sections, i, page)`, `merge(sections, i)` (a section into the
  one before it, which "Not a cover" needs), `assign(section, studentId)` and `exclude(section)`, each
  returning new sections (never mutating), each keeping every page somewhere. An assigned section is
  re-classified by WO-4.5's rules (an assigned unknown student is still checked for a folder and a length).
  WO-4.13 adds `movePages` to the same file.
- **On the review screen**: split a section at a page (a "New section from here" on a thumbnail; the new
  section starts unresolved, for assigning); assign an unresolved section to a student from the roster
  (searchable by name); exclude a section (kept in the arithmetic as unresolved, never filed). Each change
  ends in `paintFile()`, so WO-4.6's sum is recomputed.
- **Confirm a cover seen but not read** (added 2026-12-21, from WO-4.12; as ZipGrade does). A
  `cover_unread` section is labelled "Cover found, code unreadable" and shows its first page's **name
  block** cropped (qr-spec.md § 5: x 0.50–5.50, y 0.30–1.21 in, padded 0.3 in on every side, because Fit
  to printable area moves the stamp up to 0.3 in). Under it: **the students missing from this scan first**,
  one button each; then the roster search; then **"Not a cover"**, which merges the section into the one
  before it. The student id is in the crop, so two students who share a name can be told apart.
- `tools/tests/review.test.mjs`: every operation keeps `tally()` balanced; assigning re-runs the checks;
  nothing is mutated.

**Acceptance**
- [x] Each operation is tested, and `tally()` balances after every one.
- [x] An unresolved range assigned to a student becomes ready only if WO-4.5's checks pass for them.
- [x] Splitting a ⚠ Long section at the page where a missed cover sits, then assigning the new section,
      leaves two sections with the right counts, names and flags, and the sum unchanged.
- [ ] A `cover_unread` section shows the whole name block, name, class and id, on a cover printed at 92%
      (Fit to printable area), and lists the students missing from the scan before any other.
      *⏳ The paper check is deferred to WO-5.10 (the owner, 2026-12-22): the simulated 92 % page passes,
      the padding comes from the field test, and a clipped crop cannot misfile, since the section stays held
      until the teacher says whose it is. The line's other half, the missing students listed first, is shown
      (TESTING.md § WO-4.8).*
- [x] "Not a cover" merges a `cover_unread` section into the one before it, and `tally()` balances.
- [x] `node tools/test.mjs` passes.

---

## WO-4.13 — Move pages, merge, undo

**Ship** 2 · **Status** ⏳ DEFERRED — 2026-12-22 *(moved past Ship 1 by the owner: WO-4.8 fixes a wrong split the long way, by split and assign, and "Not a cover" merges)* · **Size** M · **Depends on** WO-4.8
**Closes roadmap** Phase 4 → "Move pages between sections, merge, split, assign an unresolved range to a
student", with WO-4.8. *(Split out of WO-4.8, 2026-12-22.)*

**Why it exists.** Grading catches what the scan got wrong: two pages that belong to the student before, a
section that should be one. WO-4.8 can already fix these the long way (split, then assign); this makes them
one step, and lets the teacher take back a change.

**Reference.** WO-4.8; DESIGN.md § Review screen; core-contract.md § 1.

**Deliverables**
- `movePages(sections, from, pages, to)` in `app/core/logic/review.js`: new sections, never mutating, every
  page kept somewhere; both sections re-classified by WO-4.5's rules.
- **On the review screen**: select pages in a section's strip and move them to the section before or after,
  or to any section; merge any two neighbours (WO-4.8's `merge`, offered for every section, not only
  `cover_unread`). **Undo** for the last change, of any kind, WO-4.8's included.
- `tools/tests/review.test.mjs` extended: moves keep `tally()` balanced; nothing is mutated.

**Acceptance**
- [ ] Moving two pages to the previous section updates both sections' counts, names and flags, and
      `tally()` balances.
- [ ] Merging two ready sections gives one, re-checked by WO-4.5's rules, and `tally()` balances.
- [ ] Undo restores the previous sections exactly, after a move, a merge, a split or an assignment.
- [ ] `node tools/test.mjs` passes.

**If trimmed at a review**, WO-4.6's line 2 closes with WO-4.8 alone, and the roadmap line is reworded to
what WO-4.8 does.

---

## WO-4.9 — Mixed classes and assignments in one scan

**Ship** 1 · **Status** ✅ DONE — 2026-12-23 · **Size** S · **Depends on** WO-4.7
**Closes roadmap** Phase 4 → "Mixed classes and mixed assignments in one scan."

**Why it exists.** The code carries the assignment and the student, not the class, so one scan can hold a
stack of make-ups from three classes and two assignments (DESIGN.md § QR payload). The logic already allows
it; the screen has to make it readable.

**Deliverables**
- The review groups sections by assignment, then class, with a heading for each, when a scan holds more than
  one; the class of each student is looked up from the roster (a student in two classes is shown under the
  class whose print job printed this assignment for them).
- The "class norm" for WO-4.5's soft length flag is computed per assignment, not across the whole scan.
- Tests: a scan of two assignments across three classes.

**Acceptance**
- [x] A mixed scan shows each assignment and class as its own group, with the right counts.
- [x] The soft length flag compares a section only with others of the same assignment.
- [x] `node tools/test.mjs` passes.

---

## WO-4.10 — Memory, measured and said

**Ship** 2 · **Status** ⏳ DEFERRED — 2026-12-22 *(moved past Ship 1 by the owner: WO-4.2 already keeps memory flat; what is left is the measuring and the sentence)* · **Size** S · ✂ · **Depends on** WO-4.2, WO-4.7 · *revised 2026-12-16
from the field test, and cut down the same day: the reused canvas and `page.cleanup()` moved into WO-4.2,
leaving the measuring and the sentence. It is a trim candidate at the Dec 23 review* ([`../../docs/field-test-2026-12-16.md`](../../docs/field-test-2026-12-16.md) § For WO-4.2 and
WO-4.10)*
**Closes roadmap** Phase 4 → "Memory: one reused canvas, render the crop not the page where possible, release
each page. State the limit found in the field test in the app's own words."

**Why it exists.** rubricPrint's memory was native, in canvases and pdf.js's rendering, and capping the
JavaScript heap made it worse (§ Known limits). A browser tab that runs out does not fail politely: it
reloads, and the review is gone. So the reader keeps memory flat, and the app says plainly how big a scan
it has been seen to handle.

**What the field test settled (2026-12-16).**
- **The crop path is already light.** A 62-page scan (30 students, two pages each, plus one extra sheet)
  peaked at about **228 MB** in Chrome's Task Manager, and the JS heap at 144–182 MB, settling at 87–105 MB.
  It took about 6 s, under 0.17 s for any one page. rubricPrint's ~1.7 GB for 35 students was Node
  rendering whole pages; WO-3.4's reader already renders only the crop.
- **No limit was found.** 62 pages was the largest scan tried, not the most this laptop can take, so the
  app can't yet state a limit "found in the field test". It states what was **tried**, and the larger runs
  below supply the rest.
- **The deep pass wasn't exercised** (no cover needed it), so its memory is unmeasured. Under WO-4.2's
  revision it runs only on a short count, but a run where it does run is the worst case to measure.
- **How to measure:** Chrome's Task Manager, "Memory footprint" for the tab, read by hand. This Chrome has no
  `performance.measureUserAgentSpecificMemory()`, and the JS heap figure is a rounded hint that misses
  canvas and image memory.

**Reference.** rubricPrint § Known limits (the three untested fixes: render the crop, `page.cleanup()` per
page, one reused canvas); the field-test record above.

**Deliverables**
- **Measured** on the laptop, by Task Manager, in `TESTING.md`. Three scans:
  - a class-sized scan (the field test's 62 pages will do);
  - a stack of about 200 pages (several classes, or a five-page assignment);
  - a class where several covers need the deep pass, fed upside down.
- **Said in the app**: on the File screen, one plain sentence from those measurements, e.g. "Scans of up to
  about N pages have been read on this laptop. Scan a larger stack in parts." N is the largest scan
  measured, never a guess.
- If the scan is over N pages, the File screen says so before reading starts, and lets the teacher go ahead
  anyway.

**If trimmed** (the Dec 23 review): the File screen still states the field test's size in a fixed sentence,
"Scans of up to about 60 pages have been read on this laptop.", added by the File screen's own work order,
and there's no over-size warning.

**Out of scope**
- Making the field test's numbers smaller for their own sake: 228 MB for a class is not a problem on the
  laptop. The work is keeping memory flat as the stack grows, and saying the size honestly.

**Acceptance**
- [ ] Peak memory for each of the three scans is recorded in `TESTING.md`. On the crop path it does not grow
      with page count: the 200-page scan's peak is within reach of the class scan's, not three times it.
- [ ] The File screen states the size in plain words, matching `TESTING.md`.
- [ ] An over-size scan is warned about, not refused.
- [ ] `node tools/test.mjs` passes.

---

## WO-4.11 — Already filed, shown as `(2)`

**Ship** 1 · **Status** ✅ DONE — 2026-12-22 · **Size** S · **Depends on** WO-4.7
**Closes roadmap** Phase 4 → "Students already filed for this assignment marked `(2)` from the record."

**Why it exists.** A resubmission, or a make-up after a first attempt, is filed beside the first, never over
it. The teacher should see that before confirming, and the count must come from the app's own record, because
the app cannot list the folder (DESIGN.md § Direction; data-model.md § Filings).

**Reference.** data-model.md § Derived, never stored (the suffix rule: 0 earlier filings → none, 1 → `(2)`,
2 → `(3)`).

**Deliverables**
- `suffixFor(filings, studentId, assignmentId)` in `app/core/logic/naming.js`, from the record, Node-tested;
  the review's file name uses it, and the section shows "Already filed once: this will be (2)".
- Two sections for the same student and assignment in one scan are both held as `duplicate_code` (WO-4.5);
  if the teacher confirms both, the second is numbered after the first.

**Acceptance**
- [x] With one earlier filing in the record, the section's file name ends `(2)` and says why.
- [x] With none, there is no suffix.
- [x] The suffix is computed from the record only; no request goes to Drive (the network panel).
- [x] `node tools/test.mjs` passes.

*The second Deliverable's numbering is built and tested (`suffixesFor`), but until WO-4.14 no control on the
screen lets the teacher confirm both (WO-4.11's verdict, 2026-12-22).*

---

## WO-4.14 — Keep both copies

**Ship** 1 · **Status** ✅ DONE — 2026-12-22 · **Size** S · **Depends on** WO-4.11 · *opened 2026-12-22,
from WO-4.11's verdict. It builds on WO-4.8's code (`judge()`, `splitAt()`, `assign()`, the held rows), all of
it in; it does not wait for WO-4.8's paper check.*
**Closes roadmap** (no box): it makes WO-4.11's second Deliverable reachable ("if the teacher confirms both,
the second is numbered after the first").

**Why it exists.** Two sections for one student and assignment in one scan are both held as `duplicate_code`
(WO-4.5), because a reprint, a double-feed and two real submissions look the same to the app (rubricPrint
§28). Today the teacher can say which one is the real copy by excluding the other or assigning it to someone
else, but cannot say that **both** belong to this student. An excluded section is never filed. So a student
who really handed in two, such as a draft and a final or a make-up stapled behind the first attempt, loses
the second until it is scanned again. §28 forbids the app from picking one; it does not stop a person from
deciding. This control is the person deciding. It is not a deferral candidate, because the only workaround
is a rescan.

**Reference.** rubricPrint `docs/decisions.md` §28 (the `duplicate_code` row); WO-4.5 (`quarantine.js`);
WO-4.8 (`review.js`: `judge()` and the hand-made marks `assigned` and `excluded`); WO-4.11 (`suffixesFor`
numbers a pair in page order, excluded sections never counted); data-model.md § Derived, never stored.

**Deliverables**
- In `app/core/logic/review.js`, pure and never mutating:
  - `keepBoth(sections, i)` marks `keptBoth: true` on every section of section *i*'s student-and-assignment
    pair that is not excluded. It throws if section *i* is not one of such a pair.
  - `holdBoth(sections, i)` takes that mark off the same sections.
- `judge()` drops `duplicate_code` from a section only when **every** non-excluded section of its pair
  carries `keptBoth`. A third section for the pair that appears later, from a split and an assign, therefore
  holds all of them again until the teacher decides again.
- Keeping both clears only the duplicate hold. No folder, Short or an unknown assignment still holds a
  section for its own reason.
- **On the review screen:**
  - A `duplicate_code` row gets **"Both are theirs"**, next to the existing exclude and assign.
  - Its held line names all three choices instead of "Neither is filed until you say which is which".
  - Once kept, the rows show their file names in page order, using WO-4.11's numbering and reason lines.
    With nothing filed before, the first has no suffix and the second ends `(2)`.
  - Each kept row offers **"Hold again"**, which calls `holdBoth()`. It is there because WO-4.13's undo may
    be deferred.
  - Each change ends in `paintFile()`.
- **Tests:**
  - `tools/tests/review.test.mjs`: `keepBoth` and `holdBoth` keep `tally()` balanced and mutate nothing;
    `holdBoth` restores the sections exactly; the other holds survive; a third section of the pair holds
    all of them again.
  - `tools/tests/file-review.test.mjs`: the kept pair's file names and reason lines, both against the plain
    review-30 year and against the filed year, where Rowan, Cleo is filed twice and a kept pair becomes
    `(3)` and `(4)`.
- **A scan to test it on:** `node tools/make-review-scan.mjs --duplicate` writes
  `data/review-30-scan-duplicate.pdf` (not committed). In it, one student's cover and pages appear twice,
  each copy whole. Record the new option in `data/samples/README.md` and in the script's header.

**Out of scope**
- Merging the two copies into one file. That is WO-4.13's merge.
- Guessing that a pair is a double-feed, for example from identical pages. §28: the app does not pick.
- Anything at upload time. WO-5.4 and WO-5.5 number from the record as each filing lands.
- Any change to the record. A review writes nothing (core-contract.md § 3), so `keptBoth` lives on the
  sections only.

**Acceptance**
- [x] "Both are theirs" on either of two `duplicate_code` sections makes both ready when nothing else holds
      them. They are numbered in page order: no suffix and `(2)` when nothing was filed before, and `(3)`
      and `(4)` for a student already filed twice.
- [x] A section that also fails another check (no folder, Short) is still held for that reason after
      "Both are theirs".
- [x] A third section for the same pair, made later by a split and an assign, holds all three again.
- [x] "Hold again" puts both sections back to `duplicate_code` exactly. `tally()` balances after every step,
      and nothing is mutated.
- [x] `node tools/test.mjs` passes.

---

## WO-4.12 — A cover seen but not read

**Ship** 1 · **Status** ✅ DONE — 2026-12-22 · **Size** S · **Depends on** WO-4.2 · *opened in WO-4.2 2026-12-16;
decided by the owner and split out 2026-12-21*
**Closes roadmap** Phase 4 → part of "🚩 Quarantine, don't refuse: unreadable code …", with evidence in place
of a guess.

**Why it exists.** A cover whose code is never decoded would join the previous student's section, and
WO-4.5 can only guess at that from length (`may_hold_missing`, a soft flag, because an absent student next
to a long writer looks the same). The direct signal is a page where the deep pass sees a QR code's finder
squares but can't decode it. Reported as `path: 'seen'`, with no text, it starts a section held as
`cover_unread`, and the teacher confirms whose it is from the cover's name block, shown cropped, as ZipGrade
does (WO-4.8).

**A false "seen" costs one click, not a misfiling.** A student's drawing taken for a code shows up as a held
section whose crop is plainly not a name, and "Not a cover" merges it back (WO-4.8). So the rule leans
towards catching a real cover, and a miss still falls back on the length flag. That is also why this is its
own work order: WO-4.2, which the rest of the phase waits on, is not held up by tuning a detector, and if
this slips, Ship 1 still has the length flag.

**Reference.** WO-4.2's `readScan()` and its deep pass; `app/core/logic/split.js` (WO-4.3) and
`quarantine.js` (WO-4.5); qr-spec.md § 5 (the name block, for WO-4.8); the field-test scan kept in `data/`.

**Deliverables**
- **`path: 'seen'`** in `readScan()`: only the deep pass reports it, on a page where it found no code but
  did find a QR code's three finder squares (the 1:1:3:1:1 run pattern, in an L). It lives in
  `app/core/pdf/` with no new library; if one is needed after all, docs/libraries.md changes in the same
  change. `text` is null.
- **The split takes it** (`split.js`, `quarantine.js`): a page marked seen (`splitPages` accepts
  `{ seen: true }` beside a string or null) starts a section with no code and the issue `cover_unread`, so
  the pages after it are not handed to the previous student. `quarantine.js` holds it as it holds
  `unreadable_payload`. Their tests gain the case, and docs/data-model.md's list of reasons gains the name.
  It is its own reason, not `unreadable_payload` (a code that decoded but breaks qr-spec.md § 1), because
  WO-4.8 shows the name crop for it.
- On `/spike/pdf-check/`: the count of `seen` pages beside the count on each path.

**Out of scope**
- The confirm step on screen (WO-4.8). Changing the crop window, the deep pass or its resolution (WO-4.2).

**Acceptance**
- [x] A cover whose code's data is defaced but whose three finder squares are intact comes back
      `path: 'seen'` with `text` null. A page with no code at all comes back `none`, and a decoded cover
      keeps `crop` or `deep`.
- [x] `seen` is reported only by the deep pass: with `expected` met by the crop, no page is `seen`.
- [x] `splitPages` starts a `cover_unread` section at a seen page, and the pages after it stay in that
      section. `classify()` holds it, never ready. The pages still balance: in `quarantine.test.mjs`, every
      page is in exactly one section and ready + unresolved = scanned. *(Revised 2026-12-22 from "`tally()`
      still balances": `tally()` is WO-4.6's, and its Acceptance now carries the `cover_unread` case.)*
- [x] 🙋 On the field-test scan, the work pages give no `seen`, or each one that does is listed in
      `TESTING.md` with what the page shows.
- [x] `node tools/test.mjs` passes, and the seam check passes.

---

## WO-4.15 — Choose the assignment when a scan holds more than one

**Ship** 1 · **Status** ✅ DONE — 2026-12-23 · **Size** S · ✂ · **Depends on** WO-4.8, WO-4.9 · *opened 2026-12-23,
from WO-4.9's verdict and its desk check*
**Closes roadmap** (no box): it makes Phase 4's "Mixed classes and mixed assignments in one scan" safe for
the held sections that "Split a section, assign an unresolved range…" hands to a student.

**Why it exists.** A held section with no code of its own (`cover_unread`, `split_off`, leading pages) is
assigned under the assignment `assignmentFor()` (WO-4.8, `app/core/logic/review.js`) finds: its own code's,
else the nearest coded section before it, else after it. In a one-assignment scan that is always right. In a
mixed scan (WO-4.9), a section at the boundary between two assignments is offered the wrong one, and the
Assign panel's missing list is that assignment's students. Once assigned, the row's line and file name show
the assignment, so the teacher sees it before confirming, but nothing lets them change it: the only way out
is Exclude and a rescan. The boundary rule infers nothing beyond a code starting a section (rubricPrint §3),
and a guess at the assignment is an inference.

**Reference.** WO-4.8 (`assignmentFor()`, `assign(section, studentId, assignmentId?)`, which already takes an
assignment; `file-review.js` `assignChoices()`); WO-4.9 (`reviewGroups()`, the mixed fixture and
`make-review-scan.mjs --mixed`); rubricPrint `docs/decisions.md` §3.

**Deliverables**
- **When the scan holds more than one assignment** (codes read for two or more), the Assign panel of a held
  section with no code of its own asks **which assignment** first, with none chosen: the scan's assignments
  first, then the year's others. Once one is chosen, the missing list and the search are that assignment's,
  as today, and `assign()` is handed it.
- A held section that has its own code (an excluded one, an unknown student) keeps its code's assignment, as
  today; so does every section of a one-assignment scan, whose panel is unchanged.
- The panel says which assignment the pages will be filed under, by title, before a student is picked.
- **Tests** (`tools/tests/file-review.test.mjs`, on the mixed fixture): a section split off at the boundary
  between the two assignments offers no assignment until one is chosen, then the chosen one's missing
  students; the assigned row's line and file name carry the chosen assignment; a one-assignment scan's panel
  is as before; `tally()` balances after each step. Extend `make-review-scan.mjs --mixed` or split the
  fixture in the test, whichever is smaller.

**Out of scope**
- Changing the assignment of a section already assigned: Exclude, then Assign again (WO-4.8), as today.
- Guessing the assignment from the cover's name crop or the page count.
- Any change to the record: a review writes nothing (core-contract.md § 3).

**Acceptance**
- [x] In a mixed scan, a held section with no code of its own can be assigned only after an assignment is
      chosen, and the row's line and file name then carry that assignment.
- [x] A section with its own code, and every section of a one-assignment scan, is assigned as before.
- [x] `node tools/test.mjs` passes.

## WO-4.16 — Confirm all ready leaves the ⚠ Long sections to you

**Ship** 1 · **Status** ✅ DONE — 2026-12-24 · **Size** S · 🚩 · **Depends on** WO-4.8, WO-5.8 · *opened 2026-12-24 by the
owner, from WO-5.10's verdict; runs before WO-5.10's real run*
**Closes roadmap** (no box): it closes a way past Phase 4's "suspicious length" check, before the first real filing.

**Why it exists.** A cover the reader neither read nor saw joins its pages to the section before it
(`quarantine.js` § LENGTH, "swallowed is soft too"). That section stays Ready with a ⚠ Long mark, **Confirm all
ready** ticks it with the rest, and the page sum still balances, so one student's work is filed in another's
folder. WO-5.10's rehearsal did exactly this, and its verifier reproduced it. Wrong-folder filing is Ship 1's one
absolute blocker (ROADMAP § The risk), and today the only guard is a step in the owner's run sheet.

**The rule kept.** Long stays **soft** (the owner, 2026-12-16): from length alone, a missed cover and a student who
added lined paper look the same. A long section is still Ready, still counted in pages ready, and still
confirmed with one tap. What changes is that the tap is its own, on its own row, not part of a sweep.

**Reference.** `app/core/logic/quarantine.js` § LENGTH (`longer_than_norm`, `may_hold_missing`); `app/shell/file.js`
`confirmAllReady()`, which already leaves out filed sections (WO-5.8); `app/shell/file-review.js` `paintReview()`,
`softWords()`, `reviewStatusWords()`; `design/RULES.md` BTN-03, BTN-04, A11Y-07; WO-5.10's result and verdict in
`.claude/dispatch/`.

**Deliverables**
- **Confirm all ready skips every section flagged `longer_than_norm`** (so `may_hold_missing` too), and leaves
  one already confirmed by hand as it is.
- **The screen says what was left and why**: beside the button and in the announcement, how many ⚠ Long sections
  still need their own look, for example "2 ⚠ Long sections are left for you: look at their pages, then confirm
  each one." The announcement no longer says "All" when some were left.
- **The button is disabled** once everything it would tick is ticked, even with long sections still open, and the
  line above says what remains. File N confirmed sections still files only what is confirmed.
- The ⚠ Long row's words say that Confirm all ready leaves it out. Its own **Confirm** and **Split…** are unchanged.
- **Tests** (`tools/tests/file-review.test.mjs`, and the counts in `file-send.test.mjs` that include a long
  section): a missed cover's swallowed section is not ticked by Confirm all ready and is not filed; it is ticked
  by its own Confirm; split and assigned, the sections that are no longer long are swept as usual.
- **`TESTING.md` § WO-5.10** corrected to match: steps 18 to 25 and any other step whose words or counts change.
  Its check of named sections against papers stays.

**Out of scope**
- Holding a long section, or changing `quarantine.js`, the norm or the sum.
- A missed cover that is not flagged long: with fewer than 3 sections of the assignment there is no norm. The
  count of named sections against papers (WO-5.10, step 23) stays the guard there.
- A dialog on Confirm all ready: one more tap for every run, soon tapped without reading.
- **Check against Drive** not noticing a moved file, and the unread cover panel's misleading line: both found in the
  same rehearsal, neither part of this.

**Acceptance**
- [x] With a cover missed so that its pages join the section before, Confirm all ready leaves that section
      unconfirmed, and filing then sends none of its pages.
- [x] The screen and the announcement give the number of ⚠ Long sections left, and neither says all are confirmed
      while one is not.
- [x] A ⚠ Long section is confirmed by its own Confirm in one tap, and stays Ready: the sum is the same before and after.
- [x] A scan with no ⚠ Long section behaves as before, wording included.
- [x] Checked in Chrome by Playwright on a scan with a missed cover, at desktop width and at 640 px.
- [x] `TESTING.md` § WO-5.10's steps match the screen.
- [x] `node tools/test.mjs` passes.
