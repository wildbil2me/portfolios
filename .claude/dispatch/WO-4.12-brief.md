# Brief — WO-4.12: A cover seen but not read

Dispatched 2026-12-22 by the wo-orchestrator (`/wo next`). You build this one work order, write its
`TESTING.md` section, and report. You never commit or push.

## 1. The work order, quoted in full from `plans/work-orders/phase-4-split-review.md`

## WO-4.12 — A cover seen but not read

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · **Depends on** WO-4.2 · *opened in WO-4.2 2026-12-16;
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
- [ ] A cover whose code's data is defaced but whose three finder squares are intact comes back
      `path: 'seen'` with `text` null. A page with no code at all comes back `none`, and a decoded cover
      keeps `crop` or `deep`.
- [ ] `seen` is reported only by the deep pass: with `expected` met by the crop, no page is `seen`.
- [ ] `splitPages` starts a `cover_unread` section at a seen page, and the pages after it stay in that
      section. `classify()` holds it, never ready. `tally()` still balances.
- [ ] 🙋 On the field-test scan, the work pages give no `seen`, or each one that does is listed in
      `TESTING.md` with what the page shows.
- [ ] `node tools/test.mjs` passes, and the seam check passes.

## 2. What to read first

- `CLAUDE.md` (the project's rules: the seam, buildless, no student data in the repo or any address).
- `plans/work-orders/phase-4-split-review.md`: the phase header (the four rules, and "memory is the real
  limit") and WO-4.2, WO-4.3, WO-4.5 and WO-4.8 for the code this one extends and the screen that will use it.
- `docs/qr-spec.md` § 2 (reading a code), § 4 (the crop window), § 5 (the name block), § 8 (the field test).
- `docs/core-contract.md` § 3 (a split and a review write nothing) and § 5 (what belongs in each folder),
  and the `README.md` in `app/core/pdf/` and `app/core/logic/`.
- `docs/data-model.md`: the list of quarantine reasons, which gains `cover_unread`.
- `docs/field-test-2026-12-16.md`: what the field test measured.
- `docs/libraries.md`, only if you conclude a library is needed (the work order says none should be).
- rubricPrint, `c:\dev\hwg-rubricPrint\docs\decisions.md` §3, §12, §28 and § Known limits, and
  `c:\dev\hwg-rubricPrint\tools\split.mjs` for the deep pass it lifts from. Read only; never edit rubricPrint.
- The style book in `design/` (`design/RULES.md` first) for anything visible on `/spike/pdf-check/`.

## 3. The state it starts from

- Last commit: `6324843 WO-4.2: done — read every page, the crop first, then the deep pass` (2026-12-22).
  The tree was clean apart from `.claude/dispatch/`.
- **WO-4.2** left `readScan()` in `app/core/pdf/read-scan.js`: every page through the crop; only if fewer
  covers than `expected` were found, a deep pass at 200 dpi on the pages that found none (Otsu, raw greys,
  then both turned 180°, stopping at the first decode). It returns the bare array `[{ page, text, path }]`,
  with `path` `'crop'`, `'deep'` or `'none'`. It reads through `app/core/pdf/read-code.js` and
  `app/core/logic/otsu.js`. Its tests are `tools/tests/read-scan.test.mjs` (a stand-in pdf.js page that
  draws real QR modules; the vendored jsQR decodes them), and its browser checks are the `read-scan-*`
  checks on `/spike/pdf-check/` (`app/spike/pdf-check/pdf-check.js`, `scan-report.js`, with
  `tools/tests/scan-report.test.mjs`). WO-4.2's report says it deliberately did not add `'seen'`; see
  `.claude/dispatch/WO-4.2-result.md` § 3 for the conventions it set (what counts as a cover found, which
  pages the deep pass skips, the lazy deep canvas, `onProgress`).
- **WO-4.3** left `splitPages` in `app/core/logic/split.js` (tests: `tools/tests/split.test.mjs`), taking a
  string or null per page. **WO-4.5** left `classify()` and `tally()` in `app/core/logic/quarantine.js`
  (tests: `tools/tests/quarantine.test.mjs`), which hold `unreadable_payload` and flag `may_hold_missing`.
- The field-test scans are in `data/` (`data/scan_wtoomey_2026-12-16-08-11-54.pdf` and
  `data/scan_wtoomey_2026-12-16-08-31-22.pdf`). They are real student work: read them locally for the 🙋
  line's evidence only, never copy them, a crop of them, or any name from them into the repo, a test fixture,
  `TESTING.md` or your report. Describe a page by its page number and what kind of mark it shows, never by
  whose it is.
- `app/sw.js`'s cache version is bumped by each work order that changes a published file.
- `TESTING.md` has `## Phase 4 — Split & review a scan`, with `### WO-4.1`, `### WO-4.2`, `### WO-4.3` and
  `### WO-4.5` sections so far.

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

- Your report: `.claude/dispatch/WO-4.12-result.md` — each Acceptance line with its evidence (a command
  and its output, or a file and line), the files changed, the decisions the work order did not settle, what
  you declined as out of scope, and a draft `CHANGELOG.md` entry. Do not tick a 🙋 line.
- `TESTING.md`: add `### WO-4.12 — A cover seen but not read` under `## Phase 4 — Split & review a scan`,
  with its hand-run steps for the owner (for the 🙋 line: how to run the field-test scan through
  `/spike/pdf-check/` and read off the `seen` count).
