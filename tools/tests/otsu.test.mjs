/* Otsu's threshold (WO-3.4): app/core/logic/otsu.js, the binarize step every code read goes through
   (rubricPrint docs/decisions.md § 12: 2 of 5 → 5 of 5 on real paper).

   The work order asks for two cases, and both are here: a known histogram, whose answer is checked
   against a brute-force search of every threshold and against hand-worked numbers, and an all-white
   one, which must leave everything white. Then binarize() over pixels, and the path read-code.js takes:
   a grey, noisy, low-contrast code, thresholded, decoded by the vendored jsQR.

   Pure: no DOM, no library but jsQR for the last check (tools/tests/lib/vendored.mjs).

   Run:  node tools/tests/otsu.test.mjs */
import assert from 'node:assert/strict';
import { greyHistogram, otsuThreshold, binarize } from '../../app/core/logic/otsu.js';
import { encodeQr, QR_SIZE } from '../../app/core/logic/qr-encode.js';
import { buildPayload } from '../../app/core/logic/payload.js';
import { loadVendored } from './lib/vendored.mjs';

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const histogramOf = (pairs) => {
  const h = new Array(256).fill(0);
  for (const [level, count] of pairs) h[level] += count;
  return h;
};

/* Every threshold tried, the between-class variance of each, the first maximum kept: Otsu by
   definition, written the slow way so it cannot share a mistake with the file under test. */
function bruteForce(h) {
  let best = -1, at = -1;
  for (let t = 0; t < 255; t++) {
    let n0 = 0, s0 = 0, n1 = 0, s1 = 0;
    for (let g = 0; g <= t; g++) { n0 += h[g]; s0 += g * h[g]; }
    for (let g = t + 1; g < 256; g++) { n1 += h[g]; s1 += g * h[g]; }
    if (!n0 || !n1) continue;
    const v = n0 * n1 * (s0 / n0 - s1 / n1) ** 2;
    if (v > best) { best = v; at = t; }
  }
  return at;
}

/* A deterministic pseudo-random sequence, so the noisy cases are the same every run. */
function lcg(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

const rgbaOf = (greys) => {
  const out = new Uint8ClampedArray(greys.length * 4);
  greys.forEach((g, i) => { out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = g; out[i * 4 + 3] = 255; });
  return out;
};

/* ── the threshold ───────────────────────────────────────────────────────── */

check('a known histogram: two levels, 20 and 220, split between them (the first best, 20)', () => {
  const t = otsuThreshold(histogramOf([[20, 100], [220, 300]]));
  assert.equal(t, 20);
  assert.equal(bruteForce(histogramOf([[20, 100], [220, 300]])), 20);
});

check('a known histogram worked by hand: 0×2, 1×1, 6×1, 7×2 splits at 1, where the between-class variance is largest (361)', () => {
  /* t=0: n0 2, m0 0; n1 4, m1 5.25 → 2·4·5.25² = 220.5
     t=1: n0 3, m0 1/3; n1 3, m1 20/3 → 3·3·(19/3)² = 361      ← the largest
     t=2…5: the same split as t=1, so the first, 1, is kept
     t=6: n0 4, m0 1.75; n1 2, m1 7 → 4·2·5.25² = 220.5 */
  assert.equal(otsuThreshold(histogramOf([[0, 2], [1, 1], [6, 1], [7, 2]])), 1);
});

check('a known histogram: a page crop, mostly paper at 240–250, ink at 15–40; the threshold falls between and matches brute force', () => {
  const rand = lcg(7);
  const h = new Array(256).fill(0);
  for (let i = 0; i < 90000; i++) h[240 + Math.floor(rand() * 11)]++;
  for (let i = 0; i < 10000; i++) h[15 + Math.floor(rand() * 26)]++;
  const t = otsuThreshold(h);
  assert.ok(t >= 40 && t < 240, `threshold ${t}`);
  assert.equal(t, bruteForce(h));
});

check('brute force agrees on 50 random histograms', () => {
  const rand = lcg(2026);
  for (let k = 0; k < 50; k++) {
    const h = new Array(256).fill(0);
    for (let g = 0; g < 256; g++) if (rand() < 0.3) h[g] = Math.floor(rand() * 1000);
    assert.equal(otsuThreshold(h), bruteForce(h), `histogram ${k}`);
  }
});

check('an all-white histogram has no two classes: -1, so nothing is black', () => {
  assert.equal(otsuThreshold(histogramOf([[255, 893 * 990]])), -1);
});

check('one grey level, or none at all, is also -1', () => {
  assert.equal(otsuThreshold(histogramOf([[128, 500]])), -1);
  assert.equal(otsuThreshold(histogramOf([[0, 500]])), -1);
  assert.equal(otsuThreshold(new Array(256).fill(0)), -1);
});

check('a histogram that is not 256 levels is a bug, and throws', () => {
  assert.throws(() => otsuThreshold(new Array(255).fill(1)), TypeError);
  assert.throws(() => otsuThreshold(undefined), TypeError);
});

/* ── pixels ──────────────────────────────────────────────────────────────── */

check('greyHistogram counts Rec. 601 luma, truncated (rubricPrint\'s weights)', () => {
  const px = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255, 255, 0, 0, 255, 0, 0, 255, 255]);
  const h = greyHistogram(px);
  assert.equal(h[255], 1);
  assert.equal(h[0], 1);
  assert.equal(h[76], 1);   // 255 × 0.299 = 76.2
  assert.equal(h[29], 1);   // 255 × 0.114 = 29.07
  assert.equal(h.reduce((a, b) => a + b, 0), 4);
});

check('binarize: an all-white crop stays all white', () => {
  const white = new Uint8ClampedArray(40 * 40 * 4).fill(255);
  const out = binarize(white);
  assert.ok(out.every((v) => v === 255));
});

check('binarize: every pixel pure black or white, alpha 255, the input untouched', () => {
  const rand = lcg(3);
  const greys = Array.from({ length: 400 }, (_, i) => (i % 2 ? 200 : 60) + Math.floor(rand() * 30) - 15);
  const input = rgbaOf(greys);
  const copy = input.slice();
  const out = binarize(input);
  assert.deepEqual(input, copy, 'the input changed');
  for (let i = 0; i < out.length; i += 4) {
    assert.ok(out[i] === 0 || out[i] === 255);
    assert.equal(out[i], out[i + 1]); assert.equal(out[i], out[i + 2]);
    assert.equal(out[i + 3], 255);
    assert.equal(out[i], i / 4 % 2 ? 255 : 0, `pixel ${i / 4}`);
  }
});

check('binarize writes into a buffer it is handed, of the same length, and returns it', () => {
  const input = rgbaOf([0, 255, 0, 255]);
  const buffer = new Uint8ClampedArray(input.length);
  assert.equal(binarize(input, buffer), buffer);
  assert.deepEqual([...buffer], [0, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 255, 255, 255, 255, 255]);
  const wrong = new Uint8ClampedArray(4);
  assert.notEqual(binarize(input, wrong), wrong, 'a buffer of the wrong length is not used');
});

/* ── the path read-code.js takes: threshold, then jsQR ───────────────────── */

check('a grey, noisy, low-contrast code (ink 95–125 on paper 150–180, shaded) decodes after binarize', () => {
  const { jsQR } = loadVendored();
  const payload = buildPayload('K7M3QX', 'a_k3j9x0q2mz').payload;
  const { modules } = encodeQr(payload);
  const scale = 8, quiet = 12;                   // a wide margin of paper, like a crop
  const dim = (QR_SIZE + quiet * 2) * scale;
  const rand = lcg(11);
  const greys = new Array(dim * dim);
  for (let y = 0; y < dim; y++) {
    for (let x = 0; x < dim; x++) {
      const r = Math.floor(y / scale) - quiet, c = Math.floor(x / scale) - quiet;
      const dark = r >= 0 && c >= 0 && r < QR_SIZE && c < QR_SIZE && modules[r][c];
      const shade = Math.round((x / dim) * 15);  // paper a little darker to the right
      greys[y * dim + x] = (dark ? 110 : 165) - shade + Math.floor(rand() * 31) - 15;
    }
  }
  const found = jsQR(binarize(rgbaOf(greys)), dim, dim);
  assert.ok(found, 'nothing decoded');
  assert.equal(found.data, payload);
});

if (failures) { console.log(`\n${failures} failed`); process.exitCode = 1; }
