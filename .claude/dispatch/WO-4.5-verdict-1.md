**PASS**

Every Acceptance line checks out, the mechanical pass is clean, and no line needs a person at a device.

## Acceptance

1. **✅ Each reason has a test, and the tests pass.**
   - I ran `node tools/tests/quarantine.test.mjs`: 21 `ok` lines, no `FAIL`, exit 0.
   - Every reason has its own check in `c:\dev\portfolios\tools\tests\quarantine.test.mjs`:
     - lines 83-101: `leading_pages`, `unknown_format` and `unreadable_payload`, both from hand-made sections and from a scan run through `splitPages()`.
     - 103: `unknown_student`, including the other-year case.
     - 120: `unknown_assignment`.
     - 125: `duplicate_code`, with both copies held.
     - 137-171 and 207: `suspicious_length`.
     - 240: `no_folder`.
     - 249: a section with several reasons.

2. **✅ A dropped student's sheet is `ready`, not `unknown_student`.**
   - Test line 113: `D6E2FG` is in `students` but on no class, and comes back `ready` with no reasons.
   - The code only ever reads `roster.students` (`quarantine.js:183`), never `classes`.

3. **✅ An absent student holds nothing back.**
   - Test line 269: a class of 30 with one absent, run through `splitPages` and then `classify`. Result: 29 sections, 29 `ready`, 0 `unresolved`, and every page is inside a section.
   - My own probe (scratch script, not in the repo) gave the same answer:
     - absent student plus a classmate with 15 pages against a norm of 8: 0 unresolved;
     - a scan where the padding blanks were kept on some copies and skipped on others: 0 unresolved.

4. **✅ Short is held; long is ready with a soft flag unless it swallowed a missing neighbour.**
   - In the code:
     - `quarantine.js:241`: short is a firm hold.
     - `:244-253`: longer than the norm is only flagged `longer_than_norm`. It is held only when it is at least twice the norm, more than norm + 2, and a printed classmate has no section.
   - Tested:
     - lines 137-153: the short case, padded copies included;
     - 179: soft and still ready;
     - 207: swallowed, held, and the missing student named;
     - 221: long with nobody missing, a missing student from another class, and under twice the norm all stay soft.
   - This also honours the Trap "do not quarantine a soft flag".

5. **✅ `quarantine.js` imports only inside `app/core/logic/`, and the test suite passes.**
   - The file has no `import` at all, and test line 322 asserts that.
   - `node tools/test.mjs` printed `ok    check-core.mjs: 11 file(s) under app/core/`, every test file `ok` (`quarantine.test.mjs` and `sw.test.mjs` among them), then `all passed`. Exit 0.

## Mechanical pass

- **`node tools/test.mjs`**: `all passed`, exit 0. No SKIP.
- **Conformance** (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`): `0 violations · 1 warning` (the existing `mockups/interface.html:96` SHAPE-01 warning), `PASS`, exit 0.
- **`git status --short`**:
  - modified: `TESTING.md`, `app/sw.js`, `docs/data-model.md`, `plans/work-orders/phase-4-split-review.md`
  - new: `.claude/dispatch/WO-4.5-brief.md`, `.claude/dispatch/WO-4.5-result.md`, `app/core/logic/quarantine.js`, `tools/tests/quarantine.test.mjs`
- **Commits**: `git log -1` is still `77a07a6`, the brief's starting commit. Nothing was committed or pushed.
- **Standing sweep**:
  - no dependency manifest (the test run checks this);
  - no `prefers-color-scheme`, `data-theme`, CSS custom property, `localStorage`, DOM, network or `location` in `quarantine.js`;
  - test data is made-up ids inside the test file; nothing was added to `data/samples/`;
  - no `.env` is touched;
  - every changed file uses LF line endings, and `git diff --ignore-cr-at-eol` gives the same 4 files, +53/−5.
- **No screen** is in this work order, so I served nothing and opened no browser.

## Boundaries

- **Out of scope** (as the brief reads it: classifier, tests and the reason list only) was respected:
  - no screen, no arithmetic display, no resolving a section by hand, no writing the record;
  - `split.js` is unchanged.
- **`app/sw.js`**: adds `quarantine.js` to `SHELL` and moves the cache to `portfolios-shell-v30`. This follows the brief's own rule from WO-4.3, so I don't count it as extra work.
- **The phase file**: the only change is the Status line, now "🔍 AWAITING VERDICT". The result says the implementer left the phase file alone, so this is presumably the orchestrator's change. No Acceptance box is ticked there.
- **`docs/data-model.md` § Runs**: gains `unknown_format` and `no_folder`, as the work order asks.
- **TESTING.md** has `[x]` on all five lines. None of them is a 👤 line, and each piece of evidence is true; I re-ran it.
- **"Why it exists" survives**: the run finishes, and only a section the checks are unsure of is held.

**One finding the owner should act on (not a failure):** the "rubricPrint §28" citation points at nothing.
- I confirmed it: `c:\dev\hwg-rubricPrint\docs\decisions.md` has headings §1 to §12, then "Deliberately not built" and "Known limits".
- The length rule lifted from rubricPrint is real: `tools/lib/packets.mjs:105-107`, `median*2 && > median+2`.
- The citation appears in the work order, in DESIGN.md, in `data-model.md` § Runs, and in ROADMAP. The implementer was right to leave it alone.

## Fixture assumption

For a "swallowed" bug to hide, every long section in the fixtures would have to sit below twice the norm, which is true in the class-of-30 test (10 pages against 7). The dedicated swallowed test (6 against 2, a classmate missing) breaks that, and so does the other-class test.

What the rule cannot tell apart, by design: an absent student plus a classmate who handed in at least twice the norm of lined paper will hold that one section as "swallowed". That is the work order's own wording ("unless … swallowed a neighbour"), not a bug. WO-4.7 and WO-4.8 should expect it.

The newest-print fixtures do break the "list order equals time order" assumption: test lines 160 and 163-165 put the jobs out of order and in different time zones.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-4-split-review.md` (WO-4.5)
- `c:\dev\portfolios\.claude\dispatch\WO-4.5-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-4.5-result.md`
- `c:\dev\portfolios\app\core\logic\quarantine.js`
- `c:\dev\portfolios\tools\tests\quarantine.test.mjs`
- `c:\dev\portfolios\app\sw.js` (diff)
- `c:\dev\portfolios\docs\data-model.md` (diff)
- `c:\dev\portfolios\TESTING.md` (diff)
- `c:\dev\portfolios\docs\core-contract.md` (`folderId`, assignments)
- `c:\dev\hwg-rubricPrint\docs\decisions.md` (headings)
- `c:\dev\hwg-rubricPrint\tools\lib\packets.mjs`

## What comes next

Row 13 of `plans/work-orders/run-order.md` is **WO-5.1 "A save the core can wait for"** (S, 🚩). It depends on WO-1.18, which is ✅ DONE (2026-12-15), so its dependency is met.

Within Phase 4, WO-4.5 together with WO-4.2 unblocks WO-4.7, and WO-4.6 then waits on WO-4.7. WO-4.2 is still ⬜.

Nothing dispatched.
