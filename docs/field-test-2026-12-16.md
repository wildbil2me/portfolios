# Field test — 2026-12-16 (WO-4.1)

The first run of this app's symbol on physical paper: qr-spec.md's code (version 3, 0.80 in, at x 7.30–8.10,
y 0.30–1.10 in), printed for a fictional class of 30, marked as students would mark it, scanned, and read in
the browser by the splitter's fast path alone (the crop window, Otsu, jsQR; no deep pass). The method is
rubricPrint's [`docs/field-test-2026-09-14.md`](../../hwg-rubricPrint/docs/field-test-2026-09-14.md)
(`c:\dev\hwg-rubricPrint`), and its table is the one compared against below.

**No scan and no image of a sheet goes in the repo** (WO-4.1): the names are fictional, but the rule is
the rule. These are the measurements worth keeping; the PDFs stay in `data/` or are deleted.

Every figure comes from the "Read a scan" panel on http://localhost:5178/spike/pdf-check/, whose
sentences carry codes and never names, except the Task Manager figure, which the owner read off Chrome's
Task Manager. Cells marked "not recorded" were not taken at the sitting.

## The sitting

| | |
|---|---|
| Date | 2026-12-16 |
| Copier (make and model, as on its label) | Not recorded (owner's choice) |
| Printed from | `field-test-2-page-30-students.pdf` (WO-3.5's 2-page build, 60 pages), two-sided long-edge, US Letter. **Printed at "Fit to printable area", not Actual size** as TESTING.md asked: see "Where the code landed" |
| Paper | Regular white copy paper |
| Laptop and browser that read the scans | The owner's laptop, Chrome (version not recorded) |

## What was done to the sheets

The marks are the test (WO-4.1 Trap: a field test of untouched paper measures the printer). Record the
**code** printed on each marked sheet's third line, so a miss can be matched to its mark.

| Mark | Sheet's code | What exactly (where on the page, how heavy) |
|---|---|---|
| Pen across the page (as written work) | many, not all | Pen across most sheets |
| Folded | J4R8TW | Folded into quarters; no crease crosses the code |
| Sticky note near the code | — | Skipped: the owner's choice. Sticky notes aren't used in class, and they risk jamming the feeder |
| Crumpled and flattened | C5D9EF | Crumpled, then flattened |
| Extra lined paper behind it | D6E2FG | 1 sheet of lined paper: one side written on, the other blank (2 extra scanned pages) |
| Lines drawn around the code | E7F3GH | Pen lines around the QR code |
| A cross drawn over the code | F8G4HJ | Pen cross over the QR code itself |

## Two scans

| | Scan A: the first pass | Scan B: a second pass, the same settings |
|---|---|---|
| Settings (resolution, colour / grey / black-and-white, two-sided, file type, any "auto" options) | 300 dpi, colour, two-sided, PDF. Everything except two-sided is the copier's default; the owner changes only two-sided, so this is how a teacher here scans | The same as scan A. The copier's defaults are scan A's settings, so scan B is a repeat pass through the feeder rather than a different setting |
| Scanned face-up, one PDF | Yes | Yes |
| File size | not recorded | not recorded |
| Pages scanned | 62 (60 + the lined sheet's 2) | 62 |
| Page size(s) the panel reported | 11.00 × 8.50 in (landscape: saved sideways, rotated in the file) | 11.00 × 8.50 in (the same) |
| **Hit rate on the fast path** (covers read, of 30) | **30 of 30 (100 %)** | **30 of 30 (100 %)** |
| Missed codes | none | none |
| Read on more than one page | not recorded | not recorded |
| Other codes (not ours, unknown format, unreadable, unexpected) | not recorded | not recorded |
| Total time | 62 pages in 5.5 s | 62 pages in 6.0 s |
| Time a page: mean / most (and which page) | 88 ms / 135 ms (page 14) | 95 ms / 164 ms (page 38) |
| Memory: Chrome's measurement, or why none | None: this browser has no `performance.measureUserAgentSpecificMemory()` | The same |
| Memory: Task Manager, this tab's highest "Memory footprint" | Not measured (the field read "1 MB", a typing slip) | 233,566 K, about 228 MB (the panel's field read "1 MB": the figure is from the owner's reading of Task Manager) |
| Memory: JS heap after page 1 / most / at the end (a hint only: Chrome rounds it) | 40 / 148 / 105 MB | 42 / 144 / 87 MB |
| Pages decoded after Otsu / from the raw greys only | not recorded | not recorded |

A separate re-read of scan A's file (not a third pass of the paper) gave 62 pages in 5.1 s, 81 ms a page on
average, 129 ms at most (page 15), and a JS heap of 39 / 182 / 96 MB.

## Every miss, and what was on the sheet

One row per cover the fast path did not read, in either scan. "None" is a result too: write it.

| Scan | Code | Page in the scan | What was on that sheet (the mark from the table above, or nothing) | Readable by eye? | Cause, as far as can be seen |
|---|---|---|---|---|---|
| A and B | none | — | Every cover was read in both scans, including F8G4HJ (a pen cross over the code), E7F3GH (lines around it), J4R8TW (folded in quarters), C5D9EF (crumpled) and D6E2FG (lined sheet behind) | — | — |

## Where the code landed on paper

As rubricPrint measured it (its x 0.832–0.928, y 0.052–0.125 of the page, skew under 0.5°, symbol 20.1–20.5
mm against 20.0). From the panel's "Where the codes landed" line, scan A.

| | measured | the sheet's own geometry (qr-spec.md § 4) |
|---|---|---|
| x (in) | 7.084 – 7.909 (about 0.2 in left) | 7.30 – 8.10 |
| y (in) | 0.52 – 1.394 (0.2–0.3 in lower) | 0.30 – 1.10 |
| tilt | up to 0.68° | — |
| symbol (in across) | 0.739 – 0.787 (up to 8 % small) | 0.80 |

Scan B, the second pass, landed within a few hundredths of an inch of scan A: x 7.067–7.916, y
0.507–1.373, symbol 0.745–0.775 in, tilt up to 0.77°. The feeder is consistent.

Every code was read, but none sat where it was placed. The pattern (left, lower, smaller) is the page
shrunk toward its centre, and the cause is known: the sheets were printed at **"Fit to printable area"**,
not Actual size. On this copier the scaling is a hidden setting the owner had to dig to find, so Fit is
what every teacher here will print at: this run tested the real case, not the ideal one, and the fast path
still read 30 of 30. The reader's crop window took up the difference, so the slack left is less than
qr-spec.md § 4 assumed. For WO-4.2: treat a Fit-shrunk page as normal, and keep the crop's margin at least
what it is now. For the paper-and-copier guide: don't ask teachers to find the setting. An Actual-size run
was not done.

## Against rubricPrint's 5 of 5

| | sheets | marked? | codes read from the crop | symbol |
|---|---|---|---|---|
| rubricPrint, 2026-09-14, duplex scan (06:53) | 5 | no: handwritten pages, no deliberate damage | **5 of 5** (after Otsu and the widened crop; 2 of 5 before) | version 4, 0.80 in (20 mm), lower and further left |
| This app, scan A (300 dpi) | 30 | yes (above) | **30 of 30** | version 3, 0.80 in, at x 7.30–8.10, y 0.30–1.10 in |
| This app, scan B (second pass) | 30 | yes (above) | **30 of 30** | the same |

rubricPrint's 5 of 5 is on clean sheets; a miss here on a sheet that was deliberately damaged is not the
same failure as a miss on a clean one. Say which each miss was.

## The verdict

Approved by the owner, 2026-12-16, and copied into [qr-spec.md](qr-spec.md) § 8:

> **The symbol stands.** On the school copier at 300 dpi, colour, two-sided, the fast path read 30 of 30
> covers in each of two passes. That included a sheet with a pen cross over the code, one with lines drawn
> around it, one folded in quarters, one crumpled and flattened, and one followed by a lined sheet.
> rubricPrint's field test read 5 of 5 on clean sheets. The sheets were printed at "Fit to printable
> area", the copier's default, buried in a hidden setting. That shrank every code by up to 8% and moved it
> up to 0.3 in from where it was placed. The reader's search window took up the difference. Version 3 at
> 0.80 in is kept. WO-4.2 must treat a Fit-shrunk page as normal and keep the search window's margin at
> least as large as it is now. A full stack used about 228 MB in Chrome and took about 6 s.

## For WO-4.2 and WO-4.10 (the maintenance step)

- **The deep pass:** no cover needed it. The fast path read 30 of 30 in both passes, so this sitting
  gives no page that only a deep pass would read, and no evidence for its resolution. How many covers
  needed Otsu was not recorded.
- **The crop window:** a Fit-shrunk page is the normal input. The codes landed at x 7.07–7.92, y
  0.51–1.39 in, against the placed 7.30–8.10, 0.30–1.10. The crop must keep at least its current margin
  around that.
- **Page orientation:** the copier saves each page as 11.00 × 8.50 in, rotated in the file. The reader
  handled it; WO-4.2 should keep a test for it.
- **Memory:** the largest scan this laptop handled was 62 pages. The tab's highest Task Manager memory
  footprint was about 228 MB (scan B); the JS heap peaked at 144–182 MB and settled at 87–105 MB.
  About 6 s for the stack, under 0.17 s for any one page.
