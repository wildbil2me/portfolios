/* The PDF check page (WO-3.2). See the comment in index.html for what it is for.

   The libraries come from app/shell/libs.js, exactly as the Print and File screens will get them, and
   every check is handed that one object. This page never reads PDFLib, fontkit or jsQR as a global.

   ADDING A CHECK (WO-3.3 onwards). Append to CHECKS: { id, label, run(libs) } where run returns, or
   resolves to, { ok, detail }. A check that throws is a failed check, with the error as its detail.
   Keep `id` stable: a script reads results by it. Use fictional names only. */
import { loadPdfLibs, PARTS } from '../../shell/libs.js';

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
