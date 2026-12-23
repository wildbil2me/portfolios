/* A section's own PDF (WO-5.2): app/core/pdf/section-pdf.js copies a section's pages out of the scan into a
   new PDF, with the vendored pdf-lib (tools/tests/lib/vendored.mjs), in bare Node.

     - EXACTLY ITS PAGES: a made-up 9-page "scan" whose every page is told apart by its own width (601 pt
       for page 1 … 609 pt for page 9); pages 3–5 come out as 3 pages, 603, 604, 605, in that order, and
       nothing else.
     - Every page, one page, the last page; the scan parsed once serves every section.
     - The same scan and range give the same bytes (no date or producer added).
     - A range outside the scan, backwards, or not whole numbers is a RangeError: never a PDF that does
       not hold exactly its pages.

   Every page is made up. Run:  node tools/tests/section-pdf.test.mjs */
import assert from 'node:assert/strict';
import { loadVendored } from './lib/vendored.mjs';
import { openScan, sectionPdf } from '../../app/core/pdf/section-pdf.js';

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const libs = loadVendored();
const { PDFDocument, StandardFonts } = libs.PDFLib;

/* A scan of n pages, page p 600 + p points wide, with "scan page p" written on it. */
async function madeScan(n) {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let p = 1; p <= n; p++) {
    const page = doc.addPage([600 + p, 792]);
    page.drawText('scan page ' + p, { x: 72, y: 700, size: 14, font });
  }
  return doc.save();
}

/* What a PDF holds, page by page: each page's width, which names the scan page it came from. */
async function widths(bytes) {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((p) => Math.round(p.getWidth()));
}

const scanBytes = await madeScan(9);
const scan = await openScan(libs, scanBytes);

await check('the scan is parsed once, its pages counted', () => {
  assert.equal(scan.pageCount, 9);
});

await check('pages 3–5 come out as exactly those three pages, in order, and nothing else', async () => {
  const bytes = await sectionPdf(libs, scan, 3, 5);
  assert.ok(bytes instanceof Uint8Array && bytes.length > 0);
  assert.equal(new TextDecoder().decode(bytes.slice(0, 5)), '%PDF-');
  assert.deepEqual(await widths(bytes), [603, 604, 605]);
  assert.equal((await PDFDocument.load(bytes)).getPageCount(), 3);
});

await check('one page, the first, the last and the whole scan, from the same parsed scan', async () => {
  assert.deepEqual(await widths(await sectionPdf(libs, scan, 1, 1)), [601]);
  assert.deepEqual(await widths(await sectionPdf(libs, scan, 9, 9)), [609]);
  assert.deepEqual(await widths(await sectionPdf(libs, scan, 1, 9)), [601, 602, 603, 604, 605, 606, 607, 608, 609]);
  assert.deepEqual(await widths(await sectionPdf(libs, scan, 6, 8)), [606, 607, 608], 'the scan is not used up by earlier copies');
});

await check('the same scan and range give the same bytes, run after run (no date, producer or random id)', async () => {
  const a = await sectionPdf(libs, scan, 2, 4);
  const again = await sectionPdf(libs, await openScan(libs, scanBytes), 2, 4);
  assert.deepEqual(Buffer.from(a), Buffer.from(again));
});

await check('a range outside the scan, backwards or not whole is a RangeError; bad bytes or no scan a TypeError', async () => {
  for (const [from, to] of [[0, 2], [8, 10], [5, 4], [1.5, 3], ['1', 2]]) {
    await assert.rejects(() => sectionPdf(libs, scan, from, to), RangeError, `${from}–${to}`);
  }
  await assert.rejects(() => sectionPdf(libs, null, 1, 1), TypeError);
  await assert.rejects(() => openScan(libs, new Uint8Array()), TypeError);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
