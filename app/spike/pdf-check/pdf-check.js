/* The PDF check page (WO-3.2). See the comment in index.html for what it is for.

   The libraries come from app/shell/libs.js, exactly as the Print and File screens will get them, and
   every check is handed that one object. This page never reads PDFLib, fontkit or jsQR as a global.

   ADDING A CHECK (WO-3.3 onwards). Append to CHECKS: { id, label, run(libs) } where run returns, or
   resolves to, { ok, detail }. A check that throws is a failed check, with the error as its detail.
   Keep `id` stable: a script reads results by it. Use fictional names only. */
import { loadPdfLibs, PARTS } from '../../shell/libs.js';
import { stampCopy, SYMBOL, NAME_BLOCK } from '../../core/pdf/stamp.js';
import { readCode } from '../../core/pdf/read-code.js';
import { preflight } from '../../core/pdf/preflight.js';
import { buildPayload } from '../../core/logic/payload.js';
import { encodeQr } from '../../core/logic/qr-encode.js';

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

async function samplePrompt(PDFLib) {
  const doc = await PDFLib.PDFDocument.create({ updateMetadata: false });
  const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  for (let i = 0; i < 2; i++) {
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
   student's code on pages 1, 3 and 5. Joining here is only for the check; the class PDF proper, with
   its padding, is WO-3.5's.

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

const CLASS = [
  { id: 'K7M3QX', first: 'Nguyễn Thị', last: 'Hương' },
  { id: 'J4R8TW', first: 'Joy', last: 'Adeyemi' },
  { id: 'P2X9HD', first: 'Łukasz', last: 'Żółć' },
];
const ASSIGNMENT = 'a_k3j9x0q2mz';
const WRONG_ASSIGNMENT = 'a_wrong00001';
const BROKEN = CLASS[1];                     // every broken sample breaks Joy's copy, pages 3–4
const PAGES_PER_COPY = 2;
const expectedCopies = () => CLASS.map((s) => ({ studentId: s.id, assignmentId: ASSIGNMENT, pages: PAGES_PER_COPY }));
const nameOf = (id) => { const s = CLASS.find((c) => c.id === id); return s ? `${s.first} ${s.last}` : `(no student ${id})`; };

async function stampOrThrow(libs, prompt, student, assignmentId) {
  const r = await stampCopy(libs, prompt, { student, label: 'Block B', assignmentId });
  if (!r.ok) throw new Error(`stampCopy refused ${student.id}: ${JSON.stringify(r)}`);
  return r.bytes;
}

/* The copies, in order, as PDF bytes; joined into one PDF. */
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
        correct: await joinCopies(libs.PDFLib, copies),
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
