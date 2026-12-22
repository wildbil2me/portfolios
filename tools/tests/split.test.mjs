/* The boundary rule (WO-4.3): app/core/logic/split.js cuts a scan's pages into sections. A code starts a
   section, and every page after it belongs to that student until the next code; nothing else is
   inferred (rubricPrint docs/decisions.md §3, docs/qr-spec.md § 2).

   Every case is a hand-made list of what was decoded on each page (a string, null for nothing, or
   { seen: true } for a cover seen but not read, WO-4.12), as
   rubricPrint's packets test does: no scan, no rendering. Every result is also put through `holds()`,
   which checks the work order's three rules on it: each section starts at a page with a code or is the
   leading section; not_ours never starts one and unknown_format / unreadable_payload / a seen page
   always do; and
   every page is in exactly one section (counted page by page, and summed).

   The ids are fictional: the field test's codes and qr-spec.md's examples.

   Run:  node tools/tests/split.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { splitPages } from '../../app/core/logic/split.js';
import { buildPayload, readPayload } from '../../app/core/logic/payload.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LOGIC = join(REPO, 'app', 'core', 'logic');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const ASSIGNMENT = 'a_k3j9x0q2mz';
const STUDENTS = ['K7M3QX', 'P2X9HD', 'J4R8TW', 'C5D9EF', 'D6E2FG', 'E7F3GH', 'F8G4HJ', 's_0a9z8y7x6w'];

/* A cover's code, built by the writer itself, so the test cannot drift from qr-spec.md § 1. */
const cover = (studentId, assignmentId = ASSIGNMENT) => {
  const r = buildPayload(studentId, assignmentId);
  assert.equal(r.ok, true);
  return r.payload;
};
const code = (studentId, assignmentId = ASSIGNMENT) => ({ studentId, assignmentId });

const PASTED_QR = 'https://example.org/a-video-a-student-linked';   // not_ours: a picture in the work
const NEWER_SHEET = 'PF2|K7M3QX|a_k3j9x0q2mz';                       // unknown_format
const BROKEN = 'PF1|K7M3QX|a_k3j9x0q2mz|extra';                       // unreadable_payload, field_count
const EMPTY_FIELD = 'PF1||a_k3j9x0q2mz';                              // unreadable_payload, empty
const SEEN = () => ({ seen: true });                                  // cover_unread: finders, no decode

/* The work order's rules, checked on any split. Returns the sections, so a case can assert more. */
function holds(results) {
  const sections = splitPages(results);
  const n = results.length;

  // Line 3: no page in two sections and none in none, counted page by page and summed.
  const seen = new Array(n + 1).fill(0);
  for (const s of sections) {
    assert.ok(Number.isInteger(s.from) && Number.isInteger(s.to), 'from and to are page numbers');
    assert.ok(s.from >= 1 && s.to <= n && s.from <= s.to, `section ${s.from}–${s.to} is inside 1–${n}`);
    for (let p = s.from; p <= s.to; p++) seen[p]++;
  }
  for (let p = 1; p <= n; p++) assert.equal(seen[p], 1, `page ${p} is in ${seen[p]} sections, not 1`);
  assert.equal(sections.reduce((sum, s) => sum + (s.to - s.from + 1), 0), n, 'the sections sum to the scan');

  // In page order, each starting where the last ended.
  sections.forEach((s, i) => {
    if (i === 0) assert.equal(s.from, 1);
    else assert.equal(s.from, sections[i - 1].to + 1, 'sections are in page order, with no gap');
  });

  // Line 1 and 2: what starts a section is a code that is ours, unknown_format or unreadable_payload, or
  // nothing at all before the first such code; and no page inside a section carries one.
  const starts = (text) => {
    if (text === null) return null;
    if (typeof text === 'object') return { kind: 'cover_unread' };
    const r = readPayload(text);
    return r.kind === 'not_ours' ? null : r;
  };
  sections.forEach((s, i) => {
    const first = starts(results[s.from - 1]);
    if (s.issue === 'leading_pages') {
      assert.equal(i, 0, 'only the first section can be the leading section');
      assert.equal(first, null, 'the leading section does not start at a code');
      assert.equal(s.code, null);
    } else {
      assert.ok(first, `section ${s.from}–${s.to} starts at page ${s.from}, which has a code`);
      if (first.kind === 'ours') {
        assert.deepEqual(s.code, code(first.studentId, first.assignmentId));
        assert.ok(!('issue' in s), 'a section with a code that is ours has no issue');
      } else {
        assert.equal(s.issue, first.kind, `marked ${first.kind}`);
        assert.equal(s.code, null);
      }
    }
    for (let p = s.from + 1; p <= s.to; p++) {
      assert.equal(starts(results[p - 1]), null, `page ${p} has a code but did not start a section`);
    }
    assert.deepEqual(Object.keys(s).sort(), 'issue' in s ? ['code', 'from', 'issue', 'to'] : ['code', 'from', 'to']);
  });
  return sections;
}

/* ── the rule ──────────────────────────────────────────────────────────── */

check('a code starts a section; every page after it is that student\'s until the next code', () => {
  const scan = [cover('K7M3QX'), null, cover('P2X9HD'), null, null, cover('J4R8TW'), null];
  assert.deepEqual(holds(scan), [
    { from: 1, to: 2, code: code('K7M3QX') },
    { from: 3, to: 5, code: code('P2X9HD') },
    { from: 6, to: 7, code: code('J4R8TW') },
  ]);
});

check('nothing else is inferred: a one-page section, a nine-page one and odd counts move no boundary', () => {
  // One section of 1 page, one of 9: no length moves a boundary, and splitPages is given no page but its code.
  const scan = [cover('K7M3QX'), cover('P2X9HD'), ...new Array(8).fill(null), cover('J4R8TW')];
  assert.deepEqual(holds(scan), [
    { from: 1, to: 1, code: code('K7M3QX') },
    { from: 2, to: 10, code: code('P2X9HD') },
    { from: 11, to: 11, code: code('J4R8TW') },
  ]);
  assert.equal(splitPages.length, 1, 'it takes the scan and nothing else: no roster, no page counts');
});

check('the assignment id is carried as read, so a mixed stack keeps each sheet\'s own', () => {
  const scan = [cover('K7M3QX', 'a_k3j9x0q2mz'), null, cover('K7M3QX', 'a_2b3c4d5e6f'), null];
  assert.deepEqual(holds(scan), [
    { from: 1, to: 2, code: code('K7M3QX', 'a_k3j9x0q2mz') },
    { from: 3, to: 4, code: code('K7M3QX', 'a_2b3c4d5e6f') },
  ]);
});

/* ── every way it goes wrong ───────────────────────────────────────────── */

check('no codes at all: the whole scan is one leading section', () => {
  assert.deepEqual(holds([null, null, null, null]), [{ from: 1, to: 4, code: null, issue: 'leading_pages' }]);
  assert.deepEqual(holds([null]), [{ from: 1, to: 1, code: null, issue: 'leading_pages' }]);
});

check('an empty scan: no sections', () => {
  assert.deepEqual(holds([]), []);
});

check('pages before the first code are one leading section, and go to nobody', () => {
  assert.deepEqual(holds([null, null, cover('K7M3QX'), null]), [
    { from: 1, to: 2, code: null, issue: 'leading_pages' },
    { from: 3, to: 4, code: code('K7M3QX') },
  ]);
});

check('a code on every page: one section per page', () => {
  const scan = STUDENTS.map((s) => cover(s));
  const sections = holds(scan);
  assert.equal(sections.length, STUDENTS.length);
  sections.forEach((s, i) => assert.deepEqual(s, { from: i + 1, to: i + 1, code: code(STUDENTS[i]) }));
});

check('a code on the last page: a one-page section at the end', () => {
  assert.deepEqual(holds([cover('K7M3QX'), null, null, cover('P2X9HD')]), [
    { from: 1, to: 3, code: code('K7M3QX') },
    { from: 4, to: 4, code: code('P2X9HD') },
  ]);
  assert.deepEqual(holds([null, null, cover('P2X9HD')]), [
    { from: 1, to: 2, code: null, issue: 'leading_pages' },
    { from: 3, to: 3, code: code('P2X9HD') },
  ]);
});

check('a student\'s QR pasted into their work (not_ours) is a picture: it starts nothing', () => {
  assert.equal(readPayload(PASTED_QR).kind, 'not_ours');
  const scan = [cover('K7M3QX'), PASTED_QR, null, cover('P2X9HD'), null, PASTED_QR];
  assert.deepEqual(holds(scan), [
    { from: 1, to: 3, code: code('K7M3QX') },
    { from: 4, to: 6, code: code('P2X9HD') },
  ]);
  // Before the first cover, too: it does not turn leading pages into a section of their own.
  assert.deepEqual(holds([PASTED_QR, null, cover('K7M3QX')]), [
    { from: 1, to: 2, code: null, issue: 'leading_pages' },
    { from: 3, to: 3, code: code('K7M3QX') },
  ]);
  // Every kind of not_ours from qr-spec.md § 2 rule 2: case, a leading space, an empty decode.
  for (const t of ['pf1|K7M3QX|a_k3j9x0q2mz', ' PF1|K7M3QX|a_k3j9x0q2mz', '', 'hello']) {
    assert.equal(readPayload(t).kind, 'not_ours');
    assert.deepEqual(holds([cover('K7M3QX'), t]), [{ from: 1, to: 2, code: code('K7M3QX') }], JSON.stringify(t));
  }
});

check('a PF2 sheet (unknown_format) starts a section, marked, and keeps the next pages from the previous student', () => {
  assert.equal(readPayload(NEWER_SHEET).kind, 'unknown_format');
  const scan = [cover('K7M3QX'), null, NEWER_SHEET, null, null, cover('P2X9HD'), null];
  assert.deepEqual(holds(scan), [
    { from: 1, to: 2, code: code('K7M3QX') },
    { from: 3, to: 5, code: null, issue: 'unknown_format' },
    { from: 6, to: 7, code: code('P2X9HD') },
  ]);
  for (const t of ['PF2', 'PF', 'PF10|K7M3QX|a_k3j9x0q2mz', 'PF1:K7M3QX']) {
    assert.deepEqual(holds([cover('K7M3QX'), t, null]),
      [{ from: 1, to: 1, code: code('K7M3QX') }, { from: 2, to: 3, code: null, issue: 'unknown_format' }], t);
  }
});

check('an unreadable payload starts a section, marked, and keeps the next pages from the previous student', () => {
  for (const t of [BROKEN, EMPTY_FIELD, 'PF1|K7M3QX', 'PF1|K7 M3QX|a_k3j9x0q2mz', `PF1|${'S'.repeat(25)}|A`,
    'PF1|K7M3QX|a_k3j9x0q2mz\n']) {
    assert.equal(readPayload(t).kind, 'unreadable_payload', JSON.stringify(t));
    assert.deepEqual(holds([cover('K7M3QX'), null, t, null, cover('P2X9HD')]), [
      { from: 1, to: 2, code: code('K7M3QX') },
      { from: 3, to: 4, code: null, issue: 'unreadable_payload' },
      { from: 5, to: 5, code: code('P2X9HD') },
    ], JSON.stringify(t));
  }
});

check('a page seen but not read starts a cover_unread section, and the pages after it stay in it (WO-4.12)', () => {
  const scan = [cover('K7M3QX'), null, SEEN(), null, null, cover('P2X9HD'), null];
  assert.deepEqual(holds(scan), [
    { from: 1, to: 2, code: code('K7M3QX') },
    { from: 3, to: 5, code: null, issue: 'cover_unread' },
    { from: 6, to: 7, code: code('P2X9HD') },
  ]);
  // On page 1 it is not leading pages; after leading pages it is its own; on the last page, one page.
  assert.deepEqual(holds([SEEN(), null]), [{ from: 1, to: 2, code: null, issue: 'cover_unread' }]);
  assert.deepEqual(holds([null, SEEN(), null, cover('K7M3QX')]), [
    { from: 1, to: 1, code: null, issue: 'leading_pages' },
    { from: 2, to: 3, code: null, issue: 'cover_unread' },
    { from: 4, to: 4, code: code('K7M3QX') },
  ]);
  assert.deepEqual(holds([cover('K7M3QX'), null, SEEN()]), [
    { from: 1, to: 2, code: code('K7M3QX') },
    { from: 3, to: 3, code: null, issue: 'cover_unread' },
  ]);
  // Two in a row are two sections: each may be a cover, and merging is the teacher's (WO-4.8).
  assert.deepEqual(holds([cover('K7M3QX'), SEEN(), SEEN(), null]), [
    { from: 1, to: 1, code: code('K7M3QX') },
    { from: 2, to: 2, code: null, issue: 'cover_unread' },
    { from: 3, to: 4, code: null, issue: 'cover_unread' },
  ]);
});

check('a seen page is exactly { seen: true }: { seen: false }, a truthy seen, an extra key or an array is a bug, and throws', () => {
  for (const bad of [{ seen: false }, { seen: 1 }, { seen: 'yes' }, {}, { seen: true, text: 'PF1|K7M3QX|a_k3j9x0q2mz' },
    { page: 3, seen: true }, [true], { path: 'seen' }]) {
    assert.throws(() => splitPages([cover('K7M3QX'), bad]), /page 2/, JSON.stringify(bad));
  }
});

check('readScan()\'s results map onto splitPages: a seen page is { seen: true }, the rest their text', () => {
  const pages = [
    { page: 1, text: cover('K7M3QX'), path: 'crop' }, { page: 2, text: null, path: 'none' },
    { page: 3, text: null, path: 'seen' }, { page: 4, text: null, path: 'none' },
    { page: 5, text: cover('P2X9HD'), path: 'deep' },
  ];
  assert.deepEqual(holds(pages.map((p) => (p.path === 'seen' ? { seen: true } : p.text))), [
    { from: 1, to: 2, code: code('K7M3QX') },
    { from: 3, to: 4, code: null, issue: 'cover_unread' },
    { from: 5, to: 5, code: code('P2X9HD') },
  ]);
});

check('a quarantining code before the first cover is its own section, not part of the leading one', () => {
  assert.deepEqual(holds([null, BROKEN, null, cover('K7M3QX')]), [
    { from: 1, to: 1, code: null, issue: 'leading_pages' },
    { from: 2, to: 3, code: null, issue: 'unreadable_payload' },
    { from: 4, to: 4, code: code('K7M3QX') },
  ]);
  // On page 1 there are no leading pages at all.
  assert.deepEqual(holds([NEWER_SHEET, null]), [{ from: 1, to: 2, code: null, issue: 'unknown_format' }]);
});

check('two codes for the same student in a row (duplicate_code, for WO-4.5): two sections, never merged', () => {
  // The second may be a misread of a neighbour's code (rubricPrint packets.mjs), so the split keeps both
  // as they are, with no issue of its own: holding them is quarantine's (WO-4.5), merging is the teacher's.
  const scan = [cover('K7M3QX'), null, cover('K7M3QX'), null, cover('P2X9HD'), null];
  assert.deepEqual(holds(scan), [
    { from: 1, to: 2, code: code('K7M3QX') },
    { from: 3, to: 4, code: code('K7M3QX') },
    { from: 5, to: 6, code: code('P2X9HD') },
  ]);
  // Back to back with no page between them, too.
  assert.deepEqual(holds([cover('K7M3QX'), cover('K7M3QX'), null]), [
    { from: 1, to: 1, code: code('K7M3QX') },
    { from: 2, to: 3, code: code('K7M3QX') },
  ]);
});

check('a scan of 210 pages: 30 students, every page accounted for', () => {
  // 30 covers on a 7-page assignment, with what a real stack brings: lined paper added, a pasted QR,
  // a sheet from a newer build, a broken code, two pages ahead of the first cover.
  const ids = Array.from({ length: 30 }, (_, i) => `ST${String(i).padStart(4, '0')}`);
  const scan = [null, null];
  ids.forEach((id, i) => {
    scan.push(cover(id), null, i % 5 === 0 ? PASTED_QR : null, null, null, null);
    if (i % 3 === 0) scan.push(null);                     // lined paper
  });
  scan.splice(100, 0, NEWER_SHEET, null);
  scan.splice(150, 0, BROKEN);
  while (scan.length < 210) scan.push(null);
  assert.equal(scan.length, 210);

  const sections = holds(scan);
  assert.equal(sections.reduce((sum, s) => sum + (s.to - s.from + 1), 0), 210);
  assert.equal(sections.filter((s) => s.code).length, 30);
  assert.deepEqual(sections.filter((s) => s.code).map((s) => s.code.studentId), ids);
  assert.deepEqual(sections.filter((s) => s.issue).map((s) => s.issue),
    ['leading_pages', 'unknown_format', 'unreadable_payload']);
  assert.deepEqual(sections[0], { from: 1, to: 2, code: null, issue: 'leading_pages' });
  assert.equal(sections.at(-1).to, 210);
});

check('any scan at all keeps the rules (2,000 random scans of 0–60 pages, seeded)', () => {
  let seed = 20261216;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const kinds = [() => null, () => null, () => null, () => cover(STUDENTS[Math.floor(rand() * STUDENTS.length)]),
    () => PASTED_QR, () => NEWER_SHEET, () => BROKEN, () => '', SEEN];
  for (let t = 0; t < 2000; t++) {
    const n = Math.floor(rand() * 61);
    holds(Array.from({ length: n }, () => kinds[Math.floor(rand() * kinds.length)]()));
  }
});

check('the input is a list of strings and nulls; anything else is a bug, and throws', () => {
  assert.throws(() => splitPages(null), TypeError);
  assert.throws(() => splitPages('PF1|K7M3QX|a_k3j9x0q2mz'), TypeError);
  assert.throws(() => splitPages([cover('K7M3QX'), undefined]), /page 2/);
  assert.throws(() => splitPages([{ page: 1, text: cover('K7M3QX') }]), TypeError);
  assert.throws(() => splitPages([42]), TypeError);
});

check('the scan given is not changed', () => {
  const scan = [null, cover('K7M3QX'), PASTED_QR, BROKEN, { seen: true }];
  const copy = structuredClone(scan);
  holds(scan);
  assert.deepEqual(scan, copy);
});

/* ── the seam: split.js imports only inside app/core/logic/ ─────────────── */

check('split.js imports only inside app/core/logic/', () => {
  const src = readFileSync(join(LOGIC, 'split.js'), 'utf8');
  const specs = [...src.matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
  assert.deepEqual(specs, ['./payload.js']);
  for (const s of specs) {
    const rel = relative(LOGIC, resolve(LOGIC, s));
    assert.ok(!rel.startsWith('..') && !rel.includes(sep), `${s} resolves outside app/core/logic/`);
  }
});

if (failures) { console.log(`\n${failures} failed`); process.exitCode = 1; }
