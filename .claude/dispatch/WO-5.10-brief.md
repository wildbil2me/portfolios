# WO-5.10 brief — The Ship 1 run

Written 2026-12-24 by the wo-orchestrator. You prepare this one work order's sitting and nothing else.

## 1. The work order, in full

Quoted from `plans/work-orders/phase-5-file-to-drive.md`:

> ## WO-5.10 — The Ship 1 run
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** every Phase 2–5 work order except WO-2.2 · *WO-2.2 excepted by the owner, 2026-12-24: it stays open for its real revoke only (line 4)*
> **Closes roadmap** Phase 5 → "🚩 **Ship 1 run**: one real class, one homework assignment, end to end, every
> page reconciled, the filed PDFs opened and checked in three students' folders."
>
> **Why it exists.** Ship 1 is judged on criteria, on the real run, not on how finished it feels (ROADMAP § What
> "Ship 1" means). This work order is that run, done once, recorded, and handed to WO-G1 as its evidence.
>
> **Reference.** ROADMAP § What "Ship 1" means; gates.md WO-G1; rubricPrint §13 (grade the paper, then scan).
>
> **Deliverables**
> - **The owner's sitting** (👤), on the laptop, on the live site, with one real class and a homework
>   assignment (a low-stakes first run, rubricPrint's laddered rollout):
>   1. A backup downloaded first.
>   2. Folders confirmed for the class (no student with "no folder yet").
>   3. Printed, duplex, preflight passed; sheets handed out and collected.
>   4. Graded on paper, then scanned at 300 dpi.
>   5. Reviewed: every unresolved section resolved or left unresolved on purpose; the arithmetic checked by
>      hand against the scan's page count.
>   6. Filed.
>   7. **Three students' folders opened in Drive** (from the teacher's account), each filed PDF opened and
>      checked page by page against the paper.
>   8. A backup downloaded after.
> - **`TESTING.md` § WO-5.10**: the date, the class size and page counts, the arithmetic, every unresolved
>   section and what was done with it, any refusal, and the three checks, **with no student names**.
> - The paper and the scan kept until all filed copies have been checked (a desk rule, written in the record).
>
> **Acceptance**
> - [ ] 🙋 One real class and one homework assignment are filed end to end, recorded in `TESTING.md` without
>       names.
> - [ ] 🙋 Pages ready + unresolved = scanned, checked by hand against the scan.
> - [ ] 🙋 Three students' filed PDFs are opened in their folders and match the paper, page for page.
> - [ ] 🙋 No file landed in a folder other than its student's (each filed file's folder, from the run report,
>       matches the student's folder on the Roster screen).
> - [ ] 🙋 At the same copier visit, WO-4.8's deferred check: a fictional cover with its code taped over,
>       printed at the copier's default (Fit to printable area), shows its whole name block on the review
>       screen (TESTING.md § WO-4.8, step 8). Noted in TESTING.md § WO-4.8.
> - [ ] `node tools/test.mjs` passes on the commit the run used.

## What this run can and cannot do (orchestrator's note, not part of the work order)

The run is the owner's: a real class, the school copier, real Drive. The class next meets on Jan 4, 2027, and the run is due by Jan 8.
**You cannot run it, and must not invent any of its results.** No agent touches the live site's data, the owner's Google account or a
real roster. What you build is what makes it a run the owner can carry out without looking anything up:

1. **`TESTING.md` § WO-5.10**: the owner's numbered steps, and a blank record to fill in.
2. **A rehearsal** of the same steps in Playwright on localhost with the fictional year and Google stood in, so that every button, tile
   and message the steps quote is what the app really shows. Quote the app's words from the screen, not from memory or older sections.

This is a preparation work order: **no app code is expected to change.** If the rehearsal finds a defect, do not fix it: report it in the
result, with how to reproduce it and whether it should stop the run. No Acceptance line can be ticked yet, the last included:
"the commit the run used" does not exist until the run. Report what `node tools/test.mjs` says now, as today's result only.

## 2. Read first

- `CLAUDE.md`; `plans/ROADMAP.md` § The risk, § Delivery plan and § What "Ship 1" means; `plans/work-orders/gates.md` WO-G1.
- `plans/work-orders/run-order.md` § At the Dec 23 review: the dates, and what is due before the first real filing.
- `TESTING.md`: § WO-4.8 (step 8, the taped cover), § WO-4.1 (the copier's settings as used), § WO-3.12 (printing), § WO-5.11, § WO-5.8 and
  § WO-5.9 (how desk steps are written here, and what the run report shows).
- `docs/field-test-*.md`: what the school copier did, and the settings that worked.
- `c:/dev/hwg-rubricPrint/docs/decisions.md` § 13 (grade the paper, then scan).
- The screens the steps go through: `app/index.html`, and in `app/shell/` the roster, print, file and settings files.

## 3. The state it starts from

- Last commit `cf23e57`, also `origin/main`. Tree clean but for this brief and the phase file's Status line.
  `node tools/test.mjs` on it: exit 0. `app/sw.js` holds `portfolios-shell-v61`.
- Every Phase 2-5 work order is DONE except WO-2.2 (excepted by the owner, line 4 still owed), and WO-4.10 and WO-4.13 (deferred to Ship 2).
- Filing is live at portfolios.hwgteach.com (WO-5.11).

### Points to settle, and report how

1. **The order across days.** Group the steps by when they happen: before Jan 4; at the copier; Jan 4 to 8; after filing. The backup → clear
   site data → restore proof is WO-G1's third line and due before the first real filing: include it as a step, credited to WO-G1. Check in the
   code exactly what clearing removes and what the restore brings back (sign-in, folders, print records), and warn to have the
   downloaded backup in hand and opened before clearing.
2. **The taped cover** is a fictional sheet from `/spike/pdf-check/` on localhost, scanned separately and read on localhost with the sample
   year. It must never mix with the real class's stack or year. Give its steps in full, or the exact place they are.
3. **The arithmetic by hand**: what the owner counts, on what, and what the screen shows. A blank page, a duplex back and a
   padded page all count as scanned pages: say so if that is what the code does.
4. **Line 4, the folder check**: how to compare the run report with the Roster screen, including a folder set by a pasted link.
5. **Three students**: suggest how to choose them so the check is worth most (say, one assigned by hand, if any).
6. **When to stop**: what the owner does if the arithmetic does not add up, a file is in the wrong folder, or filing is cut short. Use only
   what the app and Drive can really do.
7. **The record holds no names**, ids, folder links, scan names that identify, or report contents: counts and
   positions only. The report and backups stay out of the repo. Leave blanks marked as awaiting the run.
8. **WO-4.8's note**: TESTING.md § WO-4.8 step 8 is where that result is written. Do not fill it in.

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

The work order has no Out of scope list. WO-G1, WO-2.2's line 4 and WO-5.6's line 4 are not part of this one.

Conformance: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`. Give `node tools/test.mjs` a long
timeout. Python is not installed: use Node. Stop only servers and browsers you started, and leave no scan or PDF outside the git-ignored `data/`.

## 5. Where to report

- `TESTING.md`: `### WO-5.10 — The Ship 1 run` under `## Phase 5 — File to Drive`, after WO-5.9's section. Open it with one plain line
  saying how many things the owner has to run. List the Acceptance lines unticked, then the steps, then the blank record.
- `.claude/dispatch/WO-5.10-result.md`: what you wrote; what the rehearsal ran, and what it could not reach; how you settled each point in § 3;
  any defect found; each Acceptance line and what it still waits for; and a draft `CHANGELOG.md` entry if one is owed. Do not edit
  `CHANGELOG.md`, `ROADMAP.md` or the work order's Status.
