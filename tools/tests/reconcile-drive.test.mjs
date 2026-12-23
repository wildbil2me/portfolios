/* The record checked against Drive (WO-5.7): app/core/logic/reconcile-drive.js compare() and applyCheck(), and the
   numbers (2) and (3) after a check (naming.js), in bare Node.

     - SETTLED: an interrupted run with one upload landed and one not; a landed file in the trash; two files for one entry.
     - WHEN AN EMPTY PLACE IN THE LIST IS BELIEVED: not for another account's list, nor for an upload just started or stamped in the future.
     - MISSING: the record rebuilt; a lost run dated from Drive; what is not this year's, or not well tagged, left alone.
     - GONE: trashed or not listed, never written, never claimed when the list is not this record's.
     - THE TOTALS AND THE RUN'S END: every page of an ended run in one place; a run cut short still cut short.
     - A NUMBER USED STAYS USED, in the forecast and in the file's own name alike.
     - A RUN SETTLED FROM ANOTHER WINDOW WHILE IT WAS PAUSED (core/logic/file-job.js).

   Every name and id is made up. Run:  node tools/tests/reconcile-drive.test.mjs */
import assert from 'node:assert/strict';
import { compare, applyCheck, signatureOf, LAG_MS } from '../../app/core/logic/reconcile-drive.js';
import { interruptedRuns, hasRun } from '../../app/core/logic/run-record.js';
import { filedTags } from '../../app/core/logic/filed-tags.js';
import { suffixFor, suffixesFor, fileName } from '../../app/core/logic/naming.js';
import { settleOutcomes } from '../../app/core/logic/after-filing.js';
import { fileSections } from '../../app/core/logic/file-job.js';

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};
const clone = (o) => structuredClone(o);

const RUN = 'rn_aaaaaaaaa1';
const AT = '2026-12-23T09:00:00-05:00';
const NOW = '2026-12-23T10:00:00-05:00';
const YEAR = { now: NOW, students: ['S1', 'S2', 'S3', 'S4'], assignments: ['a_one'] };
let n = 0;
const DEPS = { newId: (p) => p + '_new' + ++n, stampOf: (ms) => 'local ' + new Date(ms).toISOString(), now: NOW };

/* Section k is student Sk's, two pages: [1, 2], [3, 4]… */
const pagesAt = (k) => [2 * k - 1, 2 * k];
const entry = (k, more = {}) => ({ studentId: 'S' + k, assignmentId: 'a_one', pages: pagesAt(k), name: `Essay - S${k}.pdf`, folderId: 'folder' + k, at: AT, ...more });
const filing = (k, more = {}) => ({ id: 'fl_' + k, run: RUN, studentId: 'S' + k, assignmentId: 'a_one', folderId: 'folder' + k, fileId: 'file' + k, name: `Essay - S${k}.pdf`, pages: pagesAt(k), ...more });
const file = (k, more = {}, tags = {}) => ({
  id: 'file' + k, name: `Essay - S${k}.pdf`, parents: ['folder' + k], trashed: false, createdTime: '2026-12-23T14:00:0' + k + '.000Z',
  appProperties: { ...filedTags({ studentId: 'S' + k, assignmentId: 'a_one', runId: RUN, from: 2 * k - 1, to: 2 * k }), ...tags }, ...more,
});
const run = (more = {}) => ({ id: RUN, at: AT, status: 'filing', scan: { name: 'scan.pdf', bytes: 9, sha256: 'x' }, pagesScanned: 8, ...more });
const applied = (block, files, year = YEAR) => {
  const next = clone(block);
  const counts = applyCheck(next, compare(next, files, year), DEPS);
  return { next, counts, run: next.runs.find((r) => r.id === RUN) };
};
const pagesOf = (list) => (list || []).reduce((k, e) => k + e.pages[1] - e.pages[0] + 1, 0);
function balanced(block, r) {
  const filed = pagesOf(block.filings.filter((f) => f.run === r.id));
  assert.equal(r.pagesFiled, filed);
  assert.equal(r.pagesUnresolved, pagesOf(r.unresolved) + pagesOf(r.refused) + pagesOf(r.open));
  assert.equal(r.pagesFiled + r.pagesUnresolved, r.pagesScanned);
}

/* A run that reached its end with S1 filed, two uploads unknown and one section not confirmed. */
const ended = () => ({ v: 1, filings: [filing(1)], runs: [run({ open: [entry(2), entry(3)], pagesFiled: 2, pagesUnresolved: 6,
  unresolved: [{ pages: [7, 8], reason: 'not_confirmed', studentId: 'S4', assignmentId: 'a_one' }] })] });

await check('AN INTERRUPTED RUN, one upload landed and one not: the first is its filing, the second closed; nothing changed by comparing', () => {
  const block = ended();
  const before = clone(block);
  const r = compare(block, [file(1), file(2)], YEAR);
  assert.deepEqual(r.settled.map((s) => [s.entry.pages, s.landed, s.file && s.file.id]), [[[3, 4], true, 'file2'], [[5, 6], false, null]]);
  assert.deepEqual([r.missing, r.gone, r.waiting, r.unplaced, r.unseen], [[], [], [], [], 0]);
  assert.deepEqual(block, before);
  const { next, counts, run: done } = applied(block, [file(1), file(2)]);
  assert.deepEqual(counts, { filed: 1, closed: 1, restored: 0 });
  assert.deepEqual({ ...next.filings[1], id: '' }, { ...filing(2), id: '' });
  assert.equal(done.status, 'done');
  assert.deepEqual(done.unresolved.at(-1), { pages: [5, 6], reason: 'not_uploaded', studentId: 'S3', assignmentId: 'a_one' });
  balanced(next, done);
  const again = compare(next, [file(1), file(2)], YEAR);
  assert.deepEqual([again.settled, again.missing, again.waiting], [[], [], []], 'a second time there is nothing to do');
});

await check('CUT SHORT, no totals written: settled, it stays "filing" while pages are in no list, and ends when every page is filed', () => {
  const cut = { v: 1, filings: [filing(1)], runs: [run({ open: [entry(2)] })] };
  const one = applied(cut, [file(1), file(2)]);
  assert.deepEqual([one.run.status, one.run.open, one.run.pagesFiled], ['filing', undefined, undefined]);
  const [item] = interruptedRuns(one.next);
  assert.deepEqual([item.filed, item.unfiled], [4, 4], 'its unfiled pages are still said');
  cut.runs[0].pagesScanned = 4;
  const all = applied(cut, [file(1), file(2)]);
  assert.deepEqual([all.run.status, all.run.pagesFiled, all.run.pagesUnresolved], ['done', 4, 0]);
});

await check('A LANDED FILE IN THE TRASH did land: a filing, then gone; two files for one entry: one filing, the one not in the trash, the other left alone', () => {
  const block = ended();
  const trashed = file(2, { trashed: true });
  const r = compare(block, [file(1), trashed, file(3)], YEAR);
  assert.deepEqual(r.settled.map((s) => [s.landed, s.trashed]), [[true, true], [true, false]]);
  const { next } = applied(block, [file(1), trashed, file(3)]);
  assert.deepEqual(compare(next, [file(1), trashed, file(3)], YEAR).gone.map((g) => [g.filing.fileId, g.why]), [['file2', 'trashed']]);
  const two = compare(block, [file(1), trashed, file(2, { id: 'copy2' }), file(3)], YEAR);
  assert.equal(two.settled[0].file.id, 'copy2');
  assert.deepEqual(two.unplaced.map((u) => [u.file.id, u.why]), [['file2', 'trashed']]);
  const both = compare(block, [file(1), file(2), file(2, { id: 'copy2' }), file(3)], YEAR);
  assert.deepEqual([both.settled[0].file.id, both.unplaced.map((u) => u.why), both.missing], ['file2', ['second_copy'], []]);
});

await check('ANOTHER ACCOUNT\'S LIST closes nothing and calls nothing gone; one file of the run\'s own is enough, and another run\'s is not when this run filed something', () => {
  for (const files of [[], [file(1, { id: 'elsewhere' }, { runId: 'rn_other', assignmentId: 'a_other' })]]) {
    const r = compare(ended(), files, YEAR);
    assert.deepEqual([r.settled, r.gone, r.unseen], [[], [], 1]);
    assert.deepEqual(r.waiting.map((w) => w.why), ['account', 'account']);
  }
  const block = ended();
  block.runs.unshift({ ...run(), id: 'rn_before', status: 'done' });
  block.filings.unshift(filing(4, { run: 'rn_before', id: 'fl_b', fileId: 'before' }));
  const r = compare(block, [file(4, { id: 'before' }, { runId: 'rn_before' })], YEAR);
  assert.deepEqual([r.settled.length, r.waiting.length], [0, 2], 'the run filed one, and it is not in the list either');
  block.filings.pop();   // now the run has filed nothing: the record's other file is what there is to go by
  assert.equal(compare(block, [file(4, { id: 'before' }, { runId: 'rn_before' })], YEAR).settled.length, 2);
});

await check('AN UPLOAD JUST STARTED waits, however long its run has been going; without its own time, the run\'s is used', () => {
  const at = (ms) => new Date(Date.parse(NOW) - ms).toISOString();
  const why = (e, r = {}) => compare({ filings: [filing(1)], runs: [run({ open: [e], ...r })] }, [file(1)], YEAR).waiting.map((w) => w.why);
  assert.deepEqual(why(entry(2, { at: at(LAG_MS - 1000) })), ['recent']);
  assert.deepEqual(why(entry(2, { at: at(LAG_MS) })), []);
  assert.deepEqual(why(entry(2, { at: undefined }), { at: at(1000) }), ['recent']);
  assert.deepEqual(why(entry(2, { at: 'not a date' })), ['recent'], 'a time that cannot be read proves nothing');
});

await check('AN UPLOAD STAMPED IN THE FUTURE waits until the clock is five minutes past its stamp; listed, it has landed whatever its stamp', () => {
  const at = (ms) => new Date(Date.parse(NOW) + ms).toISOString();
  const go = (e, files = [file(1)], now = NOW, r = {}) => {
    const got = compare({ filings: [filing(1)], runs: [run({ open: [e], ...r })] }, files, { ...YEAR, now });
    return [got.settled.map((s) => s.landed), got.waiting.map((w) => w.why)];
  };
  for (const ms of [1000, LAG_MS - 1000, LAG_MS, LAG_MS + 1000, 9 * 60 * 1000, 24 * 60 * 60 * 1000]) {
    assert.deepEqual(go(entry(2, { at: at(ms) })), [[], ['ahead']], ms + ' ms ahead');
  }
  const ahead = entry(2, { at: at(2 * LAG_MS) });
  assert.deepEqual(go(entry(2, { at: undefined }), [file(1)], NOW, { at: at(2 * LAG_MS) }), [[], ['ahead']], 'by its run\'s time, without its own');
  assert.deepEqual(go(ahead, [file(1), file(2)]), [[true], []], 'its file is listed');
  assert.deepEqual(go(ahead, [file(1)], at(2 * LAG_MS)), [[], ['recent']], 'the clock has reached the stamp');
  assert.deepEqual(go(ahead, [file(1)], at(3 * LAG_MS)), [[false], []], 'and is five minutes past it');
});

await check('A RECORD LOST: every tagged file is missing, and restored into its run, dated from Drive, with no facts made up', () => {
  const files = [file(2), file(1), file(3, { parents: [] })];
  const r = compare(null, files, YEAR);
  assert.deepEqual([r.missing.map((m) => m.file.id), r.unseen], [['file2', 'file1', 'file3'], 0]);
  const block = {};
  assert.deepEqual(applyCheck(block, r, DEPS), { filed: 0, closed: 0, restored: 3 });
  assert.deepEqual(block.runs, [{ id: RUN, at: 'local 2026-12-23T14:00:01.000Z', status: 'restored' }]);
  assert.equal(block.v, 1);
  assert.deepEqual({ ...block.filings[1], id: '' }, { ...filing(1), id: '', restored: NOW });
  assert.equal('folderId' in block.filings[2], false, 'Drive did not say where it is');
  assert.ok(block.filings.every((f) => hasRun(block, f.run)));
  assert.deepEqual(interruptedRuns(block), []);
  /* More of the same run later goes into the same one. */
  applyCheck(block, compare(block, [...files, file(4)], YEAR), DEPS);
  assert.deepEqual([block.runs.length, block.filings.length], [1, 4]);
});

await check('ONLY THE FILINGS LOST, the run still there: restored to it, and its totals, which counted them, stay as they were', () => {
  const block = { v: 1, filings: [], runs: [run({ status: 'done', pagesScanned: 4, pagesFiled: 4, pagesUnresolved: 0 })] };
  const { next, run: r } = applied(block, [file(1), file(2)]);
  assert.equal(next.filings.length, 2);
  balanced(next, r);
});

await check('CLOSED TOO SOON, and listed by a later check: restored, taken out of not_uploaded, and the totals follow', () => {
  const closed = applied(ended(), [file(1), file(2)]).next;
  const { next, run: r } = applied(closed, [file(1), file(2), file(3)]);
  assert.equal(next.filings.length, 3);
  assert.deepEqual(r.unresolved.map((u) => u.reason), ['not_confirmed']);
  balanced(next, r);
});

await check('LEFT ALONE AND SHOWN: another year\'s, a student or assignment not in the year, the trash, tags that are not ours, pages the scan never had, no date', () => {
  const block = { filings: [filing(1)], runs: [run()] };
  const why = (f, year = YEAR, b = block) => { const r = compare(b, [file(1), f], year); assert.deepEqual(r.missing, []); return r.unplaced.map((u) => u.why); };
  assert.deepEqual(why(file(2, {}, { runId: 'rn_old', assignmentId: 'a_old' })), ['other_year']);
  assert.deepEqual(why(file(2), { ...YEAR, assignments: [] }), ['unknown_assignment']);
  assert.deepEqual(why(file(2), { ...YEAR, students: ['S1'] }), ['unknown_student']);
  assert.deepEqual(why(file(2, { trashed: true })), ['trashed']);
  assert.deepEqual(why(file(4, {}, { pages: '9-10' })), ['bad_tags'], 'the scan had 8 pages');
  assert.deepEqual(why(file(2, { createdTime: '' }, { runId: 'rn_lost' })), ['no_date']);
  assert.deepEqual(why(file(2, {}, { pages: '1-2' })), ['second_copy'], 'those pages are filed');
  for (const bad of [{ pages: '4-3' }, { pages: '0-2' }, { pages: '3' }, { pages: undefined }, { pages: '3-4x' }, { studentId: 'S 2' }, { studentId: undefined },
    { assignmentId: '' }, { assignmentId: 'a_far_too_long_for_one' }, { runId: undefined }, { runId: 7 }]) {
    assert.deepEqual(why(file(2, {}, bad)), ['bad_tags'], JSON.stringify(bad));
  }
  assert.deepEqual(compare(block, [file(1), { id: 'bare', name: '', parents: [], trashed: false, createdTime: '', appProperties: {} }], YEAR).unplaced.map((u) => u.why), ['bad_tags']);
});

await check('GONE: in the trash, or not listed; the record is not touched', () => {
  const block = { filings: [filing(1), filing(2), filing(3)], runs: [run()] };
  const r = compare(block, [file(1), file(2, { trashed: true })], YEAR);
  assert.deepEqual(r.gone.map((g) => [g.filing.id, g.why]), [['fl_2', 'trashed'], ['fl_3', 'not_listed']]);
  const next = clone(block);
  applyCheck(next, r, DEPS);
  assert.deepEqual(next, block);
});

await check('signatureOf(): the same for the same work, another for any other', () => {
  const a = compare(ended(), [file(1), file(2)], YEAR);
  assert.equal(signatureOf(a), signatureOf(compare(ended(), [file(1), file(2)], YEAR)));
  assert.notEqual(signatureOf(a), signatureOf(compare(ended(), [file(1), file(2), file(3)], YEAR)));
  assert.notEqual(signatureOf(a), signatureOf(compare(ended(), [file(1), file(2), file(4)], YEAR)));
});

/* ── a number used stays used ── */

const S = { first: 'Ivy', last: 'Sample' };
const nameOf = (suffix) => fileName(S, { title: 'Essay' }, suffix);
const pair = (names) => names.map((suffix, i) => ({ studentId: 'S1', assignmentId: 'a_one', name: nameOf(suffix), id: i }));

await check('AN UPLOAD CLOSED AS NOT UPLOADED after a later file was numbered past it: the next is past both, never that name again', () => {
  /* Plain filed; (2) unknown; (3) filed since; then the (2) turns out not to be there. */
  const block = { v: 1, filings: [filing(1, { name: nameOf('') }), filing(1, { id: 'fl_c', run: 'rn_c', fileId: 'filec', name: nameOf('(3)') })],
    runs: [run({ open: [entry(1, { pages: [3, 4], name: nameOf('(2)') })] }), { ...run(), id: 'rn_c', status: 'done' }] };
  const files = [file(1), file(1, { id: 'filec' }, { runId: 'rn_c' })];
  assert.equal(suffixFor(block.filings, 'S1', 'a_one', block.runs[0].open), '(4)');
  const { next, counts } = applied(block, files);
  assert.equal(counts.closed, 1);
  const suffix = suffixFor(next.filings, 'S1', 'a_one');
  assert.equal(suffix, '(4)');
  assert.ok(!next.filings.some((f) => f.name === nameOf(suffix)));
});

await check('ONLY SOME FILINGS RESTORED, plain and (3): the next is (4); the forecast and the upload\'s own number agree, whatever is on record', () => {
  assert.equal(suffixFor(pair(['', '(3)']), 'S1', 'a_one'), '(4)');
  assert.equal(suffixFor(pair(['(12)']), 'S1', 'a_one'), '(13)');
  assert.equal(suffixFor(pair(['']), 'S1', 'a_one'), '(2)');
  assert.equal(suffixFor([{ studentId: 'S1', assignmentId: 'a_one', name: 'Essay (2024).pdf' }], 'S1', 'a_one'), '(2)', 'a year is not a number of ours');
  assert.equal(suffixFor(pair(['(3)']), 'S2', 'a_one'), '', 'another student\'s numbers are theirs');
  const code = { studentId: 'S1', assignmentId: 'a_one' };
  for (const names of [[], [''], ['', '(3)'], ['(2)'], ['', '(2)', '(5)']]) {
    const forecast = suffixesFor(pair(names), [{ from: 1, to: 2, code }, { from: 3, to: 4, code }]).map((x) => x.suffix);
    const filings = pair(names);
    for (const want of forecast) {
      assert.equal(suffixFor(filings, 'S1', 'a_one'), want, JSON.stringify(names));
      filings.push({ studentId: 'S1', assignmentId: 'a_one', name: nameOf(want) });
    }
  }
  assert.equal(suffixesFor(pair(['', '(3)']), [{ from: 1, to: 2, code }])[0].used, 3, 'and the row can say why');
});

await check('settleOutcomes(): held while the entry is open or the record says nothing; filed, or let go, once it does', () => {
  const o = { kind: 'may_be_filed', why: 'network', studentId: 'S2', assignmentId: 'a_one', name: 'x.pdf' };
  const map = new Map([[3, o], [1, { kind: 'filed', studentId: 'S1', assignmentId: 'a_one' }]]);
  const at = (block) => { const got = settleOutcomes(map, block, new Set([RUN])).get(3); return got ? got.kind : 'let go'; };
  assert.equal(at(ended()), 'may_be_filed');
  assert.equal(at(null), 'may_be_filed');
  assert.equal(at({ filings: [], runs: [] }), 'may_be_filed', 'an older backup, without the run');
  assert.equal(at(applied(ended(), [file(1), file(2)]).next), 'filed');
  const closed = applied(ended(), [file(1)]).next;
  assert.equal(at(closed), 'let go');
  closed.runs.push(run({ id: 'rn_again', open: [entry(2)] }));
  assert.equal(settleOutcomes(map, closed, new Set([RUN, 'rn_again'])).get(3).kind, 'may_be_filed', 'sent again, and unknown again');
});

/* ── a run paused here and settled in another window ── */

async function pausedRun(meanwhile) {
  let block = {};
  let k = 0;
  let uploads = 0;
  const sections = [1, 2, 3].map((i) => ({ from: 2 * i - 1, to: 2 * i, pages: 2, status: 'ready', confirmed: true, code: { studentId: 'S' + i, assignmentId: 'a_one' } }));
  const out = await fileSections(sections, {
    roster: { classes: [], students: [1, 2, 3].map((i) => ({ id: 'S' + i, first: 'F' + i, last: 'L' + i, folderId: 'folder' + i })) },
    titleOf: () => 'Essay', canRecord: () => true, now: () => AT, scan: { name: 's.pdf', bytes: 9, sha256: 'x', pages: 6 },
    newId: (p) => p + '_' + ++k, sectionPdf: async () => new Uint8Array([1]),
    store: { read: () => clone(block), update: async (fn) => { fn(block); return true; } },
    google: { uploadPdf: async () => (++uploads === 2 ? { ok: false, reason: 'network' } : { ok: true, fileId: 'up' + uploads }) },
    onPause: async ({ runId }) => { block = meanwhile(clone(block), runId); return true; },
  });
  return { out, block, run: block.runs[0], uploads };
}
const listed = (block, runId, more) => [{ ...file(1), id: 'up1', appProperties: { ...file(1).appProperties, runId } }, ...more];

await check('A RUN PAUSED HERE AND SETTLED ELSEWHERE goes on with every page in one place, its upload landed or not', async () => {
  for (const landed of [true, false]) {
    const p = await pausedRun((block, runId) => {
      applyCheck(block, compare(block, listed(block, runId, landed ? [{ ...file(2), appProperties: { ...file(2).appProperties, runId } }] : []), { ...YEAR, now: NOW }), DEPS);
      return block;
    });
    assert.equal(p.uploads, 3);
    assert.deepEqual([p.out.stopped, p.run.status, p.run.open], ['', 'done', undefined]);
    assert.equal(p.block.filings.length, landed ? 3 : 2);
    balanced(p.block, p.run);
  }
});

await check('A RUN ENDED ELSEWHERE while it was paused here writes and sends nothing more', async () => {
  const p = await pausedRun((block) => { block.runs[0].status = 'done'; return block; });
  assert.deepEqual([p.uploads, p.out.stopped, p.block.filings.length], [2, 'record_closed', 1]);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
