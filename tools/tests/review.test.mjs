/* The review's changes (WO-4.8): app/core/logic/review.js splits a section at a page, merges a section into
   the one before it, assigns a section to a student and excludes one, and (WO-4.14) keeps both copies of
   a duplicate or holds them again, each giving back new sections and never changing what it was handed; judge() puts the result through WO-4.5's rules (quarantine.js).

   Every case is a hand-made scan put through splitPages() and labelBlanks(), as the review screen does,
   with a hand-made roster snapshot, assignment list and print records: no scan, no rendering. After every
   operation tally() (WO-4.6) is called on the judged sections against the scan's page count: a page lost
   or doubled throws there. Every input is deep-frozen, so a change to it throws. The names and ids are
   fictional.

   Run:  node tools/tests/review.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { splitAt, merge, assign, exclude, keepBoth, holdBoth, judge, assignmentFor, assignmentsIn, missingFrom, HAND_REASONS } from '../../app/core/logic/review.js';
import { splitPages } from '../../app/core/logic/split.js';
import { labelBlanks } from '../../app/core/logic/blank.js';
import { tally } from '../../app/core/logic/tally.js';
import { buildPayload } from '../../app/core/logic/payload.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); }
  return o;
}

const A = 'a_k3j9x0q2mz';          // the assignment, 2 pages printed
const B = 'a_2b3c4d5e6f';          // another one
const CLASS = 'c_blockb';
const IDS = ['K7M3QX', 'P2X9HD', 'J4R8TW', 'C5D9EF', 'G2H8JK', 'M4N6PQ', 'R3S7TV', 'W5X9YZ'];
const NAMES = [['Joy', 'Adeyemi'], ['Tomas', 'Brandt'], ['Ines', 'Castillo'], ['Omar', 'Duarte'],
  ['Hana', 'Ekberg'], ['Pavel', 'Fiala'], ['Rosa', 'Gil'], ['Yusuf', 'Haddad']];
const ROSTER = deepFreeze({
  classes: [{ id: CLASS, label: 'Block B', roster: IDS }],
  students: [
    ...IDS.map((id, k) => ({ id, first: NAMES[k][0], last: NAMES[k][1], folderId: 'f_' + id })),
    { id: 'NOFLDR', first: 'Ada', last: 'Ivers', folderId: null },     // on no class, no folder
    { id: 'TWOPGS', first: 'Ben', last: 'Jarvi', folderId: 'f_TWOPGS' },
  ],
});
const ASSIGNMENTS = deepFreeze([{ id: A, title: 'Crucible essay' }, { id: B, title: 'Lab report' }]);
const PRINTS = deepFreeze([{ id: 'pj_1', at: '2026-12-14T07:52:10-05:00', assignmentId: A, classId: CLASS, pages: 2,
  copies: [...IDS, 'NOFLDR', 'TWOPGS'].map((studentId) => ({ studentId })) }]);

const code = (id, a = A) => buildPayload(id, a).payload;

/*
  A scan, page by page: 'c:<id>' a cover read, 'seen' a cover seen but not read (WO-4.12), 'x' a page with
  no code, 'b' a blank one with no code. → frozen, labelled sections and the page count.
*/
function scanOf(spec) {
  const entries = spec.map((p) => (p === 'seen' ? { seen: true } : p.startsWith('c:') ? code(p.slice(2)) : null));
  const blanks = spec.map((p) => p === 'b');
  return { sections: deepFreeze(labelBlanks(splitPages(entries), blanks)), scanned: spec.length };
}
/* Each of `ids` a cover and its page 2, blank. */
const stack = (ids) => ids.flatMap((id) => ['c:' + id, 'b']);

const judged = (sections) => judge(sections, ROSTER, ASSIGNMENTS, PRINTS);
/* Judged, and the arithmetic held to the scan: tally() throws on a page lost or doubled. */
function balanced(sections, scanned) {
  const j = judged(sections);
  const sum = tally(j, scanned);
  assert.equal(sum.ready + sum.unresolved, scanned);
  assert.equal(sum.scanned, scanned);
  /* Every page in exactly one section, the sections in page order. */
  let next = 1;
  for (const s of sections) { assert.equal(s.from, next); next = s.to + 1; }
  assert.equal(next - 1, scanned);
  return { j, sum };
}
const at = (j, from) => j.find((s) => s.from === from);

/* ── splitAt ────────────────────────────────────────────────────────────── */

check('splitAt cuts a section before a page: the first part keeps its code and ends the page before; the rest is split off, held, and tally() balances', () => {
  const { sections, scanned } = scanOf(stack(IDS.slice(0, 3)));       // 6 pages, 3 sections
  const out = splitAt(sections, 1, 4);
  assert.equal(out.length, 4);
  assert.deepEqual(out.map((s) => [s.from, s.to]), [[1, 2], [3, 3], [4, 4], [5, 6]]);
  assert.deepEqual(out[1].code, { studentId: IDS[1], assignmentId: A });
  assert.deepEqual([out[2].code, out[2].issue], [null, 'split_off']);
  assert.deepEqual(out[1].perPage, [{ page: 3 }]);
  assert.deepEqual(out[2].perPage, [{ page: 4, blank: true }], 'the blank label travels with its page');
  const { j, sum } = balanced(out, scanned);
  assert.deepEqual(j.map((s) => s.status), ['ready', 'unresolved', 'unresolved', 'ready']);
  assert.deepEqual(j[1].reasons, ['suspicious_length'], 'a cover left with 1 of 2 printed pages is held short');
  assert.deepEqual(j[2].reasons, ['split_off']);
  assert.deepEqual(sum, { scanned: 6, ready: 4, unresolved: 2 });
});

check('splitAt refuses a page that would leave a part empty, and an index out of range; nothing is cut', () => {
  const { sections } = scanOf(stack(IDS.slice(0, 2)));
  assert.throws(() => splitAt(sections, 0, 1), RangeError, 'at the first page: the first part would be empty');
  assert.throws(() => splitAt(sections, 0, 3), RangeError, 'past the last page');
  assert.throws(() => splitAt(sections, 2, 5), RangeError);
  assert.throws(() => splitAt(sections, -1, 2), RangeError);
  assert.throws(() => splitAt(sections, 0, 1.5), RangeError);
  assert.throws(() => splitAt('no', 0, 2), TypeError);
  assert.throws(() => splitAt([{ from: 1, to: 2, code: null, issue: 'leading_pages' }, { from: 4, to: 5, code: null, issue: 'cover_unread' }], 0, 2), TypeError, 'not contiguous');
});

/* ── merge ──────────────────────────────────────────────────────────────── */

check('merge joins a section to the one before it, which keeps its code and runs on; tally() balances', () => {
  const { sections, scanned } = scanOf(stack(IDS.slice(0, 3)));
  const out = merge(sections, 2);
  assert.deepEqual(out.map((s) => [s.from, s.to]), [[1, 2], [3, 6]]);
  assert.deepEqual(out[1].code, { studentId: IDS[1], assignmentId: A });
  assert.deepEqual(out[1].perPage.map((p) => p.page), [3, 4, 5, 6]);
  assert.deepEqual(out[1].perPage.filter((p) => p.blank).map((p) => p.page), [4, 6]);
  const { sum } = balanced(out, scanned);
  assert.deepEqual(sum, { scanned: 6, ready: 6, unresolved: 0 });
});

check('merge refuses the first section (nothing before it) and an index out of range', () => {
  const { sections } = scanOf(stack(IDS.slice(0, 2)));
  assert.throws(() => merge(sections, 0), RangeError);
  assert.throws(() => merge(sections, 2), RangeError);
  assert.throws(() => merge(sections, '1'), RangeError);
});

check('"Not a cover": a cover_unread section merged into the one before it; the pages are that student\'s and tally() balances', () => {
  /* A student's drawing taken for a code on Tomas's page 2 (WO-4.12: a false "seen" costs one click). */
  const { sections, scanned } = scanOf(['c:' + IDS[0], 'b', 'c:' + IDS[1], 'seen', 'c:' + IDS[2], 'b']);
  const before = balanced(sections, scanned);
  assert.deepEqual(at(before.j, 4).reasons, ['cover_unread']);
  assert.deepEqual(at(before.j, 3).reasons, ['suspicious_length'], 'Tomas, cut short by the false cover, is held');
  assert.deepEqual(before.sum, { scanned: 6, ready: 4, unresolved: 2 });
  const i = sections.findIndex((s) => s.issue === 'cover_unread');
  const out = merge(sections, i);
  assert.deepEqual(out.map((s) => [s.from, s.to]), [[1, 2], [3, 4], [5, 6]]);
  const after = balanced(out, scanned);
  assert.ok(after.j.every((s) => s.status === 'ready'), 'Tomas has his 2 pages again, and ready');
  assert.deepEqual(after.sum, { scanned: 6, ready: 6, unresolved: 0 });
});

/* ── assign ─────────────────────────────────────────────────────────────── */

check('assign gives a section a student: the same pages, a code, marked assigned, its issue gone; the section handed in is unchanged', () => {
  const s = deepFreeze({ from: 3, to: 4, code: null, issue: 'cover_unread', perPage: [{ page: 3 }, { page: 4, blank: true }] });
  const out = assign(s, IDS[1], A);
  assert.deepEqual(out, { from: 3, to: 4, code: { studentId: IDS[1], assignmentId: A }, assigned: true, perPage: [{ page: 3 }, { page: 4, blank: true }] });
  assert.notEqual(out.perPage, s.perPage);
  /* A coded section keeps its assignment unless another is handed in. */
  const coded = deepFreeze({ from: 1, to: 2, code: { studentId: 'NOBODY', assignmentId: B } });
  assert.deepEqual(assign(coded, IDS[0]).code, { studentId: IDS[0], assignmentId: B });
  assert.deepEqual(assign(coded, IDS[0], A).code, { studentId: IDS[0], assignmentId: A });
  /* An exclusion is undone by assigning. */
  assert.ok(!('excluded' in assign(exclude(coded), IDS[0])));
  assert.throws(() => assign(s, IDS[1]), TypeError, 'no code and no assignment handed in');
  assert.throws(() => assign(s, '', A), TypeError);
  assert.throws(() => assign(s, 7, A), TypeError);
});

check('an unresolved range assigned to a student becomes ready only if WO-4.5\'s checks pass for them', () => {
  /* Pages 1–2 come before the first cover: Joy's, whose cover is missing. */
  const { sections, scanned } = scanOf(['x', 'b', ...stack(IDS.slice(1, 5))]);
  assert.deepEqual(judged(sections)[0].reasons, ['leading_pages']);
  const put = (id, a = A, s = sections) => { const out = s.map((x) => x); out[0] = assign(s[0], id, a); return out; };

  /* Joy: in the roster, a folder, 2 pages of 2 printed, not already in the scan: ready. */
  let r = balanced(put(IDS[0]), scanned);
  assert.equal(r.j[0].status, 'ready');
  assert.deepEqual([r.j[0].reasons, r.j[0].printed, r.j[0].assigned], [[], 2, true]);
  assert.deepEqual(r.sum, { scanned: 10, ready: 10, unresolved: 0 });

  /* A student with no folder: still checked for one, so held no_folder. */
  r = balanced(put('NOFLDR'), scanned);
  assert.deepEqual([r.j[0].status, r.j[0].reasons], ['unresolved', ['no_folder']]);

  /* An id that is in no roster (assign() takes any id): held unknown_student. */
  r = balanced(put('ZZZZZZ'), scanned);
  assert.deepEqual(r.j[0].reasons, ['unknown_student']);

  /* An assignment this year does not have: held unknown_assignment. */
  r = balanced(put(IDS[0], 'a_notthisyear'), scanned);
  assert.ok(r.j[0].reasons.includes('unknown_assignment'));

  /* A student who already has a section in the scan: both held duplicate_code (WO-4.5). */
  r = balanced(put(IDS[2]), scanned);
  const dupes = r.j.filter((s) => s.code && s.code.studentId === IDS[2]);
  assert.equal(dupes.length, 2);
  assert.ok(dupes.every((s) => s.status === 'unresolved' && s.reasons.includes('duplicate_code')));

  /* Fewer pages than printed: held short. */
  const one = scanOf(['x', ...stack(IDS.slice(1, 5))]);
  r = balanced(put(IDS[0], A, one.sections), one.scanned);
  assert.deepEqual(r.j[0].reasons, ['suspicious_length']);
});

check('assigning a coded section held unknown_student to the right student makes it ready', () => {
  const { sections, scanned } = scanOf(['c:' + IDS[0], 'b', 'c:QQQQQQ', 'b', 'c:' + IDS[2], 'b']);
  assert.deepEqual(judged(sections)[1].reasons, ['unknown_student']);
  const out = sections.map((s) => s);
  out[1] = assign(sections[1], IDS[1]);
  const { j, sum } = balanced(out, scanned);
  assert.equal(j[1].status, 'ready');
  assert.deepEqual(j[1].code, { studentId: IDS[1], assignmentId: A });
  assert.deepEqual(sum, { scanned: 6, ready: 6, unresolved: 0 });
});

/* ── exclude ────────────────────────────────────────────────────────────── */

check('exclude holds a section as unresolved, never ready, its code kept; tally() counts its pages as unresolved', () => {
  const { sections, scanned } = scanOf(stack(IDS.slice(0, 3)));
  const out = sections.map((s) => s);
  out[1] = exclude(sections[1]);
  assert.equal(out[1].excluded, true);
  assert.deepEqual(out[1].code, sections[1].code);
  assert.notEqual(out[1].code, sections[1].code);
  const { j, sum } = balanced(out, scanned);
  assert.deepEqual([j[1].status, j[1].reasons, j[1].reason, j[1].excluded], ['unresolved', ['excluded'], 'excluded', true]);
  assert.deepEqual(j[1].code, { studentId: IDS[1], assignmentId: A }, 'whose it was, for the row to say');
  assert.deepEqual(sum, { scanned: 6, ready: 4, unresolved: 2 });
  /* Leading pages and a cover seen but not read can be excluded too. */
  const lead = scanOf(['x', 'seen', 'b']);
  const ex = lead.sections.map(exclude);
  const k = balanced(ex, lead.scanned);
  assert.deepEqual(k.j.map((s) => s.reason), ['excluded', 'excluded']);
  assert.deepEqual(k.sum, { scanned: 3, ready: 0, unresolved: 3 });
});

check('an excluded section is no duplicate of anyone and counts in no class norm', () => {
  /* Tomas twice: both held. Excluding the second frees the first. */
  const { sections, scanned } = scanOf([...stack(IDS.slice(0, 3)), 'c:' + IDS[1], 'b']);
  assert.ok(judged(sections).filter((s) => s.reasons.includes('duplicate_code')).length === 2);
  const out = sections.map((s) => s);
  out[3] = exclude(sections[3]);
  const { j } = balanced(out, scanned);
  assert.equal(j[1].status, 'ready');
  assert.equal(j[3].reason, 'excluded');
  /* A class norm of 2 with 3 coded sections; excluding one leaves 2 coded, too few for a norm (WO-4.5). */
  const long = scanOf(['c:' + IDS[0], 'x', 'x', 'x', ...stack(IDS.slice(1, 3))]);
  assert.deepEqual(judged(long.sections)[0].flags, ['longer_than_norm']);
  const ex = long.sections.map((s, k) => (k === 2 ? exclude(s) : s));
  const r = balanced(ex, long.scanned);
  assert.deepEqual([r.j[0].norm, r.j[0].flags], [null, []]);
});

/* ── the missed cover (the work order's case) ───────────────────────────── */

check('a ⚠ Long section split at the page where a missed cover sits, then the new section assigned: two sections with the right counts, names and flags, and the sum unchanged', () => {
  /* Eight students, 2 pages each; Omar's cover (page 7) was missed outright, so his pages joined Ines's. */
  const spec = stack(IDS);
  const missed = IDS.indexOf('C5D9EF');
  spec[missed * 2] = 'x';
  const { sections, scanned } = scanOf(spec);
  const first = balanced(sections, scanned);
  const ines = at(first.j, 5);
  assert.deepEqual([ines.code.studentId, ines.pages, ines.status], [IDS[2], 4, 'ready']);
  assert.deepEqual(ines.flags, ['longer_than_norm'], '⚠ Long: 4 pages against a norm of 2');
  assert.deepEqual(first.sum, { scanned: 16, ready: 16, unresolved: 0 }, 'not held: the soft flag holds nothing');

  /* Split at page 7, where Omar's cover is. */
  const i = sections.findIndex((s) => s.from === 5);
  const cut = splitAt(sections, i, 7);
  const second = balanced(cut, scanned);
  assert.deepEqual([at(second.j, 5).pages, at(second.j, 5).flags, at(second.j, 5).status], [2, [], 'ready'], 'Ines back to 2 pages, no flag');
  assert.deepEqual([at(second.j, 7).pages, at(second.j, 7).code, at(second.j, 7).reason], [2, null, 'split_off']);
  assert.deepEqual(second.sum, { scanned: 16, ready: 14, unresolved: 2 });

  /* Omar is the one missing from the scan, first in line for the new section. */
  assert.deepEqual(missingFrom(cut, PRINTS, [], assignmentFor(cut, i + 1)), [IDS[3], 'NOFLDR', 'TWOPGS']);

  /* Assign it to Omar. */
  const done = cut.map((s) => s);
  done[i + 1] = assign(cut[i + 1], IDS[3], assignmentFor(cut, i + 1));
  const third = balanced(done, scanned);
  const omar = at(third.j, 7);
  assert.deepEqual([omar.code.studentId, omar.pages, omar.status, omar.flags, omar.reasons, omar.assigned],
    [IDS[3], 2, 'ready', [], [], true]);
  const inesAfter = at(third.j, 5);
  assert.deepEqual([inesAfter.code.studentId, inesAfter.pages, inesAfter.status, inesAfter.flags], [IDS[2], 2, 'ready', []]);
  assert.deepEqual(third.sum, { scanned: 16, ready: 16, unresolved: 0 }, 'the sum unchanged: 16 = 16');
  assert.deepEqual(missingFrom(done, PRINTS, [], A), ['NOFLDR', 'TWOPGS'], 'Omar is no longer missing');
});

check('the same with lined paper behind the missed cover: the long section may hold Omar, named; split and assigned, both are ready and the flags follow the pages', () => {
  const spec = [...stack(IDS.slice(0, 3)), 'x', 'x', 'b', ...stack(IDS.slice(4))];   // Omar: cover missed, a lined page, page 2
  const { sections, scanned } = scanOf(spec);
  const first = balanced(sections, scanned);
  const ines = at(first.j, 5);
  assert.deepEqual([ines.pages, ines.flags, ines.swallowed[0], ines.status], [5, ['longer_than_norm', 'may_hold_missing'], IDS[3], 'ready'], 'Omar named first of those it may hold');
  const i = sections.findIndex((s) => s.from === 5);
  const cut = splitAt(sections, i, 7);
  const done = cut.map((s) => s);
  done[i + 1] = assign(cut[i + 1], IDS[3], assignmentFor(cut, i + 1));
  const { j, sum } = balanced(done, scanned);
  assert.deepEqual([at(j, 5).code.studentId, at(j, 5).pages, at(j, 5).flags, at(j, 5).status], [IDS[2], 2, [], 'ready']);
  assert.deepEqual([at(j, 7).code.studentId, at(j, 7).pages, at(j, 7).flags, at(j, 7).status], [IDS[3], 3, ['longer_than_norm'], 'ready'],
    'Omar\'s lined page makes his section the long one now, a soft flag');
  assert.deepEqual(sum, { scanned: 17, ready: 17, unresolved: 0 });
});

/* ── a cover seen but not read: whose? ───────────────────────────────────── */

check('a cover_unread section: the students missing from the scan come first, in print order, filed ones left out; assigning one makes it ready', () => {
  const ids = IDS.slice(0, 5);
  const spec = stack(ids);
  spec[2 * 2] = 'seen';                      // Ines's cover, code defaced
  const { sections, scanned } = scanOf(spec);
  const before = balanced(sections, scanned);
  const i = sections.findIndex((s) => s.issue === 'cover_unread');
  assert.deepEqual([before.j[i].reason, before.j[i].status], ['cover_unread', 'unresolved']);
  assert.equal(assignmentFor(sections, i), A, 'the assignment of the section before');
  /* Printed and not here: Ines, then everyone printed after the five in the scan. A filing for one of them
     takes them off: a student already filed is not missing (data-model.md § Filings). */
  const filings = deepFreeze([{ studentId: IDS[6], assignmentId: A }, { studentId: IDS[2], assignmentId: B }]);
  assert.deepEqual(missingFrom(sections, PRINTS, filings, A), [IDS[2], IDS[5], IDS[7], 'NOFLDR', 'TWOPGS']);
  assert.deepEqual(missingFrom(sections, PRINTS, [], B), [], 'nobody was printed B');
  assert.deepEqual(missingFrom(sections, PRINTS, [], null), []);
  const out = sections.map((s) => s);
  out[i] = assign(sections[i], IDS[2], A);
  const after = balanced(out, scanned);
  assert.deepEqual([after.j[i].status, after.j[i].code.studentId], ['ready', IDS[2]]);
  assert.deepEqual(after.sum, { scanned: 10, ready: 10, unresolved: 0 });
});

check('assignmentFor: the section\'s own, else the nearest coded before, else after, else null', () => {
  const { sections } = scanOf(['x', 'c:' + IDS[0], 'b', 'seen', 'b']);
  assert.equal(assignmentFor(sections, 0), A, 'leading pages: the first coded after');
  assert.equal(assignmentFor(sections, 1), A);
  assert.equal(assignmentFor(sections, 2), A);
  const none = scanOf(['x', 'seen', 'b']);
  assert.equal(assignmentFor(none.sections, 1), null);
  const mixed = deepFreeze([{ from: 1, to: 1, code: { studentId: IDS[0], assignmentId: B } }, { from: 2, to: 2, code: null, issue: 'cover_unread' },
    { from: 3, to: 3, code: { studentId: IDS[1], assignmentId: A } }]);
  assert.equal(assignmentFor(mixed, 1), B, 'the one before wins over the one after');
});

check('WO-4.15: assignmentsIn: each assignment the codes name once, in page order; excluded and assigned codes count; none for no code', () => {
  const { sections } = scanOf(['x', 'c:' + IDS[0], 'b', 'seen', 'b']);
  assert.deepEqual(assignmentsIn(sections), [A], 'one assignment');
  assert.deepEqual(assignmentsIn(scanOf(['x', 'seen', 'b']).sections), [], 'no code read');
  const mixed = deepFreeze([{ from: 1, to: 1, code: { studentId: IDS[0], assignmentId: B } }, { from: 2, to: 2, code: null, issue: 'split_off' },
    { from: 3, to: 3, code: { studentId: IDS[1], assignmentId: A }, excluded: true }, { from: 4, to: 4, code: { studentId: IDS[2], assignmentId: B }, assigned: true }]);
  assert.deepEqual(assignmentsIn(mixed), [B, A], 'two: B first, as the stack has it; A counted though excluded');
  assert.throws(() => assignmentsIn('no'), TypeError);
});

/* ── keep both copies (WO-4.14) ─────────────────────────────────────────── */

/* Five students, then Tomas's cover and page 2 again at the end: two sections for one pair. */
const twice = () => scanOf([...stack(IDS.slice(0, 5)), 'c:' + IDS[1], 'b']);

check('WO-4.14: keepBoth on either of a duplicate pair makes both ready when nothing else holds them; tally() balances and nothing handed in changes', () => {
  const { sections, scanned } = twice();
  const start = balanced(sections, scanned);
  assert.deepEqual(start.j.map((s) => s.reason || ''), ['', 'duplicate_code', '', '', '', 'duplicate_code']);
  assert.deepEqual(start.sum, { scanned: 12, ready: 8, unresolved: 4 });
  for (const i of [1, 5]) {
    const frozen = JSON.stringify(sections);
    const out = keepBoth(sections, i);
    assert.equal(JSON.stringify(sections), frozen, 'the sections handed in are unchanged (and frozen)');
    assert.deepEqual(out.map((s) => s.keptBoth === true), [false, true, false, false, false, true], 'the pair marked, nobody else');
    const { j, sum } = balanced(out, scanned);
    assert.ok(j.every((s) => s.status === 'ready' && s.reasons.length === 0 && !('reason' in s)));
    assert.deepEqual(j.map((s) => s.keptBoth === true), [false, true, false, false, false, true], 'the judged entries say the hold was lifted by hand');
    assert.deepEqual(sum, { scanned: 12, ready: 12, unresolved: 0 });
    /* New objects throughout. */
    const old = new Set(sections.flatMap((s) => [s, s.code, s.perPage, ...(s.perPage || [])].filter(Boolean)));
    for (const s of out) for (const o of [s, s.code, s.perPage, ...(s.perPage || [])].filter(Boolean)) assert.ok(!old.has(o));
  }
});

check('WO-4.14: holdBoth puts both back to duplicate_code exactly: the sections and their judgement as they were; tally() balances', () => {
  const { sections, scanned } = twice();
  const kept = deepFreeze(keepBoth(sections, 1));
  for (const i of [1, 5]) {
    const frozen = JSON.stringify(kept);
    const back = holdBoth(kept, i);
    assert.equal(JSON.stringify(kept), frozen, 'the kept sections handed in are unchanged');
    assert.deepEqual(back, sections, 'the sections exactly as they were before keepBoth');
    const { j, sum } = balanced(back, scanned);
    assert.deepEqual(j, judged(sections), 'judged exactly as before: both held duplicate_code');
    assert.deepEqual(sum, { scanned: 12, ready: 8, unresolved: 4 });
  }
  /* Holding a pair that was never kept changes nothing. */
  assert.deepEqual(holdBoth(sections, 1), sections);
});

check('WO-4.14: keeping both clears only the duplicate hold: no folder and Short still hold their section', () => {
  /* No folder: Ada (no folder) twice. Both are held no_folder after keepBoth, duplicate_code gone. */
  const nf = scanOf([...stack(IDS.slice(0, 2)), 'c:NOFLDR', 'b', 'c:NOFLDR', 'b']);
  assert.deepEqual(judged(nf.sections).slice(2).map((s) => s.reasons), [['duplicate_code', 'no_folder'], ['duplicate_code', 'no_folder']]);
  let r = balanced(keepBoth(nf.sections, 2), nf.scanned);
  assert.deepEqual(r.j.slice(2).map((s) => [s.status, s.reasons, s.reason, s.keptBoth]),
    [['unresolved', ['no_folder'], 'no_folder', true], ['unresolved', ['no_folder'], 'no_folder', true]]);
  assert.deepEqual(r.sum, { scanned: 8, ready: 4, unresolved: 4 });
  /* Short: Tomas twice, the second copy with its page 2 missing. The first is ready, the second held Short. */
  const sh = scanOf([...stack(IDS.slice(0, 3)), 'c:' + IDS[1]]);
  assert.deepEqual(judged(sh.sections).map((s) => s.reasons), [[], ['duplicate_code'], [], ['duplicate_code', 'suspicious_length']]);
  r = balanced(keepBoth(sh.sections, 3), sh.scanned);
  assert.deepEqual(r.j.map((s) => [s.status, s.reasons]), [['ready', []], ['ready', []], ['ready', []], ['unresolved', ['suspicious_length']]]);
  assert.deepEqual(r.sum, { scanned: 7, ready: 6, unresolved: 1 });
  /* And holdBoth puts both reasons back on it. */
  assert.deepEqual(judged(holdBoth(keepBoth(sh.sections, 3), 1)).map((s) => s.reasons), judged(sh.sections).map((s) => s.reasons));
});

check('WO-4.14: a third section for the pair, made later by a split and an assign, holds all three again; keeping again lifts the duplicate hold from all three', () => {
  /* Tomas's second copy has a sheet of lined paper behind it: split it off and assign it to Tomas too. */
  const { sections, scanned } = scanOf([...stack(IDS.slice(0, 5)), 'c:' + IDS[1], 'b', 'x']);
  const kept = deepFreeze(keepBoth(sections, 1));
  assert.ok(balanced(kept, scanned).j.every((s) => s.status === 'ready'));
  const cut = deepFreeze(splitAt(kept, 5, 13));
  assert.equal(cut[5].keptBoth, true, 'the first part keeps the mark, as it keeps every mark');
  assert.ok(!('keptBoth' in cut[6]), 'the part split off has none');
  let r = balanced(cut, scanned);
  assert.deepEqual([r.j[1].status, r.j[5].status, r.j[6].reason], ['ready', 'ready', 'split_off'], 'a split-off section is no one\'s: the pair stays kept');
  const third = cut.map((s) => s);
  third[6] = assign(cut[6], IDS[1], assignmentFor(cut, 6));
  assert.ok(!('keptBoth' in third[6]), 'assign() gives a new section, unmarked');
  deepFreeze(third);
  r = balanced(third, scanned);
  const tomas = r.j.filter((s) => s.code && s.code.studentId === IDS[1]);
  assert.equal(tomas.length, 3);
  assert.ok(tomas.every((s) => s.status === 'unresolved' && s.reasons.includes('duplicate_code') && !s.keptBoth), 'all three held again');
  assert.deepEqual(r.sum, { scanned: 13, ready: 8, unresolved: 5 });
  /* Kept again, from the new one: all three marked; the two whole copies ready, the one-page third still
     held for its own reason, Short (1 page of 2 printed). */
  const again = keepBoth(third, 6);
  assert.deepEqual(again.map((s) => s.keptBoth === true), [false, true, false, false, false, true, true]);
  r = balanced(again, scanned);
  assert.deepEqual(r.j.map((s) => s.reasons), [[], [], [], [], [], [], ['suspicious_length']]);
  assert.deepEqual(r.sum, { scanned: 13, ready: 12, unresolved: 1 });
});

check('WO-4.14: an excluded section of a pair is never marked and never counts; keepBoth refuses a section of no pair', () => {
  const three = scanOf([...stack(IDS.slice(0, 3)), 'c:' + IDS[1], 'b', 'c:' + IDS[1], 'b']);
  const ex = three.sections.map((s) => s);
  ex[3] = exclude(three.sections[3]);
  deepFreeze(ex);
  const out = keepBoth(ex, 1);
  assert.deepEqual(out.map((s) => s.keptBoth === true), [false, true, false, false, true], 'the excluded copy left unmarked');
  const r = balanced(out, three.scanned);
  assert.deepEqual(r.j.map((s) => s.reason || ''), ['', '', '', 'excluded', '']);
  assert.throws(() => keepBoth(ex, 3), RangeError, 'an excluded section');
  const { sections } = scanOf(['x', ...stack(IDS.slice(0, 2))]);
  assert.throws(() => keepBoth(sections, 1), RangeError, 'the only section of its pair');
  assert.throws(() => keepBoth(sections, 0), RangeError, 'leading pages: nobody\'s');
  assert.throws(() => keepBoth(sections, 3), RangeError, 'out of range');
  assert.throws(() => holdBoth(sections, 0), RangeError, 'nobody\'s: no pair to hold');
  assert.throws(() => keepBoth('no', 0), TypeError);
});

/* ── nothing mutated, everything kept, under any sequence ─────────────────── */

check('every operation returns new objects: no section, code or perPage handed back is one handed in', () => {
  const { sections } = scanOf(stack(IDS.slice(0, 3)));
  const all = (list) => list.flatMap((s) => [s, s.code, s.perPage, ...(s.perPage || [])].filter(Boolean));
  const old = new Set(all(sections));
  for (const out of [splitAt(sections, 0, 2), merge(sections, 1), [assign(sections[0], IDS[3])], [exclude(sections[0])]]) {
    for (const o of all(out)) assert.ok(!old.has(o), 'an object handed back is one handed in');
  }
  assert.deepEqual(judged(sections).map((s) => s.reasons), [[], [], []], 'judge() leaves them as they were');
});

check('2,000 seeded random scans, up to 6 splits, merges, assignments, exclusions, keepBoth and holdBoth: tally() balances after every one, and nothing handed in changes', () => {
  let seed = 20261222;
  const rand = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const kinds = () => { const k = rand(10); return k < 5 ? 'c:' + [...IDS, 'NOFLDR', 'QQQQQQ'][rand(10)] : k < 6 ? 'seen' : k < 8 ? 'b' : 'x'; };
  let ops = 0;
  let kept = 0;
  for (let run = 0; run < 2000; run++) {
    const { sections: start, scanned } = scanOf(Array.from({ length: 1 + rand(14) }, kinds));
    const frozen = JSON.stringify(start);
    let s = start;
    for (let step = 0; step < 6; step++) {
      const i = rand(s.length);
      const op = rand(6);
      let next = null;
      if (op === 0 && s[i].to > s[i].from) next = splitAt(s, i, s[i].from + 1 + rand(s[i].to - s[i].from));
      else if (op === 1 && i > 0) next = merge(s, i);
      else if (op === 2) { next = s.map((x) => x); next[i] = assign(s[i], [...IDS, 'NOFLDR'][rand(9)], A); }
      else if (op === 3) { next = s.map((x) => x); next[i] = exclude(s[i]); }
      else if (op === 4 && s[i].code && !s[i].excluded
        && s.filter((x) => !x.excluded && x.code && x.code.studentId === s[i].code.studentId
        && x.code.assignmentId === s[i].code.assignmentId).length > 1) { next = keepBoth(s, i); kept++; }
      else if (op === 5 && s[i].code) next = holdBoth(s, i);
      if (!next) continue;
      const before = JSON.stringify(s);
      deepFreeze(next);
      balanced(next, scanned);
      assert.equal(JSON.stringify(s), before, 'the sections handed in are unchanged');
      for (const j of judged(next)) if (j.status === 'ready') assert.ok(j.code && j.reasons.length === 0);
      s = next;
      ops++;
    }
    assert.equal(JSON.stringify(start), frozen);
  }
  assert.ok(ops > 1500, 'enough operations were tried: ' + ops);
  assert.ok(kept > 50, 'enough pairs were kept: ' + kept);
});

check('judge(): the hand reasons are its own, held by name; a section of shapes it does not know throws', () => {
  assert.deepEqual([...HAND_REASONS], ['split_off', 'excluded']);
  assert.throws(() => judge([{ from: 1, to: 2, code: null }], ROSTER, ASSIGNMENTS, PRINTS), TypeError);
  assert.throws(() => judge([{ from: 1, to: 2, code: null, issue: 'made_up' }], ROSTER, ASSIGNMENTS, PRINTS), TypeError, 'classify() refuses an issue it does not know');
  assert.throws(() => exclude({ from: 2, to: 1, code: null, issue: 'leading_pages' }), TypeError);
});

check('review.js imports only quarantine.js, inside core/logic/', () => {
  const src = readFileSync(join(REPO, 'app', 'core', 'logic', 'review.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.deepEqual([...src.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]), ['./quarantine.js']);
});

if (failures) { console.log(`\n${failures} failed`); process.exitCode = 1; }
