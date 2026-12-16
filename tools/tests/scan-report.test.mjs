/* The field test's report (WO-4.1): app/spike/pdf-check/scan-report.js, the arithmetic the check page's
   "Read a scan" panel shows. Reading a scan needs pdf.js and a canvas, so that part is checked in a
   browser on /spike/pdf-check/ (scan-read-*); everything it adds up is checked here, on lists of
   per-page results made by hand: the hit rate, the misses and repeats, the codes that are not covers,
   the time and memory figures, where the codes landed, and that the report holds codes and never a
   name, even when a page's QR says one.

   The students and ids are fictional.

   Run:  node tools/tests/scan-report.test.mjs */
import assert from 'node:assert/strict';
import { scanReport, summaryLines } from '../../app/spike/pdf-check/scan-report.js';

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const A = 'a_k3j9x0q2mz';
const IDS = ['K7M3QX', 'J4R8TW', 'P2X9HD'];
const NAMES = ['Nguyễn Thị', 'Hương', 'Joy', 'Adeyemi', 'Łukasz', 'Żółć'];
const code = (id, a = A) => `PF1|${id}|${a}`;

/* A symbol's corners in inches: the 0.80 in square at x 7.30, y 0.30, turned by `deg` about its corner. */
function corners(x = 7.3, y = 0.3, size = 0.8, deg = 0) {
  const t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  const at = (dx, dy) => ({ x: x + dx * c - dy * s, y: y + dx * s + dy * c });
  return { topLeft: at(0, 0), topRight: at(size, 0), bottomRight: at(size, size), bottomLeft: at(0, size) };
}

/* A page: `text` null for no code. */
const page = (n, text = null, extra = {}) => ({
  page: n, text, ms: 100, otsu: text ? true : null, corners: text ? corners() : null, width: 612, height: 792, heap: null, ...extra,
});

/* Three students, a two-page prompt, duplex: covers on 1, 3, 5. */
const clean = () => [page(1, code(IDS[0])), page(2), page(3, code(IDS[1])), page(4), page(5, code(IDS[2])), page(6)];

check('every cover read: 3 of 3, 100 %, nothing missed, repeated or other', () => {
  const r = scanReport({ pages: clean(), expected: IDS, assignmentId: A, totalMs: 900 });
  assert.equal(r.pages, 6);
  assert.deepEqual(r.hitRate, { found: 3, of: 3, percent: 100, text: '3 of 3' });
  assert.deepEqual(r.missed, []);
  assert.deepEqual(r.repeated, []);
  assert.deepEqual(r.others, []);
  assert.deepEqual(r.perPage.map((p) => p.code), ['K7M3QX', null, 'J4R8TW', null, 'P2X9HD', null]);
  assert.deepEqual(r.perPage.map((p) => p.kind), ['ours', null, 'ours', null, 'ours', null]);
});

check('a cover the crop did not read is a miss, named by its id, and the hit rate counts covers, not pages', () => {
  const pages = clean();
  pages[2] = page(3);
  const r = scanReport({ pages, expected: IDS, assignmentId: A, totalMs: 900 });
  assert.deepEqual(r.hitRate, { found: 2, of: 3, percent: 66.7, text: '2 of 3' });
  assert.deepEqual(r.missed, ['J4R8TW']);
});

check('extra pages (lined paper behind a sheet) change the page count and nothing else', () => {
  const pages = clean();
  pages.splice(4, 0, page(5), page(6));
  pages.forEach((p, i) => { p.page = i + 1; });
  const r = scanReport({ pages, expected: IDS, assignmentId: A, totalMs: 900 });
  assert.equal(r.pages, 8);
  assert.equal(r.hitRate.text, '3 of 3');
  assert.equal(r.perPage[6].code, 'P2X9HD');
});

check('missed ids are listed in the expected order, whatever order the scan is in', () => {
  const r = scanReport({ pages: [page(1, code(IDS[1]))], expected: IDS, assignmentId: A, totalMs: 1 });
  assert.deepEqual(r.missed, ['K7M3QX', 'P2X9HD']);
  assert.equal(r.hitRate.percent, 33.3);
});

check('a cover read twice counts once, and is listed with both pages', () => {
  const pages = [...clean(), page(7, code(IDS[0]))];
  const r = scanReport({ pages, expected: IDS, assignmentId: A, totalMs: 1 });
  assert.equal(r.hitRate.text, '3 of 3');
  assert.deepEqual(r.repeated, [{ code: 'K7M3QX', pages: [1, 7] }]);
});

check('a PF1 code for another student or assignment is not a hit: unexpected_code, with its ids', () => {
  const pages = clean();
  pages[1] = page(2, code('ZZ9ZZZ'));
  pages[3] = page(4, code(IDS[1], 'a_other00001'));
  const r = scanReport({ pages, expected: IDS, assignmentId: A, totalMs: 1 });
  assert.equal(r.hitRate.text, '3 of 3');
  assert.deepEqual(r.others, [
    { page: 2, kind: 'unexpected_code', code: 'ZZ9ZZZ', assignment: A },
    { page: 4, kind: 'unexpected_code', code: 'J4R8TW', assignment: 'a_other00001' },
  ]);
  assert.deepEqual([r.perPage[1].code, r.perPage[1].kind], [null, 'unexpected_code']);
});

check('PF2 and a broken PF1 are reported as qr-spec.md § 2 names them, with the code text', () => {
  const pages = clean();
  pages[1] = page(2, 'PF2|K7M3QX|a_k3j9x0q2mz');
  pages[3] = page(4, 'PF1|K7M3QX');
  const r = scanReport({ pages, expected: IDS, assignmentId: A, totalMs: 1 });
  assert.deepEqual(r.others, [
    { page: 2, kind: 'unknown_format', code: 'PF2|K7M3QX|a_k3j9x0q2mz' },
    { page: 4, kind: 'unreadable_payload', code: 'PF1|K7M3QX' },
  ]);
});

check('a QR that is not ours is counted by kind and page, and nothing it says is kept', () => {
  const said = 'https://example.com/portfolio/Joy Adeyemi';
  const pages = clean();
  pages[1] = page(2, said);
  const r = scanReport({ pages, expected: IDS, assignmentId: A, totalMs: 1, memory: { bytes: null, why: 'test' } });
  assert.deepEqual(r.others, [{ page: 2, kind: 'not_ours' }]);
  const all = JSON.stringify(r) + summaryLines(r).join('\n');
  assert.ok(!all.includes('example.com') && !all.includes('Adeyemi'), 'the not-ours text leaked into the report');
});

check('no name is anywhere in the report or its sentences: only ids, the assignment and numbers', () => {
  const pages = clean();
  pages[1] = page(2, `not ours: ${NAMES.join(' ')}`);
  const r = scanReport({ pages, expected: IDS, assignmentId: A, totalMs: 1234, memory: { bytes: 300 * 1048576, taskManagerMB: 812 } });
  const all = JSON.stringify(r) + '\n' + summaryLines(r).join('\n');
  for (const n of NAMES) assert.ok(!all.includes(n), `the report holds "${n}"`);
  /* Every string value in the report is a code, a kind, the assignment or a page size. */
  const strings = [];
  const walk = (v) => { if (typeof v === 'string') strings.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk(r);
  const allowed = /^(PF\d?\|?[\w.|-]*|[A-Za-z0-9_.-]+|\d+ of \d+|\d+\.\d\d × \d+\.\d\d in)$/;
  for (const s of strings) assert.match(s, allowed, `an unexpected string in the report: ${JSON.stringify(s)}`);
});

check('time: the total as measured, the mean and the slowest page', () => {
  const pages = clean().map((p, i) => ({ ...p, ms: [400, 120, 380.6, 110, 1900.2, 90][i] }));
  const r = scanReport({ pages, expected: IDS, assignmentId: A, totalMs: 3456.7 });
  assert.deepEqual(r.time, { totalMs: 3457, meanMs: 500, maxMs: 1900, slowestPage: 5 });
  assert.deepEqual(r.perPage.map((p) => p.ms), [400, 120, 381, 110, 1900, 90]);
});

check('memory: Chrome\'s measurement when it gave one, else why not; the typed figure; the heap per page', () => {
  const pages = clean().map((p, i) => ({ ...p, heap: [10, 30, 25, 40, 35, 20][i] * 1048576 }));
  const measured = scanReport({ pages, expected: IDS, assignmentId: A, totalMs: 1, memory: { bytes: 5e8, why: 'ignored', taskManagerMB: 0 } });
  assert.deepEqual(measured.memory, { bytes: 5e8, why: null, taskManagerMB: null, heapFirstBytes: 10 * 1048576, heapPeakBytes: 40 * 1048576, heapLastBytes: 20 * 1048576 });
  const typed = scanReport({ pages: clean(), expected: IDS, assignmentId: A, totalMs: 1, memory: { bytes: null, why: 'not cross-origin isolated', taskManagerMB: 812 } });
  assert.deepEqual(typed.memory, { bytes: null, why: 'not cross-origin isolated', taskManagerMB: 812, heapFirstBytes: null, heapPeakBytes: null, heapLastBytes: null });
  const lines = summaryLines(typed).join('\n');
  assert.match(lines, /not measured by Chrome: not cross-origin isolated/);
  assert.match(lines, /Task Manager 812 MB \(typed in\)/);
  assert.match(summaryLines(measured).join('\n'), /measured 477 MB .*JS heap 10 MB after page 1, 40 MB at most, 20 MB at the end/);
});

check('position: the spread of the corners, the symbol\'s size and its tilt, over the covers only', () => {
  const pages = clean();
  pages[0] = page(1, code(IDS[0]), { corners: corners(7.31, 0.29, 0.79, 0.4) });
  pages[2] = page(3, code(IDS[1]), { corners: corners(7.29, 0.31, 0.81, -0.2) });
  pages[1] = page(2, 'not ours', { corners: corners(1, 5, 2) });   // a pasted picture: not counted
  const r = scanReport({ pages, expected: IDS, assignmentId: A, totalMs: 1 });
  assert.equal(r.position.skewDeg, 0.4);
  assert.deepEqual(r.position.size, [0.79, 0.81]);
  assert.ok(r.position.x[0] >= 7.28 && r.position.x[1] <= 8.11, JSON.stringify(r.position));
  assert.ok(r.position.y[0] >= 0.28 && r.position.y[1] <= 1.13, JSON.stringify(r.position));
  assert.deepEqual(r.perPage[2].box, { left: 7.29, right: 8.103, top: 0.307, bottom: 1.12 });
  assert.equal(scanReport({ pages: [page(1)], expected: IDS, assignmentId: A, totalMs: 1 }).position, null);
});

check('otsu is per page: true or false for a page that decoded, null for one that did not', () => {
  const pages = clean();
  pages[2] = page(3, code(IDS[1]), { otsu: false });
  const r = scanReport({ pages, expected: IDS, assignmentId: A, totalMs: 1 });
  assert.deepEqual(r.perPage.map((p) => p.otsu), [true, null, false, null, true, null]);
});

check('page sizes are listed once each, in inches', () => {
  const pages = clean();
  pages[5] = page(6, null, { width: 612, height: 842 });
  const r = scanReport({ pages, expected: IDS, assignmentId: A, totalMs: 1 });
  assert.deepEqual(r.sizes, ['8.50 × 11.00 in', '8.50 × 11.69 in']);
});

check('the sentences: hit rate against rubricPrint\'s 5 of 5, the misses by id, and the time', () => {
  const pages = clean();
  pages[4] = page(5);
  const lines = summaryLines(scanReport({ pages, expected: IDS, assignmentId: A, totalMs: 12345 }));
  assert.equal(lines[0], 'Hit rate on the fast path: 2 of 3 covers read (66.7 %), from 6 scanned pages. rubricPrint\'s field test: 5 of 5.');
  assert.equal(lines[1], 'Missed: P2X9HD (the id on the sheet\'s third line).');
  assert.ok(lines.includes('Time: 6 pages in 12.3 s; 100 ms a page on average, 100 ms at most (page 1).'), lines.join('\n'));
});

check('an empty scan reads 0 of n, and a caller\'s bug throws', () => {
  const r = scanReport({ pages: [], expected: IDS, assignmentId: A, totalMs: 5 });
  assert.equal(r.hitRate.text, '0 of 3');
  assert.deepEqual(r.missed, IDS);
  assert.throws(() => scanReport({ pages: [], expected: [], assignmentId: A, totalMs: 0 }), TypeError);
  assert.throws(() => scanReport({ pages: [page(2)], expected: IDS, assignmentId: A, totalMs: 0 }), TypeError);
});

if (failures) { console.log(`\n${failures} failed`); process.exitCode = 1; } else console.log('\nall passed');
