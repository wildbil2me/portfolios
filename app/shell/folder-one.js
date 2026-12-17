/*
  One student's folder, set by hand (WO-2.5): a Drive folder link or id pasted for a student with no
  folder, or one folder picked in Google's Picker. The mid-year arrival, or a student the range pick
  missed, gets a folder without running Set up folders… again for the whole class. Pure functions over
  the year document and a store handed in, with no DOM, so every rule is proved in bare Node
  (tools/tests/folder-one.test.mjs). The dialog that draws it is roster.js's "Set folder" section.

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

  ── ONLY A STUDENT WITH NO FOLDER (WO-2.6 IS NOT HERE) ──

  Changing a folder a student already has is WO-2.6's, with its own confirmation. A student who has one
  by the time Save is pressed (another window, a re-import) is refused by name, and nothing is saved.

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
  The dialog's field, checked against the year. Writes nothing. `input` is { text, picked }: `text` as
  typed or pasted (or filled by the Picker), and `picked` the folder the Picker gave, { id, name }, or
  null. Returns { ok: true, studentId, name, folderId, folderName } or { ok: false, code, message, field }
  with `code`:

    no_year              no year is open
    no_student           the student is no longer in the year
    has_folder           the student has a folder already (changing one is WO-2.6's)
    folder_missing       the field is empty
    folder_not_a_folder  folderFrom() refused it: a Doc, an /open?id= link, any other address or word
    folder_held          another student in the year holds that folder now

  `field` is true for the refusals that are about what is in the field. `folderName` is the picked
  folder's name when the field holds the picked folder's id, else ''.
*/
export function planFolderOne(doc, studentId, input) {
  const v = input || {};
  const text = String(v.text == null ? '' : v.text).trim();
  if (!doc) {
    return { ok: false, code: 'no_year', field: false, message: 'No school year is open, so there is nowhere to '
      + 'save a folder.' + SAVED };
  }
  const about = describeFolderOne(doc, studentId);
  if (!about.found) {
    return { ok: false, code: 'no_student', field: false, message: 'That student is no longer in '
      + (doc.year || 'this school year') + ', so there is nobody to give the folder to.' + SAVED };
  }
  if (about.hasFolder) {
    return { ok: false, code: 'has_folder', field: false, message: about.name + ' already has a folder ('
      + (about.student.folderName || about.student.folderId) + '). This sets a folder only for a student who has '
      + 'none, so the one they have is left as it is.' + SAVED };
  }
  if (!text) {
    return { ok: false, code: 'folder_missing', field: true, message: 'Paste the link to ' + about.name + '’s '
      + 'folder, or its folder id, or pick the folder from your Drive.' };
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
  return { ok: true, studentId, name: about.name, folderId: folder.folderId, folderName };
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
  try {
    store.update((d) => {
      const s = studentsOf(d).find((x) => x && x.id === studentId);
      s.folderId = plan.folderId;
      if (plan.folderName) s.folderName = plan.folderName;
      else delete s.folderName;
    });
  } catch (e) {
    return { ok: false, code: 'not_saved', field: false, message: String(e && e.message ? e.message : e) };
  }
  return plan;
}

/* What a save did, in one sentence for the Roster screen and the live region. */
export function folderOneSavedWords(out) {
  return 'Saved a folder for ' + out.name + ': ' + (out.folderName ? quoted(out.folderName)
    : 'the folder id ' + quoted(out.folderId) + '. The id is shown, not the folder’s name: Drive gives Portfolios '
      + 'a folder’s name only when it is picked') + '.';
}
