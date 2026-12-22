# Result: WO-4.2, Read every page: the crop first, then the deep pass

Implementer, 2026-12-21. Nothing is committed or pushed. I did not touch the work order's Status, the roadmap, the dashboard or CHANGELOG.md. `plans/work-orders/phase-4-split-review.md` was already modified when I started (the orchestrator's change), and I did not touch it.

How the evidence was gathered:
- **Node:** `tools/tests/read-scan.test.mjs`, 21 checks. It uses a stand-in pdf.js page that draws the real QR modules where a symbol is, at the viewport's scale. The vendored jsQR decodes them, through `otsu.js`, as in the browser.
- **Browser:** eight new `read-scan-*` checks on `/spike/pdf-check/`. They use the real pdf.js on PDFs built in the page with pdf-lib. I ran them in headless Chrome over the DevTools protocol, from a scratch script outside the repo, against `node tools/serve.mjs`. All 32 checks gave `state: pass`. There was no console error or exception, only Chrome's existing notice that `apple-mobile-web-app-capable` is deprecated.

## 1. Acceptance lines

1. **[x] A page shrunk to 92% about its centre is read on the crop path, and so is one shrunk to 90%.**
   - **Node:** "a cover shrunk to 92 % about its centre … is read on the crop path" and the same at 90 %. A third check uses the field test's measured landing (x 7.07, y 0.51 in, 0.74 in across).
   - **Browser:** `read-scan-fit-92` and `read-scan-fit-90` pass with `1:crop(K7M3QX) 2:none 3:crop(J4R8TW) 4:none 5:crop(P2X9HD) 6:none; deep-read pages []`.
   - **Fixture geometry**, checked separately with `readCode()`: the code sits at x 7.06–7.79, y 0.72–1.45 in at 92 %, and x 6.99–7.72, y 0.82–1.54 in at 90 %.

2. **[x] A page saved sideways is read on the crop path.**
   - **Node:** `/Rotate 90` and `/Rotate 270` on a 792 × 612 pt page are both read on the crop, rendered at 893 × 990 px.
   - **Browser:** `read-scan-sideways-90` and `read-scan-sideways-270` pass. pdf.js reports the fixture page as view `0×0×792×612` with rotate 90 / 270, and the code is found at x 7.30–8.10, y 0.30–1.10 in.
   - **Browser, `read-scan-synthetic-fit-sideways`:** WO-4.1's synthetic JPEG scan, shrunk to 92 % and then saved sideways, reads 3 of 3 on the crop with nothing deep-read.

3. **[x] With `expected` met no page is deep-read; one cover short, only the pages with nothing are deep-read.**
   - **Node, expected met:** paths are `crop none crop none crop none`, with no 200 dpi render.
   - **Node, one cover short** (a code moved below the window): there are 200 dpi renders on pages 2, 3, 4 and 6 only, never 1 or 5. Each is the whole page at 1700 × 2200 px.
   - **Browser:** `read-scan-deep` gives `deep-read pages [2, 3, 4, 5, 6]`, and every crop-only check gives `deep-read pages []`.

4. **[x] A cover fed upside down and a code moved outside the window are found by the deep pass, marked `deep`.**
   - **Node:** a dedicated check passes.
   - **Browser, `read-scan-deep`:** `1:crop(K7M3QX) 2:none 3:deep(J4R8TW) 4:none 5:deep(P2X9HD) 6:none`. On its own, `readCode()` returns null for both fixture pages.
   - **The panel:** I drove it by putting a fictional scan, with one cover turned 180°, into `input#readFile` through a DataTransfer. It showed "✓ Read 6 pages: 3 of 3 covers (crop 2, deep 1)." Its rows are `3:deep:Page 3 · J4R8TW`, and none of the test names appear in `#readPanel`.

5. **[x] A make-up scan deep-reads only its pages with no code and finds every cover.**
   - **Node:** 2 covers with 5 expected gives `deep none crop none none`. Page 3, which the crop read, is never deep-read.
   - **Browser, `read-scan-make-up`:** `1:deep(J4R8TW) 2:none 3:crop(K7M3QX) 4:none; deep-read pages [1, 2, 4]`, with 2 covers found.

6. **[x] One crop canvas and one deep canvas per scan, and every page cleaned up after it's read.**
   - **Node:** `OffscreenCanvas` is replaced by a counting stand-in. A 3-page and a 50-page scan that need the deep pass each make 2 canvases, and every page gets `cleanup()` twice, once after each read.
   - **Node, other cases:**
     - A scan the crop satisfies makes 1 canvas.
     - A crop canvas handed in is reused, so only the deep one is made.
     - A read that throws still cleans up its page and destroys the document.
   - **Browser, `read-scan-class-30-memory`:** the 60-page build with 31 expected gives "crop 30 … deep-read 30 pages, all even … 2 canvas(es) made; every page cleaned up after each read: true; 60 pages in 31485 ms". Here `OffscreenCanvas` is counted for the duration of the run, and pdf.js is wrapped to count `getPage`, `render` and `cleanup` on each page.

7. **[x] `CROP` is unchanged, and a test holds it to qr-spec.md § 4.**
   - The check "CROP is unchanged … and is what qr-spec.md § 4 says on paper" parses the "Crop window" row of `docs/qr-spec.md` and compares it with `CROP`. It also checks `CROP` against the literals and that it is frozen.
   - `git diff app/core/pdf/read-code.js` shows only a comment change.

8. **[ ] 🙋 A real copier scan read end to end, with the counts per path recorded.** Not done: this needs the owner. I did not open the real scans in `data/`. TESTING.md § WO-4.2 has the steps to run at the desk:
   - Expected 30, which should give 30 of 30 on the crop.
   - Then again with expected 31, to see the deep pass on real paper.

9. **[x] `node tools/test.mjs` passes, and the seam check passes.**
   - **`node tools/test.mjs`:** it printed `check-core.mjs: 14 file(s) under app/core/`, every file `ok` (`read-scan.test.mjs` and `sw.test.mjs` among them) and `all passed`, then exited 0. I re-ran it after the mutation runs and it printed the same with 0 FAIL.
   - **Conformance** (`--skip design/`): `0 violations · 1 warning` (the old `mockups/interface.html:96`), `PASS`, exit 0.

**Mutation checks** (Node, each file restored afterwards and the restore confirmed with `diff`):

| Mutation | Checks failed |
|---|---|
| Deep pass on every scan | 5 |
| Deep pass on every page | 5 |
| No cleanup after a crop read | 4 |
| A new deep canvas per page | 3 |
| No 180° tries | 1 (only the order check) |

The last row shows that the 180° tries are a second chance and not what finds the cover. In the Node test, jsQR read the upside-down cover on the unturned tries.

## 2. Files changed

- `app/core/pdf/read-scan.js` (new): `readScan()`, `coversFound()`, `DEEP_DPI`.
- `tools/tests/read-scan.test.mjs` (new).
- `app/core/pdf/read-code.js`: a header comment only. It now points to `read-scan.js` for the deep pass.
- `app/sw.js`: `read-scan.js` added to SHELL, CACHE bumped to `portfolios-shell-v42`, with a version note.
- `app/spike/pdf-check/pdf-check.js`:
  - eight `read-scan-*` checks, with the helpers `reshape()`, `tallyLibs()` and `tallyRead()`;
  - the end-to-end panel's code.
- `app/spike/pdf-check/index.html`: the panel "Read a scan end to end: the crop, then the deep pass" (`#readPanel`, `#readExpected`, `#readFile`, `#readStatus`, `#readReport`, `#readResult`), plus notes in the page's header comment.
- `TESTING.md`: `### WO-4.2 — …` between WO-4.1 and WO-4.3.

## 3. Decisions the work order did not settle

- **What counts as "a cover found":** a distinct `PF` code, meaning `readPayload()` kinds `ours`, `unknown_format` and `unreadable_payload`.
  - A QR that is not ours does not count.
  - The same code read twice counts once. Counting it twice could hide a missing cover and skip the deep pass.
  - Codes are not filtered by assignment, because `readScan()` is given no assignment id. A mixed scan (WO-4.9) could therefore look full when one assignment is short. That is WO-4.9's to settle.
- **Pages the deep pass skips:** a page where the crop decoded a QR that is not ours "found something", so it is not deep-read. This follows rubricPrint (`if (page.payload) continue`) and the work order's "pages that found none".
- **The 180° tries turn the pixels already rendered** (a reversed pixel order) instead of rendering the page again turned. The order is Otsu, raw greys, Otsu turned, raw greys turned, stopping at the first decode. Each deep page is rendered once.
- **The deep canvas is made lazily,** only if the deep pass reads a page. A scan the crop satisfies makes one canvas. The `canvas` argument is the crop canvas. It is optional, and when it is missing an OffscreenCanvas is made, as `preflight()` does.
- **`scanBytes` is copied before pdf.js gets it,** as `preflight()` does, so the caller keeps the bytes to cut into sections later. That is one constant extra copy, not growth per page.
- **Progress:** `onProgress({ pass, page, n, of })` is called before each page of each pass. For the deep pass, `of` counts only the pages it reads.
- **The return value is the bare array** `[{ page, text, path }]`, as the Deliverables say. `split.js`'s header already expects `results.map((r) => r.text)`.
- **`expected` must be an integer of 0 or more, or `readScan()` throws a TypeError** (a caller's bug, as `preflight()` does). With expected 0 the deep pass never runs.
- **The end-to-end panel is a new panel, not a change to WO-4.1's.** WO-4.1's panel says in its text that it has no deep pass and is crop-only, and I kept it that way. The new controls reuse `.field-input` and `.scan-file`, which already get 44 px in spike.css's `(pointer: coarse)` block, so no new CSS was needed.

## 4. Out-of-scope temptations declined, and conventions set

**Declined:**
- I did not measure memory or show it on screen (WO-4.10).
- I did not filter codes by assignment for mixed scans (WO-4.9).
- I did not add a `'seen'` path (WO-4.12).
- I did not change the crop window, the symbol or `readCode()`.

**Noted for WO-4.10:** a deep page takes about 1 s in Chrome (four jsQR tries at 1700 × 2200). A class scan one cover short therefore spends about 30 s on the deep pass, against about 6 s for the crop over 62 pages. If that matters, the 180° tries are the first thing to look at.

**Conventions set:**
- Browser checks that need to count canvases replace `self.OffscreenCanvas` with a counting subclass for the length of the read, then restore it.
- `tallyLibs()` wraps pdf.js to count `getPage`, `render` by dpi, and `cleanup` on each page.

## 5. Draft CHANGELOG.md entry

```
### Added
- Reading a scan (WO-4.2): `core/pdf/read-scan.js` `readScan()` reads every page through the crop window,
  and only when that finds fewer covers than expected reads the pages it found nothing on whole, at 200 dpi
  (Otsu, then the raw greys, then both turned 180°), marking each page `crop`, `deep` or `none`. One crop
  canvas and one deep canvas per scan; every page released after each read. A page printed at "Fit to
  printable area" and one saved sideways read on the crop. `/spike/pdf-check/` gains an end-to-end panel
  with the count read on each path and eight `read-scan-*` checks. Service worker cache v42.
```
