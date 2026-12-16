/* The PDF check page (WO-3.2). See the comment in index.html for what it is for.

   The libraries come from app/shell/libs.js, exactly as the Print and File screens will get them, and
   every check is handed that one object. This page never reads PDFLib, fontkit or jsQR as a global.

   ADDING A CHECK (WO-3.3 onwards). Append to CHECKS: { id, label, run(libs) } where run returns, or
   resolves to, { ok, detail }. A check that throws is a failed check, with the error as its detail.
   Keep `id` stable: a script reads results by it. Use fictional names only. */
import { loadPdfLibs, PARTS } from '../../shell/libs.js';
import { stampCopy, SYMBOL, NAME_BLOCK } from '../../core/pdf/stamp.js';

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
