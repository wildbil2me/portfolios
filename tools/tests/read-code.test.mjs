/* The code reader and the preflight (WO-3.4), the parts Node can check: app/core/pdf/read-code.js and
   app/core/pdf/preflight.js.

   Rendering a PDF needs pdf.js and a canvas, which Node cannot have without a native package (ARCH-10),
   so the real render is checked in a browser on /spike/pdf-check/. What is checked here is everything
   around it, with a stand-in for the pdf.js document and page and for the canvas: the crop's size and
   offset, the conversion of jsQR's corners into page inches, and preflight's judgement of each page
   (the four blocking checks, by student and page, and which pages a code is allowed on). The stand-in
   "renders" a crop by drawing qr-encode.js's modules where the page says a symbol is, at 300 dpi, so
   the decoding is the vendored jsQR's, through otsu.js, as in the browser.

   The students and ids are fictional.

   Run:  node tools/tests/read-code.test.mjs */
import assert from 'node:assert/strict';
import { readCode, cropRect, CROP, DPI } from '../../app/core/pdf/read-code.js';
import { preflight, FOOTPRINT } from '../../app/core/pdf/preflight.js';
import { encodeQr, QR_SIZE } from '../../app/core/logic/qr-encode.js';
import { buildPayload } from '../../app/core/logic/payload.js';
import { loadVendored } from './lib/vendored.mjs';

const vendored = loadVendored();

let failures = 0;
const queue = [];
const check = (label, fn) => queue.push([label, fn]);

/* ── the stand-ins ───────────────────────────────────────────────────────── */

/* A canvas: records its size, and hands back whatever the last render put in it. */
function fakeCanvas() {
  const ctx = {
    pixels: null,
    getImageData(x, y, w, h) {
      assert.equal(this.pixels.length, w * h * 4, 'getImageData asked for a size the render did not make');
      return { data: this.pixels, width: w, height: h };
    },
  };
  const canvas = { width: 300, height: 150, contexts: 0, getContext() { this.contexts++; return ctx; } };
  ctx.canvas = canvas;
  return canvas;
}

/* A pdf.js page. `symbols`: [{ text, x, y, size }] in inches from the top-left. render() draws each
   symbol's modules (white quiet zone around it, white paper) into the crop the viewport describes. */
function fakePage({ width = 612, height = 792, rotate = 0, symbols = [] } = {}) {
  const page = {
    view: [0, 0, width, height], rotate, cleaned: 0, renders: [],
    getViewport({ scale, offsetX = 0, offsetY = 0 }) {
      return { width: width * scale, height: height * scale, scale, offsetX, offsetY };
    },
    render({ canvasContext, viewport }) {
      const c = canvasContext.canvas;
      page.renders.push({ width: c.width, height: c.height, offsetX: viewport.offsetX, offsetY: viewport.offsetY });
      const px = new Uint8ClampedArray(c.width * c.height * 4).fill(255);
      const s = viewport.scale * 72;   // px per inch
      for (const sym of symbols) {
        const { modules } = encodeQr(sym.text);
        const m = (sym.size * s) / QR_SIZE;
        for (let r = 0; r < QR_SIZE; r++) for (let col = 0; col < QR_SIZE; col++) {
          if (!modules[r][col]) continue;
          const x0 = Math.round(sym.x * s + col * m + viewport.offsetX), x1 = Math.round(sym.x * s + (col + 1) * m + viewport.offsetX);
          const y0 = Math.round(sym.y * s + r * m + viewport.offsetY), y1 = Math.round(sym.y * s + (r + 1) * m + viewport.offsetY);
          for (let y = Math.max(0, y0); y < Math.min(c.height, y1); y++) for (let x = Math.max(0, x0); x < Math.min(c.width, x1); x++) {
            const k = (y * c.width + x) * 4; px[k] = px[k + 1] = px[k + 2] = 0;
          }
        }
      }
      canvasContext.pixels = px;
      return { promise: Promise.resolve() };
    },
    cleanup() { page.cleaned++; },
  };
  return page;
}

/* libs with a pdf.js whose getDocument() opens these pages, whatever the bytes. */
function fakeLibs(pages) {
  const opened = { destroyed: 0, data: null };
  const pdfjs = {
    getDocument({ data }) {
      opened.data = data;
      return {
        promise: Promise.resolve({ numPages: pages.length, getPage: async (n) => pages[n - 1] }),
        destroy: async () => { opened.destroyed++; },
      };
    },
  };
  return { libs: { ...vendored, pdfjs }, opened };
}

const payload = (s, a = 'a_k3j9x0q2mz') => buildPayload(s, a).payload;
const AT_SPEC = { x: 7.30, y: 0.30, size: 0.80 };
const copyOf = (studentId, extra = {}) => [
  fakePage({ symbols: [{ text: payload(studentId), ...AT_SPEC }], ...extra }),
  fakePage(),
];
const expected = (...ids) => ids.map((studentId) => ({ studentId, assignmentId: 'a_k3j9x0q2mz', pages: 2 }));

/* ── the crop ────────────────────────────────────────────────────────────── */

check('the crop window is qr-spec.md § 4\'s, x 0.65–1.00, y 0.00–0.30, at 300 dpi', () => {
  assert.deepEqual({ ...CROP }, { x0: 0.65, y0: 0.00, x1: 1.00, y1: 0.30 });
  assert.equal(DPI, 300);
});

check('on US Letter at 300 dpi the crop is 893 × 990 px from (1657, 0), not 891 or 991 from float noise', () => {
  assert.deepEqual(cropRect(2550, 3300), { left: 1657, top: 0, width: 893, height: 990 });
});

check('the code footprint is qr-spec.md § 4\'s, x 7.19–8.21, y 0.19–1.21 in', () => {
  assert.deepEqual({ ...FOOTPRINT }, { left: 7.19, right: 8.21, top: 0.19, bottom: 1.21 });
});

check('readCode sizes the canvas it is handed to the crop, renders the crop\'s viewport, and decodes', async () => {
  const page = fakePage({ symbols: [{ text: payload('K7M3QX'), ...AT_SPEC }] });
  const canvas = fakeCanvas();
  const read = await readCode(vendored, page, canvas);
  assert.equal(canvas.width, 893); assert.equal(canvas.height, 990);
  assert.deepEqual(page.renders, [{ width: 893, height: 990, offsetX: -1657, offsetY: -0 }]);
  assert.equal(read.text, payload('K7M3QX'));
  assert.equal(read.thresholded, true);
  for (const [k, want] of [['left', 7.30], ['right', 8.10], ['top', 0.30], ['bottom', 1.10]]) {
    assert.ok(Math.abs(read.box[k] - want) <= 0.02, `${k} ${read.box[k]} is not ${want} ± 0.02 in`);
  }
});

check('readCode reuses the canvas: a second page leaves its size alone', async () => {
  const canvas = fakeCanvas();
  await readCode(vendored, fakePage(), canvas);
  let resized = 0;
  const w = canvas.width, h = canvas.height;
  Object.defineProperty(canvas, 'width', { get: () => w, set: () => { resized++; } });
  Object.defineProperty(canvas, 'height', { get: () => h, set: () => { resized++; } });
  assert.equal(await readCode(vendored, fakePage(), canvas), null);
  assert.equal(resized, 0);
});

check('readCode returns null for a page with nothing in the crop, and for a code outside it', async () => {
  assert.equal(await readCode(vendored, fakePage(), fakeCanvas()), null);
  const low = fakePage({ symbols: [{ text: payload('K7M3QX'), x: 7.30, y: 4.0, size: 0.8 }] });
  assert.equal(await readCode(vendored, low, fakeCanvas()), null, 'a code at y 4 in is below the crop');
});

/* ── preflight's judgement ───────────────────────────────────────────────── */

check('a correct class of two passes: each copy decoded and in its rectangle, nothing failed', async () => {
  const { libs, opened } = fakeLibs([...copyOf('K7M3QX'), ...copyOf('J4R8TW')]);
  const bytes = new Uint8Array([1, 2, 3]);
  const r = await preflight(libs, bytes, expected('K7M3QX', 'J4R8TW'), fakeCanvas());
  assert.equal(r.ok, true);
  assert.deepEqual(r.failures, []);
  assert.equal(r.pages, 4);
  assert.deepEqual(r.copies.map((c) => [c.studentId, c.firstPage, c.decoded, c.inRectangle]), [['K7M3QX', 1, true, true], ['J4R8TW', 3, true, true]]);
  assert.notEqual(opened.data, bytes, 'pdf.js was handed the caller\'s own buffer');
  assert.equal(opened.destroyed, 1);
});

check('the wrong payload fails preflight_decode, naming the student and page', async () => {
  const pages = [...copyOf('K7M3QX'), fakePage({ symbols: [{ text: payload('J4R8TW', 'a_wrong00001'), ...AT_SPEC }] }), fakePage()];
  const r = await preflight(fakeLibs(pages).libs, new Uint8Array(1), expected('K7M3QX', 'J4R8TW'), fakeCanvas());
  assert.equal(r.ok, false);
  assert.deepEqual(r.failures, [{ reason: 'preflight_decode', studentId: 'J4R8TW', page: 3, expected: payload('J4R8TW'), found: payload('J4R8TW', 'a_wrong00001') }]);
});

check('nothing decoded on a copy\'s page 1 is preflight_decode with found null, and no position', async () => {
  const r = await preflight(fakeLibs([fakePage(), fakePage()]).libs, new Uint8Array(1), expected('K7M3QX'), fakeCanvas());
  assert.deepEqual(r.failures, [{ reason: 'preflight_decode', studentId: 'K7M3QX', page: 1, expected: payload('K7M3QX'), found: null }]);
  assert.equal(r.copies[0].inRectangle, null);
});

check('a symbol moved 0.3 in fails preflight_position, naming the student and page', async () => {
  const pages = [fakePage({ symbols: [{ text: payload('K7M3QX'), x: 7.0, y: 0.30, size: 0.8 }] }), fakePage()];
  const r = await preflight(fakeLibs(pages).libs, new Uint8Array(1), expected('K7M3QX'), fakeCanvas());
  assert.equal(r.failures.length, 1);
  assert.equal(r.failures[0].reason, 'preflight_position');
  assert.equal(r.failures[0].studentId, 'K7M3QX');
  assert.equal(r.failures[0].page, 1);
  assert.ok(Math.abs(r.failures[0].box.left - 7.0) <= 0.02);
  assert.equal(r.copies[0].decoded, true);
  assert.equal(r.copies[0].inRectangle, false);
});

check('a PF code on a later page fails preflight_extra_code; a code that is not ours does not', async () => {
  const pages = [...copyOf('K7M3QX'), ...copyOf('J4R8TW')];
  pages[1] = fakePage({ symbols: [{ text: 'https://example.org/not-ours', x: 6.2, y: 1.6, size: 0.8 }] });
  pages[3] = fakePage({ symbols: [{ text: payload('P2X9HD'), x: 6.2, y: 1.6, size: 0.8 }] });
  const r = await preflight(fakeLibs(pages).libs, new Uint8Array(1), expected('K7M3QX', 'J4R8TW'), fakeCanvas());
  assert.deepEqual(r.failures, [{ reason: 'preflight_extra_code', studentId: 'J4R8TW', page: 4, found: payload('P2X9HD'), kind: 'ours' }]);
});

check('a PF code this build does not know, on a later page, also blocks (kind unknown_format)', async () => {
  const pages = copyOf('K7M3QX');
  pages[1] = fakePage({ symbols: [{ text: 'PF2|K7M3QX', x: 7.30, y: 0.30, size: 0.8 }] });
  const r = await preflight(fakeLibs(pages).libs, new Uint8Array(1), expected('K7M3QX'), fakeCanvas());
  assert.deepEqual(r.failures.map((f) => [f.reason, f.page, f.kind]), [['preflight_extra_code', 2, 'unknown_format']]);
});

check('a page off US Letter, or rotated, fails not_letter, naming the student and page', async () => {
  const pages = [...copyOf('K7M3QX'), ...copyOf('J4R8TW')];
  pages[1] = fakePage({ width: 595, height: 842 });                 // A4
  pages[2] = fakePage({ rotate: 90, symbols: [{ text: payload('J4R8TW'), ...AT_SPEC }] });
  const r = await preflight(fakeLibs(pages).libs, new Uint8Array(1), expected('K7M3QX', 'J4R8TW'), fakeCanvas());
  assert.deepEqual(r.failures.map((f) => [f.reason, f.studentId, f.page]), [['not_letter', 'K7M3QX', 2], ['not_letter', 'J4R8TW', 3]]);
  assert.equal(r.failures[0].width, 595);
  assert.equal(r.failures[1].rotation, 90);
});

check('every page is cleaned up, and pdf.js destroyed, even when the copies do not add up (which throws)', async () => {
  const pages = copyOf('K7M3QX');
  const { libs, opened } = fakeLibs(pages);
  await assert.rejects(preflight(libs, new Uint8Array(1), expected('K7M3QX', 'J4R8TW'), fakeCanvas()), /2 pages .* add up to 4/);
  assert.equal(opened.destroyed, 1);
  const okPages = copyOf('K7M3QX');
  const ok = fakeLibs(okPages);
  await preflight(ok.libs, new Uint8Array(1), expected('K7M3QX'), fakeCanvas());
  assert.deepEqual(okPages.map((p) => p.cleaned), [1, 1]);
  assert.equal(ok.opened.destroyed, 1);
});

check('an empty or malformed expected list is a bug, and throws', async () => {
  const { libs } = fakeLibs(copyOf('K7M3QX'));
  await assert.rejects(preflight(libs, new Uint8Array(1), [], fakeCanvas()), TypeError);
  await assert.rejects(preflight(libs, new Uint8Array(1), [{ studentId: 'K7M3QX', assignmentId: 'a_k3j9x0q2mz', pages: 0 }], fakeCanvas()), TypeError);
});

for (const [label, fn] of queue) {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
}
if (failures) { console.log(`\n${failures} failed`); process.exitCode = 1; }
