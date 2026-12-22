/* Reading a scan (WO-4.2), the parts Node can check: app/core/pdf/read-scan.js.

   Rendering a PDF needs pdf.js and a canvas, which Node cannot have without a native package (ARCH-10),
   so real rendering is checked in a browser on /spike/pdf-check/ (the read-scan-* checks). What is
   checked here is everything around it, with a stand-in for the pdf.js document, its pages and the
   canvas, as tools/tests/read-code.test.mjs does: which pages each pass reads, when the deep pass runs,
   the path each result is marked with, how many canvases a scan makes and that every page is cleaned
   up; and (WO-4.4) that each page's grey histogram is of the whole page at BLANK_DPI, drawn once on the
   crop pass before the page is released. The stand-in "renders" by drawing qr-encode.js's modules
   where the page says a symbol is, at the viewport's scale, so the decoding is the vendored jsQR's,
   through otsu.js, as in the browser.

   The students and ids are fictional.

   Run:  node tools/tests/read-scan.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readScan, coversFound, DEEP_DPI } from '../../app/core/pdf/read-scan.js';
import { CROP, DPI } from '../../app/core/pdf/read-code.js';
import { BLANK_DPI, looksBlank, inkFraction } from '../../app/core/logic/blank.js';
import { encodeQr, QR_SIZE } from '../../app/core/logic/qr-encode.js';
import { greyHistogram } from '../../app/core/logic/otsu.js';
import { buildPayload } from '../../app/core/logic/payload.js';
import { loadVendored } from './lib/vendored.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const vendored = loadVendored();

let failures = 0;
const queue = [];
const check = (label, fn) => queue.push([label, fn]);

/* ── the stand-ins ───────────────────────────────────────────────────────── */

/* OffscreenCanvas, counted. Its context hands back whatever the last render put in it. */
let canvasesMade = 0;
class FakeCanvas {
  constructor(width, height) {
    canvasesMade++;
    this.width = width; this.height = height;
    const canvas = this;
    this.ctx = {
      canvas, pixels: null,
      getImageData(x, y, w, h) {
        assert.equal(this.pixels.length, w * h * 4, 'getImageData asked for a size the render did not make');
        return { data: this.pixels, width: w, height: h };
      },
    };
  }
  getContext() { return this.ctx; }
}
globalThis.OffscreenCanvas = FakeCanvas;

/* A pdf.js page. view is the MediaBox in points; `rotate` is its /Rotate, which pdf.js's viewport
   applies, so a 792 × 612 page turned 90° renders 612 × 792. `symbols`: [{ text, x, y, size, turned,
   erase }] in inches from the top-left of the page as it is seen (after the rotation); `turned` draws
   the symbol upside down, and `erase(r, c)` true leaves that module white (a defaced code, WO-4.12).
   `marks`: [{ x, y, w, h, grey }], rectangles in inches filled with that grey, as writing (WO-4.4).
   render() draws each one's modules into the region the viewport and canvas describe. */
function fakePage({ width = 612, height = 792, rotate = 0, symbols = [], marks = [] } = {}) {
  const sideways = rotate % 180 !== 0;
  const page = {
    view: [0, 0, width, height], rotate, cleaned: 0, renders: [],
    getViewport({ scale, offsetX = 0, offsetY = 0 }) {
      const w = (sideways ? height : width) * scale, h = (sideways ? width : height) * scale;
      return { width: w, height: h, scale, offsetX, offsetY };
    },
    render({ canvasContext, viewport }) {
      const c = canvasContext.canvas;
      page.renders.push({ dpi: Math.round(viewport.scale * 72), width: c.width, height: c.height, offsetX: viewport.offsetX, offsetY: viewport.offsetY });
      const px = new Uint8ClampedArray(c.width * c.height * 4).fill(255);
      const s = viewport.scale * 72;   // px per inch
      for (const sym of symbols) {
        const { modules } = encodeQr(sym.text);
        const m = (sym.size * s) / QR_SIZE;
        for (let r = 0; r < QR_SIZE; r++) for (let col = 0; col < QR_SIZE; col++) {
          let on = sym.turned ? modules[QR_SIZE - 1 - r][QR_SIZE - 1 - col] : modules[r][col];
          if (sym.erase && sym.erase(r, col)) on = false;
          if (!on) continue;
          const x0 = Math.round(sym.x * s + col * m + viewport.offsetX), x1 = Math.round(sym.x * s + (col + 1) * m + viewport.offsetX);
          const y0 = Math.round(sym.y * s + r * m + viewport.offsetY), y1 = Math.round(sym.y * s + (r + 1) * m + viewport.offsetY);
          for (let y = Math.max(0, y0); y < Math.min(c.height, y1); y++) for (let x = Math.max(0, x0); x < Math.min(c.width, x1); x++) {
            const k = (y * c.width + x) * 4; px[k] = px[k + 1] = px[k + 2] = 0;
          }
        }
      }
      for (const mk of marks) {
        const x0 = Math.round(mk.x * s + viewport.offsetX), x1 = Math.round((mk.x + mk.w) * s + viewport.offsetX);
        const y0 = Math.round(mk.y * s + viewport.offsetY), y1 = Math.round((mk.y + mk.h) * s + viewport.offsetY);
        for (let y = Math.max(0, y0); y < Math.min(c.height, y1); y++) for (let x = Math.max(0, x0); x < Math.min(c.width, x1); x++) {
          const k = (y * c.width + x) * 4; px[k] = px[k + 1] = px[k + 2] = mk.grey;
        }
      }
      canvasContext.pixels = px;
      return { promise: Promise.resolve() };
    },
    cleanup() { page.cleaned++; },
  };
  return page;
}

/* libs with a pdf.js whose getDocument() opens these pages, whatever the bytes, counting getPage(). */
function fakeLibs(pages, jsQR = vendored.jsQR) {
  const opened = { destroyed: 0, data: null, asked: [] };
  const pdfjs = {
    getDocument({ data }) {
      opened.data = data;
      return {
        promise: Promise.resolve({ numPages: pages.length, getPage: async (n) => { opened.asked.push(n); return pages[n - 1]; } }),
        destroy: async () => { opened.destroyed++; },
      };
    },
  };
  return { libs: { ...vendored, jsQR, pdfjs }, opened };
}

const ASSIGNMENT = 'a_k3j9x0q2mz';
const payload = (s, a = ASSIGNMENT) => buildPayload(s, a).payload;
const AT_SPEC = { x: 7.30, y: 0.30, size: 0.80 };

/* The symbol as "Fit to printable area" leaves it: the page shrunk by `s` about its centre. */
const shrunk = (s) => ({ x: 4.25 + (AT_SPEC.x - 4.25) * s, y: 5.5 + (AT_SPEC.y - 5.5) * s, size: AT_SPEC.size * s });
/* A cover fed upside down: the symbol in the bottom-left corner, turned. */
const UPSIDE_DOWN = { x: 8.5 - 8.10, y: 11 - 1.10, size: 0.80, turned: true };
/* A code moved 4 in down the page: y 4.30–5.10 in, below the crop's 3.30 in. */
const MOVED_DOWN = { x: 7.30, y: 4.30, size: 0.80 };

const cover = (id, at = AT_SPEC, extra = {}) => fakePage({ symbols: [{ text: payload(id), ...at }], ...extra });
const copy = (id, at, extra) => [cover(id, at, extra), fakePage()];
const crops = (p) => p.renders.filter((r) => r.dpi === DPI).length;
const deeps = (p) => p.renders.filter((r) => r.dpi === DEEP_DPI).length;
const paths = (results) => results.map((r) => r.path).join(' ');
const bytes = () => new Uint8Array([1, 2, 3]);
const greys = (p) => p.renders.filter((r) => r.dpi === BLANK_DPI).length;

/* readScan(), each result's histogram checked to be 256 counts of the whole page at BLANK_DPI, then
   left out, so the checks below about passes and paths compare { page, text, path } as before WO-4.4. */
async function read(...args) {
  const results = await readScan(...args);
  for (const r of results) {
    assert.ok(Array.isArray(r.histogram) && r.histogram.length === 256, `page ${r.page}: a histogram of 256 levels`);
  }
  return results.map(({ histogram, ...rest }) => rest);
}

/* ── the crop window ─────────────────────────────────────────────────────── */

check('CROP is unchanged, x 0.65–1.00, y 0.00–0.30, and is what qr-spec.md § 4 says on paper', () => {
  const spec = readFileSync(join(REPO, 'docs', 'qr-spec.md'), 'utf8');
  const row = spec.split('\n').find((l) => l.startsWith('| **Crop window**'));
  assert.ok(row, 'qr-spec.md § 4 has no Crop window row');
  const m = row.match(/x (\d\.\d\d)–(\d\.\d\d), y (\d\.\d\d)–(\d\.\d\d)/);
  assert.ok(m, `the Crop window row gives no fractions: ${row}`);
  const [x0, x1, y0, y1] = m.slice(1).map(Number);
  assert.deepEqual({ ...CROP }, { x0, y0, x1, y1 });
  assert.deepEqual({ ...CROP }, { x0: 0.65, y0: 0.00, x1: 1.00, y1: 0.30 });
  assert.ok(Object.isFrozen(CROP));
  assert.equal(DPI, 300);
  assert.equal(DEEP_DPI, 200);
});

for (const s of [0.92, 0.90]) {
  check(`a cover shrunk to ${Math.round(s * 100)} % about its centre (Fit to printable area) is read on the crop path`, async () => {
    const at = shrunk(s);
    const pages = [cover('K7M3QX', at), fakePage()];
    const r = await read(fakeLibs(pages).libs, bytes(), undefined, { expected: 1 });
    assert.deepEqual(r, [{ page: 1, text: payload('K7M3QX'), path: 'crop' }, { page: 2, text: null, path: 'none' }]);
    assert.deepEqual(pages.map(deeps), [0, 0], 'nothing was deep-read');
  });
}

check('a cover where the field test\'s codes landed (x 7.07, y 0.51 in, 0.74 in across) is read on the crop path', async () => {
  const pages = [cover('K7M3QX', { x: 7.07, y: 0.51, size: 0.74 })];
  const r = await read(fakeLibs(pages).libs, bytes(), undefined, { expected: 1 });
  assert.equal(paths(r), 'crop');
});

for (const rotate of [90, 270]) {
  check(`a page saved sideways (792 × 612 pt, /Rotate ${rotate}) is read upright on the crop path`, async () => {
    const pages = [cover('K7M3QX', AT_SPEC, { width: 792, height: 612, rotate }), fakePage({ width: 792, height: 612, rotate })];
    const r = await read(fakeLibs(pages).libs, bytes(), undefined, { expected: 1 });
    assert.equal(paths(r), 'crop none');
    assert.equal(r[0].text, payload('K7M3QX'));
    assert.deepEqual(pages[0].renders.filter((x) => x.dpi === DPI).map((x) => [x.width, x.height]), [[893, 990]], 'the crop of the upright page, 893 × 990 px');
    assert.deepEqual(pages[0].renders.filter((x) => x.dpi === BLANK_DPI).map((x) => [x.width, x.height]), [[425, 550]], 'the page whole and upright at BLANK_DPI, 425 × 550 px');
  });
}

/* ── when the deep pass runs ─────────────────────────────────────────────── */

check('expected met by the crop: no page is deep-read, every path is crop or none', async () => {
  const pages = [...copy('K7M3QX'), ...copy('J4R8TW'), ...copy('P2X9HD')];
  const { libs, opened } = fakeLibs(pages);
  const r = await read(libs, bytes(), undefined, { expected: 3 });
  assert.equal(paths(r), 'crop none crop none crop none');
  assert.deepEqual(pages.map(deeps), [0, 0, 0, 0, 0, 0]);
  assert.deepEqual(opened.asked, [1, 2, 3, 4, 5, 6], 'each page was opened once');
});

check('expected 0 never runs the deep pass, even on a scan with no code', async () => {
  const pages = [fakePage(), fakePage()];
  const r = await read(fakeLibs(pages).libs, bytes(), undefined, { expected: 0 });
  assert.equal(paths(r), 'none none');
  assert.deepEqual(pages.map(deeps), [0, 0]);
});

check('one cover short (its code moved out of the window): only the pages the crop found nothing on are deep-read', async () => {
  const pages = [...copy('K7M3QX'), ...copy('J4R8TW', MOVED_DOWN), ...copy('P2X9HD')];
  const { libs, opened } = fakeLibs(pages);
  const r = await read(libs, bytes(), undefined, { expected: 3 });
  assert.equal(paths(r), 'crop none deep none crop none');
  assert.equal(r[2].text, payload('J4R8TW'));
  assert.deepEqual(pages.map(deeps), [0, 1, 1, 1, 0, 1], 'deep-read: pages 2, 3, 4 and 6, never 1 or 5');
  assert.deepEqual(pages.map(crops), [1, 1, 1, 1, 1, 1]);
  assert.deepEqual(opened.asked, [1, 2, 3, 4, 5, 6, 2, 3, 4, 6]);
  for (const p of pages) for (const d of p.renders.filter((x) => x.dpi === DEEP_DPI)) {
    assert.deepEqual([d.width, d.height, d.offsetX, d.offsetY], [1700, 2200, 0, 0], 'the deep pass renders the whole page at 200 dpi');
  }
});

check('a cover fed upside down, and one whose code was moved outside the crop window, are found by the deep pass and marked deep', async () => {
  const pages = [...copy('K7M3QX'), ...copy('J4R8TW', UPSIDE_DOWN), ...copy('P2X9HD', MOVED_DOWN)];
  const r = await read(fakeLibs(pages).libs, bytes(), undefined, { expected: 3 });
  assert.deepEqual(r.map((x) => [x.path, x.text]), [
    ['crop', payload('K7M3QX')], ['none', null],
    ['deep', payload('J4R8TW')], ['none', null],
    ['deep', payload('P2X9HD')], ['none', null],
  ]);
});

check('a make-up scan (2 covers of 5 expected) deep-reads only its pages with no code, and finds every cover on them', async () => {
  const pages = [...copy('K7M3QX', UPSIDE_DOWN), ...copy('J4R8TW'), fakePage()];
  const r = await read(fakeLibs(pages).libs, bytes(), undefined, { expected: 5 });
  assert.equal(paths(r), 'deep none crop none none');
  assert.deepEqual(pages.map(deeps), [1, 1, 0, 1, 1], 'the crop\'s cover (page 3) is not deep-read');
  assert.equal(coversFound(r.map((x) => x.text)), 2, 'both covers found');
});

check('a page whose crop decoded a QR that is not ours found something, and is not deep-read', async () => {
  const pages = [cover('K7M3QX'), fakePage({ symbols: [{ text: 'https://example.org/not-ours', ...AT_SPEC }] }), fakePage()];
  const r = await read(fakeLibs(pages).libs, bytes(), undefined, { expected: 2 });
  assert.equal(paths(r), 'crop crop none');
  assert.deepEqual(pages.map(deeps), [0, 0, 1]);
});

check('the deep pass tries Otsu, then the raw greys, then both turned 180°, and stops at the first that decodes', async () => {
  const seen = [];
  const jsQR = (data, w, h) => { seen.push({ first: Array.from(data.slice(0, 4)), last: Array.from(data.slice(-4)), w, h }); return null; };
  /* A page that is white but for one black pixel in its top-left corner: turned, it is the last. */
  const page = fakePage();
  const render = page.render;
  page.render = (o) => { const out = render(o); const px = o.canvasContext.pixels; if (o.viewport.scale * 72 === DEEP_DPI) { px[0] = px[1] = px[2] = 0; } return out; };
  const r = await read(fakeLibs([page], jsQR).libs, bytes(), undefined, { expected: 1 });
  assert.equal(paths(r), 'none');
  const deep = seen.filter((c) => c.w === 1700);
  assert.equal(deep.length, 4, 'four tries on the deep page');
  assert.deepEqual(deep.map((c) => [c.first.slice(0, 3).join(), c.last.slice(0, 3).join()]), [
    ['0,0,0', '255,255,255'],     // Otsu
    ['0,0,0', '255,255,255'],     // the raw greys
    ['255,255,255', '0,0,0'],     // Otsu, turned
    ['255,255,255', '0,0,0'],     // the raw greys, turned
  ]);

  let calls = 0;
  const second = (data, w) => (w === 1700 && ++calls === 2 ? { data: payload('K7M3QX') } : null);
  const r2 = await read(fakeLibs([fakePage()], second).libs, bytes(), undefined, { expected: 1 });
  assert.deepEqual(r2, [{ page: 1, text: payload('K7M3QX'), path: 'deep' }]);
  assert.equal(calls, 2, 'nothing tried after the raw greys decoded');
});

/* ── a cover seen but not read (WO-4.12) ─────────────────────────────────── */

/* A defaced code: every module but the three finder squares and their separators rubbed out. */
const FINDER = (r, c) => (r < 8 && c < 8) || (r < 8 && c >= QR_SIZE - 8) || (r >= QR_SIZE - 8 && c < 8);
const DEFACED = (r, c) => !FINDER(r, c);
/* A cross of tape over the middle of the code: rows and columns 9–19 rubbed out, the corners kept. */
const TAPED = (r, c) => (r >= 9 && r <= 19) || (c >= 9 && c <= 19);
const defaced = (id, erase = DEFACED, at = AT_SPEC) => fakePage({ symbols: [{ text: payload(id), ...at, erase }] });

check('a cover whose code\'s data is defaced but whose three finder squares are intact comes back seen, with text null', async () => {
  for (const erase of [DEFACED, TAPED]) {
    const pages = [...copy('K7M3QX'), defaced('J4R8TW', erase), fakePage(), ...copy('P2X9HD')];
    const r = await read(fakeLibs(pages).libs, bytes(), undefined, { expected: 3 });
    assert.equal(paths(r), 'crop none seen none crop none');
    assert.deepEqual(r[2], { page: 3, text: null, path: 'seen' });
    assert.deepEqual(pages.map(deeps), [0, 1, 1, 1, 0, 1], 'seen on the deep pass, from the pages it already renders');
  }
});

check('a defaced cover upside down, and one shrunk by Fit to printable area, are seen; pages with no code stay none', async () => {
  const pages = [...copy('K7M3QX'), defaced('J4R8TW', TAPED, UPSIDE_DOWN), fakePage(),
    defaced('P2X9HD', TAPED, { x: 7.07, y: 0.51, size: 0.74 }), fakePage(), fakePage()];
  const r = await read(fakeLibs(pages).libs, bytes(), undefined, { expected: 3 });
  assert.equal(paths(r), 'crop none seen none seen none none');
  assert.ok(r.filter((x) => x.path === 'seen').every((x) => x.text === null));
});

check('a decoded cover keeps crop or deep beside a seen one: deep wins over seen on the same page', async () => {
  const pages = [...copy('K7M3QX'), ...copy('J4R8TW', MOVED_DOWN), defaced('P2X9HD'), fakePage()];
  const r = await read(fakeLibs(pages).libs, bytes(), undefined, { expected: 3 });
  assert.deepEqual(r.map((x) => [x.path, x.text]), [
    ['crop', payload('K7M3QX')], ['none', null],
    ['deep', payload('J4R8TW')], ['none', null],
    ['seen', null], ['none', null],
  ]);
});

check('seen is reported only by the deep pass: with expected met by the crop, a defaced cover is none', async () => {
  const pages = [...copy('K7M3QX'), defaced('J4R8TW'), fakePage(), ...copy('P2X9HD')];
  const r = await read(fakeLibs(pages).libs, bytes(), undefined, { expected: 2 });
  assert.equal(paths(r), 'crop none none none crop none');
  assert.deepEqual(pages.map(deeps), [0, 0, 0, 0, 0, 0], 'the deep pass did not run');
  const r0 = await read(fakeLibs([defaced('J4R8TW')]).libs, bytes(), undefined, { expected: 0 });
  assert.equal(paths(r0), 'none', 'expected 0: never deep-read, never seen');
});

check('seen adds no render, no canvas and no jsQR call: the deep page is looked at on the pixels it has', async () => {
  const pages = [...copy('K7M3QX'), defaced('J4R8TW')];
  let calls = 0;
  const counting = (...a) => { calls++; return vendored.jsQR(...a); };
  canvasesMade = 0;
  const r = await read(fakeLibs(pages, counting).libs, bytes(), undefined, { expected: 2 });
  assert.equal(paths(r), 'crop none seen');
  assert.deepEqual(pages.map(deeps), [0, 1, 1]);
  assert.equal(canvasesMade, 3, 'the crop, grey-level and deep canvases: seen adds none');
  assert.ok(pages.every((p) => p.cleaned === 1 + deeps(p)));
  assert.equal(calls, 1 + 2 * 2 + 2 * 4, 'one try on the crop that decoded, two on each that did not, four on each deep page; none more');
});

/* ── memory: canvases and pages ──────────────────────────────────────────── */

for (const length of [3, 50]) {
  check(`a ${length}-page scan that needs the deep pass makes one crop canvas, one grey-level canvas and one deep canvas, and cleans up every page after each read`, async () => {
    const pages = Array.from({ length }, () => fakePage({ width: 72, height: 72 }));
    const none = () => null;
    const { libs, opened } = fakeLibs(pages, none);
    canvasesMade = 0;
    const r = await read(libs, bytes(), undefined, { expected: 1 });
    assert.equal(canvasesMade, 3, 'one crop canvas, one grey-level canvas (WO-4.4) and one deep canvas');
    assert.equal(r.length, length);
    assert.ok(pages.every((p) => crops(p) === 1 && deeps(p) === 1), 'every page read once on each pass');
    assert.ok(pages.every((p) => greys(p) === 1), 'every page drawn once at BLANK_DPI, on the crop pass only');
    assert.ok(pages.every((p) => p.cleaned === 2), 'every page cleaned up after each of its two reads');
    assert.equal(opened.asked.length, 2 * length);
    assert.equal(opened.destroyed, 1);
  });
}

check('a scan whose crop meets expected makes the crop canvas and the grey-level canvas only, and the crop one is reused when the caller hands it in', async () => {
  const pages = [...copy('K7M3QX'), ...copy('J4R8TW')];
  canvasesMade = 0;
  await read(fakeLibs(pages).libs, bytes(), undefined, { expected: 2 });
  assert.equal(canvasesMade, 2, 'the crop canvas and the grey-level canvas; no deep canvas, as the deep pass did not run');
  assert.ok(pages.every((p) => p.cleaned === 1));

  const handed = new FakeCanvas(1, 1);
  const short = [...copy('K7M3QX'), fakePage()];
  canvasesMade = 0;
  await read(fakeLibs(short).libs, bytes(), handed, { expected: 2 });
  assert.equal(canvasesMade, 2, 'only the grey-level and deep canvases: the crop reads used the one handed in');
  assert.deepEqual([handed.width, handed.height], [893, 990]);
});

check('the page is cleaned up, and pdf.js destroyed, when a read throws', async () => {
  const pages = [fakePage(), fakePage()];
  pages[1].render = () => { throw new Error('a broken page'); };
  const { libs, opened } = fakeLibs(pages);
  await assert.rejects(read(libs, bytes(), undefined, { expected: 0 }), /a broken page/);
  assert.deepEqual(pages.map((p) => p.cleaned), [1, 1]);
  assert.equal(opened.destroyed, 1);
});

/* ── each page's grey levels (WO-4.4) ────────────────────────────────────── */

check('every page\'s histogram is of the whole page at BLANK_DPI, drawn once on the crop pass from the page already open, before it is cleaned up', async () => {
  const pages = [...copy('K7M3QX'), ...copy('J4R8TW', MOVED_DOWN), fakePage({ width: 792, height: 612, rotate: 90 })];
  const order = [];
  for (const p of pages) {
    const render = p.render, cleanup = p.cleanup;
    p.render = (o) => { order.push(`render ${Math.round(o.viewport.scale * 72)}`); return render(o); };
    p.cleanup = () => { order.push('cleanup'); return cleanup(); };
  }
  const { libs, opened } = fakeLibs(pages);
  const r = await readScan(libs, bytes(), undefined, { expected: 2 });
  assert.equal(paths(r), 'crop none deep none none');
  assert.deepEqual(pages.map(greys), [1, 1, 1, 1, 1], 'drawn once per page, whatever the deep pass does');
  for (const p of pages) {
    const g = p.renders.filter((x) => x.dpi === BLANK_DPI);
    assert.deepEqual(g.map((x) => [x.width, x.height, x.offsetX, x.offsetY]), [[425, 550, 0, 0]], 'the whole page, upright, 425 × 550 px');
  }
  assert.deepEqual(order.slice(0, 3), ['render 300', 'render 50', 'cleanup'], 'the crop, then the grey levels, then the page released');
  assert.deepEqual(opened.asked, [1, 2, 3, 4, 5, 2, 3, 4, 5], 'opened once on the crop pass and once on the deep pass, never again for its grey levels');
  for (const x of r) assert.equal(x.histogram.reduce((a, b) => a + b, 0), 425 * 550, `page ${x.page}: every pixel counted once`);
});

check('the histogram is what the page holds: white is blank, a sheet written on is not, and one short line is labelled blank (a label only)', async () => {
  /* Writing as pencil leaves it: grey 150, six strokes of 6.5 × 0.0625 in, about 2.6 % of the page. */
  const lines = Array.from({ length: 6 }, (_, i) => ({ x: 1, y: 2 + i * 0.4, w: 6.5, h: 0.0625, grey: 150 }));
  const pages = [fakePage(), fakePage({ marks: lines }), fakePage({ marks: [{ x: 1, y: 2, w: 1, h: 0.06, grey: 150 }] })];
  const r = await readScan(fakeLibs(pages).libs, bytes(), undefined, { expected: 0 });
  assert.deepEqual(r.map((x) => looksBlank(x.histogram)), [true, false, true]);
  assert.equal(inkFraction(r[0].histogram), 0, 'a white page has no ink');
  assert.ok(inkFraction(r[1].histogram) > 0.02, `the written page: ${inkFraction(r[1].histogram)}`);
  assert.ok(inkFraction(r[2].histogram) > 0 && inkFraction(r[2].histogram) < 0.005, `one short line: ${inkFraction(r[2].histogram)}`);
});

/* ── the call ────────────────────────────────────────────────────────────── */

check('progress is reported before each page of each pass', async () => {
  const pages = [...copy('K7M3QX'), ...copy('J4R8TW', MOVED_DOWN)];
  const seen = [];
  await read(fakeLibs(pages).libs, bytes(), undefined, { expected: 2, onProgress: (p) => seen.push(p) });
  assert.deepEqual(seen, [
    { pass: 'crop', page: 1, n: 1, of: 4 }, { pass: 'crop', page: 2, n: 2, of: 4 },
    { pass: 'crop', page: 3, n: 3, of: 4 }, { pass: 'crop', page: 4, n: 4, of: 4 },
    { pass: 'deep', page: 2, n: 1, of: 3 }, { pass: 'deep', page: 3, n: 2, of: 3 }, { pass: 'deep', page: 4, n: 3, of: 3 },
  ]);
});

/* ── the review's thumbnails (WO-4.7) ─────────────────────────────────────── */

check('onThumbnail is called once a page, on the crop pass only, with the page whole at BLANK_DPI, before the page is released, and costs no render', async () => {
  const pages = [...copy('K7M3QX'), ...copy('J4R8TW', MOVED_DOWN)];
  const calls = [];
  const before = canvasesMade;
  const r = await read(fakeLibs(pages).libs, bytes(), undefined, {
    expected: 2,
    onThumbnail({ page, canvas }) {
      const p = pages[page - 1];
      calls.push({
        page, width: canvas.width, height: canvas.height, cleaned: p.cleaned,
        lastRender: p.renders[p.renders.length - 1].dpi, renders: p.renders.length,
        ink: inkFraction(greyHistogram(canvas.getContext('2d').pixels)),
      });
    },
  });
  assert.equal(paths(r), 'crop none deep none', 'the deep pass ran, and called nothing more');
  assert.deepEqual(calls.map((c) => c.page), [1, 2, 3, 4], 'one call a page, in page order');
  for (const c of calls) {
    assert.deepEqual([c.width, c.height], [425, 550], `page ${c.page}: the whole page at BLANK_DPI`);
    assert.equal(c.lastRender, BLANK_DPI, `page ${c.page}: the canvas holds the BLANK_DPI drawing`);
    assert.equal(c.cleaned, 0, `page ${c.page}: not yet released when called`);
    assert.equal(c.renders, 2, `page ${c.page}: the crop and the BLANK_DPI drawing, nothing drawn for the thumbnail`);
  }
  assert.ok(calls[0].ink > 0, 'page 1 holds the code: the canvas is that page\'s drawing');
  assert.equal(canvasesMade - before, 3, 'crop, grey levels and deep: no canvas made for the thumbnails');
  assert.deepEqual(pages.map((p) => p.cleaned), [1, 2, 2, 2], 'every page released after each read: once on the crop pass, again on the deep pass for the three it read');
});

check('without onThumbnail the read is as it was; an error thrown in it ends the read, and the document is still destroyed', async () => {
  const { libs, opened } = fakeLibs([fakePage(), fakePage()]);
  await assert.rejects(readScan(libs, bytes(), undefined, { expected: 0, onThumbnail: () => { throw new Error('a bug'); } }), /a bug/);
  assert.equal(opened.destroyed, 1);
  const again = fakeLibs([fakePage()]);
  assert.equal(paths(await read(again.libs, bytes(), undefined, { expected: 0, onThumbnail: 'not a function' })), 'none');
});

check('pdf.js is handed a copy of the bytes, so the caller keeps its own', async () => {
  const { libs, opened } = fakeLibs([fakePage()]);
  const mine = bytes();
  await read(libs, mine, undefined, { expected: 0 });
  assert.notEqual(opened.data, mine);
  assert.deepEqual(Array.from(opened.data), [1, 2, 3]);
});

check('expected that is not a whole number of covers is the caller\'s bug, and throws a TypeError', async () => {
  const { libs } = fakeLibs([fakePage()]);
  for (const expected of [undefined, null, -1, 1.5, '3', NaN]) {
    await assert.rejects(read(libs, bytes(), undefined, { expected }), TypeError, String(expected));
  }
  await assert.rejects(read(libs, bytes(), undefined), TypeError);
});

check('coversFound counts distinct PF codes: ours, unknown_format and unreadable_payload; not a QR that is not ours, not null', () => {
  assert.equal(coversFound([]), 0);
  assert.equal(coversFound([null, null]), 0);
  assert.equal(coversFound([payload('K7M3QX'), null, payload('J4R8TW')]), 2);
  assert.equal(coversFound([payload('K7M3QX'), payload('K7M3QX')]), 1, 'the same code twice is one cover');
  assert.equal(coversFound(['https://example.org/not-ours', 'hello']), 0);
  assert.equal(coversFound(['PF2|K7M3QX', 'PF1|only-one-field']), 2);
});

for (const [label, fn] of queue) {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
}
if (failures) { console.log(`\n${failures} failed`); process.exitCode = 1; }
