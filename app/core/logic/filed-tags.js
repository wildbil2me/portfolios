/*
  The tags every filed PDF carries in Drive (WO-5.3), so the file says whose it is, for which assignment
  and from which run, from Drive alone: a lost record can be rebuilt and a crash settled (WO-5.7).
  Written once, here, because both sides of the seam need them: the file job (file-job.js) puts them on
  each upload, and the adapter's search (app/google/find-filed.js) finds the files by the first.

    filedTags({ studentId, assignmentId, runId, from, to })
      → { pf: '1', studentId, assignmentId, runId, pages }

    pf            '1' on every filed PDF and on nothing else the app makes (the print snapshots and the
                  export's temporary copies have tags of their own: pfRole, pfTemp). THE ONLY TAG A
                  SEARCH EVER NAMES: a Drive search's query is part of a web address, so the student and the
                  run are matched in the page, never asked of Google (CLAUDE.md § Student data stays out
                  of the repo)
    studentId     the two ids in the section's code, as printed or as the teacher assigned them
    assignmentId
    runId         the run that filed it, the same on every file of one run (data-model.md § Runs, `rn_…`)
    pages         the section's range in the scan, inclusive, as 'from-to': '7-12', and '7-7' for one page.
                  Always both ends, so one split on '-' reads it back

  They travel as Drive `appProperties`: private to the app that set them, and strings only, at most 124
  bytes for a key and its value together (Google's limit). The longest ids a code may carry (qr-spec.md § 1:
  24 and 12 bytes, ASCII) come to 33 and 24 bytes with their keys, so no legal tag can meet the limit
  (tools/tests/file-job.test.mjs holds it).

  Pure: no DOM, storage, network or library, and imports nothing.
*/

export const FILED_TAG = Object.freeze({ key: 'pf', value: '1' });

export function filedTags({ studentId, assignmentId, runId, from, to }) {
  return { [FILED_TAG.key]: FILED_TAG.value, studentId, assignmentId, runId, pages: `${from}-${to}` };
}
