/*
  The review after filing (WO-5.6): what became of each section, laid over the review's own judgement, so a
  refused section stays in the review as unresolved, with its reason, and one that is filed is never sent again.
  Core, so both shells hold a refused section the same way (core-contract.md § 3, Review and File).

    outcomeOf(answer)      one of file-job.js's answers → what it leaves on its section, or null for nothing:
        'filed'            it is in the folder
        'may_be_filed'     no answer, a 5xx or an error in the app: it may be in the folder, and nobody can say
        'refused'          Google took no file (upload_refused), or no PDF could be made (pdf_failed)
      with { kind, why, studentId, assignmentId, name, folderId, googleStatus, googleReason }. The other whys leave
      nothing: a section not confirmed, not tried or turned away with the sign-in is as the review had it, and
      one with no folder is held by the review's own no_folder, until it has one.

    afterFiling(sections, outcomes, roster)
      sections   review.js judge()'s; outcomes a Map from a section's first page to outcomeOf()'s; roster § 2a's
      → the sections, each with an outcome carrying it as `outcome`:
        filed         ready whatever the judgement says now: its pages are filed, and count so
        may_be_filed  unresolved, that reason first. NOT to be sent again: that could file the pages twice
        refused       unresolved, its why first, for as long as the student's folder is the one that refused.
                      ONCE THE FOLDER IS ANOTHER ONE, set by any route, the refusal no longer says anything about
                      where the file would go, so it is dropped and the section is judged as if never sent
      so tally() (WO-4.6) counts a refused section with the unresolved, in the same sum as the rows.

    mayFileAgain(section)  is a refusal the only thing that holds it? Then it may be sent again, alone.
    folderMayHelp(outcome) could picking the folder mend this refusal? A 404, and a 403 unless Google's own word
                           for it is one that another folder, or another look at this one, cannot change: storage
                           full, too many requests, the school's policy, the API switched off. A 403 with no word,
                           or one not listed here, offers it: that is the case the documentation warns of
                           (DESIGN.md § Direction, the caution). Google's words:
                           developers.google.com/workspace/drive/api/guides/handle-errors, read 2026-12-23.

  Pure: no DOM, storage, network or library. Tested in tools/tests/after-filing.test.mjs.
*/

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/* Google's words for a request it will not take just now, from anyone. */
export const TOO_FAST = Object.freeze(['userRateLimitExceeded', 'rateLimitExceeded', 'sharingRateLimitExceeded', 'dailyLimitExceeded']);
const NOT_THE_FOLDER = new Set([...TOO_FAST, 'storageQuotaExceeded', 'activeItemCreationLimitExceeded', 'domainPolicy',
  'accessNotConfigured', 'insufficientPermissions']);

export function outcomeOf(a) {
  if (!isObject(a)) return null;
  const kind = a.status === 'filed' ? 'filed' : a.unsure ? 'may_be_filed'
    : a.why === 'upload_refused' || a.why === 'pdf_failed' ? 'refused' : '';
  if (!kind) return null;
  const { why, studentId, assignmentId, name, folderId, googleStatus, googleReason } = a;
  return { kind, why: why || '', studentId, assignmentId, name, folderId, googleStatus, googleReason };
}

export function afterFiling(sections, outcomes, roster) {
  if (!outcomes || !outcomes.size) return sections;
  const folderOf = new Map((roster && Array.isArray(roster.students) ? roster.students : []).map((s) => [s.id, s.folderId]));
  return sections.map((s) => {
    const o = outcomes.get(s.from);
    if (!o || !s.code || s.code.studentId !== o.studentId || s.code.assignmentId !== o.assignmentId) return s;
    if (o.kind === 'filed') {
      const out = { ...s, status: 'ready', reasons: [], outcome: o };
      delete out.reason;
      return out;
    }
    if (o.kind === 'refused' && o.why === 'upload_refused' && folderOf.get(o.studentId) !== o.folderId) return s;
    const reason = o.kind === 'refused' ? o.why : 'may_be_filed';
    return { ...s, status: 'unresolved', reason, reasons: [reason, ...s.reasons], outcome: o };
  });
}

export const mayFileAgain = (s) => !!(s.outcome && s.outcome.kind === 'refused' && s.reasons.length === 1);

export function folderMayHelp(o) {
  if (!o || o.kind !== 'refused' || o.why !== 'upload_refused') return false;
  return o.googleStatus === 404 || (o.googleStatus === 403 && !NOT_THE_FOLDER.has(o.googleReason));
}
