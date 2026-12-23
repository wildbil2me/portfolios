# Brief — WO-5.6 A refused upload fails loudly for that student

Dispatched 2026-12-23 by the wo-orchestrator (`/wo next`). Row 39 of `plans/work-orders/run-order.md`.
Rows 32 (WO-4.10) and 34 (WO-4.13) are `⏳ DEFERRED` to Ship 2 and were skipped. WO-2.2 is `🔨 IN PROGRESS`, owed
only its real revoke, which this work order's 🙋 line closes; it is not a dependency. WO-5.4 (2026-12-23) and
WO-2.5 (2026-12-17) are `✅ DONE`.

## 1. The work order, quoted in full from `plans/work-orders/phase-5-file-to-drive.md`

> ## WO-5.6 — A refused upload fails loudly for that student
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** WO-5.4, WO-2.5
> **Closes roadmap** Phase 5 → "🚩 **A refused upload fails loudly for that student**, names them, and offers
> "pick this folder"; the rest of the run continues (DESIGN.md § Direction, the caution)."
>
> **Why it exists.** Writing into a folder the app never picked works today, but no Google documentation says
> it will keep working (DESIGN.md § Direction, the caution). If it is tightened, uploads start failing, and the
> documented fix is to pick the folder. A folder can also be deleted, or the app's access removed. Each of
> these must name the student and offer the fix, and must not stop the other twenty-nine.
>
> **Reference.** DESIGN.md § Direction (the caution, and "still untested: removing the app's access");
> WO-2.5's single pick; WO-2.2 (`ensureToken()`, `refused()`).
>
> **Deliverables**
> - **Refusals by kind**, each a named value and a sentence:
>   - `upload_refused` (403 or 404 on the folder): "Joy Adeyemi's folder refused the file." with **Pick this
>     folder**, which opens WO-2.5's single pick for that student, updates their folder, and retries that
>     section alone.
>   - `not_signed_in` (401, the token lapsed or the access was removed): the run **pauses** after the current
>     section and asks to sign in; on that tap it continues where it stopped. Never a timer.
>   - `network`: the section is left open and the run pauses with **Try again**.
>   - `no_folder` at upload time (the folder was removed after the review): held as unresolved, not attempted.
> - The run goes on after `upload_refused` and `no_folder`; it pauses on `not_signed_in` and `network`, because
>   those will fail for everyone.
> - A refused section stays in the review as unresolved with its reason, ready to file again.
> - 👤 the untested case: remove the app's access in the Google account's security settings mid-run, on test
>   folders, and record what happens.
>
> **Acceptance**
> - [ ] A section whose folder refuses (a test folder the account cannot write to) is named with its student,
>       and the other sections file.
> - [ ] Pick this folder, then the retry, files that section into the newly picked folder.
> - [ ] A 401 mid-run pauses after the current section; signing in continues from the next one, with nothing
>       filed twice (a test with a fake adapter).
> - [ ] 🙋 On test folders: removing the app's access in Google account settings mid-run pauses the run with a
>       sign-in request, and signing in again continues it. What Google returned is recorded in `TESTING.md`
>       and DESIGN.md's "still untested" line is replaced with the result. The same run closes WO-2.2's
>       owed line 4 (a Drive call answered 401 ends the session): tick it in `TESTING.md` and set WO-2.2 to
>       `✅ DONE`.
> - [ ] `node tools/test.mjs` passes.
>
>

## 2. Read first

- `CLAUDE.md`; `plans/work-orders/phase-5-file-to-drive.md` from the top to § Running order, and WO-5.7, WO-5.8
  and WO-5.11 (what comes next, not yours).
- `docs/DESIGN.md` § Direction; `docs/core-contract.md` § 2c, § 2e, § 3, § 4; `docs/data-model.md` § Filings and
  § Runs; `docs/spike-folder-access.md`.
- `app/core/logic/file-job.js`, `run-record.js`; `app/google/upload-pdf.js`, `request.js`, `find-filed.js`;
  `app/shell/file-send.js`, `file.js` (`fileConfirmed()`), `file-review.js` (the rows), `folder-one.js`,
  `picker.js` `pickFolders()`, `auth.js` (`ensureToken()`, `refused()`), `edit-strip.js` (`WRITE_CONTROLS`), and
  `shell.js`'s `data-folder-one-*` and `data-file-send` listeners.
- `plans/work-orders/phase-2-signin-folders.md` WO-2.2, WO-2.5 and WO-2.6.
- `.claude/dispatch/WO-5.4-result.md`, `.claude/dispatch/WO-5.5-result.md` and `.claude/dispatch/WO-5.5-verdict.md`.
- `design/RULES.md` for every control and callout you add.

## 3. The state it starts from

- Last commit `f09ec97` (Plan: Ship 1 moves to Jan 8; WO-5.11). Tree clean. `node tools/test.mjs` passed on it, exit 0.
- Part of this exists. `fileSections()` already names the refusals, goes on after `upload_refused` and `no_folder`,
  and STOPS on `not_signed_in`, `network` and `upload_error`, answering the rest `not_attempted`. A 401 already
  calls `refused()`. `refusalLine()` already names the student. What is missing: the pause and continuing, Pick
  this folder with its retry, Try again, and the row's state in the review. Say what was already met, with evidence.
- After a scan has filed anything, `scan.filing.filedAny` blocks a second File tap. `scan.runs` already holds more
  than one run id for a scan.
- `app/sw.js` holds `const CACHE = 'portfolios-shell-v55'`: bump it, as shell files change.
- Fixtures: `data/samples/portfolios-2024-2025-review-30-backup.json`; `data/review-30-scan.pdf` and
  `data/review-30-scan-duplicate.pdf` (local, made by `node tools/make-review-scan.mjs`, `--duplicate`).

### What the orchestrator found by reading, not by running: check each, settle it, and report how

1. **Pick this folder is for a student who HAS a folder, and WO-2.5's plan refuses that.** `planFolderOne()` answers
   `has_folder`. The change path is WO-2.6's `planFolderChange()` / `saveFolderChange()`, which shows old → new
   before it saves. Reuse these rules (one parser, one student per folder, one write); do not write a second set.
2. **Picking the SAME folder must work.** The phase's caution is that Google may start refusing folders the app never
   picked, and the documented fix is to pick that very folder. `planFolderChange()` can answer `same_folder` there.
   That should not dead-end: nothing needs saving, but the pick may have given access, so the retry should run.
3. **403 is not always the folder.** `request.js` keeps only the status. Drive also uses 403 for things like a full
   storage quota or a rate limit, and a new folder fixes neither. Check Google's documentation, and do not let the
   words claim more than is known. Decide which statuses offer Pick this folder (the work order: 403 and 404).
   A 5xx is `unsure`: it must not get a one-tap retry that could file the pages twice.
4. **`network` and Try again.** That upload MAY HAVE LANDED, and settling `open` against Drive is WO-5.7's. The work
   order says "the section is left open and the run pauses with Try again", not what Try again does with that
   section. Settle it so nothing is silently filed twice, and say on screen what happens to the unknown section.
   Consider also a teacher tapping Try again while still offline: it should not turn one more section unknown per tap
   without saying so.
5. **The section that got the 401.** Google certainly made no file, so on sign-in it must be filed, not skipped.
   "Continues from the next one" must not lose it. Today it is written to the run's `refused`; if it is then filed,
   its pages would be in two places. `data-model.md` § Runs: every page of an ended run is in exactly one place, and
   the totals balance. Same question for a section filed by a retry after its run ended.
6. **Same run or a new one?** Decide for a continued pause and for a retry after Pick this folder, by § Runs ("the
   in-place completion is the one edit the block allows"), and write the rule in `data-model.md`. A retry sends that
   section ALONE.
7. **While paused, the world moves**: another year opened, editing taken over by another window, a second scan chosen,
   a reload, a folder changed. `canRecord()` and the fresh reads must still hold after the pause; a paused run that
   is abandoned must end in a state the interrupted callout tells truthfully. No timer anywhere.
8. **The tap.** `ensureToken()` and the Picker must be called from the click, before any await (`auth.js`'s comment).
   A sign-in closed or blocked leaves the run paused, with the reason, and able to be tapped again.
9. **"Stays in the review as unresolved with its reason, ready to file again."** The review's rows and its sum come
   from one call (`reviewOf()`), and the sum must still balance with the rows drawn.
10. Correct every header and doc that says pausing or retry is not here (`file-job.js`, `file-send.js`, `file.js`,
    `core-contract.md` and `data-model.md` where they apply). Any new control that writes goes on `WRITE_CONTROLS`.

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

This work order has no Out of scope list. By the phase file these belong to others: comparing with Drive and settling
`open` (WO-5.7); progress per file, and resuming a run after a reload (WO-5.8); the run report (WO-5.9); switching
filing on for the live site (WO-5.11): leave `filingAllowed()` as it is.

Conformance, as earlier work orders ran it:
`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`.

## 5. Where to report

- `.claude/dispatch/WO-5.6-result.md`: what you changed and why, each Acceptance line with its evidence (a command
  and its output, or a file and line), how you settled each point in § 3, what you could not check, anything
  unforeseen, and a draft `CHANGELOG.md` entry (do not edit that file).
- `TESTING.md`: `### WO-5.6 — A refused upload fails loudly for that student` under `## Phase 5 — File to Drive`,
  after WO-5.5's section.
- Test everything Playwright can reach yourself, on localhost, with Google stood in by a script in the page as WO-5.4
  and WO-5.5 did: a 403 and a 404 with the rest filing; Pick this folder and the retry (a new folder, and the same
  one); a 401 mid-run, sign-in and continue; a sign-in closed; no answer, then Try again; a folder removed after the
  review; the names in the requests and the run in IndexedDB each time; 390 px width. If the shared Playwright
  browser is busy, say what you used instead.
- **The 🙋 line is the owner's**, at the desk, with his real Google account. Write its steps under
  "At the desk (🙋)", numbered, complete enough to run in one sitting: a backup first, test folders and the
  fictional roster only, where in Google's account settings the access is removed, how to time it within a run, what
  to look for, what to write down (what Google returned, including how many files went through before the refusal),
  restoring afterwards, and what closes WO-2.2's line 4. It should also show a real folder refusal and Pick this
  folder on real Drive, if that fits the same sitting. Do not predict Google's answer as fact.
- Leave DESIGN.md's "Still untested" line and WO-2.2's tick and status alone: they change on the owner's result.
- Tick only Acceptance lines you genuinely checked; never a 🙋/👤 line. Leave `ROADMAP.md` and the work order's Status
  alone.
