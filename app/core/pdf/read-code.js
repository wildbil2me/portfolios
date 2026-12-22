/*
  Read a code (WO-3.4): one page's code, through the crop window, at 300 dpi. The one path every reader
  takes, so a code the preflight reads is a code the splitter reads: core/pdf/preflight.js now, and
  Phase 4's fast path later, call this and nothing else (qr-spec.md § 2, § 4, § 7; rubricPrint
  tools/lib/pdf.mjs renderPage() and readCode(), lifted).

  ── THE ANSWER IS A VALUE ──

    await readCode(libs, page, canvas)

      libs     the hand-over, { pdfjs, jsQR, … } (docs/libraries.md § How the core gets them). jsQR is
               always libs.jsQR, never a global. pdf.js is not called here: the page is already open
      page     a pdf.js page (PDFPageProxy), from the caller's pdf.getPage(n)
      canvas   a canvas the caller hands in and this reuses, page after page: an HTMLCanvasElement or
               an OffscreenCanvas. This file never makes one, so it touches no `document`. Its size is
               set to the crop's, and left alone when it is already that size

      → { text, corners, box, thresholded }
          text         what jsQR decoded, exactly as decoded. Classifying it is payload.js's
                       readPayload(), never this file's
          corners      { topLeft, topRight, bottomRight, bottomLeft }, each { x, y }: jsQR's corners of
                       the symbol, in inches from the top-left of the page
          box          { left, right, top, bottom }: the corners' bounding box, in page inches
          thresholded  true when the Otsu-thresholded crop decoded; false when only the untouched
                       greys did (below)
      → null           nothing in the crop window decoded

  ── ONLY THE CROP IS RENDERED (qr-spec.md § 4) ──

  x 0.65–1.00, y 0.00–0.30 of the page, as fractions, so the window is rubricPrint's, unchanged. pdf.js
  is given a viewport shifted by the crop's top-left and a canvas the crop's size, so it rasterises
  that region and nothing else: about 893 × 990 px at 300 dpi on US Letter, against 2550 × 3300 for
  the page, roughly a tenth of the pixels to draw and to decode (rubricPrint pdf.mjs: "a ~20x saving").
  pdf.js fills the canvas white before it draws, so a reused canvas carries nothing from the last page.

  ── OTSU FIRST, THE RAW GREYS SECOND (rubricPrint § 12) ──

  The crop is thresholded with core/logic/otsu.js and handed to jsQR. If that finds nothing, jsQR is
  tried once on the untouched pixels: Otsu assumes two clear peaks, and a crop that is almost all paper
  has only one (rubricPrint's readCode(), unchanged). A full-page deep pass for a code the crop misses
  is not here: it is core/pdf/read-scan.js's (WO-4.2), run only when a scan's crop reads came up
  short, and the preflight counts a generated copy that would need it as a failure.

  core/pdf/: the libraries handed in, nothing imported but core/ (tools/check-core.mjs).
  Checked in a browser on /spike/pdf-check/ (pdf.js needs a canvas, which Node cannot have; ARCH-10).
*/

import { binarize } from '../logic/otsu.js';

/* qr-spec.md § 4: the crop window, as fractions of the page. */
export const CROP = Object.freeze({ x0: 0.65, y0: 0.00, x1: 1.00, y1: 0.30 });

/* qr-spec.md § 3, § 8: every render is at 300 dpi; a module of the 0.80 in symbol is about 8.3 px. */
export const DPI = 300;

/* The crop's rectangle in pixels of the page rendered at DPI: whole pixels, never short of the window.
   The epsilon keeps floating-point noise from adding a pixel: 3300 × 0.30 is 990.0000000000001 in
   JavaScript, and is 990 px, not 991. */
const EPS = 1e-6;
export function cropRect(pageWidthPx, pageHeightPx) {
  const left = Math.floor(pageWidthPx * CROP.x0 + EPS);
  const top = Math.floor(pageHeightPx * CROP.y0 + EPS);
  const right = Math.ceil(pageWidthPx * CROP.x1 - EPS);
  const bottom = Math.ceil(pageHeightPx * CROP.y1 - EPS);
  return { left, top, width: right - left, height: bottom - top };
}

/* One scratch buffer per canvas for the thresholded pixels, so a class of thirty does not allocate
   thirty. Kept beside the canvas, never on it. */
const scratch = new WeakMap();

export async function readCode(libs, page, canvas) {
  const scale = DPI / 72;
  const full = page.getViewport({ scale });
  const crop = cropRect(full.width, full.height);
  const viewport = page.getViewport({ scale, offsetX: -crop.left, offsetY: -crop.top });

  if (canvas.width !== crop.width) canvas.width = crop.width;
  if (canvas.height !== crop.height) canvas.height = crop.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  await page.render({ canvasContext: ctx, viewport }).promise;

  const pixels = ctx.getImageData(0, 0, crop.width, crop.height);
  let buffer = scratch.get(canvas);
  if (!buffer || buffer.length !== pixels.data.length) {
    buffer = new Uint8ClampedArray(pixels.data.length);
    scratch.set(canvas, buffer);
  }

  let thresholded = true;
  let found = libs.jsQR(binarize(pixels.data, buffer), crop.width, crop.height);
  if (!found) {
    thresholded = false;
    found = libs.jsQR(pixels.data, crop.width, crop.height);
  }
  if (!found) return null;

  /* Crop pixels → page inches, from the page's top-left. */
  const inch = ({ x, y }) => ({ x: (crop.left + x) / DPI, y: (crop.top + y) / DPI });
  const at = found.location;
  const corners = {
    topLeft: inch(at.topLeftCorner),
    topRight: inch(at.topRightCorner),
    bottomRight: inch(at.bottomRightCorner),
    bottomLeft: inch(at.bottomLeftCorner),
  };
  const xs = Object.values(corners).map((c) => c.x);
  const ys = Object.values(corners).map((c) => c.y);
  return {
    text: found.data,
    corners,
    box: { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) },
    thresholded,
  };
}
