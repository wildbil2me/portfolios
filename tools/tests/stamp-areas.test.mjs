/* The stamp-area check (WO-3.10), the parts Node can check: app/core/pdf/stamp-areas.js.

   Rendering a PDF needs pdf.js and a canvas, which Node cannot have without a native package (ARCH-10),
   so the real render is checked in a browser on /spike/pdf-check/ (stamp-areas-clean, -name-line,
   -corner-image, -page-1-only). What is checked here is everything around it, with a stand-in for the
   pdf.js document, its pages and the canvas, as tools/tests/read-code.test.mjs does: the two boxes are
   qr-spec.md § 4's; only page 1 is opened, and only its top band rendered; ink inside a box is found and
   ink just outside it is not; and what each answer means (the footprint blocks, the name block warns).

   Run:  node tools/tests/stamp-areas.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  checkStampAreas, stampAreaProblems, inkIn, bandSize, AREAS, AREA_DPI, WHITE_FLOOR,
} from '../../app/core/pdf/stamp-areas.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

let failures = 0;
const queue = [];
const check = (label, fn) => queue.push([label, fn]);

/* ── the stand-ins ───────────────────────────────────────────────────────── */

function fakeCanvas() {
  const ctx = {
    pixels: null,
    getImageData(x, y, w, h) {
      assert.equal(this.pixels.length, w * h * 4, 'getImageData asked for a size the render did not make');
      return { data: this.pixels, width: w, height: h };
    },
  };
  const canvas = { width: 300, height: 150, getContext() { return ctx; } };
  ctx.canvas = canvas;
  return canvas;
}

/* A pdf.js page with grey rectangles of ink, `marks`: [{ left, right, top, bottom, grey }] in inches from
   the top-left. render() paints them into the canvas it is handed (white paper first), clipped to it. */
function fakePage({ marks = [] } = {}) {
  const page = {
    view: [0, 0, 612, 792], rotate: 0, cleaned: 0, renders: [],
    getViewport({ scale }) { return { width: 612 * scale, height: 792 * scale, scale }; },
    render({ canvasContext, viewport }) {
      const c = canvasContext.canvas;
      page.renders.push({ width: c.width, height: c.height, scale: viewport.scale });
      const px = new Uint8ClampedArray(c.width * c.height * 4).fill(255);
      const dpi = viewport.scale * 72;
      for (const m of marks) {
        for (let y = Math.max(0, Math.round(m.top * dpi)); y < Math.min(c.height, Math.round(m.bottom * dpi)); y++) {
          for (let x = Math.max(0, Math.round(m.left * dpi)); x < Math.min(c.width, Math.round(m.right * dpi)); x++) {
            const k = (y * c.width + x) * 4; px[k] = px[k + 1] = px[k + 2] = m.grey ?? 0;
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

/* libs with a pdf.js whose getDocument() opens these pages, counting every getPage(). */
function fakeLibs(pages) {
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
  return { libs: { pdfjs }, opened };
}

/* What a "Name: ____ Date: ____" header line looks like: text then a rule, at 0.55 in down. */
const NAME_LINE = [{ left: 0.6, right: 1.1, top: 0.5, bottom: 0.62 }, { left: 1.15, right: 3.0, top: 0.6, bottom: 0.61, grey: 120 }];
/* A picture in the top-right corner. */
const CORNER_IMAGE = [{ left: 7.0, right: 8.0, top: 0.4, bottom: 1.0, grey: 90 }];
/* A prompt kept as DESIGN.md § Header band spec asks: the body from 1.25 in down, inside 0.5–8.0 in. */
const BODY = [{ left: 1.0, right: 8.0, top: 1.3, bottom: 1.5 }, { left: 0.3, right: 0.45, top: 0.2, bottom: 1.2 }];

async function run(marks, more = []) {
  const pages = [fakePage({ marks }), ...more];
  const { libs, opened } = fakeLibs(pages);
  const bytes = new Uint8Array([37, 80, 68, 70]);
  const areas = await checkStampAreas(libs, bytes, fakeCanvas());
  return { areas, pages, opened, bytes };
}

/* ── the boxes ───────────────────────────────────────────────────────────── */

check('the two boxes are qr-spec.md § 4\'s: name block x 0.50–5.50, y 0.30–1.21; footprint x 7.19–8.21, y 0.19–1.21 in', () => {
  const r = (b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, +v.toFixed(4)]));
  assert.deepEqual(r(AREAS.nameBlock), { left: 0.5, right: 5.5, top: 0.3, bottom: 1.21 });
  assert.deepEqual(r(AREAS.footprint), { left: 7.19, right: 8.21, top: 0.19, bottom: 1.21 });
});

check('a modest resolution: 150 dpi, and only the band the boxes sit in (1275 × 182 px on US Letter)', () => {
  assert.equal(AREA_DPI, 150);
  assert.deepEqual(bandSize(612 * AREA_DPI / 72), { width: 1275, height: 182 });
});

/* ── the check ───────────────────────────────────────────────────────────── */

check('a clean page 1 is clear in both boxes', async () => {
  const { areas } = await run([]);
  assert.deepEqual(areas, { page: 1, dpi: 150, nameBlock: { clear: true, pixels: 0, box: null }, footprint: { clear: true, pixels: 0, box: null } });
  assert.deepEqual(stampAreaProblems(areas), []);
});

check('a body that starts at 1.25 in, and a margin rule left of 0.5 in, are not in either box', async () => {
  const { areas } = await run(BODY);
  assert.equal(areas.nameBlock.clear, true);
  assert.equal(areas.footprint.clear, true);
});

check('a "Name:" line is found in the name block, with where it is; it warns and does not block', async () => {
  const { areas } = await run(NAME_LINE);
  assert.equal(areas.nameBlock.clear, false);
  assert.ok(areas.nameBlock.pixels > 0);
  assert.deepEqual(areas.nameBlock.box, { left: 0.6, right: 3, top: 0.5, bottom: 0.62 });
  assert.equal(areas.footprint.clear, true);
  assert.deepEqual(stampAreaProblems(areas), [{ reason: 'stamp_area_not_empty', area: 'nameBlock', blocks: false }]);
});

check('an image in the top-right corner is found in the footprint; it blocks', async () => {
  const { areas } = await run(CORNER_IMAGE);
  assert.equal(areas.footprint.clear, false);
  /* Pixel 1078 at 150 dpi is centred on 7.19 in exactly, the footprint's edge, so it counts. */
  assert.deepEqual(areas.footprint.box, { left: 7.187, right: 8, top: 0.4, bottom: 1 });
  assert.equal(areas.nameBlock.clear, true);
  assert.deepEqual(stampAreaProblems(areas), [{ reason: 'stamp_area_not_empty', area: 'footprint', blocks: true }]);
});

check('both at once: the footprint first, and it blocks', async () => {
  const { areas } = await run([...NAME_LINE, ...CORNER_IMAGE]);
  assert.deepEqual(stampAreaProblems(areas).map((p) => [p.area, p.blocks]), [['footprint', true], ['nameBlock', false]]);
});

check('page 1 only: one getPage(1) on a three-page PDF whose pages 2 and 3 are full of ink, never rendered', async () => {
  const later = [fakePage({ marks: CORNER_IMAGE }), fakePage({ marks: NAME_LINE })];
  const { areas, pages, opened } = await run([], later);
  assert.deepEqual(opened.asked, [1]);
  assert.equal(pages[0].renders.length, 1);
  assert.deepEqual(pages[0].renders[0], { width: 1275, height: 182, scale: 150 / 72 });
  assert.equal(later[0].renders.length + later[1].renders.length, 0);
  assert.equal(areas.nameBlock.clear && areas.footprint.clear, true);
});

check('page 1 is cleaned up, the document destroyed, and pdf.js given a copy of the bytes', async () => {
  const { pages, opened, bytes } = await run(NAME_LINE);
  assert.equal(pages[0].cleaned, 1);
  assert.equal(opened.destroyed, 1);
  assert.notEqual(opened.data, bytes);
  assert.deepEqual([...opened.data], [...bytes]);
});

check('a render that throws still cleans up and destroys, and the error reaches the caller', async () => {
  const page = fakePage();
  page.render = () => ({ promise: Promise.reject(new Error('render failed')) });
  const { libs, opened } = fakeLibs([page]);
  await assert.rejects(checkStampAreas(libs, new Uint8Array(4), fakeCanvas()), /render failed/);
  assert.equal(page.cleaned, 1);
  assert.equal(opened.destroyed, 1);
});

/* ── the pixels ──────────────────────────────────────────────────────────── */

check('non-white is any channel below 245: 245 is paper, 244 is ink', () => {
  assert.equal(WHITE_FLOOR, 245);
  const img = (rgb) => ({ width: 2, height: 2, data: new Uint8ClampedArray([...rgb, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]) });
  const all = { left: 0, right: 2 / AREA_DPI, top: 0, bottom: 2 / AREA_DPI };
  assert.equal(inkIn(img([245, 245, 245]), all).clear, true);
  assert.equal(inkIn(img([255, 244, 255]), all).clear, false);
});

check('a pixel counts when its centre is inside the box, not when it only touches the edge', () => {
  const w = 10, h = 1;
  const data = new Uint8ClampedArray(w * h * 4).fill(255);
  const k = 4 * 4; data[k] = data[k + 1] = data[k + 2] = 0;              // pixel x = 4, centre 4.5 px
  const img = { width: w, height: h, data };
  const px = (n) => n / AREA_DPI;
  assert.equal(inkIn(img, { left: px(4.5), right: px(10), top: 0, bottom: px(1) }).pixels, 1);
  assert.equal(inkIn(img, { left: px(4.6), right: px(10), top: 0, bottom: px(1) }).pixels, 0);
  assert.equal(inkIn(img, { left: 0, right: px(4.4), top: 0, bottom: px(1) }).pixels, 0);
});

/* ── the seam ────────────────────────────────────────────────────────────── */

check('stamp-areas.js imports only core/pdf/, and reads pdf.js as libs.pdfjs', () => {
  const src = readFileSync(join(REPO, 'app', 'core', 'pdf', 'stamp-areas.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const imports = [...src.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
  assert.deepEqual(imports, ['./stamp.js', './preflight.js']);
  assert.match(src, /libs\.pdfjs\.getDocument/);
  assert.equal((src.match(/getPage\(/g) || []).length, 1, 'one getPage call, for page 1');
  assert.match(src, /getPage\(1\)/);
});

for (const [label, fn] of queue) {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
}
if (failures) { console.log(`\n${failures} failed`); process.exitCode = 1; }
