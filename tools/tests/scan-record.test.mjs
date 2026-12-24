/* A scan chosen again (WO-5.8): app/core/logic/scan-record.js, in bare Node: what the record says of a scan's pages, the
   sections cut to fit it, and which run may be gone on with; and run-record.js's end of a resumed run, every page in one
   list. Every id is made up. Run:  node tools/tests/scan-record.test.mjs */
import assert from 'node:assert/strict';
import { placesOf, fitToRecord, outcomesOnRecord, onRecord, cutShortRun, scanRuns, unmatchedFiling } from '../../app/core/logic/scan-record.js';
import { finishRun, endTakenOver, resumeRun, recordFiling, refuseUpload, interruptedRuns } from '../../app/core/logic/run-record.js';
import { afterFiling, mayFileTwice, outcomeOf } from '../../app/core/logic/after-filing.js';

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const SHA = 'a'.repeat(64);
const run = (id, more = {}) => ({ id, at: 't', status: 'done', scan: { name: id + '.pdf', bytes: 9, sha256: SHA }, pagesScanned: 9, ...more });
const code = (who) => ({ studentId: who, assignmentId: 'a_scan00001' });
const filing = (r, who, from, to, name = who + '.pdf') => ({ id: 'fl_' + r + from, run: r, ...code(who), fileId: 'f' + r + from, name, pages: [from, to] });
const open = (who, from, to) => ({ ...code(who), pages: [from, to], name: who + '.pdf', folderId: 'F', at: 't' });
const sec = (who, from, to, more = {}) => ({ from, to, code: who ? code(who) : null, ...(who ? {} : { issue: 'cover_unread' }),
  perPage: Array.from({ length: to - from + 1 }, (_, k) => ({ page: from + k, blank: false })), ...more });
const short = (sections) => sections.map((s) => [s.from, s.to, s.code ? s.code.studentId : s.issue]);
const fit = (sections, block) => fitToRecord(sections, placesOf(block, SHA));

check('SPLIT, AND FILED TO TWO: read again as one section of Ada\'s, it is the two that were filed, each its student\'s, pages and all', () => {
  const block = { runs: [run('r1')], filings: [filing('r1', 'ADA', 1, 3), filing('r1', 'BEN', 4, 6)] };
  const out = fit([sec('ADA', 1, 6), sec('CAM', 7, 9)], block);
  assert.deepEqual(short(out), [[1, 3, 'ADA'], [4, 6, 'BEN'], [7, 9, 'CAM']]);
  assert.deepEqual(out.map((s) => s.perPage.map((p) => p.page)), [[1, 2, 3], [4, 5, 6], [7, 8, 9]]);
  assert.deepEqual(out.map((s) => !!s.assigned), [false, true, false], 'the cover read for Ada was read; Ben was assigned');
  assert.equal(fitToRecord(out, placesOf(block, SHA)), out, 'and nothing more to change');
});

check('PART OF A SECTION ON RECORD: what is left keeps its cover\'s code, or is nobody\'s and held; never ready for the wrong student', () => {
  const at = (from, to, who = 'BEN') => ({ runs: [run('r1')], filings: [filing('r1', who, from, to)] });
  assert.deepEqual(short(fit([sec('ADA', 1, 9)], at(4, 6))), [[1, 3, 'ADA'], [4, 6, 'BEN'], [7, 9, 'split_off']]);
  assert.deepEqual(short(fit([sec('ADA', 1, 9)], at(1, 3, 'ADA'))), [[1, 3, 'ADA'], [4, 9, 'split_off']]);
  assert.deepEqual(short(fit([sec('ADA', 1, 4), sec(null, 5, 6), sec('CAM', 7, 9)], at(1, 6, 'ADA'))), [[1, 6, 'ADA'], [7, 9, 'CAM']], 'Not a cover, then filed: one section');
  assert.deepEqual(short(fit([sec(null, 1, 9)], at(1, 9))), [[1, 9, 'BEN']], 'a cover assigned by hand');
  assert.deepEqual(short(fit([sec('ADA', 1, 9, { excluded: true })], at(1, 9, 'ADA'))), [[1, 9, 'ADA']]);
  assert.equal(fit([sec('ADA', 1, 9, { excluded: true })], at(1, 9, 'ADA'))[0].excluded, undefined, 'filed wins over excluded');
});

check('MATCHED BY THE SCAN: another scan\'s runs, a restored run and no SHA-256 say nothing; a run cut short and one ended both do', () => {
  const sections = [sec('ADA', 1, 9)];
  const other = { runs: [run('r1', { scan: { sha256: 'b'.repeat(64) } }), { id: 'r2', at: 't', status: 'restored' }], filings: [filing('r1', 'ADA', 1, 9), filing('r2', 'ADA', 1, 9)] };
  assert.equal(fit(sections, other), sections);
  assert.deepEqual([scanRuns(other, SHA), scanRuns(other, ''), scanRuns({ runs: [{ id: 'x', scan: {} }] }, undefined), scanRuns(null, SHA)], [[], [], [], []]);
  assert.equal(unmatchedFiling(other, sections[0]).run, 'r2', 'the restored one may be it, and is only said');
  assert.equal(unmatchedFiling(other, sec('BEN', 1, 9)), null);
  for (const status of ['filing', 'done']) assert.equal(onRecord({ runs: [run('r1', { status })], filings: [filing('r1', 'ADA', 1, 9)] }, SHA, sections[0]), 'already_filed');
  assert.deepEqual(placesOf({ runs: 'x', filings: 7 }, SHA), []);
});

check('ANY PAGE LOCKS: a section over a page filed, or in doubt, is refused; File again passes a filing, never one in doubt nor its own run\'s', () => {
  const block = { runs: [run('r1', { open: [open('CAM', 7, 9)] })], filings: [filing('r1', 'BEN', 4, 6)] };
  const ask = (from, to, how) => onRecord(block, SHA, { from, to }, how);
  assert.deepEqual([ask(1, 3), ask(1, 4), ask(6, 9), ask(7, 7)], ['', 'already_filed', 'already_filed', 'may_be_filed']);
  assert.deepEqual([ask(4, 6, { again: true }), ask(6, 9, { again: true }), ask(4, 6, { again: true, runId: 'r1' })], ['', 'may_be_filed', 'already_filed']);
  assert.deepEqual([ask(7, 9, { runId: 'r1', opened: true }), ask(7, 9, { runId: 'r2', opened: true }), ask(7, 9, { runId: 'r1' })], ['', 'may_be_filed', 'may_be_filed'], 'only its own entry, once it has made it');
});

check('ONE SECTION FILED TWICE: the newest file is its row\'s, the older named beside it; a doubt or a refusal of a third changes neither', () => {
  const block = { runs: [run('r1'), run('r2')], filings: [filing('r1', 'ADA', 1, 3, 'A.pdf'), filing('r2', 'ADA', 1, 3, 'A (2).pdf')] };
  const sections = [sec('ADA', 1, 3)];
  const lay = (b, own) => outcomesOnRecord(sections, placesOf(b, SHA), own).get(1);
  assert.deepEqual([lay(block).kind, lay(block).name, lay(block).also, lay(block).doubt], ['filed', 'A (2).pdf', ['A.pdf'], undefined]);
  const third = { ...block, runs: [...block.runs, run('r3', { status: 'filing', open: [open('ADA', 1, 3)] })] };
  assert.deepEqual([lay(third).kind, lay(third).doubt], ['filed', true]);
  const no = outcomeOf({ status: 'refused', why: 'upload_refused', googleStatus: 403, ...code('ADA'), folderId: 'F' });
  const judged = (folderId, o) => afterFiling([{ ...sections[0], status: 'ready', reasons: [], flags: [] }], new Map([[1, o]]), { students: [{ id: 'ADA', folderId }] })[0];
  const refused = lay(block, new Map([[1, no]]));
  assert.deepEqual([judged('F', refused).status, !!judged('F', refused).outcome.refusal, !!judged('G', refused).outcome.refusal], ['ready', true, false]);
  assert.deepEqual([mayFileTwice(judged('F', refused)), mayFileTwice(judged('F', lay(third))), mayFileTwice(judged('F', { ...no, kind: 'filed' }))], [true, false, false], 'not in doubt, and only when on record');
});

check('RUNS THAT OVERLAP (filed before this work order, from two readings): every page is locked, the newest cut first', () => {
  const block = { runs: [run('r1'), run('r2')], filings: [filing('r1', 'ADA', 1, 6, 'old.pdf'), filing('r2', 'BEN', 4, 5)] };
  const out = fit([sec('ADA', 1, 6), sec('CAM', 7, 9)], block);
  assert.deepEqual(short(out), [[1, 3, 'ADA'], [4, 5, 'BEN'], [6, 6, 'ADA'], [7, 9, 'CAM']]);
  const laid = outcomesOnRecord(out, placesOf(block, SHA));
  assert.deepEqual([laid.get(1).part, laid.get(4).also, laid.get(6).part, laid.get(7)], [[1, 6], ['old.pdf'], [1, 6], undefined]);
});

check('WHICH RUN GOES ON: the newest of this scan that was cut short; never one that reached its end, another scan\'s or a restored one', () => {
  const cut = (id, more) => run(id, { status: 'filing', ...more });
  const id = (runs, pages = 9) => (cutShortRun({ runs }, SHA, pages) || {}).id;
  assert.equal(id([cut('r1'), cut('r2'), run('r3')]), 'r2');
  assert.equal(id([cut('r1', { pagesFiled: 3, pagesUnresolved: 6, open: [open('ADA', 1, 3)] })]), undefined, 'ended, with one in doubt');
  assert.equal(id([cut('r1', { scan: { sha256: 'b' } }), { id: 'x', status: 'restored' }]), undefined);
  assert.equal(id([cut('r1')], 8), undefined);
});

/* Every page of the run in exactly one list, and its totals theirs. */
function balanced(block, id) {
  const r = block.runs.find((x) => x.id === id);
  const lists = [block.filings.filter((f) => f.run === id), r.unresolved || [], r.refused || [], r.open || []];
  const pages = lists.map((l) => l.flatMap((e) => Array.from({ length: e.pages[1] - e.pages[0] + 1 }, (_, k) => e.pages[0] + k)));
  assert.deepEqual(pages.flat().sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual([r.pagesFiled, r.pagesUnresolved], [pages[0].length, 9 - pages[0].length]);
  return r;
}

check('A RESUMED RUN\'S END: refused before the cut and filed after is filed alone; refused and left out stays refused; a check\'s not_uploaded is not said twice', () => {
  const block = { filings: [filing('r1', 'ADA', 1, 2)], runs: [run('r1', { status: 'filing',
    refused: [{ ...code('BEN'), pages: [3, 4], why: 'upload_refused', status: 403 }, { ...code('CAM'), pages: [5, 5], why: 'upload_refused' }],
    unresolved: [{ pages: [6, 6], reason: 'not_uploaded', ...code('DEE') }], open: [open('EVE', 7, 7)] })] };
  resumeRun(block, 'r1', 'later');
  recordFiling(block, 'r1', { id: 'n', ...code('BEN'), fileId: 'x', name: 'n', pages: [3, 4], at: 'later' });
  /* Every section answered, as fileSections() does: the last read otherwise than it was, over a page refused. */
  finishRun(block, 'r1', { unresolved: [[1, 2], [3, 4], [5, 6], [7, 7], [8, 9]].map((pages) => ({ pages, reason: 'not_confirmed' })), keepOpen: [[7, 7]] });
  const r = balanced(block, 'r1');
  assert.deepEqual([r.status, r.resumed, r.refused.map((x) => x.pages), r.unresolved.map((u) => [u.pages, u.reason])],
    ['filing', ['later'], [[5, 5]], [[[6, 6], 'not_uploaded'], [[8, 9], 'not_confirmed']]]);
  assert.equal(block.filings[1].at, 'later');
  /* Refused again when it went on: the later refusal is the one kept. */
  const twice = { filings: [], runs: [run('r1', { status: 'filing', refused: [{ ...code('ADA'), pages: [1, 6], why: 'upload_refused' }] })] };
  refuseUpload(twice, 'r1', { ...code('BEN'), pages: [4, 6], why: 'upload_refused' });
  finishRun(twice, 'r1', { unresolved: [{ pages: [1, 3], reason: 'not_confirmed' }, { pages: [7, 9], reason: 'x' }], keepOpen: [] });
  assert.deepEqual(balanced(twice, 'r1').refused.map((x) => x.pages), [[4, 6]]);
});

check('THE OTHERS CUT SHORT END WITH IT, but for another scan\'s; one in doubt waits for its check', () => {
  const block = { filings: [filing('old', 'ADA', 1, 2)], runs: [run('old', { status: 'filing' }), run('doubt', { status: 'filing', open: [open('BEN', 3, 4)] }),
    run('other', { status: 'filing', scan: { sha256: 'b' } }), run('r1', { status: 'filing' })] };
  finishRun(block, 'r1', { unresolved: [{ pages: [1, 9], reason: 'not_confirmed' }], keepOpen: [] });
  endTakenOver(block, 'r1');
  assert.deepEqual([balanced(block, 'old').status, balanced(block, 'doubt').status, block.runs[2].status, balanced(block, 'r1').status], ['done', 'filing', 'filing', 'done']);
  assert.deepEqual(block.runs[0].unresolved, [{ pages: [3, 9], reason: 'taken_over' }]);
  assert.deepEqual(interruptedRuns(block).map((i) => [i.run.id, i.ended, i.unknown]), [['doubt', true, true], ['other', false, false]]);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
