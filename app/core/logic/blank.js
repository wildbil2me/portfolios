/*
  Blanks labelled, never dropped (WO-4.4; rubricPrint docs/decisions.md §5).

  A blank side is evidence: the scanner caught it, and it really was empty. rubricPrint first dropped
  blanks and then deleted that whole subsystem, because a "blank" that held faint pencil was work thrown
  away. So here a blank is only LABELLED, to make the review easier to read, and it is filed with the rest.
  Nothing in this file, or anywhere, removes, skips or moves a page because it looks blank, and a blank
  never starts or ends a section (the phase's rule 1: split.js does not know this file exists). A wrong
  label costs nothing.

  ── THE CALLS ──

    inkFraction(histogram)       → the share of the page's pixels darker than INK_LEVEL, 0 to 1
    looksBlank(histogram)        → true when inkFraction(histogram) < BLANK_INK
                                   histogram: an Array(256) of pixel counts by grey level, as otsu.js's
                                   greyHistogram() makes, of the whole page rendered at BLANK_DPI. That
                                   is what core/pdf/read-scan.js reports for every page (`histogram`).
                                   Not 256 levels, a count that is not a whole number 0 or more, or no
                                   pixels at all is the caller's bug, and throws a TypeError.

    labelBlanks(sections, blank) → the same sections, each a new object with `perPage` added:
                                     perPage: [{ page }, { page, blank: true }, …]
                                   one entry per page from `from` to `to`, in order, `blank: true` only
                                   where blank[page - 1] is true. Every other field is copied as it was
                                   (code copied, never the same object).
                                   sections: splitPages()'s answer (split.js). blank: one entry per page of
                                   the scan, in page order, true, false or null (not judged); or null for
                                   blank detection off, which labels no page. So the page count of every
                                   section is the same with detection on or off, and so is everything
                                   else but the labels (tools/tests/blank.test.mjs holds it).
                                   Sections that are not split.js's shape, or a `blank` of a different
                                   length from the scan the sections cover, are a bug: TypeError.

  ── THE THRESHOLD, FROM THE FIELD TEST'S OWN PAGES (2026-12-22) ──

  Measured on both field-test scans (docs/field-test-2026-12-16.md; 62 pages each, read in a browser,
  every page rendered whole and its grey histogram taken; TESTING.md § WO-4.4 has the figures). Each scan
  holds 30 covers (the stamp, the code and two printed lines; two with pen drawn around the code), 30
  duplex backs (the prompt's page 2: two printed lines, nothing written), one lined sheet written on in
  pencil, and that sheet's blank side (blue rules only).

  - INK_LEVEL 192: a pixel is ink when its grey is below 192. Pencil is light: below 160 the pencil page
    counted LESS ink (0.07 %) than a back with two printed lines (0.17–0.22 %), so a darker cut would call
    a page of pencil writing blank, the exact case §5 is about. Below 192 the pencil page counts 1.10 %,
    and the lined sheet's blue rules still count nothing (0.00 %): rules are not writing.
  - BLANK_DPI 50: at 24 and 36 dpi pencil strokes average away into the paper (0.12–0.19 % below 192,
    under the printed backs); at 50 and 72 dpi they do not, and 50 is the cheaper (425 × 550 px for US
    Letter). At 100 dpi the blue rules begin to count. The threshold holds at this resolution only.
  - BLANK_INK 0.005 (0.5 %): at 50 dpi, below 192, the backs measured 0.27–0.30 %, the covers 0.76–0.94 %
    and the pencil page 1.10–1.11 % on both scans: 0.5 % sits between the backs and the covers with
    room on each side (about 1.6 × the highest back, 0.65 × the lowest cover).

  So "blank" means: nothing written, at most a few lines of print. A prompt page with more print than
  that is not labelled blank even when nothing is written on it; that miss is the safe way round.

  Pure: plain arrays and objects in, new ones out. No DOM, storage, network or library
  (tools/check-core.mjs). Tested in tools/tests/blank.test.mjs.
*/

/* Below this grey level a pixel is ink (otsu.js's Rec. 601 luma, 0–255). */
export const INK_LEVEL = 192;

/* The share of ink under which a page looks blank. */
export const BLANK_INK = 0.005;

/* The resolution the page is rendered at for its histogram, and the one the threshold was measured at. */
export const BLANK_DPI = 50;

const LEVELS = 256;

/* The share of pixels darker than INK_LEVEL. */
export function inkFraction(histogram) {
  if (!Array.isArray(histogram) || histogram.length !== LEVELS) {
    throw new TypeError(`a grey histogram is an array of ${LEVELS} counts`);
  }
  let total = 0, ink = 0;
  for (let g = 0; g < LEVELS; g++) {
    const n = histogram[g];
    if (!Number.isInteger(n) || n < 0) throw new TypeError(`grey level ${g}: a count is a whole number, 0 or more, not ${n}`);
    total += n;
    if (g < INK_LEVEL) ink += n;
  }
  if (total === 0) throw new TypeError('a grey histogram of no pixels is not a page');
  return ink / total;
}

/* A label, never a decision: true when the page has less ink than BLANK_INK. */
export function looksBlank(histogram) {
  return inkFraction(histogram) < BLANK_INK;
}

/* Each section, copied, with a label per page. Every page from `from` to `to` is in `perPage`. */
export function labelBlanks(sections, blank) {
  if (!Array.isArray(sections)) throw new TypeError(`sections are an array, not ${typeof sections}`);
  let next = 1;
  sections.forEach((s, i) => {
    if (!s || !Number.isInteger(s.from) || !Number.isInteger(s.to) || s.from > s.to || s.from !== next) {
      throw new TypeError(`section ${i + 1}: from and to are page numbers, from <= to, each section starting where the last ended`);
    }
    next = s.to + 1;
  });
  const scanned = next - 1;
  if (blank !== null) {
    if (!Array.isArray(blank) || blank.length !== scanned) {
      throw new TypeError(`blank has one entry per page of the scan (${scanned}), or is null`);
    }
    blank.forEach((b, i) => {
      if (b !== true && b !== false && b !== null) throw new TypeError(`page ${i + 1}: blank is true, false or null, not ${JSON.stringify(b)}`);
    });
  }

  return sections.map((s) => {
    const perPage = [];
    for (let page = s.from; page <= s.to; page++) {
      perPage.push(blank !== null && blank[page - 1] === true ? { page, blank: true } : { page });
    }
    const out = { ...s, perPage };
    if (s.code) out.code = { ...s.code };
    return out;
  });
}
