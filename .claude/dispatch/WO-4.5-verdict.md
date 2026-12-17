**PASS**

I checked WO-4.5 against the revised work order now in `plans/work-orders/phase-4-split-review.md`. In the revision dated 2026-12-16 and marked as the owner's call, `may_hold_missing` is a soft flag and the section stays ready. Every Acceptance line checks out, and the mechanical pass is clean. There is nothing for a person to check on a device. One risk the fixtures never exercise is described under the fixture assumption below. It is not a failure against the lines as written, but the owner should decide on it before WO-4.7 puts names on screen.

Two points of context:
- `.claude/dispatch/WO-4.5-verdict.md` already exists. It is a PASS on the version before the revision.
- `.claude/dispatch/WO-4.5-result.md` is stale. It still says a section that swallowed a neighbour "is held as `suspicious_length`", which the code no longer does. I graded the code and the work order, not the report.

## Acceptance

1. **✅ Each reason has a test, and the tests pass.** I ran `node tools/tests/quarantine.test.mjs`: 22 `ok` lines, no `FAIL`, exit 0. Every reason has its own test in `tools/tests/quarantine.test.mjs`:

   | Reason | Test lines | What it covers |
   |---|---|---|
   | `leading_pages`, `unknown_format`, `unreadable_payload` | 83–101 | Hand-made sections, and a scan put through `splitPages()` |
   | `unknown_student` | 103–111 | Includes a student from another year, with no year field read |
   | `unknown_assignment` | 120 | |
   | `duplicate_code` | 125–135 | Both sections held; the same student on two assignments is not a duplicate |
   | `suspicious_length`, short (firm) | 137–171 | Includes padded copies and picking the newest print by moment |
   | longer than the norm (soft) | 179 | |
   | `may_hold_missing` | 207 | |
   | `no_folder` | 261 | Folder `null`, absent, and `''` |
   | several reasons on one section | 270 | |

2. **✅ A dropped student's sheet is `ready`, not `unknown_student`.** Test lines 113–118 use `D6E2FG`, a student who is on no class's roster, and get `ready` with no reasons. The code looks students up only in `roster.students` (`quarantine.js:182`) and never reads `classes`.

3. **✅ An absent student holds nothing back.** Test lines 290–315: 30 students printed, `ST0012` absent, lined paper added to ten sections. The result is 29 sections, 29 `ready`, 0 `unresolved`, and the pages add up to the scan. Lines 223–240 cover an absent student next to a long writer: nothing is held.

4. **✅ Short, long and may-hold-missing.**
   - **Short is held:** `quarantine.js:240`. A 3-page section against a 4-page print is `suspicious_length`, and 4 or 6 pages is ready (test 137–145).
   - **Long is flagged, not held:** `quarantine.js:243–244` only adds the `longer_than_norm` flag (test 179–188).
   - **Long enough to hold a missing classmate:** `quarantine.js:245–250` adds `may_hold_missing` and `swallowed` without adding a reason, so the section stays `ready`. Test 207–221 shows `flags: ['longer_than_norm','may_hold_missing']`, `swallowed: ['J4R8TW']`, status ready.
   - **On "their name":** `swallowed` carries student ids, not display names. The work order's deliverable defines naming as `swallowed`, and the core treats ids as opaque, so I count this as met. WO-4.7 will have to look up the names in the roster.
   - **Traps honoured:** no year field anywhere, and no soft flag ever holds a section.

5. **✅ `quarantine.js` imports only inside `app/core/logic/`, and the full suite passes.** The file has no `import` at all, and test lines 343–352 assert that. `node tools/test.mjs` printed `ok    check-core.mjs: 11 file(s) under app/core/`, every test file `ok` including `quarantine.test.mjs` and `sw.test.mjs`, and `all passed`, exit 0.

The deliverable for `docs/data-model.md` is also met: § Runs, lines 116–120, now lists `unknown_format` and `no_folder`.

## Mechanical pass

- **`node tools/test.mjs`:** `all passed`, exit 0, as quoted above.
- **Conformance** (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`): `0 violations · 1 warning` and `PASS`. The warning is the existing one at `mockups/interface.html:96` (SHAPE-01, border radius 9px), unrelated to this work order.
- **`git status --short`:** modified `TESTING.md`, `app/sw.js`, `docs/data-model.md` and the phase-4 file. New: the three WO-4.5 dispatch files, `app/core/logic/quarantine.js` and `tools/tests/quarantine.test.mjs`.
- **`git log -1`:** `77a07a6 WO-4.3: done…`, the commit the brief started from. Nothing was committed or pushed.
- **Standing sweep:**
  - No `package.json` or `deno.json`.
  - No colour-scheme or theme switch, CSS custom property, `localStorage`, network call or web address in `quarantine.js`. The `fetch` and `http` hits in `sw.js` are lines that were already there.
  - No `.env` file touched.
  - The test fixtures are made-up names inside the test file. Nothing was added under `data/samples/`.
- **No browser check:** this work order adds no screen.

## Boundaries

- **Out of scope respected.** The brief's implied list was: no screen, no tally, no resolving a section by hand, no writing to the record, no change to `split.js`. All honoured.
- **`sw.js`:** adds `./core/logic/quarantine.js` to the cached file list and bumps the cache to v30. The brief asked for exactly this.
- **Ticks are honest.**
  - The phase file's Acceptance boxes are all unticked, and its status reads "AWAITING VERDICT".
  - In `TESTING.md`, lines 2, 3 and 5 are ticked and the two revised lines (1 and 4) are left unticked with "re-verification owed". This verdict supplies that re-verification.
  - The work order has no 👤 lines.
- **The reasoning survived.** The run always finishes, and only firm reasons hold a section.
- **Phase-file edits:** the diff also adds an "Open, to decide…" paragraph to WO-4.2 and the revised deliverable and acceptance text in WO-4.5. Those are the orchestrator's or owner's edits, not code.

## Fixture assumption

For `may_hold_missing` to look right, every fixture has to be a first scan in which each printed student is either in the scan or absent. No fixture is a make-up scan, or a second scan of an assignment some students have already filed.

`missingNeighbours` (`quarantine.js:205–218`) counts as "missing" anyone printed in the class who has no section *in this scan*. `classify()` is given no filings, so it cannot tell "absent" from "already filed". I ran a probe (in my scratchpad, nothing added to the repo): 30 students printed, a make-up scan of 4 sections, one of them 6 pages against a norm of 2. Result: `ready`, `['longer_than_norm','may_hold_missing']`, and `swallowed` holds **26** ids, every classmate who filed earlier.

It holds nothing back, so the Acceptance lines stand as written. The literal text, "a printed classmate who has no section of their own", even allows it. But WO-4.7 would show 26 names under "may hold". The owner should decide before WO-4.7 whether `swallowed` should leave out students who already filed (that would need filings or WO-4.2's `expected` passed in) or only name the student next in print order.

A smaller variant: with several absent students, every one of them is named on any long section, wherever it falls in the stack.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-4-split-review.md` (read fresh), plus its diff
- `c:\dev\portfolios\app\core\logic\quarantine.js`
- `c:\dev\portfolios\tools\tests\quarantine.test.mjs`
- `c:\dev\portfolios\app\core\logic\split.js` (the section shape)
- `c:\dev\portfolios\docs\data-model.md` (diff)
- `c:\dev\portfolios\app\sw.js` (diff)
- `c:\dev\portfolios\TESTING.md` (§ WO-4.3 and § WO-4.5)
- `c:\dev\portfolios\.claude\dispatch\WO-4.5-brief.md`, `WO-4.5-result.md` and `WO-4.5-verdict.md`
- `c:\dev\portfolios\plans\work-orders\run-order.md`

## What comes next

Row 13 of `plans/work-orders/run-order.md` is **WO-5.1, "A save the core can wait for, and the run's open uploads"** (S, 🚩). It depends only on WO-1.18, which is ✅ DONE as of 2026-12-15, so it is unblocked.

Two notes on the order:
- Row 8, WO-2.2, is still 🔨 IN PROGRESS with one hand-run line owed.
- WO-4.5 also unblocks WO-4.7 (row 26) and WO-4.6 (row 27). Both still wait on WO-4.2.
