/* The security policy test page (WO-1.5). See the comment in index.html for what it is for.

   pdf-lib, fontkit and jsQR arrive as globals from their classic <script> tags (docs/libraries.md
   § How the core gets them); pdf.js is imported. This is a test page, so it reads the globals itself;
   the core never will. */
import * as pdfjs from '../../vendor/pdfjs-6.5.438/pdf.min.mjs';

/* Same origin, so pdf.js starts it as a plain module worker: worker-src 'self' is enough. */
pdfjs.GlobalWorkerOptions.workerSrc = new URL('../../vendor/pdfjs-6.5.438/pdf.worker.min.mjs', import.meta.url).href;

const $ = (id) => document.getElementById(id);
const stamp = () => new Date().toTimeString().slice(0, 8);
const log = (line) => { $('log').textContent += `[${stamp()}] ${line}\n`; $('log').scrollTop = 1e9; };
const tick = (ms) => new Promise((done) => setTimeout(done, ms));

/* Every refusal since the page began: csp-watch.js collected the early ones, this keeps adding. */
const violations = window.__cspViolations || [];
document.addEventListener('securitypolicyviolation', (e) => {
  if (window.__cspViolations) return;   // csp-watch.js is already recording into the same list
  violations.push({ directive: e.effectiveDirective || e.violatedDirective, blocked: e.blockedURI });
});

/* ── 1. refused on purpose ──────────────────────────────────────────────────────────────────── */

function row(label, detail, ok, verdict) {
  const r = document.createElement('div'); r.className = 'row';
  const main = document.createElement('div'); main.className = 'row-main';
  const n = document.createElement('div'); n.className = 'row-name'; n.textContent = label;
  const s = document.createElement('div'); s.className = 'row-sub'; s.textContent = detail;
  main.append(n, s);
  const b = document.createElement('span');
  b.className = `badge ${ok ? 'badge-ok' : 'badge-bad'}`;
  b.textContent = verdict;
  r.append(main, b);
  return r;
}

function inlineProbe() {
  const hit = violations.find((v) => /^script-src/.test(v.directive) && v.blocked === 'inline');
  if (window.__cspInlineRan) {
    return { ok: false, verdict: '✕ ran', detail: 'The inline <script> ran: no policy refused it.' };
  }
  if (hit) {
    return { ok: true, verdict: `✓ refused by ${hit.directive}`, detail: 'The inline <script> at the end of this page did not run.' };
  }
  return { ok: false, verdict: '? did not run', detail: 'The inline <script> did not run, but no refusal was reported.' };
}

async function fetchProbe() {
  const url = 'https://example.com/';
  const before = violations.length;
  let sent = false;
  try {
    /* no-cors: with no policy the request goes and resolves (opaque), so "sent" cannot be mistaken
       for a CORS failure. Only the policy makes it reject. */
    await fetch(url, { mode: 'no-cors', cache: 'no-store', credentials: 'omit' });
    sent = true;
  } catch (e) { /* refused before it left: the policy, or no network */ }
  await tick(100);   // the violation event is queued, not raised inside the rejection
  const hit = violations.slice(before).find((v) => v.directive === 'connect-src' && v.blocked.indexOf('example.com') !== -1);
  if (sent) return { ok: false, verdict: '✕ sent', detail: `A request to ${url} left this page: no policy refused it.` };
  if (hit) return { ok: true, verdict: `✓ refused by ${hit.directive}`, detail: `The request to ${url} never left this page.` };
  return { ok: false, verdict: '? failed', detail: `The request to ${url} failed, but no refusal was reported (no network?).` };
}

async function runRefusals() {
  const box = $('refusals');
  const a = inlineProbe();
  const b = await fetchProbe();
  box.textContent = '';
  box.append(row('An inline script', a.detail, a.ok, a.verdict), row('A fetch to another site', b.detail, b.ok, b.verdict));
  log(`Inline script: ${a.verdict}. ${a.detail}`);
  log(`Fetch to example.com: ${b.verdict}. ${b.detail}`);
}

/* ── 2. a stamp and a decode ────────────────────────────────────────────────────────────────── */

/* A fictional payload in qr-spec.md § 1's shape, and its symbol: made with rubricPrint's app/qr.js
   (byte mode, level M; it chose version 2, 25 × 25, mask 0). The app's own writer arrives in
   core/logic/ with Phase 3, at version 3; this page only needs a code that jsQR can read. */
const QR_TEXT = 'PF1|CSPPROBE|a_csp_probe';
const QR_ROWS = [
  '1111111001100001001111111', '1000001010001101101000001', '1011101000101011101011101',
  '1011101000101111101011101', '1011101011001101001011101', '1000001001010011101000001',
  '1111111010101010101111111', '0000000000100110000000000', '1010101001101100100010010',
  '1101110111011110110001001', '1100001100101010010001101', '0111100010010100101100011',
  '1001011001010101011111011', '0010010101110111110000110', '1001101000000110001010111',
  '0100110010010101011100010', '1001111001001100111110101', '0000000010011001100011000',
  '1111111001111101101011011', '1000001000001110100010010', '1011101011011100111111100',
  '1011101000010101000001000', '1011101011100111001111001', '1000001000111100100100010',
  '1111111011101101111011111',
];
const NAME = 'Joy Adeyemi';
const PT = 72;          // points per inch
const DPI = 300;

/* qr-spec.md § 4's rectangle: 0.80 in square, its top-left 7.30 in from the left, 0.30 in down. */
async function makePdf() {
  const { PDFDocument, rgb } = window.PDFLib;
  const pdf = await PDFDocument.create({ updateMetadata: false });
  pdf.registerFontkit(window.fontkit);
  const res = await fetch('../../vendor/noto-sans-2.015/NotoSans-Regular.ttf');
  if (!res.ok) throw new Error(`the font did not load: HTTP ${res.status}`);
  const font = await pdf.embedFont(await res.arrayBuffer(), { subset: true, customName: 'PFName' });
  const page = pdf.addPage([8.5 * PT, 11 * PT]);
  page.drawText(NAME, { x: 0.75 * PT, y: 11 * PT - 0.75 * PT, size: 14, font, color: rgb(0, 0, 0) });
  const side = 0.80 * PT;
  const m = side / QR_ROWS.length;
  const left = 7.30 * PT;
  const top = 11 * PT - 0.30 * PT;
  QR_ROWS.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      if (r[x] === '1') page.drawRectangle({ x: left + x * m, y: top - (y + 1) * m, width: m, height: m, color: rgb(0, 0, 0) });
    }
  });
  return pdf.save();
}

/* Render page 1 with pdf.js (in its worker) and decode the top-right corner with jsQR. */
async function decode(bytes) {
  const task = pdfjs.getDocument({ data: bytes.slice() });
  const doc = await task.promise;
  try {
    const page = await doc.getPage(1);
    const viewport = page.getViewport({ scale: DPI / PT });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    await page.render({ canvasContext: ctx, viewport }).promise;
    const x0 = 7.0 * DPI;
    const w = canvas.width - x0;
    const h = 1.4 * DPI;
    const img = ctx.getImageData(x0, 0, w, h);
    const code = window.jsQR(img.data, w, h);
    return code ? { text: code.data, x: (x0 + code.location.topLeftCorner.x) / DPI, y: code.location.topLeftCorner.y / DPI } : null;
  } finally {
    await task.destroy();   // ends the document and its worker
  }
}

$('runStamp').addEventListener('click', async () => {
  $('runStamp').disabled = true;
  $('stampStatus').textContent = 'Working…';
  const before = violations.length;
  try {
    for (const lib of ['PDFLib', 'fontkit', 'jsQR']) {
      if (!window[lib]) throw new Error(`${lib} did not load (the console says why)`);
    }
    const t0 = performance.now();
    const bytes = await makePdf();
    log(`Stamp: ✓ pdf-lib + fontkit + Noto Sans made a ${bytes.length}-byte PDF with "${NAME}" and the test code (${Math.round(performance.now() - t0)} ms).`);
    const t1 = performance.now();
    const got = await decode(bytes);
    const ms = Math.round(performance.now() - t1);
    if (!got) {
      log(`Decode: ✕ pdf.js rendered the page but jsQR found no code (${ms} ms).`);
      $('stampStatus').textContent = '✕ No code found.';
    } else if (got.text !== QR_TEXT) {
      log(`Decode: ✕ read "${got.text}", expected "${QR_TEXT}" (${ms} ms).`);
      $('stampStatus').textContent = '✕ Wrong code read.';
    } else {
      log(`Decode: ✓ pdf.js (worker) rendered page 1 at ${DPI} dpi and jsQR read "${got.text}" at ${got.x.toFixed(2)} in, ${got.y.toFixed(2)} in (${ms} ms).`);
      $('stampStatus').textContent = '✓ Stamped and decoded.';
    }
  } catch (e) {
    log(`Stamp and decode: ✕ ${e.message}`);
    $('stampStatus').textContent = '✕ Failed: see Results.';
  }
  await tick(100);
  const refused = violations.slice(before);
  log(refused.length
    ? `Policy refusals during the run: ${refused.map((v) => `${v.directive} ${v.blocked}`).join('; ')}`
    : 'Policy refusals during the run: none.');
  $('runStamp').disabled = false;
});

$('copyLog').addEventListener('click', () => {
  const done = (ok) => { $('copyStatus').textContent = ok ? '✓ Copied.' : 'Select the text below and copy it by hand.'; };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText($('log').textContent).then(() => done(true), () => done(false));
  } else done(false);
});

log(`Origin: ${location.origin}. pdf.js ${pdfjs.version}.`);
runRefusals();
