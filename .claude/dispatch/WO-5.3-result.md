# WO-5.3 result: Tag every upload

Implementer, 2026-12-23. Nothing committed or pushed. ROADMAP, the dashboard and the work order's Status are untouched.

## 1. Acceptance, line by line

**1. [ ] A filed PDF shows the five properties (read back with `findFiledFiles()`).** Not ticked: not seen on real Drive, which is the owner's 7-step run in `TESTING.md` § WO-5.3 (about 5 minutes). Checked without Google:
- `tools/tests/file-send.test.mjs`, "READ BACK FROM DRIVE": the whole tap, twice, against the stand-in Drive. 56 PDFs are read back by `findFiledFiles()`, each with exactly `pf`, `studentId`, `assignmentId`, its run's `runId` and `pages`.
- Playwright, http://localhost:5178/, service worker v53, with Google's sign-in and `googleapis.com` stood in by a script in the page. I dropped the fictional scan, confirmed three rows and tapped File: "Filed 3 of 3 confirmed sections." The console code the owner will paste then listed the three with pages 2-3, 4-5 and 12-14 and one run id, over two list pages. No console errors.

**2. [ ] Every Drive search's address holds only the `pf` tag; the test proves no student id, name or run id can reach a query string.** Not ticked, because the first half is not literally true of the searches that existed before.
- The new search names `pf` alone. The older ones use `pfTemp` (sweep), `pfRole` (snapshots folder), and `pfRole` with `pfSha256` (the prompt's fingerprint, which CLAUDE.md allows). The brief said not to rework them. The orchestrator or owner needs to accept or reword the line.
- The second half is met by `tools/tests/google-queries.test.mjs` (new), all checks `ok`:
  - READ: every address `app/google/` sends to is extracted from the source and compared with a full list, and each constant with its exact text. A new or changed address fails.
  - RUN: all the adapter's calls run with a made-up name, student id and run id given wherever they are taken. No address holds any of them, raw or decoded.
- Limit: READ recognises calls named `request`, `send` or `fetch`. A call made under another name would be missed by it.

**3. [x] `node tools/test.mjs` passes, including `addresses.test.mjs`.** Exit 0, 66 `ok` lines, no `FAIL`, `all passed`; `check-core.mjs: 23 file(s) under app/core/`; `addresses.test.mjs` ok. Only the evidence text in `TESTING.md` was edited after that run. Conformance: `0 violations · 1 warning` (the existing mockup one), `PASS`.

## 2. Files changed

New: `app/core/logic/filed-tags.js`, `app/google/find-filed.js`, `tools/tests/find-filed.test.mjs`, `tools/tests/google-queries.test.mjs`.

Changed:
- `app/core/logic/file-job.js`: makes the run id, sends the tags, answers `runId`.
- `app/shell/file-send.js`: hands in `newId`; header corrected.
- `app/shell/file.js`, `app/google/upload-pdf.js`, `app/google/request.js`: comments only.
- `app/sw.js`: v53, two files added to the list.
- `app/google/README.md`, `docs/core-contract.md` § 2e (as-built note), `TESTING.md`.
- Tests: `addresses`, `file-job`, `file-send`, `file-review` (the pinned import list of `file-send.js` gains `ids.js`), and `lib/fake-google.mjs` (paging; answers only the fields asked for).

`app/index.html` and the on-screen words needed no change: they say filing is a test and not recorded, still true.

## 3. Decisions the work order did not settle

- **Run id:** `fileSections()` calls `ctx.newId('rn')` once at the start, as `print-record.js` does, and returns it as `runId`, also when nothing is filed. WO-5.4 can record that id. `ctx.newId` is now required. It is not checked against earlier run ids, since no runs are recorded yet; WO-5.4 can pass them.
- **`pages`** is a string, `"7-12"`, and `"7-7"` for one page.
- **All or nothing:** `findFiledFiles()` refuses the whole list if any page is refused, malformed, marked incomplete or repeats a cursor. WO-5.7 will read "not listed" as "deleted", so a partial list would call good filings gone.
- **Reasons:** `not_signed_in`, `network`, `list_refused` (with `status`).
- **Shared drives:** the query sets `includeItemsFromAllDrives` and `supportsAllDrives`, because uploads may go to a shared-drive folder. Not tested against a real shared drive.
- **Size limit:** Google allows 124 bytes per key and value. The longest legal ids come to 33 and 24, held by a test.

**For the owner: `pageToken`.** Google's list call takes its page cursor only in the address, and CLAUDE.md's list of what an address may carry does not name it. It is opaque, comes from Google's last answer, goes back only to Google, and is in no message or log. It is used only past the first page of results (up to 1000 files a page). CLAUDE.md may want a line for it; I did not edit it.

**Files filed before this change** (WO-5.2's desk run) have no tags and are not listed.

## 4. Declined, and conventions set

Declined: run and filing records, any comparison with Drive or a screen for it, retries, parsing `pages` back, and `createdTime` in the answer (WO-5.7 may want it to date a restored filing: one more name in `FILED_FIELDS`).

Conventions: the tag and its writer live once in `core/logic/filed-tags.js`, and the adapter imports it. A new address in `app/google/` must be added to `google-queries.test.mjs`.

## 5. Draft CHANGELOG entry

```
### File a scan: every filed PDF is tagged — 2026-12-23

- WO-5.3: each upload carries Drive `appProperties`: `pf: "1"`, `studentId`, `assignmentId`, `runId` (one
  `rn_…` id per run, made by `fileSections()` and returned) and `pages` (`"7-12"`), from
  `core/logic/filed-tags.js`. `google/find-filed.js` `findFiledFiles({ studentId, runId })` lists them back
  with their parents and trashed state. It searches by `pf` alone, reads every page, and matches the
  student and run in the page, so neither is ever in an address; a list that cannot be read whole is
  refused. No screen uses it yet (WO-5.7). New `tools/tests/google-queries.test.mjs` holds every address
  `app/google/` builds. Filing stays a test on localhost until WO-5.4. Service worker cache v53.
```
