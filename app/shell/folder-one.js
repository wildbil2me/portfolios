/*
  One student's folder, set by hand (WO-2.5): a Drive folder link or id pasted for a student with no
  folder, or one folder picked in Google's Picker. The mid-year arrival, or a student the range pick
  missed, gets a folder without running Set up folders… again for the whole class. And a folder a
  student has, changed or removed later (WO-2.6), with the same field. Pure functions over the year
  document and a store handed in, with no DOM, so every rule is proved in bare Node
  (tools/tests/folder-one.test.mjs, tools/tests/folder-change.test.mjs). The dialog that draws it is
  roster.js's "Set folder" section.

  Shaped like roster-folders.js beside it: a plan that reads and writes nothing, then ONE store.update()
  that plans again against the year as it is at the press and writes only if the plan still passes.

  ── A PASTED LINK IS TEXT ──

  It is read by roster-csv.js's folderFrom(), the one parser of a Drive folder link or a bare folder id
  (the CSV's folder column and the add-student dialog read it the same way), so a CSV row and a pasted
  link of the same folder store the same `folderId`. This file never writes a second parser: when
  folderFrom() says `bad`, whyNotAFolder() only chooses the WORDS for the refusal. Nothing here, or in the
  dialog, opens, fetches or navigates to what was pasted (CLAUDE.md, no student data in any address).

  ── WHAT IS WRITTEN ──

  `folderId` on the one student, and `folderName` only when the folder was PICKED and the field still
  holds that folder's id: the Picker is the only place a folder's name comes from. A pasted link stores
  the id alone, and the Roster screen shows the id until the teacher picks it (under `drive.file` an
  unpicked folder's details are refused: docs/spike-folder-access.md, test C; the work order's Out of
  scope). Nothing else on the student, and on no other student.

  ── SET, CHANGE, REMOVE: THREE PLANS, ONE FIELD (WO-2.5, WO-2.6) ──

  planFolderOne() sets a folder only for a student with NONE: a student who has one by the time Save is
  pressed (another window, a re-import) is refused by name (`has_folder`), and nothing is saved.

  Changing or removing a folder a student HAS is WO-2.6's (rubricPrint §15: folders get replaced, and a
  folder matched wrong must be put right). planFolderChange() reads the same field through the same
  checks (fieldPlan() below: one parser, one "a folder belongs to one student" rule), and
  planFolderRemove() needs no field. Neither saves: the dialog shows old → new (or old → none) first,
  and only the teacher's confirmation calls saveFolderChange() or removeFolderOne(), each ONE
  store.update(). Both are handed the folder the confirmation SHOWED (`from`), and refuse by name
  (`folder_moved`) when the student's folder is no longer that one at the press, so a confirmation never
  writes over a change it did not show.

  Remove DELETES `folderId` and `folderName` from the student rather than emptying them: data-model.md
  § The standalone's year document, "absent = no folder yet". A student with no `folderId` is the one
  shape every reader already treats as no folder (folder-gaps.js, backup-file.js's count, the Roster).

  Nothing here re-files or moves anything already filed (WO-2.6, out of scope): a filing records the
  folder it went to as evidence (data-model.md § Filings), and the next filing reads the student's
  folder as it is then, never the one at print time; the code on paper never holds a folder at all
  (core-contract.md § 2a).

  ── A FOLDER BELONGS TO ONE STUDENT (phase 2's 🚩) ──

  A folder another student in the year holds already (any student in `students`, dropped and other
  classes' included, as roster-folders.js's `holders`) is refused, naming the holder: a folder matched
  to the wrong student is a folder the wrong student can open.
*/

import { folderFrom, displayName } from './roster-csv.js';

function studentsOf(doc) { return doc && Array.isArray(doc.students) ? doc.students : []; }
function quoted(value) { return '“' + value + '”'; }

const SAVED = ' Nothing has been saved.';

/*
  Who the dialog is for: { found: false } when the year has no such student, else { found: true,
  student, name, hasFolder }. `name` is "Last, First", or "No name".
*/
export function describeFolderOne(doc, studentId) {
  const student = studentsOf(doc).find((s) => s && s.id === studentId) || null;
  if (!student) return { found: false };
  return { found: true, student, name: displayName(student) || 'No name', hasFolder: !!student.folderId };
}

/*
  Why a value folderFrom() refused is not a Drive folder, in words for the refusal. Reads the text only
  to choose the words; it decides nothing (folderFrom() already has). Exported for the tests.
*/
export function whyNotAFolder(text) {
  const v = String(text == null ? '' : text).trim();
  let url = null;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(v) || /^[\w-]+(\.[\w-]+)+\//.test(v)) {
    try { url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(v) ? v : 'https://' + v); } catch (e) { url = null; }
  }
  if (url) {
    const host = url.hostname.toLowerCase();
    if (host === 'docs.google.com') {
      return 'is a link to a Google document, sheet or slides, not to a folder';
    }
    if (host === 'drive.google.com' && /^\/open\/?$/.test(url.pathname)) {
      return 'is an /open?id= link, which can point to a file as easily as a folder';
    }
    if (host === 'drive.google.com' && /\/file\//.test(url.pathname)) {
      return 'is a link to a file in Drive, not to a folder';
    }
    if (host === 'drive.google.com') return 'is a Drive link, but not to a folder';
    return 'is not a Drive address';
  }
  return 'is not a Drive folder link or folder id';
}

/*
  What is in the field, checked against the year, for any student: the one parse (folderFrom()) and the
  one "a folder belongs to one student" rule, shared by planFolderOne() and planFolderChange() so a set and
  a change cannot disagree about what a folder is or who holds it. `about` is describeFolderOne()'s
  answer for a student who is in the year; `newWord` is 'folder' or 'new folder', for the empty field's
  words. Returns { ok: true, folderId, folderName } or a field refusal ({ ok: false, code, field: true,
  message }).
*/
function fieldPlan(doc, about, studentId, input, newWord) {
  const v = input || {};
  const text = String(v.text == null ? '' : v.text).trim();
  if (!text) {
    return { ok: false, code: 'folder_missing', field: true, message: 'Paste the link to ' + about.name + '’s '
      + newWord + ', or its folder id, or pick the folder from your Drive.' };
  }
  const folder = folderFrom(text);
  if (folder.kind !== 'id') {
    return { ok: false, code: 'folder_not_a_folder', field: true, message: quoted(text) + ' ' + whyNotAFolder(text)
      + ', so it cannot be stored as ' + about.name + '’s folder. Paste the link to the folder itself (it has '
      + '/folders/ in it), or pick the folder.' + SAVED };
  }
  const picked = v.picked && typeof v.picked.id === 'string' && v.picked.id === folder.folderId ? v.picked : null;
  const folderName = picked && typeof picked.name === 'string' ? picked.name : '';
  const holders = studentsOf(doc).filter((s) => s && s.id !== studentId && s.folderId === folder.folderId);
  if (holders.length) {
    const names = holders.map((s) => displayName(s) || 'a student with no name');
    const list = names.length < 2 ? names[0] : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
    return { ok: false, code: 'folder_held', field: true, message: (folderName ? quoted(folderName) : 'The folder '
      + quoted(folder.folderId)) + ' is already the folder of ' + list + ', so it cannot be ' + about.name + '’s as '
      + 'well. A folder belongs to one student: check which student it is, and give ' + about.name + ' their own.'
      + SAVED };
  }
  return { ok: true, folderId: folder.folderId, folderName };
}

/* The refusals every plan opens with: no year, or no such student. null when both are there. */
function yearAndStudent(doc, studentId, what) {
  if (!doc) {
    return { ok: false, code: 'no_year', field: false, message: 'No school year is open, so there is nowhere to '
      + what + '.' + SAVED };
  }
  const about = describeFolderOne(doc, studentId);
  if (!about.found) {
    return { ok: false, code: 'no_student', field: false, message: 'That student is no longer in '
      + (doc.year || 'this school year') + ', so there is nobody to give the folder to.' + SAVED };
  }
  return null;
}

/* A folder as the confirmation shows it, and as a save compares it: { folderId, folderName }. */
function folderOf(student) {
  return { folderId: student.folderId, folderName: typeof student.folderName === 'string' ? student.folderName : '' };
}

/* How a folder is named in a sentence: its name in quotes, or its id when it has no name. */
export function folderWords(folder) {
  if (!folder || !folder.folderId) return 'no folder';
  return folder.folderName ? quoted(folder.folderName) : 'the folder id ' + quoted(folder.folderId);
}

/*
  SET (WO-2.5). The dialog's field, checked against the year. Writes nothing. `input` is { text, picked }:
  `text` as typed or pasted (or filled by the Picker), and `picked` the folder the Picker gave, { id, name },
  or null. Returns { ok: true, studentId, name, folderId, folderName } or { ok: false, code, message, field }
  with `code`:

    no_year              no year is open
    no_student           the student is no longer in the year
    has_folder           the student has a folder already (changing one is planFolderChange()'s)
    folder_missing       the field is empty
    folder_not_a_folder  folderFrom() refused it: a Doc, an /open?id= link, any other address or word
    folder_held          another student in the year holds that folder now

  `field` is true for the refusals that are about what is in the field. `folderName` is the picked
  folder's name when the field holds the picked folder's id, else ''.
*/
export function planFolderOne(doc, studentId, input) {
  const gone = yearAndStudent(doc, studentId, 'save a folder');
  if (gone) return gone;
  const about = describeFolderOne(doc, studentId);
  if (about.hasFolder) {
    return { ok: false, code: 'has_folder', field: false, message: about.name + ' already has a folder ('
      + (about.student.folderName || about.student.folderId) + '). This sets a folder only for a student who has '
      + 'none, so the one they have is left as it is: Change folder… on the Roster screen changes it.' + SAVED };
  }
  const field = fieldPlan(doc, about, studentId, input, 'folder');
  if (!field.ok) return field;
  return { ok: true, studentId, name: about.name, folderId: field.folderId, folderName: field.folderName };
}

/*
  SAVE: planFolderOne() again against the year as it is now and, only if it passes, `folderId` (and the
  picked `folderName`) written on the one student in ONE store.update(). Returns the plan's answer, with
  { ok: false, code: 'not_saved', message } when the store refused the change (a read-only window, a
  year being opened). On every refusal nothing is called on the store.
*/
export function saveFolderOne(store, studentId, input) {
  const plan = planFolderOne(store.getDoc(), studentId, input);
  if (!plan.ok) return plan;
  return writeFolder(store, studentId, plan);
}

/* The one write of a set, a change or a remove: ONE store.update() on the one student. `plan.folderId`
   empty deletes both fields (absent = no folder yet); else `folderId` is written, and `folderName` only
   when there is one (a pasted id has none, and an old folder's name must not stay beside a new id). */
function writeFolder(store, studentId, plan) {
  try {
    store.update((d) => {
      const s = studentsOf(d).find((x) => x && x.id === studentId);
      if (plan.folderId) s.folderId = plan.folderId;
      else delete s.folderId;
      if (plan.folderId && plan.folderName) s.folderName = plan.folderName;
      else delete s.folderName;
    });
  } catch (e) {
    return { ok: false, code: 'not_saved', field: false, message: String(e && e.message ? e.message : e) };
  }
  return plan;
}

/* The refusal of a change or a remove for a student with no folder now. */
function noFolder(about, what) {
  return { ok: false, code: 'no_folder', field: false, message: about.name + ' has no folder now, so there is '
    + 'no folder to ' + what + '. Set folder… gives them one.' + SAVED };
}

/*
  CHANGE (WO-2.6). The field, for a student who HAS a folder, checked against the year. Writes nothing.
  `input` is planFolderOne()'s. Returns { ok: true, studentId, name, from, folderId, folderName } where
  `from` is the folder they have now ({ folderId, folderName }), or a refusal with `code`:

    no_year, no_student, folder_missing, folder_not_a_folder, folder_held   as planFolderOne()
    no_folder            the student has no folder now (Set folder… is for them)
    same_folder          the field holds the folder they have, and no new name for it

  The same folder PICKED when the student has its id only (a pasted link, a CSV) is a change, not a
  refusal: it is how a folder's name is got (the Roster shows the id until the folder is picked), and the
  confirmation shows the id → the name.
*/
export function planFolderChange(doc, studentId, input) {
  const gone = yearAndStudent(doc, studentId, 'change a folder');
  if (gone) return gone;
  const about = describeFolderOne(doc, studentId);
  if (!about.hasFolder) return noFolder(about, 'change');
  const from = folderOf(about.student);
  const field = fieldPlan(doc, about, studentId, input, 'new folder');
  if (!field.ok) return field;
  if (field.folderId === from.folderId && (!field.folderName || field.folderName === from.folderName)) {
    return { ok: false, code: 'same_folder', field: true, message: quoted(field.folderName || field.folderId)
      + ' is ' + about.name + '’s folder already, so there is nothing to change. Paste the link to the new '
      + 'folder, or pick it.' + SAVED };
  }
  return { ok: true, studentId, name: about.name, from, folderId: field.folderId, folderName: field.folderName };
}

/*
  REMOVE (WO-2.6). For a student who HAS a folder: { ok: true, studentId, name, from, folderId: '',
  folderName: '' }, or a refusal: no_year, no_student, no_folder. Writes nothing.
*/
export function planFolderRemove(doc, studentId) {
  const gone = yearAndStudent(doc, studentId, 'remove a folder from');
  if (gone) return gone;
  const about = describeFolderOne(doc, studentId);
  if (!about.hasFolder) return noFolder(about, 'remove');
  return { ok: true, studentId, name: about.name, from: folderOf(about.student), folderId: '', folderName: '' };
}

/* A confirmation is for the folder it showed: refused by name when the student's folder is another now
   (another window, a re-import, a restore between the confirmation and the press). */
function stillShown(plan, shown) {
  if (!shown || (plan.from.folderId === shown.folderId && plan.from.folderName === (shown.folderName || ''))) {
    return null;
  }
  return { ok: false, code: 'folder_moved', field: false, message: plan.name + '’s folder has changed since this was '
    + 'shown: it is ' + folderWords(plan.from) + ' now, not ' + folderWords(shown) + '. Go back and check it '
    + 'again.' + SAVED };
}

/*
  SAVE A CHANGE: planFolderChange() again against the year as it is now and, only if it passes and the
  student's folder is still `shown` (the `from` the confirmation showed), the new folder written in ONE
  store.update(). Returns the plan's answer, or a refusal (the plan's, `folder_moved`, or `not_saved`).
  On every refusal nothing is called on the store.
*/
export function saveFolderChange(store, studentId, input, shown) {
  const plan = planFolderChange(store.getDoc(), studentId, input);
  if (!plan.ok) return plan;
  const moved = stillShown(plan, shown);
  if (moved) return moved;
  return writeFolder(store, studentId, plan);
}

/*
  SAVE A REMOVE: planFolderRemove() again, and only if the student's folder is still `shown`, `folderId`
  and `folderName` deleted from the student in ONE store.update(). As saveFolderChange() for the rest.
*/
export function removeFolderOne(store, studentId, shown) {
  const plan = planFolderRemove(store.getDoc(), studentId);
  if (!plan.ok) return plan;
  const moved = stillShown(plan, shown);
  if (moved) return moved;
  return writeFolder(store, studentId, plan);
}

/* What a save did, in one sentence for the Roster screen and the live region. */
export function folderOneSavedWords(out) {
  if (out.from && !out.folderId) {
    return 'Removed ' + out.name + '’s folder (' + folderWords(out.from) + '). ' + out.name + ' has no folder yet, '
      + 'and nothing in Drive was moved or deleted.';
  }
  if (out.from) {
    return 'Changed ' + out.name + '’s folder from ' + folderWords(out.from) + ' to ' + folderWords(out)
      + '. The next filing goes there; work already filed stays where it is.';
  }
  return 'Saved a folder for ' + out.name + ': ' + (out.folderName ? quoted(out.folderName)
    : 'the folder id ' + quoted(out.folderId) + '. The id is shown, not the folder’s name: Drive gives Portfolios '
      + 'a folder’s name only when it is picked') + '.';
}
