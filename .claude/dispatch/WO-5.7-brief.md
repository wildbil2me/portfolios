# Brief — WO-5.7 Rebuild and check the record from Drive

Dispatched 2026-12-23 by the wo-orchestrator (`/wo next`). Row 40 of `plans/work-orders/run-order.md`.
Rows 32 (WO-4.10) and 34 (WO-4.13) are `⏳ DEFERRED` to Ship 2 and were skipped. WO-2.2 is `🔨 IN PROGRESS`, owed
only its real revoke; it is not a dependency. WO-5.4 is `✅ DONE` (2026-12-23), as are WO-5.1, 5.3, 5.5 and 5.6.

## 1. The work order, quoted in full from `plans/work-orders/phase-5-file-to-drive.md`

> ## WO-5.7 — Rebuild and check the record from Drive
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · **Depends on** WO-5.4
> **Closes roadmap** Phase 5 → "**Rebuild and check the record from Drive**: list this app's own files by their
> tags — `drive.file` can always see files the app created — to restore a lost filing record, and to name any
> filed file since deleted or trashed rather than counting it as turned in."
>
> **Why it exists.** Three ways the record and Drive can disagree, each settled from the tags: a crash left an
> upload open (did it land or not?); a record was lost (restored from an old backup, or a new device); a
> teacher deleted a filed file (it is not turned in any more, whatever the record says).
>
> **Reference.** WO-5.3's `findFiledFiles()`; WO-5.1's `run.open`; data-model.md § Filings ("whether that check
> also writes a marker is decided in Phase 5").
>
> **Deliverables**
> - `app/core/logic/reconcile-drive.js`, pure: `compare(block, files)` → `{ settled, missing, gone }`:
>   - **settled**: each `run.open` entry matched to a tagged file (same run, student, assignment, pages), which
>     becomes its filing; an entry with no file is closed as not uploaded.
>   - **missing**: tagged files with no filing in the record, proposed as filings to restore.
>   - **gone**: filings whose file is trashed or no longer listed.
> - **Check against Drive**, on the File screen (and offered automatically when an interrupted run is found):
>   shows the three lists and **applies settled and missing only on the teacher's confirmation**, in one save.
> - **Gone is shown, not written**: the make-up list and turned-in counts (Phase 6) treat a gone filing as not
>   turned in when a check has run, and the record keeps the filing. *(The decision data-model.md left to
>   Phase 5: no marker is written, because a file restored from Drive's trash would then need the marker
>   removed. data-model.md § Filings is updated to say so.)*
> - **A number already used stays used.** WO-5.5 counts an open upload toward the next `(2)`, `(3)`. Closing one
>   as not uploaded drops that count by one, so a later filing could repeat a name already filed: settle this so
>   it cannot (data-model.md § Filings), with a test. *(Added 2026-12-23, from WO-5.5's verdict.)*
> - Tests for each list, including an interrupted run with one landed and one unlanded upload.
>
> **Acceptance**
> - [ ] An interrupted run's open upload that landed becomes a filing after the check; one that did not is
>       closed and its section can be filed again.
> - [ ] With the record's filings removed (a restored older backup), the check proposes every tagged file as a
>       filing, and confirming restores them.
> - [ ] A filed file trashed in Drive is named as gone, and nothing in the record is deleted.
> - [ ] The check's only Drive search is by the `pf` tag (WO-5.3's test covers it).
> - [ ] `node tools/test.mjs` passes.
>

## 2. What to read first

- `CLAUDE.md`; `plans/work-orders/phase-5-file-to-drive.md`, the preamble (the three rules, "The open problem") and
  WO-5.8, WO-5.9 and WO-5.11, for what belongs to them.
- `docs/data-model.md` § Conventions, § Filings, § Runs, § Derived; `docs/core-contract.md` § 2c, § 2e, § 3, § 4;
  `docs/DESIGN.md` § Direction.
- `app/google/find-filed.js`, and in `app/core/logic/`: `filed-tags.js`, `run-record.js`, `naming.js`, `file-job.js`,
  `after-filing.js`. In `app/shell/`: `file-send.js`, `file.js`, `file-review.js`, `edit-strip.js`, `auth.js`.
- `.claude/dispatch/WO-5.3-result.md`, and the `-result.md` and `-verdict.md` of WO-5.4, WO-5.5 and WO-5.6.
- `design/RULES.md` for every control, callout and dialog you add.

## 3. The state it starts from

- Last commit `bf584a5` (WO-5.6: done). Tree clean. `node tools/test.mjs` passed on it, exit 0.
- `createFindFiledFiles()` exists and is tested; no screen calls it. `interruptedRuns()` and `paintInterrupted()` show a
  run cut short but settle nothing.
- `app/sw.js` holds `const CACHE = 'portfolios-shell-v56'`: bump it, and list any new `app/` file there.
- Fixtures: `data/samples/portfolios-2024-2025-review-30-backup.json` and `…-review-30-filed-backup.json`;
  `data/review-30-scan.pdf` and `data/review-30-scan-duplicate.pdf` (local, made by `node tools/make-review-scan.mjs`).

### What the orchestrator found by reading, not by running: check each, settle it, and report how

1. **An empty or partial list is not proof.** `drive.file` shows only what this app made under the account signed in.
   Signed in to another Google account, every filing would look gone and every open upload would look not uploaded;
   closing those would let pages be filed twice. Drive's list may also lag just after an upload. Check Google's
   documentation, decide what evidence is needed before an open entry is closed, and word the screen to claim no
   more than is known ("no longer listed" is not always "deleted").
2. **Files of another school year.** The tags carry no year, and the list is every file the app ever filed. The open
   year must not be offered last year's files as its own missing filings. Yet a restored older backup may lack the run,
   and perhaps the assignment or the student. Decide how a file is judged to belong to this year, and show, rather
   than drop, any it cannot place.
3. **A restored filing's run may not exist.** § Runs: "Every filing names a run that exists", and a filing's date is its
   run's `at`. A lost run's scan name, hash and page count are not in the tags. Decide what is written, without
   inventing facts, so that `hasRun()`, `interruptedRuns()` and the totals still hold. The list does not ask for
   `createdTime` today; if you add it, `google-queries.test.mjs` holds the address.
4. **Malformed or foreign tags.** Tags are strings: validate ids and `pages` before anything becomes a filing.
5. **More than one file for one open entry, and a landed file now in the trash.** A trashed file did land. It should not
   be read as "not uploaded". Say which list it is in. Same question for a trashed file with no filing.
6. **A number already used stays used.** The count goes wrong when an entry is closed after a later filing was numbered
   past it, and also when only some filings are restored (plain and `(3)` on record count two, so the next is `(3)`
   again). A teacher may have renamed the file in Drive. The review's forecast (`suffixesFor()`) and the upload's own
   number (`suffixFor()`) must agree. Update data-model.md § Filings and § Derived to match what you build.
7. **Ending the run.** § Runs says whoever settles `open` counts the totals again and sets `"done"`. A run that crashed
   never wrote its `unresolved`, so its other pages are in no list. Setting `"done"` must not hide from the teacher that
   pages are unfiled, nor take away what WO-5.8's resume needs. Every page in one place, totals balancing.
8. **While a run is going or paused**, in this page or another window, its `open` entry is live and must not be settled.
9. **Between the list and the confirmation the record can change** (another year opened, editing taken over, something
   filed). The one save must compare again, or refuse, never apply a stale answer. A second confirmation must add
   nothing. No filing may be written twice for one `fileId`.
10. **"Its section can be filed again"** also with the scan still on screen: the row held as "May be filed" (WO-5.6) must
    follow the settled record, and so must the interrupted callout and any `earlierOutcome()`.
11. **The tap.** `ensureToken()` is called from the click before any await. "Offered automatically" means offered: no
    Drive call and no sign-in window without a tap. `not_signed_in`, `network` and `list_refused` each say so and
    change nothing.
12. **Gone is not written.** Expose the result so Phase 6 can use it, but build none of Phase 6. The check writes nothing
    until confirmed; a new writing control goes on `WRITE_CONTROLS`.
13. **Words this makes false.** `TEST_WORDS` and headers in `app/` say a cut-short run cannot be checked. Correct what
    your work makes untrue. Leave `filingAllowed()` and the rest of the switch-on wording to WO-5.11.
14. **No student data in an address**, and none in a console message.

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

This work order has no Out of scope list. By the phase file these belong to others: progress per file, and resuming a
run after a reload (WO-5.8); the run report (WO-5.9); switching filing on for the live site (WO-5.11); make-up lists and
turned-in counts (Phase 6).

Conformance, as earlier work orders ran it:
`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`.

## 5. Where to report

- `.claude/dispatch/WO-5.7-result.md`: what you changed and why, each Acceptance line with its evidence (a command and
  its output, or a file and line), how you settled each point in § 3, what you could not check, anything unforeseen,
  and a draft `CHANGELOG.md` entry (do not edit that file).
- `TESTING.md`: `### WO-5.7 — Rebuild and check the record from Drive` under `## Phase 5 — File to Drive`, after
  WO-5.6's section.
- Test everything Playwright can reach yourself, on localhost, with Google stood in by a script in the page as WO-5.4 to
  WO-5.6 did: an interrupted run with one landed and one unlanded upload, then the unlanded section filed again; filings
  removed, then restored; a trashed file and one not listed; another account's empty list; each refusal; the dialog
  cancelled; the record in IndexedDB before and after each; 390 px width. If the shared Playwright browser is busy, say
  what you used instead.
- What only the owner's real Drive can show goes under "At the desk (🙋)", numbered, complete enough to run in one
  sitting: a backup first, test folders and the fictional roster only, what to look for, and restoring afterwards. Keep
  it to what a stand-in cannot prove, and do not predict Google's answer as fact.
- Tick only Acceptance lines you genuinely checked; never a 🙋/👤 line. Leave `ROADMAP.md` and the work order's Status
  alone.
