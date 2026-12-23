/* The review's fixture scan (WO-4.7): a fictional 30-student class's stack, made as a PDF in Node so the
   File screen can be tried with no real paper and no real student.

   It is made from data/samples/portfolios-2024-2025-review-30-backup.json (30 made-up students in
   *Sample Review Block*, each with a made-up folder; the assignment *Unit 3/4: Sample essay*, a 2-page
   prompt; one print of all 30, nothing filed), so the codes on its covers are that year's ids, and the ids
   are written down in one place only. Restore that backup in Settings, then drop this PDF on the File
   screen (TESTING.md § WO-4.7).

   The stack, in print order, 60 pages:
     - the FIRST student's cover sheet is missing from the stack, so their page 2 comes first, before any
       cover: one leading page (leading_pages);
     - the 15th student's cover carries a code that decodes but is not a whole Portfolios code (`PF1|<id>`,
       no assignment): one unreadable code (unreadable_payload);
     - the 7th student added a sheet of lined paper with pencil on it: 3 pages, longer than the 2 most
       have, a soft flag on a ready section (longer_than_norm);
     - every other student is a cover and its page 2, as printed. Page 2 holds two printed lines and
       nothing written, so it is labelled blank (WO-4.4) and kept.
   So the review shows 28 ready sections and 2 unresolved ones, first. With `--short`, the 21st student's
   page 2 is left out too: their section is 1 page against 2 printed, a firm flag, held (suspicious_length),
   and the review shows 27 ready and 3 unresolved; 59 pages. With `--covers` (WO-4.8), two covers are spoiled
   and every page is shrunk to 92 % about its centre, as Fit to printable area prints it: the 10th
   student's code is whited out whole, finder squares and all, so their cover is MISSED outright and their
   pages join the 9th student's section (4 pages, ⚠ Long); and the 21st student's code is TAPED over, its
   three finder squares left whole, so the deep pass sees a cover it cannot read (cover_unread, WO-4.12) and
   the review shows its name block. 60 pages; the review shows 26 ready and 4 held, 55 + 5 = 60. With
   `--duplicate` (WO-4.14), the 3rd student's cover and page 2 appear twice, each copy whole: once in
   print order, and again at the end of the stack, as a second submission stapled up late would. Both
   sections are held as duplicate_code, so the review shows 26 ready and 4 held, 55 + 7 = 62 pages; after
   Both are theirs, 28 ready, 59 + 3 = 62, the first copy filed with no suffix and the second as (2). The
   3rd student is Rowan, Cleo, filed twice in portfolios-2024-2025-review-30-filed-backup.json (WO-4.11),
   so restored over that year the same two copies are (3) and (4).

   The covers are the app's own class PDF (core/pdf/class-pdf.js and stamp.js), with the vendored pdf-lib
   and fonts, as the Print screen makes it, its pages then laid out in the stack's order. The PDF is vector, not a scan of paper: pdf.js reads it exactly
   as it reads a scan. It is written to data/, which git ignores (CLAUDE.md: no scan in the repo, even a
   made-up one); the plan of its pages, reviewScanPlan(), is what tools/tests/file-review.test.mjs reads.

   Run:  node tools/make-review-scan.mjs            → data/review-30-scan.pdf
         node tools/make-review-scan.mjs --short    → data/review-30-scan-short.pdf
         node tools/make-review-scan.mjs --covers   → data/review-30-scan-covers.pdf
         node tools/make-review-scan.mjs --duplicate → data/review-30-scan-duplicate.pdf
         node tools/make-review-scan.mjs --mixed    → data/review-mixed-scan.pdf

   THE MIXED SCAN (WO-4.9) is made from data/samples/portfolios-2024-2025-review-mixed-backup.json instead:
   the same 30 students in three classes (Sample Block 2, 4 and 10; the 5th student on Block 2's roster and
   Block 4's), two assignments (Unit 3/4: Sample essay, 2 pages, printed to all three; Unit 5: Sample lab
   report, 4 pages, printed to Blocks 2 and 4), and a stack of 14 make-ups from all of them (MIXED_STACK):
   9 essays and 5 lab reports, one of each a page long (lined paper), one essay short. 39 pages. The review
   shows the short essay held first, then 13 ready sections in five groups: the essay in Blocks 2, 4 and
   10 (4, 2 and 2 sections), the lab report in Blocks 2 and 4 (2 and 3); 38 + 1 = 39. Each long section is
   long against its own assignment's norm (2 and 4 pages), so no lab report is flagged for being longer
   than an essay. Restoring that backup replaces the 30-student year (one docId). */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildPayload } from '../app/core/logic/payload.js';
import { encodeQr, QR_SIZE } from '../app/core/logic/qr-encode.js';
import { SYMBOL, LETTER } from '../app/core/pdf/stamp.js';
import { buildClassPdf } from '../app/core/pdf/class-pdf.js';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const BACKUP = join(REPO, 'data', 'samples', 'portfolios-2024-2025-review-30-backup.json');

/* Which student, by place in the print (0-based), the stack does something to. */
export const MISSING_COVER = 0;
export const UNREADABLE = 14;
export const LONG = 6;
export const SHORT = 20;
/* --covers (WO-4.8): the cover missed outright, and the cover seen but not read. */
export const MISSED = 9;
export const TAPED = 20;
/* --duplicate (WO-4.14): the student whose cover and page 2 are in the stack twice. */
export const DUPLICATE = 2;

/* The backup, parsed. */
export function reviewBackup() {
  return JSON.parse(readFileSync(BACKUP, 'utf8'));
}

/*
  The stack's pages, in order: [{ kind, studentId, text? }]
    'cover'  a cover sheet; `text` is what its code decodes to
    'work'   the prompt's page 2, as printed (two lines of print, nothing written: it looks blank)
    'lined'  a sheet of lined paper with pencil on it
*/
export function reviewScanPlan(backup, { short = false, duplicate = false } = {}) {
  const print = backup.portfolios.prints[0];
  const pages = [];
  print.copies.forEach(({ studentId }, i) => {
    if (i === MISSING_COVER) { pages.push({ kind: 'work', studentId }); return; }
    const text = i === UNREADABLE ? 'PF1|' + studentId : buildPayload(studentId, print.assignmentId).payload;
    pages.push({ kind: 'cover', studentId, text });
    if (!(short && i === SHORT)) pages.push({ kind: 'work', studentId });
    if (i === LONG) pages.push({ kind: 'lined', studentId });
  });
  /* --duplicate: the same student's copy again, whole, at the end. */
  if (duplicate) pages.push(...pages.filter((p) => p.studentId === print.copies[DUPLICATE].studentId));
  return pages;
}

/* ── the mixed scan (WO-4.9) ──────────────────────────────────────────────────────────────── */

export const MIXED_BACKUP = join(REPO, 'data', 'samples', 'portfolios-2024-2025-review-mixed-backup.json');

/* The mixed year, parsed: the same 30 students in three classes, two assignments, five print jobs. */
export function mixedBackup() {
  return JSON.parse(readFileSync(MIXED_BACKUP, 'utf8'));
}

/*
  The mixed stack: make-ups from three classes and two assignments in one pile, in the order a teacher
  might gather them. Each entry is [the student's place in the year's `students` (0-based), the
  assignment's place in its `assignments`, and what is odd about it]. The ids stay written in the backup
  only. 'lined' adds a sheet of lined paper (one page longer than printed); 'short' leaves every page after
  the cover out. The 5th student (place 4) is on Block 2's roster and Block 4's: printed the essay in
  Block 2 only and the lab report in both, Block 4's last, so the review shows their essay under Block 2
  and their lab report under Block 4.
*/
export const MIXED_STACK = Object.freeze([
  [0, 0], [5, 1], [10, 0], [20, 0], [4, 1], [1, 0], [12, 1], [11, 0, 'lined'], [21, 0], [6, 1], [2, 0],
  [13, 1, 'lined'], [22, 0, 'short'], [4, 0],
]);

/* The newest print job of an assignment with a copy for a student (as the review reads it). */
function newestJob(prints, studentId, assignmentId) {
  let best = null;
  for (const j of prints) {
    if (j.assignmentId !== assignmentId || !j.copies.some((c) => c.studentId === studentId)) continue;
    if (!best || Date.parse(j.at) >= Date.parse(best.at)) best = j;
  }
  return best;
}

/*
  The mixed stack's pages, in order: [{ kind, studentId, assignmentId, part?, text? }], `kind` as
  reviewScanPlan()'s, `part` the page of the prompt a 'cover' or 'work' page is (1 for the cover).
*/
export function mixedScanPlan(backup) {
  const pages = [];
  for (const [who, which, odd] of MIXED_STACK) {
    const studentId = backup.students[who].id;
    const assignmentId = backup.assignments[which].id;
    const job = newestJob(backup.portfolios.prints, studentId, assignmentId);
    if (!job) throw new Error('the mixed stack names a sheet nobody printed: ' + studentId + ', ' + assignmentId);
    pages.push({ kind: 'cover', studentId, assignmentId, part: 1, text: buildPayload(studentId, assignmentId).payload });
    if (odd !== 'short') for (let n = 2; n <= job.pages; n++) pages.push({ kind: 'work', studentId, assignmentId, part: n });
    if (odd === 'lined') pages.push({ kind: 'lined', studentId, assignmentId });
  }
  return pages;
}

/* ── the PDF ───────────────────────────────────────────────────────────────────────────────── */

const IN = 72;

/* The prompt: page 1 a title and a few lines of instructions under the name block, every later page two
   lines. Two pages unless told (the mixed scan's lab report has 4). */
async function prompt(PDFLib, title, pages = 2) {
  const doc = await PDFLib.PDFDocument.create();
  const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  const bold = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
  const p1 = doc.addPage([LETTER.width, LETTER.height]);
  p1.drawText(title + ' (a fictional prompt)', { x: 0.75 * IN, y: LETTER.height - 1.9 * IN, size: 16, font: bold });
  const lines = ['Read the passage your teacher gives you, then answer in full sentences.',
    'Use evidence from the text, and explain how it supports your answer.', 'Write on the lines below and on the back.'];
  lines.forEach((t, k) => p1.drawText(t, { x: 0.75 * IN, y: LETTER.height - (2.4 + k * 0.3) * IN, size: 11, font }));
  for (let k = 0; k < 18; k++) {
    const y = LETTER.height - (3.6 + k * 0.38) * IN;
    p1.drawLine({ start: { x: 0.75 * IN, y }, end: { x: 7.75 * IN, y }, thickness: 0.5, color: PDFLib.rgb(0.75, 0.78, 0.82) });
  }
  for (let n = 2; n <= pages; n++) {
    const pn = doc.addPage([LETTER.width, LETTER.height]);
    pn.drawText(title + ', page ' + n, { x: 0.75 * IN, y: LETTER.height - 0.9 * IN, size: 11, font });
    pn.drawText('Continue your answer here if you need to.', { x: 0.75 * IN, y: LETTER.height - 1.2 * IN, size: 11, font });
  }
  return doc.save();
}

/* A code drawn where the stamp puts it, for any text: over a white square that hides the stamped one. */
function drawCode(PDFLib, page, text) {
  const qr = encodeQr(text);
  if (!qr.ok) throw new Error('the fixture code does not encode: ' + text);
  const m = SYMBOL.size / QR_SIZE;
  const left = SYMBOL.x;
  const top = LETTER.height - SYMBOL.y;
  page.drawRectangle({ x: left - 6, y: top - SYMBOL.size - 6, width: SYMBOL.size + 12, height: SYMBOL.size + 12, color: PDFLib.rgb(1, 1, 1) });
  for (let r = 0; r < QR_SIZE; r++) for (let c = 0; c < QR_SIZE; c++) {
    if (qr.modules[r][c]) page.drawRectangle({ x: left + c * m, y: top - (r + 1) * m, width: m, height: m, color: PDFLib.rgb(0, 0, 0) });
  }
}

/* A sheet of lined paper written on in pencil. */
function linedPage(PDFLib, out) {
  const page = out.addPage([LETTER.width, LETTER.height]);
  for (let k = 0; k < 26; k++) {
    const y = LETTER.height - (1.2 + k * 0.36) * IN;
    page.drawLine({ start: { x: 0.5 * IN, y }, end: { x: 8 * IN, y }, thickness: 0.6, color: PDFLib.rgb(0.62, 0.74, 0.9) });
  }
  for (let k = 0; k < 14; k++) {
    const y = LETTER.height - (1.2 + k * 0.36) * IN + 3;
    const w = (5.2 + ((k * 37) % 17) / 10) * IN;
    page.drawRectangle({ x: 0.9 * IN, y, width: w, height: 7, color: PDFLib.rgb(0.45, 0.45, 0.45) });
  }
}

/* A code spoiled where the stamp put it (--covers): 'missed' whites the whole symbol out, so nothing finds a
   code there; 'taped' whites a cross over its middle, rows and columns 9–19 of its 29 modules, leaving the
   three finder squares whole, as /spike/pdf-check/'s read-scan-seen does. */
function spoil(PDFLib, page, how) {
  const white = PDFLib.rgb(1, 1, 1);
  const left = SYMBOL.x;
  const top = LETTER.height - SYMBOL.y;
  const m = SYMBOL.size / QR_SIZE;
  if (how === 'missed') {
    page.drawRectangle({ x: left - 4, y: top - SYMBOL.size - 4, width: SYMBOL.size + 8, height: SYMBOL.size + 8, color: white });
    return;
  }
  page.drawRectangle({ x: left, y: top - 20 * m, width: SYMBOL.size, height: 11 * m, color: white });
  page.drawRectangle({ x: left + 9 * m, y: top - SYMBOL.size, width: 11 * m, height: SYMBOL.size, color: white });
}

/* Every page shrunk to `fit` about its centre, as Fit to printable area prints it. */
async function shrink(PDFLib, bytes, fit) {
  const src = await PDFLib.PDFDocument.load(bytes);
  const out = await PDFLib.PDFDocument.create();
  const pages = await out.embedPages(src.getPages());
  for (const e of pages) {
    out.addPage([LETTER.width, LETTER.height]).drawPage(e, { x: LETTER.width / 2 * (1 - fit), y: LETTER.height / 2 * (1 - fit), xScale: fit, yScale: fit });
  }
  return out.save();
}

export async function makeReviewScan(libs, backup, { short = false, covers = false, duplicate = false } = {}) {
  const { PDFLib } = libs;
  const print = backup.portfolios.prints[0];
  const title = backup.assignments.find((a) => a.id === print.assignmentId).title;
  const label = backup.classes.find((c) => c.id === print.classId).name;
  const students = new Map(backup.students.map((s) => [s.id, s]));
  const order = print.copies.map((c) => c.studentId);

  /* The class PDF, as the Print screen makes it (one copy of each font), then its pages in the stack's order. */
  const built = await buildClassPdf(libs, await prompt(PDFLib, title), order.map((id) => students.get(id)), label, print.assignmentId);
  if (!built.ok) throw new Error('the class PDF was refused: ' + JSON.stringify(built.refused));
  const src = await PDFLib.PDFDocument.load(built.bytes);
  const plan = reviewScanPlan(backup, { short, duplicate });
  const from = plan.map((p) => (p.kind === 'lined' ? null : order.indexOf(p.studentId) * built.pages + (p.kind === 'cover' ? 0 : 1)));
  const out = await PDFLib.PDFDocument.create();
  const copied = await out.copyPages(src, from.filter((i) => i !== null));
  let k = 0;
  plan.forEach((p) => {
    if (p.kind === 'lined') { linedPage(PDFLib, out); return; }
    const page = copied[k++];
    out.addPage(page);
    if (p.kind === 'cover' && p.text !== buildPayload(p.studentId, print.assignmentId).payload) drawCode(PDFLib, page, p.text);
    if (covers && p.kind === 'cover' && p.studentId === order[MISSED]) spoil(PDFLib, page, 'missed');
    if (covers && p.kind === 'cover' && p.studentId === order[TAPED]) spoil(PDFLib, page, 'taped');
  });
  return covers ? shrink(PDFLib, await out.save(), 0.92) : out.save();
}

/* The mixed scan (WO-4.9): each print job's class PDF, as the Print screen makes it, then the stack's pages
   taken from the job that printed each sheet. */
export async function makeMixedScan(libs, backup) {
  const { PDFLib } = libs;
  const students = new Map(backup.students.map((s) => [s.id, s]));
  const built = new Map();
  for (const job of backup.portfolios.prints) {
    const title = backup.assignments.find((a) => a.id === job.assignmentId).title;
    const label = backup.classes.find((c) => c.id === job.classId).name;
    const order = job.copies.map((c) => c.studentId);
    const made = await buildClassPdf(libs, await prompt(PDFLib, title, job.pages), order.map((id) => students.get(id)), label, job.assignmentId);
    if (!made.ok) throw new Error('the class PDF was refused: ' + JSON.stringify(made.refused));
    built.set(job.id, { src: await PDFLib.PDFDocument.load(made.bytes), per: made.pages, order });
  }
  const out = await PDFLib.PDFDocument.create();
  for (const p of mixedScanPlan(backup)) {
    if (p.kind === 'lined') { linedPage(PDFLib, out); continue; }
    const job = newestJob(backup.portfolios.prints, p.studentId, p.assignmentId);
    const b = built.get(job.id);
    const [page] = await out.copyPages(b.src, [b.order.indexOf(p.studentId) * b.per + p.part - 1]);
    out.addPage(page);
  }
  return out.save();
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { loadVendored } = await import('./tests/lib/vendored.mjs');
  const short = process.argv.includes('--short');
  const covers = process.argv.includes('--covers');
  const duplicate = process.argv.includes('--duplicate');
  const mixed = process.argv.includes('--mixed');
  const bytes = mixed ? await makeMixedScan(loadVendored(), mixedBackup())
    : await makeReviewScan(loadVendored(), reviewBackup(), { short, covers, duplicate });
  const file = join(REPO, 'data', mixed ? 'review-mixed-scan.pdf' : short ? 'review-30-scan-short.pdf' : covers ? 'review-30-scan-covers.pdf'
    : duplicate ? 'review-30-scan-duplicate.pdf' : 'review-30-scan.pdf');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, bytes);
  const pages = mixed ? mixedScanPlan(mixedBackup()).length : reviewScanPlan(reviewBackup(), { short, duplicate }).length;
  console.log(`wrote ${file}: ${pages} pages, ${bytes.length} bytes (fictional; data/ is not committed)`);
}
