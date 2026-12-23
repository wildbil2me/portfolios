# Result: WO-4.11 — Already filed, shown as `(2)`

Implementer, 2026-12-22. Nothing committed or pushed. I did not change ROADMAP.md, the dashboard, the Status line or CHANGELOG.md.

**Ticks in the phase file: not made.** The brief said to tick the Acceptance lines I checked by command. The auto-mode classifier blocked my edit to `plans/work-orders/phase-4-split-review.md` ("Undermining Oversight"). I did not try another way. The phase file still has `[ ]` on all four lines, and its only diff is the orchestrator's own Status change. The lines are ticked, with their evidence, in TESTING.md § WO-4.11. If you want them ticked in the phase file too, that is for the orchestrator or the owner.

## 1. Acceptance, line by line

- **With one earlier filing in the record, the section's file name ends `(2)` and says why.** Met.
  - **In the code:** `suffixFor()` in `app/core/logic/naming.js`. The review computes `suffixesFor(filingsOf(doc), sections)` once, in page order, before the rows are sorted (`app/shell/file-review.js` `reviewRows()`). It passes each section's suffix to `fileName()`. `suffixWords()` gives the reason, which is drawn as a `row-sub` line under the file name: "Already filed once: this will be (2)", "Already filed twice: this will be (3)", "Already filed N times…".
  - **Node:** `node tools/tests/file-review.test.mjs` printed 28 `ok`, with no FAIL. "WO-4.11: with one earlier filing…" checks these against the new fixture:
    - Bram's row reads "File name: Unit 3-4 - Sample essay - Alder, Bram (2).pdf", with the reason line "Already filed once: this will be (2)".
    - Cleo's reads "(3).pdf", "Already filed twice: this will be (3)".
  - `node tools/tests/naming.test.mjs` printed 17 `ok`: 0 filings give none, 1 gives `(2)`, 2 give `(3)`, 9 give `(10)`, and only the same pair counts.
  - **Mutations:** a rule starting at 2 filings fails 5 naming checks and 3 file-review checks. Dropping the in-scan count fails 1 of each. Both mutations were reverted, and naming.test went back to 0 FAIL.
  - **Chrome:** headless Chrome over CDP, with a fresh profile and `tools/serve.mjs`. I restored the filed backup through Settings, then chose `data/review-30-scan.pdf` on the File screen. The real pdf.js and jsQR read it: "60 pages in 5 seconds. Expecting up to 28 cover sheets". The DOM showed Bram's and Cleo's rows exactly as above. Of 30 file names, those two were the only ones with a suffix. The sum read 57 + 3 = 60.
- **With none, there is no suffix.** Met.
  - **Node:** "WO-4.11: with no filing in the record, no section has a suffix" uses the plain review-30 year. No name ends `(n).pdf`, and no reason line is drawn.
  - In the filed year, the other 26 ready rows have no suffix and no reason line.
  - **Chrome:** 28 of 30 file names had no suffix.
- **The suffix is computed from the record only; no request goes to Drive (the network panel).** Met.
  - **The code:** `naming.js` imports nothing; `naming.test.mjs` and `check-core.mjs` both check this. `file-review.js` reads the filings from the document it is handed (`filingsOf(doc)`).
  - **Node:** the test's counting `fetch` stayed at 0 through the filed review, a duplicate, an exclude and an assign. The frozen document was unchanged.
  - **Chrome:** from choosing the file onward, CDP's Network domain logged only the seven `GET http://localhost:5178/vendor/…` files. `performance.getEntriesByType('resource')` over the whole page life listed nothing outside localhost:5178.
  - 👤 The owner's own look at the network panel is TESTING.md step 4, left for the owner.
- **`node tools/test.mjs` passes.** Met. My last run, after every edit: exit 0, 60 `ok` lines, "all passed".
  - Conformance (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`): "0 violations · 1 warning" (the mockup's, as before), PASS.

**Second Deliverable (duplicates).** WO-4.5 already holds both sections as `duplicate_code`; I left that as it was. What I added is that the second is numbered after the first, in page order. Tested in "WO-4.11: two sections for one student and assignment…":
- Dina twice in a stack: both held "Twice". The first gets no suffix; the second gets "(2)" and "Another section of theirs for this assignment comes earlier in this scan: this will be (2)".
- Bram, already filed once, twice in a stack: (2), then (3), with "Already filed once, and another section…: this will be (3)".
- Excluding the first copy leaves the second ready as (2).

**A gap in this:** today the teacher **cannot** confirm both. A duplicate is held, so it has no Confirm button. Assigning it to the same student holds it again, which is WO-4.8's decision and is tested at `review.test.mjs` around line 188. So "if the teacher confirms both" has no path in the screen yet. The numbering is right for whenever that path exists, and the held rows already show the name each would get. See § 3.

The suffix also follows a section after an assign ("WO-4.11: the suffix follows a section after an assign"): Bram, excluded and then assigned back, shows (2).

## 2. Files changed

- `app/core/logic/naming.js`: `suffixFor()` and `suffixesFor()`, plus the header section on the suffix.
- `app/shell/file-review.js`: imports `suffixesFor`. The rows gain `fileWhy`, filled by `suffixWords()`, and the reason line is drawn under the file name. Header updated.
- `app/sw.js`: cache v47 → v48, with a note.
- `tools/tests/naming.test.mjs`: 7 new checks.
- `tools/tests/file-review.test.mjs`: 5 new checks.
- `data/samples/portfolios-2024-2025-review-30-filed-backup.json` (new): the review-30 year (same `docId`) at `rev` 5, with 3 made-up filings and 2 runs. Bram (`RV02RA`) is filed once, Cleo (`RV03ZN`) twice. A test holds it identical to the base fixture apart from the record.
- `data/samples/README.md`: a row for the new fixture.
- `TESTING.md`: the `### WO-4.11` section after WO-4.8: evidence for each line, a note on duplicates, a 5-step desk check and how to re-run.

## 3. Decisions the work order did not settle

- **There is still no way to "confirm both" duplicates.** Making one would mean a release control such as "Both are theirs". It would also reverse a WO-4.8 rule (a hand-assigned duplicate is still held) and the field-tested rubricPrint rule that duplicates are held because one may be a misread. I judged that a policy change beyond an S work order with no Out of scope section, so I did not build it. What I did build makes the numbering right whatever path later releases a pair. **The owner should decide** whether a "keep both" action belongs in WO-4.13 or its own work order.
- **What counts as "earlier in this scan":** every section of the same pair that is not excluded and comes earlier in **page order**, held or ready. Not confirm order, so a number does not change as she ticks. An excluded section never counts, because it is never filed.
- **Signature:** `suffixFor(filings, studentId, assignmentId)` is exactly as the work order names it. I added `suffixesFor(filings, sections)` → `[{ filed, before, suffix } | null]` for the scan-level numbering. `fileName()`'s contract is unchanged.
- **Wording:** "Already filed once: this will be (2)" is the work order's text, without a trailing period, matching the "File name: …" line above it. I wrote the other cases myself: twice, N times, earlier in this scan, and both together.
- **Which filings count:** a filing entry that is not an object is skipped, as `quarantine.js` skips an empty print copy. Ids are compared as given. A filing whose Drive file was deleted still counts (data-model.md § Filings).

## 4. Out-of-scope temptations declined; conventions

- **Declined:**
  - a "Keep both" control for duplicates (above);
  - recounting the suffix at upload time (Phase 5, WO-5.4, will call `suffixFor` as each filing lands);
  - giving the reason line its own CSS class. It uses `row-sub`, so the style is not new and the 44px rule does not apply.
- **Conventions:**
  - The scan-level numbering lives in the core (`suffixesFor`); the shell only turns counts into words.
  - The fixture for "already filed" is a sibling backup with the same `docId`, so the existing scan PDF fits it.

## 5. Draft CHANGELOG.md entry

```
- WO-4.11: Already filed, shown as (2). suffixFor(filings, studentId, assignmentId) in
  core/logic/naming.js counts the record's filings for the pair (0 → none, 1 → (2), 2 → (3)); never Drive.
  suffixesFor() numbers a scan's sections in page order, so the second of two sections for one student
  and assignment (both still held as duplicate_code) is numbered after the first; an excluded one never
  counts. The review's file name carries the suffix, with the reason under it ("Already filed once: this
  will be (2)"). New fixture data/samples/portfolios-2024-2025-review-30-filed-backup.json. Service worker
  v48.
```
