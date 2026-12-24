# WO-5.8 brief — Progress, and a dropped run resumed

Written 2026-12-23 by the wo-orchestrator. You build this one work order and nothing else.

## 1. The work order, in full

Quoted from `plans/work-orders/phase-5-file-to-drive.md`:

> ## WO-5.8 — Progress, and a dropped run resumed
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · **Depends on** WO-5.7
> **Closes roadmap** Phase 5 → "Progress shown per file; a dropped connection mid-run resumes without
> re-uploading what landed."
>
> **Why it exists.** Thirty uploads on school wifi take a minute or two, and wifi drops. The teacher should see
> where the run is, and a drop should cost nothing but a tap. Today a page that closes mid-run costs more: the scan
> is chosen again as a new reading, and **Confirm all ready** would file every section already filed a second time, as
> `(2)`, into folders the students can see. Only a line of text warns of it.
>
> **Deliverables**, the first being the part that cannot be cut *(amended 2026-12-23, the owner)*
> - **Filed sections are locked when the same scan is chosen again.** The scan is matched by its SHA-256 to every
>   run on record. A section one of them filed shows as filed, and one that may have landed as "May be filed" until
>   WO-5.7's check settles it. **Confirm all ready** passes over both, and neither is uploaded. This holds whether
>   the earlier run was cut short or ended.
> - **File again, on each filed row**: the deliberate way to file a section a second time, now that choosing the scan
>   again no longer does it. One row at a time, never offered for all of them; the row shows the `(2)` or `(3)`
>   it will be filed under before it is sent. It is a new run, as data-model.md § Runs has it.
> - **Resume**: an interrupted or paused run continues with the sections that have no filing, after WO-5.7's
>   check has settled any open upload. A section with a filing is never uploaded again in the same run.
> - The scan must be dropped in again to resume after a reload (it is not kept, by design). A different file does not
>   resume that run, and the screen says so by name; **it can still be reviewed and filed as a scan of its own**, so an
>   old interrupted run never blocks a new class.
> - **The words made true**: `file-send.js` `interruptedWords()` ("every section you confirm is uploaded, even one filed
>   already") and `filingLineWords()` ("To file it again, choose it again") say what now happens.
> - ✂ **Progress per file** on the File screen: each section's state (waiting, uploading, filed, refused), and
>   "12 of 30 filed". The first to go if the code runs late: today's one line ("Filing 12 of 30: …") stays.
>
> **Acceptance**
> - [ ] The same scan chosen again after a reload: every section on record as filed is locked, **Confirm all ready**
>       leaves it out, and nothing is uploaded twice, after a run cut short and after one that ended.
> - [ ] **File again** on one filed row files that section alone, under the `(2)` its row showed, and no other.
> - [ ] ✂ Progress shows each section's state and the running count.
> - [ ] With the network cut after 10 of 30 uploads, resuming files the remaining 20 and nothing twice (on
>       test folders, checked in Drive).
> - [ ] After a reload, dropping the same scan resumes the run. A different scan does not resume it, and says so, but
>       can be reviewed and filed as its own.
> - [ ] `node tools/test.mjs` passes.

## 2. Read first

- `CLAUDE.md`; `plans/ROADMAP.md` § The risk; the head of `plans/work-orders/phase-5-file-to-drive.md`.
- `docs/data-model.md` § Filings and § Runs; `docs/core-contract.md` § 2c, § 2e, § 3, § 4.
- Core: `app/core/logic/run-record.js`, `file-job.js`, `after-filing.js`, `naming.js` (`suffixFor()`, `suffixesFor()`),
  `reconcile-drive.js`, `review.js`.
- Shell: `app/shell/file.js`, `file-send.js`, `file-review.js` (`reviewOf()`, `reviewRows()`), `file-check.js`,
  `edit-strip.js` (`WRITE_CONTROLS`), the hooks in `shell.js`, and the File screen in `app/index.html`.
- Tests: `file-job`, `file-send`, `file-review`, `after-filing`, `reconcile-drive` and `never-overwrite` in `tools/tests/`.
- `.claude/dispatch/WO-5.6-result.md`, `WO-5.7-result.md` and `WO-5.7-verdict-2.md`, for how Google was stood in for in a browser.
- `design/RULES.md` and `design/tokens.json` for anything visible. The work order names nothing to lift from Planbook or rubricPrint.

## 3. The state it starts from

- Last commit `e268ad6`, which is also `origin/main`. Tree clean but for this brief and the phase file's Status line.
  `node tools/test.mjs` passed on it: "all passed", exit 0, about two minutes.
- `app/sw.js` holds `portfolios-shell-v59`, and v59 is pushed: bump it once, with its line in the version history.
- **Filing is live** at portfolios.hwgteach.com since WO-5.11, so a mistake here reaches real folders after a push.
- **Build the ✂ part too.** It is only cut if the code runs late, and it is not late. Do it last, so the lock never waits on it.

### What the orchestrator found by reading, not by running: check each, settle it, and report how

1. **The scan's SHA-256 is taken only at the tap of File** (`runFiling()`, `sha256Hex`). The lock has to be on the rows as
   soon as the scan is read, so it is needed at read time. The bytes must still be let go afterwards (`file.js`, MEMORY).
   The same bytes under another file name are the same scan.
2. **Matching on pages and code alone misses changed sections.** `earlierOutcome()`, `recordedAs()` and `afterFiling()`
   want the same pages AND the same student and assignment, and `scan.outcomes` is keyed by first page. The review's
   changes (split, assign, exclude) live only in the page, so a new reading has the sections as first read. Example:
   pages 1-6 read as Ada's, split, and filed as 1-3 for Ada and 4-6, assigned by hand, for Ben. Chosen again, 1-6 is one
   ready section of Ada's that matches no filing: **Confirm all ready** would file Ada's pages twice AND Ben's work into
   Ada's folder. The same goes for a cover assigned by hand, which reads again with no code. Whatever you design, no page
   that is filed or may be filed goes out again except by File again, and the row says what is on record for its pages.
   Cover partial overlaps, and splits and assigns made after the lock is on.
3. **Resume the same run, or start a new one?** The work order says the interrupted run "continues"; data-model.md says a
   run that pauses and goes on is one run, a run that has ended is never edited, and a run cut short stays `"filing"` so
   that WO-5.8 can go on with it. `fileSections()` always starts a new run today. Decide, record it in data-model.md, and
   keep its invariants: every page of an ended run in exactly one place, `pagesFiled` + `pagesUnresolved` = `pagesScanned`,
   `not_uploaded` entries that are then filed, and a finished run no longer shown as cut short. If several runs of one
   scan are cut short, say which is resumed.
4. **A run "filing" on disk may still be going in another window.** Today the first window's run ends when the other takes
   editing over. If a resume reuses the run id, check that two windows can never both write to or upload for one run,
   including when editing is handed back to the first window while its run is paused.
5. **Open uploads first.** Resume goes on only after WO-5.7's check has settled them. The check believes "no file" only five
   minutes after an upload started, so some stay in doubt: decide what resuming does then. Held sections must never be sent;
   whether the others may go on is yours to settle and say. `settleOutcomes()` and the lock must follow the record once a
   check, a restore or a backup changes it.
6. **File again means two things now.** WO-5.6's is on a REFUSED row (`data-file-again`, and "all"); this one is on a FILED row,
   one at a time, never "all". The core's `earlierRuns` guard refuses a filed section, so it needs a deliberate way through
   for that one section and no other. The row must show the next name, `(2)` or `(3)`, before the tap, though `recordedAs()`
   makes it show the filed one; after it, the row shows the newest file, and a further File again counts on from there.
   Other confirmed sections must not go with it. A `may be filed` row does not offer it. It uploads into a folder a
   student can see, so consider whether one tap is enough, by the style book's rules.
7. **Runs with no scan facts.** A `"restored"` run has no SHA-256, so its filings cannot be matched to a scan this way. Say what
   the screen does for such a section, and do not claim a lock it does not have.
8. **A filing whose file was later trashed in Drive** is still on record, so it stays locked, and File again is the way to
   replace it. Check that the words do not say otherwise.
9. **Words.** Beyond the two named in the work order, search `app/` and `docs/` for others this makes untrue: `refusalLine()`,
   `resultWords()`, `file-check.js`, the headers ("Progress per file, and resuming after a reload, are WO-5.8's"), index.html.
   Do not rewrite dated history. A different scan chosen while a run is cut short must be told of by name and not blocked.
10. **The totals.** The sum over the tiles, `filedSumWords()` and `interruptedRuns()` must stay true once a new reading starts
    with sections already filed and once a section is filed twice.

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

This work order has no Out of scope list. Its neighbours' work is out: the run report is WO-5.9, the real class run is WO-5.10,
moving pages, merging and undo are WO-4.13, make-up lists are Phase 6.

Conformance, as earlier work orders ran it:
`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`.
Give `node tools/test.mjs` a long timeout. Python is not installed: use Node. Stop only servers and browsers you started.

## 5. Testing, and where to report

- **If Playwright can reach it, you run it** (the owner's rule): on http://localhost:5178/, Google stood in for in the page as
  earlier work orders did, nothing sent to real Drive. At least: the same scan chosen again after a reload, for a run cut
  short and for one that ended; File again; a different scan; the network cut after 10 of 30 uploads, then resumed, both
  in the page and after a reload, counting every upload the stand-in received; desktop and 390 px widths.
- `.claude/dispatch/WO-5.8-result.md`: what you changed and why; each Acceptance line with its evidence (a command and its
  output, a file and line, or the Playwright run); how you settled each point in § 3; what you could not check; and a
  draft `CHANGELOG.md` entry. Do not edit `CHANGELOG.md`.
- `TESTING.md`: `### WO-5.8 — Progress, and a dropped run resumed` under `## Phase 5 — File to Drive`, after WO-5.11's section.
- **Line 4's "on test folders, checked in Drive" half needs the owner's real Google account.** Put only that, and anything
  else Playwright truly cannot reach, under "At the desk (🙋)" as numbered steps for one sitting: made-up students and test
  folders only, how to cut the network at the right moment, what to look for in Drive, and putting things back.
- Tick only Acceptance lines you genuinely checked; never a 🙋 step. Leave `ROADMAP.md` and the work order's Status alone.
