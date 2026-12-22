/*
  The name block of a cover seen but not read (WO-4.8): cut out of the scan, so the teacher can read whose
  cover it is, as ZipGrade does. A page the reader saw a QR code's finder squares on and could not decode
  (WO-4.12, `path: 'seen'`) starts a section held as `cover_unread`; the review shows that page's name
  block, cropped, with the students missing from the scan under it. The student id is printed in the name
  block (qr-spec.md § 5), so two students who share a name can be told apart.

  ── THE ANSWER IS A VALUE ──

    await cropNameBlocks(libs, scanBytes, pages, canvas, onCrop)

      libs       the hand-over, { pdfjs, … } (docs/libraries.md § How the core gets them). pdf.js is always
                 libs.pdfjs, never a global
      scanBytes  the scanned PDF, a Uint8Array. Copied before pdf.js sees it (pdf.js hands its buffer to the
                 worker, which would empty the caller's)
      pages      the page numbers to crop, 1-based: the pages read as `seen`. Each is opened once, in the
                 order given; a number outside the scan is the caller's bug and throws a RangeError
      canvas     optional: the canvas every crop is drawn into, reused page after page. When none is
                 handed, one OffscreenCanvas is made. Never made from `document`
      onCrop     called once per page, straight after its crop is drawn and before the page is released,
                 with { page, canvas }. `canvas` is the one the next crop is drawn into, so the caller
                 copies what it wants before returning, as read-scan.js's onThumbnail is used
      → the number of pages cropped

  ── WHAT IS CUT OUT: THE NAME BLOCK, PADDED 0.3 IN ON EVERY SIDE ──

  The name block is x 0.50–5.50, y 0.30–1.21 in on the page as printed (qr-spec.md § 4, stamp.js's
  NAME_BLOCK, read from there so the stamper and this crop cannot disagree). A cover printed at "Fit to
  printable area", the school copier's hidden default, is shrunk up to 8 % and moved up to 0.3 in
  (docs/field-test-2026-12-16.md), so the crop is padded 0.3 in on every side, held to the page:
  x 0.20–5.80, y 0.00–1.51 in. At 92 % about the page's centre the block's three lines (name, class, id,
  which end about 0.92 in down as printed) land at about x 0.80, y 0.72–1.29 in: inside, with room.

  pdf.js is given a viewport shifted by the crop's top-left and a canvas the crop's size, so it draws that
  region and nothing else (read-code.js's technique). A page the copier saved sideways is drawn upright:
  pdf.js applies its rotation in the viewport. A cover fed upside down is not turned: its name block is at
  the foot of the page, and the crop shows blank paper or the foot of the work, which says as much.

  ── A MODEST RESOLUTION: 200 DPI ──

  The deep pass's (read-scan.js DEEP_DPI). The id is printed 8 pt (qr-spec.md § 5), about 20 px tall at
  200 dpi, enough to read on a screen at half that; the crop is 1120 × 302 px, about a twentieth of the
  page's pixels at that resolution.

  ── MEMORY (the phase's rule) ──

  One canvas for every crop, reused; each page released with page.cleanup() once its crop is handed over,
  and the document destroyed at the end, also when a draw throws. Only the seen pages are opened.

  core/pdf/: the libraries handed in, nothing imported but core/ (tools/check-core.mjs). The rectangle, the
  pages opened, the canvas made and the clean-up are tested in tools/tests/name-crop.test.mjs with a
  stand-in pdf.js; the real rendering is checked in a browser on /spike/pdf-check/ (name-crop-fit-92).
*/

import { NAME_BLOCK } from './stamp.js';

/* 200 dpi, the deep pass's: the 8 pt id about 20 px tall. */
export const NAME_CROP_DPI = 200;

/* Fit to printable area moves the stamp up to 0.3 in (field test, 2026-12-16). */
export const NAME_CROP_PAD = 0.3;

const PT = 72;
const r2 = (v) => Math.round(v * 100) / 100;

/* The crop in inches from the top-left of the page: the name block padded on every side, held to the page. */
export const NAME_CROP = Object.freeze({
  left: r2(Math.max(0, NAME_BLOCK.x / PT - NAME_CROP_PAD)),
  right: r2((NAME_BLOCK.x + NAME_BLOCK.width) / PT + NAME_CROP_PAD),
  top: r2(Math.max(0, NAME_BLOCK.y / PT - NAME_CROP_PAD)),
  bottom: r2((NAME_BLOCK.y + NAME_BLOCK.height) / PT + NAME_CROP_PAD),
});

/* The crop's rectangle in pixels at `dpi`: whole pixels, never short of the crop. */
const EPS = 1e-6;
export function nameCropRect(dpi = NAME_CROP_DPI) {
  const left = Math.floor(NAME_CROP.left * dpi + EPS);
  const top = Math.floor(NAME_CROP.top * dpi + EPS);
  const right = Math.ceil(NAME_CROP.right * dpi - EPS);
  const bottom = Math.ceil(NAME_CROP.bottom * dpi - EPS);
  return { left, top, width: right - left, height: bottom - top };
}

export async function cropNameBlocks(libs, scanBytes, pages, canvas, onCrop) {
  if (!Array.isArray(pages) || pages.some((n) => !Number.isInteger(n) || n < 1)) {
    throw new TypeError('cropNameBlocks: pages are page numbers, 1 or more');
  }
  const handOver = typeof onCrop === 'function' ? onCrop : () => {};
  if (!pages.length) return 0;
  const surface = canvas || new OffscreenCanvas(1, 1);
  const rect = nameCropRect();
  const scale = NAME_CROP_DPI / PT;
  const task = libs.pdfjs.getDocument({ data: scanBytes.slice() });
  try {
    const pdf = await task.promise;
    let done = 0;
    for (const n of pages) {
      if (n > pdf.numPages) throw new RangeError(`cropNameBlocks: page ${n} of a ${pdf.numPages}-page scan`);
      const page = await pdf.getPage(n);
      try {
        const viewport = page.getViewport({ scale, offsetX: -rect.left, offsetY: -rect.top });
        if (surface.width !== rect.width) surface.width = rect.width;
        if (surface.height !== rect.height) surface.height = rect.height;
        const ctx = surface.getContext('2d');
        await page.render({ canvasContext: ctx, viewport }).promise;
        handOver({ page: n, canvas: surface });
        done++;
      } finally {
        page.cleanup();
      }
    }
    return done;
  } finally {
    await task.destroy();
  }
}
