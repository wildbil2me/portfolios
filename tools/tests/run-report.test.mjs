/* A run read back (WO-5.9): app/core/logic/run-report.js, over runs written by the core's own writes
   (run-record.js), so the shapes are the ones filing makes.

     - EVERY SHAPE of run: ended, ended with an upload in doubt, cut short, gone on with, taken over, restored,
       one that filed nothing.
     - EVERY PAGE IN ONE PLACE: filed + open + refused + unresolved + unlisted = scanned, whatever the shape.
     - ANOTHER RUN OF THE SAME SCAN that filed a page this one left is named, before it or since.
     - NEWEST FIRST, and nothing written.

   Every name and id is made up. Run:  node tools/tests/run-report.test.mjs */
import assert from 'node:assert/strict';
import {
  startRun, openUpload, recordFiling, refuseUpload, finishRun, resumeRun, endTakenOver, notUploaded, settleRun, restoreRun,
} from '../../app/core/logic/run-record.js';
import { runReport, runsOnRecord } from '../../app/core/logic/run-report.js';

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const SCAN = { name: 'Block B.pdf', bytes: 10, sha256: 'aa' };
const who = (n) => ({ studentId: 's' + n, assignmentId: 'a1' });
const begin = (block, id, at, pages = 10, scan = SCAN) => startRun(block, { id, at, scan, pagesScanned: pages });
const file = (block, run, n, pages, more = {}) => recordFiling(block, run, { id: 'fl' + run + n, ...who(n), folderId: 'F' + n, fileId: 'D' + n, name: 'Essay - ' + n + '.pdf', pages, ...more });
const size = (list) => list.reduce((n, e) => n + e.pages[1] - e.pages[0] + 1, 0);
/* The report, its pages added up, and the block as it was. */
function read(block, id) {
  const before = JSON.stringify(block);
  const r = runReport(block, id);
  assert.equal(JSON.stringify(block), before, 'nothing is written');
  if (r.scanned !== null) assert.equal(r.pagesFiled + size(r.open) + size(r.refused) + size(r.unresolved) + size(r.unlisted), r.scanned, 'every page in one place');
  return r;
}

check('A RUN THAT ENDED: filed, refused and unresolved, by page, and its totals are the record\'s', () => {
  const b = {};
  begin(b, 'r1', '2026-12-24T10:00:00-05:00');
  file(b, 'r1', 2, [5, 6]);
  file(b, 'r1', 1, [3, 4]);
  refuseUpload(b, 'r1', { ...who(3), pages: [7, 8], why: 'upload_refused', status: 403 });
  finishRun(b, 'r1', { unresolved: [{ pages: [9, 10], reason: 'no_folder', ...who(4) }, { pages: [1, 2], reason: 'leading_pages' }], keepOpen: [] });
  const r = read(b, 'r1');
  assert.deepEqual([r.state, r.doubt, r.pagesFiled, r.pagesUnfiled, r.pagesElsewhere], ['done', false, b.runs[0].pagesFiled, b.runs[0].pagesUnresolved, 0]);
  assert.deepEqual([r.filed, r.refused, r.unresolved].map((l) => l.map((e) => e.pages[0])), [[3, 5], [7], [1, 9]]);
  assert.deepEqual([r.refused[0].status, r.open, r.unlisted], [403, [], []]);
});

check('A RUN THAT FILED NOTHING has its report', () => {
  const b = {};
  begin(b, 'r1', '2026-12-24T10:00:00-05:00', 4);
  finishRun(b, 'r1', { unresolved: [{ pages: [1, 4], reason: 'no_folder', ...who(1) }], keepOpen: [] });
  const r = read(b, 'r1');
  assert.deepEqual([r.state, r.filed, r.pagesFiled, r.pagesUnfiled], ['done', [], 0, 4]);
  assert.deepEqual(runsOnRecord(b).map((x) => [x.run.id, x.files, x.pagesFiled]), [['r1', 0, 0]]);
});

check('CUT SHORT: what is recorded, the upload in doubt, and the pages on no list; a refusal before it is kept', () => {
  const b = {};
  begin(b, 'r1', '2026-12-24T10:00:00-05:00');
  file(b, 'r1', 1, [1, 2]);
  refuseUpload(b, 'r1', { ...who(2), pages: [3, 4], why: 'upload_refused', status: 403 });
  openUpload(b, 'r1', { ...who(3), pages: [7, 8], name: 'x.pdf', folderId: 'F3', at: '' });
  const r = read(b, 'r1');
  assert.deepEqual([r.state, r.doubt, r.pagesFiled, r.pagesUnfiled], ['cut_short', true, 2, 8]);
  assert.deepEqual([r.refused, r.open, r.unlisted].map((l) => l.map((e) => e.pages)), [[[3, 4]], [[7, 8]], [[5, 6], [9, 10]]]);
});

check('GONE ON WITH and refused twice over: the page is counted once, the newest refusal', () => {
  const b = {};
  begin(b, 'r1', '2026-12-24T10:00:00-05:00', 4);
  refuseUpload(b, 'r1', { ...who(1), pages: [1, 2], why: 'upload_refused', status: 403 });
  resumeRun(b, 'r1', '2026-12-24T11:00:00-05:00');
  refuseUpload(b, 'r1', { ...who(1), pages: [1, 2], why: 'upload_refused', status: 404 });
  const r = read(b, 'r1');
  assert.deepEqual([r.refused.length, r.refused[0].status, r.unlisted.map((e) => e.pages)], [1, 404, [[3, 4]]]);
});

check('ENDED WITH AN UPLOAD IN DOUBT, then settled by a check: the report follows the record, landed or not', () => {
  for (const lands of [true, false]) {
    const b = {};
    begin(b, 'r1', '2026-12-24T10:00:00-05:00', 4);
    file(b, 'r1', 1, [1, 2]);
    openUpload(b, 'r1', { ...who(2), pages: [3, 4], name: 'x.pdf', folderId: 'F2', at: '' });
    finishRun(b, 'r1', { unresolved: [], keepOpen: [[3, 4]] });
    let r = read(b, 'r1');
    assert.deepEqual([r.state, r.doubt, r.open.length, r.unlisted], ['in_doubt', true, 1, []]);
    if (lands) file(b, 'r1', 2, [3, 4]); else notUploaded(b, 'r1', { ...who(2), pages: [3, 4] });
    settleRun(b, 'r1');
    r = read(b, 'r1');
    assert.deepEqual([r.state, r.doubt, r.open, r.pagesFiled, r.unresolved.map((e) => e.reason)], ['done', false, [], lands ? 4 : 2, lands ? [] : ['not_uploaded']]);
  }
});

check('ANOTHER RUN OF THE SAME SCAN filed what this one left: named, with the file when one file has all the pages; another scan\'s is not', () => {
  const b = {};
  begin(b, 'r1', '2026-12-24T10:00:00-05:00', 6);
  file(b, 'r1', 1, [1, 2]);
  refuseUpload(b, 'r1', { ...who(2), pages: [3, 4], why: 'upload_refused', status: 403 });
  finishRun(b, 'r1', { unresolved: [{ pages: [5, 6], reason: 'not_confirmed', ...who(3) }], keepOpen: [] });
  begin(b, 'r2', '2026-12-24T11:00:00-05:00', 6);
  file(b, 'r2', 2, [3, 4]);
  openUpload(b, 'r2', { ...who(3), pages: [5, 6], name: 'Essay - 3.pdf', folderId: 'F3', at: '' });
  finishRun(b, 'r2', { unresolved: [{ pages: [1, 2], reason: 'already_filed', ...who(1) }], keepOpen: [[5, 6]] });
  begin(b, 'r3', '2026-12-24T12:00:00-05:00', 6, { ...SCAN, sha256: 'bb' });
  file(b, 'r3', 9, [5, 6]);
  const seen = (e) => e.elsewhere.map((x) => [x.run.id, x.kind, x.pages, x.name]);
  const r1 = read(b, 'r1');
  assert.deepEqual([seen(r1.refused[0]), seen(r1.unresolved[0])], [[['r2', 'filed', 2, 'Essay - 2.pdf']], [['r2', 'may_be_filed', 2, 'Essay - 3.pdf']]]);
  assert.deepEqual([r1.pagesElsewhere, r1.doubt], [2, true]);
  const r2 = read(b, 'r2');
  assert.deepEqual([seen(r2.unresolved[0]), r2.pagesElsewhere], [[['r1', 'filed', 2, 'Essay - 1.pdf']], 2]);
  assert.deepEqual([read(b, 'r3').pagesElsewhere, read(b, 'r3').doubt], [0, false]);
});

check('TAKEN OVER: the whole left to a later run, how many of its pages that run filed, and no one name for several files', () => {
  const b = {};
  begin(b, 'r1', '2026-12-24T10:00:00-05:00', 6);
  file(b, 'r1', 1, [1, 2]);
  begin(b, 'r2', '2026-12-24T11:00:00-05:00', 6);
  file(b, 'r2', 2, [3, 4]);
  file(b, 'r2', 3, [5, 5]);
  finishRun(b, 'r2', { unresolved: [{ pages: [1, 2], reason: 'already_filed' }, { pages: [6, 6], reason: 'split_off' }], keepOpen: [] });
  endTakenOver(b, 'r2');
  const r = read(b, 'r1');
  assert.deepEqual([r.state, r.unresolved.map((e) => [e.pages, e.reason])], ['done', [[[3, 6], 'taken_over']]]);
  assert.deepEqual(r.unresolved[0].elsewhere.map((x) => [x.run.id, x.pages, x.name]), [['r2', 3, '']]);
});

check('RESTORED: its files, and no page count made up', () => {
  const b = {};
  restoreRun(b, { id: 'r1', at: '2026-12-01T10:00:00-05:00' });
  file(b, 'r1', 1, [3, 4], { restored: '2026-12-24T10:00:00-05:00' });
  const r = read(b, 'r1');
  assert.deepEqual([r.state, r.scanned, r.pagesFiled, r.pagesUnfiled, r.unlisted], ['restored', null, 2, null, []]);
});

check('THE LIST: newest first by when each started, whatever the order they were written in; no such run is null; no block is empty', () => {
  const b = {};
  begin(b, 'old', '2026-12-20T10:00:00-05:00');
  begin(b, 'new', '2026-12-24T10:00:00-05:00');
  restoreRun(b, { id: 'oldest', at: '2026-12-01T10:00:00-05:00' });
  begin(b, 'undated', undefined);
  assert.deepEqual(runsOnRecord(b).map((x) => x.run.id), ['new', 'old', 'oldest', 'undated']);
  assert.equal(runReport(b, 'nope'), null);
  assert.deepEqual([runsOnRecord(null), runsOnRecord({}), runReport(null, 'x')], [[], [], null]);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
