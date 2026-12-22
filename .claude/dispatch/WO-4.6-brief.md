# Brief — WO-4.6 The arithmetic on screen

Dispatched 2026-12-22 by the wo-orchestrator (`/wo next`: row 28 of `plans/work-orders/run-order.md`; rows
1–27 are done, apart from WO-2.2, which is 🔨 IN PROGRESS for a hand-run line owed with WO-5.6 and does not gate this).

## 1. The work order, quoted in full from `plans/work-orders/phase-4-split-review.md`

## WO-4.6 — The arithmetic on screen

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · 🚩 · **Depends on** WO-4.5, WO-4.7
**Closes roadmap** Phase 4 → "🚩 The arithmetic on screen: pages ready + pages unresolved = pages scanned."

**Why it exists.** It is the check a teacher can do by hand, on every run, without trusting the app: the
pages it will file plus the pages it is holding equal the pages in the scan. If the sum is ever wrong, a page
has vanished, and that must be impossible to miss (rubricPrint §28, Ship 1 criterion "Every page accounted
for").

**Deliverables**
- `tally(sections)` in `app/core/logic/`: `{ scanned, ready, unresolved }`, and a thrown error (a bug, by
  core-contract.md § 4) if `ready + unresolved !== scanned`.
- **On the review screen**, always visible: "64 pages ready + 6 unresolved = 70 scanned", recomputed after
  every change in WO-4.8.

**Acceptance**
- [ ] The sum shows on every review, and matches the scan's page count.
- [ ] After any move, merge, split or assignment (WO-4.8, once built), it is recomputed and still balances.
- [ ] A test shows `tally()` throws if a page is missing or doubled.
- [ ] With a `cover_unread` section held (WO-4.12), `tally()` counts its pages as unresolved and still
      balances. *(Added 2026-12-22, moved from WO-4.12; `tally()` may replace `quarantine.test.mjs`'s
      `balances()` helper.)*
- [ ] `node tools/test.mjs` passes.


The phase's four rules (from the phase file's preamble) also bind it, rule 4 above all: **"The arithmetic is
on screen on every run: pages ready + pages unresolved = pages scanned."**

## 2. Read first

- `CLAUDE.md` (root), in full: the seam rules, no student data in addresses, the CSP, the `ARCH-10` fence.
- `docs/core-contract.md`, especially § 3 (a split and a review write nothing) and § 4 (what filing takes;
  a thrown error is a bug, not a user-facing condition).
- `docs/DESIGN.md` § Direction, and § Part 2 (splitting rules and the review screen).
- `docs/data-model.md`, for the shapes involved.
- `plans/work-orders/phase-4-split-review.md`: the preamble, WO-4.5, WO-4.7, WO-4.12 (what `tally()` counts),
  and WO-4.8 (which will call it after every change; WO-4.8 is not built yet, so its acceptance line here can
  only be met by making the recompute the one path every future change goes through, and saying so).
- rubricPrint `c:\dev\hwg-rubricPrint\docs\decisions.md` §28 (the run always finishes; every page accounted for).
- The style book: `design/RULES.md`, `design/tokens.json`, `design/style-guide.html`.
- The previous briefs/results/verdicts in `.claude/dispatch/` for WO-4.5, WO-4.12 and WO-4.7, for the shapes
  `classify()` returns and how the review screen renders them.

## 3. The state it starts from

- Last commit: `5d35630 WO-4.7: done — the review screen`. Tree clean.
- What earlier work orders left that this one touches:
  - `app/core/logic/split.js` — `splitPages(results)` (WO-4.3, WO-4.12): sections `{ from, to, code, issue }`,
    `issue` among `leading_pages`, `unknown_format`, `unreadable_payload`, `cover_unread`.
  - `app/core/logic/quarantine.js` — `classify(sections, roster, assignments, prints)` (WO-4.5): each section
    gets `status` (`'ready'` | `'unresolved'`), `reason`/`reasons`, `pages`, etc.
  - `app/core/logic/blank.js` — `labelBlanks(sections, blank)` (WO-4.4).
  - `tools/tests/quarantine.test.mjs` ~line 270 has a hand-written `balances(rs, scanned)` helper, commented
    "The arithmetic WO-4.6's tally() will hold to, checked here by hand until it exists". The work order says
    `tally()` may replace it.
  - `app/shell/file-review.js` — `reviewCounts(rows, scanned)` (~line 250), commented "The page sum,
    ready + unresolved = scanned, is WO-4.6's, and not here." The review's stat tiles currently read
    pages scanned / sections ready / sections unresolved / blank pages (`tools/tests/file-review.test.mjs`
    asserts `'60Pages scanned28Ready2Unresolved30Blank, kept'`). Note that tile counts **sections**; the sum
    this work order adds counts **pages**. Keep the two from being confused on screen.
  - `app/shell/file.js` renders the File screen and announces the read result through the live region.
  - `app/sw.js` `CACHE` is `portfolios-shell-v45`, and its SHELL list is hand-maintained: a new shell file
    goes in the list and the cache version goes up when any shell file changes (rules at the top of `sw.js`).
  - `tools/tests/addresses.test.mjs`: this work order should add no address.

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

(This work order has no **Out of scope** list. Treat WO-4.8's move/merge/split/assign, WO-4.10's memory
measurement and WO-4.11's `(2)` as out of scope: build none of them.)

## 5. Where to report

- Your report: `.claude/dispatch/WO-4.6-result.md` — what you built, each Acceptance line with the command or
  file that proves it, what you could not prove (hand-run lines), and anything you deviated on and why.
- `TESTING.md`: add `### WO-4.6 — The arithmetic on screen` under `## Phase 4 — Split & review a scan`
  (after WO-4.7's section), with the automated checks and the hand-run steps ("At the desk") the owner must
  run, naming the device.
- A `CHANGELOG.md` entry is the orchestrator's to draft; do not tick roadmap boxes.
