# Result — WO-4.3 The boundary rule

Implementer, 2026-12-16. Not committed, not pushed. No 👤 line exists in this work order.

## 1. Acceptance

1. **Every section starts at a page with a code, or is the leading section.** Met.
   `tools/tests/split.test.mjs` runs every case through `holds()`. It reads the page at each section's
   `from` with `readPayload()` and asserts the kind is `ours` (and `code` holds its ids), or `unknown_format`
   or `unreadable_payload` (and `issue` is that kind). The only exception is the leading section, which
   must be first, start at page 1 and start at no code. It also asserts that no later page inside a section
   carries a section-starting code. `node tools/tests/split.test.mjs` printed 18 `ok` lines and no `FAIL`,
   exit 0.
2. **`not_ours` never starts a section; `unknown_format` and `unreadable_payload` always do, marked.** Met.
   Tested cases:
   - A pasted web-address QR, in a section and before the first cover, starts nothing.
   - `pf1|…`, a leading space, `''` and `hello` start nothing either.
   - `PF2|…`, `PF2`, `PF`, `PF10|…` and `PF1:…` start `{ code: null, issue: 'unknown_format' }`.
   - Six broken `PF1|…` forms start `unreadable_payload` sections.
   - Pages after these sections are not given to the previous student.

   Mutation check, run by hand with the file restored afterwards (`git diff` shows split.js unchanged from
   what I wrote, and the test ran 18 ok again):
   - Letting `not_ours` start a section made 4 checks fail.
   - Letting the quarantine kinds start nothing made 6 fail.
3. **No page in two sections or in none (the test sums them).** Met. `holds()` checks three things on
   every case:
   - Every page is counted in exactly 1 section.
   - The sum of `to - from + 1` equals the scan's length.
   - The sections are contiguous from page 1.

   This includes the 210-page scan (sum 210, 30 coded sections in order, issues `leading_pages`,
   `unknown_format`, `unreadable_payload`) and 2,000 seeded random scans of 0–60 pages.
4. **`split.js` imports only inside `app/core/logic/`, and the seam check passes.** Met. It imports only
   `./payload.js`, and a test in split.test.mjs checks this. `node tools/check-core.mjs` printed
   `check-core: ok, 10 file(s) under app/core/, nothing reaches outside the core`, exit 0.
5. **`node tools/test.mjs` passes.** Met. It printed every file `ok` (including `split.test.mjs` and
   `sw.test.mjs`), then `all passed`, exit 0. Conformance
   (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`) printed
   `0 violations · 1 warning`, `PASS`, exit 0.

All five lines are ticked in `TESTING.md` § WO-4.3, each with its evidence.

## 2. Files changed

- `app/core/logic/split.js` (new): `splitPages(results)`.
- `tools/tests/split.test.mjs` (new).
- `app/sw.js`: `./core/logic/split.js` added to `SHELL`, `CACHE` bumped from v28 to v29, and a v29 note in
  the history comment.
- `TESTING.md`: `### WO-4.3 — The boundary rule` added at the end of Phase 4, after WO-4.1.

`plans/work-orders/phase-4-split-review.md` also shows as modified, but that was already the case before I
started (the orchestrator's Status line). I did not touch it.

## 3. Decisions the work order left open

- **Shape of `results`.** It is a plain array with one entry per page, in scan order. Entry i is page
  i + 1 and holds the decoded text (a string, exactly as decoded) or `null`. I chose this over
  `readPayload()` results so that the meaning of a code is decided in one place, `readPayload()` called
  inside `split.js`. WO-4.2's caller passes `pages.map((p) => p.text)`. It also keeps the split
  independent of WO-4.2's `{ page, path }` fields, which are not built yet. The shape is documented in the
  header of `split.js`.
- **`from` and `to`.** These are 1-based, inclusive page numbers. An empty scan returns `[]`.
- **What a section carries.**
  - Quarantine sections have `code: null` and the kind as `issue`.
  - The `issue` key is absent, not `undefined`, on sections that are `ours`.
  - The `readPayload()` detail (`why`, `field`) is not carried. WO-4.5 or WO-4.7 can call `readPayload()`
    again on the page.
- **`duplicate_code`.** `splitPages` keeps two codes for the same student as two sections and gives them
  no issue of its own. The test asserts they are never merged, including when they are back to back.
  Naming and holding them is WO-4.5's `classify()`. The work order lists only the three issues for the
  split, and the test's wording says "for WO-4.5".
- **Bad input throws a `TypeError`.** This covers a non-array, or an entry that is neither a string nor
  `null` (for example `undefined`, a number or an object), and the message names the page. This follows
  `readPayload()` and core-contract.md § 4.
- **Where rubricPrint differs.** `packets.mjs` left an unreadable code with the previous packet. This work
  order and qr-spec.md § 2 make it start a marked section. The header of `split.js` says so.
- **sw.js.** I put `split.js` on `SHELL` now, before any screen imports it, as WO-1.8, WO-3.1 and
  WO-3.3–3.5 did. That follows the header's rule 2: `sw.test.mjs` fails when a shipped file under `app/`
  is missing from `SHELL`. The list changed, so `CACHE` went to v29.

## 4. Out of scope, declined; conventions

- Declined:
  - Carrying `readPayload()`'s `why` and `field` on `unreadable_payload` sections.
  - Flagging `duplicate_code`, odd page counts or suspicious lengths in the split. rubricPrint's
    `packets.mjs` does these; they belong to WO-4.5.
  - Accepting WO-4.2's `{ page, text }` objects directly.
  - Any roster join.
- Conventions set:
  - The split input is decoded text or `null` per page.
  - Page numbers are 1-based.
  - Quarantine sections are `code: null` plus `issue`.
  - A test helper (`holds()`) asserts the invariants on every case. A seeded random check (an LCG, so it
    repeats) covers inputs the hand-written cases miss.
- One process note: an early shell command I wrote by mistake started a `python -` that waited on stdin.
  I killed it by its PID. It changed nothing (`sw.js` was still v28 afterwards), and I then made the sw.js
  edits with the Edit tool.

## 5. Draft CHANGELOG.md entry (under `## [Unreleased]`)

```
### Added
- The boundary rule (WO-4.3): `app/core/logic/split.js`, `splitPages(results)`, cuts a scan's pages into
  sections. A code that is ours starts a section and every page after it belongs to that student until
  the next code; nothing else is inferred (rubricPrint §3). A pasted QR (`not_ours`) starts nothing; an
  `unknown_format` or `unreadable_payload` code starts a section marked with that issue, so the pages after
  it never go to the previous student; pages before the first code are one `leading_pages` section.
  Tested in `tools/tests/split.test.mjs`, every page in exactly one section, a 210-page scan among the
  cases. The service worker's shell cache goes to v29 with `split.js` on its list.
```
