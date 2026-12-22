/*
  A cover seen but not read (WO-4.12): does a page show a QR code's three finder squares, though no code
  on it decoded? read-scan.js asks this of a page only after its deep pass decoded nothing, and marks the
  page `seen` when the answer is yes. split.js then starts a section there, held as `cover_unread`, so
  the pages after a cover whose code was defaced are not handed to the previous student, and the teacher
  confirms whose it is from the cover's name block (WO-4.8).

  Not lifted: rubricPrint has no such detector (a cover it could not decode joined the previous packet).
  The method is the QR standard's own way of finding a symbol (ISO/IEC 18004 § 12, and the finder search
  ZXing and jsQR both make): a finder square is a dark 7 × 7 ring around a dark 3 × 3 core, so any line
  through its centre crosses dark, light, dark, light, dark in the ratio 1 : 1 : 3 : 1 : 1.

  ── THE CALL ──

    seesCode(rgba, width, height)   → true when the page shows three finder squares in an L
    findFinders(rgba, width, height) → [{ x, y, module, hits }], every finder square found, centre in
                                       pixels, module its estimated module size in pixels, hits how many
                                       rows confirmed it

      rgba   the page thresholded: RGBA bytes, every pixel 0 or 255 (otsu.js binarize()). A pixel is
             dark when its red byte is under 128. Never changed. Turned 180° or not makes no odds: an L
             of three is an L either way up
      width, height   in pixels

  ── HOW A FINDER SQUARE IS FOUND ──

  1. Every row is cut into runs of dark and light. Five runs in a row, dark first, whose lengths are
     1 : 1 : 3 : 1 : 1 within half a module each (the centre run within one and a half) are a candidate,
     centred on the middle run.
  2. The column through that centre must show the same pattern, about as long (within 40 %); its middle
     run gives the centre's height. The row through that height must show it again, and gives the
     centre's width. (ZXing's cross-check, without its diagonal: a pen line across a square is the kind
     of mark a cover gets, and leaning towards catching a real cover is the work order's rule.)
  3. A centre found within a module of one already found, with a like module, is the same square, and
     adds a hit. A square needs two hits (ZXing's quorum), so one stray row through a letter is not one.

  ── WHAT COUNTS AS A CODE SEEN ──

  Three squares, each with two hits or more, that make an L: their modules within 1.5 × of each other;
  the two sides from the corner square within 1.3 × of each other; the corner within about 15° of square
  (|cos| ≤ 0.25); and each side 12 to 180 modules long, which covers every QR version (version 1's
  centres are 14 modules apart, version 40's 170; ours, version 3, 22). Any QR, not only ours: a code
  printed at another size, or shrunk by "Fit to printable area", is still a cover.

  A module from 2 to 24 px: at the deep pass's 200 dpi that is 0.7 to 8.6 pt, and ours is 2 pt (about
  5.5 px, 5.1 px at Fit's 92 %). Smaller is noise in a scan; larger is a code no prompt prints.

  A FALSE "SEEN" COSTS ONE CLICK, NOT A MISFILING (the work order). A student's drawing taken for a code
  becomes a held section whose name crop is plainly no name, and "Not a cover" merges it back (WO-4.8).
  So the rule leans towards catching; a miss still falls back on WO-4.5's length flag.

  core/pdf/: no library and no import; plain arrays in, a value out. Tested in
  tools/tests/finders.test.mjs on drawn pixels, and through read-scan.js in tools/tests/read-scan.test.mjs.
*/

export const MIN_MODULE = 2;     // px
export const MAX_MODULE = 24;    // px
const MIN_SIDE = 12;             // modules between finder centres: version 1 is 14
const MAX_SIDE = 180;            // version 40 is 170
const QUORUM = 2;                // rows that must confirm a square
const MAX_SQUARES = 40;          // the most-confirmed squares tried in threes; 40 is 9,880 triples

/* The module size when five runs are 1 : 1 : 3 : 1 : 1, else 0. */
function ratio(a, b, c, d, e) {
  const total = a + b + c + d + e;
  if (total < 7 * MIN_MODULE || total > 7 * MAX_MODULE) return 0;
  const m = total / 7;
  const v = m / 2;
  return Math.abs(a - m) < v && Math.abs(b - m) < v && Math.abs(c - 3 * m) < 3 * v
    && Math.abs(d - m) < v && Math.abs(e - m) < v ? m : 0;
}

/* The five runs along a line through (x, y), which must be dark, stepping (dx, dy). The centre run's
   middle as a distance along the line from (x, y), and the module size; or null. */
function cross(img, width, height, x, y, dx, dy) {
  const dark = (px, py) => px >= 0 && py >= 0 && px < width && py < height && img[(py * width + px) * 4] < 128;
  const light = (px, py) => px >= 0 && py >= 0 && px < width && py < height && img[(py * width + px) * 4] >= 128;
  if (!dark(x, y)) return null;
  const limit = MAX_MODULE * 1.5;

  let back = 0, px = x, py = y;
  while (dark(px, py) && back <= 3 * limit) { back++; px -= dx; py -= dy; }
  let b1 = 0; while (light(px, py) && b1 <= limit) { b1++; px -= dx; py -= dy; }
  let b0 = 0; while (dark(px, py) && b0 <= limit) { b0++; px -= dx; py -= dy; }

  let fwd = 0; px = x + dx; py = y + dy;
  while (dark(px, py) && fwd <= 3 * limit) { fwd++; px += dx; py += dy; }
  let f3 = 0; while (light(px, py) && f3 <= limit) { f3++; px += dx; py += dy; }
  let f4 = 0; while (dark(px, py) && f4 <= limit) { f4++; px += dx; py += dy; }

  const centre = back + fwd;
  const m = ratio(b0, b1, centre, f3, f4);
  if (!m) return null;
  /* The centre run spans -(back - 1) … fwd; its middle. */
  return { at: (fwd - (back - 1)) / 2, m, total: b0 + b1 + centre + f3 + f4 };
}

export function findFinders(rgba, width, height) {
  const squares = [];
  const starts = new Int32Array(width + 1);
  const lengths = new Int32Array(width + 1);

  const add = (x, y, m) => {
    for (const s of squares) {
      if (Math.abs(s.x - x) <= s.module && Math.abs(s.y - y) <= s.module && Math.abs(s.module - m) <= s.module) {
        const n = s.hits;
        s.x = (s.x * n + x) / (n + 1);
        s.y = (s.y * n + y) / (n + 1);
        s.module = (s.module * n + m) / (n + 1);
        s.hits = n + 1;
        return;
      }
    }
    squares.push({ x, y, module: m, hits: 1 });
  };

  for (let y = 0; y < height; y++) {
    /* The row, as runs: starts[i], lengths[i]; run 0's colour is the first pixel's. */
    let runs = 0;
    let row = y * width * 4;
    let wasDark = rgba[row] < 128;
    const firstDark = wasDark;
    starts[0] = 0;
    for (let x = 1; x < width; x++) {
      const isDark = rgba[row + x * 4] < 128;
      if (isDark !== wasDark) {
        lengths[runs] = x - starts[runs];
        runs++;
        starts[runs] = x;
        wasDark = isDark;
      }
    }
    lengths[runs] = width - starts[runs];
    runs++;

    for (let i = firstDark ? 0 : 1; i + 4 < runs; i += 2) {
      const m = ratio(lengths[i], lengths[i + 1], lengths[i + 2], lengths[i + 3], lengths[i + 4]);
      if (!m) continue;
      const total = lengths[i] + lengths[i + 1] + lengths[i + 2] + lengths[i + 3] + lengths[i + 4];
      const cx = Math.floor(starts[i + 2] + lengths[i + 2] / 2);

      const v = cross(rgba, width, height, cx, y, 0, 1);
      if (!v || Math.abs(v.total - total) >= 0.4 * total) continue;
      const cy = Math.round(y + v.at);
      const h = cross(rgba, width, height, cx, cy, 1, 0);
      if (!h || Math.abs(h.total - v.total) >= 0.4 * v.total) continue;

      add(cx + h.at, cy, (h.total + v.total) / 14);
    }
  }
  return squares;
}

/* Three squares in an L, by the rules in the header. */
function isL(a, b, c) {
  const ms = [a.module, b.module, c.module];
  const mMax = Math.max(...ms), mMin = Math.min(...ms);
  if (mMax > 1.5 * mMin) return false;
  const module = (a.module + b.module + c.module) / 3;

  const d2 = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  /* The corner is the square opposite the longest side. */
  const sides = [[d2(b, c), a, b, c], [d2(a, c), b, a, c], [d2(a, b), c, a, b]].sort((p, q) => q[0] - p[0]);
  const [, corner, p, q] = sides[0];
  const ux = p.x - corner.x, uy = p.y - corner.y;
  const vx = q.x - corner.x, vy = q.y - corner.y;
  const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
  if (!lu || !lv) return false;
  if (Math.max(lu, lv) > 1.3 * Math.min(lu, lv)) return false;
  if (Math.abs((ux * vx + uy * vy) / (lu * lv)) > 0.25) return false;
  for (const l of [lu, lv]) {
    const modules = l / module;
    if (modules < MIN_SIDE || modules > MAX_SIDE) return false;
  }
  return true;
}

export function seesCode(rgba, width, height) {
  const squares = findFinders(rgba, width, height)
    .filter((s) => s.hits >= QUORUM)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, MAX_SQUARES);
  for (let i = 0; i < squares.length; i++) {
    for (let j = i + 1; j < squares.length; j++) {
      for (let k = j + 1; k < squares.length; k++) {
        if (isL(squares[i], squares[j], squares[k])) return true;
      }
    }
  }
  return false;
}
