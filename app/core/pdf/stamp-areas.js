/*
  The stamp areas (WO-3.10): before anything is stamped, is page 1 of the prompt empty where the stamp
  goes? An older prompt with a "Name: ____ Date: ____" line in its header would get each student's name
  printed on top of it, and a picture in the top-right corner can break the code. docs/qr-spec.md § 4
  (the two boxes, "the prompt must leave both boxes empty") and § 7 (stamp_area_not_empty) are the rule.

  ── THE ANSWER IS A VALUE ──

    await checkStampAreas(libs, pdfBytes, canvas?)

      libs      the hand-over, { pdfjs, … } (docs/libraries.md § How the core gets them). pdf.js is
                always libs.pdfjs, never a global
      pdfBytes  the exported prompt, before stamping, a Uint8Array. Copied before pdf.js sees it (pdf.js
                hands its buffer to the worker, which would empty the caller's)
      canvas    optional: the canvas to render into. When none is handed, one OffscreenCanvas is made.
                Never made from `document`

      → { page: 1, dpi, nameBlock, footprint }
          nameBlock   { clear, pixels, box }: the name block, x 0.50–5.50, y 0.30–1.21 in
          footprint   { clear, pixels, box }: the code footprint, x 7.19–8.21, y 0.19–1.21 in
            clear     true when no pixel inside the box is non-white
            pixels    how many are
            box       { left, right, top, bottom }: their bounding box in page inches, or null

    stampAreaProblems(areas) → [{ reason: 'stamp_area_not_empty', area, blocks }]
      What the answer means, by qr-spec.md § 4 and § 7: `area` is 'footprint' or 'nameBlock', the
      footprint first. A name block that is not clear WARNS (blocks: false): "a Doc's margin may hold a
      faint header the teacher accepts". A footprint that is not clear BLOCKS (blocks: true): it can
      break the code. Empty when both are clear.

  ── PAGE 1 ONLY, AND ONLY ITS TOP ──

  The stamp goes on page 1 alone (qr-spec.md § 6), so page 1 is the only page opened: one getPage(1),
  never a loop. Of it, only the band the two boxes sit in is rendered, the page's full width and its top
  1.21 in, as read-code.js renders only its crop.

  ── A MODEST RESOLUTION: 150 DPI ──

  This looks for ink, not a code: 150 dpi draws a 0.5 pt rule ("Name: ____") as a grey line a pixel
  high, and the band is 1275 × 182 px, about a fortieth of a 300-dpi page. A pixel counts when its
  centre is inside a box, and is non-white when any of its channels is below 245, the same threshold
  the stamp check on /spike/pdf-check/ uses for the name's ink. pdf.js fills the canvas white before it
  draws, so the paper itself is never ink.

  ── WHAT IS NOT HERE ──

  - The words, and what the screen does with a block: the shell's (shell/print-stamp-areas.js).
  - The class PDF after stamping: preflight.js reads that, through the crop, at 300 dpi.

  core/pdf/: the libraries handed in, nothing imported but core/ (tools/check-core.mjs). Rendered for
  real on /spike/pdf-check/; the rest is tools/tests/stamp-areas.test.mjs's.
*/

import { NAME_BLOCK } from './stamp.js';
import { FOOTPRINT } from './preflight.js';

/* 150 dpi: modest, and enough for a hairline (above). */
export const AREA_DPI = 150;

/* A channel below this is ink. */
export const WHITE_FLOOR = 245;

/* qr-spec.md § 4, in inches from the top-left of page 1: the name block from stamp.js (in points), the
   footprint from preflight.js, so the stamper, the preflight and this check cannot disagree. */
const PT = 72;
export const AREAS = Object.freeze({
  nameBlock: Object.freeze({
    left: NAME_BLOCK.x / PT, right: (NAME_BLOCK.x + NAME_BLOCK.width) / PT,
    top: NAME_BLOCK.y / PT, bottom: (NAME_BLOCK.y + NAME_BLOCK.height) / PT,
  }),
  footprint: FOOTPRINT,
});

/* The band rendered: the page's full width, down to the lower of the two boxes. */
const EPS = 1e-6;
export function bandSize(pageWidthPx, dpi = AREA_DPI) {
  const bottom = Math.max(AREAS.nameBlock.bottom, AREAS.footprint.bottom);
  return { width: Math.ceil(pageWidthPx - EPS), height: Math.ceil(bottom * dpi - EPS) };
}

/* The non-white pixels of `img` ({ data, width, height }, RGBA, its top-left the page's) whose centres
   lie inside `rect` (inches). Pure: Node tests it on plain arrays. */
export function inkIn(img, rect, dpi = AREA_DPI) {
  const x0 = Math.max(0, Math.ceil(rect.left * dpi - 0.5 - EPS));
  const x1 = Math.min(img.width - 1, Math.floor(rect.right * dpi - 0.5 + EPS));
  const y0 = Math.max(0, Math.ceil(rect.top * dpi - 0.5 - EPS));
  const y1 = Math.min(img.height - 1, Math.floor(rect.bottom * dpi - 0.5 + EPS));
  let pixels = 0, l = Infinity, r = -1, t = Infinity, b = -1;
  const d = img.data;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const k = (y * img.width + x) * 4;
      if (d[k] < WHITE_FLOOR || d[k + 1] < WHITE_FLOOR || d[k + 2] < WHITE_FLOOR) {
        pixels++;
        if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y;
      }
    }
  }
  const inch = (v) => +(v / dpi).toFixed(3);
  return {
    clear: pixels === 0,
    pixels,
    box: pixels ? { left: inch(l), right: inch(r + 1), top: inch(t), bottom: inch(b + 1) } : null,
  };
}

export function stampAreaProblems(areas) {
  const out = [];
  if (areas && areas.footprint && !areas.footprint.clear) out.push({ reason: 'stamp_area_not_empty', area: 'footprint', blocks: true });
  if (areas && areas.nameBlock && !areas.nameBlock.clear) out.push({ reason: 'stamp_area_not_empty', area: 'nameBlock', blocks: false });
  return out;
}

export async function checkStampAreas(libs, pdfBytes, canvas) {
  const surface = canvas || new OffscreenCanvas(1, 1);
  const task = libs.pdfjs.getDocument({ data: pdfBytes.slice() });
  try {
    const pdf = await task.promise;
    const page = await pdf.getPage(1);
    try {
      const viewport = page.getViewport({ scale: AREA_DPI / PT });
      const band = bandSize(viewport.width);
      if (surface.width !== band.width) surface.width = band.width;
      if (surface.height !== band.height) surface.height = band.height;
      const ctx = surface.getContext('2d', { willReadFrequently: true });
      await page.render({ canvasContext: ctx, viewport }).promise;
      const img = ctx.getImageData(0, 0, band.width, band.height);
      return {
        page: 1,
        dpi: AREA_DPI,
        nameBlock: inkIn(img, AREAS.nameBlock),
        footprint: inkIn(img, AREAS.footprint),
      };
    } finally {
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }
}
