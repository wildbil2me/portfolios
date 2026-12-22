/* The PDF check page (WO-3.2). See the comment in index.html for what it is for.

   The libraries come from app/shell/libs.js, exactly as the Print and File screens will get them, and
   every check is handed that one object. This page never reads PDFLib, fontkit or jsQR as a global.

   ADDING A CHECK (WO-3.3 onwards). Append to CHECKS: { id, label, run(libs) } where run returns, or
   resolves to, { ok, detail }. A check that throws is a failed check, with the error as its detail.
   Keep `id` stable: a script reads results by it. Use fictional names only. */
import { loadPdfLibs, PARTS } from '../../shell/libs.js';
import { stampCopy, SYMBOL, NAME_BLOCK } from '../../core/pdf/stamp.js';
import { readCode } from '../../core/pdf/read-code.js';
import { readScan, coversFound } from '../../core/pdf/read-scan.js';
import { cropNameBlocks, NAME_CROP, NAME_CROP_DPI } from '../../core/pdf/name-crop.js';
import { looksBlank, inkFraction, labelBlanks, BLANK_DPI } from '../../core/logic/blank.js';
import { splitPages } from '../../core/logic/split.js';
import { preflight } from '../../core/pdf/preflight.js';
import { buildClassPdf } from '../../core/pdf/class-pdf.js';
import { buildPayload, readPayload } from '../../core/logic/payload.js';
import { encodeQr } from '../../core/logic/qr-encode.js';
import { scanReport, summaryLines } from './scan-report.js';
import { checkStampAreas, stampAreaProblems } from '../../core/pdf/stamp-areas.js';
import { stampAreasVerdict, footprintWords, nameBlockWords } from '../../shell/print-stamp-areas.js';

const $ = (id) => document.getElementById(id);

/* Every file this page has fetched from /vendor/, as paths. The page's own resource timing, so a
   service worker's precache (which runs in the worker, not here) is not counted. */
const vendorLoads = () => performance.getEntriesByType('resource')
  .map((e) => new URL(e.name).pathname)
  .filter((p) => p.startsWith('/vendor/'));

const kb = (n) => `${Math.round(n / 1024)} KB`;

/* WO-3.2: each part arrived, and is the library it should be. No stamping, rendering or decoding. */
const CHECKS = [
  { id: 'pdf-lib', label: 'pdf-lib arrived',
    run: (libs) => ({ ok: typeof libs.PDFLib.PDFDocument.create === 'function', detail: 'PDFLib.PDFDocument.create is a function' }) },
  { id: 'fontkit', label: 'fontkit arrived',
    run: (libs) => ({ ok: typeof libs.fontkit.create === 'function', detail: 'fontkit.create is a function' }) },
  { id: 'pdfjs', label: 'pdf.js arrived, its worker beside it',
    run: (libs) => ({
      ok: libs.pdfjs.version === '6.5.438' && libs.pdfjs.GlobalWorkerOptions.workerSrc.endsWith('/vendor/pdfjs-6.5.438/pdf.worker.min.mjs'),
      detail: `version ${libs.pdfjs.version}; worker ${new URL(libs.pdfjs.GlobalWorkerOptions.workerSrc).pathname}`,
    }) },
  { id: 'jsqr', label: 'jsQR arrived',
    run: (libs) => ({ ok: typeof libs.jsQR === 'function', detail: 'jsQR is a function' }) },
  { id: 'fonts', label: 'Noto Sans arrived as bytes',
    run: (libs) => ({
      ok: libs.fonts.regular.length > 100000 && libs.fonts.bold.length > 100000,
      detail: `Regular ${kb(libs.fonts.regular.length)}, Bold ${kb(libs.fonts.bold.length)}`,
    }) },
  { id: 'hand-over', label: 'All five handed over as one object',
    run: (libs) => ({
      ok: PARTS.every((p) => p in libs) && Object.keys(libs).length === PARTS.length && Object.isFrozen(libs),
      detail: Object.keys(libs).join(', '),
    }) },
];

/* ── WO-3.3: a stamped sample, rendered ───────────────────────────────────────────────────────

   A fictional two-page US Letter prompt, made here with pdf-lib, its body starting 1.75 in down, so
   the top 1.5 in of page 1 holds nothing but the stamp. It is stamped for a fictional student by the
   core's stampCopy(), and page 1 is rendered by pdf.js at 300 dpi into the canvas #stampRender, which
   stays on the page so a person, or the verifier's script, can measure it themselves.

   The check measures the rendered pixels, not the stamper's numbers: the bounding box of the dark
   pixels right of 6.9 in (the code) and of every non-white pixel left of it (the name block), both
   in the top 1.5 in, in inches from the top-left. It passes when the code's box is qr-spec.md § 4's
   x 7.30–8.10, y 0.30–1.10 in to within 2 px (0.007 in), and the name's ink lies inside the name block
   x 0.50–5.50, y 0.30–1.21 in. Reading the code back is WO-3.4's, not this check's. */

const DPI = 300;
const SAMPLE = { student: { id: 'K7M3QX', first: 'Nguyễn Thị', last: 'Hương' }, label: 'Block B', assignmentId: 'a_k3j9x0q2mz' };

/* `pages` pages long: 2 for WO-3.3's and WO-3.4's sample; WO-3.5 adds a 1- and a 3-page one. */
async function samplePrompt(PDFLib, pages = 2) {
  const doc = await PDFLib.PDFDocument.create({ updateMetadata: false });
  const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([612, 792]);
    page.drawText(`Crucible essay, page ${i + 1}`, { x: 72, y: 792 - 1.75 * 72 - 16, size: 16, font });
    page.drawText('Answer in full sentences. Use evidence from Act II.', { x: 72, y: 792 - 2.25 * 72 - 11, size: 11, font });
  }
  return doc.save();
}

/* The bounding box, in inches, of the pixels in [x0, x1) × [y0, y1) (inches) that pass `ink`. */
function inkBox(img, x0, x1, y0, y1, ink) {
  const px = (v) => Math.round(v * DPI);
  let l = Infinity, r = -1, t = Infinity, b = -1;
  for (let y = px(y0); y < px(y1); y++) {
    for (let x = px(x0); x < px(x1); x++) {
      const k = (y * img.width + x) * 4;
      if (ink(img.data[k], img.data[k + 1], img.data[k + 2])) {
        if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y;
      }
    }
  }
  if (r < 0) return null;
  const inch = (v) => +(v / DPI).toFixed(3);
  return { left: inch(l), right: inch(r + 1), top: inch(t), bottom: inch(b + 1) };
}

async function stampAndRender(libs) {
  const r = await stampCopy(libs, await samplePrompt(libs.PDFLib), SAMPLE);
  if (!r.ok) return { ok: false, detail: `refused: ${JSON.stringify(r)}` };
  const task = libs.pdfjs.getDocument({ data: r.bytes.slice() });
  const pdf = await task.promise;
  try {
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: DPI / 72 });
    const canvas = $('stampRender');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    await page.render({ canvasContext: ctx, viewport }).promise;
    canvas.dataset.dpi = String(DPI);
    canvas.classList.remove('hidden');
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);

    const code = inkBox(img, 6.9, 8.5, 0, 1.5, (R, G, B) => R + G + B < 3 * 128);
    const name = inkBox(img, 0, 6.9, 0, 1.5, (R, G, B) => Math.min(R, G, B) < 245);
    const want = { left: SYMBOL.x / 72, right: (SYMBOL.x + SYMBOL.size) / 72, top: SYMBOL.y / 72, bottom: (SYMBOL.y + SYMBOL.size) / 72 };
    const block = { left: NAME_BLOCK.x / 72, right: (NAME_BLOCK.x + NAME_BLOCK.width) / 72, top: NAME_BLOCK.y / 72, bottom: (NAME_BLOCK.y + NAME_BLOCK.height) / 72 };
    const tol = 2 / DPI;
    const codeOk = !!code && ['left', 'right', 'top', 'bottom'].every((k) => Math.abs(code[k] - want[k]) <= tol);
    const nameOk = !!name && name.left >= block.left - tol && name.right <= block.right + tol && name.top >= block.top - tol && name.bottom <= block.bottom + tol;
    const fmt = (b) => (b ? `x ${b.left}–${b.right}, y ${b.top}–${b.bottom} in` : 'nothing found');
    return { ok: codeOk && nameOk,
      detail: `code ${fmt(code)} (want x 7.30–8.10, y 0.30–1.10); name block ink ${fmt(name)} (inside x 0.50–5.50, y 0.30–1.21); ${canvas.width} × ${canvas.height} px at ${DPI} dpi` };
  } finally {
    await task.destroy();
  }
}

CHECKS.push({ id: 'stamp-page-1', label: 'A stamped sample: page 1 rendered, the code and the name block where qr-spec.md § 4 puts them', run: stampAndRender });

/* ── WO-3.4: reading a code, and preflight ─────────────────────────────────────────────────────

   A fictional class of three, each stamped by the core's stampCopy() on WO-3.3's two-page sample
   prompt (samplePrompt() above), and the copies joined in order into one class PDF: six pages, each
   student's code on pages 1, 3 and 5. The correct class is built by the core's buildClassPdf()
   (WO-3.5); the three broken ones swap one copy's bytes for a broken copy, which buildClassPdf() cannot
   be asked to make, so they are joined here by joinCopies().

   Four classes are made from it, and each is handed to core/pdf/preflight.js:
     preflight-correct        the class as stamped. Must pass, every copy decoded and in its rectangle
     preflight-wrong-payload  Joy's copy stamped for another assignment ('a_wrong00001'): must fail
                              preflight_decode, naming Joy (J4R8TW) and page 3, and nothing else
     preflight-moved          Joy's page 1 shifted 0.3 in to the left, so the symbol sits at x 7.00–
                              7.80 in, still in the crop but outside the footprint (7.19–8.21): must
                              fail preflight_position, Joy, page 3, and nothing else
     preflight-extra-code     a PNG image of a PF code pasted on Joy's page 2, inside the crop window
                              (x 6.20–7.00, y 1.60–2.40 in), as a prompt with a code-like picture would
                              have: must fail preflight_extra_code, Joy, page 4, and nothing else
   These four call preflight() without a canvas, so it makes its own OffscreenCanvas.

   read-code  core/pdf/read-code.js on page 1 of the correct class, into canvas#cropRender (handed in,
              and left on the page to look at). Passes when the canvas is the crop's size at 300 dpi,
              (1.00 − 0.65) × 8.5 in × 300 = 892.5 px across and 0.30 × 11 in × 300 = 990 px down,
              within a pixel, never the page's 2550 × 3300, and the symbol's corners are at x 7.30–8.10,
              y 0.30–1.10 in, ± 0.02 in. */

/* A fictional class of 30 (WO-3.5): made-up names, many plainly so, and several with diacritics
   (Vietnamese, Polish, Danish, Spanish, French), as the field test should see them. Ids are random-code
   style (qr-spec.md § 1: no 0 O 1 I L). WO-3.4's class of three is its first three. */
const CLASS_30 = [
  { id: 'K7M3QX', first: 'Nguyễn Thị', last: 'Hương' },
  { id: 'J4R8TW', first: 'Joy', last: 'Adeyemi' },
  { id: 'P2X9HD', first: 'Łukasz', last: 'Żółć' },
  { id: 'A3B7CD', first: 'Trần Văn', last: 'Bảo' },
  { id: 'B4C8DE', first: 'Lê Minh', last: 'Châu' },
  { id: 'C5D9EF', first: 'Phạm Quốc', last: 'Đạt' },
  { id: 'D6E2FG', first: 'Søren', last: 'Ødegård' },
  { id: 'E7F3GH', first: 'Zoë', last: 'Sample' },
  { id: 'F8G4HJ', first: 'José', last: 'Peña' },
  { id: 'G9H5JK', first: 'Ada', last: 'Testwell' },
  { id: 'H2J6KM', first: 'Ben', last: 'Example' },
  { id: 'J3K7MN', first: 'Chloé', last: 'Fauxname' },
  { id: 'K4M8NP', first: 'Dmitri', last: 'Placeholder' },
  { id: 'M5N9PQ', first: 'Ewa', last: 'Kowalska-Sample' },
  { id: 'N6P2QR', first: 'Farah', last: 'Testwood' },
  { id: 'P7Q3RS', first: 'Gus', last: 'Mockingdale' },
  { id: 'Q8R4ST', first: 'Hana', last: 'Novák' },
  { id: 'R9S5TU', first: 'Iñaki', last: 'Etxeberria-Sample' },
  { id: 'S2T6UV', first: 'Jun', last: 'Fakeda' },
  { id: 'T3U7VW', first: 'Kezia', last: 'Specimen' },
  { id: 'U4V8WX', first: 'Liam', last: "O'Example" },
  { id: 'V5W9XY', first: 'Maëlle', last: 'Démo' },
  { id: 'W6X2YZ', first: 'Nikolai', last: 'Testov' },
  { id: 'X7Y3ZA', first: 'Olu', last: 'Placeholder' },
  { id: 'Y8Z4AB', first: 'Priya', last: 'Samplewala' },
  { id: 'Z9A5BC', first: 'Quinn', last: 'Mockridge' },
  { id: 'A2C6EG', first: 'Rosa', last: 'Fictícia' },
  { id: 'B3D7FH', first: 'Đặng Thu', last: 'Thảo' },
  { id: 'C4E8GJ', first: 'Vũ Hoàng', last: 'Yến' },
  { id: 'D5F9HK', first: 'Mira', last: 'Exampleton' },
];
const CLASS = CLASS_30.slice(0, 3);
const ASSIGNMENT = 'a_k3j9x0q2mz';
const WRONG_ASSIGNMENT = 'a_wrong00001';
const BROKEN = CLASS[1];                     // every broken sample breaks Joy's copy, pages 3–4
const PAGES_PER_COPY = 2;
const expectedCopies = () => CLASS.map((s) => ({ studentId: s.id, assignmentId: ASSIGNMENT, pages: PAGES_PER_COPY }));
const nameOf = (id) => { const s = CLASS_30.find((c) => c.id === id); return s ? `${s.first} ${s.last}` : `(no student ${id})`; };

async function stampOrThrow(libs, prompt, student, assignmentId) {
  const r = await stampCopy(libs, prompt, { student, label: 'Block B', assignmentId });
  if (!r.ok) throw new Error(`stampCopy refused ${student.id}: ${JSON.stringify(r)}`);
  return r.bytes;
}

/* The core's class PDF (WO-3.5), or a thrown refusal: these samples are made to pass. */
async function builtOrThrow(libs, prompt, students) {
  const r = await buildClassPdf(libs, prompt, students, 'Block B', ASSIGNMENT);
  if (!r.ok) throw new Error(`buildClassPdf refused: ${JSON.stringify(r.refused)}`);
  return r.bytes;
}

/* The copies, in order, as PDF bytes; joined into one PDF, for the broken samples only. */
async function joinCopies(PDFLib, copies) {
  const out = await PDFLib.PDFDocument.create({ updateMetadata: false });
  for (const bytes of copies) {
    const src = await PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
    for (const p of await out.copyPages(src, src.getPageIndices())) out.addPage(p);
  }
  return out.save();
}

/* A copy whose page 1 is drawn `dx` points to the left: everything on it moves, the symbol included. */
async function shiftPageOne(PDFLib, bytes, dx) {
  const src = await PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
  const out = await PDFLib.PDFDocument.create({ updateMetadata: false });
  const [first] = await out.embedPages([src.getPage(0)]);
  out.addPage([612, 792]).drawPage(first, { x: -dx, y: 0 });
  const rest = src.getPageIndices().slice(1);
  for (const p of await out.copyPages(src, rest)) out.addPage(p);
  return out.save();
}

/* A QR symbol as PNG bytes, 4 px a module with a 4-module quiet zone, drawn pixel by pixel. */
async function codePng(text) {
  const { modules } = encodeQr(text);
  const scale = 4, quiet = 4, n = modules.length, dim = (n + quiet * 2) * scale;
  const canvas = new OffscreenCanvas(dim, dim);
  const img = new ImageData(dim, dim);
  for (let y = 0; y < dim; y++) {
    for (let x = 0; x < dim; x++) {
      const r = Math.floor(y / scale) - quiet, c = Math.floor(x / scale) - quiet;
      const v = r >= 0 && c >= 0 && r < n && c < n && modules[r][c] ? 0 : 255;
      const k = (y * dim + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = v; img.data[k + 3] = 255;
    }
  }
  canvas.getContext('2d').putImageData(img, 0, 0);
  return new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
}

/* A copy with a picture of a code on page `index` (0-based), at x, y inches from the top-left, `size`
   inches square (the image's quiet zone included). */
async function pasteCode(PDFLib, bytes, index, text, { x, y, size }) {
  const doc = await PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
  const png = await doc.embedPng(await codePng(text));
  doc.getPage(index).drawImage(png, { x: x * 72, y: 792 - (y + size) * 72, width: size * 72, height: size * 72 });
  return doc.save();
}

/* The four class PDFs, made once a page load. */
let samples = null;
function classSamples(libs) {
  if (!samples) {
    samples = (async () => {
      const prompt = await samplePrompt(libs.PDFLib);
      const copies = [];
      for (const s of CLASS) copies.push(await stampOrThrow(libs, prompt, s, ASSIGNMENT));
      const i = CLASS.indexOf(BROKEN);
      const swap = (bytes) => copies.map((c, k) => (k === i ? bytes : c));
      const wrong = await stampOrThrow(libs, prompt, BROKEN, WRONG_ASSIGNMENT);
      const moved = await shiftPageOne(libs.PDFLib, copies[i], 0.3 * 72);
      const pasted = await pasteCode(libs.PDFLib, copies[i], 1, buildPayload(CLASS[2].id, ASSIGNMENT).payload, { x: 6.2, y: 1.6, size: 0.8 });
      return {
        correct: await builtOrThrow(libs, prompt, CLASS),
        wrongPayload: await joinCopies(libs.PDFLib, swap(wrong)),
        moved: await joinCopies(libs.PDFLib, swap(moved)),
        extraCode: await joinCopies(libs.PDFLib, swap(pasted)),
      };
    })();
    samples.catch(() => { samples = null; });
  }
  return samples;
}

const describe = (f) => `${nameOf(f.studentId)} (${f.studentId}), page ${f.page}: ${f.reason}` +
  (f.reason === 'preflight_decode' ? `, found ${JSON.stringify(f.found)}, expected ${JSON.stringify(f.expected)}` : '') +
  (f.reason === 'preflight_position' ? `, symbol at x ${f.box.left.toFixed(2)}–${f.box.right.toFixed(2)}, y ${f.box.top.toFixed(2)}–${f.box.bottom.toFixed(2)} in` : '') +
  (f.reason === 'preflight_extra_code' ? `, found ${JSON.stringify(f.found)} (${f.kind})` : '');

async function runPreflight(libs, which) {
  const bytes = (await classSamples(libs))[which];
  const t0 = performance.now();
  const r = await preflight(libs, bytes, expectedCopies());
  return { r, ms: Math.round(performance.now() - t0) };
}

/* A broken sample passes its check when preflight blocks it with exactly one failure: the one named. */
function brokenCheck(which, reason, page) {
  return async (libs) => {
    const { r, ms } = await runPreflight(libs, which);
    const f = r.failures;
    const ok = !r.ok && f.length === 1 && f[0].reason === reason && f[0].studentId === BROKEN.id && f[0].page === page;
    return { ok, detail: `${r.ok ? 'passed (it should not)' : 'blocked'}; ${f.length} failure(s): ${f.map(describe).join(' | ') || 'none'} (want ${reason}, ${nameOf(BROKEN.id)}, page ${page}); ${r.pages} pages in ${ms} ms` };
  };
}

CHECKS.push(
  { id: 'preflight-correct', label: 'Preflight passes a correctly stamped class of three',
    run: async (libs) => {
      const { r, ms } = await runPreflight(libs, 'correct');
      const ok = r.ok && r.failures.length === 0 && r.copies.length === CLASS.length && r.copies.every((c) => c.decoded && c.inRectangle);
      const copies = r.copies.map((c) => `${nameOf(c.studentId)} p${c.firstPage} ${c.decoded ? 'decoded' : 'NOT decoded'}, ${c.inRectangle ? 'in its rectangle' : 'NOT in its rectangle'}`).join('; ');
      return { ok, detail: `${r.ok ? 'passed' : 'blocked'}; ${copies}; failures: ${r.failures.map(describe).join(' | ') || 'none'}; ${r.pages} pages in ${ms} ms` };
    } },
  { id: 'preflight-wrong-payload', label: 'Preflight blocks a copy stamped with the wrong payload, naming the student and page',
    run: brokenCheck('wrongPayload', 'preflight_decode', 3) },
  { id: 'preflight-moved', label: 'Preflight blocks a symbol moved 0.3 in, naming the student and page',
    run: brokenCheck('moved', 'preflight_position', 3) },
  { id: 'preflight-extra-code', label: 'Preflight blocks a code-like image on page 2, naming the student and page',
    run: brokenCheck('extraCode', 'preflight_extra_code', 4) },
  { id: 'read-code', label: 'readCode() renders only the crop at 300 dpi, and finds the code at x 7.30–8.10, y 0.30–1.10 in',
    run: async (libs) => {
      const bytes = (await classSamples(libs)).correct;
      const task = libs.pdfjs.getDocument({ data: bytes.slice() });
      const pdf = await task.promise;
      try {
        const page = await pdf.getPage(1);
        const canvas = $('cropRender');
        const read = await readCode(libs, page, canvas);
        canvas.classList.remove('hidden');
        const want = { w: (1.00 - 0.65) * 8.5 * DPI, h: 0.30 * 11 * DPI };
        const sizeOk = Math.abs(canvas.width - want.w) <= 1 && Math.abs(canvas.height - want.h) <= 1;
        const tol = 0.02;
        const b = read && read.box;
        const posOk = !!b && Math.abs(b.left - 7.30) <= tol && Math.abs(b.right - 8.10) <= tol && Math.abs(b.top - 0.30) <= tol && Math.abs(b.bottom - 1.10) <= tol;
        const textOk = !!read && read.text === buildPayload(CLASS[0].id, ASSIGNMENT).payload;
        canvas.dataset.dpi = String(DPI);
        return { ok: sizeOk && posOk && textOk,
          detail: `canvas ${canvas.width} × ${canvas.height} px (the crop is ${want.w.toFixed(1)} × ${want.h.toFixed(1)} at ${DPI} dpi; the page would be ${8.5 * DPI} × ${11 * DPI}); ` +
            (read ? `decoded ${JSON.stringify(read.text)} (${read.thresholded ? 'after Otsu' : 'raw greys only'}); symbol at x ${b.left.toFixed(3)}–${b.right.toFixed(3)}, y ${b.top.toFixed(3)}–${b.bottom.toFixed(3)} in (want 7.30–8.10, 0.30–1.10 ± 0.02)` : 'nothing decoded') };
      } finally {
        await task.destroy();
      }
    } },
);

/* ── WO-3.5: one PDF per class, padded for duplex ──────────────────────────────────────────────

   The fictional class of 30 (CLASS_30 above) built by the core's buildClassPdf() from a 2-, a 1- and a
   3-page sample prompt (samplePrompt() above), and each run through core/pdf/preflight.js. The 2-page
   build is first: it is the one WO-4.1's field test prints.

   preflight-class-30-<n>-page passes when the PDF has 30 × n pages, plus 30 blanks when n is odd
   (60, 60, 120), `padded` is true exactly when n is odd, and preflight passes with every copy decoded
   and in its rectangle. preflight is handed its `expected` from here, not from buildClassPdf()'s own,
   so the module is not checked against itself: one entry per student, its `pages` counting the blank,
   which belongs to the copy before it (it has no code, so preflight reads it as a later page of that
   copy, where any PF code would fail preflight_extra_code).

   Each check also fills its row in the "Field-test builds" panel: page count, padded, preflight's
   result and the size in MB, and enables that row's Download button once preflight has passed. A build
   is made once a page load; "Run again" runs preflight again over the same bytes. */

const FIELD_TEST_PAGES = [2, 1, 3];
const builds = new Map();       // pages → Promise<{ bytes, pages, padded, ms }>

function classBuild(libs, n) {
  if (!builds.has(n)) {
    const made = (async () => {
      const prompt = await samplePrompt(libs.PDFLib, n);
      const t0 = performance.now();
      const r = await buildClassPdf(libs, prompt, CLASS_30, 'Block B', ASSIGNMENT);
      if (!r.ok) throw new Error(`buildClassPdf refused: ${JSON.stringify(r.refused)}`);
      return { bytes: r.bytes, pages: r.pages, padded: r.padded, ms: Math.round(performance.now() - t0) };
    })();
    made.catch(() => builds.delete(n));
    builds.set(n, made);
  }
  return builds.get(n);
}

const mb = (n) => `${(n / 1048576).toFixed(2)} MB`;
const fileName = (n) => `field-test-${n}-page-30-students.pdf`;

/* Saves the bytes as a file through a blob: address and an <a download>, as shell/backup.js does: the
   address is a random id for bytes already in the page, never sent anywhere, and the file's name is
   the sample's page count, no student. Revoked a minute later, not at once (Safari). */
function download(name, bytes) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  const address = a.href;
  setTimeout(() => URL.revokeObjectURL(address), 60000);
}

const downloadable = new Map();   // pages → bytes, once preflight has passed
for (const n of FIELD_TEST_PAGES) {
  $(`download-${n}-page`).addEventListener('click', () => {
    const bytes = downloadable.get(n);
    if (bytes) download(fileName(n), bytes);
  });
}

function showBuild(n, built, r, passed) {
  const row = $(`build-${n}-page`);
  row.dataset.pages = String(r ? r.pages : '');
  row.dataset.padded = String(built ? built.padded : '');
  row.dataset.preflight = passed ? 'pass' : 'fail';
  row.dataset.bytes = String(built ? built.bytes.length : '');
  $(`build-${n}-page-detail`).textContent = built
    ? `${r ? r.pages : '?'} pages · padded: ${built.padded ? 'yes' : 'no'} · preflight ${passed ? 'passed' : 'blocked'} · ${mb(built.bytes.length)} · ${fileName(n)}`
    : 'Not built: see the check below.';
  const badge = $(`build-${n}-page-badge`);
  badge.className = `badge ${passed ? 'badge-ok' : 'badge-bad'}`;
  badge.textContent = passed ? '✓ preflight' : '✕ preflight';
  if (passed) downloadable.set(n, built.bytes); else downloadable.delete(n);
  $(`download-${n}-page`).disabled = !passed;
}

function classCheck(n) {
  return async (libs) => {
    let built = null, r = null;
    try {
      built = await classBuild(libs, n);
      const perCopy = n + (n % 2);
      const expected = CLASS_30.map((s) => ({ studentId: s.id, assignmentId: ASSIGNMENT, pages: perCopy }));
      const t0 = performance.now();
      r = await preflight(libs, built.bytes, expected);
      const ms = Math.round(performance.now() - t0);
      const want = CLASS_30.length * perCopy;
      const good = r.copies.filter((c) => c.decoded && c.inRectangle).length;
      const ok = r.ok && r.pages === want && built.padded === (n % 2 === 1) && built.pages === n && good === CLASS_30.length;
      showBuild(n, built, r, ok);
      return { ok,
        detail: `${r.pages} pages (want ${want}); pages ${built.pages}, padded ${built.padded} (want ${n % 2 === 1}); ` +
          `preflight ${r.ok ? 'passed' : 'blocked'}, ${good} of ${CLASS_30.length} copies decoded and in their rectangles; ` +
          `failures: ${r.failures.map(describe).join(' | ') || 'none'}; ${mb(built.bytes.length)} (${built.bytes.length} bytes); ` +
          `built in ${built.ms} ms, preflight in ${ms} ms` };
    } catch (e) {
      showBuild(n, built, r, false);
      throw e;
    }
  };
}

for (const n of FIELD_TEST_PAGES) {
  CHECKS.push({ id: `preflight-class-30-${n}-page`,
    label: `A class of 30 from a ${n}-page sample: ${CLASS_30.length * (n + (n % 2))} pages${n % 2 ? ', a blank after each copy' : ''}, and preflight passes`,
    run: classCheck(n) });
}

/* ── WO-4.1: reading a scan, the field test's fast path ────────────────────────────────────────

   The "Read a scan" panel takes the copier's PDF of the field-test stack, by drop or by the file input,
   and reads every page once with the core's readCode() (the crop window, Otsu, jsQR): the splitter's
   fast path and nothing else. No deep pass (WO-4.2, out of scope): a cover the crop misses is a miss,
   which is the number the field test is for. scan-report.js adds the pages up; this file reads them and
   shows the result.

   The scan stays in this tab. It is read from the File into memory, handed to pdf.js (which moves the
   buffer to its worker), and dropped when the run ends; nothing is uploaded, cached or stored, and no
   address is made for it. The panel shows codes (the student id printed on the sheet's third line),
   never a name: scan-report.js keeps nothing a name could reach.

   Memory, as the page can get it, for each run:
     - performance.measureUserAgentSpecificMemory(), the tab's whole figure, workers included. Chrome
       gives it only to a cross-origin-isolated page, which this one is not (it would need COOP and COEP
       headers that the live site does not send), so on localhost the report says why it has none;
     - the figure the owner types in from Chrome's Task Manager (Shift+Esc, this tab's "Memory
       footprint"), which counts canvases and pdf.js's worker as well;
     - performance.memory's JavaScript heap after every page, Chrome only: the script's share alone,
       but cheap enough to take per page, so it shows whether memory grows with the page count. Chrome
       rounds it and refreshes it only now and then, unless started with --enable-precise-memory-info
       (headless Chromium gave 65 MB on every page of every run here), so it is a hint, not a figure.

   One OffscreenCanvas, made once, is reused for every page and every run; each page is released with
   page.cleanup() as soon as it is read, and the document destroyed at the end (the phase preamble:
   render the smallest thing, into one reused canvas, and release each page).

   Two checks (CHECKS) run the same reader where a machine can:
     scan-read-class-30   the 2-page field-test build (WO-3.5), as generated: 60 pages, 30 of 30, each
                          cover on its odd page. Not a scan, but the reader end to end at full size
     scan-read-synthetic  a made-up "scan": the class of three's six pages rasterised at 300 dpi onto
                          grey paper, tilted 0.4°, a pen stroke across each, saved as JPEG pages the way
                          a copier writes them; a ruled page slipped in after Joy's copy; and Łukasz's
                          code scribbled over in black. Must read 7 pages, 2 of 3, missing P2X9HD, and
                          the panel's text and the report's JSON must hold no name of the class
   The synthetic scan is made in memory each run and never saved. */

const FIELD_TEST_IDS = CLASS_30.map((s) => s.id);
const MB = 1048576;
let scanCanvas = null;                       // the one canvas every scan read reuses
const heapNow = () => (performance.memory && typeof performance.memory.usedJSHeapSize === 'number' ? performance.memory.usedJSHeapSize : null);

async function measureMemory() {
  if (typeof performance.measureUserAgentSpecificMemory !== 'function') return { bytes: null, why: 'this browser has no performance.measureUserAgentSpecificMemory()' };
  if (!self.crossOriginIsolated) return { bytes: null, why: 'Chrome measures it only for a cross-origin-isolated page, and this one is not' };
  try {
    return { bytes: (await performance.measureUserAgentSpecificMemory()).bytes, why: null };
  } catch (e) {
    return { bytes: null, why: `${e.name}: ${e.message}` };
  }
}

/* Every page of `bytes` through readCode(), one at a time. `bytes` is handed to pdf.js, which moves its
   buffer to the worker, so the caller's copy is empty afterwards. → { pages, totalMs, memory } */
async function readScanPages(libs, bytes, onPage = () => {}) {
  if (!scanCanvas) scanCanvas = new OffscreenCanvas(1, 1);
  const t0 = performance.now();
  const task = libs.pdfjs.getDocument({ data: bytes });
  const pdf = await task.promise;
  const pages = [];
  let memory;
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      onPage(n, pdf.numPages);
      const t = performance.now();
      const page = await pdf.getPage(n);
      let read, width, height;
      try {
        const [x0, y0, x1, y1] = page.view;
        width = x1 - x0; height = y1 - y0;
        read = await readCode(libs, page, scanCanvas);
      } finally {
        page.cleanup();
      }
      pages.push({ page: n, text: read ? read.text : null, ms: performance.now() - t, otsu: read ? read.thresholded : null,
        corners: read ? read.corners : null, width, height, heap: heapNow() });
    }
    const totalMs = performance.now() - t0;
    memory = await measureMemory();      // with the document still open: the run's working set
    return { pages, totalMs, memory };
  } finally {
    await task.destroy();
  }
}

/* The panel's rows and sentences for a report, into `box`. textContent only. */
function showScanReport(report, box) {
  box.textContent = '';
  const lines = document.createElement('div');
  for (const text of summaryLines(report)) {
    const p = document.createElement('p'); p.className = 'scan-line'; p.textContent = text;
    lines.append(p);
  }
  box.append(lines);
  const list = document.createElement('div'); list.className = 'scan-pages';
  for (const p of report.perPage) {
    const r = document.createElement('div'); r.className = 'row';
    r.dataset.page = String(p.page);
    const main = document.createElement('div'); main.className = 'row-main';
    const n = document.createElement('div'); n.className = 'row-name';
    n.textContent = `Page ${p.page}${p.code ? ` · ${p.code}` : p.kind ? ` · ${p.kind}` : ''}`;
    const s = document.createElement('div'); s.className = 'row-sub';
    s.textContent = `${p.ms} ms` + (p.otsu === null ? '' : p.otsu ? ' · after Otsu' : ' · raw greys only') +
      (p.box ? ` · x ${p.box.left}–${p.box.right}, y ${p.box.top}–${p.box.bottom} in` : '');
    main.append(n, s);
    const b = document.createElement('span');
    const good = p.kind === 'ours', none = p.kind === null;
    b.className = `badge ${good ? 'badge-ok' : none ? 'badge-neutral' : 'badge-bad'}`;
    b.textContent = good ? '✓ code' : none ? 'no code' : `✕ ${p.kind}`;
    r.append(main, b);
    list.append(r);
  }
  box.append(list);
}

/* ── the panel ── */

let scanRun = null;          // the last run's { pages, totalMs, memory }, kept so a typed figure can redo the report
let scanBusy = false;

const typedMB = () => {
  const v = Number($('scanTaskManager').value);
  return Number.isFinite(v) && v > 0 ? v : null;
};

function reportFor(run) {
  return scanReport({ pages: run.pages, expected: FIELD_TEST_IDS, assignmentId: ASSIGNMENT, totalMs: run.totalMs,
    memory: { ...run.memory, taskManagerMB: typedMB() } });
}

function showScan() {
  const report = reportFor(scanRun);
  showScanReport(report, $('scanReport'));
  const out = $('scanResult');
  out.textContent = JSON.stringify(report, null, 2);
  out.classList.remove('hidden');
  out.dataset.state = 'done';
  return report;
}

async function readScanFile(file) {
  if (scanBusy) return;
  const status = $('scanStatus');
  if (!file) return;
  scanBusy = true;
  $('scanFile').disabled = true;
  $('scanResult').dataset.state = 'reading';
  $('scanReport').textContent = '';
  scanRun = null;
  try {
    status.textContent = 'Loading the libraries…';
    const libs = await loadPdfLibs();
    status.textContent = `Opening the file (${mb(file.size)})…`;
    let bytes = new Uint8Array(await file.arrayBuffer());
    const run = await readScanPages(libs, bytes, (n, of) => { status.textContent = `Reading page ${n} of ${of}…`; });
    bytes = null;
    scanRun = run;
    const report = showScan();
    status.textContent = `✓ Read ${report.pages} pages: ${report.hitRate.text} covers on the fast path.`;
  } catch (e) {
    $('scanResult').dataset.state = 'error';
    status.textContent = `✕ That file could not be read as a PDF (${e.name}: ${e.message}). Nothing was kept.`;
  } finally {
    scanBusy = false;
    $('scanFile').disabled = false;
    $('scanFile').value = '';
  }
}

$('scanFile').addEventListener('change', (e) => readScanFile(e.target.files && e.target.files[0]));
$('scanTaskManager').addEventListener('input', () => { if (scanRun) showScan(); });

/* The drop target, as the Settings dialog's (shell.js): only file drags are handled, a drop anywhere
   but the target is refused rather than letting the browser open the PDF in place of this page, and
   more than one file is refused rather than guessed at. */
const carriesFiles = (e) => !!(e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files'));
const inDrop = (e) => (e.target instanceof Element ? e.target.closest('#scanDrop') : null);
const setDropActive = (on) => $('scanDrop').classList.toggle('active', !!on);
document.addEventListener('dragover', (e) => {
  if (!carriesFiles(e)) return;
  e.preventDefault();
  const zone = inDrop(e);
  e.dataTransfer.dropEffect = zone && !scanBusy ? 'copy' : 'none';
  setDropActive(!!zone && !scanBusy);
});
document.addEventListener('dragleave', (e) => {
  const zone = inDrop(e);
  if (zone && !(e.relatedTarget instanceof Node && zone.contains(e.relatedTarget))) setDropActive(false);
});
document.addEventListener('drop', (e) => {
  if (!carriesFiles(e)) return;
  e.preventDefault();
  setDropActive(false);
  if (!inDrop(e) || scanBusy) return;
  const files = Array.from(e.dataTransfer.files || []);
  if (files.length !== 1) { $('scanStatus').textContent = `✕ ${files.length} files were dropped. Drop the one scanned PDF.`; return; }
  readScanFile(files[0]);
});

/* ── the two checks ── */

const allNames = CLASS_30.flatMap((s) => [s.first, s.last, `${s.first} ${s.last}`]);
const namesIn = (text) => allNames.filter((n) => text.includes(n));

/* A made-up scan of `src`: each entry of `plan` is a 0-based page of src, or 'ruled' for a sheet of
   lined paper; `scribble` lists the src pages whose code is inked over. Rasterised at 300 dpi, as JPEG
   pages of US Letter, as a copier saves them. */
async function synthScan(libs, src, plan, scribble) {
  const W = 8.5 * DPI, H = 11 * DPI;
  const flat = new OffscreenCanvas(W, H), paper = new OffscreenCanvas(W, H);
  const fctx = flat.getContext('2d'), pctx = paper.getContext('2d');
  const task = libs.pdfjs.getDocument({ data: src.slice() });
  const pdf = await task.promise;
  const out = await libs.PDFLib.PDFDocument.create({ updateMetadata: false });
  try {
    for (const entry of plan) {
      fctx.setTransform(1, 0, 0, 1, 0, 0);
      fctx.fillStyle = '#ffffff'; fctx.fillRect(0, 0, W, H);
      if (entry === 'ruled') {
        fctx.strokeStyle = '#9db7d9'; fctx.lineWidth = 3;
        for (let y = 1.5 * DPI; y < H - 0.5 * DPI; y += 0.28 * DPI) { fctx.beginPath(); fctx.moveTo(0, y); fctx.lineTo(W, y); fctx.stroke(); }
      } else {
        const page = await pdf.getPage(entry + 1);
        try {
          await page.render({ canvasContext: fctx, viewport: page.getViewport({ scale: DPI / 72 }) }).promise;
        } finally {
          page.cleanup();
        }
        if (scribble.includes(entry)) {           // a pen worked hard over the code
          fctx.strokeStyle = '#111111'; fctx.lineWidth = 22;
          for (let k = 0; k < 9; k++) {
            fctx.beginPath(); fctx.moveTo(7.25 * DPI, (0.32 + k * 0.09) * DPI); fctx.lineTo(8.15 * DPI, (0.36 + k * 0.09) * DPI); fctx.stroke();
          }
        }
      }
      /* A pen stroke across the body, clear of the code. */
      fctx.strokeStyle = '#1f3fa6'; fctx.lineWidth = 6;
      fctx.beginPath(); fctx.moveTo(0.8 * DPI, 3 * DPI); fctx.bezierCurveTo(3 * DPI, 2 * DPI, 5 * DPI, 6 * DPI, 7.6 * DPI, 4.5 * DPI); fctx.stroke();

      /* Onto grey paper, tilted 0.4° about the centre. */
      pctx.setTransform(1, 0, 0, 1, 0, 0);
      pctx.globalCompositeOperation = 'source-over';
      pctx.fillStyle = '#efefea'; pctx.fillRect(0, 0, W, H);
      pctx.translate(W / 2, H / 2); pctx.rotate((0.4 * Math.PI) / 180); pctx.translate(-W / 2, -H / 2);
      pctx.globalCompositeOperation = 'multiply';
      pctx.drawImage(flat, 0, 0);
      const jpg = new Uint8Array(await (await paper.convertToBlob({ type: 'image/jpeg', quality: 0.8 })).arrayBuffer());
      const img = await out.embedJpg(jpg);
      out.addPage([612, 792]).drawImage(img, { x: 0, y: 0, width: 612, height: 792 });
    }
  } finally {
    await task.destroy();
  }
  return out.save();
}

const reportDetail = (r) => `${summaryLines(r).join(' ')} Per page: ${r.perPage.map((p) => `${p.page}:${p.code || p.kind || '–'}`).join(' ')}`;

CHECKS.push(
  { id: 'scan-read-class-30', label: 'Read a scan: the 2-page field-test build, as generated, reads 30 of 30 on the fast path',
    run: async (libs) => {
      const built = await classBuild(libs, 2);
      const run = await readScanPages(libs, built.bytes.slice());
      const r = scanReport({ pages: run.pages, expected: FIELD_TEST_IDS, assignmentId: ASSIGNMENT, totalMs: run.totalMs, memory: run.memory });
      const onOdd = r.perPage.every((p) => (p.page % 2 === 1 ? p.code === CLASS_30[(p.page - 1) / 2].id : p.kind === null));
      const box = document.createElement('div');
      showScanReport(r, box);
      const leaked = namesIn(box.textContent + JSON.stringify(r));
      return { ok: r.pages === 60 && r.found === 30 && r.missed.length === 0 && r.others.length === 0 && onOdd && leaked.length === 0,
        detail: `${reportDetail(r)} Names shown: ${leaked.length ? leaked.join(', ') : 'none'}.` };
    } },
  { id: 'scan-read-synthetic', label: 'Read a scan: a synthetic JPEG scan with a ruled page and one code inked over reads 2 of 3, the miss named by its id, no name shown',
    run: async (libs) => {
      const src = (await classSamples(libs)).correct;
      const scan = await synthScan(libs, src, [0, 1, 2, 3, 'ruled', 4, 5], [4]);
      const run = await readScanPages(libs, scan);
      const r = scanReport({ pages: run.pages, expected: CLASS.map((s) => s.id), assignmentId: ASSIGNMENT, totalMs: run.totalMs, memory: run.memory });
      const box = document.createElement('div');
      showScanReport(r, box);
      const leaked = namesIn(box.textContent + JSON.stringify(r));
      const codes = r.perPage.map((p) => p.code);
      const ok = r.pages === 7 && r.hitRate.text === '2 of 3' && r.missed.join() === 'P2X9HD' && r.others.length === 0 &&
        codes.join() === ['K7M3QX', null, 'J4R8TW', null, null, null, null].join() && leaked.length === 0 &&
        r.sizes.join() === '8.50 × 11.00 in';
      return { ok, detail: `${reportDetail(r)} Names shown: ${leaked.length ? leaked.join(', ') : 'none'}.` };
    } },
);

/* ── WO-4.2: reading a scan end to end, the crop first, then the deep pass ─────────────────────

   core/pdf/read-scan.js's readScan(), with the real pdf.js, on fictional scans made here with pdf-lib.
   Each page of a source PDF is redrawn onto a new page (reshape()) as a copier or a feeder would leave
   it:
     { fit: s }      shrunk to s about the page's centre, as "Fit to printable area" does
     'sideways-90'   saved sideways: a 792 × 612 pt page with /Rotate 90, the content drawn turned so the
     'sideways-270'  page shows upright, as the school copier writes its scans (field test 2026-12-16)
     'upside-down'   the page turned 180°: the code lands at x 0.40–1.20, y 9.90–10.70 in, out of the crop
     'moved-down'    the page drawn 4 in lower: the code lands at y 4.30–5.10 in, below the crop's 3.30
     'taped'         (WO-4.12) a cross of white over the code's middle, its finder squares left whole
   Every check reads through tallyLibs(), a pdf.js that counts each page's getPage(), render() (by dpi:
   300 is the crop, 200 the deep pass, 50 the page's grey levels, WO-4.4) and cleanup(), with
   OffscreenCanvas counted while it runs, so the detail names which pages each pass read and how many
   canvases the scan made. Since WO-4.4 every scan makes one canvas more, for the grey levels, and every
   page is drawn once at 50 dpi, on the crop pass, before it is cleaned up.

     read-scan-fit-92, -fit-90    the class of three, every page shrunk: 3 covers on the crop, no deep read
     read-scan-sideways-90, -270  the class of three, every page saved sideways: 3 covers on the crop
     read-scan-synthetic-fit-sideways  WO-4.1's synthetic JPEG scan (grey paper, 0.4° tilt), every page
                                  then shrunk to 92 % and saved sideways: 3 covers on the crop
     read-scan-deep               Joy's cover upside down and Łukasz's moved down, 3 expected: the crop
                                  finds 1, the deep pass reads only the five pages with nothing, and
                                  finds both, marked deep
     read-scan-make-up            a make-up scan, Joy's copy upside down then Nguyễn's, 5 expected: the
                                  deep pass reads only the three pages with no code, and finds Joy
     read-scan-seen               (WO-4.12) Joy's cover (page 3) taped over, 3 expected: it comes back seen,
                                  text null; with 2 expected the crop meets it and nothing is seen
     read-scan-class-30-memory    the 60-page field-test build, 31 expected, so the deep pass runs on all
                                  30 pages without a code: 3 canvases made (crop, grey levels, deep),
                                  every page cleaned up after each read
     blank-labels-class-30        (WO-4.4) the 2-page and the 1-page field-test builds, 30 expected: on
                                  the 2-page build every back (the prompt's page 2, two printed lines)
                                  looks blank and no cover does; on the 1-page build every padding blank
                                  does and no cover does; the sections are the same 30 with labels on
                                  or off, every page in one */

async function reshape(PDFLib, bytes, plan) {
  const src = await PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
  const out = await PDFLib.PDFDocument.create({ updateMetadata: false });
  const embedded = await out.embedPages(src.getPages());
  const { degrees } = PDFLib;
  for (const { from, how } of plan) {
    const e = embedded[from];
    if (how === 'sideways-90' || how === 'sideways-270') {
      const page = out.addPage([792, 612]);
      if (how === 'sideways-90') { page.setRotation(degrees(90)); page.drawPage(e, { x: 792, y: 0, rotate: degrees(90) }); }
      else { page.setRotation(degrees(270)); page.drawPage(e, { x: 0, y: 612, rotate: degrees(-90) }); }
      continue;
    }
    const page = out.addPage([612, 792]);
    if (how === 'upside-down') page.drawPage(e, { x: 612, y: 792, rotate: degrees(180) });
    else if (how === 'moved-down') page.drawPage(e, { x: 0, y: -4 * 72 });
    else if (how === 'taped') {
      /* WO-4.12: a cross of tape over the code, rows and columns 9–19 of its 29 modules whited out, the
         three finder squares in the corners left whole. The symbol is x 7.30–8.10, y 0.30–1.10 in. */
      page.drawPage(e);
      const m = 57.6 / 29, left = 7.30 * 72, top = 792 - 0.30 * 72, white = PDFLib.rgb(1, 1, 1);
      page.drawRectangle({ x: left, y: top - 20 * m, width: 57.6, height: 11 * m, color: white });
      page.drawRectangle({ x: left + 9 * m, y: top - 57.6, width: 11 * m, height: 57.6, color: white });
    }
    else if (how && how.fit) page.drawPage(e, { x: 306 * (1 - how.fit), y: 396 * (1 - how.fit), xScale: how.fit, yScale: how.fit });
    else page.drawPage(e);
  }
  return out.save();
}
const every = (n, how) => Array.from({ length: n }, (_, from) => ({ from, how }));

/* libs whose pdf.js counts, per page, getPage(), render() by dpi and cleanup(). */
function tallyLibs(libs, tally) {
  return {
    ...libs,
    pdfjs: {
      getDocument: (args) => {
        const task = libs.pdfjs.getDocument(args);
        return {
          promise: task.promise.then((pdf) => ({
            numPages: pdf.numPages,
            getPage: async (n) => {
              const page = await pdf.getPage(n);
              const t = tally[n] || (tally[n] = { got: 0, renders: [], cleaned: 0 });
              t.got++;
              return {
                get view() { return page.view; },
                get rotate() { return page.rotate; },
                getViewport: (o) => page.getViewport(o),
                render: (o) => { t.renders.push(Math.round(o.viewport.scale * 72)); return page.render(o); },
                cleanup: () => { t.cleaned++; return page.cleanup(); },
              };
            },
          })),
          destroy: () => task.destroy(),
        };
      },
    },
  };
}

/* readScan() through tallyLibs(), with every OffscreenCanvas made while it runs counted. */
async function tallyRead(libs, bytes, expected) {
  const Real = self.OffscreenCanvas;
  let made = 0;
  self.OffscreenCanvas = class extends Real { constructor(w, h) { super(w, h); made++; } };
  const tally = {};
  const t0 = performance.now();
  try {
    const results = await readScan(tallyLibs(libs, tally), bytes, undefined, { expected });
    const pages = results.map((r) => r.page);
    const deepRead = pages.filter((n) => tally[n].renders.includes(200));
    /* Each time a page is got, it is read once (the crop, or the deep pass) and cleaned up once; and it
       is drawn at BLANK_DPI exactly once in all, on the crop pass (WO-4.4). */
    const cleanAfterEach = pages.every((n) => tally[n].cleaned === tally[n].got &&
      tally[n].renders.filter((d) => d !== BLANK_DPI).length === tally[n].got &&
      tally[n].renders.filter((d) => d === BLANK_DPI).length === 1);
    return { results, made, deepRead, cleanAfterEach, ms: Math.round(performance.now() - t0) };
  } finally {
    self.OffscreenCanvas = Real;
  }
}

const pathsOf = (results) => results.map((r) => r.path).join(' ');
const codeOf = (text) => {
  if (text === null) return null;
  const p = readPayload(text);
  return p.kind === 'ours' ? p.studentId : p.kind;
};
const readDetail = (t) => `paths ${t.results.map((r) => `${r.page}:${r.path}${r.text ? `(${codeOf(r.text)})` : ''}`).join(' ')}; ` +
  `deep-read pages [${t.deepRead.join(', ')}]; ${t.made} canvas(es) made; every page cleaned up after each read: ${t.cleanAfterEach}; ${t.results.length} pages in ${t.ms} ms`;

/* The class of three, every page as `how`, read with 3 expected: each cover on the crop, nothing deep. */
function cropCheck(how) {
  return async (libs) => {
    const src = (await classSamples(libs)).correct;
    const bytes = await reshape(libs.PDFLib, src, every(6, how));
    const t = await tallyRead(libs, bytes, 3);
    const codes = t.results.map((r) => codeOf(r.text));
    const ok = pathsOf(t.results) === 'crop none crop none crop none' && codes.join() === ['K7M3QX', null, 'J4R8TW', null, 'P2X9HD', null].join() &&
      t.deepRead.length === 0 && t.made === 2 && t.cleanAfterEach;
    return { ok, detail: readDetail(t) };
  };
}

CHECKS.push(
  { id: 'read-scan-fit-92', label: 'Read a scan: every page shrunk to 92 % about its centre (Fit to printable area) is read on the crop path',
    run: cropCheck({ fit: 0.92 }) },
  { id: 'read-scan-fit-90', label: 'Read a scan: every page shrunk to 90 %, as margin, is read on the crop path',
    run: cropCheck({ fit: 0.90 }) },
  { id: 'read-scan-sideways-90', label: 'Read a scan: every page saved sideways, 11 × 8.5 in with /Rotate 90, is read on the crop path',
    run: cropCheck('sideways-90') },
  { id: 'read-scan-sideways-270', label: 'Read a scan: every page saved sideways, 11 × 8.5 in with /Rotate 270, is read on the crop path',
    run: cropCheck('sideways-270') },
  { id: 'read-scan-synthetic-fit-sideways', label: 'Read a scan: a synthetic JPEG scan, every page shrunk to 92 % and saved sideways, reads 3 of 3 on the crop path',
    run: async (libs) => {
      const src = (await classSamples(libs)).correct;
      const jpeg = await synthScan(libs, src, [0, 1, 2, 3, 4, 5], []);
      const fit = await reshape(libs.PDFLib, jpeg, every(6, { fit: 0.92 }));
      const bytes = await reshape(libs.PDFLib, fit, every(6, 'sideways-90'));
      const t = await tallyRead(libs, bytes, 3);
      const ok = pathsOf(t.results) === 'crop none crop none crop none' && t.deepRead.length === 0 && t.cleanAfterEach;
      return { ok, detail: readDetail(t) };
    } },
  { id: 'read-scan-deep', label: 'Read a scan: one cover upside down and one moved out of the window; the deep pass reads only the pages with nothing, and finds both',
    run: async (libs) => {
      const src = (await classSamples(libs)).correct;
      const bytes = await reshape(libs.PDFLib, src, [
        { from: 0 }, { from: 1 }, { from: 2, how: 'upside-down' }, { from: 3 }, { from: 4, how: 'moved-down' }, { from: 5 },
      ]);
      const t = await tallyRead(libs, bytes, 3);
      const codes = t.results.map((r) => codeOf(r.text));
      const ok = pathsOf(t.results) === 'crop none deep none deep none' && codes.join() === ['K7M3QX', null, 'J4R8TW', null, 'P2X9HD', null].join() &&
        t.deepRead.join() === '2,3,4,5,6' && t.made === 3 && t.cleanAfterEach;
      return { ok, detail: readDetail(t) };
    } },
  { id: 'read-scan-make-up', label: 'Read a scan: a make-up scan of 2 covers, 5 expected, deep-reads only its pages with no code and finds every cover',
    run: async (libs) => {
      const src = (await classSamples(libs)).correct;
      const bytes = await reshape(libs.PDFLib, src, [{ from: 2, how: 'upside-down' }, { from: 3 }, { from: 0 }, { from: 1 }]);
      const t = await tallyRead(libs, bytes, 5);
      const ok = pathsOf(t.results) === 'deep none crop none' && t.deepRead.join() === '1,2,4' &&
        coversFound(t.results.map((r) => r.text)) === 2 && codeOf(t.results[0].text) === 'J4R8TW' && t.made === 3 && t.cleanAfterEach;
      return { ok, detail: readDetail(t) };
    } },
  { id: 'read-scan-seen', label: 'Read a scan: a cover whose code is taped over, its finder squares whole, is seen on the deep pass and only there',
    run: async (libs) => {
      const src = (await classSamples(libs)).correct;
      const bytes = await reshape(libs.PDFLib, src, [
        { from: 0 }, { from: 1 }, { from: 2, how: 'taped' }, { from: 3 }, { from: 4 }, { from: 5 },
      ]);
      const short = await tallyRead(libs, bytes.slice(), 3);
      const met = await tallyRead(libs, bytes.slice(), 2);
      const ok = pathsOf(short.results) === 'crop none seen none crop none' && short.results[2].text === null &&
        short.deepRead.join() === '2,3,4,6' && short.made === 3 && short.cleanAfterEach &&
        pathsOf(met.results) === 'crop none none none crop none' && met.deepRead.length === 0;
      return { ok, detail: `3 expected: ${readDetail(short)} | 2 expected (met by the crop): ${readDetail(met)}` };
    } },
  { id: 'read-scan-class-30-memory', label: 'Read a scan: the 60-page field-test build, one cover short, makes one crop canvas, one grey-level canvas and one deep canvas and cleans up every page',
    run: async (libs) => {
      const built = await classBuild(libs, 2);
      const t = await tallyRead(libs, built.bytes.slice(), CLASS_30.length + 1);
      const crop = t.results.filter((r) => r.path === 'crop').length;
      const ok = t.results.length === 60 && crop === 30 && t.deepRead.length === 30 && t.deepRead.every((n) => n % 2 === 0) &&
        t.made === 3 && t.cleanAfterEach;
      return { ok, detail: `crop ${crop}, deep ${t.results.filter((r) => r.path === 'deep').length}, none ${t.results.filter((r) => r.path === 'none').length}; ` +
        `deep-read ${t.deepRead.length} pages, all even: ${t.deepRead.every((n) => n % 2 === 0)}; ${t.made} canvas(es) made; every page cleaned up after each read: ${t.cleanAfterEach}; ${t.results.length} pages in ${t.ms} ms` };
    } },
);

/* WO-4.4: the labels on a build of 30, as generated. `want(i)` is whether page i + 1 should look blank. */
const pct = (f) => `${(f * 100).toFixed(2)} %`;
function blankCheck(n, want) {
  return async (libs) => {
    const built = await classBuild(libs, n);
    const t = await tallyRead(libs, built.bytes.slice(), CLASS_30.length);
    const blank = t.results.map((r) => looksBlank(r.histogram));
    const ink = t.results.map((r) => inkFraction(r.histogram));
    const wrong = blank.map((b, i) => (b === want(i) ? null : i + 1)).filter((x) => x !== null);
    const sections = splitPages(t.results.map((r) => (r.path === 'seen' ? { seen: true } : r.text)));
    const on = labelBlanks(sections, blank), off = labelBlanks(sections, null);
    const lengths = (list) => list.map((s) => s.perPage.length).join();
    const same = lengths(on) === lengths(off) && on.every((s, i) => s.from === off[i].from && s.to === off[i].to);
    const total = on.reduce((sum, s) => sum + s.perPage.length, 0);
    const range = (list) => (list.length ? `${pct(Math.min(...list))}–${pct(Math.max(...list))}` : 'none');
    const ok = wrong.length === 0 && sections.length === 30 && same && total === t.results.length && t.cleanAfterEach && t.made === 2;
    return { ok,
      detail: `${t.results.length} pages; looks blank: ${blank.filter(Boolean).length}; mislabelled pages [${wrong.join(', ')}]; ` +
        `ink below grey 192 on the pages that should look blank ${range(ink.filter((_, i) => want(i)))}, on the rest ${range(ink.filter((_, i) => !want(i)))}; ` +
        `${sections.length} sections, ${total} pages in them, the same with labels on and off: ${same}; ` +
        `each page drawn once at ${BLANK_DPI} dpi and cleaned up: ${t.cleanAfterEach}; ${t.made} canvas(es) made; ${t.ms} ms` };
  };
}

CHECKS.push(
  { id: 'blank-labels-class-30', label: 'Blanks labelled: on the 2-page field-test build every back looks blank and no cover does; on the 1-page build every padding blank does',
    run: async (libs) => {
      const two = await blankCheck(2, (i) => i % 2 === 1)(libs);
      const one = await blankCheck(1, (i) => i % 2 === 1)(libs);
      return { ok: two.ok && one.ok, detail: `2-page: ${two.detail} | 1-page: ${one.detail}` };
    } },
);

/* ── WO-4.8: the name block of a cover seen but not read ──────────────────────────────────────

   The class of three, Joy's cover (page 3) taped over as read-scan-seen does it, then every page shrunk to
   92 % about its centre, as Fit to printable area prints it. Read with 3 expected: page 3 comes back seen.
   Its name block is cut out by core/pdf/name-crop.js cropNameBlocks() with the real pdf.js, and the crop's
   ink is measured: the three lines of the block (name, class, id) are three bands of ink separated by
   paper, and no ink touches the crop's edge, so nothing of the block was cut off. The crop is shown under
   the check, as the review shows it. */

/* The crop's ink: dark rows grouped into bands, and whether any ink touches an edge. Text is dark (the
   name, #000) or grey (#6b7a8d): any channel under 200 is ink. */
function cropInk(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const rows = new Array(height).fill(0);
  let edge = false;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const k = (y * width + x) * 4;
    if (data[k] < 200 || data[k + 1] < 200 || data[k + 2] < 200) {
      rows[y]++;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) edge = true;
    }
  }
  const bands = [];
  let start = -1;
  rows.forEach((n, y) => {
    if (n && start < 0) start = y;
    if (!n && start >= 0) { bands.push([start, y - 1]); start = -1; }
  });
  if (start >= 0) bands.push([start, height - 1]);
  return { bands, edge };
}

CHECKS.push(
  { id: 'name-crop-fit-92', label: 'Name crop: a cover seen but not read, printed at 92 % (Fit to printable area), shows its whole name block: name, class and id, nothing cut off',
    run: async (libs) => {
      const src = (await classSamples(libs)).correct;
      const taped = await reshape(libs.PDFLib, src, [{ from: 0 }, { from: 1 }, { from: 2, how: 'taped' }, { from: 3 }, { from: 4 }, { from: 5 }]);
      const bytes = await reshape(libs.PDFLib, taped, every(6, { fit: 0.92 }));
      const results = await readScan(libs, bytes.slice(), undefined, { expected: 3 });
      const seen = results.filter((r) => r.path === 'seen').map((r) => r.page);
      const shown = [];
      await cropNameBlocks(libs, bytes, seen, undefined, ({ page, canvas }) => {
        const copy = document.createElement('canvas');
        copy.width = canvas.width; copy.height = canvas.height;
        copy.getContext('2d').drawImage(canvas, 0, 0);
        shown.push({ page, canvas: copy, ...cropInk(copy) });
      });
      const c = shown[0];
      const inches = (px) => (px / NAME_CROP_DPI + NAME_CROP.top).toFixed(2);
      const ok = seen.join() === '3' && shown.length === 1 && c.bands.length === 3 && !c.edge;
      const where = document.getElementById('nameCropShown');
      if (where && c) { where.textContent = ''; where.append(c.canvas); }
      return { ok, detail: `seen pages [${seen.join(', ')}]; crop ${c ? c.canvas.width + ' × ' + c.canvas.height : '–'} px at ${NAME_CROP_DPI} dpi, ` +
        `x ${NAME_CROP.left}–${NAME_CROP.right}, y ${NAME_CROP.top}–${NAME_CROP.bottom} in; ` +
        `bands of ink ${c ? c.bands.map(([a, b]) => `y ${inches(a)}–${inches(b + 1)} in`).join(', ') : '–'} (want 3: name, class, id); ` +
        `ink at the crop's edge: ${c ? c.edge : '–'}. The crop is shown below the checks.` };
    } },
);

/* ── the end-to-end panel ── */

let readCanvas = null;       // the crop canvas the panel hands every run; readScan() makes the deep one
let readBusy = false;

/* What the panel shows and the JSON says: counts by path, codes by page, never a name. Since WO-4.4,
   each page's ink (the share of it darker than grey 192, blank.js) and whether it looks blank, and the
   count of pages that do. A label only: every page is listed and counted, blank or not. */
function endToEnd(results, expected, deepRan, ms) {
  const counts = { crop: 0, deep: 0, seen: 0, none: 0 };
  for (const r of results) counts[r.path]++;
  const perPage = results.map((r) => ({ page: r.page, path: r.path, code: codeOf(r.text),
    ink: +(inkFraction(r.histogram) * 100).toFixed(3), blank: looksBlank(r.histogram) }));
  return {
    pages: results.length, expected, covers: coversFound(results.map((r) => r.text)), deepRan, counts, ms,
    blank: perPage.filter((p) => p.blank).length,
    perPage,
  };
}

function showEndToEnd(report) {
  const { deepRan } = report;
  const box = $('readReport');
  box.textContent = '';
  const { counts } = report;
  const line = (text) => { const p = document.createElement('p'); p.className = 'scan-line'; p.textContent = text; box.append(p); };
  line(`${report.pages} pages · ${report.covers} cover${report.covers === 1 ? '' : 's'} found of ${report.expected} expected · ${(report.ms / 1000).toFixed(1)} s`);
  line(`Read on the crop: ${counts.crop} · on the deep pass: ${counts.deep} · seen, not read: ${counts.seen} · nothing on any path: ${counts.none}`);
  line(deepRan ? 'The crop found fewer covers than expected, so the deep pass read every page it found nothing on.' : 'The crop found every cover expected, so the deep pass did not run.');
  line(`Labelled blank: ${report.blank} of ${report.pages} pages (ink under 0.5 % of the page). Every page is kept; a blank is only labelled.`);
  const list = document.createElement('div'); list.className = 'scan-pages';
  for (const p of report.perPage) {
    const r = document.createElement('div'); r.className = 'row';
    r.dataset.page = String(p.page); r.dataset.path = p.path; r.dataset.blank = String(p.blank);
    const main = document.createElement('div'); main.className = 'row-main';
    const n = document.createElement('div'); n.className = 'row-name';
    n.textContent = `Page ${p.page}${p.code ? ` · ${p.code}` : ''}`;
    const sub = document.createElement('div'); sub.className = 'row-sub';
    sub.textContent = `ink ${p.ink.toFixed(2)} %`;
    main.append(n, sub);
    const b = document.createElement('span');
    b.className = `badge ${p.path === 'none' ? 'badge-neutral' : p.path === 'seen' ? 'badge-warn' : 'badge-ok'}`;
    b.textContent = p.path === 'none' ? 'no code' : p.path === 'seen' ? '⚠ seen, not read' : `✓ ${p.path}`;
    r.append(main);
    if (p.blank) {
      const k = document.createElement('span'); k.className = 'badge badge-neutral'; k.textContent = 'blank';
      r.append(k);
    }
    r.append(b);
    list.append(r);
  }
  box.append(list);
}

async function readEndToEnd(file) {
  if (readBusy || !file) return;
  const status = $('readStatus');
  const out = $('readResult');
  const expected = Number($('readExpected').value);
  if (!Number.isInteger(expected) || expected < 0) {
    status.textContent = '✕ Covers expected must be a whole number, 0 or more.';
    $('readFile').value = '';
    return;
  }
  readBusy = true;
  $('readFile').disabled = true;
  out.dataset.state = 'reading';
  out.classList.add('hidden');
  $('readReport').textContent = '';
  try {
    status.textContent = 'Loading the libraries…';
    const libs = await loadPdfLibs();
    if (!readCanvas) readCanvas = new OffscreenCanvas(1, 1);
    status.textContent = `Opening the file (${mb(file.size)})…`;
    let bytes = new Uint8Array(await file.arrayBuffer());
    let deepRan = false;
    const t0 = performance.now();
    const results = await readScan(libs, bytes, readCanvas, {
      expected,
      onProgress: ({ pass, page, n, of }) => {
        if (pass === 'deep') deepRan = true;
        status.textContent = pass === 'crop' ? `The crop: page ${n} of ${of}…` : `The deep pass: page ${page}, ${n} of ${of}…`;
      },
    });
    bytes = null;
    const report = endToEnd(results, expected, deepRan, Math.round(performance.now() - t0));
    showEndToEnd(report);
    out.textContent = JSON.stringify(report, null, 2);
    out.classList.remove('hidden');
    out.dataset.state = 'done';
    status.textContent = `✓ Read ${report.pages} pages: ${report.covers} of ${report.expected} covers (crop ${report.counts.crop}, deep ${report.counts.deep}), ${report.counts.seen} seen, not read; ${report.blank} labelled blank.`;
  } catch (e) {
    out.dataset.state = 'error';
    status.textContent = `✕ That file could not be read as a PDF (${e.name}: ${e.message}). Nothing was kept.`;
  } finally {
    readBusy = false;
    $('readFile').disabled = false;
    $('readFile').value = '';
  }
}

$('readFile').addEventListener('change', (e) => readEndToEnd(e.target.files && e.target.files[0]));

/* ── WO-3.10: the stamp areas of page 1, before stamping ───────────────────────────────────────

   Three fictional prompts, made here with pdf-lib from WO-3.3's two-page sample (samplePrompt()):
     clean         as it is: the body from 1.75 in down, nothing in the top 1.5 in
     name line     plus a "Name: ________  Date: ______" line at the top left, 0.55 in down, as an older
                   prompt has in its header
     corner image  plus a picture (a grey square with a dark frame, drawn here) at x 7.25–8.05, y 0.30–
                   1.00 in: a logo in the top-right corner
   Each goes through core/pdf/stamp-areas.js checkStampAreas() as the Print screen's export does, and its
   answer through shell/print-stamp-areas.js, so the detail gives the verdict the screen acts on and the
   words its callout says: none for the clean one; warn, printing allowed, for the name line; block,
   naming the top-right corner, for the image. The corner image's band is rendered into canvas#areasRender
   for a person to see. A fourth check, stamp-areas-page-1-only, runs it on a three-page prompt whose page
   1 is clean and whose pages 2 and 3 hold the name line and the image, through a pdf.js that counts
   every getPage() and render(). */

async function withNameLine(PDFLib, bytes, index = 0) {
  const doc = await PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
  const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  doc.getPage(index).drawText('Name: ______________________   Date: ____________', { x: 0.75 * 72, y: 792 - 0.55 * 72 - 11, size: 11, font });
  return doc.save();
}

/* A fictional logo: a grey square, a dark frame, as PNG bytes. */
async function logoPng() {
  const c = new OffscreenCanvas(160, 140);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9aa5b1'; ctx.fillRect(0, 0, 160, 140);
  ctx.strokeStyle = '#2c3e50'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, 152, 132);
  return new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer());
}

async function withCornerImage(PDFLib, bytes, index = 0) {
  const doc = await PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
  const png = await doc.embedPng(await logoPng());
  doc.getPage(index).drawImage(png, { x: 7.25 * 72, y: 792 - 1.00 * 72, width: 0.80 * 72, height: 0.70 * 72 });
  return doc.save();
}

const fmtBox = (b) => (b ? `x ${b.left}–${b.right}, y ${b.top}–${b.bottom} in` : 'nothing');
const areaDetail = (a) => `name block ${a.nameBlock.clear ? 'clear' : `NOT clear (${a.nameBlock.pixels} px, ${fmtBox(a.nameBlock.box)})`}; ` +
  `footprint ${a.footprint.clear ? 'clear' : `NOT clear (${a.footprint.pixels} px, ${fmtBox(a.footprint.box)})`}`;
const screenSays = (a) => {
  const verdict = stampAreasVerdict(a);
  const danger = footprintWords(a), caution = nameBlockWords(a);
  return `verdict ${verdict} (printing ${verdict === 'block' ? 'BLOCKED' : 'allowed'}); ` +
    `danger callout: ${danger ? `“${danger}”` : 'none'}; caution callout: ${caution ? `“${caution}”` : 'none'}`;
};

function areasCheck(make, want, canvasId) {
  return async (libs) => {
    const bytes = await make(libs.PDFLib, await samplePrompt(libs.PDFLib));
    const t0 = performance.now();
    const canvas = canvasId ? $(canvasId) : undefined;
    const a = await checkStampAreas(libs, bytes, canvas);
    const ms = Math.round(performance.now() - t0);
    if (canvas) { canvas.classList.remove('hidden'); canvas.dataset.dpi = String(a.dpi); }
    const verdict = stampAreasVerdict(a);
    const ok = verdict === want.verdict && a.nameBlock.clear === want.nameClear && a.footprint.clear === want.footprintClear &&
      (want.verdict !== 'block' || /top-right corner/.test(footprintWords(a)));
    return { ok, detail: `${areaDetail(a)}; problems ${JSON.stringify(stampAreaProblems(a))}; ${screenSays(a)}; page ${a.page} at ${a.dpi} dpi in ${ms} ms` };
  };
}

/* libs whose pdf.js counts every page asked for and every render, for the page-1-only check. */
function countingLibs(libs, count) {
  return {
    ...libs,
    pdfjs: {
      getDocument: (args) => {
        const task = libs.pdfjs.getDocument(args);
        return {
          promise: task.promise.then((pdf) => {
            count.numPages = pdf.numPages;
            return {
              numPages: pdf.numPages,
              getPage: async (n) => {
                count.asked.push(n);
                const page = await pdf.getPage(n);
                return {
                  getViewport: (o) => page.getViewport(o),
                  render: (o) => { count.renders.push(n); return page.render(o); },
                  cleanup: () => page.cleanup(),
                };
              },
            };
          }),
          destroy: () => task.destroy(),
        };
      },
    },
  };
}

CHECKS.push(
  { id: 'stamp-areas-clean', label: 'Stamp areas: the clean sample shows no warning',
    run: areasCheck(async (PDFLib, b) => b, { verdict: 'clear', nameClear: true, footprintClear: true }) },
  { id: 'stamp-areas-name-line', label: 'Stamp areas: the "Name:" sample warns, and printing is still allowed',
    run: areasCheck(withNameLine, { verdict: 'warn', nameClear: false, footprintClear: true }) },
  { id: 'stamp-areas-corner-image', label: 'Stamp areas: the top-right image blocks, naming the corner',
    run: areasCheck(withCornerImage, { verdict: 'block', nameClear: true, footprintClear: false }, 'areasRender') },
  { id: 'stamp-areas-page-1-only', label: 'Stamp areas: page 1 only, on a three-page prompt whose pages 2 and 3 hold a "Name:" line and the image',
    run: async (libs) => {
      let bytes = await samplePrompt(libs.PDFLib, 3);
      bytes = await withNameLine(libs.PDFLib, bytes, 1);
      bytes = await withCornerImage(libs.PDFLib, bytes, 2);
      const count = { numPages: 0, asked: [], renders: [] };
      const a = await checkStampAreas(countingLibs(libs, count), bytes);
      const ok = count.numPages === 3 && count.asked.join() === '1' && count.renders.join() === '1' && a.nameBlock.clear && a.footprint.clear;
      return { ok, detail: `the PDF has ${count.numPages} pages; getPage() asked for [${count.asked.join(', ')}]; rendered [${count.renders.join(', ')}]; ${areaDetail(a)}` };
    } },
);

/* ── running them ──────────────────────────────────────────────────────────────────────────── */

function row(label, detail, ok) {
  const r = document.createElement('div'); r.className = 'row';
  const main = document.createElement('div'); main.className = 'row-main';
  const n = document.createElement('div'); n.className = 'row-name'; n.textContent = label;
  const s = document.createElement('div'); s.className = 'row-sub'; s.textContent = detail;
  main.append(n, s);
  const b = document.createElement('span');
  b.className = `badge ${ok ? 'badge-ok' : 'badge-bad'}`;
  b.textContent = ok ? '✓ pass' : '✕ fail';
  r.append(main, b);
  return r;
}

async function runOne(check, libs) {
  try {
    const r = await check.run(libs);
    return { id: check.id, label: check.label, ok: !!(r && r.ok), detail: r ? String(r.detail || '') : 'returned nothing' };
  } catch (e) {
    return { id: check.id, label: check.label, ok: false, detail: `${e.name}: ${e.message}` };
  }
}

let first = null;          // the object the first call handed over
let loadedAfterFirst = 0;  // how many /vendor/ files the page had fetched once it had

/* The loading checks come from loadPdfLibs() itself, so they are made here, not listed in CHECKS. */
async function load() {
  const results = [];
  const before = vendorLoads();
  if (!first) {
    results.push({
      id: 'nothing-before', label: 'Nothing loaded before the first call',
      ok: before.length === 0,
      detail: before.length ? `already fetched: ${before.join(', ')}` : 'no /vendor/ file fetched by this page yet',
    });
  }
  let libs;
  try {
    libs = await loadPdfLibs();
  } catch (e) {
    results.push({ id: 'load', label: 'loadPdfLibs()', ok: false, detail: `${e.name}: ${e.message}` });
    return { libs: null, results };
  }
  const after = vendorLoads();
  if (!first) {
    first = libs;
    loadedAfterFirst = after.length;
    results.push({ id: 'load', label: 'The first call loaded the libraries', ok: after.length > 0,
      detail: `fetched ${after.length}: ${after.join(', ')}` });
    /* A second call, straight away: it must hand back the same object and fetch nothing. */
    const again = await loadPdfLibs();
    const afterAgain = vendorLoads();
    results.push({ id: 'once', label: 'A second call loads nothing again', ok: again === libs && afterAgain.length === after.length,
      detail: `same object: ${again === libs}; /vendor/ files fetched: ${after.length} then ${afterAgain.length}` });
  } else {
    results.push({ id: 'once', label: 'Asked again: nothing loaded again', ok: libs === first && after.length === loadedAfterFirst,
      detail: `same object: ${libs === first}; /vendor/ files fetched: ${loadedAfterFirst} then ${after.length}` });
  }
  return { libs, results };
}

async function runAll() {
  $('runAgain').disabled = true;
  $('result').dataset.state = 'running';
  $('runStatus').textContent = 'Running…';
  const { libs, results } = await load();
  if (libs) for (const c of CHECKS) results.push(await runOne(c, libs));
  const state = results.every((r) => r.ok) ? 'pass' : 'fail';

  const box = $('checks');
  box.textContent = '';
  for (const r of results) box.append(row(r.label, r.detail, r.ok));
  $('result').textContent = JSON.stringify({ state, checks: results.map(({ id, ok, detail }) => ({ id, ok, detail })) }, null, 2);
  $('result').dataset.state = state;
  const failed = results.filter((r) => !r.ok).length;
  $('runStatus').textContent = failed ? `✕ ${failed} of ${results.length} failed.` : `✓ All ${results.length} passed.`;
  $('runAgain').disabled = false;
}

$('runAgain').addEventListener('click', runAll);
runAll();
