# Result — WO-4.14 Keep both copies

Implementer, 2026-12-22. Nothing committed or pushed. `git log -1` is still `414faf8`.

## 1. Acceptance

**1. "Both are theirs" on either of two `duplicate_code` sections makes both ready when nothing else holds them, numbered in page order: none and `(2)` with no earlier filing, `(3)` and `(4)` for a student filed twice.** Met.
- `review.test.mjs`, "WO-4.14: keepBoth on either of a duplicate pair…": tried on index 1 and on index 5. Both sections end ready, `reasons: []`, and the sum is 12 + 0 = 12. The frozen inputs are unchanged and every object returned is new.
- `file-review.test.mjs`, "WO-4.14: "Both are theirs" on either of two duplicate_code sections…", on the `--duplicate` plan:
  - Before: both of Cleo Rowan's rows are ✕ Twice. The actions read Split…, Assign…, Both are theirs, Exclude. The sum is 55 + 7 = 62.
  - After: both rows are ✓ Ready. The file names are `…Rowan, Cleo.pdf` (no reason line) and `…Rowan, Cleo (2).pdf`, which has WO-4.11's "Another section of theirs … this will be (2)" under it. The sum is 59 + 3 = 62.
  - The test runs for a tap on either copy.
- "WO-4.14: in the filed year…": `(3)` "Already filed twice: this will be (3)" and `(4)` "Already filed twice, and another section … : this will be (4)".
- **Real browser:** headless Chrome over CDP, fresh profile, `tools/serve.mjs`, SW cache `portfolios-shell-v49`. I restored the plain year and dropped `data/review-30-scan-duplicate.pdf`, which the real pdf.js and jsQR read.
  - Before: 55 + 7 = 62, both rows Held with Both are theirs.
  - After clicking: 59 + 3 = 62, both rows Ready, `Rowan, Cleo.pdf` and `Rowan, Cleo (2).pdf`.
  - On a fresh load with the filed year restored, the same steps gave `(3)` and `(4)` with the reason lines above.

**2. A section that also fails another check (no folder, Short) is still held for that reason after "Both are theirs".** Met.
- `review.test.mjs`, "WO-4.14: keeping both clears only the duplicate hold…": with no folder, both sections are `['no_folder']` after `keepBoth`. With Short, the pair ends ready plus `['suspicious_length']`.
- `file-review.test.mjs`, "WO-4.14: a section that also fails another check…": Cleo with her folder removed shows ✕ No folder on both rows. Her second copy without its page 2 shows ✓ Ready and ✕ Short.
- **Mutation:** changing `judge()` to clear every reason fails 3 checks.

**3. A third section for the same pair, made later by a split and an assign, holds all three again.** Met.
- `review.test.mjs`, "WO-4.14: a third section for the pair…".
- `file-review.test.mjs`, "WO-4.14: a third section for the same pair…": I kept both copies, split the lined page off (the pair stays ready), then assigned that page to Cleo through the search. All three rows are ✕ Twice and offer Both are theirs. The sum is 55 + 8 = 63.
- **Mutation:** changing `judge()` to lift the hold when any one section is kept fails both checks.

**4. "Hold again" puts both back to `duplicate_code` exactly; `tally()` balances after every step; nothing mutated.** Met.
- **Exact restore:** `holdBoth(keepBoth(s, i), j)` deep-equals `s` for either copy, and its `judge()` deep-equals the original's.
- **Balance:** every step goes through `balanced()`, which runs `tally()` against the scan's page count.
- **No mutation:** the inputs are deep-frozen and their JSON is compared before and after.
- **Random run:** the 2,000-scan run now also applies `keepBoth` and `holdBoth`, with an assertion that more than 50 keeps were tried.
- **Screen:** in `file-review.test.mjs`, after Hold again the rows are identical JSON to those before Both are theirs, and drawn identically. The confirmation is forgotten and the sum is back to 55 + 7. The frozen document is unchanged and there were 0 requests.
- **Chrome:** Hold again gave 55 + 7 = 62 and both rows Held with Both are theirs.
- **Mutation:** making `holdBoth` a no-op fails 3 checks.

**5. `node tools/test.mjs` passes.** Met.
- I ran it after the last edit. It printed `all passed` and exited 0.
- Conformance (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`) printed `0 violations · 1 warning` (the existing mockup warning) and `PASS`.
- Test counts: `review.test.mjs` 23 ok, `file-review.test.mjs` 33 ok.

**Also checked in Chrome:**
- From choosing the PDF to Hold again, the Network domain saw only the 7 `localhost:5178/vendor/…` GETs.
- `performance.getEntriesByType('resource')` found nothing outside the origin.
- I stopped Chrome and the server, both by their PIDs.

**Not checked (👤, in TESTING.md):**
- Keyboard focus after Both are theirs. The code focuses the row's Confirm, which I did not observe in the browser.
- The 44px touch size on a real device. The buttons are `.class-action-btn`, which the coarse block already sets to `min-height: 44px` (asserted in `file-review.test.mjs`), so no new CSS was needed.

**Fixture check:** pdf-lib shows pages 61 and 62 of the duplicate PDF have byte-identical content streams to pages 4 and 5.

**Phase file:** I ticked the 5 Acceptance lines in `plans/work-orders/phase-4-split-review.md`. None is a 👤 line. I did not touch the Status line (the orchestrator's dispatch edit was already there).

## 2. Files changed

- `app/core/logic/review.js`:
  - adds `keepBoth` and `holdBoth`;
  - `copy()` carries `keptBoth`;
  - `judge()` lifts `duplicate_code` only when every non-excluded section of the pair has the mark, and sets `keptBoth: true` on the judged entry;
  - header documented.
- `app/shell/file-review.js`:
  - the held line now names all three choices;
  - row fields `duplicate` and `keptBoth`;
  - the row's line ends "every copy kept by you";
  - Both are theirs and Hold again buttons;
  - header updated.
- `app/shell/file.js`: `keepBothSections()` and `holdBothSections()`, each going through `changed()` and so ending in `paintFile()`.
- `app/shell/shell.js`: the `data-review-keep-both` and `data-review-hold-both` listeners, and the hook docs.
- `app/sw.js`: v48 → v49, with its note.
- `tools/make-review-scan.mjs`: `--duplicate`, `DUPLICATE = 2` (Cleo Rowan), and the header.
- `tools/tests/review.test.mjs`: 5 new checks, and the random run extended.
- `tools/tests/file-review.test.mjs`: 5 new checks, and the hook list extended.
- `data/samples/README.md`: the `--duplicate` option recorded.
- `TESTING.md`: `### WO-4.14 — Keep both copies` added after WO-4.11.
- `plans/work-orders/phase-4-split-review.md`: Acceptance ticks.

## 3. Decisions the work order did not settle

- **Where the check lives:** in `judge()`, after `classify()`. `quarantine.js` is unchanged, so every split, assign, exclude and merge applies the rule because each ends in a judge.
- **How the marks travel:** `splitAt`'s head and `merge`'s joined section keep the mark, like every other mark. `assign()` drops it, because it builds a new section, so a section assigned into a pair must be kept again. `exclude()` keeps it, but an excluded section never counts.
- **What `holdBoth` clears:** it removes the mark from every section of the pair, excluded ones included, so `keepBoth` then `holdBoth` restores the sections exactly.
- **When `keepBoth` throws:** a RangeError for a section with no code, an excluded section, or a section with no second non-excluded copy.
- **What the judged `keptBoth` means:** it is set only when the hold was actually lifted. Hold again therefore shows only on rows where the keep is in effect. When a third section appears, the rows offer Both are theirs again rather than both buttons.
- **The duplicated student is Rowan, Cleo** (3rd printed), because the filed year already has her filed twice, so one PDF covers both the `(2)` and the `(3)`/`(4)` cases. Her second copy sits at the end of the stack, so page order and row order differ.
- **Small additions beyond the Deliverables:**
  - the row's line gains "every copy kept by you", parallel to "assigned by you";
  - the announcement names the file names in page order.

## 4. Out of scope declined; conventions

- I did not merge copies, guess double-feeds, number anything at upload time, or write to the record.
- No new CSS: both buttons reuse `.class-action-btn`, as Assign… does.
- I noticed one thing I did not change. In my first CDP run I restored a second year and dropped a second scan without reloading. While the new read was in progress, the previous scan's review stayed on screen and my click did nothing. That looked like my script clicking before the read finished, not this work order's code. I did not investigate further.

## 5. Draft CHANGELOG entry

```
- WO-4.14: Keep both copies. A section held ✕ Twice (two covers for one student and assignment in a scan)
  now offers **Both are theirs**: every copy is filed, numbered in page order (none and (2), or (3) and (4)
  after two filings). Other holds (no folder, Short) still hold; a third copy made later by a split and an
  assign holds them all again; **Hold again** puts them back. core/logic/review.js keepBoth()/holdBoth();
  judge() lifts duplicate_code only when every copy is kept. `make-review-scan.mjs --duplicate`. Service
  worker v49.
```
