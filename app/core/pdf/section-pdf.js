/*
  A section's own PDF (WO-5.2): its pages copied out of the scan, in order, into a new PDF, the file that
  is filed into the student's folder. Nothing is drawn, rendered or recompressed: pdf-lib's copyPages()
  carries each page's content and images over as they are, so the filed copy is the scan's own pages.

    const scan = await openScan(libs, bytes)        once per run: the scan parsed
    scan.pageCount                                  its pages
    await sectionPdf(libs, scan, from, to)          → Uint8Array, a PDF of pages from..to

  `libs` is the hand-over (docs/libraries.md § How the core gets them); only libs.PDFLib is read, always
  through the handed object, never a global (tools/check-core.mjs). `from` and `to` are the scan's page
  numbers, 1-based and inclusive, as a section carries them (split.js). A range outside the scan, or one
  that runs backwards, is a caller's bug and throws a RangeError, as is a copy whose page count is not
  the range's (which would be a library's bug): a PDF that does not hold exactly its pages is never
  handed back to be filed.

  ── BYTE-IDENTICAL, RUN AFTER RUN ── (class-pdf.js's rule)

  Created and saved with { updateMetadata: false }: no date, producer or random id is added, so the same
  scan and range give the same bytes.

  ── MEMORY ──

  The scan is parsed once a run (openScan()), not once a section: thirty sections of a 50 MB stack would
  otherwise parse it thirty times. Each section's PDF is made only when its upload is next, and let go
  after it, so one section's bytes are held at a time. The caller drops the parsed scan when the run ends.

  No network, store or shell (app/core/pdf/README.md).
*/

/* The scan, parsed by the handed pdf-lib. → { doc, pageCount } */
export async function openScan(libs, bytes) {
  if (!(bytes instanceof Uint8Array) || !bytes.length) throw new TypeError('openScan: bytes must be a non-empty Uint8Array');
  const doc = await libs.PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
  return { doc, pageCount: doc.getPageCount() };
}

/* Pages from..to of the opened scan, as a PDF of their own. */
export async function sectionPdf(libs, scan, from, to) {
  if (!scan || !scan.doc) throw new TypeError('sectionPdf: the scan is openScan()\'s answer');
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from || to > scan.pageCount) {
    throw new RangeError(`sectionPdf: pages ${from}–${to} are not in a scan of ${scan.pageCount} pages`);
  }
  const out = await libs.PDFLib.PDFDocument.create({ updateMetadata: false });
  const indices = [];
  for (let p = from; p <= to; p++) indices.push(p - 1);
  const pages = await out.copyPages(scan.doc, indices);
  for (const page of pages) out.addPage(page);
  if (out.getPageCount() !== to - from + 1) {
    throw new RangeError(`sectionPdf: ${out.getPageCount()} pages copied for pages ${from}–${to}`);
  }
  return out.save();
}
