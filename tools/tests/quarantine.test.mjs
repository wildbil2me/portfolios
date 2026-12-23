/* Quarantine, don't refuse (WO-4.5): app/core/logic/quarantine.js judges each section of a split ready or
   unresolved, with the reason by name. The run always finishes: an absent student holds nothing back.

   Every case is a hand-made list of sections in splitPages()'s shape, or a hand-made scan put through
   splitPages() itself, with a hand-made roster snapshot, assignment list and print records: no scan, no
   rendering. The names and ids are fictional.

   Run:  node tools/tests/quarantine.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classify, REASONS } from '../../app/core/logic/quarantine.js';
import { splitPages } from '../../app/core/logic/split.js';
import { buildPayload } from '../../app/core/logic/payload.js';
import { tally } from '../../app/core/logic/tally.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LOGIC = join(REPO, 'app', 'core', 'logic');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const A = 'a_k3j9x0q2mz';          // the assignment
const B = 'a_2b3c4d5e6f';          // another one
const CLASS = 'c_blockb';

/* A roster snapshot (core-contract.md § 2a). `dropped` is in students but on no class. */
const student = (id, first, last, folderId = `f_${id}`) => ({ id, first, last, folderId });
const ROSTER = {
  classes: [{ id: CLASS, label: 'Block B', roster: ['K7M3QX', 'P2X9HD', 'J4R8TW', 'C5D9EF'] }],
  students: [
    student('K7M3QX', 'Joy', 'Adeyemi'),
    student('P2X9HD', 'Tomas', 'Brandt'),
    student('J4R8TW', 'Ines', 'Castillo'),
    student('C5D9EF', 'Omar', 'Duarte'),
    student('D6E2FG', 'Lena', 'Ekdahl'),          // dropped: on no class, still in students
    student('E7F3GH', 'Ravi', 'Feld', null),       // no folder
    { id: 'F8G4HJ', first: 'Mia', last: 'Gant' },  // no folder: the field absent
  ],
};
const ASSIGNMENTS = [{ id: A, title: 'Crucible essay' }, { id: B, title: 'Lab report' }];

/* A print job (data-model.md § The block). */
const job = (id, ids, { pages = 2, at = '2026-12-14T07:52:10-05:00', assignmentId = A, classId = CLASS, ...rest } = {}) =>
  ({ id, at, assignmentId, classId, pages, copies: ids.map((studentId) => ({ studentId })), ...rest });
const PRINTS = [job('pj_1', ['K7M3QX', 'P2X9HD', 'J4R8TW', 'C5D9EF', 'D6E2FG', 'E7F3GH', 'F8G4HJ'])];

const sec = (from, to, studentId, assignmentId = A) => ({ from, to, code: { studentId, assignmentId } });
const one = (s, prints = PRINTS, roster = ROSTER) => classify([s], roster, ASSIGNMENTS, prints)[0];

/* Every result keeps the shape quarantine.js promises. */
function shaped(results, sections) {
  assert.equal(results.length, sections.length);
  results.forEach((r, i) => {
    assert.equal(r.from, sections[i].from);
    assert.equal(r.to, sections[i].to);
    assert.equal(r.pages, r.to - r.from + 1);
    assert.deepEqual(r.code, sections[i].code);
    assert.ok(r.code === null || r.code !== sections[i].code, 'code is a copy');
    assert.equal(r.status, r.reasons.length ? 'unresolved' : 'ready');
    if (r.status === 'unresolved') assert.equal(r.reason, r.reasons[0]);
    else assert.ok(!('reason' in r));
    assert.deepEqual(r.reasons, REASONS.filter((x) => r.reasons.includes(x)), 'reasons in REASONS order');
    assert.ok(Array.isArray(r.flags));
  });
  return results;
}
const run = (sections, prints = PRINTS, roster = ROSTER) => shaped(classify(sections, roster, ASSIGNMENTS, prints), sections);

/* ── a clean section ────────────────────────────────────────────────────── */

check('a known student, a known assignment, a folder, the printed pages or more: ready', () => {
  const [r] = run([sec(1, 2, 'K7M3QX')]);
  assert.deepEqual(r, { from: 1, to: 2, pages: 2, code: { studentId: 'K7M3QX', assignmentId: A },
    status: 'ready', reasons: [], flags: [], printed: 2, norm: null });
});

/* ── each reason ────────────────────────────────────────────────────────── */

check('leading_pages, unknown_format, unreadable_payload, cover_unread: split.js\'s issues are held, by name', () => {
  for (const issue of ['leading_pages', 'unknown_format', 'unreadable_payload', 'cover_unread']) {
    const [r] = run([{ from: 1, to: 3, code: null, issue }]);
    assert.equal(r.status, 'unresolved');
    assert.deepEqual(r.reasons, [issue]);
    assert.equal(r.reason, issue);
    assert.equal(r.printed, null);
  }
  // Straight from a scan: two pages before the first cover, a PF2 sheet, a broken code.
  const cover = (s) => buildPayload(s, A).payload;
  const scan = [null, null, cover('K7M3QX'), null, 'PF2|P2X9HD|a_k3j9x0q2mz', null, 'PF1|J4R8TW||x', null];
  const rs = run(splitPages(scan));
  assert.deepEqual(rs.map((r) => [r.from, r.to, r.status, r.reason]), [
    [1, 2, 'unresolved', 'leading_pages'],
    [3, 4, 'ready', undefined],
    [5, 6, 'unresolved', 'unknown_format'],
    [7, 8, 'unresolved', 'unreadable_payload'],
  ]);
});

check('unknown_student: a code whose student is in students nowhere', () => {
  const r = one(sec(1, 2, 'ZZ9999'));
  assert.equal(r.status, 'unresolved');
  assert.deepEqual(r.reasons, ['unknown_student']);
  // An other-year student is the same thing: not in this year's students. No year is read.
  const lastYear = { classes: [], students: [student('Y2025A', 'Old', 'Year')] };
  assert.deepEqual(one(sec(1, 2, 'Y2025A'), [], lastYear).reasons, []);
  assert.deepEqual(one(sec(1, 2, 'Y2025A'), []).reasons, ['unknown_student']);
});

check('a dropped student\'s late work is ready, not unknown_student', () => {
  assert.equal(ROSTER.classes.some((c) => c.roster.includes('D6E2FG')), false, 'on no class');
  const r = one(sec(1, 2, 'D6E2FG'));
  assert.equal(r.status, 'ready');
  assert.deepEqual(r.reasons, []);
});

check('unknown_assignment: a code whose assignment the shell does not know', () => {
  const r = one(sec(1, 2, 'K7M3QX', 'a_nothere00'));
  assert.deepEqual(r.reasons, ['unknown_assignment']);
});

check('duplicate_code: the same student and assignment twice in one scan, both held', () => {
  const rs = run([sec(1, 2, 'K7M3QX'), sec(3, 4, 'P2X9HD'), sec(5, 6, 'K7M3QX'), sec(7, 8, 'J4R8TW')]);
  assert.deepEqual(rs.map((r) => r.reasons), [['duplicate_code'], [], ['duplicate_code'], []]);
  // Back to back, as split.js leaves them.
  assert.deepEqual(run([sec(1, 2, 'K7M3QX'), sec(3, 4, 'K7M3QX')]).map((r) => r.reason),
    ['duplicate_code', 'duplicate_code']);
  // The same student on two assignments is two sheets, not a duplicate.
  const prints = [...PRINTS, job('pj_b', ['K7M3QX'], { assignmentId: B })];
  assert.deepEqual(run([sec(1, 2, 'K7M3QX'), sec(3, 4, 'K7M3QX', B)], prints).map((r) => r.status),
    ['ready', 'ready']);
});

check('suspicious_length, firm: fewer pages than printed is held', () => {
  const prints = [job('pj_1', ['K7M3QX'], { pages: 4 })];
  const short = one(sec(1, 3, 'K7M3QX'), prints);
  assert.deepEqual(short.reasons, ['suspicious_length']);
  assert.equal(short.printed, 4);
  assert.ok(!('swallowed' in short));
  assert.equal(one(sec(1, 4, 'K7M3QX'), prints).status, 'ready', 'exactly the printed count');
  assert.equal(one(sec(1, 6, 'K7M3QX'), prints).status, 'ready', 'more is lined paper');
});

check('suspicious_length, firm: a padded copy\'s minimum is pages, not pages + 1', () => {
  const prints = [job('pj_1', ['K7M3QX'], { pages: 3, padded: true })];
  const three = one(sec(1, 3, 'K7M3QX'), prints);
  assert.equal(three.status, 'ready', 'the padding blank left behind loses no work');
  assert.equal(three.printed, 3);
  assert.deepEqual(one(sec(1, 2, 'K7M3QX'), prints).reasons, ['suspicious_length']);
});

check('suspicious_length, firm: the newest print job\'s pages, reprints included', () => {
  // A first print of 4 pages, then a newer job of 2 (a shortened prompt) for the same student.
  const older = job('pj_1', ['K7M3QX', 'P2X9HD'], { pages: 4, at: '2026-12-14T07:52:10-05:00' });
  const newer = job('pj_2', ['K7M3QX'], { pages: 2, at: '2026-12-15T08:00:00-05:00', reprintOf: 'pj_1' });
  assert.equal(one(sec(1, 2, 'K7M3QX'), [older, newer]).printed, 2);
  assert.equal(one(sec(1, 2, 'K7M3QX'), [newer, older]).printed, 2, 'by `at`, not by list order');
  assert.equal(one(sec(1, 2, 'P2X9HD'), [older, newer]).printed, 4, 'only jobs that printed this student');
  // `at` is compared as a moment: 07:00 at -08:00 is later than 09:00 at -05:00.
  const west = job('pj_w', ['K7M3QX'], { pages: 5, at: '2026-12-15T07:00:00-08:00' });
  const east = job('pj_e', ['K7M3QX'], { pages: 3, at: '2026-12-15T09:00:00-05:00' });
  assert.equal(one(sec(1, 9, 'K7M3QX'), [west, east]).printed, 5);
  // A tie goes to the job written later.
  const twin = job('pj_t', ['K7M3QX'], { pages: 6, at: older.at });
  assert.equal(one(sec(1, 9, 'K7M3QX'), [older, twin]).printed, 6);
  // Another assignment's print is not this one's.
  assert.equal(one(sec(1, 1, 'K7M3QX'), [job('pj_b', ['K7M3QX'], { assignmentId: B, pages: 4 })]).printed, null);
});

check('no print record for the student and assignment: no short check, no reason invented', () => {
  const r = one(sec(1, 1, 'K7M3QX'), []);
  assert.equal(r.status, 'ready');
  assert.equal(r.printed, null);
});

check('suspicious_length, soft: longer than the class norm is ready, with a flag', () => {
  // Everyone printed is in the scan, so J4R8TW's 5 pages against a norm of 2 swallowed nobody.
  const four = [job('pj_4', ['K7M3QX', 'P2X9HD', 'J4R8TW', 'C5D9EF'])];
  const sections = [sec(1, 2, 'K7M3QX'), sec(3, 4, 'P2X9HD'), sec(5, 9, 'J4R8TW'), sec(10, 11, 'C5D9EF')];
  const rs = run(sections, four);
  assert.deepEqual(rs.map((r) => r.norm), [2, 2, 2, 2]);
  assert.deepEqual(rs[2].flags, ['longer_than_norm']);
  assert.equal(rs[2].status, 'ready', 'lined paper is flagged, not held');
  assert.deepEqual(rs.filter((r, i) => i !== 2).map((r) => r.flags), [[], [], []]);
});

check('the norm: the upper median of the assignment\'s coded sections, from 3 of them', () => {
  // Two sections: no norm, nothing long.
  const four = [job('pj_4', ['K7M3QX', 'P2X9HD', 'J4R8TW', 'C5D9EF'])];
  const two = run([sec(1, 2, 'K7M3QX'), sec(3, 12, 'P2X9HD')]);
  assert.deepEqual(two.map((r) => [r.norm, r.flags, r.status]), [[null, [], 'ready'], [null, [], 'ready']]);
  // Lengths 2, 3, 4, 9: upper median 4. Only 9 is long; a mean (4.5) would say the same, a mode nothing.
  const rs = run([sec(1, 2, 'K7M3QX'), sec(3, 5, 'P2X9HD'), sec(6, 9, 'J4R8TW'), sec(10, 18, 'C5D9EF')], four);
  assert.deepEqual(rs.map((r) => r.norm), [4, 4, 4, 4]);
  assert.deepEqual(rs.map((r) => r.flags.length), [0, 0, 0, 1]);
  // Per assignment: B's long sections do not move A's norm.
  const prints = [...PRINTS, job('pj_b', ['K7M3QX', 'P2X9HD', 'J4R8TW'], { assignmentId: B, pages: 6 })];
  const mixed = run([sec(1, 2, 'K7M3QX'), sec(3, 4, 'P2X9HD'), sec(5, 6, 'J4R8TW'),
    sec(7, 12, 'K7M3QX', B), sec(13, 18, 'P2X9HD', B), sec(19, 24, 'J4R8TW', B)], prints);
  assert.deepEqual(mixed.map((r) => r.norm), [2, 2, 2, 6, 6, 6]);
  assert.ok(mixed.every((r) => r.status === 'ready' && r.flags.length === 0));
});

check('WO-4.9: in a scan of two assignments across three classes, a section is long only against its own assignment', () => {
  // Three classes, each with its own students; A printed (2 pages) to all three, B (4 pages) to two.
  const ids = ['M1A2B3', 'M2C3D4', 'M3E4F5', 'M4G5H6', 'M5J6K7', 'M6L7M8', 'M7N8P9', 'M8Q9R2', 'M9S2T3'];
  const roster = {
    classes: [{ id: 'c_one', label: 'Block 1', roster: ids.slice(0, 3) }, { id: 'c_two', label: 'Block 2', roster: ids.slice(3, 6) },
      { id: 'c_three', label: 'Block 3', roster: ids.slice(6) }],
    students: ids.map((id, k) => student(id, 'First' + k, 'Last' + k)),
  };
  const prints = [
    job('pj_a1', ids.slice(0, 3), { classId: 'c_one' }), job('pj_a2', ids.slice(3, 6), { classId: 'c_two' }),
    job('pj_a3', ids.slice(6), { classId: 'c_three' }),
    job('pj_b1', ids.slice(0, 3), { assignmentId: B, classId: 'c_one', pages: 4 }),
    job('pj_b2', ids.slice(3, 6), { assignmentId: B, classId: 'c_two', pages: 4 }),
  ];
  // The stack, mixed as make-ups come in: A is 2, 2, 2, 2 and one 3; B is 4, 4, 4 and one 5.
  const plan = [[ids[0], A, 2], [ids[3], B, 4], [ids[6], A, 2], [ids[1], B, 4], [ids[4], A, 3], [ids[7], A, 2],
    [ids[2], B, 5], [ids[5], B, 4], [ids[8], A, 2]];
  let page = 1;
  const sections = plan.map(([id, a, n]) => { const s = sec(page, page + n - 1, id, a); page += n; return s; });
  const rs = classify(sections, roster, ASSIGNMENTS, prints);
  shaped(rs, sections);

  // The lengths are chosen so a whole-scan norm would judge otherwise: its upper median is 3, against
  // which every B section is long and A's 3 is not.
  const all = sections.map((s) => s.to - s.from + 1).sort((x, y) => x - y);
  const whole = all[Math.floor(all.length / 2)];
  assert.equal(whole, 3);
  assert.deepEqual(rs.map((r) => r.pages > whole), [false, true, false, true, false, false, true, true, false]);

  // Per assignment: A's norm is 2 and B's is 4, so A's 3 and B's 5 are long, and nothing else.
  assert.deepEqual(rs.map((r) => r.norm), [2, 4, 2, 4, 2, 2, 4, 4, 2]);
  assert.deepEqual(rs.map((r) => r.flags), [[], [], [], [], ['longer_than_norm'], [], ['longer_than_norm'], [], []]);
  // Long is soft, and nobody is short of their own print: every section is ready.
  assert.ok(rs.every((r) => r.status === 'ready'), rs.map((r) => r.reasons).join(' / '));
  assert.deepEqual(rs.map((r) => r.printed), [2, 4, 2, 4, 2, 2, 4, 4, 2]);
  tally(rs, page - 1);
});

check('may_hold_missing, soft: a section long enough to hold a missing classmate is flagged, naming them, not held', () => {
  // J4R8TW's cover went unread, or J4R8TW is absent and P2X9HD wrote a lot: from length alone the two look
  // the same, so P2X9HD's 6 pages (norm 2) stay ready, flagged, with J4R8TW named for the review.
  const sections = [sec(1, 2, 'K7M3QX'), sec(3, 8, 'P2X9HD'), sec(9, 10, 'C5D9EF'), sec(11, 12, 'D6E2FG'),
    sec(13, 14, 'F8G4HJ')];
  const prints = [job('pj_1', ['K7M3QX', 'P2X9HD', 'J4R8TW', 'C5D9EF', 'D6E2FG', 'F8G4HJ'])];
  const roster = { ...ROSTER, students: ROSTER.students.map((s) => ({ ...s, folderId: `f_${s.id}` })) };
  const rs = run(sections, prints, roster);
  assert.equal(rs[1].status, 'ready', 'a guess from length never holds a section');
  assert.deepEqual(rs[1].reasons, []);
  assert.deepEqual(rs[1].flags, ['longer_than_norm', 'may_hold_missing']);
  assert.deepEqual(rs[1].swallowed, ['J4R8TW'], 'the missing classmate is named on the flagged section');
  assert.ok(rs.every((r) => r.status === 'ready'));
  assert.ok(rs.filter((r, i) => i !== 1).every((r) => !('swallowed' in r)));
});

check('an absent student next to a long writer holds nothing back', () => {
  // 30 printed a 4-page assignment; ST0005 is absent, and ST0004 added five pages of lined paper (9 >= 2 x 4).
  const ids = Array.from({ length: 30 }, (_, i) => `ST${String(i).padStart(4, '0')}`);
  const roster = { classes: [{ id: CLASS, label: 'Block B', roster: ids }],
    students: ids.map((id, i) => student(id, `First${i}`, `Last${i}`)) };
  const prints = [job('pj_30', ids, { pages: 4 })];
  const scan = [];
  ids.forEach((id, i) => {
    if (i === 5) return;                                   // absent
    scan.push(buildPayload(id, A).payload, ...new Array(i === 4 ? 8 : 3).fill(null));
  });
  const rs = run(splitPages(scan), prints, roster);
  assert.equal(rs.length, 29);
  assert.equal(rs.filter((r) => r.status === 'unresolved').length, 0, 'nothing is held');
  const long = rs.find((r) => r.code.studentId === 'ST0004');
  assert.deepEqual(long.flags, ['longer_than_norm', 'may_hold_missing']);
  assert.deepEqual(long.swallowed, ['ST0005']);
});

check('a long section with no missing neighbour has swallowed nobody: a soft flag, not held', () => {
  // As above, but J4R8TW is in the scan: P2X9HD's 6 pages are lined paper.
  const sections = [sec(1, 2, 'K7M3QX'), sec(3, 8, 'P2X9HD'), sec(9, 10, 'J4R8TW'), sec(11, 12, 'C5D9EF')];
  const prints = [job('pj_1', ['K7M3QX', 'P2X9HD', 'J4R8TW', 'C5D9EF'])];
  const rs = run(sections, prints);
  assert.equal(rs[1].status, 'ready');
  assert.deepEqual(rs[1].flags, ['longer_than_norm']);
  // A missing student printed in ANOTHER class of the same assignment is not this one's neighbour.
  const other = job('pj_2', ['ZZ0001'], { classId: 'c_blockd' });
  const rs2 = run(sections, [...prints, other]);
  assert.equal(rs2[1].status, 'ready');
  assert.deepEqual(rs2[1].flags, ['longer_than_norm']);
  // Not long enough to hold two: 2 × norm is the line (rubricPrint packets.mjs).
  const nearly = [sec(1, 2, 'K7M3QX'), sec(3, 5, 'P2X9HD'), sec(6, 7, 'C5D9EF')];
  const rs3 = run(nearly, prints);
  assert.equal(rs3[1].status, 'ready', '3 pages against a norm of 2, J4R8TW missing: lined paper');
  assert.deepEqual(rs3[1].flags, ['longer_than_norm']);
});

check('no_folder: a known student with no folder now is held; a null folder and an absent one alike', () => {
  assert.deepEqual(one(sec(1, 2, 'E7F3GH')).reasons, ['no_folder']);
  assert.deepEqual(one(sec(1, 2, 'F8G4HJ')).reasons, ['no_folder']);
  const blank = { classes: [], students: [student('K7M3QX', 'Joy', 'Adeyemi', '')] };
  assert.deepEqual(one(sec(1, 2, 'K7M3QX'), PRINTS, blank).reasons, ['no_folder']);
});

/* ── a cover seen but not read (WO-4.12) ─────────────────────────────────── */

/* The arithmetic is WO-4.6's tally() (app/core/logic/tally.js, tools/tests/tally.test.mjs): it throws unless
   every page is in exactly one section and the ready pages plus the unresolved pages are the pages scanned.
   It replaced the hand-written balances() this file held until it existed. */

check('a page seen but not read: its section is held as cover_unread, never ready, and the pages balance', () => {
  const cover = (s) => buildPayload(s, A).payload;
  const scan = [cover('K7M3QX'), null, { seen: true }, null, cover('J4R8TW'), null, cover('C5D9EF'), null];
  const rs = run(splitPages(scan));
  assert.deepEqual(rs.map((r) => [r.from, r.to, r.status, r.reason ?? null]), [
    [1, 2, 'ready', null],
    [3, 4, 'unresolved', 'cover_unread'],
    [5, 6, 'ready', null],
    [7, 8, 'ready', null],
  ]);
  assert.deepEqual(rs[1].reasons, ['cover_unread']);
  assert.deepEqual([rs[1].code, rs[1].printed, rs[1].norm, rs[1].flags], [null, null, null, []]);
  assert.deepEqual(tally(rs, scan.length), { scanned: 8, ready: 6, unresolved: 2 });
  // Held whatever the roster, the prints and the assignments say: there is no one to judge it against.
  for (const [roster, prints] of [[ROSTER, []], [{ classes: [], students: [] }, PRINTS]]) {
    const r = classify([{ from: 1, to: 9, code: null, issue: 'cover_unread' }], roster, [], prints)[0];
    assert.equal(r.status, 'unresolved');
    assert.equal(r.reason, 'cover_unread');
  }
});

check('a class of 30 with one cover defaced: the seen page holds its own pages, and the student before is not long', () => {
  // 30 printed a 3-page assignment; ST0012's cover is defaced. Seen, its pages are its own section,
  // held. Not seen (null), they join ST0011's, which comes back 6 pages and flagged may_hold_missing.
  const ids = Array.from({ length: 30 }, (_, i) => `ST${String(i).padStart(4, '0')}`);
  const roster = { classes: [{ id: CLASS, label: 'Block B', roster: ids }],
    students: ids.map((id, i) => student(id, `First${i}`, `Last${i}`)) };
  const prints = [job('pj_30', ids, { pages: 3 })];
  const cover = (s) => buildPayload(s, A).payload;
  const scanWith = (unread) => ids.flatMap((id, i) => [i === 12 ? unread : cover(id), null, null]);

  const seen = scanWith({ seen: true });
  const rs = run(splitPages(seen), prints, roster);
  assert.equal(rs.length, 30);
  assert.deepEqual(rs.filter((r) => r.status === 'unresolved').map((r) => [r.from, r.to, r.reason]), [[37, 39, 'cover_unread']]);
  assert.equal(rs.filter((r) => r.status === 'ready').length, 29);
  assert.ok(rs.every((r) => r.flags.length === 0), 'nobody long');
  assert.deepEqual(tally(rs, seen.length), { scanned: 90, ready: 87, unresolved: 3 });

  const missed = scanWith(null);
  const before = run(splitPages(missed), prints, roster);
  const st11 = before.find((r) => r.code && r.code.studentId === 'ST0011');
  assert.deepEqual([st11.pages, st11.flags, st11.swallowed], [6, ['longer_than_norm', 'may_hold_missing'], ['ST0012']],
    'the length flag is what is left when the cover is not seen');
  assert.deepEqual(tally(before, missed.length), { scanned: 90, ready: 90, unresolved: 0 }, 'and it still balances');
});

/* ── more than one reason ───────────────────────────────────────────────── */

check('several reasons: all are kept, in REASONS order, and the first is `reason`', () => {
  assert.deepEqual(REASONS, ['leading_pages', 'unknown_format', 'unreadable_payload', 'cover_unread', 'unknown_student',
    'unknown_assignment', 'duplicate_code', 'suspicious_length', 'no_folder']);
  // An unknown student, on an unknown assignment, twice, and short of a print that names them.
  const prints = [job('pj_x', ['ZZ9999'], { assignmentId: 'a_nothere00', pages: 4 })];
  const rs = run([sec(1, 2, 'ZZ9999', 'a_nothere00'), sec(3, 4, 'ZZ9999', 'a_nothere00')], prints);
  for (const r of rs) {
    assert.deepEqual(r.reasons, ['unknown_student', 'unknown_assignment', 'duplicate_code', 'suspicious_length']);
    assert.equal(r.reason, 'unknown_student');
  }
  // Short and no folder: the length is fixed first, the folder second.
  const short = one(sec(1, 1, 'E7F3GH'));
  assert.deepEqual(short.reasons, ['suspicious_length', 'no_folder']);
  assert.equal(short.reason, 'suspicious_length');
  // An unknown student has no folder to judge: no_folder is never added to it.
  assert.ok(!one(sec(1, 2, 'ZZ9999')).reasons.includes('no_folder'));
});

/* ── the run finishes ───────────────────────────────────────────────────── */

check('a class of 30 with one absent student: 29 ready sections and no unresolved one', () => {
  // 30 printed a 7-page assignment; the 13th (ST0012) is absent. Every third added a page of lined
  // paper (nine of them, the absent one being a third), and ST0020 added three.
  const ids = Array.from({ length: 30 }, (_, i) => `ST${String(i).padStart(4, '0')}`);
  const roster = { classes: [{ id: CLASS, label: 'Block B', roster: ids }],
    students: ids.map((id, i) => student(id, `First${i}`, `Last${i}`)) };
  const prints = [job('pj_30', ids, { pages: 7, padded: true })];
  const cover = (s) => buildPayload(s, A).payload;
  const scan = [];
  ids.forEach((id, i) => {
    if (i === 12) return;                                  // absent
    scan.push(cover(id), ...new Array(6).fill(null));
    if (i % 3 === 0) scan.push(null);                      // lined paper
    if (i === 20) scan.push(null, null, null);
  });
  const rs = run(splitPages(scan), prints, roster);
  assert.equal(rs.length, 29);
  assert.equal(rs.filter((r) => r.status === 'ready').length, 29);
  assert.equal(rs.filter((r) => r.status === 'unresolved').length, 0);
  assert.ok(rs.every((r) => r.norm === 7 && r.printed === 7));
  assert.ok(!rs.some((r) => r.code.studentId === 'ST0012'), 'the absent student has no section');
  assert.deepEqual(rs.filter((r) => r.flags.length).map((r) => r.code.studentId),
    ['ST0000', 'ST0003', 'ST0006', 'ST0009', 'ST0015', 'ST0018', 'ST0020', 'ST0021', 'ST0024', 'ST0027'],
    'the long ones flagged soft and still ready; ST0020\'s 10 pages are under 2 x 7, so it swallowed nobody');
  assert.equal(rs.reduce((n, r) => n + r.pages, 0), scan.length, 'every page is in a section');
});

/* ── inputs ─────────────────────────────────────────────────────────────── */

check('the inputs are not changed', () => {
  const sections = [{ from: 1, to: 1, code: null, issue: 'leading_pages' }, sec(2, 3, 'K7M3QX'), sec(4, 5, 'K7M3QX')];
  const before = JSON.stringify([sections, ROSTER, ASSIGNMENTS, PRINTS]);
  run(sections);
  assert.equal(JSON.stringify([sections, ROSTER, ASSIGNMENTS, PRINTS]), before);
});

check('an empty split gives an empty answer', () => {
  assert.deepEqual(classify([], ROSTER, ASSIGNMENTS, PRINTS), []);
});

check('anything not in the shapes is a bug, and throws', () => {
  assert.throws(() => classify(null, ROSTER, ASSIGNMENTS, PRINTS), TypeError);
  assert.throws(() => classify([{ from: 2, to: 1, code: null, issue: 'leading_pages' }], ROSTER, ASSIGNMENTS, PRINTS), TypeError);
  assert.throws(() => classify([{ from: 1, to: 1, code: null, issue: 'not_ours' }], ROSTER, ASSIGNMENTS, PRINTS), /not an issue/);
  assert.throws(() => classify([{ from: 1, to: 1, code: null }], ROSTER, ASSIGNMENTS, PRINTS), TypeError);
  assert.throws(() => classify([{ from: 1, to: 1, code: { studentId: 7, assignmentId: A } }], ROSTER, ASSIGNMENTS, PRINTS), TypeError);
  assert.throws(() => classify([], { classes: [] }, ASSIGNMENTS, PRINTS), TypeError);
  assert.throws(() => classify([], ROSTER, null, PRINTS), TypeError);
  assert.throws(() => classify([], ROSTER, ASSIGNMENTS, undefined), TypeError);
});

/* ── the seam: quarantine.js imports only inside app/core/logic/ ────────── */

check('quarantine.js imports only inside app/core/logic/ (it imports nothing)', () => {
  const src = readFileSync(join(LOGIC, 'quarantine.js'), 'utf8');
  const specs = [...src.matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
  assert.ok(!/\bimport\s*\(/.test(src), 'no dynamic import');
  for (const s of specs) {
    const rel = relative(LOGIC, resolve(LOGIC, s));
    assert.ok(!rel.startsWith('..') && !rel.includes(sep), `${s} resolves outside app/core/logic/`);
  }
  assert.deepEqual(specs, []);
});

if (failures) { console.log(`\n${failures} failed`); process.exitCode = 1; }
