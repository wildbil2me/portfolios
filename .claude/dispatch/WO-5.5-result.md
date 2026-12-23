# WO-5.5 result: `(2)` and `(3)`, never an overwrite

Implementer, 2026-12-23. Nothing committed or pushed. ROADMAP, the dashboard, the work order's Status and CHANGELOG are
untouched. Nothing is left for the owner.

## 1. Acceptance

1. **[x] Second is `(2)`, third `(3)`, from the record.** `file-job.test.mjs` "WO-5.5: ONE AT A TIME" and "WO-5.5: THREE RUNS OF
   ONE STUDENT'S PAIR". Browser: the duplicate scan filed twice gave none, `(2)`, `(3)`, `(4)` in the requests and in
   IndexedDB. `suffixFor()` already counted this way; what changed is what the file job counts (section 2).
2. **[x] Nothing in `app/google/` updates or replaces an existing file, with one qualification.** No PATCH or PUT is sent. The grep's
   real hits are `export-tab.js:213` and `:241` (`DELETE`) and `:283` (Docs `:batchUpdate`). They do change and delete files:
   the app's own temporary copies of the prompt, never the teacher's Doc or a filed PDF. `:187` is pdf-lib's
   `updateMetadata: false`, not a request. The other non-GET calls are POSTs that make a new file (`files.copy`, the
   snapshots folder, a snapshot, a filed PDF). The new `never-overwrite.test.mjs` lists all seven and fails on a new one.
3. **[x] Two sections in one run are two files, numbered.** `never-overwrite.test.mjs`, with the real adapter and the stand-in Drive.
   Browser: 29 uploads, 29 filings, hers with no suffix and `(2)`.
4. **[x] `node tools/test.mjs`**: exit 0, 67 `ok` lines, `all passed`. Conformance: `0 violations · 1 warning` (the old mockup one), `PASS`.

Already met before this work order: one `files.create` per upload, and names computed just before each upload.

## 2. The three points in the brief's § 3

1. **Confirmed, and changed.** A test written first failed on the old code: with the first of two refused, the second was filed
   as `(2)` with nothing before it, and the first, filed later, would also be `(2)`. Now each upload's number is
   the record's count at that moment, this run's own filings included. So WO-5.4's rule "the name filed is the name the
   review showed" holds only when every earlier section of the pair files. What the teacher sees otherwise:
   - before: the row's reason ends "this will be (2) **if that one is filed too**";
   - after: the row shows the name its file got, with "Filed under this name", and the result line says what the row had said.
2. **An upload that may have landed counts**, from this run or an earlier one, except the section's own entry. Two files with one
   name cannot be told apart; a skipped number does no harm. The row says "An earlier upload of theirs may be in the folder".
   **WO-5.7 must settle one case:** if it finds such an upload did not land and removes the entry, the count drops by
   one. If another filing was numbered past it meanwhile, the next filing would repeat that number. Written in
   `data-model.md` § Filings. No entry of an ended run is removed until WO-5.7, so it cannot happen yet.
3. **The grep**: acceptance 2 above.

## 3. Files changed

- Core: `naming.js` (`suffixFor()` and `suffixesFor()` also take unsure uploads), `file-job.js`, `run-record.js` (`openUploads()`, `recordedAs()`).
- Shell: `file-review.js`, `file.js`, `file-send.js`, `sw.js` (v55).
- Docs: `data-model.md` § Filings and § Derived, `app/google/README.md`, `TESTING.md` (WO-5.5's section, and a note in WO-5.4's).
- Tests: new `never-overwrite.test.mjs`; `file-job`, `file-send`, `naming`, `file-review`. In the last, five expected sentences gained
  "if that one is filed too" and the import list gained `run-record.js`. "THE NAME DOES NOT MOVE" now compares names, not
  the reason lines, because a filed row's reason is now "Filed under this name".

## 4. How it was tested in a browser

The shared Playwright browser was in use by another process, so I ran Playwright's library with its own headless Chrome from a script
outside the repo. Service workers were blocked, so v55's install was not exercised there (`sw.test.mjs` passes). Runs: both filed; the
same scan again; first refused (403); first unsure (503); first not confirmed; and the filed year. The only console errors were the 403
and 503 themselves. 390 px was looked at for the 403 case: no sideways scroll.

No run was made on real Drive: the upload call is unchanged since WO-5.2's.

## 5. Declined, and limits

- Declined: settling `open`, retry, resume. `filingAllowed()` is unchanged.
- A filed row still shows Ready and Confirm, as before; WO-5.8's per-file state is the place for that.
- With a 503 that did not in fact land, the folder holds a `(2)` and no first until the first is filed again.
- When only the name changed and everything else filed, the live region reads the summary, not the changed name; it is in the result list.

## 6. Draft CHANGELOG entry

```
### File a scan: (2) and (3) are counted as each file is sent — 2026-12-23

- WO-5.5: a resubmission's number is counted from the record just before its upload, this run's own filings
  included, so two sections of one student are filed with no suffix and `(2)`, and the next run goes on from
  `(3)`. An upload that may have landed (no answer, or a 5xx) counts too.
- Fixed: when the first of a student's two sections was refused or not confirmed, the second was still filed as
  `(2)`, and the first, filed later, would have been a second `(2)`. The review now says "this will be (2) if that
  one is filed too"; after filing, the row shows the name the file got and the result says if it changed.
- New `tools/tests/never-overwrite.test.mjs` holds `app/google/` to never updating or replacing the teacher's
  files or a filed PDF. Service worker cache v55.
```
