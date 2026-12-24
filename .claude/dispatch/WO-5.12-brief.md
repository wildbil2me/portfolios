# WO-5.12 brief — File all refused sections again leaves the ⚠ Long ones to you

Written 2026-12-24 by the wo-orchestrator. You build this one work order and nothing else.

## 1. The work order, in full

Quoted from `plans/work-orders/phase-5-file-to-drive.md`:

> ## WO-5.12 — File all refused sections again leaves the ⚠ Long ones to you
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · 🚩 · **Depends on** WO-5.6, WO-4.16 · *opened 2026-12-24 by the
> owner, from WO-4.16's verdict; runs before WO-5.10's real filing (sitting C)*
> **Closes roadmap** (no box): it closes the second way past Phase 4's "suspicious length" check, before the first
> real filing.
>
> **Why it exists.** WO-4.16 stopped **Confirm all ready** from ticking a ⚠ Long section, because a cover the reader
> missed can hide another student's pages inside it. **File all N refused sections again** does not look at that mark. A
> section can be swept while it is not long, be refused by Google, and only then turn long, because a change elsewhere in
> the review moved its assignment's norm. That button then sends it with no fresh look at its pages. WO-4.16's implementer
> and verifier both found this by reading the code; **neither ran it**, so reproduce it first.
>
> **The rule kept.** Long stays **soft** (the owner, 2026-12-16): the section is not held for its length, and one tap on
> its own row still sends it. As in WO-4.16, that tap is its own, not part of a sweep.
>
> **Reference.** `app/shell/file.js` `againKeys()` and `fileAgain()` (what `'all'` sends), `paintSend()` (`again`, the
> number on the button), `confirmAllReady()`; `app/shell/file-send.js` `paintFiling()` (draws the button when more than one
> would go); `app/shell/file-review.js` `reviewRows()` (`long`, `fileAgain`), `softWords()`, `longLeftWords()`;
> `design/RULES.md` BTN-03, BTN-04, A11Y-07; `.claude/dispatch/WO-4.16-verdict.md`, finding 3.
>
> **Deliverables**
> - **The all-at-once button skips every refused section that is ⚠ Long now**, however it was confirmed the first time: a
>   refusal clears the tick, so the app no longer knows whether it was made by hand. The cost is one tap on its row.
> - **The number on the button is the number it sends.** It is drawn, as now, only when it would send more than one.
> - **The screen says what was left and why**, beside the button, or in the same callout when there is no button: how many
>   refused ⚠ Long sections wait for their own **File again**, after a look at their pages.
> - **The row's own File again is unchanged**, long or not, and so is **Pick this folder…**.
> - **Tests** (`tools/tests/file-send.test.mjs`): the sequence above, from sweep to refusal to a change that turns the
>   section long; 'all' sends none of its pages, and its own File again sends it.
> - **`TESTING.md`**: § WO-5.12 written, and § WO-5.10 corrected where its words or its cache version change.
>
> **Out of scope**
> - Holding a long section, or changing `quarantine.js`, the norm or the sum.
> - Remembering across a refusal whether a tick was made by hand or by the sweep.
> - **File again…** on a section already filed (WO-5.8): it takes one section at a time already.
>
> **Acceptance**
> - [ ] A section swept, refused, and then turned ⚠ Long by a change elsewhere is not sent by File all N refused sections
>       again: none of its pages are in the uploads. The same test fails on the code as it was.
> - [ ] The number on the button equals the number of sections it sends, and the button is not drawn when it would send
>       fewer than two.
> - [ ] The screen gives the number of refused ⚠ Long sections left and what to do about them, including when no button is
>       drawn.
> - [ ] A refused ⚠ Long section is sent by its own File again in one tap.
> - [ ] With no refused section ⚠ Long, the button, its number and every word are as before.
> - [ ] Checked in Chrome by Playwright with uploads refused by a stand-in for Google, at desktop width and at 640 px.
> - [ ] `TESTING.md` § WO-5.10's steps match the screen.
> - [ ] `node tools/test.mjs` passes.
>

## 2. Read first

- `CLAUDE.md`; `plans/ROADMAP.md` § The risk; the head of `plans/work-orders/phase-5-file-to-drive.md`.
- `app/shell/file.js`: the header, `paintFile()`, `paintSend()`, `confirmAllReady()`, `againKeys()`, `fileAgain()`, `changed()`.
- `app/shell/file-send.js`: `paintFiling()`, `resultWords()`, `filingLineWords()`, `calloutBody()`, and the comments on `again`.
- `app/shell/file-review.js`: `reviewRows()`, `softWords()`, `inSweep()`, `longLeft()`, `longLeftWords()`, `paintReview()`, where a row's buttons are drawn.
- `app/core/logic/after-filing.js`: `afterFiling()`, `mayFileAgain()`. `app/core/logic/quarantine.js` § LENGTH. Read both, change neither.
- `app/shell/shell.js`: the comment near line 128, the `data-file-again` listener, and the two folder routes that call `fileAgain()` with one section.
- `tools/tests/file-send.test.mjs` (the refusal tests, `sweepAndLong()`, and the uses of `'all'`), `file-review.test.mjs`, `sw.test.mjs`.
- `design/RULES.md` BTN-03, BTN-04, A11Y-07, and `design/tokens.json` for anything visible.
- `TESTING.md` § WO-5.6, § WO-4.16 and § WO-5.10. `.claude/dispatch/WO-4.16-result.md` and `WO-4.16-verdict.md`.
- Nothing is named to be lifted from Planbook or rubricPrint.

## 3. The state it starts from

- Last commit `87defba`, pushed. Tree clean but for this brief and the phase file's Status line. `node tools/test.mjs` run today on that code: "all passed".
- `app/sw.js` holds `portfolios-shell-v62`, which is also what `origin/main` holds: bump it once, to v63, with its line in the version history.
- WO-5.10 is prepared, not run. The owner follows its steps on the live site by Jan 8, so its words must be exactly what the app shows. Step 1 now
  asks for "v62 or higher" and says why.
- WO-4.16 added `row.long` (from the core's `longer_than_norm`), `inSweep()`, `longLeft()`, `longLeftWords()` and `scan.swept`.

### What the orchestrator found by reading, not by running: check each, settle it, and report how

1. **Reproduce first.** Run the sequence on the code as it is, before you change it, and keep the output: the work order says nobody has run it.
2. **Two places count.** `paintSend()` counts `r.fileAgain` rows for the button's number; `againKeys()` separately picks what is sent. One rule should
   feed both, so they cannot disagree.
3. **When there is no callout.** The result callout is drawn from `scan.filing`. A scan chosen again after a reload can have refused sections, from the
   record, with no `scan.filing` and so no callout. Find out whether that happens, and whether the third Acceptance line is met there.
4. **A refused section is not `ready`.** So `longLeft()` does not count it, and it has no Confirm button. Two consequences to check: the two counts on the
   screen (long ones to confirm, refused long ones to file again) must not be confusable or double-counted; and `softWords()` tells a refused ⚠ Long row to look
   "before you confirm. Confirm all ready leaves this one out", though that row's button is File again.
5. **Counts at the edges.** 1 not long + 1 long (no button, the note still there); 2 + 1; 0 + 2; singular and plural; a refused long section also held for something
   else (`fileAgain` is false, so it is not waiting for its own File again); one that stops being long after a change, which goes back into the button.
6. **The number stays true** after each change in the review and after each retry, including while a filing is running or paused, when the button is not drawn.
7. **Announcements.** The live region says what a result or a change says. Decide whether it should also say what was left, and report the choice.
8. **With no refused ⚠ Long section, strings byte for byte as now.**
9. **`TESTING.md`.** In § WO-5.10, besides step 1, read the "Refused" row of *When to stop* and every other mention of File again. Do not rewrite dated evidence.
   In § WO-5.6, correct only a step somebody still has to run.
10. **Words elsewhere** in `app/` and `docs/` that this makes untrue. WO-4.16's verifier caught a stale comment in `shell.js` this way.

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
`node tools/test.mjs` takes two to four minutes here: give it a long timeout. Python is not installed: use Node. Stop only servers and browsers
you started.

## 5. Testing, and where to report

- **If Playwright can reach it, you run it** (the owner's rule): on http://localhost:5178/, Google stood in for in the page as earlier work orders did,
  nothing sent to real Drive. At least: the sequence itself (sweep, refusal, a change that turns a section long, the all-at-once button), checking which pages were
  uploaded; that section's own File again in one tap; the case with no button; a run with no long section. At desktop width and at 640 px. Read the live region too.
- Any scan PDF you make is fictional, and stays out of the repo.
- `.claude/dispatch/WO-5.12-result.md`: what you changed and why; each Acceptance line with its evidence (a command and its output, a file and line, or the
  Playwright run); the reproduction on the old code; how you settled each point in § 3; what you could not check; and a draft `CHANGELOG.md` entry.
  Do not edit `CHANGELOG.md`.
- `TESTING.md`: `### WO-5.12 — File all refused sections again leaves the ⚠ Long ones to you` under Phase 5's heading, before § WO-5.10.
- Put under "At the desk (🙋)" only what Playwright truly cannot reach (real hardware, the owner's real Google account). If there is nothing, say so.
- Tick only Acceptance lines you genuinely checked; never a 🙋 step. Leave `ROADMAP.md`, `run-order.md` and the work order's Status alone.
