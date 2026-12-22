/* Every page kept, blanks labelled (WO-4.4): app/core/logic/blank.js.

   A blank side is evidence (rubricPrint docs/decisions.md §5): it is labelled, so the review is easier to
   read, and filed with the rest. Checked here:
     - looksBlank() and inkFraction() on hand-made histograms, at the threshold recorded in blank.js and
       chosen from the field test's real pages (TESTING.md § WO-4.4);
     - labelBlanks(): every page of every section is kept, with or without labels;
     - the page count of every section, and every judgement quarantine.js makes, is the same with blank
       detection on or off, on 2,000 seeded random scans and a class of 30;
     - nothing infers from a blank: split.js and quarantine.js do not import blank.js;
     - and no code path drops or skips a blank page: every line of code under app/ that names a blank is
       read for a filter, a splice, a skip or a removal, and one that has one fails this test until it is
       read and listed in ALLOWED below with why it is not a page.

   Pure: no scan, no rendering. The ids are fictional.

   Run:  node tools/tests/blank.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inkFraction, looksBlank, labelBlanks, INK_LEVEL, BLANK_INK, BLANK_DPI } from '../../app/core/logic/blank.js';
import { splitPages } from '../../app/core/logic/split.js';
import { classify } from '../../app/core/logic/quarantine.js';
import { buildPayload } from '../../app/core/logic/payload.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP = join(REPO, 'app');
const LOGIC = join(APP, 'core', 'logic');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

/* A histogram of `total` pixels: paper at 250, and `[level, count]` pairs of ink taken from it. */
function histogram(total, pairs = []) {
  const h = new Array(256).fill(0);
  let used = 0;
  for (const [level, count] of pairs) { h[level] += count; used += count; }
  h[250] += total - used;
  return h;
}
const PAGE = 425 * 550;   // US Letter at BLANK_DPI
const share = (f) => Math.round(PAGE * f);

/* ── the threshold ──────────────────────────────────────────────────────── */

check('the threshold is the one recorded in blank.js: ink below grey 192, blank under 0.5 %, at 50 dpi', () => {
  assert.equal(INK_LEVEL, 192);
  assert.equal(BLANK_INK, 0.005);
  assert.equal(BLANK_DPI, 50);
  const src = readFileSync(join(LOGIC, 'blank.js'), 'utf8');
  for (const said of ['INK_LEVEL 192', 'BLANK_DPI 50', 'BLANK_INK 0.005 (0.5 %)']) assert.ok(src.includes(said), `blank.js records "${said}"`);
});

check('a white page is blank; ink is a pixel darker than grey 192, and 192 itself is paper', () => {
  assert.equal(inkFraction(histogram(PAGE)), 0);
  assert.equal(looksBlank(histogram(PAGE)), true);
  assert.equal(inkFraction(histogram(1000, [[191, 10]])), 0.01);
  assert.equal(inkFraction(histogram(1000, [[192, 10]])), 0);
  assert.equal(inkFraction(histogram(1000, [[0, 10]])), 0.01);
});

check('blank is strictly under 0.5 % of the page: 49 dark pixels in 10,000 are blank, 50 are not', () => {
  assert.equal(looksBlank(histogram(10000, [[40, 49]])), true);
  assert.equal(looksBlank(histogram(10000, [[40, 50]])), false);
});

check('pages like the field test\'s, as measured: a printed back and a lined sheet\'s blank side are blank; a cover and a pencil page are not', () => {
  /* The field test's figures at 50 dpi, below 192 (TESTING.md § WO-4.4), spread over the grey levels each
     kind of mark left: print is dark, pencil mid-grey, the lined sheet's blue rules light (above 192). */
  const back = histogram(PAGE, [[40, share(0.0020)], [170, share(0.0010)]]);                       // 0.30 %
  const lined = histogram(PAGE, [[205, share(0.04)], [188, share(0.00002)]]);                       // rules, 0.00 %
  const cover = histogram(PAGE, [[20, share(0.0060)], [180, share(0.0016)]]);                       // 0.76 %
  const pencil = histogram(PAGE, [[150, share(0.0008)], [175, share(0.0030)], [190, share(0.0072)], [210, share(0.07)]]); // 1.10 %
  assert.deepEqual([back, lined, cover, pencil].map(looksBlank), [true, true, false, false]);
  /* And why the ink level is 192 and not darker: below 160 the pencil page counts less than the back. */
  const below = (h, level) => h.slice(0, level).reduce((a, b) => a + b, 0) / PAGE;
  assert.ok(below(pencil, 160) < below(back, 160), 'pencil is light: a darker cut would call it blank');
});

check('a histogram that is not 256 whole counts of at least one pixel is a bug, and throws a TypeError', () => {
  for (const bad of [null, undefined, [], new Array(255).fill(1), 'x', new Uint32Array(256)]) {
    assert.throws(() => inkFraction(bad), TypeError, String(bad));
    assert.throws(() => looksBlank(bad), TypeError, String(bad));
  }
  assert.throws(() => looksBlank(new Array(256).fill(0)), TypeError, 'no pixels is not a page');
  const negative = histogram(100); negative[3] = -1;
  assert.throws(() => looksBlank(negative), /grey level 3/);
  const fraction = histogram(100); fraction[9] = 0.5;
  assert.throws(() => looksBlank(fraction), /grey level 9/);
});

/* ── labelling sections ─────────────────────────────────────────────────── */

const A = 'a_k3j9x0q2mz';
const code = (id, a = A) => buildPayload(id, a).payload;
const IDS = ['K7M3QX', 'P2X9HD', 'J4R8TW', 'C5D9EF', 'D6E2FG'];

check('every page of every section is in perPage, in order, labelled blank: true only where it looks blank', () => {
  const texts = [null, code('K7M3QX'), null, null, code('P2X9HD'), null, { seen: true }, null];
  const blanks = [true, false, true, false, false, true, false, true];
  const sections = splitPages(texts);
  const labelled = labelBlanks(sections, blanks);
  assert.deepEqual(labelled, [
    { from: 1, to: 1, code: null, issue: 'leading_pages', perPage: [{ page: 1, blank: true }] },
    { from: 2, to: 4, code: { studentId: 'K7M3QX', assignmentId: A }, perPage: [{ page: 2 }, { page: 3, blank: true }, { page: 4 }] },
    { from: 5, to: 6, code: { studentId: 'P2X9HD', assignmentId: A }, perPage: [{ page: 5 }, { page: 6, blank: true }] },
    { from: 7, to: 8, code: null, issue: 'cover_unread', perPage: [{ page: 7 }, { page: 8, blank: true }] },
  ]);
  assert.ok(labelled.every((s, i) => s !== sections[i] && (s.code === null || s.code !== sections[i].code)), 'new objects, code copied');
  assert.ok(sections.every((s) => !('perPage' in s)), 'the sections handed in are not changed');
});

check('detection off (null) labels nothing and keeps every page; a page not judged (null) is not labelled', () => {
  const sections = splitPages([code('K7M3QX'), null, null]);
  assert.deepEqual(labelBlanks(sections, null)[0].perPage, [{ page: 1 }, { page: 2 }, { page: 3 }]);
  assert.deepEqual(labelBlanks(sections, [false, null, true])[0].perPage, [{ page: 1 }, { page: 2 }, { page: 3, blank: true }]);
  assert.deepEqual(labelBlanks([], null), []);
  assert.deepEqual(labelBlanks([], []), []);
});

check('a scan of nothing but blank pages is still every page, in the sections the codes made', () => {
  const texts = [null, code('K7M3QX'), null, null, code('J4R8TW'), null];
  const labelled = labelBlanks(splitPages(texts), texts.map(() => true));
  assert.deepEqual(labelled.map((s) => [s.from, s.to, s.perPage.length]), [[1, 1, 1], [2, 4, 3], [5, 6, 2]]);
  assert.ok(labelled.every((s) => s.perPage.every((p) => p.blank === true)));
});

check('sections not in split.js\'s shape, or a blank list of the wrong length, are a bug: TypeError', () => {
  const sections = splitPages([code('K7M3QX'), null]);
  assert.throws(() => labelBlanks(sections, [true]), TypeError, 'short');
  assert.throws(() => labelBlanks(sections, [true, false, true]), TypeError, 'long');
  assert.throws(() => labelBlanks(sections, ['yes', false]), /page 1/);
  assert.throws(() => labelBlanks(sections, undefined), TypeError);
  assert.throws(() => labelBlanks(null, null), TypeError);
  assert.throws(() => labelBlanks([{ from: 2, to: 3, code: null, issue: 'leading_pages' }], null), TypeError, 'a gap before');
  assert.throws(() => labelBlanks([{ from: 1, to: 2, code: null, issue: 'leading_pages' }, { from: 2, to: 2, code: null, issue: 'leading_pages' }], null), TypeError, 'an overlap');
});

/* ── on or off: the same pages, the same judgements ─────────────────────── */

const ROSTER = { classes: [], students: IDS.map((id) => ({ id, first: 'Fictional', last: id, folderId: `f_${id}` })) };
const ASSIGNMENTS = [{ id: A, title: 'Crucible essay' }];
const PRINTS = [{ id: 'pj_1', at: '2026-12-14T07:52:10-05:00', assignmentId: A, classId: 'c_b', pages: 2, copies: IDS.map((studentId) => ({ studentId })) }];

function sameOnAndOff(texts, blanks) {
  const sections = splitPages(texts);
  const on = labelBlanks(sections, blanks);
  const off = labelBlanks(sections, null);
  assert.equal(on.length, sections.length);
  assert.equal(off.length, sections.length);
  sections.forEach((s, i) => {
    for (const x of [on[i], off[i]]) {
      assert.equal(x.from, s.from); assert.equal(x.to, s.to);
      assert.deepEqual(x.code, s.code); assert.equal(x.issue, s.issue);
      assert.equal(x.perPage.length, s.to - s.from + 1, 'every page of the section, labelled or not');
      assert.deepEqual(x.perPage.map((p) => p.page), Array.from({ length: s.to - s.from + 1 }, (_, k) => s.from + k));
    }
  });
  const count = (list) => list.reduce((sum, s) => sum + s.perPage.length, 0);
  assert.equal(count(on), texts.length);
  assert.equal(count(off), texts.length);
  assert.equal(on.reduce((n, s) => n + s.perPage.filter((p) => p.blank).length, 0), blanks.filter((b) => b === true).length,
    'every page judged blank is labelled, in some section');

  const judged = (list) => classify(list, ROSTER, ASSIGNMENTS, PRINTS).map(({ perPage, ...rest }) => rest);
  const plain = judged(sections);
  assert.deepEqual(judged(on), plain, 'classify() judges the same with blank detection on');
  assert.deepEqual(judged(off), plain, 'classify() judges the same with blank detection off');
  const carried = classify(on, ROSTER, ASSIGNMENTS, PRINTS);
  carried.forEach((c, i) => {
    assert.equal(c.pages, c.perPage.length, 'pages counts the blanks');
    assert.deepEqual(c.perPage, on[i].perPage);
    assert.notEqual(c.perPage, on[i].perPage, 'perPage is copied');
  });
}

check('the page count of every section is the same with blank detection on or off (2,000 random scans of 0–60 pages, seeded)', () => {
  let seed = 20261222;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const kinds = [() => null, () => null, () => null, () => code(IDS[Math.floor(rand() * IDS.length)]), () => ({ seen: true }), () => 'PF2|X'];
  for (let t = 0; t < 2000; t++) {
    const n = Math.floor(rand() * 61);
    const texts = Array.from({ length: n }, () => kinds[Math.floor(rand() * kinds.length)]());
    const blanks = Array.from({ length: n }, () => [true, false, null][Math.floor(rand() * 3)]);
    sameOnAndOff(texts, blanks);
  }
});

check('a class of 30 with a blank back after every cover, and a blank cover: the same sections, counts and judgements on or off', () => {
  const ids = Array.from({ length: 30 }, (_, i) => `ST${String(i + 1).padStart(4, '0')}`);
  const roster = { classes: [], students: ids.map((id) => ({ id, first: 'Fictional', last: id, folderId: `f_${id}` })) };
  const prints = [{ id: 'pj_1', at: '2026-12-14T07:52:10-05:00', assignmentId: A, classId: 'c_b', pages: 2, copies: ids.map((studentId) => ({ studentId })) }];
  const texts = ids.flatMap((id) => [code(id), null]);
  const blanks = texts.map((t, i) => i % 2 === 1 || i === 10);
  const sections = splitPages(texts);
  const on = classify(labelBlanks(sections, blanks), roster, ASSIGNMENTS, prints);
  const off = classify(labelBlanks(sections, null), roster, ASSIGNMENTS, prints);
  assert.equal(on.length, 30);
  assert.deepEqual(on.map((s) => s.pages), off.map((s) => s.pages));
  assert.ok(on.every((s) => s.pages === 2 && s.status === 'ready'), 'a blank back is a page: no section is short');
  assert.equal(on.reduce((n, s) => n + s.pages, 0), 60);
  assert.deepEqual(on.map(({ perPage, ...r }) => r), off.map(({ perPage, ...r }) => r));
});

/* ── nothing is inferred from a blank ───────────────────────────────────── */

const importsOf = (file) => [...readFileSync(file, 'utf8').matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1]);

check('blank.js imports nothing, and neither split.js nor quarantine.js imports it: a blank never starts or ends a section', () => {
  assert.deepEqual(importsOf(join(LOGIC, 'blank.js')), []);
  assert.ok(!importsOf(join(LOGIC, 'split.js')).some((s) => s.includes('blank')));
  assert.ok(!importsOf(join(LOGIC, 'quarantine.js')).some((s) => s.includes('blank')));
  const quarantine = readFileSync(join(LOGIC, 'quarantine.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/\.blank\b/.test(quarantine), 'quarantine.js reads no page\'s blank label');
});

/* ── no code path drops or skips a blank page (the grep) ────────────────── */

/* Lines of code (comments stripped) that name a blank and, on that line or the one before it, filter,
   splice, slice, skip, remove or stop. Each is listed here, by file and its exact code (trimmed, so a
   line that moves still matches and one that changes must be read again), with why it drops no page. */
const COUNTS = 'the PDF check page counting labelled pages for its report; the scan\'s pages are not changed';
const ALLOWED = [
  ['app/shell/roster-csv.js', 'if (all[i].every(blank)) continue;',
    'a blank CSV row (every cell empty) is skipped when a roster is read: a row of a file, not a page'],
  ['app/shell/roster-csv.js', 'const first = all.findIndex((cells) => !cells.every(blank));',
    'the first CSV row that is not blank is the header: rows of a file, not pages'],
  ['app/spike/pdf-check/pdf-check.js', 'tally[n].renders.filter((d) => d !== BLANK_DPI).length === tally[n].got &&',
    'the PDF check page counting a page\'s renders by dpi, to check each page is drawn once at BLANK_DPI'],
  ['app/spike/pdf-check/pdf-check.js', 'tally[n].renders.filter((d) => d === BLANK_DPI).length === 1);',
    'the PDF check page counting a page\'s renders by dpi, to check each page is drawn once at BLANK_DPI'],
  ['app/spike/pdf-check/pdf-check.js', 'const blank = t.results.map((r) => looksBlank(r.histogram));', COUNTS],
  ['app/spike/pdf-check/pdf-check.js', 'const wrong = blank.map((b, i) => (b === want(i) ? null : i + 1)).filter((x) => x !== null);', COUNTS],
  ['app/spike/pdf-check/pdf-check.js', 'detail: `${t.results.length} pages; looks blank: ${blank.filter(Boolean).length}; mislabelled pages [${wrong.join(\', \')}]; ` +', COUNTS],
  ['app/spike/pdf-check/pdf-check.js', '`ink below grey 192 on the pages that should look blank ${range(ink.filter((_, i) => want(i)))}, on the rest ${range(ink.filter((_, i) => !want(i)))}; ` +', COUNTS],
  ['app/spike/pdf-check/pdf-check.js', 'blank: perPage.filter((p) => p.blank).length,', COUNTS],
];
const allowed = (file, code) => ALLOWED.some(([f, c]) => f === file && c === code);
const DROPS = /\.filter\(|\.splice\(|\.slice\(|\.shift\(|\.pop\(|\bcontinue\b|\bbreak\b|\bdelete\b|\.remove\(|\.delete\(|\.findIndex\(|\bexclude/;

function codeLines(src) {
  /* Comments become blank space, so line numbers stay the source's. */
  const stripped = src
    .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`\\])\/\/[^\n]*/g, (m, lead) => lead);
  return stripped.split('\n');
}

function scripts(dir, acc = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) { if (e !== 'vendor') scripts(p, acc); }
    else if (/\.(m?js)$/.test(e)) acc.push(p);
  }
  return acc;
}

check('no code path drops or skips a blank page: every line under app/ that names a blank and filters or skips is listed and explained', () => {
  const found = [];
  for (const file of scripts(APP)) {
    const rel = relative(REPO, file).split(sep).join('/');
    const lines = codeLines(readFileSync(file, 'utf8'));
    lines.forEach((line, i) => {
      if (!/blank/i.test(line)) return;
      if (DROPS.test(line) || DROPS.test(lines[i - 1] || '')) found.push({ file: rel, n: i + 1, code: line.trim() });
    });
  }
  const unexplained = found.filter((f) => !allowed(f.file, f.code)).map((f) => `${f.file}:${f.n}: ${f.code}`);
  assert.deepEqual(unexplained, [], 'a filter or skip on a blank: read it, and either remove it or list it in ALLOWED with why');
  for (const [file, code] of ALLOWED) {
    assert.ok(found.some((f) => f.file === file && f.code === code), `${file}: "${code}" is in ALLOWED but no longer matches: take it out`);
  }
});

check('the grep would catch a page dropped for looking blank', () => {
  const planted = [
    'const kept = pages.filter((p) => !p.blank);',
    'sections.forEach((s) => { s.perPage = s.perPage.filter((p) =>\n  !p.blank); });',
    'for (const r of results) { if (looksBlank(r.histogram)) continue; }',
  ];
  for (const src of planted) {
    const lines = codeLines(src);
    assert.ok(lines.some((l, i) => /blank/i.test(l) && (DROPS.test(l) || DROPS.test(lines[i - 1] || ''))), src);
  }
  assert.ok(!codeLines('/* a blank is never dropped: no .filter( on it */').some((l) => /blank/i.test(l)), 'comments are not code');
});

if (failures) { console.log(`\n${failures} failed`); process.exitCode = 1; }
