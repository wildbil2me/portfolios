# WO-4.16 brief — Confirm all ready leaves the ⚠ Long sections to you

Written 2026-12-24 by the wo-orchestrator. You build this one work order and nothing else.

## 1. The work order, in full

Quoted from `plans/work-orders/phase-4-split-review.md`:

> ## WO-4.16 — Confirm all ready leaves the ⚠ Long sections to you
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · 🚩 · **Depends on** WO-4.8, WO-5.8 · *opened 2026-12-24 by the
> owner, from WO-5.10's verdict; runs before WO-5.10's real run*
> **Closes roadmap** (no box): it closes a way past Phase 4's "suspicious length" check, before the first real filing.
>
> **Why it exists.** A cover the reader neither read nor saw joins its pages to the section before it
> (`quarantine.js` § LENGTH, "swallowed is soft too"). That section stays Ready with a ⚠ Long mark, **Confirm all
> ready** ticks it with the rest, and the page sum still balances, so one student's work is filed in another's
> folder. WO-5.10's rehearsal did exactly this, and its verifier reproduced it. Wrong-folder filing is Ship 1's one
> absolute blocker (ROADMAP § The risk), and today the only guard is a step in the owner's run sheet.
>
> **The rule kept.** Long stays **soft** (the owner, 2026-12-16): from length alone, a missed cover and a student who
> added lined paper look the same. A long section is still Ready, still counted in pages ready, and still
> confirmed with one tap. What changes is that the tap is its own, on its own row, not part of a sweep.
>
> **Reference.** `app/core/logic/quarantine.js` § LENGTH (`longer_than_norm`, `may_hold_missing`); `app/shell/file.js`
> `confirmAllReady()`, which already leaves out filed sections (WO-5.8); `app/shell/file-review.js` `paintReview()`,
> `softWords()`, `reviewStatusWords()`; `design/RULES.md` BTN-03, BTN-04, A11Y-07; WO-5.10's result and verdict in
> `.claude/dispatch/`.
>
> **Deliverables**
> - **Confirm all ready skips every section flagged `longer_than_norm`** (so `may_hold_missing` too), and leaves
>   one already confirmed by hand as it is.
> - **The screen says what was left and why**: beside the button and in the announcement, how many ⚠ Long sections
>   still need their own look, for example "2 ⚠ Long sections are left for you: look at their pages, then confirm
>   each one." The announcement no longer says "All" when some were left.
> - **The button is disabled** once everything it would tick is ticked, even with long sections still open, and the
>   line above says what remains. File N confirmed sections still files only what is confirmed.
> - The ⚠ Long row's words say that Confirm all ready leaves it out. Its own **Confirm** and **Split…** are unchanged.
> - **Tests** (`tools/tests/file-review.test.mjs`, and the counts in `file-send.test.mjs` that include a long
>   section): a missed cover's swallowed section is not ticked by Confirm all ready and is not filed; it is ticked
>   by its own Confirm; split and assigned, the sections that are no longer long are swept as usual.
> - **`TESTING.md` § WO-5.10** corrected to match: steps 18 to 25 and any other step whose words or counts change.
>   Its check of named sections against papers stays.
>
> **Out of scope**
> - Holding a long section, or changing `quarantine.js`, the norm or the sum.
> - A missed cover that is not flagged long: with fewer than 3 sections of the assignment there is no norm. The
>   count of named sections against papers (WO-5.10, step 23) stays the guard there.
> - A dialog on Confirm all ready: one more tap for every run, soon tapped without reading.
> - **Check against Drive** not noticing a moved file, and the unread cover panel's misleading line: both found in the
>   same rehearsal, neither part of this.
>
> **Acceptance**
> - [ ] With a cover missed so that its pages join the section before, Confirm all ready leaves that section
>       unconfirmed, and filing then sends none of its pages.
> - [ ] The screen and the announcement give the number of ⚠ Long sections left, and neither says all are confirmed
>       while one is not.
> - [ ] A ⚠ Long section is confirmed by its own Confirm in one tap, and stays Ready: the sum is the same before and after.
> - [ ] A scan with no ⚠ Long section behaves as before, wording included.
> - [ ] Checked in Chrome by Playwright on a scan with a missed cover, at desktop width and at 640 px.
> - [ ] `TESTING.md` § WO-5.10's steps match the screen.
> - [ ] `node tools/test.mjs` passes.

## 2. Read first

- `CLAUDE.md`; `plans/ROADMAP.md` § The risk; the head of `plans/work-orders/phase-4-split-review.md` (its four rules).
- `app/core/logic/quarantine.js` § LENGTH. Read it, do not change it.
- `app/shell/file.js`: `confirmAllReady()`, `toggleConfirm()`, `paintFile()` (which forgets confirmations), `paintSend()` (which button is
  `.primary`), and the header comments that describe them. `app/shell/file-review.js`: `softWords()`, `paintReview()`,
  `reviewStatusWords()`, `reviewCounts()`, where the rows are built, and the header. `app/shell/file-send.js`: `filingLineWords()`, `paintFiling()`.
- The File screen in `app/index.html` and its comments; the review rules in `app/shell/shell.css`, the 640 block included; `app/shell/shell.js`'s hooks.
- `tools/tests/file-review.test.mjs`, `file-send.test.mjs`, `sw.test.mjs`; `review.test.mjs` for how a missed cover is staged.
- `design/RULES.md` BTN-03, BTN-04, A11Y-07, and `design/tokens.json` for anything visible.
- `TESTING.md` § WO-5.10, all of it; `.claude/dispatch/WO-5.10-result.md` (finding 1) and `WO-5.10-verdict.md`.
- Nothing is named to be lifted from Planbook or rubricPrint.

## 3. The state it starts from

- Last commit `cb9c8a5`. Tree clean but for this brief and the phase file's Status line. `node tools/test.mjs` passed on it today:
  "all passed", exit 0.
- `app/sw.js` holds `portfolios-shell-v61`, which is what `origin/main` holds: bump it once, to v62, with its line in the version history.
- WO-5.10 is prepared, not run. The owner will follow its steps on the live site by Jan 8, so its words must be exactly what the app shows.
  Its step 1 mentions v61 "on Dec 24": a dated remark, but check that it will not mislead once v62 is out.

### What the orchestrator found by reading, not by running: check each, settle it, and report how

1. **The rows carry no flag names.** A row has only badge words. Whatever marks a row long should come from the core's `longer_than_norm`,
   not from matching "Long" in the text.
2. **Which button leads.** `paintSend()` hands `.primary` to File as soon as Confirm all ready is disabled. That will now happen with long
   sections still open. Decide against BTN-04, and correct the comments that say "once every ready one is confirmed" (`file.js`,
   `file-send.js`, `index.html`).
3. **Confirmed by the sweep, long afterwards.** The norm is worked out afresh on each paint, so a split, an assign or an exclude elsewhere may turn
   an already swept section long while its tick stays. Find out whether that can happen. If it can, it is a way round this work order's
   first Acceptance line: settle it within the deliverables (a section confirmed by hand is left as it is), and test it.
4. **Edge counts.** Every ready section long (nothing to sweep, so the button is disabled from the start, and the line must still say why); a long
   one confirmed by hand before the sweep; one left and several left (singular and plural); a long section already filed, or held, which
   is not "left for you"; a mixed scan, where the norm is per assignment; the sweep during a filing.
5. **The words after filing.** With only long sections left unconfirmed, read what the filing line, the result and the report say. Nothing may
   suggest that everything ready was confirmed or filed.
6. **The no-long scan is unchanged, wording included.** Its strings should be byte for byte what they are now.
7. **The review-30 fixture has one long section** (Hazel, Gwen, 3 pages), so tests that expect 28 from the sweep will change. Change a
   count only where the long section is the reason, and say so. Tests that need all 28 filed must confirm the long one by its own Confirm.
8. **`TESTING.md`.** Correct § WO-5.10 as the work order says. Elsewhere it has dated evidence and older steps that sweep review-30 (§ WO-4.7,
   § WO-5.2, § WO-5.6 among them). Do not rewrite dated evidence. If a step somebody still has to run (WO-2.2's real revoke, for example) would now
   read wrong, report it, and correct only that.
9. **Words elsewhere** in `app/` and `docs/` that this makes untrue.

If something here contradicts the work order, the work order wins: say so in the result.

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

Conformance, as earlier work orders ran it:
`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`.
`node tools/test.mjs` takes over three minutes here: give it a long timeout. Python is not installed: use Node. Stop only servers and browsers
you started.

## 5. Testing, and where to report

- **If Playwright can reach it, you run it** (the owner's rule): on http://localhost:5178/, Google stood in for in the page as earlier work
  orders did, nothing sent to real Drive. At least: a scan with one whole cover code whited out, so its pages join the section before, swept
  and filed at desktop width, checking which pages were uploaded; that section confirmed by its own Confirm, the sum read before and after;
  split and assigned, then swept; the same screen at 640 px; and a scan with no long section. Read the live region's text, not only the screen's.
- Any scan PDF you make is fictional, and stays out of the repo.
- `.claude/dispatch/WO-4.16-result.md`: what you changed and why; each Acceptance line with its evidence (a command and its output, a file
  and line, or the Playwright run); how you settled each point in § 3; what you could not check; and a draft `CHANGELOG.md` entry.
  Do not edit `CHANGELOG.md`.
- `TESTING.md`: `### WO-4.16 — Confirm all ready leaves the ⚠ Long sections to you` under Phase 4's heading, after its last section.
- Put under "At the desk (🙋)" only what Playwright truly cannot reach (real hardware, the owner's real Google account). If there is nothing, say so.
- Tick only Acceptance lines you genuinely checked; never a 🙋 step. Leave `ROADMAP.md`, `run-order.md` and the work order's Status alone.
