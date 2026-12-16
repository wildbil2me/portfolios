# Field test — TEMPLATE (WO-4.1): rename to `field-test-<date of the sitting>.md` and fill in

> **Awaiting the sitting.** Every cell marked **⏳** is blank until the owner's sitting on the school
> copier (by Fri 2026-12-18). Nothing in this file is a measurement yet. When the sitting is done:
> `git mv docs/field-test-TEMPLATE.md docs/field-test-<date>.md`, fill every ⏳, delete this box and the
> *How to fill* notes, and write the verdict into [qr-spec.md](qr-spec.md) § 8.

The first run of this app's symbol on physical paper: qr-spec.md's code (version 3, 0.80 in, at x 7.30–8.10,
y 0.30–1.10 in), printed for a fictional class of 30, marked as students would mark it, scanned, and read in
the browser by the splitter's fast path alone (the crop window, Otsu, jsQR; no deep pass). The method is
rubricPrint's [`docs/field-test-2026-09-14.md`](../../hwg-rubricPrint/docs/field-test-2026-09-14.md)
(`c:\dev\hwg-rubricPrint`), and its table is the one compared against below.

**No scan and no image of a sheet goes in the repo** (WO-4.1): the names are fictional, but the rule is
the rule. These are the measurements worth keeping; the PDFs stay in `data/` or are deleted.

*How to fill:* every figure comes from the "Read a scan" panel on http://localhost:5178/spike/pdf-check/,
whose sentences and JSON (pre#scanResult) carry codes and never names. TESTING.md § WO-4.1 is the step by
step.

## The sitting

| | |
|---|---|
| Date | ⏳ |
| Copier (make and model, as on its label) | ⏳ |
| Printed from | `field-test-2-page-30-students.pdf` (WO-3.5's 2-page build, 60 pages), 100 % / actual size, two-sided long-edge, US Letter |
| Paper | ⏳ (the school's usual copy paper, or what) |
| Laptop and browser that read the scans | ⏳ (e.g. the laptop's Chrome version, from chrome://version) |

## What was done to the sheets

The marks are the test (WO-4.1 Trap: a field test of untouched paper measures the printer). Record the
**code** printed on each marked sheet's third line, so a miss can be matched to its mark.

| Mark | Sheet's code | What exactly (where on the page, how heavy) |
|---|---|---|
| Pen across the page (every sheet, as written work) | all | ⏳ |
| Folded | ⏳ | ⏳ (folded how: in half, in thirds; does the crease cross the code?) |
| Sticky note near the code | ⏳ | ⏳ (how near; did it stay on through the feeder?) |
| Crumpled and flattened | ⏳ | ⏳ |
| Extra lined paper behind it | ⏳ | ⏳ (how many sheets, written on or blank) |
| Anything else that happened | ⏳ | ⏳ |

## Two scans

| | Scan A: 300 dpi, set by hand | Scan B: the copier's default settings |
|---|---|---|
| Settings (resolution, colour / grey / black-and-white, two-sided, file type, any "auto" options) | ⏳ | ⏳ |
| Scanned face-up, one PDF | ⏳ | ⏳ |
| File size | ⏳ | ⏳ |
| Pages scanned | ⏳ | ⏳ |
| Page size(s) the panel reported | ⏳ | ⏳ |
| **Hit rate on the fast path** (covers read, of 30) | ⏳ | ⏳ |
| Missed codes | ⏳ | ⏳ |
| Read on more than one page | ⏳ | ⏳ |
| Other codes (not ours, unknown format, unreadable, unexpected) | ⏳ | ⏳ |
| Total time | ⏳ | ⏳ |
| Time a page: mean / most (and which page) | ⏳ | ⏳ |
| Memory: Chrome's measurement, or why none | ⏳ | ⏳ |
| Memory: Task Manager, this tab's highest "Memory footprint" | ⏳ | ⏳ |
| Memory: JS heap after page 1 / most / at the end (a hint only: Chrome rounds it) | ⏳ | ⏳ |
| Pages decoded after Otsu / from the raw greys only | ⏳ | ⏳ |

*How to fill "Time a page" and "Memory" per page:* the panel's per-page rows give each page's time; copy
the run's sentences here, and for anything unusual (a slow page, a jump in memory) name the page.

## Every miss, and what was on the sheet

One row per cover the fast path did not read, in either scan. "None" is a result too: write it.

| Scan | Code | Page in the scan | What was on that sheet (the mark from the table above, or nothing) | Readable by eye? | Cause, as far as can be seen |
|---|---|---|---|---|---|
| ⏳ | ⏳ | ⏳ | ⏳ | ⏳ | ⏳ |

## Where the code landed on paper

As rubricPrint measured it (its x 0.832–0.928, y 0.052–0.125 of the page, skew under 0.5°, symbol 20.1–20.5
mm against 20.0). From the panel's "Where the codes landed" line, scan A.

| | measured | the sheet's own geometry (qr-spec.md § 4) |
|---|---|---|
| x (in) | ⏳ | 7.30 – 8.10 |
| y (in) | ⏳ | 0.30 – 1.10 |
| tilt | ⏳ | — |
| symbol (in across) | ⏳ | 0.80 |

## Against rubricPrint's 5 of 5

| | sheets | marked? | codes read from the crop | symbol |
|---|---|---|---|---|
| rubricPrint, 2026-09-14, duplex scan (06:53) | 5 | no: handwritten pages, no deliberate damage | **5 of 5** (after Otsu and the widened crop; 2 of 5 before) | version 4, 0.80 in (20 mm), lower and further left |
| This app, scan A (300 dpi) | 30 | yes (above) | ⏳ | version 3, 0.80 in, at x 7.30–8.10, y 0.30–1.10 in |
| This app, scan B (copier default) | 30 | yes (above) | ⏳ | the same |

rubricPrint's 5 of 5 is on clean sheets; a miss here on a sheet that was deliberately damaged is not the
same failure as a miss on a clean one. Say which each miss was.

## The verdict

⏳ One of, in the owner's words, and copied into qr-spec.md § 8:

- **The symbol stands**: every cover readable by eye was read on the fast path at 300 dpi (and say what
  the default-settings scan did).
- **The symbol changes**: what (size, position, error correction), why from the misses above, and the
  owner's approval with its date. The change is an edit to qr-spec.md and WO-3.3, made before WO-3.12
  prints a real class.

## For WO-4.2 and WO-4.10 (the maintenance step)

⏳ What the measurements say for the deep pass (how many pages would need it, and its resolution) and for
memory (the per-page figures, and the largest scan this laptop handled), so the two provisional work orders
can be revised before either runs.
