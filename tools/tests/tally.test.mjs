/* The arithmetic (WO-4.6): app/core/logic/tally.js, pages ready + pages unresolved = pages scanned.

   Checked here:
     - the sums on hand-made sections, and on scans put through splitPages() and classify(), a class of
       30 among them;
     - it THROWS when a page is missing (in the middle, or at the end of the scan) or doubled, or a
       section runs past the scan, and names the page; never a student;
     - a held `cover_unread` section (WO-4.12) counts as unresolved, and the scan still balances;
     - every split splitPages() makes, on 2,000 seeded random scans, balances after classify();
     - anything not in the shape is a bug, and throws a TypeError; the input is not changed;
     - tally.js imports nothing.

   Pure: no scan, no rendering. The ids are fictional.

   Run:  node tools/tests/tally.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tally } from '../../app/core/logic/tally.js';
import { splitPages } from '../../app/core/logic/split.js';
import { classify } from '../../app/core/logic/quarantine.js';
import { buildPayload } from '../../app/core/logic/payload.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LOGIC = join(REPO, 'app', 'core', 'logic');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const A = 'a_k3j9x0q2mz';
const CLASS = 'c_blockb';
const ready = (from, to) => ({ from, to, pages: to - from + 1, status: 'ready' });
const held = (from, to) => ({ from, to, pages: to - from + 1, status: 'unresolved' });

/* ── the sums ───────────────────────────────────────────────────────────── */

check('the sums: pages ready + pages unresolved = pages scanned, every page counted, blank or not', () => {
  assert.deepEqual(tally([held(1, 1), ready(2, 3), ready(4, 6), held(7, 8)], 8), { scanned: 8, ready: 5, unresolved: 3 });
  assert.deepEqual(tally([ready(1, 64), held(65, 70)], 70), { scanned: 70, ready: 64, unresolved: 6 }, 'the work order\'s 64 + 6 = 70');
  assert.deepEqual(tally([ready(1, 2)], 2), { scanned: 2, ready: 2, unresolved: 0 });
  assert.deepEqual(tally([held(1, 5)], 5), { scanned: 5, ready: 0, unresolved: 5 });
  assert.deepEqual(tally([], 0), { scanned: 0, ready: 0, unresolved: 0 }, 'an empty scan');
});

check('the sections may come in any order (the review\'s order is not page order)', () => {
  assert.deepEqual(tally([ready(4, 6), held(1, 1), held(7, 8), ready(2, 3)], 8), { scanned: 8, ready: 5, unresolved: 3 });
});

check('`pages` is optional; `scanned` left out is the last page any section reaches', () => {
  assert.deepEqual(tally([{ from: 1, to: 2, status: 'ready' }, { from: 3, to: 3, status: 'unresolved' }]),
    { scanned: 3, ready: 2, unresolved: 1 });
  assert.deepEqual(tally([]), { scanned: 0, ready: 0, unresolved: 0 });
});

/* ── a page missing or doubled throws ───────────────────────────────────── */

check('a page missing throws, naming the page: in the middle, at the start, or at the end of the scan', () => {
  assert.throws(() => tally([ready(1, 2), ready(4, 5)], 5), /^Error: pages do not add up: page 3 is in no section \(4 ready \+ 0 unresolved = 4, not the 5 pages scanned\)/);
  assert.throws(() => tally([ready(2, 5)], 5), /page 1 is in no section/);
  assert.throws(() => tally([ready(1, 2), held(3, 4)], 5), /page 5 is in no section \(2 ready \+ 2 unresolved = 4, not the 5 pages scanned\)/,
    'a page lost at the end is caught because the shell hands in the scan\'s own page count');
  assert.throws(() => tally([], 3), /page 1 is in no section/, 'a scan with pages and no sections');
  // Left out, `scanned` cannot see a page lost at the end, but still sees one lost before it.
  assert.throws(() => tally([ready(1, 2), ready(4, 5)]), /page 3 is in no section/);
});

check('a page doubled throws, naming the page: two sections overlapping, or one section given twice', () => {
  assert.throws(() => tally([ready(1, 3), held(3, 4)], 4), /^Error: pages do not add up: page 3 is in more than one section \(3 ready \+ 2 unresolved = 5, not the 4 pages scanned\)/);
  const s = ready(1, 2);
  assert.throws(() => tally([s, s, held(3, 3)], 3), /page 1 is in more than one section/);
  // A page doubled and another lost can sum right; the page count catches it anyway.
  assert.throws(() => tally([ready(1, 2), ready(2, 3), ready(5, 5)], 5), /page 2 is in more than one section \(5 ready \+ 0 unresolved = 5 of 5 scanned\)/);
});

check('a section past the end of the scan throws', () => {
  assert.throws(() => tally([ready(1, 2), held(3, 6)], 5), /a section reaches page 6 of a 5-page scan/);
});

check('what it throws for a missing or doubled page is a plain Error (a bug, core-contract.md § 4), naming pages and counts only', () => {
  for (const bad of [() => tally([ready(1, 2)], 3), () => tally([ready(1, 2), ready(2, 3)], 3)]) {
    let thrown;
    try { bad(); } catch (e) { thrown = e; }
    assert.ok(thrown instanceof Error && !(thrown instanceof TypeError));
    assert.match(thrown.message, /This is a bug, not a paper problem\.$/);
    assert.ok(!/[A-Z]{2}\d|a_|student/i.test(thrown.message.replace('This is a bug, not a paper problem.', '')), thrown.message);
  }
});

/* ── through the split and quarantine ───────────────────────────────────── */

const student = (id, first, last, folderId = `f_${id}`) => ({ id, first, last, folderId });
const ids = Array.from({ length: 30 }, (_, i) => `ST${String(i).padStart(4, '0')}`);
const ROSTER = { classes: [{ id: CLASS, label: 'Block B', roster: ids }],
  students: ids.map((id, i) => student(id, `First${i}`, `Last${i}`)) };
const ASSIGNMENTS = [{ id: A, title: 'Crucible essay' }];
const PRINTS = [{ id: 'pj_30', at: '2026-12-14T07:52:10-05:00', assignmentId: A, classId: CLASS, pages: 3, copies: ids.map((studentId) => ({ studentId })) }];
const cover = (id) => buildPayload(id, A).payload;
const judge = (scan) => classify(splitPages(scan), ROSTER, ASSIGNMENTS, PRINTS);

check('a cover_unread section held (WO-4.12): its pages count as unresolved, and the scan balances', () => {
  // A class of 30 on a 3-page assignment; ST0012's cover was seen but not read.
  const scan = ids.flatMap((id, i) => [i === 12 ? { seen: true } : cover(id), null, null]);
  const rs = judge(scan);
  const unread = rs.filter((r) => r.reason === 'cover_unread');
  assert.deepEqual(unread.map((r) => [r.from, r.to, r.status]), [[37, 39, 'unresolved']]);
  assert.deepEqual(tally(rs, scan.length), { scanned: 90, ready: 87, unresolved: 3 });
  // And alone: a scan that is nothing but a seen page and its pages.
  const alone = judge([{ seen: true }, null, null, null]);
  assert.deepEqual(alone.map((r) => r.reason), ['cover_unread']);
  assert.deepEqual(tally(alone, 4), { scanned: 4, ready: 0, unresolved: 4 });
});

check('a class of 30 with a leading page, an unreadable code and a short section: 3 holds, and it balances', () => {
  const scan = [null];
  ids.forEach((id, i) => {
    if (i === 5) scan.push('PF1|' + id, null, null);        // a code that breaks qr-spec.md § 1
    else if (i === 20) scan.push(cover(id), null);          // short: 2 of 3
    else scan.push(cover(id), null, null);
  });
  const rs = judge(scan);
  const reasons = rs.filter((r) => r.status === 'unresolved').map((r) => r.reason);
  // The unreadable code's pages join the section it starts (split.js), held as unreadable_payload.
  assert.deepEqual(reasons, ['leading_pages', 'unreadable_payload', 'suspicious_length']);
  assert.deepEqual(tally(rs, scan.length), { scanned: 90, ready: 84, unresolved: 6 });
});

check('every split of 2,000 seeded random scans balances after classify(), and the sum is every page', () => {
  let seed = 46;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let n = 0; n < 2000; n++) {
    const length = Math.floor(rand() * 40);
    const scan = Array.from({ length }, () => {
      const r = rand();
      if (r < 0.25) return cover(ids[Math.floor(rand() * ids.length)]);
      if (r < 0.28) return { seen: true };
      if (r < 0.30) return 'PF1|broken';
      if (r < 0.31) return 'PF9|' + ids[0];
      return null;
    });
    const rs = judge(scan);
    const t = tally(rs, length);
    assert.equal(t.scanned, length);
    assert.equal(t.ready + t.unresolved, length, `scan ${n}`);
  }
});

/* ── inputs ─────────────────────────────────────────────────────────────── */

check('the input is not changed', () => {
  const sections = [held(1, 1), ready(2, 3)];
  const before = JSON.stringify(sections);
  tally(sections, 3);
  assert.equal(JSON.stringify(sections), before);
});

check('anything not in the shape is a bug, and throws a TypeError', () => {
  assert.throws(() => tally(null, 0), TypeError);
  assert.throws(() => tally([{ from: 0, to: 1, status: 'ready' }], 1), TypeError);
  assert.throws(() => tally([{ from: 2, to: 1, status: 'ready' }], 2), TypeError);
  assert.throws(() => tally([{ from: 1, to: 1 }], 1), /status is 'ready' or 'unresolved'/, 'a section splitPages() gave, not yet classified');
  assert.throws(() => tally([{ from: 1, to: 1, status: 'held' }], 1), TypeError);
  assert.throws(() => tally([{ from: 1, to: 2, pages: 3, status: 'ready' }], 2), /pages is 3, not the 2/);
  assert.throws(() => tally([], -1), TypeError);
  assert.throws(() => tally([], 1.5), TypeError);
  assert.throws(() => tally([], '3'), TypeError);
});

/* ── the seam ───────────────────────────────────────────────────────────── */

check('tally.js imports nothing', () => {
  const src = readFileSync(join(LOGIC, 'tally.js'), 'utf8');
  assert.ok(!/^\s*import\s/m.test(src) && !/\bimport\s*\(/.test(src));
});

if (failures) { console.log(`\n${failures} failed`); process.exitCode = 1; }
