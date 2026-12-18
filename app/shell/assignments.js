/*
  The standalone's assignments (WO-3.8): found by the prompt Doc, made at print time, renamed. The
  year document's `assignments` array (docs/data-model.md § The standalone's year document) is the
  standalone's own: the core is handed `{ id, title }` for the job at hand and never creates, lists or
  edits one (docs/core-contract.md § 2b). In the module, Planbook's gradebook assignment is used instead,
  and none of this file goes to Planbook (core-contract.md § 5: app/shell/ is standalone only).

  ── ONE DOC, ONE ASSIGNMENT ──

  An assignment is the Doc (docs/DESIGN.md: "Assignment = the Doc"; the tab is a version chosen per
  class). So printing a Doc that already has an assignment in the year reuses it, id and all: Block C's
  sheets carry Block B's assignment id, and the make-up list and the `(2)` on a second scan see one
  essay, not two. findByDocId() is that lookup. Each record keeps its `docId` from the start, because a
  move to Planbook later matches the standalone's assignments to Planbook's by it (core-contract.md
  decision 3).

  ── MADE AT PRINT TIME, WRITTEN ONLY WHEN PRINTING IS CONFIRMED ──

  createAssignment() makes a record and writes nothing: its id is minted when the Doc is chosen, because
  the PDF made before printing is confirmed carries that id in every code. The record goes into the year
  document only in WO-3.12's save, the one that records the print, through addAssignment() inside that
  save's store.update(). A Doc chosen and abandoned leaves nothing in the year.

  addAssignment() keys on the ID, not the Doc: if an assignment with this id is already in the year (the
  same proposal confirmed twice), nothing is added. It does not refuse a second assignment for a Doc that
  has one, because the id is what is on paper, and a print confirmed under an id that is not in the year
  would turn every one of its sheets into `unknown_assignment`. The Print screen never proposes a new
  assignment for a Doc the year already has one for, so that case needs a print made in one year and
  confirmed after a restore put another assignment for the same Doc in place.

  ── THE TITLE ──

  Trimmed, and never empty: a title names the assignment on the Assignments screen and in the name of
  every scan filed under it (core-contract.md § 2b, titleOf()). Nothing else is done to it: no length
  limit, no folding, and two Docs may share one (whether filing has to tell them apart in a file name is
  filing's decision, Phase 5). Renaming changes the one record, and every screen reads the title from
  it by id, so a rename is seen everywhere at once.

  ── IDS ──

  newId('a', taken) from ./ids.js: `a_` and 10 base-36 characters, 12 bytes, qr-spec.md § 1's assignment
  limit exactly, and checked against the core's own rule (checkAssignmentId()) as it is made, so an id
  the core would refuse to encode is a thrown bug here, not a refused print later.

  Pure: no DOM, no storage, no network. Its one write, renameAssignment(), goes through the store it is
  handed. Tested in bare Node (tools/tests/assignments.test.mjs).
*/

import { newId } from './ids.js';
import { checkAssignmentId } from '../core/logic/ids.js';
import { localStamp } from './year-document.js';

/* The year's assignments, or [] for a year that has none (or no array at all). */
export function assignmentsOf(doc) {
  return doc && Array.isArray(doc.assignments) ? doc.assignments.filter((a) => a && typeof a === 'object') : [];
}

/* The assignment for this prompt Doc, or null. The first one in the year's order, if a restore ever put
   two there (see the header). */
export function findByDocId(doc, docId) {
  if (!docId) return null;
  return assignmentsOf(doc).find((a) => a.docId === docId) || null;
}

/* The assignment with this id, or null. */
export function findById(doc, id) {
  if (!id) return null;
  return assignmentsOf(doc).find((a) => a.id === id) || null;
}

/* A new assignment's proposed title: the Doc's name, trimmed. '' for a Doc with no name, which the
   teacher then has to fill in. */
export function titleFromDocName(name) {
  return String(name == null ? '' : name).trim();
}

/* A title as it would be saved: { ok: true, title } trimmed, or { ok: false, reason: 'empty' }. */
export function checkTitle(typed) {
  const title = String(typed == null ? '' : typed).trim();
  return title ? { ok: true, title } : { ok: false, reason: 'empty' };
}

/*
  A new assignment, { id, title, docId, created }, made and NOT written. `title` is trimmed and may be ''
  for now (a Doc with no name: the teacher types one before printing; addAssignment() refuses it empty).
  `docId` is the prompt Doc's Drive id. `deps`: { taken } ids already in use (every assignment in the year
  and every proposal not yet written), { now } a Date, { recordId } for the tests (newId by default).
*/
export function createAssignment({ title, docId }, deps = {}) {
  if (typeof docId !== 'string' || !docId) throw new TypeError('createAssignment: an assignment needs its Doc id');
  const recordId = deps.recordId || newId;
  const id = recordId('a', deps.taken);
  const verdict = checkAssignmentId(id);
  if (!verdict.ok) throw new Error('createAssignment: the id ' + JSON.stringify(id) + ' fails the assignment rule (' + verdict.reason + ')');
  return { id, title: titleFromDocName(title), docId, created: localStamp(deps.now) };
}

/*
  Puts a new assignment into the year document `d`. FOR INSIDE A store.update() (WO-3.12's, the save
  that records the print), never on its own. `record` is the assignment the Print screen proposed
  ({ id, title, docId }); `created` is stamped now, when it is written, so it says when the assignment was
  first printed. Answers the assignment as written, or the one already in the year with this id (nothing
  is added then). A title made empty since is refused by a throw: the Print screen offers no print
  without one.
*/
export function addAssignment(d, record, now) {
  if (!d || typeof d !== 'object') throw new TypeError('addAssignment: no year to add to');
  if (!record || !record.id) throw new TypeError('addAssignment: no assignment');
  if (!Array.isArray(d.assignments)) d.assignments = [];
  const there = d.assignments.find((a) => a && a.id === record.id);
  if (there) return there;
  const t = checkTitle(record.title);
  if (!t.ok) throw new TypeError('addAssignment: an assignment needs a title');
  const written = { id: record.id, title: t.title, docId: record.docId, created: localStamp(now) };
  d.assignments.push(written);
  return written;
}

/*
  Whether a rename would do anything: { ok: true, title } for a new title, else { ok: false, reason } with
  'not_found' (no such assignment in the year), 'empty' (no title) or 'unchanged' (the same title,
  trimmed). Pure.
*/
export function planRename(doc, id, typed) {
  const a = findById(doc, id);
  if (!a) return { ok: false, reason: 'not_found' };
  const t = checkTitle(typed);
  if (!t.ok) return t;
  if (t.title === a.title) return { ok: false, reason: 'unchanged', title: t.title };
  return { ok: true, title: t.title };
}

/*
  Renames an assignment already in the year: the one write the Print screen's Rename makes, one save
  (rev up by one). Answers planRename()'s answer; nothing is written unless it is ok. A store that is
  read-only throws (store.js READ_ONLY); the button is disabled there, so that is a bug.
*/
export function renameAssignment(store, id, typed) {
  const plan = planRename(store.getDoc(), id, typed);
  if (!plan.ok) return plan;
  store.update((d) => {
    const a = findById(d, id);
    if (a) a.title = plan.title;
  });
  return plan;
}
