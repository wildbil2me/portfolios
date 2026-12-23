/* The review after filing (WO-5.6): app/core/logic/after-filing.js, in bare Node: what an answer leaves on its
   section, how it is laid over the review's judgement, when the refusal stops counting (another folder), and which
   refusals picking a folder could mend.
   Every id is made up. Run:  node tools/tests/after-filing.test.mjs */
import assert from 'node:assert/strict';
import { outcomeOf, afterFiling, mayFileAgain, folderMayHelp } from '../../app/core/logic/after-filing.js';

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const code = { studentId: 'KD42QX', assignmentId: 'a_after001' };
const ready = { from: 3, to: 4, pages: 2, code, status: 'ready', reasons: [], flags: [] };
const answer = (more) => ({ status: 'refused', from: 3, to: 4, ...code, name: 'x.pdf', folderId: 'F1', ...more });
const lay = (a, s = ready, folderId = 'F1') => afterFiling([s], new Map([[3, outcomeOf(a)]]), { students: [{ id: 'KD42QX', folderId }] })[0];

check('filed: ready whatever the judgement says by now, and marked', () => {
  const s = lay(answer({ status: 'filed' }), { ...ready, status: 'unresolved', reason: 'no_folder', reasons: ['no_folder'] }, null);
  assert.deepEqual([s.status, s.reasons, 'reason' in s, s.outcome.kind], ['ready', [], false, 'filed']);
});
check('no answer, a 5xx, an error in the app: unresolved, may_be_filed, never to be sent again', () => {
  for (const why of ['network', 'upload_error', 'upload_refused']) {
    const s = lay(answer({ why, unsure: true }));
    assert.deepEqual([s.status, s.reason, mayFileAgain(s), folderMayHelp(s.outcome)], ['unresolved', 'may_be_filed', false, false]);
  }
});
check('refused: unresolved with its why first, until the folder is another one; a second hold stops it being sent', () => {
  const no = answer({ why: 'upload_refused', googleStatus: 403 });
  assert.deepEqual([lay(no).status, lay(no).reason, mayFileAgain(lay(no))], ['unresolved', 'upload_refused', true]);
  assert.equal(lay(no, ready, 'F2'), ready, 'another folder: judged as if never sent');
  const twice = lay(no, { ...ready, status: 'unresolved', reason: 'duplicate_code', reasons: ['duplicate_code'] });
  assert.deepEqual([twice.reasons, mayFileAgain(twice)], [['upload_refused', 'duplicate_code'], false]);
  assert.equal(lay(answer({ why: 'pdf_failed' }), ready, 'F2').reason, 'pdf_failed');
});
check('the other whys leave nothing, and an outcome of another student\'s section is not laid on this one', () => {
  for (const why of ['unresolved', 'not_confirmed', 'no_folder', 'not_signed_in', 'not_attempted', 'already_filed', 'may_be_filed']) assert.equal(outcomeOf(answer({ why })), null, why);
  const s = { ...ready, code: { ...code, studentId: 'ZZ99ZZ' } };
  assert.equal(lay(answer({ status: 'filed' }), s), s);
});
check('Pick this folder… is for a 404, and a 403 that is not said to be about something else', () => {
  const may = (googleStatus, googleReason) => folderMayHelp(outcomeOf(answer({ why: 'upload_refused', googleStatus, googleReason })));
  assert.deepEqual([may(404), may(403), may(403, 'insufficientFilePermissions'), may(403, 'appNotAuthorizedToFile'), may(403, 'aWordNotListed')], [true, true, true, true, true]);
  assert.deepEqual([may(403, 'storageQuotaExceeded'), may(403, 'userRateLimitExceeded'), may(403, 'domainPolicy'), may(429), may(400)], [false, false, false, false, false]);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
