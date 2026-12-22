/*
  Read a scan (WO-4.2): every page of a scanned class stack, the crop first, then the deep pass, and the
  deep pass only when the crop came up short. rubricPrint tools/split.mjs (its two passes, and when the
  second runs) and tools/lib/pdf.mjs, lifted for this app's reader; docs/qr-spec.md § 2 rule 1 is the
  rule on paper.

  ── THE ANSWER IS A VALUE ──

    await readScan(libs, scanBytes, canvas, { expected, onProgress, onThumbnail })

      libs        the hand-over, { pdfjs, jsQR, … } (docs/libraries.md § How the core gets them)
      scanBytes   the scanned PDF, a Uint8Array. Copied before pdf.js sees it (pdf.js hands its buffer to
                  the worker, which would empty the caller's), so the caller still has it to cut into
                  sections afterwards
      canvas      optional: the canvas every crop is read in (read-code.js), reused page after page. When
                  none is handed, one OffscreenCanvas is made for the scan. Never made from `document`
      expected    how many covers this scan should hold: the covers printed for this assignment and not
                  yet filed, from the record (WO-3.12, WO-5.4). The caller counts them; this file never
                  reads the record. A whole number, 0 or more; anything else is the caller's bug, and
                  throws a TypeError
      onProgress  optional: called before each page of each pass is read, with
                    { pass: 'crop' | 'deep', page, n, of }
                  `page` is the scan's page number; it is the `n`th of the `of` pages this pass reads
                  (every page for the crop, only the pages it found nothing on for the deep pass)
      onThumbnail optional (WO-4.7): called once for each page on the crop pass, straight after its
                  grey levels are read and before the page is released, with
                    { page, canvas }
                  `canvas` holds the whole page as it was just drawn at BLANK_DPI (below). It is the
                  canvas the next page is drawn into, so the caller copies what it wants (the review
                  screen draws a small thumbnail from it) before returning. Nothing is rendered for it,
                  so the review's thumbnails cost no render of their own. Called synchronously; what it
                  returns is ignored, and an error it throws ends the read, as any bug does

      → one result per page, in page order: { page, text, path, histogram }
          page   1-based
          text   what jsQR decoded, exactly as decoded, or null. What it means is payload.js's
                 readPayload(), and what it does to a section is split.js's, never this file's
          path   'crop'  the crop window read it (read-code.js, unchanged)
                 'deep'  the crop found nothing, and the full page did
                 'seen'  nothing decoded, but the deep pass saw a QR code's three finder squares
                         (finders.js, WO-4.12): a cover whose code was defaced. `text` is null. Only
                         the deep pass reports it, so a scan whose crop found every cover expected
                         has no `seen` page
                 'none'  nothing decoded on any path this page was given, and nothing was seen
          histogram  the page's grey levels, an Array(256) of pixel counts (otsu.js's greyHistogram()),
                 of the whole page at BLANK_DPI (WO-4.4, below). What it means is blank.js's
                 looksBlank(), and it only ever labels a page: no page is dropped, skipped or moved for it

      For splitPages() (split.js), a page is its text, or { seen: true } when its path is 'seen':
        results.map((r) => (r.path === 'seen' ? { seen: true } : r.text))
      and its sections are labelled afterwards, never cut by it (blank.js, WO-4.4):
        labelBlanks(sections, results.map((r) => looksBlank(r.histogram)))

  ── THE TWO PASSES (rubricPrint split.mjs; qr-spec.md § 2 rule 1) ──

  1. Every page is read through the crop window, x 0.65–1.00, y 0.00–0.30 of the page, at 300 dpi:
     read-code.js's readCode(), the path the preflight takes, so a code the preflight read is a code
     this reads. A page printed at "Fit to printable area" (shrunk up to 8 %, moved up to 0.3 in) is the
     normal input, and the window holds it with 0.5 in to spare (docs/field-test-2026-12-16.md). A page
     the copier saved sideways (11 × 8.5 in with a /Rotate in the file) is read upright: pdf.js applies
     the rotation in the viewport.
  2. ONLY IF FEWER COVERS WERE FOUND THAN EXPECTED, the deep pass reads the pages the crop found
     nothing on. Not every miss: only covers carry a code, so most pages of a stack are meant to have
     none, and falling back on each of them would spend the expensive pass on the large majority of the
     stack (rubricPrint split.mjs, in so many words). A make-up scan always looks short, so its pages
     without a code are all deep-read; it is small, so that costs little.
  3. A page the deep pass could not decode is looked at once more, on the pixels it already has: if it
     shows a QR code's three finder squares in an L, it is marked `seen` (WO-4.12, finders.js), and
     split.js starts a section there held as `cover_unread`. Nothing is rendered or decoded again.
  4. A cover still missed after that joins the previous student's section, and the teacher moves it
     on the review screen (WO-4.8); WO-4.5's length flag is what points at it. There is no "Look harder".

  A cover found is a distinct `PF` code (coversFound() below): readPayload() kinds 'ours',
  'unknown_format' and 'unreadable_payload' are covers, a QR that is not ours is a picture, and the
  same code read twice is one cover. A page whose crop decoded a QR that is not ours did find
  something, and is not deep-read.

  ── THE PAGE'S GREY LEVELS (WO-4.4) ──

  On the crop pass, every page is also drawn whole and small, at blank.js's BLANK_DPI (50 dpi: 425 × 550
  px on US Letter, about a quarter of the 300 dpi crop's pixels), into one more canvas reused page after
  page, and its grey histogram kept. There was no thumbnail to take it from: the crop is the only thing
  the crop pass drew, and it is the page's top-right corner, so writing anywhere else would go unseen.
  So it is drawn from the page already open for the crop, before page.cleanup(): pdf.js draws it from the
  scan's image it has already decoded, and each page's image is still decoded once on this pass. The
  deep pass adds nothing to it. The review's thumbnails are copied from this same drawing (onThumbnail,
  WO-4.7), so they add no render either.

  ── THE DEEP PASS ──

  The full page at 200 dpi (rubricPrint split.mjs; the field test needed no deep read, so it sets no
  resolution of its own). Otsu first, then the raw greys, as readCode() does (rubricPrint § 12); then
  both again turned 180°, for a cover fed upside down. Turning is done on the pixels already rendered
  (a 180° turn reverses their order), so a page is rendered once on this pass, never twice.

  ── MEMORY, KEPT FLAT (the phase's rule; rubricPrint § Known limits) ──

  One canvas for the crop reads, one for the pages' grey levels (WO-4.4) and one for the deep pass, each
  reused across every page of the scan; the deep one is made only if the deep pass runs. Each page is
  released with page.cleanup() as soon as it has been read, on either pass, and the document is
  destroyed at the end, also when a read throws. A tab that runs out of memory reloads, and the review
  is lost. Measuring it is WO-4.10's.

  core/pdf/: the libraries handed in, nothing imported but core/ (tools/check-core.mjs). The passes,
  the counts and the canvases are tested in tools/tests/read-scan.test.mjs; real rendering is checked
  in a browser on /spike/pdf-check/ (pdf.js needs a canvas, which Node cannot have; ARCH-10).
*/

import { readPayload } from '../logic/payload.js';
import { binarize, greyHistogram } from '../logic/otsu.js';
import { BLANK_DPI } from '../logic/blank.js';
import { readCode } from './read-code.js';
import { seesCode } from './finders.js';

/* rubricPrint split.mjs: the deep pass renders the whole page at 200 dpi. */
export const DEEP_DPI = 200;

/* How many covers these texts hold: distinct codes that start with `PF` (qr-spec.md § 2 rules 2–5). */
export function coversFound(texts) {
  const covers = new Set();
  for (const text of texts) {
    if (text !== null && readPayload(text).kind !== 'not_ours') covers.add(text);
  }
  return covers.size;
}

/* The whole page, small, at BLANK_DPI, and its grey levels counted (WO-4.4). */
async function readGreys(page, canvas) {
  const viewport = page.getViewport({ scale: BLANK_DPI / 72 });
  const width = Math.ceil(viewport.width);
  const height = Math.ceil(viewport.height);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  await page.render({ canvasContext: ctx, viewport }).promise;
  return greyHistogram(ctx.getImageData(0, 0, width, height).data);
}

/* A 180° turn of RGBA pixels, in place: the pixel order reversed. */
function turn(rgba) {
  new Uint32Array(rgba.buffer, rgba.byteOffset, rgba.length / 4).reverse();
  return rgba;
}

/* One page, whole, at DEEP_DPI: Otsu, the raw greys, then both turned 180°. { text, seen }: the text,
   or null; and when nothing decoded, whether the Otsu pixels show three finder squares (finders.js). */
async function readDeep(libs, page, canvas, scratch) {
  const viewport = page.getViewport({ scale: DEEP_DPI / 72 });
  const width = Math.ceil(viewport.width);
  const height = Math.ceil(viewport.height);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  await page.render({ canvasContext: ctx, viewport }).promise;

  const pixels = ctx.getImageData(0, 0, width, height);
  if (!scratch.buffer || scratch.buffer.length !== pixels.data.length) {
    scratch.buffer = new Uint8ClampedArray(pixels.data.length);
  }
  const otsu = binarize(pixels.data, scratch.buffer);
  const found = libs.jsQR(otsu, width, height)
    || libs.jsQR(pixels.data, width, height)
    || libs.jsQR(turn(otsu), width, height)
    || libs.jsQR(turn(pixels.data), width, height);
  if (found) return { text: found.data, seen: false };
  return { text: null, seen: seesCode(otsu, width, height) };
}

export async function readScan(libs, scanBytes, canvas, { expected, onProgress, onThumbnail } = {}) {
  if (!Number.isInteger(expected) || expected < 0) {
    throw new TypeError(`readScan: expected is a whole number of covers, 0 or more, not ${expected}`);
  }
  const progress = typeof onProgress === 'function' ? onProgress : () => {};
  const thumbnail = typeof onThumbnail === 'function' ? onThumbnail : () => {};

  const crop = canvas || new OffscreenCanvas(1, 1);
  const greys = new OffscreenCanvas(1, 1);   // every page whole at BLANK_DPI, for its grey levels
  let deep = null;                     // made only when the deep pass runs, then reused
  const scratch = { buffer: null };    // the deep pass's thresholded pixels, reused

  const task = libs.pdfjs.getDocument({ data: scanBytes.slice() });
  try {
    const pdf = await task.promise;
    const of = pdf.numPages;

    /* Pass one: the crop, every page. */
    const results = [];
    for (let n = 1; n <= of; n++) {
      progress({ pass: 'crop', page: n, n, of });
      const page = await pdf.getPage(n);
      let read, histogram;
      try {
        read = await readCode(libs, page, crop);
        histogram = await readGreys(page, greys);
        thumbnail({ page: n, canvas: greys });
      } finally {
        page.cleanup();
      }
      results.push({ page: n, text: read ? read.text : null, path: read ? 'crop' : 'none', histogram });
    }

    /* Pass two: only when the crop came up short, and only on the pages it found nothing on. */
    if (coversFound(results.map((r) => r.text)) < expected) {
      const misses = results.filter((r) => r.text === null);
      for (let i = 0; i < misses.length; i++) {
        const r = misses[i];
        progress({ pass: 'deep', page: r.page, n: i + 1, of: misses.length });
        if (!deep) deep = new OffscreenCanvas(1, 1);
        const page = await pdf.getPage(r.page);
        let read;
        try {
          read = await readDeep(libs, page, deep, scratch);
        } finally {
          page.cleanup();
        }
        if (read.text !== null) { r.text = read.text; r.path = 'deep'; }
        else if (read.seen) r.path = 'seen';
      }
    }

    return results;
  } finally {
    await task.destroy();
  }
}
