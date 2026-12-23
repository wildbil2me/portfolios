/*
  The roster on screen (WO-1.9): the Roster screen of a class and the import dialog that reads a CSV.
  What every screen says while the year or the class has no student is class-fill.js's (WO-1.13), with
  the + for a new class and a student added by hand. What a file means, every refusal and the
  one write are in roster-csv.js; this file draws them and routes the teacher's choices back. The id
  dialog (WO-1.10: an id typed by hand, locked once printed) is near the bottom; its rules and its write
  are roster-id-edit.js's. Set up folders (WO-2.3: Google's Picker; WO-2.4: the folders matched to
  students and confirmed) is last; its plan and its write are roster-folders.js's. Who has no folder yet
  (WO-2.7: a callout on the Roster and Print screens of a class, and a count per class on All classes)
  follows the Roster screen; its list is folder-gaps.js's. After it, Set folder (WO-2.5: one student's
  folder, a pasted link or one pick; WO-2.6: a folder changed or removed later, each confirmed old → new),
  whose plans and writes are folder-one.js's.

  Shaped like backup.js and year-picker.js: a shell feature in its own file, driven by the data-* hooks
  shell.js routes to it, the store handed in on every call (shell.js makes the one instance, and an
  import back into shell.js would be a cycle), and rendering with createElement and textContent, never
  innerHTML. THIS IS THE FIRST FILE THAT PUTS STUDENT NAMES IN THE PAGE, so the rule matters here more
  than anywhere: a name, an id and a folder cell come out of somebody's spreadsheet, and a student
  called `Bo <b>x</b>` has to be a student called `Bo <b>x</b>` (Planbook's src/roster-import.js).

  NO STUDENT DATA IN ANY ADDRESS (CLAUDE.md, WO-1.5). Which class is open is the class tab, a
  preference holding a class id (prefs.js), never a name in the URL; nothing here sets a hash, a query,
  a path or a link. A folder is shown as text, not as a link to Drive: a link would put the folder id
  in an address the page navigates to, and opening folders is Phase 2's.

  ── THE IMPORT DIALOG: TWO VIEWS IN ONE (MODAL-06) ──

  #rosterImportChoose asks for the file. #rosterImportCheck replaces it once the file is read: every
  column beside what it was read as, in a menu the teacher can change (rubricPrint §8's column check);
  the class (from a column, or named here when the file has none: one class per file); where the ids
  come from and how many codes will be made; every refusal and every folder cell that is not a folder;
  and every row as it will be imported. Nothing is written until the import button, and that button
  re-reads the file against the year as it is then (roster-csv.js, importRoster()). Escape, ✕, Cancel
  and "Choose another file" write nothing, because nothing before the button does.

  A file naming a class the year already has UPDATES it (WO-1.11; roster-reconcile.js has the rules):
  a card per such class lists every student new, joining, renamed or given a folder, and, in a caution
  callout, every student the file takes off the roster, each named and promised to stay in the year. Each
  row of the preview carries a badge saying what happens to it. The teacher saves all of it or cancels:
  nothing is ticked one by one. A file that changes nothing says so, and its button is disabled.

  ── A PLANBOOK YEAR BACKUP, THE SECOND WAY IN (WO-1.12) ──

  The same file input takes a Planbook backup: a file that starts like JSON is never read as a CSV, and
  roster-planbook.js says what it is (a Portfolios backup is sent to Settings first; rubricPrint §26's
  order). A Planbook backup opens #rosterImportPlanbook in place of the column check: its classes that are
  not archived, each a row with a toggle saying whether it is imported (all of them to start, the whole
  timetable being what a September afternoon wants, rubricPrint §27); every refusal, naming the class and
  the id; the CSV's reconcile cards for a class already in the year; and every student, with their
  Planbook id. Proposal, then confirm: nothing is written until the button, which plans again against the
  year as it is then. Only names and ids ever reach this file: roster-planbook.js copied nothing else.

  ── INTO THE CLASS SHE IS IN (WO-1.13) ──

  The import opened from a class (its Roster screen's own button, and the empty state of any of its
  screens, class-fill.js) is FIXED to that class: import-route.js says so from the button, roster-csv.js
  planImport() is handed { classId }, a column guessed as the class is shown as Not imported and Class is
  not offered in the menus, and every row goes into that class, found by its id. A class with no students
  is a first import (codes made on the button, as WO-1.9's); a class with students is WO-1.11's re-import,
  whose cards name every student the file leaves out, a student added by hand among them. A file of
  several classes is imported from All classes (its Assignments screen, #allImportBtn), where the file
  says which classes it is for. A Planbook backup chosen in a fixed import brings in its own classes, as
  it always does, each made or updated by its own name, and the lead says the import is not fixed to the
  class it was opened from.

  ── NEVER A DEFAULT ROSTER (rubricPrint §16) ──

  There is no sample class anywhere in app/. While the open year has no student in any class, every
  screen's panel shows [data-no-roster]: what is missing and the import (EMPTY-01), and hides
  [data-with-roster]; a class with no students shows [data-class-empty] (app/shell/class-fill.js, which
  paints all three, WO-1.13). A real class split against a sample roster fails silently and looks like a
  scanner fault; an app that says "no class list yet" on the screen the teacher is on cannot be mistaken
  for one that has one.
*/

import { openModal, closeModal } from './modal.js';
import { announce } from './live-region.js';
import {
  readCsvFile, matchHeaders, planImport, importRoster, FIELDS, displayName, plural, MAX_FILE_BYTES, folderFrom,
} from './roster-csv.js';
import { idsOnPaper, describeIdEdit, planIdEdit, editStudentId } from './roster-id-edit.js';
import {
  looksLikeJson, readPlanbookText, planPlanbookImport, importPlanbook, offeredClasses,
  MAX_FILE_BYTES as PLANBOOK_MAX_BYTES,
} from './roster-planbook.js';
import { planTarget } from './import-route.js';
import { pickFolders } from './picker.js';
import {
  planFolderSetup, defaultTicks, checkChoices, saveFolderSetup, savedWords,
} from './roster-folders.js';
import { folderGaps, classGapCounts, gapHeading, gapName, gapRowWords } from './folder-gaps.js';
import {
  describeFolderOne, planFolderOne, saveFolderOne, folderOneSavedWords, folderWords, planFolderChange, planFolderRemove,
  saveFolderChange, removeFolderOne,
} from './folder-one.js';

const MODAL_ID = 'rosterImportModal';
const TITLE_ID = 'rosterImportTitle';
const CHOOSE_ID = 'rosterImportChoose';
const CHECK_ID = 'rosterImportCheck';
const PLANBOOK_ID = 'rosterImportPlanbook';
const PB_COMMIT_ID = 'rosterPbCommitBtn';
const FILE_ID = 'rosterFile';
const CHOOSE_ERROR_ID = 'rosterChooseError';
const CHOOSE_FIXED_ID = 'rosterChooseFixed';
const COMMIT_ID = 'rosterCommitBtn';
const CLASS_FIELD_ID = 'rosterClassField';
const CLASS_INPUT_ID = 'rosterClassName';
const CLASS_ERROR_ID = 'rosterClassError';
/* The import dialog's Ids card. Its own ids: the Edit-id dialog's heading is ID_TITLE_ID (WO-1.14). */
const IMPORT_ID_TITLE_ID = 'rosterImportIdTitle';
const IMPORT_ID_SUB_ID = 'rosterImportIdSub';

const ID_MODAL_ID = 'rosterIdModal';
const ID_TITLE_ID = 'rosterIdTitle';
const ID_LEAD_ID = 'rosterIdLead';
const ID_FIELD_ID = 'rosterIdField';
const ID_INPUT_ID = 'rosterIdInput';
const ID_HINT_ID = 'rosterIdHint';
const ID_ERROR_ID = 'rosterIdError';
const ID_WARNING_ID = 'rosterIdWarning';
const ID_SAVE_ID = 'rosterIdSaveBtn';
const ID_CANCEL_ID = 'rosterIdCancelBtn';

/* The file being checked, and the teacher's choices about it, until she imports or leaves. */
let pending = null;
/* The class the import dialog is fixed to (WO-1.13), by id, or '' for an import that reads its classes
   from the file. Set when the dialog opens, and kept across "Choose another file". */
let importInto = '';
/* What the Roster screen last said was done (an import, WO-1.9; an id changed, WO-1.10), and the
   classes whose Roster screen says it, so no other class's does: { classIds, message }. */
let lastStatus = null;
/* The student whose id is being edited, by the id they had when the dialog opened (WO-1.10), and the
   class whose Roster screen opened it. */
let editing = null;
/* Which opening of the import dialog, and which file read in it, is the current one (WO-1.15). Bumped by
   openImport() and by each read; a read that finds it moved on when its await returns belongs to a
   dialog closed or opened again since (or to a file chosen after it), and lands nowhere. */
let importTicket = 0;

const $ = (id) => document.getElementById(id);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

/* A glyph a screen reader skips (ICON-03): its own span, so the words beside it are read without
   "warning sign" or "multiplication x" before them. Never `textContent = '⚠ ' + words`, which cannot be
   hidden (WO-1.18). */
function glyph(symbol, className) {
  const node = el('span', className || '', symbol);
  node.setAttribute('aria-hidden', 'true');
  return node;
}

/* A badge (CHIP-01): a glyph from CHIP-02's set (⏳ ✓ ✕ ↻ ⚠) in its own hidden span, or none when the
   word alone says it (New, Joins, Name change, Folder, On paper). */
function badge(tone, words, symbol) {
  const node = el('span', 'badge ' + tone);
  if (symbol) node.append(glyph(symbol));
  node.append(el('span', '', words));
  return node;
}

/* Empties an in-dialog callout (WO-1.18, `.pf-callout`, its tone in the markup or the class given) and
   starts it again with its one signpost, ⚠ or ✕, in the span the CSS puts in the callout's first column.
   The lines are appended after it by the caller. */
function startCallout(box, symbol) {
  box.textContent = '';
  box.append(glyph(symbol, 'pf-callout-glyph'));
  return box;
}

/* 'Block A', 'Block A and Block B', 'A, B and C'. */
function listWords(items) {
  if (items.length < 2) return items.join('');
  return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
}

/* How each id was set (data-model.md, `idFrom`), in words. */
const ID_FROM = {
  csv: 'From the CSV',
  random: 'Random code',
  planbook: 'From Planbook',
  manual: 'Typed by hand',
};

/* ── the Roster screen ─────────────────────────────────────────────────────── */

function stat(value, label) {
  const box = el('div', 'stat');
  box.append(el('div', 'stat-value', String(value)), el('div', 'stat-label', label));
  return box;
}

function cell(row, className, text, title) {
  const td = el('td', className, text);
  if (title) td.title = title;
  row.append(td);
  return td;
}

/* The open class's students, in roster order, in a real table (LIST-06): name, id, how the id was set
   and the folder, or "no folder yet". */
export function paintRoster(store, classId) {
  const doc = store.getDoc();
  const classes = doc && Array.isArray(doc.classes) ? doc.classes : [];
  const cls = classes.find((c) => c && c.id === classId && !c.archived) || null;

  const title = $('rosterTitleClass');
  if (title) title.textContent = cls ? ' · ' + cls.name : '';

  const status = $('rosterStatus');
  if (status) {
    const show = !!(cls && lastStatus && lastStatus.classIds.includes(cls.id));
    status.textContent = show ? '✓ ' + lastStatus.message : '';
    status.classList.toggle('hidden', !show);
  }

  const stats = $('rosterStats');
  const body = $('rosterBody');
  if (!stats || !body) return;
  stats.textContent = '';
  body.textContent = '';
  if (!cls) return;

  const byId = new Map((Array.isArray(doc.students) ? doc.students : []).map((s) => [s && s.id, s]));
  const ids = Array.isArray(cls.roster) ? cls.roster : [];
  const students = ids.map((id) => ({ id, s: byId.get(id) || null }));
  const withFolder = students.filter((x) => x.s && x.s.folderId).length;
  /* "No folder yet" is the length of folderGaps(), the list the callout above the table names (WO-2.7),
     so the tile and the callout cannot disagree. */
  stats.append(stat(students.length, students.length === 1 ? 'Student' : 'Students'),
    stat(withFolder, 'With a folder'), stat(folderGaps(doc, cls.id).length, 'No folder yet'));

  if (!students.length) {
    body.append(el('p', 'empty-state', 'No students on the ' + cls.name + ' roster.'));
    return;
  }

  const onPaper = idsOnPaper(doc);
  const wrap = el('div', 'pf-table-wrap');
  const table = el('table', 'pf-table');
  const head = el('thead');
  const hr = el('tr');
  ['Name', 'Id', 'How the id was set', 'Folder'].forEach((h) => {
    const th = el('th', '', h);
    th.scope = 'col';
    hr.append(th);
  });
  /* The last column holds each row's "Edit id" (WO-1.10) and, for a student with a folder, "Change
     folder…" (WO-2.6). Its heading is for a screen reader only: a visible "Actions" over a column of
     buttons says nothing the buttons do not. */
  const actionsHead = el('th', 'pf-actions');
  actionsHead.scope = 'col';
  actionsHead.append(el('span', 'sr-only', 'Change the id or the folder'));
  hr.append(actionsHead);
  head.append(hr);
  const tbody = el('tbody');
  for (const { id, s } of students) {
    const tr = el('tr');
    const name = s ? displayName(s) : 'No student record for this id';
    cell(tr, 'pf-name', name, name);
    cell(tr, 'pf-mono', id, id);
    cell(tr, 'pf-dim', s ? (ID_FROM[s.idFrom] || 'Not recorded') : '—');
    const folder = el('td');
    if (s && s.folderId) {
      const shown = s.folderName || s.folderId;
      const span = el('span', 'pf-folder' + (s.folderName ? '' : ' pf-mono'), shown);
      span.title = s.folderName ? s.folderName + ' (' + s.folderId + ')' : s.folderId;
      folder.append(span);
    } else {
      folder.append(badge('badge-warn', 'No folder yet', '⚠'));
    }
    tr.append(folder);
    /* The id's own control (WO-1.10; the mockup's row action, "Edit id"). A student on paper keeps the
       button, with the mockup's "On paper" badge beside it (the word alone, WO-1.18): the dialog it opens shows the id locked
       and says why (BTN-03: a control that is there and cannot act now stays in place). A roster id
       with no student record has nobody whose id could change, so it has no button. */
    const actions = el('td', 'pf-actions');
    if (s) {
      const box = el('div', 'pf-row-actions');
      if (onPaper.has(id)) box.append(badge('badge-neutral', 'On paper'));
      const edit = el('button', 'class-action-btn', 'Edit id');
      edit.type = 'button';
      edit.setAttribute('data-roster-edit-id', id);
      /* The visible words first, so a voice-control user who says "Edit id" is understood (WCAG 2.5.3). */
      edit.setAttribute('aria-label', 'Edit id for ' + (name || id));
      edit.setAttribute('aria-haspopup', 'dialog');
      box.append(edit);
      /* A student with a folder can have it changed or removed (WO-2.6): one button, whose dialog holds
         both, each with its own confirmation. A student with none is given one from the no-folder
         callout's Set folder… (WO-2.5, WO-2.7), so the row offers nothing for them. */
      if (s.folderId) {
        const change = el('button', 'class-action-btn', 'Change folder…');
        change.type = 'button';
        change.setAttribute('data-folder-change', id);
        change.setAttribute('aria-label', 'Change folder for ' + (name || id));
        change.setAttribute('aria-haspopup', 'dialog');
        box.append(change);
      }
      actions.append(box);
    }
    tr.append(actions);
    tbody.append(tr);
  }
  table.append(head, tbody);
  wrap.append(table);
  body.append(wrap);
}

/* ── who has no folder yet (WO-2.7) ────────────────────────────────────────── */

/*
  Three places, one list (folder-gaps.js folderGaps()), redrawn on every paint() of shell.js, so a folder
  set by any route (Set up folders…'s Save, a re-import with a folder column, a restore, another window's
  save) takes its student off all three without a reload:

    #rosterGaps    the Roster screen of a class: a caution callout naming how many and who, each name with
                   its Set folder…, and Set up folders… after the list
    #printGaps     the Print screen of the same class: the same callout, above where printing will be, so
                   it is seen before paper is spent. Phase 3's print keeps it and asks, never blocks
    #allGapsPanel  All classes (on Assignments, the screen it opens on): a row per class on the tabs, its
                   name and, beside it, its count, which is the length of that class's own list

  A callout is hidden while its class has nobody missing a folder; the All classes panel while no class on
  the tabs has a student.

  SET FOLDER… (WO-2.5). Each name's Set folder… carries `data-folder-one="<student id>"` and opens that
  student's own dialog (the "Set folder" section below): paste a link or id, or pick one folder. It is a
  writing control (edit-strip.js WRITE_CONTROLS), refused in a read-only window. The student id is in the
  page, never the URL. Set up folders… after the list is still the whole class in one pick. No folder is
  written from here: the writes are each dialog's Save.

  Names are text (textContent), never markup: a student called `Bo <b>x</b>` is listed as that.
*/

const GAP_ROSTER_ID = 'rosterGaps';
const GAP_PRINT_ID = 'printGaps';
const GAP_PANEL_ID = 'allGapsPanel';
const GAP_LIST_ID = 'allGapsList';

/* One callout, for the class `cls` (or none), from its list. */
function drawGapCallout(box, cls, gaps) {
  if (!box) return;
  box.textContent = '';
  const show = !!(cls && gaps.length);
  box.classList.toggle('hidden', !show);
  if (!show) return;
  startCallout(box, '⚠');
  box.append(el('p', 'pf-callout-head', gapHeading(gaps.length, cls.name)));
  box.append(el('p', '', 'Their cover sheets can be printed and scanned, but their work cannot be filed in '
    + 'Drive until they have a folder.'));
  const list = el('ul', 'gap-list');
  for (const s of gaps) {
    const name = gapName(s);
    const item = el('li', 'gap-item');
    const label = el('span', 'gap-name', name);
    label.title = name;
    const set = el('button', 'class-action-btn', 'Set folder…');
    set.type = 'button';
    set.setAttribute('data-folder-one', s.id);
    set.setAttribute('aria-haspopup', 'dialog');
    /* The visible words first, so a voice-control user who says "Set folder" is understood (WCAG 2.5.3). */
    set.setAttribute('aria-label', 'Set folder for ' + name);
    item.append(label, set);
    list.append(item);
  }
  box.append(list);
  box.append(el('p', 'gap-note', 'Set folder… is one student: paste the link to their folder, or pick it '
    + 'from your Drive. Set up folders… matches the whole class to its folders in one pick.'));
  const actions = el('div', 'gap-actions');
  const all = el('button', 'class-action-btn', 'Set up folders…');
  all.type = 'button';
  all.setAttribute('data-folders-setup', '');
  all.setAttribute('aria-haspopup', 'dialog');
  actions.append(all);
  box.append(actions);
}

/*
  All three, from the open year and the open class tab. `classId` is '' on All classes. `known` is false
  until the store has opened a year (shell.js `yearOpened`): until then nothing is drawn.
*/
export function paintFolderGaps(store, classId, known) {
  const doc = store.getDoc();
  const cls = known && doc && classId && Array.isArray(doc.classes)
    ? doc.classes.find((c) => c && c.id === classId && !c.archived) || null : null;
  const gaps = cls ? folderGaps(doc, cls.id) : [];
  drawGapCallout($(GAP_ROSTER_ID), cls, gaps);
  drawGapCallout($(GAP_PRINT_ID), cls, gaps);

  const panel = $(GAP_PANEL_ID);
  const list = $(GAP_LIST_ID);
  if (!panel || !list) return;
  list.textContent = '';
  const rows = known && doc && !classId ? classGapCounts(doc) : [];
  const show = rows.some((r) => r.students > 0);
  panel.classList.toggle('hidden', !show);
  if (!show) return;
  for (const r of rows) {
    const words = gapRowWords(r);
    const row = el('div', 'row');
    row.setAttribute('role', 'listitem');
    const main = el('div', 'row-main');
    const name = el('div', 'row-name', r.name || 'A class with no name');
    name.title = r.name;
    main.append(name, el('div', 'row-sub', words.sub));
    row.append(main, badge(words.tone, words.words, words.symbol));
    list.append(row);
  }
}

/* ── Set folder: one student's folder, a pasted link or one pick (WO-2.5) ──── */

/*
  Each name's Set folder… in a no-folder callout (above) opens this dialog for that one student: a field
  for a Drive folder link or a folder id, and Pick one folder…, which opens Google's Picker for a single
  folder and fills the field with its id, the name shown beneath. The rules, every refusal and the one
  write are folder-one.js's; this draws them. Save folder is the one write, and nothing before it writes:
  Escape, ✕ and Cancel leave the year as it was.

  CHANGE AND REMOVE (WO-2.6). A Roster row's Change folder… (a student WITH a folder) opens the same
  dialog in its 'change' mode: the same field and Pick one folder…, a Remove folder… beside the pick, and
  Review change in place of Save folder. Neither writes. Each replaces the dialog's contents (MODAL-06:
  never a second modal) with a confirmation, #folderOneConfirmView: the folder now beside the folder after
  (old → new, or old → No folder yet), what happens to work already filed, and Back, Cancel and the one
  button that writes (Change folder, or the red Remove folder). That button hands folder-one.js the folder
  the confirmation SHOWED, so a folder changed in between (another window) is refused, not overwritten.
  Escape, ✕, Cancel and Back write nothing, in either view.

  AFTER A REFUSED UPLOAD (WO-5.6). The File screen's Pick this folder… has opened the Picker itself; when the folder
  picked is not the one the student has, openPickedFolder() opens this dialog straight on that confirmation, old →
  new, and its button, Change folder and file, answers with `retry`, the section to file into it. Same field, same
  rules, same one write; a folder another student holds is refused on the field, where another can be picked.

  A PASTED LINK IS TEXT. It is read by folderFrom() (folder-one.js) and only its folder id is kept;
  nothing here opens, fetches or navigates to it, and the field is never made into a link.

  PICK ONE FOLDER… calls pickFolders() first, before any await, straight from shell.js's click listener,
  for Set up folders…'s reason (picker.js, step 2: a sign-in window opens only inside the tap). The dialog
  stays up while Google is asked for a token and the Picker is loaded, so an answer that opens no Picker
  (no key, not signed in, no network) is said in the dialog. Only just before the Picker is shown does the
  dialog close, so Google's frame is not under a modal's focus trap and no modal is stacked on another
  (MODAL-06); when the Picker answers, the dialog opens again with the field as it was, or filled.

  ONE EDITING WINDOW (WO-1.16). Set folder…, Change folder…, Remove folder…, Save folder and the
  confirmation's button are on edit-strip.js's WRITE_CONTROLS and the dialog is one of its
  WRITING_DIALOGS; becoming read-only forgets the student (forgetImport()), so a Picker answer that
  arrives after it opens nothing.
*/

const ONE_MODAL_ID = 'folderOneModal';
const ONE_PANEL_ID = 'folderOnePanel';
const ONE_TITLE_ID = 'folderOneTitle';
const ONE_EDIT_ID = 'folderOneEditView';
const ONE_LEAD_ID = 'folderOneLead';
const ONE_FIELD_ID = 'folderOneField';
const ONE_INPUT_ID = 'folderOneInput';
const ONE_PICKED_ID = 'folderOnePicked';
const ONE_ERROR_ID = 'folderOneError';
const ONE_NOTE_ID = 'folderOneNote';
const ONE_PICK_ID = 'folderOnePickBtn';
const ONE_REMOVE_ID = 'folderOneRemoveBtn';
const ONE_SAVE_ID = 'folderOneSaveBtn';
const ONE_CONFIRM_VIEW_ID = 'folderOneConfirmView';
const ONE_CONFIRM_LEAD_ID = 'folderOneConfirmLead';
const ONE_COMPARE_ID = 'folderOneCompare';
const ONE_CONFIRM_NOTE_ID = 'folderOneConfirmNote';
const ONE_CONFIRM_ERROR_ID = 'folderOneConfirmError';
const ONE_CANCEL_ID = 'folderOneConfirmCancelBtn';
const ONE_CONFIRM_ID = 'folderOneConfirmBtn';

/* The student the dialog is for, from Set folder… or Change folder… until a save or a year change
   (forgetImport()): { mode: 'set' | 'change', studentId, name, picked: { id, name } or null, opener,
   pending, retry }. `pending` is the plan the confirmation shows (WO-2.6), or null while the field is shown;
   `retry` the first page of the refused section to file after a change (WO-5.6), else absent. */
let folderOne = null;
/* True from Pick one folder…'s tap until the Picker answers. */
let folderOnePicking = false;

function oneValues() {
  const input = $(ONE_INPUT_ID);
  return { text: input ? input.value : '', picked: folderOne ? folderOne.picked : null };
}

/* The field checked against the year, by the dialog's mode: a set (WO-2.5) or a change (WO-2.6). */
function onePlan(store) {
  return folderOne.mode === 'change' ? planFolderChange(store.getDoc(), folderOne.studentId, oneValues())
    : planFolderOne(store.getDoc(), folderOne.studentId, oneValues());
}

/* FORM-04 on the field: the .invalid border and wash, aria-invalid, and the ✕ line. */
function oneFieldError(message) {
  const field = $(ONE_FIELD_ID);
  const input = $(ONE_INPUT_ID);
  const error = $(ONE_ERROR_ID);
  if (field) field.classList.toggle('invalid', !!message);
  if (input) {
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }
  if (error) {
    error.textContent = message ? '✕ ' + message : '';
    error.classList.toggle('hidden', !message);
  }
}

/* A callout for what is not about the field: a Picker that could not open (caution, ⚠) or a refusal of
   the save (danger, ✕). Hidden with no message. The field view's is #folderOneNote, the confirmation's
   #folderOneConfirmError. */
function oneNote(message, tone, id) {
  const box = $(id || ONE_NOTE_ID);
  if (!box) return;
  const danger = tone === 'danger';
  box.className = 'pf-callout ' + (danger ? 'pf-callout-danger' : 'pf-callout-caution') + (message ? '' : ' hidden');
  box.textContent = '';
  if (message) startCallout(box, danger ? '✕' : '⚠').append(el('p', '', message));
}

/* The picked folder's name, under the field, while the field holds that folder's id; else hidden. A
   folder chosen and then pasted over is no longer the picked one, and its name goes. */
function paintPicked() {
  const line = $(ONE_PICKED_ID);
  if (!line) return;
  const picked = folderOne && folderOne.picked;
  const input = $(ONE_INPUT_ID);
  const now = input ? folderFrom(input.value) : { kind: 'none' };
  const holds = !!(picked && now.kind === 'id' && now.folderId === picked.id);
  line.textContent = holds ? 'Picked from your Drive: ' + (picked.name || 'a folder with no name') : '';
  line.title = holds ? line.textContent : '';
  line.classList.toggle('hidden', !holds);
}

/* Which of the dialog's two views is shown (MODAL-06: one modal, its contents replaced), and what the
   dialog is described by: the lead of the view shown. */
function oneView(which) {
  const edit = $(ONE_EDIT_ID);
  const confirm = $(ONE_CONFIRM_VIEW_ID);
  if (edit) edit.classList.toggle('hidden', which !== 'edit');
  if (confirm) confirm.classList.toggle('hidden', which !== 'confirm');
  const panel = $(ONE_PANEL_ID);
  if (panel) panel.setAttribute('aria-describedby', which === 'confirm' ? ONE_CONFIRM_LEAD_ID : ONE_LEAD_ID);
}

/* The field view, empty, for the student in `folderOne`, with the title, the lead and the buttons of its
   mode; then the dialog opened on it, focused on the field. */
function openOne(title, lead, opener) {
  const heading = $(ONE_TITLE_ID);
  if (heading) heading.textContent = title;
  const leadLine = $(ONE_LEAD_ID);
  if (leadLine) leadLine.textContent = lead;
  const change = folderOne.mode === 'change';
  const remove = $(ONE_REMOVE_ID);
  if (remove) remove.classList.toggle('hidden', !change);
  const save = $(ONE_SAVE_ID);
  if (save) save.textContent = change ? 'Review change' : 'Save folder';
  const input = $(ONE_INPUT_ID);
  if (input) input.value = '';
  oneFieldError('');
  oneNote('');
  oneNote('', '', ONE_CONFIRM_ERROR_ID);
  paintPicked();
  oneView('edit');
  openModal(ONE_MODAL_ID, opener);
  /* To the field, not the ✕ that modal.js would focus first: pasting is the first thing to do. */
  if (input) input.focus({ preventScroll: true });
}

/*
  Set folder…: the dialog for the student `studentId`, empty, focused on the field. Opens nothing for a
  student who is not in the year or has a folder already (Change folder… is for them, WO-2.6); returns
  whether it opened.
*/
export function openFolderOne(store, opener, studentId) {
  const about = describeFolderOne(store.getDoc(), studentId);
  if (!about.found || about.hasFolder) return false;
  folderOne = { mode: 'set', studentId, name: about.name, picked: null, opener, pending: null };
  openOne('Set a folder for ' + about.name, about.name + ' has no folder yet. Paste the link to their portfolio '
    + 'folder in Drive, or pick it from your Drive. It is saved when you press Save folder, and not before.', opener);
  return true;
}

/*
  Change folder… (WO-2.6): the dialog for the student `studentId`, who has a folder, in its 'change' mode:
  the same field, empty, and Remove folder…. Opens nothing for a student who is not in the year or has no
  folder (Set folder… is for them); returns whether it opened.
*/
export function openFolderChange(store, opener, studentId) {
  const about = describeFolderOne(store.getDoc(), studentId);
  if (!about.found || !about.hasFolder) return false;
  folderOne = { mode: 'change', studentId, name: about.name, picked: null, opener, pending: null };
  const now = { folderId: about.student.folderId, folderName: about.student.folderName || '' };
  openOne('Change ' + about.name + '’s folder', about.name + '’s folder is ' + folderWords(now) + '. Paste the '
    + 'link to the new folder, or pick it from your Drive, then review the change; or remove the folder. Nothing '
    + 'changes until you confirm.', opener);
  return true;
}

/*
  The folder `picked` ({ id, name }) for a student whose folder refused a file (WO-5.6): the change mode with the
  field filled, and the confirmation shown at once; or the field with why it cannot be theirs. `retry` comes back in
  confirmFolderOne()'s answer. Writes nothing. Returns whether the dialog opened.
*/
export function openPickedFolder(store, opener, studentId, picked, retry) {
  if (!openFolderChange(store, opener, studentId)) return false;
  folderOne.picked = { id: picked.id, name: picked.name || '' };
  folderOne.retry = retry;
  const input = $(ONE_INPUT_ID);
  if (input) input.value = picked.id;
  paintPicked();
  reviewFolderChange(store);
  return true;
}

/* As the field is typed or pasted into: the picked name follows the field, and an error already shown
   clears the moment the field would pass (FORM-08). */
export function changeFolderOneInput(store) {
  if (!folderOne) return;
  paintPicked();
  const field = $(ONE_FIELD_ID);
  if (!field || !field.classList.contains('invalid')) return;
  const plan = onePlan(store);
  if (plan.ok || !plan.field) oneFieldError('');
}

/* What the dialog says for a Picker answer that is not a folder: { message } or null for a folder or a
   cancel. Pure, so the tests can read it. Each one says the paste still works, since it needs no Google. */
export function folderOnePickWords(out) {
  if (!out) return null;
  if (out.ok) {
    return out.folders.length ? null : 'Nothing you chose was a folder, so nothing came back. Pick the student’s '
      + 'folder itself, or paste its link. Nothing has been saved.';
  }
  if (out.reason === 'cancelled') return null;
  if (out.reason === 'no_key') {
    return 'Picking a folder uses Google’s file picker, and this copy of Portfolios does not have the Google key '
      + 'it needs yet. Whoever runs this copy adds it once. Pasting the folder’s link works without it.';
  }
  if (out.reason === 'network') {
    return 'Picking a folder needs Google, and it could not be reached. Check the network: some school networks '
      + 'block Google. Pasting the folder’s link works without it.';
  }
  if (out.signIn === 'popup_blocked') {
    return 'The browser blocked Google’s sign-in window. Tap Pick one folder… again: Google’s sign-in is ready '
      + 'now, so it opens. If it is blocked again, allow pop-ups for Portfolios.';
  }
  return 'Picking a folder needs you signed in to Google, and the sign-in did not finish. Tap Pick one folder… '
    + 'again to sign in, or sign in from Settings first. Pasting the folder’s link works without it.';
}

/*
  Pick one folder…'s tap. CALLED STRAIGHT FROM shell.js's CLICK LISTENER, and pickFolders() is the first
  thing it calls, before any await (see the section's header). Returns pickFolders()'s answer, or null
  for a tap with no dialog open or while the Picker is already out.
*/
export async function pickOneFolder(store) {
  if (!folderOne || folderOnePicking) return null;
  folderOnePicking = true;
  const asked = folderOne;
  let closed = false;
  let out;
  try {
    out = await pickFolders({ single: true, beforeShow: () => { closed = true; closeModal(ONE_MODAL_ID); } });
  } finally {
    folderOnePicking = false;
  }
  /* The year changed, or this window became read-only, while the Picker was out: nothing to go back to. */
  if (folderOne !== asked) return out;
  showFolderOnePick(out, store, closed);
  return out;
}

/*
  The Picker's answer, in the dialog (opened again first when it made way for the Picker). A folder fills
  the field with its id and shows its name, and is checked at once against the year (a folder another
  student holds is said now, not at Save); anything else is said in the callout, and the field is left as
  it was. Exported for the tests. Writes nothing.
*/
export function showFolderOnePick(out, store, reopen) {
  if (!folderOne) return false;
  if (reopen) openModal(ONE_MODAL_ID, folderOne.opener);
  const input = $(ONE_INPUT_ID);
  if (out && out.ok && out.folders.length) {
    const f = out.folders[0];
    folderOne.picked = { id: f.id, name: f.name || '' };
    if (input) input.value = f.id;
    oneNote('');
    paintPicked();
    const plan = onePlan(store);
    oneFieldError(plan.ok || !plan.field ? '' : plan.message);
    if (!plan.ok && !plan.field) oneNote(plan.message, 'danger');
    const press = folderOne.mode === 'change' ? 'Review change to check it.' : 'Save folder to save it.';
    announce(plan.ok ? 'Picked ' + (f.name || 'a folder with no name') + ' for ' + folderOne.name + '. Press '
      + press : plan.message);
    const next = plan.ok ? $(ONE_SAVE_ID) : input;
    if (next) next.focus({ preventScroll: true });
    return true;
  }
  const words = folderOnePickWords(out);
  oneNote(words || '', 'caution');
  if (words) announce(words);
  const pick = $(ONE_PICK_ID);
  if (pick) pick.focus({ preventScroll: true });
  return false;
}

/* A refusal of the field view's button: on the field (FORM-04) or in the callout, and spoken (FORM-09). */
function refuseInField(out) {
  oneFieldError(out.field ? out.message : '');
  oneNote(out.field ? '' : out.message, 'danger');
  if (out.field) { const input = $(ONE_INPUT_ID); if (input) input.focus({ preventScroll: true }); }
  announce(out.message);
}

const NO_DIALOG = 'The school year this was opened in is no longer open, so nothing has been saved. Close '
  + 'this and choose the student again.';

/* A save landed: the Roster screen's line, the dialog closed, and the words spoken. Returns { classIds,
   studentId }, every class on the tabs holding the student. */
function oneSaved(store, out, retry) {
  const doc = store.getDoc();
  const classIds = (doc && Array.isArray(doc.classes) ? doc.classes : [])
    .filter((c) => c && !c.archived && Array.isArray(c.roster) && c.roster.includes(out.studentId)).map((c) => c.id);
  const message = folderOneSavedWords(out);
  lastStatus = { classIds, message };
  folderOne = null;
  closeModal(ONE_MODAL_ID);
  announce(message);
  return { classIds, studentId: out.studentId, ...(retry === undefined ? {} : { retry }) };
}

/*
  Save folder: the one write the dialog makes in its 'set' mode, through folder-one.js saveFolderOne(),
  which checks the field again against the year as it is now and calls store.update() once. Returns
  { classIds, studentId } (every class on the tabs holding the student, for the Roster screen's line) or
  null when nothing was saved: the field or the callout says why, and the live region says it (FORM-09).
  In the 'change' mode the same button is Review change (WO-2.6): it writes nothing and shows the
  confirmation (reviewFolderChange()), and returns null.
*/
export function commitFolderOne(store) {
  if (!folderOne) {
    oneNote(NO_DIALOG, 'danger');
    announce(NO_DIALOG);
    return null;
  }
  if (folderOne.mode === 'change') { reviewFolderChange(store); return null; }
  const out = saveFolderOne(store, folderOne.studentId, oneValues());
  if (!out.ok) { refuseInField(out); return null; }
  return oneSaved(store, out);
}

/* One side of the old → new: the folder's name (or its id, when it has none) and its id; or, for none,
   "No folder yet". Text only, never a link (the section's header). */
function folderSide(parent, label, folder, emptyWords) {
  const box = el('div', 'restore-side');
  box.append(el('div', 'restore-side-label', label));
  if (!folder || !folder.folderId) {
    box.append(el('div', 'restore-side-year', 'No folder yet'));
    if (emptyWords) box.append(el('div', 'restore-side-empty', emptyWords));
  } else if (folder.folderName) {
    box.append(el('div', 'restore-side-year', folder.folderName));
    box.append(el('div', 'restore-side-line pf-mono', folder.folderId));
  } else {
    box.append(el('div', 'restore-side-year pf-mono', folder.folderId));
    box.append(el('div', 'restore-side-line', 'A folder id: its name shows once the folder is picked'));
  }
  parent.append(box);
}

/* The confirmation (WO-2.6), for a plan that passed: old → new, or old → none. Writes nothing. */
function showConfirm(plan) {
  folderOne.pending = plan;
  const remove = !plan.folderId;
  const heading = $(ONE_TITLE_ID);
  if (heading) heading.textContent = (remove ? 'Remove ' : 'Change ') + plan.name + '’s folder?';
  const lead = $(ONE_CONFIRM_LEAD_ID);
  if (lead) {
    lead.textContent = remove
      ? plan.name + ' will have no folder. Nothing has changed yet.'
      : plan.name + '’s folder will be ' + folderWords(plan) + ' in place of ' + folderWords(plan.from)
        + '. Nothing has changed yet.';
  }
  const compare = $(ONE_COMPARE_ID);
  if (compare) {
    compare.textContent = '';
    folderSide(compare, 'Now', plan.from);
    folderSide(compare, 'After you confirm', remove ? null : plan,
      'Listed under No folder yet until a folder is set again.');
  }
  const note = $(ONE_CONFIRM_NOTE_ID);
  if (note) {
    note.textContent = remove
      ? 'Nothing in Drive is moved or deleted: work already filed stays in the folder. Until ' + plan.name + ' has '
        + 'a folder again, none of their sheets can be filed.'
      : 'Work already filed stays in the old folder: Portfolios does not move files in Drive. Sheets already '
        + 'printed need nothing: a sheet’s code names the student, not the folder, so the next filing goes to '
        + 'the new one.' + (folderOne.retry === undefined ? '' : ' The pages that were refused are filed there now.');
  }
  const button = $(ONE_CONFIRM_ID);
  if (button) {
    button.textContent = remove ? 'Remove folder' : folderOne.retry === undefined ? 'Change folder' : 'Change folder and file';
    button.className = 'class-action-btn ' + (remove ? 'danger' : 'primary');
  }
  oneNote('', '', ONE_CONFIRM_ERROR_ID);
  oneView('confirm');
  /* Cancel first, as every confirmation in the app (VOICE-07: the button that acts says what it does). */
  const cancel = $(ONE_CANCEL_ID);
  if (cancel) cancel.focus({ preventScroll: true });
  announce(lead ? lead.textContent : '');
}

/*
  Review change (WO-2.6): the field checked against the year by folder-one.js planFolderChange(); refused
  on the field or in the callout as Save folder is, else the confirmation, old → new. Writes nothing.
*/
export function reviewFolderChange(store) {
  if (!folderOne || folderOne.mode !== 'change') return false;
  const plan = planFolderChange(store.getDoc(), folderOne.studentId, oneValues());
  if (!plan.ok) { refuseInField(plan); return false; }
  showConfirm(plan);
  return true;
}

/*
  Remove folder… (WO-2.6): folder-one.js planFolderRemove(), then the confirmation, old → No folder yet.
  The field is not read: what it holds is kept for Back. Writes nothing.
*/
export function reviewFolderRemove(store) {
  if (!folderOne || folderOne.mode !== 'change') return false;
  const plan = planFolderRemove(store.getDoc(), folderOne.studentId);
  if (!plan.ok) { oneNote(plan.message, 'danger'); announce(plan.message); return false; }
  showConfirm(plan);
  return true;
}

/* Back, from the confirmation to the field as it was (WO-2.6). Writes nothing. */
export function backToFolderField() {
  if (!folderOne) return false;
  folderOne.pending = null;
  const heading = $(ONE_TITLE_ID);
  if (heading) heading.textContent = 'Change ' + folderOne.name + '’s folder';
  oneView('edit');
  const input = $(ONE_INPUT_ID);
  if (input) input.focus({ preventScroll: true });
  return true;
}

/*
  The confirmation's Change folder or Remove folder (WO-2.6): the one write, through folder-one.js
  saveFolderChange() or removeFolderOne(), handed the folder the confirmation showed. Returns
  { classIds, studentId }, with `retry` when a refused section is to be filed into it (WO-5.6), or null when
  nothing was saved, said in the confirmation's callout and the live
  region.
*/
export function confirmFolderOne(store) {
  if (!folderOne || !folderOne.pending) {
    oneNote(NO_DIALOG, 'danger', ONE_CONFIRM_ERROR_ID);
    announce(NO_DIALOG);
    return null;
  }
  const plan = folderOne.pending;
  const out = plan.folderId
    ? saveFolderChange(store, folderOne.studentId, oneValues(), plan.from)
    : removeFolderOne(store, folderOne.studentId, plan.from);
  if (!out.ok) {
    oneNote(out.message, 'danger', ONE_CONFIRM_ERROR_ID);
    announce(out.message);
    return null;
  }
  return oneSaved(store, out, plan.folderId ? folderOne.retry : undefined);
}

/* ── the import dialog ─────────────────────────────────────────────────────── */

function showView(which, title) {
  const choose = $(CHOOSE_ID);
  const check = $(CHECK_ID);
  const planbook = $(PLANBOOK_ID);
  if (choose) choose.classList.toggle('hidden', which !== 'choose');
  if (check) check.classList.toggle('hidden', which !== 'check');
  if (planbook) planbook.classList.toggle('hidden', which !== 'planbook');
  const heading = $(TITLE_ID);
  if (heading) heading.textContent = title || 'Import a class list';
}

/* FORM-04's error line, opening with ✕, and spoken (A11Y-05). */
function showChooseError(message) {
  const node = $(CHOOSE_ERROR_ID);
  if (!node) return;
  node.textContent = message ? '✕ ' + message : '';
  node.classList.toggle('hidden', !message);
  if (message) announce(message);
}

function setClassInvalid(message) {
  const field = $(CLASS_FIELD_ID);
  const input = $(CLASS_INPUT_ID);
  const error = $(CLASS_ERROR_ID);
  if (field) field.classList.toggle('invalid', !!message);
  if (input) {
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }
  if (error) {
    error.textContent = message ? '✕ ' + message : '';
    error.classList.toggle('hidden', !message);
  }
}

/*
  `classId` fixes the import to that class (WO-1.13: the class the teacher is in, from its Roster screen or
  its empty state; import-route.js importClassFor() decides); '' and the file says which classes it is for
  (WO-1.9: All classes, and the year's "no class list yet" state).
*/
export function openImport(store, opener, classId) {
  importTicket++;
  pending = null;
  importInto = '';
  const doc = store.getDoc();
  const cls = classId && doc && Array.isArray(doc.classes) ? doc.classes.find((c) => c && c.id === classId) || null : null;
  if (cls) importInto = cls.id;
  showView('choose', cls ? 'Import a class list into ' + cls.name : 'Import a class list');
  const note = $(CHOOSE_FIXED_ID);
  if (note) {
    note.textContent = cls ? 'Every student in the file goes into ' + cls.name + '. A class column, if the file '
      + 'has one, is not imported. ' + (Array.isArray(cls.roster) && cls.roster.length
      ? cls.name + ' already has students, so the file updates it, matched on each student’s id: a student '
        + 'missing from the file is taken off the roster and kept in the year, and you see who before anything '
        + 'is saved.'
      : cls.name + ' has no students yet, so this is its first class list.')
      + ' A file of several classes is imported from All classes.' : '';
    note.classList.toggle('hidden', !cls);
  }
  showChooseError('');
  const input = $(FILE_ID);
  if (input) input.value = '';
  openModal(MODAL_ID, opener);
}

/* The open year's record of the class the import is fixed to, or null. */
function fixedClass(store) {
  const doc = store.getDoc();
  if (!importInto || !doc || !Array.isArray(doc.classes)) return null;
  return doc.classes.find((c) => c && c.id === importInto) || null;
}

/* The file input. Read, checked as a file, and the check view drawn. Nothing is written. The input is
   cleared afterwards so choosing the same file again (after fixing it) fires `change` again. */
export async function handleImportFile(store, input) {
  const file = input && input.files && input.files[0];
  const clear = () => { if (input) input.value = ''; };
  if (!file) { clear(); return false; }
  showChooseError('');
  /* A Planbook year runs to a few MB (WO-1.12); a class list never does. */
  const json = /\.json$/i.test(file.name) || file.type === 'application/json';
  if (file.size > (json ? PLANBOOK_MAX_BYTES : MAX_FILE_BYTES)) {
    clear();
    showChooseError('“' + file.name + '” is ' + Math.round(file.size / (1024 * 1024)) + ' MB, far larger '
      + 'than ' + (json ? 'a Planbook backup' : 'a class list') + ' ever is, so Portfolios has not read it. '
      + 'Nothing has been imported.');
    return false;
  }
  /* A Planbook year takes a moment to read. Cancelled meanwhile, or the dialog opened again, and the late
     read must not fill a dialog with a file nobody chose there (WO-1.15). */
  const ticket = ++importTicket;
  const stale = () => ticket !== importTicket || !importDialogOpen();
  let text;
  try {
    text = await file.text();
  } catch (e) {
    if (stale()) return false;
    clear();
    showChooseError('“' + file.name + '” could not be read from this device ('
      + String(e && e.message ? e.message : e) + '). Nothing has been imported.');
    return false;
  }
  if (stale()) return false;
  clear();
  return checkText(store, text, file.name);
}

/* Is the import dialog on screen. modal.js hides an overlay it closes with `.hidden`. */
function importDialogOpen() {
  const overlay = $(MODAL_ID);
  return !!overlay && !overlay.classList.contains('hidden');
}

/* The same path with the file already read (a test at the console uses it, as backup.js's does). */
export function checkText(store, text, fileName) {
  if (!store.getDoc()) {
    showChooseError('No school year is open, so there is nowhere to put a class list. Open one from the '
      + 'year in the header first. Nothing has been imported.');
    return false;
  }
  /* JSON is never read as a CSV: it is a Planbook backup, or it is refused by name (WO-1.12). */
  if (looksLikeJson(text)) return checkPlanbookText(store, text, fileName);
  const read = readCsvFile(text);
  if (!read.ok) { showChooseError(read.message); return false; }
  const mapping = matchHeaders(read.headers);
  /* Fixed to a class (WO-1.13): a column guessed as the class is shown as Not imported, and the menus do
     not offer Class, because every row goes into the class the teacher is in. */
  const fixed = fixedClass(store);
  const classAt = fixed ? mapping.indexOf('class') : -1;
  if (classAt >= 0) mapping[classAt] = 'skip';
  pending = {
    kind: 'csv', fileName: fileName || 'the file', file: read, mapping, className: '',
    fixed: fixed ? fixed.id : '',
  };
  const input = $(CLASS_INPUT_ID);
  if (input) input.value = '';
  setClassInvalid('');
  renderColumns();
  renderPlan(store);
  showView('check', 'Import “' + pending.fileName + '”' + (fixed ? ' into ' + fixed.name : ''));
  const lead = $('rosterCheckLead');
  if (lead) {
    lead.textContent = plural(read.rows.length, 'row', 'rows') + ' under the heading row. Each column in '
      + 'the file is shown with what it was read as: change any that is wrong. Nothing is saved until you '
      + 'press the import button at the bottom.';
  }
  const first = document.querySelector('#rosterColumns select');
  if (first) first.focus({ preventScroll: true });
  announce(plural(read.rows.length, 'row', 'rows') + ' read from ' + pending.fileName + '. Check how each '
    + 'column was read. Nothing has been imported yet.');
  return true;
}

/* One row per column in the file: its heading, a menu of what it is read as, and its first value. Drawn
   once per file: a menu re-drawn under the teacher's pointer would lose her place. */
function renderColumns() {
  const tbody = $('rosterColumns');
  if (!tbody || !pending) return;
  tbody.textContent = '';
  const firstRow = pending.file.rows[0] ? pending.file.rows[0].cells : [];
  pending.file.headers.forEach((header, i) => {
    const tr = el('tr');
    cell(tr, 'pf-name', header, header);
    const td = el('td');
    const select = el('select', 'field-select');
    select.setAttribute('data-roster-map', String(i));
    select.setAttribute('aria-label', header + ' is read as');
    for (const f of FIELDS) {
      if (pending.fixed && f.id === 'class') continue;
      const opt = el('option', '', f.label);
      opt.value = f.id;
      if (pending.mapping[i] === f.id) opt.selected = true;
      select.append(opt);
    }
    td.append(select);
    tr.append(td);
    const sampleValue = firstRow[i] == null ? '' : String(firstRow[i]).trim();
    cell(tr, 'pf-dim pf-name', sampleValue || '(empty)', sampleValue);
    tbody.append(tr);
  });
}

/* A callout in the markup (its tone there), filled with its signpost, a heading and a line per item, or
   emptied and hidden when there are none. */
function lines(containerId, items, symbol, heading) {
  const box = $(containerId);
  if (!box) return;
  box.textContent = '';
  box.classList.toggle('hidden', !items.length);
  if (!items.length) return;
  startCallout(box, symbol);
  if (heading) box.append(el('p', 'import-box-head', heading));
  const list = el('ul', 'import-box-list');
  items.forEach((text) => list.append(el('li', '', text)));
  box.append(list);
}

/* Everything below the column table, from the plan made against the open year: the class, the ids,
   the problems and refusals, the folder notes, every row, and the import button. */
function renderPlan(store) {
  if (!pending) return null;
  const doc = store.getDoc();
  const plan = planImport(doc, pending.file, pending.mapping, importTarget());
  const classFromColumn = pending.mapping.includes('class');

  /* The class: a column, or one class per file, named by the teacher, or the class the import is fixed
     to (WO-1.13). A class the year already has is updated, not made again (WO-1.11), and the summary
     says which is which. A class with no students yet is filled as a first import (the reconcile's
     `canMint`), so it is shown as one: codes counted, and nobody to take off. */
  const firstFill = (c) => !!(c.existing && c.reconcile && c.reconcile.canMint);
  const made = plan.classes.filter((c) => !c.existing || firstFill(c));
  const updating = plan.classes.filter((c) => c.existing && !firstFill(c));
  const field = $(CLASS_FIELD_ID);
  if (field) field.classList.toggle('hidden', classFromColumn || !!pending.fixed);
  if (classFromColumn || pending.fixed) setClassInvalid('');
  const summary = $('rosterClassSummary');
  if (summary && pending.fixed) {
    const name = plan.fixed ? plan.fixed.name : 'the class';
    let words = 'Every row goes into ' + name + '.';
    if (plan.classColumnIgnored) {
      words += ' The file’s “' + plan.classColumnIgnored + '” column is not imported. If the file is a list of '
        + 'several classes, cancel this and import it from All classes, where each class is made or updated by '
        + 'its own name.';
    }
    words += updating.length
      ? ' ' + name + ' already has students: they are matched on each student’s id, and what changes is listed below.'
      : ' ' + name + ' has no students yet, so this is its first class list.';
    summary.textContent = words;
    summary.classList.remove('hidden');
  } else if (summary) {
    const said = [];
    const brandNew = made.filter((c) => !c.existing);
    const filled = made.filter(firstFill);
    if (brandNew.length && (classFromColumn || !updating.length)) {
      said.push('This file makes ' + plural(brandNew.length, 'class', 'classes') + ': '
        + brandNew.map((c) => c.name + ' (' + plural(c.count, 'student', 'students') + ')').join(', ') + '.');
    }
    if (filled.length && (classFromColumn || !updating.length)) {
      said.push((said.length ? 'It fills ' : 'This file fills ') + listWords(filled.map((c) => c.name + ' ('
        + plural(c.count, 'student', 'students') + ')')) + (filled.length === 1 ? ', a class' : ', classes')
        + ' already in ' + (doc && doc.year ? doc.year : 'this year') + ' with no students yet.');
    }
    if (updating.length) {
      said.push((said.length ? 'It also updates ' : 'This file updates ')
        + listWords(updating.map((c) => c.name + ' (' + plural(c.count, 'row', 'rows') + ')'))
        + (updating.length === 1 ? ', a class' : ', classes') + ' already in ' + (doc && doc.year ? doc.year : 'this year')
        + ', matched on each student’s id. What changes is listed below.');
    }
    summary.classList.toggle('hidden', !said.length || (!classFromColumn && !updating.length));
    summary.textContent = said.join(' ');
  }

  /* Where the ids come from, and how many codes will be made, and why. */
  const idTitle = $(IMPORT_ID_TITLE_ID);
  const idSub = $(IMPORT_ID_SUB_ID);
  const n = plan.codesToMake;
  if (idTitle && idSub) {
    if (!plan.rows.length) {
      idTitle.textContent = 'Ids';
      idSub.textContent = 'Shown once the columns can be read.';
    } else if (!plan.idHeader && updating.length) {
      idTitle.textContent = 'No id column, so ' + listWords(updating.map((c) => c.name)) + ' cannot be matched';
      idSub.textContent = 'A class already in the year is matched on each student’s id, never on names, and '
        + 'Portfolios will not make new codes for students who already have one. Add the id column to the file.';
    } else if (!plan.idHeader) {
      idTitle.textContent = 'No id column: ' + plural(n, 'code', 'codes') + ' will be made';
      idSub.textContent = 'Each student gets a random code like K7M3QX, made when you press the import '
        + 'button and not before. The code is in the QR on every cover sheet: it is how a scanned page '
        + 'finds its student, so it never changes once a sheet is printed.';
    } else if (n) {
      idTitle.textContent = 'Ids from the “' + plan.idHeader + '” column, and ' + plural(n, 'new code', 'new codes');
      idSub.textContent = plural(n, 'row has', 'rows have') + ' no id in that column, so Portfolios will '
        + 'make ' + (n === 1 ? 'a random code' : 'random codes') + ' like K7M3QX when you press the import '
        + 'button. The id is in the QR on every cover sheet, so it never changes once a sheet is printed.';
    } else {
      idTitle.textContent = 'Ids from the “' + plan.idHeader + '” column';
      idSub.textContent = 'Each is used exactly as the file has it. The id is in the QR on every cover '
        + 'sheet, so it never changes once a sheet is printed.';
    }
    if (plan.rows.length && plan.idHeader && updating.length) {
      idSub.textContent += ' A student already in ' + listWords(updating.map((c) => c.name)) + ' is found by '
        + 'their id and keeps it: no id already in the year is changed.';
    }
  }

  /* What blocks the import. The mapping's problems first, then the file's refusals, each naming its
     row and id. A missing class name is the field's own error, shown on the attempt (FORM-08). */
  const blocking = plan.problems.filter((p) => p.code !== 'class_name_missing').map((p) => p.message)
    .concat(plan.refusals.map((r) => r.message));
  lines('rosterRefusals', blocking, '✕', blocking.length
    ? 'Nothing can be imported from this file yet. '
      + (plan.refusals.length ? 'Fix ' + (plan.refusals.length === 1 ? 'this' : 'these') + ' in the spreadsheet, '
        + 'save it as CSV again and choose it with “Choose another file”:' : 'Change the columns above:')
    : '');
  lines('rosterFolderNotes', plan.folderNotes.map((x) => x.message), '⚠',
    plan.folderNotes.length ? plural(plan.folderNotes.length, 'folder cell is', 'folder cells are')
      + ' not a Drive folder. The rest imports; these students show “no folder yet”:' : '');

  /* What the file changes in each class the year already has (WO-1.11), before anything is saved. */
  renderReconcile(updating, doc, CSV_CARDS);

  /* Every row, as it will be imported, and what happens to it. */
  const tbody = $('rosterPreview');
  if (tbody) {
    tbody.textContent = '';
    for (const r of plan.rows) {
      const tr = el('tr');
      cell(tr, 'pf-num', String(r.row));
      const name = displayName(r);
      cell(tr, 'pf-name', name || '(no name)', name);
      /* What happens to the row, beside its name, so it is in view without scrolling the table. */
      const change = rowChange(r);
      const changeCell = el('td');
      if (change.title) changeCell.title = change.title;
      changeCell.append(badge(change.tone, change.words, change.symbol));
      tr.append(changeCell);
      if (r.id) cell(tr, 'pf-mono', r.id, r.id);
      else if (r.status === 'no_id') cell(tr, 'pf-dim', 'no id');
      else cell(tr, 'pf-dim', 'a new code');
      cell(tr, 'pf-name', r.className || '(no class)', r.className);
      if (r.folderId) cell(tr, 'pf-mono pf-name', r.folderId, r.folderId);
      else if (r.folderBad) {
        const td = el('td');
        td.append(badge('badge-warn', 'Not a folder', '⚠'));
        tr.append(td);
      } else cell(tr, 'pf-dim', '—');
      tbody.append(tr);
    }
  }
  const previewWrap = $('rosterPreviewWrap');
  if (previewWrap) previewWrap.classList.toggle('hidden', !plan.rows.length);

  /* The button says what it will do, codes included (VOICE-07's verb and object). A file that matches
     every class it names exactly has nothing to do, and says so, disabled (BTN-03). */
  const button = $(COMMIT_ID);
  if (button) {
    const count = plan.rows.length;
    const nothing = plan.ready && updating.length > 0 && plan.changes === 0;
    button.disabled = !count || blocking.length > 0 || nothing;
    if (!updating.length) {
      button.textContent = n
        ? 'Make ' + plural(n, 'code', 'codes') + ' and import ' + plural(count, 'student', 'students')
        : 'Import ' + plural(count, 'student', 'students');
    } else if (nothing) {
      button.textContent = 'Nothing to change';
    } else {
      const newRows = made.reduce((k, c) => k + c.count, 0);
      const verbs = [];
      if (n) verbs.push('make ' + plural(n, 'code', 'codes'));
      verbs.push('update ' + (updating.length === 1 ? updating[0].name : plural(updating.length, 'class', 'classes')));
      if (made.length) {
        verbs.push('import ' + plural(newRows, 'student', 'students') + ' into '
          + (made.length === 1 ? made[0].name : plural(made.length, 'new class', 'new classes')));
      }
      const words = listWords(verbs);
      button.textContent = words.charAt(0).toUpperCase() + words.slice(1);
    }
  }
  pending.shown = changeKey(plan);
  return plan;
}

/* What happens to one row, as a badge with a glyph from CHIP-02's set or its word alone: a row for a new
   class is new; a row for a class already in the year says what the reconcile found (roster-reconcile.js). */
function rowChange(r) {
  if (!r.status) return { words: 'New', tone: 'badge-info' };
  if (r.status === 'no_id') return { words: 'No id', symbol: '✕', tone: 'badge-bad' };
  if (r.status === 'new') return { words: 'New', tone: 'badge-info' };
  if (r.rename) {
    return { words: 'Name change', tone: 'badge-warn', title: displayName(r.rename.from) + ' → ' + displayName(r.rename.to) };
  }
  if (r.status === 'joins') {
    return { words: 'Joins', tone: 'badge-info', title: r.joinsFrom && r.joinsFrom.length
      ? 'Already in ' + listWords(r.joinsFrom) : 'Already in this year, in no class' };
  }
  if (r.folderChange) return { words: 'Folder', tone: 'badge-info' };
  return { words: 'Already here', symbol: '✓', tone: 'badge-neutral' };
}

/* One list in a class's card: a heading and a line per student. */
function changeList(box, heading, items) {
  if (!items.length) return;
  const group = el('div', 'reconcile-group');
  group.append(el('p', 'import-box-head', heading));
  const list = el('ul', 'import-box-list');
  items.forEach((text) => list.append(el('li', '', text)));
  group.append(list);
  box.append(group);
}

/*
  The reconcile, shown (WO-1.11): a card for each class the file names that the year already has, with
  every student added, joining, renamed or given a folder, and, in a caution callout, every student the
  file takes off the roster, named, with the promise that they stay in the year. Nothing here can be
  ticked or unticked: the teacher saves all of it or cancels, and a student who should stay is put back
  in the spreadsheet (the drop is the change the file makes, shown, not a choice made here).
*/
const CSV_CARDS = {
  wrapId: 'rosterReconcileWrap', boxId: 'rosterReconcile', source: 'file',
  keep: (one) => 'To keep ' + (one ? 'them' : 'one') + ' on the roster, add them to the spreadsheet and choose the file again.',
};
const PLANBOOK_CARDS = {
  wrapId: 'rosterPbReconcileWrap', boxId: 'rosterPbReconcile', source: 'backup',
  keep: (one) => 'To keep ' + (one ? 'them' : 'one') + ' on the roster, put them back on the class in Planbook and '
    + 'choose a new backup.',
};

function renderReconcile(updating, doc, cards) {
  const wrap = $(cards.wrapId);
  const box = $(cards.boxId);
  if (!wrap || !box) return;
  box.textContent = '';
  /* A class whose rows cannot be matched (no ids) is refused, and the refusal says why: a card listing
     every student as "taken off" would describe an import that cannot happen. */
  const shown = updating.filter((c) => c.reconcile && !c.reconcile.noId.length);
  wrap.classList.toggle('hidden', !shown.length);
  const year = doc && doc.year ? doc.year : 'this year';
  const studentWords = (s, id) => (s ? displayName(s) || 'No name' : 'No student record') + ' · ' + id;
  for (const c of shown) {
    const rec = c.reconcile;
    const k = rec.counts;
    const card = el('div', 'card reconcile-card');
    card.append(el('div', 'pf-doc-title', c.name + ', already in ' + year));
    const said = [];
    if (k.unchanged) said.push(k.unchanged + ' unchanged');
    if (k.added) said.push(k.added + ' new');
    if (k.joined) said.push(k.joined + ' joining');
    if (k.renamed) said.push(plural(k.renamed, 'name change', 'name changes'));
    if (k.folders) said.push(plural(k.folders, 'new folder', 'new folders'));
    if (k.removed) said.push(k.removed + ' taken off the roster');
    card.append(el('div', 'pf-doc-sub', rec.changes
      ? 'Matched on each student’s id: ' + said.join(', ') + '. No id changes.'
      : 'This ' + cards.source + ' matches it exactly: every student is here, with the same name and id. Nothing to change.'));

    /* A probable id typed by hand, met by the file it replaced (WO-1.15): first in the card, in the
       caution callout, because the add and the removal below would otherwise read as two unrelated students. */
    if (c.idEdits && c.idEdits.length) {
      const warn = startCallout(el('div', 'pf-callout pf-callout-caution'), '⚠');
      warn.append(el('p', 'import-box-head', plural(c.idEdits.length, 'id', 'ids') + ' typed by hand, and '
        + 'the file has the same ' + (c.idEdits.length === 1 ? 'name' : 'names') + ' under another id'));
      const list = el('ul', 'import-box-list');
      c.idEdits.forEach((p) => list.append(el('li', '', p.message)));
      warn.append(list);
      card.append(warn);
    }

    const entries = rec.entries;
    changeList(card, 'New to the year (' + k.added + ')', entries.filter((e) => e.status === 'new')
      .map((e) => studentWords(e.row, e.id || 'a new code')));
    changeList(card, 'Already in the year, joining ' + c.name + ' (' + k.joined + ')', entries
      .filter((e) => e.status === 'joins')
      .map((e) => studentWords(e.student, e.id) + ' · ' + (e.classNames && e.classNames.length
        ? 'also in ' + listWords(e.classNames) : 'in no class now')));
    changeList(card, 'Name changes (' + k.renamed + ')', entries.filter((e) => e.rename)
      .map((e) => displayName(e.rename.from) + ' → ' + displayName(e.rename.to) + ' · ' + e.id));
    changeList(card, 'Folders the ' + cards.source + ' sets (' + k.folders + ')', entries.filter((e) => e.folder)
      .map((e) => studentWords(e.student, e.id) + ' · ' + (e.folder.from ? e.folder.from + ' → ' : 'no folder yet → ')
        + e.folder.to));
    if (rec.removed.length) {
      const note = startCallout(el('div', 'pf-callout pf-callout-caution'), '⚠');
      note.append(el('p', 'import-box-head', 'Not in this ' + cards.source + ', so taken off the ' + c.name + ' roster ('
        + rec.removed.length + ')'));
      const list = el('ul', 'import-box-list');
      rec.removed.forEach((r) => list.append(el('li', '', studentWords(r.student, r.id))));
      note.append(list);
      note.append(el('p', 'reconcile-note', (rec.removed.length === 1 ? 'They stay' : 'Each stays') + ' in ' + year
        + ' with the same id and folder, so a sheet already printed for them still files. '
        + cards.keep(rec.removed.length === 1)));
      card.append(note);
    }
    box.append(card);
  }
}

export function changeMapping(store, select) {
  if (!pending || pending.kind !== 'csv') return;
  const i = Number(select.getAttribute('data-roster-map'));
  if (!(i >= 0 && i < pending.mapping.length)) return;
  pending.mapping[i] = select.value;
  renderPlan(store);
}

export function changeClassName(store, input) {
  if (!pending || pending.kind !== 'csv') return;
  pending.className = input.value;
  /* Once the field has an error, it clears as soon as the name is there (FORM-08). */
  if (input.value.trim()) setClassInvalid('');
  renderPlan(store);
}

/* What planImport() is handed as the class: the class the import is fixed to, by id (WO-1.13), or the
   name the teacher typed. import-route.js's planTarget(), which the tests use too. */
function importTarget() {
  return pending ? planTarget(pending.fixed, pending.className) : '';
}

/* "Choose another file": back to the first view, nothing kept but the class it is fixed to. */
export function chooseAnotherFile(store) {
  pending = null;
  const cls = store ? fixedClass(store) : null;
  showView('choose', cls ? 'Import a class list into ' + cls.name : 'Import a class list');
  showChooseError('');
  const input = $(FILE_ID);
  if (input) { input.value = ''; input.focus({ preventScroll: true }); }
}

/*
  The import button: the one write in this file, through roster-csv.js's importRoster(), which plans
  the file again against the year as it is now and calls store.update() only if nothing is refused.
  Returns { classIds } for shell.js to open the first new class's Roster screen, or null when nothing
  was imported (the dialog then shows why, and stays open).
*/
export function commitImport(store) {
  if (!pending) return null;
  if (pending.kind === 'planbook') return commitPlanbook(store);
  /* The import plans again against the year as it is now. If that would change a class in a way the
     dialog did not show (a student taken off who was not listed), nothing is saved: the dialog is
     drawn again from the year as it is, and the teacher presses the button on what she can see. */
  const doc = store.getDoc();
  if (doc && pending.shown !== changeKey(planImport(doc, pending.file, pending.mapping, importTarget()))) {
    renderPlan(store);
    announce('The school year changed while this was open, so nothing has been imported. What the file '
      + 'changes is shown again: check it, then press the button.');
    return null;
  }
  const out = importRoster(store, pending.file, pending.mapping, importTarget());
  if (!out.ok) {
    const plan = renderPlan(store);
    const missing = plan && plan.problems.find((p) => p.code === 'class_name_missing');
    const gone = plan && plan.problems.find((p) => p.code === 'class_gone');
    if (gone) {
      announce(gone.message + ' Nothing has been imported.');
    } else if (missing) {
      setClassInvalid(missing.message);
      const input = $(CLASS_INPUT_ID);
      if (input) input.focus({ preventScroll: true });
      announce(missing.message + ' Nothing has been imported.');
    } else {
      announce('Nothing has been imported. The reasons are listed in the dialog.');
    }
    return null;
  }
  const message = importMessage(out, pending.fileName, store.getDoc());
  lastStatus = {
    classIds: out.updated.map((u) => u.classId).concat(out.added.classes.map((c) => c.id)),
    message,
  };
  pending = null;
  closeModal(MODAL_ID);
  announce(message);
  return { classIds: lastStatus.classIds };
}

/* What a plan would change, as a string to compare: every row's status and every student taken off,
   per class. Equal strings mean the import does what the dialog showed. */
function changeKey(plan) {
  return JSON.stringify(plan.classes.map((c) => [c.name, c.existing, c.reconcile
    ? [c.reconcile.entries.map((e) => [e.id, e.status, !!e.rename, !!e.folder]), c.reconcile.removed.map((r) => r.id)]
    : null]));
}

/* What the import did, in one or two sentences: the new classes, then each class it updated. */
function importMessage(out, fileName, doc) {
  const said = [];
  const students = out.added.students.length;
  if (students) {
    const codes = out.added.students.filter((s) => s.idFrom === 'random').length;
    said.push('Imported ' + plural(students, 'student', 'students') + ' from “' + fileName + '” into '
      + listWords(out.added.classes.map((c) => c.name)) + (codes ? ', with ' + plural(codes, 'new code', 'new codes') : '') + '.');
  }
  const classes = doc && Array.isArray(doc.classes) ? doc.classes : [];
  for (const u of out.updated) {
    const cls = classes.find((c) => c && c.id === u.classId);
    /* A class with no students before (WO-1.13): its first class list, said as an import. */
    const planned = out.plan.classes.find((c) => c.classId === u.classId);
    if (planned && planned.reconcile && planned.reconcile.canMint) {
      const students = doc && Array.isArray(doc.students) ? doc.students : [];
      const codes = u.added.filter((id) => students.some((s) => s && s.id === id && s.idFrom === 'random')).length;
      said.push('Imported ' + plural(u.added.length + u.joined.length, 'student', 'students') + ' from “' + fileName
        + '” into ' + (cls ? cls.name : 'the class') + (codes ? ', with ' + plural(codes, 'new code', 'new codes') : '')
        + (u.joined.length ? ' (' + u.joined.length + ' already in the year, now in this class too)' : '') + '.');
      continue;
    }
    const bits = [];
    if (u.added.length) bits.push(u.added.length + ' added');
    if (u.joined.length) bits.push(u.joined.length + ' joined');
    if (u.renamed.length) bits.push(plural(u.renamed.length, 'name', 'names') + ' changed');
    if (u.folders.length) bits.push(plural(u.folders.length, 'folder', 'folders') + ' set');
    if (u.removed.length) bits.push(u.removed.length + ' taken off the roster and kept in the year');
    said.push('Updated ' + (cls ? cls.name : 'the class') + ' from “' + fileName + '”: '
      + (bits.length ? listWords(bits) : 'nothing changed') + '. No id changed.');
  }
  if (!said.length) said.push('“' + fileName + '” matches the year exactly, so nothing was changed.');
  return said.join(' ');
}


/* ── a Planbook year backup (WO-1.12) ──────────────────────────────────────── */

/*
  A JSON file chosen in the import dialog. roster-planbook.js recognises it (ours first, then Planbook's)
  and reads only names and ids out of it; the parsed file is not kept. A refusal is the choose view's
  error line, as a CSV's is. Every class offered starts chosen.
*/
function checkPlanbookText(store, text, fileName) {
  const name = fileName || 'the file';
  const read = readPlanbookText(text, name);
  if (!read.ok) { showChooseError(read.message); return false; }
  const ids = offeredClasses(read.book).map((c) => c.id).filter((id) => typeof id === 'string' && id !== '');
  pending = { kind: 'planbook', fileName: name, book: read.book, chosen: new Set(ids) };
  const plan = renderPlanbook(store);
  showView('planbook', 'Import from “' + name + '”');
  const first = document.querySelector('#rosterPbClasses [data-roster-pb-class]');
  if (first) first.focus({ preventScroll: true });
  announce('A Planbook backup' + (read.book.year ? ' of ' + read.book.year : '') + ', with '
    + plural(plan.offered.length, 'class', 'classes') + ' to choose from. Every one is chosen. Nothing has been '
    + 'imported yet.');
  return true;
}

/* What happens to one student, as a badge with a glyph from CHIP-02's set or its word alone:
   roster-reconcile.js's answer. */
function entryChange(e) {
  if (e.status === 'new') return { words: 'New', tone: 'badge-info' };
  if (e.rename) {
    return { words: 'Name change', tone: 'badge-warn', title: displayName(e.rename.from) + ' → ' + displayName(e.rename.to) };
  }
  if (e.status === 'joins') {
    return { words: 'Joins', tone: 'badge-info', title: e.classNames && e.classNames.length
      ? 'Already in ' + listWords(e.classNames) : 'Already in this year, in no class' };
  }
  return { words: 'Already here', symbol: '✓', tone: 'badge-neutral' };
}

/* One row per class offered (LIST-02: name and sub, status badge, then the toggle in .row-actions). */
function classRow(offer, planned, year) {
  const row = el('div', 'row' + (offer.chosen ? ' selected' : ''));
  const main = el('div', 'row-main');
  const name = el('div', 'row-name', offer.name || '(no name)');
  name.title = offer.name;
  const sub = [plural(offer.count, 'student', 'students')];
  if (offer.existing) {
    sub.push('already in ' + year + (offer.existingName !== offer.name ? ' as ' + offer.existingName : '')
      + ', from this backup before');
  }
  if (offer.chosen && planned && planned.reconcile) {
    const n = planned.reconcile.changes;
    if (offer.existing) sub.push(n ? plural(n, 'change', 'changes') : 'nothing to change');
  }
  main.append(name, el('div', 'row-sub', sub.join(' · ')));
  row.append(main);

  let tag;
  if (offer.noId) tag = badge('badge-bad', 'No id', '✕');
  else if (offer.refused) tag = badge('badge-bad', 'Cannot import', '✕');
  else if (offer.existing) tag = badge('badge-neutral', 'Already here', '✓');
  else tag = badge('badge-info', 'New class');
  row.append(tag);

  const actions = el('div', 'row-actions');
  const toggle = el('button', 'toggle-btn' + (offer.chosen ? ' active' : ''), offer.chosen ? '✓ Import' : 'Import');
  toggle.type = 'button';
  toggle.setAttribute('aria-pressed', offer.chosen ? 'true' : 'false');
  /* The visible word first, then the class (WCAG 2.5.3). */
  toggle.setAttribute('aria-label', 'Import ' + (offer.name || 'this class'));
  if (offer.noId) toggle.disabled = true;
  else toggle.setAttribute('data-roster-pb-class', offer.id);
  actions.append(toggle);
  row.append(actions);
  return row;
}

/* The Planbook view, from the plan made against the open year: the lead, the classes, the refusals, the
   reconcile cards, every student and the button. Returns the plan. */
function renderPlanbook(store) {
  if (!pending || pending.kind !== 'planbook') return null;
  const doc = store.getDoc();
  const plan = planPlanbookImport(doc, pending.book, [...pending.chosen]);
  const year = plan.year;

  const lead = $('rosterPbLead');
  if (lead) {
    let words = '“' + pending.fileName + '” is a Planbook backup' + (plan.backupYear ? ' of ' + plan.backupYear : '')
      + ', with ' + plural(plan.offered.length, 'class', 'classes') + ' to bring into ' + year + '. Choose the ones '
      + 'to import. Nothing is saved until you press the import button at the bottom.';
    const fixed = fixedClass(store);
    if (fixed) {
      words += ' A Planbook backup brings in its own classes, each made or updated by its own name, so this '
        + 'import is not fixed to ' + fixed.name + ': it changes ' + fixed.name + ' only if you import a Planbook '
        + 'class of that name.';
    }
    lead.textContent = words;
  }
  /* A backup of another school year (WO-1.18): a caution callout under the lead, not a ⚠ inside it. */
  const otherYear = $('rosterPbYearWarning');
  if (otherYear) {
    const differs = !!(plan.backupYear && doc && plan.backupYear !== String(doc.year));
    otherYear.textContent = '';
    otherYear.classList.toggle('hidden', !differs);
    if (differs) {
      startCallout(otherYear, '⚠').append(el('p', '', 'The backup is of ' + plan.backupYear
        + ', and the year open here is ' + year + '.'));
    }
  }

  const byId = new Map(plan.classes.map((c) => [c.id, c]));
  const list = $('rosterPbClasses');
  if (list) {
    list.textContent = '';
    plan.offered.forEach((o) => list.append(classRow(o, byId.get(o.id), year)));
  }
  const archived = $('rosterPbArchived');
  if (archived) {
    archived.textContent = plan.archived
      ? plural(plan.archived, 'archived class is', 'archived classes are') + ' in the backup and not offered.'
      : '';
    archived.classList.toggle('hidden', !plan.archived);
  }

  lines('rosterPbRefusals', plan.refusals.map((r) => r.message), '✕', plan.refusals.length
    ? 'Nothing can be imported while ' + (plan.refusals.length === 1 ? 'this is' : 'these are') + ' chosen. '
      + 'Leave the class out with its Import toggle, or fix it in Planbook and choose a new backup:'
    : '');

  const ready = plan.classes.filter((c) => c.reconcile);
  renderReconcile(ready.filter((c) => c.existing), doc, PLANBOOK_CARDS);

  const tbody = $('rosterPbPreview');
  if (tbody) {
    tbody.textContent = '';
    for (const c of ready) {
      for (const e of c.reconcile.entries) {
        const tr = el('tr');
        const name = displayName(e.row);
        cell(tr, 'pf-name', name, name);
        const change = entryChange(e);
        const td = el('td');
        if (change.title) td.title = change.title;
        td.append(badge(change.tone, change.words, change.symbol));
        tr.append(td);
        cell(tr, 'pf-mono', e.id, e.id);
        cell(tr, 'pf-name', c.name, c.name);
        tbody.append(tr);
      }
    }
  }
  const previewWrap = $('rosterPbPreviewWrap');
  if (previewWrap) previewWrap.classList.toggle('hidden', !ready.length);

  /* The button says what it will do (VOICE-07); disabled while nothing is chosen, anything is refused,
     or nothing would change (BTN-03). */
  const button = $(PB_COMMIT_ID);
  if (button) {
    const made = plan.classes.filter((c) => !c.existing);
    const updating = plan.classes.filter((c) => c.existing && c.reconcile && c.reconcile.changes);
    const nothing = plan.ready && !plan.changes;
    button.disabled = !plan.ready || nothing;
    if (!plan.classes.length) button.textContent = 'Choose a class to import';
    else if (nothing) button.textContent = 'Nothing to change';
    else {
      const verbs = [];
      if (made.length) {
        const students = made.reduce((n, c) => n + c.rows.length, 0);
        verbs.push('import ' + (made.length === 1 ? made[0].name : plural(made.length, 'class', 'classes'))
          + ' (' + plural(students, 'student', 'students') + ')');
      }
      if (updating.length) verbs.push('update ' + (updating.length === 1 ? updating[0].name : plural(updating.length, 'class', 'classes')));
      if (!verbs.length) verbs.push('import');
      const words = listWords(verbs);
      button.textContent = words.charAt(0).toUpperCase() + words.slice(1);
    }
  }
  pending.shown = planbookKey(plan);
  return plan;
}

/* A class's Import toggle: in or out of the import, and the view drawn again. Focus goes back to the
   same class's toggle, found by its attribute rather than by a selector built from the id. */
export function togglePlanbookClass(store, button) {
  if (!pending || pending.kind !== 'planbook' || !button) return;
  const id = button.getAttribute('data-roster-pb-class');
  if (!id) return;
  if (pending.chosen.has(id)) pending.chosen.delete(id);
  else pending.chosen.add(id);
  renderPlanbook(store);
  const again = Array.from(document.querySelectorAll('#rosterPbClasses [data-roster-pb-class]'))
    .find((b) => b.getAttribute('data-roster-pb-class') === id);
  if (again) again.focus({ preventScroll: true });
}

/* What a Planbook plan would change, as a string to compare, as changeKey() is for a CSV. */
function planbookKey(plan) {
  return JSON.stringify(plan.classes.map((c) => [c.id, c.existing, c.reconcile
    ? [c.reconcile.entries.map((e) => [e.id, e.status, !!e.rename]), c.reconcile.removed.map((r) => r.id)]
    : null]));
}

/* The import button in the Planbook view: the one write, through roster-planbook.js's importPlanbook(). */
function commitPlanbook(store) {
  const doc = store.getDoc();
  if (doc && pending.shown !== planbookKey(planPlanbookImport(doc, pending.book, [...pending.chosen]))) {
    renderPlanbook(store);
    announce('The school year changed while this was open, so nothing has been imported. What the backup '
      + 'changes is shown again: check it, then press the button.');
    return null;
  }
  const out = importPlanbook(store, pending.book, [...pending.chosen]);
  if (!out.ok || out.unchanged) {
    renderPlanbook(store);
    announce(out.unchanged ? 'The chosen classes already match the backup, so nothing was changed.'
      : 'Nothing has been imported. The reasons are listed in the dialog.');
    return null;
  }
  const said = [];
  const added = out.made.reduce((n, d) => n + d.added.length + d.joined.length, 0);
  const classes = Array.isArray(store.getDoc().classes) ? store.getDoc().classes : [];
  const nameOf = (id) => { const c = classes.find((x) => x && x.id === id); return c ? c.name : 'the class'; };
  if (out.made.length) {
    said.push('Imported ' + plural(added, 'student', 'students') + ' from Planbook (“' + pending.fileName + '”) into '
      + listWords(out.made.map((d) => nameOf(d.classId))) + ', each with their Planbook id.');
  }
  for (const u of out.updated) {
    const bits = [];
    if (u.added.length) bits.push(u.added.length + ' added');
    if (u.joined.length) bits.push(u.joined.length + ' joined');
    if (u.renamed.length) bits.push(plural(u.renamed.length, 'name', 'names') + ' changed');
    if (u.removed.length) bits.push(u.removed.length + ' taken off the roster and kept in the year');
    /* A class chosen that already matched the backup is not reported as updated. */
    if (bits.length) said.push('Updated ' + nameOf(u.classId) + ' from Planbook: ' + listWords(bits) + '. No id changed.');
  }
  const message = said.join(' ');
  /* In the backup's order, so the first class the teacher sees is the first she chose. */
  lastStatus = { classIds: out.plan.classes.map((c) => c.id), message };
  pending = null;
  closeModal(MODAL_ID);
  announce(message);
  return { classIds: lastStatus.classIds };
}

/* A year switch or a restore: the dialog's file was checked against a year that is no longer open, and
   the student whose id was being edited may not be in the year open now. */
export function forgetImport() {
  lastStatus = null;
  editing = null;
  importInto = '';
  /* Folders matched against the year that was open (WO-2.4): Save then says so and writes nothing. */
  folderSetup = null;
  /* One student's folder dialog (WO-2.5), for the same reason: the student may not be in the year now. */
  folderOne = null;
}

/* What the Roster screen says was just done, shown on the Roster screen of `classIds` only: an import,
   an id changed, and a student added by hand (WO-1.13, app/shell/class-fill.js). */
export function setRosterStatus(classIds, message) {
  lastStatus = { classIds: classIds.slice(), message };
}

/* ── an id typed by hand (WO-1.10) ─────────────────────────────────────────── */

/*
  The id dialog: one field, the student's id, opened from a row's "Edit id". What may be typed, every
  refusal and the one write are roster-id-edit.js's; this draws them. Opened as one of three states:

    - EDITABLE: the field holds the id, selected, so typing replaces it. Save checks it against the
      qr-spec rules and every id in the year; a refusal is the field's error (FORM-04), names the id,
      and nothing is saved. Checked on Save, not on every keystroke (FORM-08), and once the field has
      an error it clears the moment the id would pass.
    - A PLANBOOK ID: the same, with the caution callout under the field from the moment it opens, and the
      button naming what it does ("Replace the Planbook id", VOICE-07). The warning comes before the
      save because it is on screen before anything can be pressed.
    - ON PAPER: the field is disabled (the style book's disabled field) and its hint says why, with the
      date it was first printed; Save is disabled in place (BTN-03) and Cancel reads Close.

  The student is held by the id they had when the dialog opened. editStudentId() plans against the year
  open at the save, and refuses a student who is not in it. A year switch or a restore forgets the
  student altogether (forgetImport()), so a Save after one says so and writes nothing, rather than
  changing a student of the same id in another year.
*/

function setIdInvalid(message) {
  const field = $(ID_FIELD_ID);
  const input = $(ID_INPUT_ID);
  const error = $(ID_ERROR_ID);
  if (field) field.classList.toggle('invalid', !!message);
  if (input) {
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }
  if (error) {
    error.textContent = message ? '✕ ' + message : '';
    error.classList.toggle('hidden', !message);
  }
}

const ID_HINT = 'Up to 24 characters: A–Z, a–z, 0–9, - _ and . Capital and small letters make different '
  + 'ids. It is printed in the code on each of this student’s cover sheets, so once one is printed it can '
  + 'no longer be changed.';

/* A row's "Edit id". `classId` is the class whose Roster screen it is on. */
export function openIdEdit(store, opener, classId) {
  const studentId = opener ? opener.getAttribute('data-roster-edit-id') : null;
  const about = describeIdEdit(store.getDoc(), studentId);
  if (!about.found) return false;
  editing = { studentId, classId };

  const title = $(ID_TITLE_ID);
  if (title) title.textContent = about.locked ? 'This id is on paper' : 'Edit id';
  const lead = $(ID_LEAD_ID);
  if (lead) {
    lead.textContent = (about.name || 'This student') + (about.classNames.length
      ? ', ' + listWords(about.classNames) : '') + '. How the id was set: '
      + (ID_FROM[about.student.idFrom] || 'not recorded') + '.';
  }
  const input = $(ID_INPUT_ID);
  if (input) {
    input.value = studentId;
    input.disabled = about.locked;
  }
  const hint = $(ID_HINT_ID);
  if (hint) hint.textContent = about.locked ? about.lockedWhy : ID_HINT;
  /* The Planbook warning: a caution callout, its words in a <p> the callout's own rule colours, so
     `.modal-body p` cannot turn it grey (WO-1.18). */
  const warning = $(ID_WARNING_ID);
  if (warning) {
    warning.textContent = '';
    if (about.warning) startCallout(warning, '⚠').append(el('p', '', about.warning));
    warning.classList.toggle('hidden', !about.warning);
  }
  setIdInvalid('');
  const save = $(ID_SAVE_ID);
  if (save) {
    save.disabled = about.locked;
    save.textContent = about.planbook && !about.locked ? 'Replace the Planbook id' : 'Save id';
  }
  const cancel = $(ID_CANCEL_ID);
  if (cancel) cancel.textContent = about.locked ? 'Close' : 'Cancel';

  openModal(ID_MODAL_ID, opener);
  if (about.locked) {
    if (cancel) cancel.focus({ preventScroll: true });
    announce(about.lockedWhy);
  } else if (input) {
    input.focus({ preventScroll: true });
    input.select();
    if (about.warning) announce(about.warning);
  }
  return true;
}

/* The field, as it is typed: an error already shown clears the moment the id would be saved (FORM-08). */
export function changeIdInput(store, input) {
  if (!editing || !input) return;
  const field = $(ID_FIELD_ID);
  if (!field || !field.classList.contains('invalid')) return;
  const plan = planIdEdit(store.getDoc(), editing.studentId, input.value);
  if (plan.ok) setIdInvalid('');
}

/*
  Save: the one write in the dialog, through roster-id-edit.js's editStudentId(), which checks the id
  again against the year as it is now and calls store.update() only if nothing is refused. Returns
  { studentId } (the new id, for shell.js to give focus back to that row's button) or null when nothing
  was saved: the field then shows why, focused, and the live region says it (FORM-09).
*/
export function commitIdEdit(store) {
  if (!editing) {
    const message = 'The school year this was opened in is no longer open, so there is no id to change. '
      + 'Close this and open the student again. Nothing has been saved.';
    setIdInvalid(message);
    announce(message);
    return null;
  }
  const input = $(ID_INPUT_ID);
  const out = editStudentId(store, editing.studentId, input ? input.value : '');
  if (!out.ok) {
    setIdInvalid(out.message);
    if (input && !input.disabled) input.focus({ preventScroll: true });
    announce(out.message);
    return null;
  }
  const doc = store.getDoc();
  const holding = (doc && Array.isArray(doc.classes) ? doc.classes : [])
    .filter((c) => c && Array.isArray(c.roster) && c.roster.includes(out.to)).map((c) => c.id);
  const message = 'Changed ' + (out.name || 'the student') + '’s id from “' + out.from + '” to “' + out.to
    + '”. It is now shown as typed by hand.';
  lastStatus = { classIds: holding.length ? holding : [editing.classId], message };
  editing = null;
  closeModal(ID_MODAL_ID);
  announce(message);
  return { studentId: out.to };
}

/* ── Set up folders: the Picker, and the teacher's confirmation (WO-2.3, WO-2.4) ── */

/*
  The Roster screen's "Set up folders…": Google's Picker on folders (shell/picker.js), then a dialog that
  shows what came back, matched to students by name, for the teacher to confirm. The matching is the
  core's (core/logic/folder-match.js) and the plan and the one write are roster-folders.js's; this section
  draws them and routes the teacher's choices back. THE PICK WRITES NOTHING: setUpFolders() hands the
  store only to the plan, which reads it, and the one write is commitFolderSetup(), the dialog's Save,
  through roster-folders.js saveFolderSetup(). Escape, ✕ and Cancel write nothing, because nothing
  before Save does (phase 2's first rule: the app proposes, the teacher confirms).

  A folder name is shown as text, never as a link (this file's header): a link would put the folder id in
  an address.

  What the dialog says, by pickFolders()'s answer:
    folders        the count in the heading, and the confirmation: the proposals grouped by class, the
                   class it was opened from first, each with a toggle (TOGGLE-01, the Planbook view's
                   grammar: wash on-state, aria-pressed), on for a folder that SETS or REPEATS one and off
                   for one that CHANGES one, shown old → new under a caution callout; then, by name and
                   each with why, the unsure groups, the folders with no student and the students with no
                   folder from the pick, each of whom can be given a left-over folder from a menu. The
                   tiles count the folders as matched, unsure and with no student, and add up to the
                   number picked. Save says how many it writes, and is disabled while nothing is ticked
                   or one folder is chosen for two students (BTN-03).
    no folders     a Select whose every item was not a folder: said, with what to choose instead
    cancelled      nothing at all: the screen is left as it was, and focus goes back to the button, since
                   Google's frame, gone, cannot give it back itself (A11Y-07)
    no_key         the Picker is not set up yet; nothing was opened or loaded
    not_signed_in  not signed in to Google, and how to (Settings' status line says Google's side of it)
    network        Google could not be reached

  ONE EDITING WINDOW (WO-1.16). Since WO-2.4 the dialog writes, so Set up folders… and Save are on
  edit-strip.js's WRITE_CONTROLS and the dialog is one of its WRITING_DIALOGS: a read-only window cannot
  open the Picker, a window that becomes read-only closes the dialog, and the store refuses the write as
  the last guard.
*/

const FOLDERS_MODAL_ID = 'folderSetupModal';
const FOLDERS_TITLE_ID = 'folderSetupTitle';
const FOLDERS_LEAD_ID = 'folderSetupLead';
const FOLDERS_COUNTS_ID = 'folderSetupCounts';
const FOLDERS_PLAN_ID = 'folderSetupPlan';
const FOLDERS_ERROR_ID = 'folderSetupError';
const FOLDERS_SAVE_ID = 'folderSetupSaveBtn';
const FOLDERS_CANCEL_ID = 'folderSetupCancelBtn';

/* True from the tap until the Picker answers: a second tap meanwhile opens nothing more. */
let folderPicking = false;
/* The plan on screen and the teacher's choices, { plan, ticked: Set of student ids, byHand: Map from
   student id to folder id }, from the pick until Save or a year change (forgetImport()). */
let folderSetup = null;

/*
  The button's tap. CALLED STRAIGHT FROM shell.js's CLICK LISTENER, and pickFolders() is the first thing
  it calls, before any await: that is what lets a sign-in window ensureToken() opens open inside the tap
  (picker.js, step 2). Returns pickFolders()'s answer, or null for a tap while the Picker is already out.
  `classId` is the class whose Roster screen it is on; the store is read, never written, by the plan.
*/
export async function setUpFolders(opener, store, classId) {
  if (folderPicking) return null;
  folderPicking = true;
  let out;
  try {
    out = await pickFolders();
  } finally {
    folderPicking = false;
  }
  showFolderSetup(out, store, classId, opener);
  return out;
}

/* The dialog's words for each answer but `cancelled`. `counts` is the plan's (roster-folders.js), for a
   pick of folders matched against an open year. Pure, so the tests can read them. */
export function folderSetupWords(out, className, counts) {
  const cls = className || 'this class';
  if (out && out.ok) {
    const n = out.folders.length;
    if (!n) {
      return {
        title: 'No folders chosen',
        lead: 'Nothing you chose was a folder, so nothing came back. Choose the students’ folders themselves '
          + 'in the list (click the first, Shift-click the last, then Select). Nothing has been saved.',
      };
    }
    if (!counts) {
      return {
        title: plural(n, 'folder', 'folders') + ' chosen',
        lead: 'No school year is open, so there are no students to match these folders to. Open one from the '
          + 'year in the header, then set up folders again. Nothing has been saved.',
      };
    }
    const said = [];
    said.push(counts.matched + ' matched a student by name');
    if (counts.unsure) said.push(counts.unsure + (counts.unsure === 1 ? ' is' : ' are') + ' unsure');
    if (counts.noStudent) said.push(counts.noStudent + ' matched no student');
    return {
      title: plural(counts.picked, 'folder', 'folders') + ' chosen',
      lead: 'You chose ' + plural(counts.picked, 'folder', 'folders') + ' from ' + cls + '’s Roster: '
        + listWords(said) + '. Check each pairing: only what is ticked is saved, when you press Save. A folder '
        + 'Portfolios is not sure of is listed below and never guessed. Nothing has been saved yet.',
    };
  }
  const reason = out && out.reason;
  if (reason === 'no_key') {
    return {
      title: 'The folder picker is not set up yet',
      lead: 'Choosing folders uses Google’s file picker, and this copy of Portfolios does not have the '
        + 'Google key it needs yet. Whoever runs this copy adds it once. Nothing was opened, and nothing has '
        + 'changed.',
    };
  }
  if (reason === 'network') {
    return {
      title: 'Google could not be reached',
      lead: 'Choosing folders needs Google, and it could not be reached. Check the network: some school '
        + 'networks block Google. Nothing has changed.',
    };
  }
  if (out && out.signIn === 'popup_blocked') {
    return {
      title: 'Not signed in to Google',
      lead: 'The browser blocked Google’s sign-in window. Tap Set up folders… again: Google’s sign-in is '
        + 'ready now, so it opens. If it is blocked again, allow pop-ups for Portfolios. Nothing has changed.',
    };
  }
  return {
    title: 'Not signed in to Google',
    lead: 'Choosing folders needs you signed in to Google, and the sign-in did not finish. Tap Set up '
      + 'folders… again to sign in, or sign in from Settings first. Nothing has changed.',
  };
}

/*
  Draw the dialog for pickFolders()'s answer and open it, or, for `cancelled` (and a null), give focus
  back to the button and open nothing. Exported for the tests. Reads the store for the plan; writes
  nothing but the dialog.
*/
export function showFolderSetup(out, store, classId, opener) {
  if (!out || (!out.ok && out.reason === 'cancelled')) {
    if (opener && typeof opener.focus === 'function') opener.focus({ preventScroll: true });
    return false;
  }
  folderSetup = null;
  const doc = store && typeof store.getDoc === 'function' ? store.getDoc() : null;
  if (out.ok && out.folders.length && doc) {
    const plan = planFolderSetup(doc, out.folders, classId);
    folderSetup = { plan, ticked: defaultTicks(plan), byHand: new Map() };
  }
  const cls = doc && Array.isArray(doc.classes) ? doc.classes.find((c) => c && c.id === classId) : null;
  const words = folderSetupWords(out, cls ? cls.name : '', folderSetup ? folderSetup.plan.counts : null);
  const title = $(FOLDERS_TITLE_ID);
  if (title) title.textContent = words.title;
  const lead = $(FOLDERS_LEAD_ID);
  if (lead) lead.textContent = words.lead;
  drawFolderPlan();
  openModal(FOLDERS_MODAL_ID, opener);
  if (folderSetup) announce(words.lead);
  return true;
}

/* The words for an unsure group: what it is, and why it is not proposed. */
function unsureWords(a) {
  const nf = a.folders.length;
  const ns = a.students.length;
  const first = a.students[0] ? displayName(a.students[0].student) || 'No name' : '';
  const folderName = nf ? a.folders[0].name || 'A folder with no name' : '';
  if (a.reason === 'same_name') {
    return {
      title: ns + ' students named ' + first,
      why: nf ? 'A folder of that name could belong to any of them, so it is not proposed. Give it to the right '
        + 'one by hand below.' : 'No folder you chose has that name. Give each of them their folder by hand below.',
    };
  }
  if (a.reason === 'several_folders') {
    return { title: nf + ' folders match ' + first, why: 'Only one of them can be theirs, so none is proposed. '
      + 'Give them the right one by hand below.' };
  }
  if (a.reason === 'several_students') {
    return { title: '“' + folderName + '” matches ' + ns + ' students', why: 'Its name fits more than one '
      + 'student, read in either order, so it is not proposed. Give it to the right one by hand below.' };
  }
  return { title: nf + ' folders and ' + ns + ' students that match one another', why: 'None of them is '
    + 'proposed. Give each folder to the right student by hand below.' };
}

/* The students holding a folder, by name. */
function holderWords(students) {
  return listWords(students.map((s) => displayName(s) || 'a student with no name'));
}

/* What a student has now, in words. */
function currentFolderWords(s) {
  if (!s.folderId) return 'no folder yet';
  return 'has ' + (s.folderName || s.folderId);
}

/* A section heading and a boxed list (the Planbook view's .pick-list), appended to `box`. */
function section(box, heading, listClass) {
  box.append(el('div', 'modal-section-label', heading));
  const list = el('div', 'row-list pick-list' + (listClass ? ' ' + listClass : ''));
  list.setAttribute('role', 'list');
  box.append(list);
  return list;
}

function listRow(name, sub, selected) {
  const row = el('div', 'row' + (selected ? ' selected' : ''));
  row.setAttribute('role', 'listitem');
  const main = el('div', 'row-main');
  const nameNode = el('div', 'row-name', name);
  nameNode.title = name;
  const subNode = el('div', 'row-sub', sub);
  subNode.title = sub;
  main.append(nameNode, subNode);
  row.append(main);
  return row;
}

/* A proposal's toggle: its words and state, kept in step with the tick (TOGGLE-02). */
function setTick(button, on) {
  button.textContent = on ? '✓ Confirm' : 'Confirm';
  button.className = 'toggle-btn' + (on ? ' active' : '');
  button.setAttribute('aria-pressed', on ? 'true' : 'false');
}

/* One proposal: the student, the folder (old → new for a change), a badge, and the toggle. */
function proposalRow(r) {
  const on = folderSetup.ticked.has(r.student.id);
  const name = displayName(r.student) || 'No name';
  const folder = r.folder.name || 'A folder with no name';
  let sub;
  if (r.kind === 'changes') sub = (r.student.folderName || r.student.folderId) + ' → ' + folder;
  else if (r.kind === 'repeats') sub = 'Has this folder already: ' + folder;
  else sub = 'No folder yet → ' + folder;
  /* Every student in the year holding it now (roster-folders.js `holders`), not only the matched pool. */
  if (r.holders.length) sub += ' · already the folder of ' + holderWords(r.holders);
  const row = listRow(name, sub, on);
  row.append(r.holders.length ? badge('badge-warn', 'Another’s folder', '⚠')
    : r.kind === 'changes' ? badge('badge-warn', 'Changes', '⚠')
    : r.kind === 'repeats' ? badge('badge-neutral', 'Same folder', '✓') : badge('badge-info', 'New'));
  const actions = el('div', 'row-actions');
  const toggle = el('button', '');
  toggle.type = 'button';
  toggle.setAttribute('data-folder-tick', r.student.id);
  /* The visible word first, then what it confirms (WCAG 2.5.3). */
  toggle.setAttribute('aria-label', 'Confirm ' + folder + ' for ' + name);
  setTick(toggle, on);
  actions.append(toggle);
  row.append(actions);
  return row;
}

/* Everything below the lead, from the plan on screen: the tiles, the proposals by class, the unsure
   groups, the folders with no student, the students to give a folder by hand, and the footer. With no
   plan (a refusal, or a pick with no folders), all of it is emptied and hidden and the footer is Close. */
function drawFolderPlan() {
  const counts = $(FOLDERS_COUNTS_ID);
  const box = $(FOLDERS_PLAN_ID);
  const overlay = $(FOLDERS_MODAL_ID);
  const panel = overlay && typeof overlay.querySelector === 'function' ? overlay.querySelector('.modal-panel') : null;
  if (panel) panel.classList.toggle('modal-wide', !!folderSetup);
  if (counts) { counts.textContent = ''; counts.classList.toggle('hidden', !folderSetup); }
  if (box) { box.textContent = ''; box.classList.toggle('hidden', !folderSetup); }
  showFolderError('');
  const save = $(FOLDERS_SAVE_ID);
  if (save) save.classList.toggle('hidden', !folderSetup);
  const cancel = $(FOLDERS_CANCEL_ID);
  if (cancel) cancel.textContent = folderSetup ? 'Cancel' : 'Close';
  if (!folderSetup || !counts || !box) return;
  const plan = folderSetup.plan;

  /* The folders, counted three ways that add up to the number picked. */
  counts.append(stat(plan.counts.matched, 'Matched'), stat(plan.counts.unsure, 'Unsure'),
    stat(plan.counts.noStudent, 'No student'));

  /* A change is never ticked for her (rubricPrint §15): said once, before the first of them. */
  const changes = plan.groups.reduce((n, g) => n + g.rows.filter((r) => r.kind === 'changes').length, 0);
  if (changes) {
    const note = startCallout(el('div', 'pf-callout pf-callout-caution'), '⚠');
    note.append(el('p', '', plural(changes, 'student already has', 'students already have') + ' a different '
      + 'folder. Each is shown old → new and is not ticked: confirm it only if the new folder is the right one. '
      + 'Work already filed stays in the old folder.'));
    box.append(note);
  }

  /* A folder another student holds is never ticked for her: two students on one folder is one student's
     work in front of another. Each is named, holder and all. */
  const held = [];
  for (const g of plan.groups) for (const r of g.rows) if (r.holders.length) held.push(r);
  if (held.length) {
    const note = startCallout(el('div', 'pf-callout pf-callout-caution'), '⚠');
    note.append(el('p', '', plural(held.length, 'folder matched by name is', 'folders matched by name are')
      + ' already another student’s, so ' + (held.length === 1 ? 'it is not' : 'none of them is') + ' ticked: '
      + held.map((r) => '“' + (r.folder.name || 'A folder with no name') + '”, matched to '
        + (displayName(r.student) || 'a student with no name') + ', is the folder of ' + holderWords(r.holders))
        .join('; ') + '. Confirm one only if this same save gives the student holding it a different folder.'));
    box.append(note);
  }

  for (const g of plan.groups) {
    const list = section(box, (g.className || 'A class with no name') + ' · ' + plural(g.rows.length, 'match', 'matches'), 'folder-plan');
    g.rows.forEach((r) => list.append(proposalRow(r)));
  }

  if (plan.ambiguous.length) {
    box.append(el('div', 'modal-section-label', 'Unsure, so not proposed (' + plan.ambiguous.length + ')'));
    for (const a of plan.ambiguous) {
      const words = unsureWords(a);
      const card = el('div', 'card reconcile-card');
      card.append(el('div', 'pf-doc-title', words.title), el('div', 'pf-doc-sub', words.why));
      const items = el('ul', 'import-box-list');
      a.folders.forEach((f) => items.append(el('li', '', 'Folder: ' + (f.name || 'A folder with no name'))));
      a.students.forEach((s) => items.append(el('li', '', 'Student: ' + (displayName(s.student) || 'No name')
        + (s.classNames.length ? ' · ' + listWords(s.classNames) : '') + ' · ' + currentFolderWords(s.student))));
      card.append(items);
      box.append(card);
    }
  }

  if (plan.unmatchedFolders.length) {
    const list = section(box, 'Folders with no student (' + plan.unmatchedFolders.length + ')', 'folder-plan');
    for (const u of plan.unmatchedFolders) {
      let sub = u.reason === 'no_name' ? 'The folder has no name to match on'
        : 'No student on a roster this year has this name';
      const holders = plan.holders.get(u.folder.id) || [];
      if (holders.length) sub += ' · already the folder of ' + holderWords(holders);
      const row = listRow(u.folder.name || 'A folder with no name', sub, false);
      row.append(badge('badge-warn', 'No match', '⚠'));
      list.append(row);
    }
  }

  if (plan.handStudents.length) {
    const list = section(box, 'Students with no folder from this pick (' + plan.handStudents.length + ')', 'folder-plan');
    const offer = plan.handFolders;
    plan.handStudents.forEach((h, i) => {
      const name = displayName(h.student) || 'No name';
      const sub = (h.classNames.length ? listWords(h.classNames) + ' · ' : '') + (h.unsure ? 'unsure · ' : '')
        + currentFolderWords(h.student);
      const chosen = folderSetup.byHand.get(h.student.id) || '';
      const row = listRow(name, sub, !!chosen);
      if (offer.length) {
        const actions = el('div', 'row-actions');
        /* FORM-05: a real label, for a screen reader; the row's name is what a sighted teacher reads. */
        const label = el('label', 'sr-only', 'Folder for ' + name);
        label.htmlFor = 'folderHand' + i;
        const select = el('select', 'field-select folder-hand');
        select.id = 'folderHand' + i;
        select.setAttribute('data-folder-hand', h.student.id);
        const none = el('option', '', h.student.folderId ? 'Keep the folder they have' : 'No folder for now');
        none.value = '';
        select.append(none);
        for (const f of offer) {
          /* A folder someone else holds now is marked; choosing it is refused unless that student is moved
             off it in this save (checkChoices(), folder_held). Their own folder is not someone else's. */
          const others = (plan.holders.get(f.id) || []).filter((s) => s.id !== h.student.id);
          const opt = el('option', '', (f.name || 'A folder with no name (' + f.id + ')')
            + (others.length ? ' — already the folder of ' + holderWords(others) : ''));
          opt.value = f.id;
          if (f.id === chosen) opt.selected = true;
          select.append(opt);
        }
        actions.append(label, select);
        row.append(actions);
      }
      list.append(row);
    });
    box.append(el('p', 'pick-note', offer.length
      ? 'A student given a folder here is saved with it. The menus offer every folder you chose that is not matched above.'
      : 'Every folder you chose is matched above, so none is left to give by hand. To give one of these students '
        + 'a folder, choose theirs with Set up folders… again.'));
  }
  if (plan.othersUnlisted) {
    box.append(el('p', 'pick-note', plural(plan.othersUnlisted, 'student', 'students') + ' in other classes '
      + (plan.othersUnlisted === 1 ? 'is' : 'are') + ' not listed: no folder you chose matched '
      + (plan.othersUnlisted === 1 ? 'them' : 'any of them') + ', and their class had no match.'));
  }
  refreshFolderSave();
}

/* The danger callout above the footer (FORM-04's ✕, as a callout's signpost), or hidden. */
function showFolderError(message) {
  const box = $(FOLDERS_ERROR_ID);
  if (!box) return;
  box.textContent = '';
  box.classList.toggle('hidden', !message);
  if (message) startCallout(box, '✕').append(el('p', '', message));
}

/* Save says what it will write (VOICE-07), and is disabled while there is nothing to write, a folder is
   chosen for two students, or a folder would end up held by two (BTN-03), which the callout names. */
function refreshFolderSave() {
  if (!folderSetup) return null;
  const check = checkChoices(folderSetup.plan, folderSetup);
  showFolderError(check.ok ? '' : check.message);
  const save = $(FOLDERS_SAVE_ID);
  if (save) {
    const n = check.ok ? check.writes.length : 0;
    save.disabled = !check.ok || !n;
    save.textContent = !check.ok ? 'Save' : n ? 'Save ' + plural(n, 'folder', 'folders') : 'Nothing ticked to save';
  }
  return check;
}

/* A proposal's toggle: ticked or not. The row and the button change in place, so focus stays on it. */
export function toggleFolderTick(button) {
  if (!folderSetup || !button) return;
  const id = button.getAttribute('data-folder-tick');
  if (!id) return;
  const on = !folderSetup.ticked.has(id);
  if (on) folderSetup.ticked.add(id);
  else folderSetup.ticked.delete(id);
  setTick(button, on);
  const row = typeof button.closest === 'function' ? button.closest('.row') : null;
  if (row) row.classList.toggle('selected', on);
  const check = refreshFolderSave();
  if (check && !check.ok) announce(check.message);
}

/* A student's menu: a left-over folder chosen by hand, or none. */
export function chooseFolderByHand(select) {
  if (!folderSetup || !select) return;
  const id = select.getAttribute('data-folder-hand');
  if (!id) return;
  if (select.value) folderSetup.byHand.set(id, select.value);
  else folderSetup.byHand.delete(id);
  const row = typeof select.closest === 'function' ? select.closest('.row') : null;
  if (row) row.classList.toggle('selected', !!select.value);
  const check = refreshFolderSave();
  if (check && !check.ok) announce(check.message);
}

/*
  Save: the one write in the dialog, through roster-folders.js saveFolderSetup(), which plans again
  against the year as it is now and calls store.update() once, only if that plan is the one on screen.
  Returns { classIds } (every class holding a student whose folder was written, for the Roster screen's
  line) or null when nothing was saved: the dialog then says why, and the live region says it (FORM-09).
*/
export function commitFolderSetup(store) {
  if (!folderSetup) {
    const message = 'The school year these folders were matched in is no longer open, so nothing has been '
      + 'saved. Close this and set up folders again.';
    showFolderError(message);
    announce(message);
    return null;
  }
  const out = saveFolderSetup(store, folderSetup.plan, folderSetup);
  if (!out.ok) {
    if (out.code === 'changed') {
      folderSetup = { plan: out.plan, ticked: defaultTicks(out.plan), byHand: new Map() };
      const doc = store.getDoc();
      const cls = doc && Array.isArray(doc.classes) ? doc.classes.find((c) => c && c.id === out.plan.classId) : null;
      const words = folderSetupWords({ ok: true, folders: out.plan.folders }, cls ? cls.name : '', out.plan.counts);
      const title = $(FOLDERS_TITLE_ID);
      if (title) title.textContent = words.title;
      const lead = $(FOLDERS_LEAD_ID);
      if (lead) lead.textContent = words.lead;
      drawFolderPlan();
    }
    showFolderError(out.message);
    announce(out.message);
    return null;
  }
  const doc = store.getDoc();
  const written = new Set(out.writes.map((w) => w.studentId));
  const classIds = (doc && Array.isArray(doc.classes) ? doc.classes : [])
    .filter((c) => c && !c.archived && Array.isArray(c.roster) && c.roster.some((id) => written.has(id))).map((c) => c.id);
  if (!classIds.includes(folderSetup.plan.classId)) classIds.unshift(folderSetup.plan.classId);
  const message = savedWords(out);
  lastStatus = { classIds, message };
  folderSetup = null;
  closeModal(FOLDERS_MODAL_ID);
  announce(message);
  return { classIds };
}
