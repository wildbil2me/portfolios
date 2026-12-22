/* A cover seen but not read (WO-4.12): app/core/pdf/finders.js, on pixels drawn here.

   A page is a white RGBA image at the deep pass's 200 dpi (1700 × 2200 px for US Letter, or smaller
   where the case needs no more), with real QR symbols drawn from qr-encode.js's modules, some of them
   defaced, and loose finder squares placed by hand to test the L rule. The vendored jsQR is asked of
   every defaced symbol, so "seen" is only ever tested on a code that really does not decode.

   The ids are fictional.

   Run:  node tools/tests/finders.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findFinders, seesCode, MIN_MODULE, MAX_MODULE } from '../../app/core/pdf/finders.js';
import { encodeQr, QR_SIZE } from '../../app/core/logic/qr-encode.js';
import { buildPayload } from '../../app/core/logic/payload.js';
import { loadVendored } from './lib/vendored.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { jsQR } = loadVendored();

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const DPI = 200;
const payload = (s) => buildPayload(s, 'a_k3j9x0q2mz').payload;

function page(width = 1700, height = 2200) {
  return { width, height, px: new Uint8ClampedArray(width * height * 4).fill(255) };
}
function fill(img, x0, y0, x1, y1, v = 0) {
  for (let y = Math.max(0, Math.round(y0)); y < Math.min(img.height, Math.round(y1)); y++) {
    for (let x = Math.max(0, Math.round(x0)); x < Math.min(img.width, Math.round(x1)); x++) {
      const k = (y * img.width + x) * 4; img.px[k] = img.px[k + 1] = img.px[k + 2] = v;
    }
  }
}
/* A QR symbol: `x`, `y`, `size` in inches; `mask(r, c)` → 'white' | 'black' | undefined overrides a
   module (the defacing); `turned` draws it upside down. */
function symbol(img, text, { x = 7.30, y = 0.30, size = 0.80, mask, turned = false } = {}) {
  const { modules } = encodeQr(text);
  const m = (size * DPI) / QR_SIZE;
  for (let r = 0; r < QR_SIZE; r++) for (let c = 0; c < QR_SIZE; c++) {
    let on = turned ? modules[QR_SIZE - 1 - r][QR_SIZE - 1 - c] : modules[r][c];
    const over = mask && mask(r, c);
    if (over === 'white') on = false;
    if (over === 'black') on = true;
    if (on) fill(img, x * DPI + c * m, y * DPI + r * m, x * DPI + (c + 1) * m, y * DPI + (r + 1) * m);
  }
}
/* One finder square, 7 modules of `m` px, top-left at (x, y) px. */
function square(img, x, y, m) {
  fill(img, x, y, x + 7 * m, y + 7 * m);
  fill(img, x + m, y + m, x + 6 * m, y + 6 * m, 255);
  fill(img, x + 2 * m, y + 2 * m, x + 5 * m, y + 5 * m);
}
const decodes = (img) => jsQR(img.px, img.width, img.height);

/* The defacings: everything but the three finder squares and their separators. */
const FINDER = (r, c) => (r < 8 && c < 8) || (r < 8 && c >= QR_SIZE - 8) || (r >= QR_SIZE - 8 && c < 8);
const WIPED = (r, c) => (FINDER(r, c) ? undefined : 'white');                        // the data rubbed out
const CROSSED = (r, c) => ((r >= 9 && r <= 19) || (c >= 9 && c <= 19) ? 'white' : undefined);   // a cross of tape
const INKED = (r, c) => (r >= 9 && r <= 19 && c >= 8 ? 'black' : undefined);        // a marker bar across it

/* ── a defaced cover is seen ─────────────────────────────────────────────── */

for (const [name, mask] of [['its data rubbed out', WIPED], ['a cross of tape over it', CROSSED], ['a marker bar across it', INKED]]) {
  check(`a cover with ${name}, its three finder squares intact, does not decode and is seen`, () => {
    const img = page();
    symbol(img, payload('K7M3QX'), { mask });
    assert.equal(decodes(img), null, 'jsQR must not read the defaced code, or this is not the case');
    assert.equal(seesCode(img.px, img.width, img.height), true);
  });
}

check('a defaced cover is seen upside down, shrunk to 92 % (Fit to printable area), and far from the corner', () => {
  for (const at of [
    { x: 0.40, y: 9.90, turned: true },              // fed upside down
    { x: 7.07, y: 0.51, size: 0.74 },                // where the field test's codes landed
    { x: 2.00, y: 6.00 },                            // anywhere on the page
  ]) {
    const img = page();
    symbol(img, payload('J4R8TW'), { ...at, mask: CROSSED });
    assert.equal(decodes(img), null);
    assert.equal(seesCode(img.px, img.width, img.height), true, JSON.stringify(at));
  }
});

check('an intact code is seen too (the reader decodes it first, so it is never marked seen)', () => {
  const img = page();
  symbol(img, payload('P2X9HD'));
  assert.ok(decodes(img));
  assert.equal(seesCode(img.px, img.width, img.height), true);
  const found = findFinders(img.px, img.width, img.height).filter((s) => s.hits >= 2);
  assert.ok(found.length >= 3);
  const m = (0.80 * DPI) / QR_SIZE;
  for (const [r, c] of [[3.5, 3.5], [3.5, QR_SIZE - 3.5], [QR_SIZE - 3.5, 3.5]]) {
    const x = 7.30 * DPI + c * m, y = 0.30 * DPI + r * m;
    assert.ok(found.some((s) => Math.abs(s.x - x) < m && Math.abs(s.y - y) < m && Math.abs(s.module - m) < 1),
      `a finder at ${x.toFixed(0)}, ${y.toFixed(0)}`);
  }
});

/* ── nothing else is ──────────────────────────────────────────────────────── */

check('a blank page, an all-black page and an empty one are not seen', () => {
  assert.equal(seesCode(page().px, 1700, 2200), false);
  const black = page(300, 300); black.px.fill(0);
  assert.equal(seesCode(black.px, 300, 300), false);
  assert.equal(seesCode(new Uint8ClampedArray(0), 0, 0), false);
});

check('fewer than three squares is not a code: one, then two', () => {
  const img = page(800, 800);
  square(img, 100, 100, 6);
  assert.equal(seesCode(img.px, 800, 800), false);
  square(img, 100 + 22 * 6, 100, 6);
  assert.equal(seesCode(img.px, 800, 800), false);
  square(img, 100, 100 + 22 * 6, 6);
  assert.equal(seesCode(img.px, 800, 800), true, 'and the third makes the L');
});

check('three squares not in an L are not a code: in a line, at a wide angle, with unequal sides', () => {
  const at = (pts, m = 6) => {
    const img = page(1200, 1200);
    for (const [x, y] of pts) square(img, x, y, m);
    return seesCode(img.px, 1200, 1200);
  };
  assert.equal(at([[100, 100], [250, 100], [400, 100]]), false, 'in a line');
  assert.equal(at([[100, 100], [400, 100], [250, 160]]), false, 'a wide angle');
  assert.equal(at([[100, 100], [232, 100], [100, 400]]), false, 'sides 22 and 50 modules');
  assert.equal(at([[100, 100], [232, 100], [100, 232]]), true, 'the L itself, for contrast');
});

check('three squares of very different sizes, or too close or too far apart for any QR version, are not a code', () => {
  const img = page(1200, 1200);
  square(img, 100, 100, 4); square(img, 100 + 22 * 6, 100, 8); square(img, 100, 100 + 22 * 6, 6);
  assert.equal(seesCode(img.px, 1200, 1200), false, 'modules 4, 6 and 8 px');

  const near = page(600, 600);
  square(near, 50, 50, 4); square(near, 50 + 10 * 4, 50, 4); square(near, 50, 50 + 10 * 4, 4);
  assert.equal(seesCode(near.px, 600, 600), false, '10 modules apart: closer than version 1');

  const far = page(2400, 2400);
  square(far, 20, 20, 2); square(far, 20 + 190 * 2, 20, 2); square(far, 20, 20 + 190 * 2, 2);
  assert.equal(seesCode(far.px, 2400, 2400), false, '190 modules apart: further than version 40');
});

check('squares smaller or larger than the module range are not found', () => {
  assert.equal(MIN_MODULE, 2);
  assert.equal(MAX_MODULE, 24);
  const tiny = page(400, 400);
  square(tiny, 10, 10, 1); square(tiny, 10 + 22, 10, 1); square(tiny, 10, 10 + 22, 1);
  assert.equal(seesCode(tiny.px, 400, 400), false, '1 px modules');
  const huge = page(2400, 2400);
  square(huge, 10, 10, 30); square(huge, 10 + 22 * 30, 10, 30); square(huge, 10, 10 + 22 * 30, 30);
  assert.equal(seesCode(huge.px, 2400, 2400), false, '30 px modules');
});

check('a page of writing on lined paper is not seen (seeded strokes, letters and blots)', () => {
  let seed = 20261222;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let t = 0; t < 4; t++) {
    const img = page();
    for (let y = 200; y < 2100; y += 66) fill(img, 100, y, 1600, y + 2);           // ruled lines, 1/3 in
    for (let line = 0; line < 28; line++) {
      const base = 200 + line * 66;
      for (let x = 120; x < 1580;) {
        const w = 8 + Math.floor(rand() * 30), h = 14 + Math.floor(rand() * 30), stroke = 2 + Math.floor(rand() * 4);
        const kind = rand();
        if (kind < 0.4) fill(img, x, base - h, x + stroke, base);                     // a down-stroke
        else if (kind < 0.7) { fill(img, x, base - h, x + w, base - h + stroke); fill(img, x, base - stroke, x + w, base); }
        else if (kind < 0.9) { fill(img, x, base - h, x + w, base); fill(img, x + stroke, base - h + stroke, x + w - stroke, base - stroke, 255); }   // an o
        else fill(img, x, base - h, x + w, base - h + w);                             // a blot
        x += w + 4 + Math.floor(rand() * 20);
      }
    }
    assert.equal(seesCode(img.px, img.width, img.height), false, `page ${t + 1}`);
  }
});

check('the pixels handed in are not changed', () => {
  const img = page(800, 800);
  symbol(img, payload('K7M3QX'), { x: 1, y: 1, mask: CROSSED });
  const before = Buffer.from(img.px).toString('base64');
  seesCode(img.px, 800, 800);
  assert.equal(Buffer.from(img.px).toString('base64'), before);
});

/* ── the seam ─────────────────────────────────────────────────────────────── */

check('finders.js imports nothing and reads no library', () => {
  const src = readFileSync(join(REPO, 'app', 'core', 'pdf', 'finders.js'), 'utf8');
  assert.equal(/^\s*import\s/m.test(src), false);
  assert.equal(/\blibs\b|jsQR\(|pdfjs/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), false);
});

if (failures) { console.log(`\n${failures} failed`); process.exitCode = 1; }
