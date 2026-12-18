/*
  Preflight (WO-3.4): read every page of a generated class PDF the way the splitter will, before any
  paper is spent. A sheet whose code will not read is otherwise found out when the scan comes back, a
  day and thirty sheets later. docs/qr-spec.md § 7 is the rule; rubricPrint's tools/verify-sheet.mjs is
  the field-tested original, lifted for this app's payload and pages.

  ── THE ANSWER IS A VALUE ──

    await preflight(libs, pdfBytes, expected, canvas?)

      libs      the hand-over, { pdfjs, jsQR, … } (docs/libraries.md § How the core gets them)
      pdfBytes  the generated PDF, a Uint8Array. Copied before pdf.js sees it (pdf.js hands its buffer to
                the worker, which would empty the caller's)
      expected  the copies, in the order they are in the PDF: [{ studentId, assignmentId, pages }], where
                `pages` is that copy's page count, its blank padding page included (qr-spec.md § 6)
      canvas    optional: the canvas read-code.js renders every crop into. When none is handed, one
                OffscreenCanvas is made and reused for the whole run. Never made from `document`

      → { ok, pages, copies, failures }
          ok        true only when `failures` is empty. Printing is blocked otherwise (qr-spec.md § 7)
          pages     the PDF's page count
          copies    one per expected copy, in order (core-contract.md § 3: "a preflight result per
                    student"): { studentId, firstPage, pages, decoded, inRectangle, box }
                      decoded      page 1 of the copy decoded to exactly its payload
                      inRectangle  the symbol's corners all lie in the code footprint; null when
                                   nothing decoded, so there was no symbol to place
                      box          the symbol's bounding box in page inches, or null
          failures  every blocking problem, in page order, each naming the student and the page:
            { reason: 'not_letter', studentId, page, width, height, rotation }
                      the page is more than 1 pt off 612 × 792, or turned by /Rotate (as stamp.js
                      judges a prompt)
            { reason: 'preflight_decode', studentId, page, expected, found }
                      a copy's page 1 did not decode to exactly `expected`, its payload. `found` is
                      what did decode, or null for nothing
            { reason: 'preflight_position', studentId, page, box }
                      a copy's page 1 decoded, but a corner of its symbol lies outside the code
                      footprint, x 7.19–8.21, y 0.19–1.21 in. `box` is where it was found
            { reason: 'preflight_extra_code', studentId, page, found, kind }
                      any other page of the PDF (a prompt page, a padding blank) decoded a `PF` code
                      in the crop window: it would start a phantom section and cut a student in half
                      (rubricPrint § 3). `kind` is readPayload()'s: 'ours', 'unknown_format' or
                      'unreadable_payload'. A code that is not ours ('not_ours') is a picture, and
                      not a failure (qr-spec.md § 2 rule 2)

  `studentId` is how the core names a student (core-contract.md § 4); the shell turns it into a name.
  An `expected` that does not add up to the PDF's page count is the caller's bug, and throws: the core
  made both.

  ── WHAT IS NOT HERE ──

  - The deep full-page pass for a code the crop misses (Phase 4, WO-4.2). This is a clean, generated
    PDF, where the crop is enough: a copy that would need the deep pass fails here.
  - The stamp-area check (stamp_area_not_empty, WO-3.10): core/pdf/stamp-areas.js. It reads the prompt
    before stamping, not the class PDF after; a name block that holds something warns, a code footprint
    that holds something blocks (qr-spec.md § 4).
  - Recording anything. A passing preflight is only an answer; the print record is written when the
    teacher confirms printing (data-model.md § Prints).

  core/pdf/: the libraries handed in, nothing imported but core/ (tools/check-core.mjs). Checked in a
  browser on /spike/pdf-check/.
*/

import { buildPayload, readPayload } from '../logic/payload.js';
import { readCode } from './read-code.js';
import { LETTER } from './stamp.js';

/* qr-spec.md § 4: the code footprint, symbol plus quiet zone, in inches from the page's top-left. */
export const FOOTPRINT = Object.freeze({ left: 7.19, right: 8.21, top: 0.19, bottom: 1.21 });

const inFootprint = ({ x, y }) =>
  x >= FOOTPRINT.left && x <= FOOTPRINT.right && y >= FOOTPRINT.top && y <= FOOTPRINT.bottom;

/* qr-spec.md § 4: 612 × 792 pt, ± 1 pt, unrotated. pdf.js gives the MediaBox as page.view. */
function letterProblem(page) {
  const [x0, y0, x1, y1] = page.view;
  const width = x1 - x0, height = y1 - y0;
  const rotation = (((page.rotate || 0) % 360) + 360) % 360;
  if (Math.abs(width - LETTER.width) > LETTER.tolerance || Math.abs(height - LETTER.height) > LETTER.tolerance || rotation !== 0) {
    return { width, height, rotation };
  }
  return null;
}

export async function preflight(libs, pdfBytes, expected, canvas) {
  if (!Array.isArray(expected) || !expected.length) throw new TypeError('preflight: expected is a non-empty array of copies');

  /* Which copy each page belongs to, and which pages are a copy's first. */
  const owner = [];          // owner[n - 1] = index into expected
  const plan = expected.map((copy, i) => {
    if (!Number.isInteger(copy.pages) || copy.pages < 1) throw new TypeError(`preflight: copy ${i + 1} has no pages`);
    const firstPage = owner.length + 1;
    for (let k = 0; k < copy.pages; k++) owner.push(i);
    const payload = buildPayload(copy.studentId, copy.assignmentId);
    return { studentId: copy.studentId, firstPage, pages: copy.pages, payload: payload.ok ? payload.payload : null };
  });

  const surface = canvas || new OffscreenCanvas(1, 1);
  const task = libs.pdfjs.getDocument({ data: pdfBytes.slice() });
  const pdf = await task.promise;
  try {
    if (pdf.numPages !== owner.length) {
      throw new Error(`preflight: the PDF has ${pdf.numPages} pages and the copies expected add up to ${owner.length}`);
    }

    const failures = [];
    const copies = plan.map((c) => ({ studentId: c.studentId, firstPage: c.firstPage, pages: c.pages, decoded: false, inRectangle: null, box: null }));

    for (let n = 1; n <= pdf.numPages; n++) {
      const i = owner[n - 1];
      const { studentId, firstPage, payload } = plan[i];
      const page = await pdf.getPage(n);
      try {
        const off = letterProblem(page);
        if (off) failures.push({ reason: 'not_letter', studentId, page: n, ...off });

        const read = await readCode(libs, page, surface);

        if (n === firstPage) {
          const found = read ? read.text : null;
          copies[i].decoded = payload !== null && found === payload;
          if (!copies[i].decoded) failures.push({ reason: 'preflight_decode', studentId, page: n, expected: payload, found });
          if (read) {
            copies[i].box = read.box;
            copies[i].inRectangle = Object.values(read.corners).every(inFootprint);
            if (!copies[i].inRectangle) failures.push({ reason: 'preflight_position', studentId, page: n, box: read.box });
          }
        } else if (read) {
          const { kind } = readPayload(read.text);
          if (kind !== 'not_ours') failures.push({ reason: 'preflight_extra_code', studentId, page: n, found: read.text, kind });
        }
      } finally {
        page.cleanup();
      }
    }

    return { ok: failures.length === 0, pages: pdf.numPages, copies, failures };
  } finally {
    await task.destroy();
  }
}
