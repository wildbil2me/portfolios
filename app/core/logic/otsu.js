/*
  Otsu's threshold (WO-3.4): decide black and white ourselves, over the whole crop, before jsQR sees it.
  Lifted from rubricPrint's tools/lib/pdf.mjs binarize() (same owner), split into three pure functions
  so the threshold can be tested on a known histogram in bare Node.

  Why it exists (rubricPrint docs/decisions.md § 12, field test 2026-09-14): jsQR's own tile-based
  binarizer picks a poor threshold on a small, mostly white crop of a scanned page. Thresholding the
  crop first took the hit rate from 2 of 5 to 5 of 5 on real paper. The preflight (core/pdf/preflight.js)
  and Phase 4's reader both go through core/pdf/read-code.js, so both use this, and nothing else.

    greyHistogram(rgba)          → an Array(256) of pixel counts by grey level
                                   rgba: RGBA bytes (an ImageData's .data); grey is the Rec. 601 luma,
                                   0.299 R + 0.587 G + 0.114 B, truncated (rubricPrint's, unchanged)
    otsuThreshold(histogram)     → t, an integer from -1 to 254: grey <= t is black, grey > t is white
                                   t is the level that maximises the between-class variance, the first
                                   such level on a tie. A histogram with fewer than two occupied levels
                                   (all white, all one grey, or empty) has no two classes to separate:
                                   the answer is -1, and everything is white. An all-white crop is
                                   "no ink", never "all ink".
    binarize(rgba, out?)         → RGBA bytes, every pixel pure black or pure white, alpha 255
                                   written into `out` when it is handed one of the same length (so a
                                   reader can reuse one buffer page after page), else a new
                                   Uint8ClampedArray. The input is never changed: read-code.js retries
                                   on the untouched greys when the thresholded crop does not decode.

  Pure: plain arrays in, plain arrays out. No DOM, storage, network or library (tools/check-core.mjs).
  Tested in tools/tests/otsu.test.mjs.
*/

const LEVELS = 256;

/* The grey level of each pixel, counted. */
export function greyHistogram(rgba) {
  const histogram = new Array(LEVELS).fill(0);
  for (let i = 0; i < rgba.length; i += 4) {
    histogram[(rgba[i] * 0.299 + rgba[i + 1] * 0.587 + rgba[i + 2] * 0.114) | 0]++;
  }
  return histogram;
}

/* The threshold that best separates the histogram's two classes, or -1 when there are not two. */
export function otsuThreshold(histogram) {
  if (!histogram || histogram.length !== LEVELS) throw new TypeError(`a grey histogram has ${LEVELS} levels`);
  let total = 0, sum = 0, occupied = 0;
  for (let t = 0; t < LEVELS; t++) {
    total += histogram[t];
    sum += t * histogram[t];
    if (histogram[t] > 0) occupied++;
  }
  if (occupied < 2) return -1;

  let countBelow = 0, sumBelow = 0, best = -1, threshold = -1;
  for (let t = 0; t < LEVELS - 1; t++) {
    countBelow += histogram[t];
    sumBelow += t * histogram[t];
    if (!countBelow) continue;
    const countAbove = total - countBelow;
    if (!countAbove) break;
    const meanBelow = sumBelow / countBelow;
    const meanAbove = (sum - sumBelow) / countAbove;
    const variance = countBelow * countAbove * (meanBelow - meanAbove) ** 2;
    if (variance > best) { best = variance; threshold = t; }
  }
  return threshold;
}

/* Every pixel forced to black or white at the crop's own Otsu threshold. */
export function binarize(rgba, out) {
  const threshold = otsuThreshold(greyHistogram(rgba));
  const result = out && out.length === rgba.length ? out : new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    const grey = (rgba[i] * 0.299 + rgba[i + 1] * 0.587 + rgba[i + 2] * 0.114) | 0;
    const v = grey > threshold ? 255 : 0;
    result[i] = result[i + 1] = result[i + 2] = v;
    result[i + 3] = 255;
  }
  return result;
}
