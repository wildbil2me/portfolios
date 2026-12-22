# Result: WO-4.12, A cover seen but not read

Implementer, 2026-12-22. Nothing is committed or pushed. I did not touch the work order's Status, the roadmap, the dashboard or CHANGELOG.md. `plans/work-orders/phase-4-split-review.md` was already modified when I started (the orchestrator's Status change), and I did not touch it.

How the evidence was gathered:
- **Node:** `tools/tests/finders.test.mjs` (new, 13 checks), plus new checks in `read-scan.test.mjs` (26 checks in all), `split.test.mjs` (21) and `quarantine.test.mjs` (24).
- **Browser:** headless Chrome over the DevTools protocol, driven by scratch scripts kept outside the repo, against `node tools/serve.mjs`. The result was `state pass`, 33 checks, no failures, and no console error or exception.
- **Real scans:** read in that same headless Chrome. Only page numbers, counts and booleans were read back. No code, no name and no image was read back or recorded.

## 1. Acceptance lines

1. **[x] A defaced cover comes back `path: 'seen'` with `text` null. A page with no code comes back `none`, and a decoded cover keeps `crop` or `deep`.**
   - **Node, `read-scan.test.mjs`:** "a cover whose code's data is defaced but whose three finder squares are intact comes back seen, with text null".
     - It uses two defacings: every module but the finder squares erased, and rows and columns 9–19 erased.
     - Each gives paths `crop none seen none crop none` and `r[2]` equal to `{ page: 3, text: null, path: 'seen' }`.
   - **Node, same file:** a defaced cover upside down, and one at the field test's Fit landing, are both `seen`. Their work pages stay `none`.
   - **Node, same file:** "a decoded cover keeps crop or deep beside a seen one" gives `crop none deep none seen none`.
   - **Node, `finders.test.mjs`:** each defaced symbol is first checked to be undecodable by the vendored jsQR, and is then seen.
   - **Browser, `read-scan-seen`, with real pdf.js:** a fictional cover built with pdf-lib, a white cross drawn over the code and the finder squares left whole, gives "3 expected: paths 1:crop(K7M3QX) 2:none 3:seen 4:none 5:crop(P2X9HD) 6:none; deep-read pages [2, 3, 4, 6]; 2 canvas(es) made; every page cleaned up after each read: true".

2. **[x] `seen` is reported only by the deep pass: with `expected` met by the crop, no page is `seen`.**
   - **In the code:** `'seen'` is set only in the deep-pass loop of `read-scan.js`, from `readDeep()`'s result.
   - **Node:** "seen is reported only by the deep pass" runs the same scan with expected 2 and gets `crop none none none crop none` with no 200 dpi render. With expected 0 it gets `none`.
   - **Browser, `read-scan-seen`, second half:** "2 expected (met by the crop): paths 1:crop(K7M3QX) 2:none 3:none 4:none 5:crop(P2X9HD) 6:none; deep-read pages []".

3. **[ ] `splitPages` starts a `cover_unread` section at a seen page, and the pages after it stay in that section. `classify()` holds it, never ready. `tally()` still balances.** Left unticked, because **`tally()` does not exist**. The brief says WO-4.5 left it in `quarantine.js`. It did not: `tally()` is WO-4.6's deliverable (phase file, WO-4.6), and grep finds no `tally` in `app/core/`. Building it is out of scope.
   - **`split.test.mjs`, the split:** "a page seen but not read starts a cover_unread section, and the pages after it stay in it". `[cover, null, {seen:true}, null, null, cover, null]` gives sections 1–2, 3–5 `cover_unread`, and 6–7.
   - **`split.test.mjs`, edge cases:** a seen page on page 1, one after leading pages, one on the last page, and two in a row each come out as expected. The 2,000 seeded random scans now include seen pages, and every one still passes `holds()`.
   - **`split.test.mjs`, bad input:** `{seen:false}`, `{seen:1}`, an extra key, an array and `{}` each throw.
   - **`quarantine.test.mjs`, the hold:** the section is `unresolved` with `reasons: ['cover_unread']`, whatever the roster and prints. A class of 30 with one cover seen gives 29 ready sections and that one held, and the student before it is not flagged long. With the same cover `null`, that student's section gets `may_hold_missing` naming the absent student.
   - **`quarantine.test.mjs`, the balance:** a local `balances()` stands in for `tally()`. It checks what WO-4.6 specifies: every page is in exactly one section, and ready + unresolved = scanned (6 + 2 = 8 on the small scan, 87 + 3 = 90 on the class of 30). The verifier should judge whether that is enough for the line.

4. **[ ] 🙋 On the field-test scan, the work pages give no `seen`, or each one that does is listed.** Not ticked, because it is a 🙋 line. The evidence I have:
   - **Both scans through the panel, with Covers expected set to 31**, so the deep pass read all 32 pages without a code:
     - `data/scan_wtoomey_2026-12-16-08-11-54.pdf`: "✓ Read 62 pages: 30 of 31 covers (crop 30, deep 0), 0 seen, not read.", in 69.3 s.
     - `data/scan_wtoomey_2026-12-16-08-31-22.pdf`: the same status line, in 63.5 s.
   - **The detector on real paper.** A scratch probe rendered every page of both scans at 200 dpi, applied Otsu, then ran `seesCode()`:
     - On each scan, **all 30 covers were seen** (they decode anyway) and **0 of the 32 work pages were**.
     - `seesCode()` took 13–14 ms a page on average, and 44 ms at most.
   - TESTING.md has the owner's desk steps.

5. **[x] `node tools/test.mjs` passes, and the seam check passes.**
   - `node tools/test.mjs` printed `ok    check-core.mjs: 15 file(s) under app/core/` (`finders.js` is the new file), then 54 `ok` lines, then `all passed`, and exited 0.
   - Conformance (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`) printed `0 violations · 1 warning` (the old `mockups/interface.html:96`) and `PASS — 0 violations across 1 app`.

**Mutation checks** (Node; each file restored afterwards and the restore confirmed with `diff -q`):

| Mutation | Checks failed |
|---|---|
| `seesCode()` always false | 7 in finders, 4 in read-scan |
| Right-angle test removed | 1 |
| Reader writes `none` in place of `seen` | 4 |
| A seen page starts nothing | 4 in split, 2 in quarantine |
| `cover_unread` not in quarantine's `SPLIT_ISSUES` | 3 |
| Quorum 1 instead of 2 | **0** |

On the last row: no drawn case tells a quorum of 1 from a quorum of 2. The quorum is a defence against noise that my drawn cases never trigger.

## 2. Files changed

- `app/core/pdf/finders.js` (new): `findFinders()`, `seesCode()`, `MIN_MODULE`, `MAX_MODULE`. No import and no library.
- `app/core/pdf/read-scan.js`:
  - `readDeep()` returns `{ text, seen }`, and calls `seesCode()` on its Otsu buffer when nothing decoded;
  - the deep loop sets `path = 'seen'`;
  - the header documents `'seen'` and how to map the results onto `splitPages`.
- `app/core/logic/split.js`: accepts exactly `{ seen: true }` and opens `{ code: null, issue: 'cover_unread' }` there; header updated.
- `app/core/logic/quarantine.js`: `cover_unread` added to `REASONS` (after `unreadable_payload`) and to `SPLIT_ISSUES`; header updated, including the `may_hold_missing` paragraph, which now points at WO-4.12.
- `docs/data-model.md`: the list of reasons gains `cover_unread`, with one sentence on what it is.
- `app/spike/pdf-check/pdf-check.js`:
  - the `taped` reshape;
  - the `read-scan-seen` check;
  - the panel counts `seen` in its second line, its status line and the JSON `counts`, and a seen row gets a `badge-warn` "⚠ seen, not read".
- `app/spike/pdf-check/index.html`: a header comment only.
- `app/spike/spike.css`: `.badge-warn`, with the same values as `shell.css` (`#fff3cd` / `#8a6d1a`).
- `app/sw.js`: `./core/pdf/finders.js` added to SHELL, and CACHE bumped to `portfolios-shell-v43` with a version note.
- `tools/tests/finders.test.mjs` (new). `tools/tests/read-scan.test.mjs`: an `erase` option in the stand-in, and 5 checks. `tools/tests/split.test.mjs` and `tools/tests/quarantine.test.mjs`: new checks.
- `TESTING.md`: `### WO-4.12 — A cover seen but not read` after WO-4.5, under Phase 4.

## 3. Decisions the work order did not settle

- **Where the detector lives:** `app/core/pdf/finders.js`, as the deliverable says, even though it is pure pixel code that could sit beside `otsu.js` in `logic/`.
- **The method**, which is not lifted, because rubricPrint has none:
  - each row is searched for the 1:1:3:1:1 runs within half a module, then cross-checked down the column (total within 40 %) and across again;
  - a square needs 2 confirming rows;
  - three squares count as a code when they form an L: modules within 1.5 ×, sides within 1.3 ×, |cos| ≤ 0.25 at the corner, and sides 12–180 modules (every QR version);
  - modules may be 2–24 px at 200 dpi.
  - **It deliberately has no diagonal cross-check,** unlike ZXing: a pen line across a finder is a typical mark, and the work order says to lean towards catching.
  - **It accepts any QR, not only our size.**
- **It runs on the deep pass's Otsu buffer,** which may already be turned 180° (an L is an L either way up). It runs only when all four decode tries failed, so it adds no render, canvas or jsQR call; a Node check counts all three.
- **`splitPages` accepts exactly `{ seen: true }`.** `{ seen: false }` or any extra key throws a TypeError, as other bad entries do: a page not seen is `null`. I did not add a helper to map `readScan` results onto `splitPages`. The one-line mapping is documented in both headers.
- **`cover_unread` sits fourth in `REASONS`,** right after `unreadable_payload`. Split's issues are mutually exclusive on a section, so the order among them never decides a `reason`.

## 4. Out of scope declined, conventions set

- **Declined:**
  - building `tally()` (WO-4.6);
  - any confirm step or name-block crop on screen (WO-4.8);
  - changing the crop window, the deep pass's tries or its resolution (WO-4.2);
  - a helper mapping `readScan` results to `splitPages` input;
  - a mention in qr-spec.md § 2 (the deliverable names only data-model.md).
- **Conventions set:**
  - `{ seen: true }` is the split's marker for a seen page.
  - A `seen` row on the check page is `badge-warn` with the text "⚠ seen, not read".
  - The reshape `how: 'taped'` whites out rows and columns 9–19 of the symbol.

## 5. Draft CHANGELOG.md entry

```
### Added
- A cover seen but not read (WO-4.12): when the deep pass decodes nothing on a page but sees a QR code's
  three finder squares in an L (`core/pdf/finders.js`, no library), `readScan()` marks the page `seen`.
  `splitPages()` takes `{ seen: true }` and starts a section there with the issue `cover_unread`, so a
  defaced cover's pages no longer join the previous student; `classify()` holds it. On both field-test
  scans the detector saw all 30 covers and none of the 32 work pages. `/spike/pdf-check/` counts `seen`
  beside the other paths and gains `read-scan-seen`. Service worker cache v43.
```
