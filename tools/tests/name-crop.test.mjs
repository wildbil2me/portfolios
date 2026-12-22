/* The name block of a cover seen but not read (WO-4.8), the parts Node can check: app/core/pdf/name-crop.js.

   Rendering needs pdf.js and a canvas, which Node cannot have (ARCH-10), so the real drawing is checked in
   a browser on /spike/pdf-check/ (name-crop-fit-92). Here a stand-in pdf.js page "renders" rectangles of
   ink given in page inches, at the viewport's scale and offset, as read-scan.test.mjs's does, so what is
   checked is the arithmetic and the handling: the rectangle cut out is the name block padded 0.3 in, held
   to the page; the whole block, name, class and id, is inside it on a cover printed at 100 %, at 92 %
   (Fit to printable area) and at 90 %; only the pages asked for are opened, one canvas serves them all,
   and every page is cleaned up and the document destroyed.

   Run:  node tools/tests/name-crop.test.mjs */
import assert from 'node:assert/strict';
import { cropNameBlocks, nameCropRect, NAME_CROP, NAME_CROP_DPI, NAME_CROP_PAD } from '../../app/core/pdf/name-crop.js';
import { NAME_BLOCK } from '../../app/core/pdf/stamp.js';

let failures = 0;
const queue = [];
const check = (label, fn) => queue.push([label, fn]);

let canvasesMade = 0;
class FakeCanvas {
  constructor(width, height) {
    canvasesMade++;
    this.width = width; this.height = height;
    this.ctx = { canvas: this, pixels: null };
  }
  getContext() { return this.ctx; }
}
globalThis.OffscreenCanvas = FakeCanvas;

/* The name block's three lines as stamp.js prints them, in inches on the page as printed (qr-spec.md § 5:
   the block x 0.50–5.50, y 0.30–1.21; the lines' ink runs from the block's top to about 0.92 in, the id's
   descenders), as one rectangle of ink a line. */
const LINES = [
  { x: 0.50, y: 0.30, w: 4.80, h: 0.22 },   // First Last, 14 pt bold
  { x: 0.50, y: 0.56, w: 1.10, h: 0.16 },   // Block B, 10 pt
  { x: 0.50, y: 0.77, w: 0.70, h: 0.15 },   // K7M3QX, 8 pt mono, descenders to 0.92
];
/* `fit`: shrunk about the page's centre (4.25, 5.5 in), as Fit to printable area does. `dx`, `dy`: moved. */
const placed = (fit = 1, dx = 0, dy = 0) => LINES.map((r) => ({
  x: 4.25 + (r.x - 4.25) * fit + dx, y: 5.5 + (r.y - 5.5) * fit + dy, w: r.w * fit, h: r.h * fit,
}));

/* A pdf.js page that draws `marks` (inches) as black, counting renders and clean-ups. */
function fakePage(marks, { width = 612, height = 792 } = {}) {
  const page = {
    renders: [], cleaned: 0,
    getViewport({ scale, offsetX = 0, offsetY = 0 }) { return { width: width * scale, height: height * scale, scale, offsetX, offsetY }; },
    render({ canvasContext, viewport }) {
      const c = canvasContext.canvas;
      page.renders.push({ dpi: Math.round(viewport.scale * 72), width: c.width, height: c.height, offsetX: viewport.offsetX, offsetY: viewport.offsetY });
      const px = new Uint8ClampedArray(c.width * c.height).fill(255);    // one grey byte a pixel is enough here
      const s = viewport.scale * 72;
      for (const m of marks) {
        const x0 = Math.round(m.x * s + viewport.offsetX), x1 = Math.round((m.x + m.w) * s + viewport.offsetX);
        const y0 = Math.round(m.y * s + viewport.offsetY), y1 = Math.round((m.y + m.h) * s + viewport.offsetY);
        for (let y = Math.max(0, y0); y < Math.min(c.height, y1); y++) for (let x = Math.max(0, x0); x < Math.min(c.width, x1); x++) px[y * c.width + x] = 0;
      }
      canvasContext.pixels = px;
      return { promise: Promise.resolve() };
    },
    cleanup() { page.cleaned++; },
  };
  return page;
}
function fakeLibs(pages) {
  const opened = { asked: [], destroyed: 0, data: null };
  return {
    opened,
    libs: { pdfjs: { getDocument({ data }) {
      opened.data = data;
      return { promise: Promise.resolve({ numPages: pages.length, getPage: async (n) => { opened.asked.push(n); return pages[n - 1]; } }), destroy: async () => { opened.destroyed++; } };
    } } },
  };
}

/* The ink in a crop: how much the lines' own ink there is, and whether any touches the crop's edge. */
function inkOf(canvas) {
  const { width, height } = canvas;
  const px = canvas.ctx.pixels;
  let ink = 0, edge = false;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (px[y * width + x] === 0) { ink++; if (x === 0 || y === 0 || x === width - 1 || y === height - 1) edge = true; }
  }
  return { ink, edge };
}
/* The ink the lines would make, wholly drawn, at the crop's resolution. */
const wholeInk = (marks) => {
  const s = NAME_CROP_DPI;
  return marks.reduce((n, m) => n + (Math.round((m.x + m.w) * s) - Math.round(m.x * s)) * (Math.round((m.y + m.h) * s) - Math.round(m.y * s)), 0);
};

check('the crop is the name block padded 0.3 in on every side, held to the page: x 0.20–5.80, y 0.00–1.51 in', () => {
  assert.equal(NAME_CROP_PAD, 0.3);
  assert.deepEqual({ ...NAME_CROP }, { left: 0.2, right: 5.8, top: 0, bottom: 1.51 });
  assert.deepEqual([NAME_BLOCK.x, NAME_BLOCK.y, NAME_BLOCK.width, NAME_BLOCK.height].map((v) => +(v / 72).toFixed(2)), [0.5, 0.3, 5, 0.91], 'qr-spec.md § 4, read from stamp.js');
  assert.equal(NAME_CROP_DPI, 200);
  assert.deepEqual(nameCropRect(), { left: 40, top: 0, width: 1120, height: 302 });
});

for (const [fit, label] of [[1, 'as printed'], [0.92, 'at 92 % (Fit to printable area)'], [0.90, 'at 90 %, as margin']]) {
  check(`the whole name block, name, class and id, is inside the crop ${label}, with no ink at its edge`, async () => {
    const marks = placed(fit);
    const { libs } = fakeLibs([fakePage(marks)]);
    const crops = [];
    await cropNameBlocks(libs, new Uint8Array(4), [1], null, ({ page, canvas }) => crops.push({ page, ...inkOf(canvas), w: canvas.width, h: canvas.height }));
    assert.equal(crops.length, 1);
    assert.deepEqual([crops[0].page, crops[0].w, crops[0].h], [1, 1120, 302]);
    assert.ok(!crops[0].edge, 'no line runs off the crop');
    assert.equal(crops[0].ink, wholeInk(marks), 'every pixel of every line is in the crop');
  });
}

check('a cover moved the whole 0.3 in down and right, unshrunk, still has the whole block inside: the padding is that move', async () => {
  const marks = placed(1, 0.3, 0.3);
  const { libs } = fakeLibs([fakePage(marks)]);
  let got;
  await cropNameBlocks(libs, new Uint8Array(4), [1], null, ({ canvas }) => { got = inkOf(canvas); });
  assert.ok(!got.edge);
  assert.equal(got.ink, wholeInk(marks));
});

check('only the pages asked for are opened, one canvas serves them all, each page is cleaned up and the document destroyed; the bytes are copied', async () => {
  const pages = Array.from({ length: 6 }, () => fakePage(placed(0.92)));
  const { libs, opened } = fakeLibs(pages);
  const bytes = new Uint8Array([1, 2, 3]);
  canvasesMade = 0;
  const seen = [];
  const n = await cropNameBlocks(libs, bytes, [5, 2], null, ({ page, canvas }) => seen.push([page, canvas]));
  assert.equal(n, 2);
  assert.deepEqual(opened.asked, [5, 2]);
  assert.deepEqual(seen.map((s) => s[0]), [5, 2]);
  assert.equal(seen[0][1], seen[1][1], 'the same canvas, reused');
  assert.equal(canvasesMade, 1);
  assert.deepEqual(pages.map((p) => p.cleaned), [0, 1, 0, 0, 1, 0]);
  assert.deepEqual(pages.map((p) => p.renders.length), [0, 1, 0, 0, 1, 0]);
  assert.deepEqual(pages[4].renders[0], { dpi: 200, width: 1120, height: 302, offsetX: -40, offsetY: -0 });
  assert.equal(opened.destroyed, 1);
  assert.notEqual(opened.data, bytes, 'pdf.js is handed a copy');
  /* A canvas handed in is used, and none made. */
  canvasesMade = 0;
  const mine = { width: 1, height: 1, ctx: { canvas: null, pixels: null }, getContext() { return this.ctx; } };
  mine.ctx.canvas = mine;
  await cropNameBlocks(fakeLibs(pages).libs, bytes, [1], mine, () => {});
  assert.equal(canvasesMade, 0);
  assert.deepEqual([mine.width, mine.height], [1120, 302]);
});

check('no pages: nothing opened; a page past the end throws, and the page and document are still released', async () => {
  const { libs, opened } = fakeLibs([fakePage([])]);
  assert.equal(await cropNameBlocks(libs, new Uint8Array(1), [], null, () => {}), 0);
  assert.equal(opened.asked.length + opened.destroyed, 0);
  await assert.rejects(cropNameBlocks(libs, new Uint8Array(1), [2], null, () => {}), RangeError);
  assert.equal(opened.destroyed, 1);
  await assert.rejects(cropNameBlocks(libs, new Uint8Array(1), [0], null, () => {}), TypeError);
  const page = fakePage([]);
  const thrower = fakeLibs([page]);
  await assert.rejects(cropNameBlocks(thrower.libs, new Uint8Array(1), [1], null, () => { throw new Error('the caller failed'); }), /the caller failed/);
  assert.deepEqual([page.cleaned, thrower.opened.destroyed], [1, 1]);
});

for (const [label, fn] of queue) {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
}
if (failures) { console.log(`\n${failures} failed`); process.exitCode = 1; }
