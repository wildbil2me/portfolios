# Brief 2 (correction) — WO-5.7 Rebuild and check the record from Drive

Dispatched 2026-12-23 by the wo-orchestrator. The verdict (`.claude/dispatch/WO-5.7-verdict.md`) was PASS WITH MANUAL
CHECKS, with two notes. The owner said yes to fixing both and verifying again. **Scope is these two and nothing else.**

## 1. What to correct

1. **An upload stamped in the future must wait.** `app/core/logic/reconcile-drive.js:121` tests
   `Math.abs(age) >= LAG_MS`, so an open upload stamped more than five minutes ahead of the clock is closed as "not
   uploaded", and its pages could then be filed twice. It must wait instead, as one too recent does, until the clock
   passes its stamp (and the five minutes after it). The owner has accepted that wait. An upload whose file IS listed
   still settles as landed, whatever its stamp. A stamp that cannot be read must go on waiting, as now. Add a test for
   the future stamp that fails on the old line, and make the header agree. Check what the screen says for such an entry
   (`app/shell/file-check.js`): if its words would be untrue ("Check again in five minutes"), correct those words only.
2. **A misplaced sentence.** `docs/data-model.md` § Runs: "`open` is part of the run, the one record already completed in
   place, so it adds no new kind of edit." now ends the new `"restored"` bullet. Move it back to the end of the bullet
   it belongs to, "A run left `"filing"` with entries in `open` is an interrupted run…". Read both bullets afterwards.

## 2. The work order, quoted in full from `plans/work-orders/phase-5-file-to-drive.md`

> ## WO-5.7 — Rebuild and check the record from Drive
>
> **Ship** 1 · **Status** 🔍 AWAITING VERDICT — 2026-12-23 · **Size** M · **Depends on** WO-5.4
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

## 3. The state it starts from

- Last commit `bf584a5`. The tree is NOT clean: it holds the first WO-5.7 build, uncommitted and verified. Build on it;
  revert nothing. The first brief and result are `.claude/dispatch/WO-5.7-brief.md` and `WO-5.7-result.md`.
- `app/sw.js` is already at v57, one above the last commit. That is enough unless the tests say otherwise.
- Read `CLAUDE.md`, and the two files above in full before editing.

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

Conformance: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`.

## 5. Where to report

- Append `## Correction 2 — 2026-12-23` to `.claude/dispatch/WO-5.7-result.md`; leave the rest of it as it is, and say
  there if anything above it is no longer true. Give what changed, the new test failing on the old line and passing on
  the new, `node tools/test.mjs` and conformance results, and what you did not check.
- `TESTING.md` § `### WO-5.7 — Rebuild and check the record from Drive`: add the future-stamp check. Change no tick, and
  leave the desk steps alone unless this correction makes one untrue.
- Leave the phase file, `ROADMAP.md`, `run-order.md` and `CHANGELOG.md` alone.
