**PASS**

WO-1.8 passes. All three Acceptance lines are verified, the tests and conformance check are clean, and no line needs a person. The work order has no screen, so I did not serve the app or open a browser.

## Acceptance

1. **✅ `node tools/test.mjs` runs the id tests and passes.** I ran it myself. It printed `ok    tools/tests/ids.test.mjs` among its 13 `ok` lines, ended `all passed`, and exited 0. Running `node tools/tests/ids.test.mjs` on its own printed 21 `ok` lines and no `FAIL`, exit 0. Every test the work order asks for is there:
   - **Every reason:** `empty`, `bad_character` and `too_long` are each tested.
   - **The byte edges:** 24 bytes pass and 25 fail (`ids.test.mjs:85-92`); 12 pass and 13 fail (`:94-101`).
   - **A non-ASCII letter:** `Nguyễn`, `José`, an emoji and a fullwidth digit all fail (`:103-113`).
   - **A forced clash:** `crypto.getRandomValues` is stubbed so the first draw is the taken `222222`; the code returns `AAAAAA` after exactly 2 draws (`:165-175`).
   - **10,000 draws:** all valid, all from the alphabet, all unique (`:152-163`).

2. **✅ The examples pass and the bad ids fail with the right reason.** Checked at `ids.test.mjs:48-55` (`K7M3QX`, `s_0a9z8y7x6w`, `a_k3j9x0q2mz` → `{ ok: true }`), `:66-71` (`2026|0042` → `bad_character`, `|`), `:73-76` (`Joy Adeyemi` → `bad_character`, space) and `:89` (25 `A`s → `too_long`, `bytes: 25, max: 24`). All passed in my run. I grepped `docs/qr-spec.md` and `docs/data-model.md`: `K7M3QX` (qr-spec:33, :114) is the only literal example id. The `s_…` and `a_…` ids are named in the work order.

3. **✅ `check-core.mjs` passes.** `node tools/check-core.mjs` printed `check-core: ok, 1 file(s) under app/core/, nothing reaches outside the core`, exit 0. `app/core/logic/ids.js` has no import. Grepping both `ids.js` files for `localStorage`, `fetch(`, `document.`, `window.` and `Math.random` found nothing outside comments.

**The rule matches the spec.** The regex `^[A-Za-z0-9._-]$` and the limits 24 and 12 (`app/core/logic/ids.js:39-42`) match qr-spec.md:24-26. Comparison is exact and case-sensitive. The id is never trimmed or re-cased: the work order's Trap holds, and `ids.test.mjs:127-136` pins it. Codes are drawn with `crypto.getRandomValues` using rejection sampling, never `Math.random` (`app/shell/ids.js:36-48`). The code alphabet matches data-model.md:202.

## Mechanical pass

- **`node tools/test.mjs`:** 13 `ok` lines, `all passed`, exit 0.
- **`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`:** `0 violations · 1 warning` (the existing SHAPE-01 warning at `mockups/interface.html:96`), `PASS`, exit 0.
- **`git status --short`:**
  - modified: `TESTING.md`, `app/sw.js`, `plans/work-orders/phase-1-shell-store-roster.md`
  - new: `.claude/dispatch/WO-1.8-brief.md`, `.claude/dispatch/WO-1.8-result.md`, `app/core/logic/ids.js`, `app/shell/ids.js`, `tools/tests/ids.test.mjs`
- **`git log -1`:** `9a9eefb WO-1.7…`, the same commit the brief started from. Nothing was committed or pushed.
- **Standing sweep:** none of the new files has a dependency manifest, colour-scheme or theme switch, CSS custom property, `localStorage` use, URL, `.env` file or student data. The test fixtures are fictional or the examples printed in the spec.

## Boundaries

- **Out of scope (any screen) was honoured.** No screen imports either file.
- **`app/sw.js` (2 SHELL entries, CACHE v4 → v5) is not in the deliverables, but it is not scope creep.** The standing test `tools/tests/sw.test.mjs:161-164` requires every file `app/` ships to be on SHELL, with a cache bump. Without this change the suite fails. I'm noting it so you know about it.
- **Ticks:** the phase file's Acceptance boxes are unticked. `TESTING.md` ticks all three lines with evidence; none is a 👤 line, and the brief asked for that section. The phase file's one-line change is Status → `🔍 AWAITING VERDICT`. The implementer says it was already there before they started, which fits the orchestrator setting it. CHANGELOG and ROADMAP are untouched.
- **Why it exists still holds.** Checking is in the core and minting is in the shell.

## Fixture assumption

- **25-byte test is all ASCII.** The 25-byte id is all ASCII, the one case where character length equals byte length, so a length/bytes mix-up could not show there. The code doesn't depend on that: a non-ASCII character is refused as `bad_character` before length is checked, so by the time `.length` is used it really is the byte count. The emoji test (`:109`) covers the surrogate-pair case.
- **10,000-draw uniqueness test can't catch a biased generator.** `taken` grows with each draw and clashes are redrawn, so the draws are unique by construction. A stuck generator would still throw at 1,000 redraws (tested at `:185-187`). Bias is covered separately by the rejection test (`:177-183`).

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md` (preamble and WO-1.8)
- `c:\dev\portfolios\.claude\dispatch\WO-1.8-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-1.8-result.md`
- `c:\dev\portfolios\app\core\logic\ids.js`
- `c:\dev\portfolios\app\shell\ids.js`
- `c:\dev\portfolios\tools\tests\ids.test.mjs`
- `c:\dev\portfolios\tools\tests\sw.test.mjs` (SHELL and bump rules)
- `c:\dev\portfolios\app\sw.js`, `c:\dev\portfolios\TESTING.md` (diffs)
- `c:\dev\portfolios\docs\qr-spec.md` and `c:\dev\portfolios\docs\data-model.md` (id lines)

## What comes next

Row 9 is **WO-1.9, CSV import and the Roster screen** (L, 🚩). It depends on WO-1.5, WO-1.7 and WO-1.8:
- WO-1.5 and WO-1.7 are done and committed (`da7a98d`, `9a9eefb`).
- WO-1.8 passes here but is not committed. Once you approve and commit it, all three are met and WO-1.9 is unblocked.

It is the first work order that puts student names on a page, and the phase's ordering rules for that are satisfied.
