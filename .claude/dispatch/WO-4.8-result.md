# Result — WO-4.8 Assign, split, confirm a cover

Implementer, 2026-12-22. Nothing committed or pushed.

## 1. Acceptance, line by line

1. **Each operation is tested, and `tally()` balances after every one.** Met.
   `tools/tests/review.test.mjs` (18 `ok`) covers `splitAt`, `merge`, `assign` and `exclude`. After each one it runs `tally(judge(…), scanned)` and checks that every page is in exactly one section. It also runs 2,000 seeded random scans with up to 6 operations each (1,770 operations in all), with `tally()` after every one and every input deep-frozen and compared before and after.
   Mutation runs, each restored afterwards:
   - split-off part starting a page late: 4 checks fail
   - `excluded` ignored by `judge()`: 2 fail
   - `splitAt` writing to its input: 5 fail
   - assigned section forced ready: 1 fails

   On screen, `tools/tests/file-review.test.mjs` reads the sum line after each change: split, assign, exclude and Not a cover all end in `paintFile()`.
2. **An unresolved range assigned to a student becomes ready only if WO-4.5's checks pass.** Met.
   - In `review.test.mjs`, an assigned section is ready only with a folder and the printed page count. Otherwise it is held as `no_folder`, `unknown_student`, `unknown_assignment`, `duplicate_code` (on both sections) or `suspicious_length`.
   - On screen, `file-review.test.mjs` assigns to a student whose folder was removed, and the section stays held with ✕ No folder.
   - In Chrome, a 1-page split assigned to a student came back held with ✕ Short.
3. **A ⚠ Long section split at the missed cover's page, then assigned: two sections with the right counts, names and flags, and the sum unchanged.** Met.
   - Node, two cases: 2-page students; and lined paper behind the missed cover, where `may_hold_missing` names the student first.
   - `file-review.test.mjs` runs it on the fixture plan.
   - In headless Chrome 159 on the new `data/review-30-scan-covers.pdf`, *Larch, Iris* starts at 17–20 (4 pages, ⚠ Long), sum 55 + 5 = 60.
     - Split at page 19: she has 17–18, Ready, no flag; 19–20 is split off, sum 53 + 7.
     - Assigned to *Maple, Jory*: 19–20, Ready, "assigned by you"; sum 55 + 5 = 60.
4. **A `cover_unread` section shows the whole name block on a cover printed at 92 %, and lists the missing students first.** Not ticked: it needs the owner's real 92 % print (🙋, step 8 of the TESTING section). The evidence I do have:
   - **The crop rectangle.** It is x 0.20–5.80, y 0.00–1.51 in, at 200 dpi (1120 × 302 px). `tools/tests/name-crop.test.mjs` (7 `ok`) holds all three lines inside it at 100 %, 92 %, 90 %, and when moved 0.3 in.
   - **The spike check with the real pdf.js.** On `/spike/pdf-check/`, the new `name-crop-fit-92` check passes, along with all 35 checks: 3 bands of ink, none at the edge, and the image showed "Joy Adeyemi / Block B / J4R8TW" whole.
   - **The app on the 92 %-shrunk PDF.** In the panel, in order:
     - the crop, which shows "Uma Poplar / Sample Review Block / RV21SN" whole
     - "Whose is it? …" and the four missing students as buttons
     - Someone else…, then Not a cover

     Choosing *Poplar, Uma* makes the row Ready, sum 57 + 3 = 60.
   - **Node.** `file-review.test.mjs` asserts the same panel order.
5. **"Not a cover" merges a `cover_unread` section into the one before it, and `tally()` balances.** Met in Node. In `review.test.mjs`, a false "seen" page is merged and every section becomes ready, 6 + 0. In `file-review.test.mjs`, the section before runs on to 4 pages with ⚠ Long, 57 + 3 = 60, and its confirmation is forgotten. Not run in Chrome.
6. **`node tools/test.mjs` passes.** Met: exit 0, `all passed`, 60 files `ok`. The conformance check (`--skip design/`) gives `0 violations · 1 warning` (the mockup's, as before) and `PASS`.
   At 390 px with touch, `(pointer: coarse)` matches and every control is at least 44 px tall:

   | Control | Size (px) |
   |---|---|
   | Split… | 67 × 44 |
   | Assign… | 78 × 44 |
   | Exclude | 73 × 44 |
   | Confirm | 76 × 44 |
   | A student's button | 196 × 48 |
   | Search field (16 px text) | 288 × 44 |
   | New section from here | 88 × 132 |

   The page does not scroll sideways. The only network requests were the 7 `localhost:5178/vendor/…` files.

**Ticks.** In `TESTING.md` I ticked lines 1, 2, 3, 5 and 6, and left line 4 `[ ]`. Auto mode refused my edit ticking the same lines in `plans/work-orders/phase-4-split-review.md` ("Undermining Oversight"), so the work order's boxes are all still `[ ]`. I did not try it another way.

## 2. Files

**New**
- `app/core/logic/review.js`
- `app/core/pdf/name-crop.js`
- `tools/tests/review.test.mjs`
- `tools/tests/name-crop.test.mjs`

**Changed**
- `app/shell/file.js`, `app/shell/file-review.js`, `app/shell/shell.js`, `app/shell/shell.css`, `app/index.html` (the note and a comment only)
- `app/sw.js` (v47; review.js and name-crop.js added to the SHELL list)
- `app/spike/pdf-check/pdf-check.js`, `app/spike/pdf-check/index.html`, `app/spike/spike.css` (the `name-crop-fit-92` check)
- `tools/make-review-scan.mjs` (new `--covers` option, writes to `data/`, which is ignored)
- `tools/tests/file-review.test.mjs` (6 new checks; import lists; the stand-in `getElementById` now finds drawn ids)
- `docs/data-model.md` (`split_off` and `excluded` added to the list of reasons)
- `TESTING.md` (the WO-4.8 section)

`plans/work-orders/phase-4-split-review.md` shows as modified, but that is the orchestrator's Status change from before I started; my edit to it was refused.

## 3. Decisions the work order left open

- **Signature: `assign(section, studentId, assignmentId?)`.** A code-less section has no assignment, so the shell passes in the one from `assignmentFor()`. That is the section's own, else the nearest coded section before it, then after it, then the scan's `expectedCovers()` assignment. The assignment appears in the row's line and file name once assigned.
- **Two hand-made holds live in `review.js`'s `judge()`, not in `quarantine.js`.**
  - `split_off` (pages split off and not yet assigned) and `excluded` (pages excluded, never filed).
  - `judge()` passes the other sections to `classify()` unchanged and holds these two itself.
  - So an excluded section counts in no class norm and is no duplicate of anyone. `quarantine.js` is untouched.
  - `docs/data-model.md`'s list of reasons gains both names.
- **Every section offers Exclude.** There is no undo (that is WO-4.13), but **any held section, an excluded one included, can be assigned**. That is the way back from a mis-tap.
- **Not a cover is not offered when the seen page is the first section.** There is no section before it to merge into.
- **The name block is cut out during the read, while the scan's bytes are still in memory.** Only the seen pages are opened, into one reused canvas, with `page.cleanup()` after each.
  - Resolution is 200 dpi; the crop is shown at most 560 px wide.
  - A cover fed upside down is not turned, so its crop shows the foot of the page.
  - If the crop fails, the panel says so in words.
- **Student buttons carry the section's first page and the button's place in the drawn list, never the student's id.** This keeps `file-review.js`'s "page only in attributes" habit. Their `aria-label` names the student, as Confirm's already does.
- **"Missing from this scan".** It means: printed this assignment in any class, not yet filed for it, and with no coded section in the scan. The list is sorted by name.
- **One search open at a time.** On a cover's row, Someone else… opens it.
- **The cover's row title is now "Cover found, code unreadable"**, as the work order words it. Unreadable codes keep "Cover sheet not read".

## 4. Declined, and conventions set

**Out of scope, declined:**
- `movePages`
- merge offered on every section
- undo
- Escape to close the search
- Enter to pick the only match
- turning the crop of an upside-down cover

**Conventions set:**
- `.scan-thumb-split` is a new tappable class, in both the grouped `touch-action` selector and the coarse block.
- `.review-panel` sits on the subdued card.
- Student choice buttons are `.class-action-btn` with two lines.
- A `--covers` fixture variant (missed cover + taped cover + 92 % shrink) for hand-run checks.

## 5. Draft CHANGELOG entry

```
### Added
- WO-4.8: the review can change a split. Split a section at a page ("New section from here"), assign a held
  section to a student (the students missing from the scan first, then a search by name or id), exclude a
  section (counted as unresolved, never filed), and say "Not a cover" to a cover seen but not read, whose
  name block is cut out of the scan and shown on its row. Each change is judged again by the quarantine's
  rules and the sum recomputed. core/logic/review.js, core/pdf/name-crop.js; nothing is written or sent.
```
