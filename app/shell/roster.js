/*
  The roster on screen (WO-1.9): the Roster screen of a class, the import dialog that reads a CSV, and
  what every screen says while the year has no class at all. What a file means, every refusal and the
  one write are in roster-csv.js; this file draws them and routes the teacher's choices back.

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

  ── NEVER A DEFAULT ROSTER (rubricPrint §16) ──

  There is no sample class anywhere in app/. While the open year has no class, every screen's panel
  shows [data-no-roster]: what is missing and the import (EMPTY-01), and hides [data-with-roster]. A
  real class split against a sample roster fails silently and looks like a scanner fault; an app that
  says "no class list yet" on the screen the teacher is on cannot be mistaken for one that has one.
*/

import { openModal, closeModal } from './modal.js';
import { announce } from './live-region.js';
import {
  readCsvFile, matchHeaders, planImport, importRoster, FIELDS, displayName, plural, MAX_FILE_BYTES,
} from './roster-csv.js';

const MODAL_ID = 'rosterImportModal';
const TITLE_ID = 'rosterImportTitle';
const CHOOSE_ID = 'rosterImportChoose';
const CHECK_ID = 'rosterImportCheck';
const FILE_ID = 'rosterFile';
const CHOOSE_ERROR_ID = 'rosterChooseError';
const COMMIT_ID = 'rosterCommitBtn';
const CLASS_FIELD_ID = 'rosterClassField';
const CLASS_INPUT_ID = 'rosterClassName';
const CLASS_ERROR_ID = 'rosterClassError';

/* The file being checked, and the teacher's choices about it, until she imports or leaves. */
let pending = null;
/* The last import, so the Roster screen of a class it made can say so, and no other class's does. */
let lastImport = null;

const $ = (id) => document.getElementById(id);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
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

/* ── what every screen says with no class ─────────────────────────────────── */

/* `known` is false until the store has opened a year: before then it is not known whether there is a
   roster, and saying "no class list yet" to a teacher who has five would be the wrong first paint. */
export function paintNoRoster(hasRoster, known) {
  document.querySelectorAll('[data-no-roster]').forEach((node) => {
    node.classList.toggle('hidden', !known || hasRoster);
  });
  document.querySelectorAll('[data-with-roster]').forEach((node) => {
    node.classList.toggle('hidden', known && !hasRoster);
  });
}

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
    const show = !!(cls && lastImport && lastImport.classIds.includes(cls.id));
    status.textContent = show ? '✓ ' + lastImport.message : '';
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
  stats.append(stat(students.length, students.length === 1 ? 'Student' : 'Students'),
    stat(withFolder, 'With a folder'), stat(students.length - withFolder, 'No folder yet'));

  if (!students.length) {
    body.append(el('p', 'empty-state', 'No students on the ' + cls.name + ' roster.'));
    return;
  }

  const wrap = el('div', 'pf-table-wrap');
  const table = el('table', 'pf-table');
  const head = el('thead');
  const hr = el('tr');
  ['Name', 'Id', 'How the id was set', 'Folder'].forEach((h) => {
    const th = el('th', '', h);
    th.scope = 'col';
    hr.append(th);
  });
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
      folder.append(el('span', 'badge badge-warn', '⚠ No folder yet'));
    }
    tr.append(folder);
    tbody.append(tr);
  }
  table.append(head, tbody);
  wrap.append(table);
  body.append(wrap);
}

/* ── the import dialog ─────────────────────────────────────────────────────── */

function showView(which, title) {
  const choose = $(CHOOSE_ID);
  const check = $(CHECK_ID);
  if (choose) choose.classList.toggle('hidden', which !== 'choose');
  if (check) check.classList.toggle('hidden', which !== 'check');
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

export function openImport(store, opener) {
  pending = null;
  showView('choose');
  showChooseError('');
  const input = $(FILE_ID);
  if (input) input.value = '';
  openModal(MODAL_ID, opener);
}

/* The file input. Read, checked as a file, and the check view drawn. Nothing is written. The input is
   cleared afterwards so choosing the same file again (after fixing it) fires `change` again. */
export async function handleImportFile(store, input) {
  const file = input && input.files && input.files[0];
  const clear = () => { if (input) input.value = ''; };
  if (!file) { clear(); return false; }
  showChooseError('');
  if (file.size > MAX_FILE_BYTES) {
    clear();
    showChooseError('“' + file.name + '” is ' + Math.round(file.size / (1024 * 1024)) + ' MB, far larger '
      + 'than a class list ever is, so Portfolios has not read it. Nothing has been imported.');
    return false;
  }
  let text;
  try {
    text = await file.text();
  } catch (e) {
    clear();
    showChooseError('“' + file.name + '” could not be read from this device ('
      + String(e && e.message ? e.message : e) + '). Nothing has been imported.');
    return false;
  }
  clear();
  return checkText(store, text, file.name);
}

/* The same path with the file already read (a test at the console uses it, as backup.js's does). */
export function checkText(store, text, fileName) {
  if (!store.getDoc()) {
    showChooseError('No school year is open, so there is nowhere to put a class list. Open one from the '
      + 'year in the header first. Nothing has been imported.');
    return false;
  }
  const read = readCsvFile(text);
  if (!read.ok) { showChooseError(read.message); return false; }
  pending = { fileName: fileName || 'the file', file: read, mapping: matchHeaders(read.headers), className: '' };
  const input = $(CLASS_INPUT_ID);
  if (input) input.value = '';
  setClassInvalid('');
  renderColumns();
  renderPlan(store);
  showView('check', 'Import “' + pending.fileName + '”');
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

function lines(containerId, items, heading) {
  const box = $(containerId);
  if (!box) return;
  box.textContent = '';
  box.classList.toggle('hidden', !items.length);
  if (!items.length) return;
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
  const plan = planImport(doc, pending.file, pending.mapping, pending.className);
  const classFromColumn = pending.mapping.includes('class');

  /* The class: a column, or one class per file, named by the teacher. */
  const field = $(CLASS_FIELD_ID);
  if (field) field.classList.toggle('hidden', classFromColumn);
  if (classFromColumn) setClassInvalid('');
  const summary = $('rosterClassSummary');
  if (summary) {
    summary.classList.toggle('hidden', !classFromColumn || !plan.classes.length);
    summary.textContent = plan.classes.length
      ? 'This file makes ' + plural(plan.classes.length, 'class', 'classes') + ': '
        + plan.classes.map((c) => c.name + ' (' + plural(c.count, 'student', 'students') + ')').join(', ') + '.'
      : '';
  }

  /* Where the ids come from, and how many codes will be made, and why. */
  const idTitle = $('rosterIdTitle');
  const idSub = $('rosterIdSub');
  const n = plan.codesToMake;
  if (idTitle && idSub) {
    if (!plan.rows.length) {
      idTitle.textContent = 'Ids';
      idSub.textContent = 'Shown once the columns can be read.';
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
  }

  /* What blocks the import. The mapping's problems first, then the file's refusals, each naming its
     row and id. A missing class name is the field's own error, shown on the attempt (FORM-08). */
  const blocking = plan.problems.filter((p) => p.code !== 'class_name_missing').map((p) => p.message)
    .concat(plan.refusals.map((r) => r.message));
  lines('rosterRefusals', blocking, blocking.length
    ? '✕ Nothing can be imported from this file yet. '
      + (plan.refusals.length ? 'Fix ' + (plan.refusals.length === 1 ? 'this' : 'these') + ' in the spreadsheet, '
        + 'save it as CSV again and choose it with “Choose another file”:' : 'Change the columns above:')
    : '');
  lines('rosterFolderNotes', plan.folderNotes.map((x) => x.message),
    plan.folderNotes.length ? '⚠ ' + plural(plan.folderNotes.length, 'folder cell is', 'folder cells are')
      + ' not a Drive folder. The rest imports; these students show “no folder yet”:' : '');

  /* Every row, as it will be imported. */
  const tbody = $('rosterPreview');
  if (tbody) {
    tbody.textContent = '';
    for (const r of plan.rows) {
      const tr = el('tr');
      cell(tr, 'pf-num', String(r.row));
      const name = displayName(r);
      cell(tr, 'pf-name', name || '(no name)', name);
      if (r.id) cell(tr, 'pf-mono', r.id, r.id);
      else cell(tr, 'pf-dim', 'a new code');
      cell(tr, 'pf-name', r.className || '(no class)', r.className);
      if (r.folderId) cell(tr, 'pf-mono pf-name', r.folderId, r.folderId);
      else if (r.folderBad) {
        const td = el('td');
        td.append(el('span', 'badge badge-warn', '⚠ Not a folder'));
        tr.append(td);
      } else cell(tr, 'pf-dim', '—');
      tbody.append(tr);
    }
  }
  const previewWrap = $('rosterPreviewWrap');
  if (previewWrap) previewWrap.classList.toggle('hidden', !plan.rows.length);

  /* The button says what it will do, codes included (VOICE-07's verb and object). */
  const button = $(COMMIT_ID);
  if (button) {
    const count = plan.rows.length;
    button.disabled = !count || blocking.length > 0;
    button.textContent = n
      ? 'Make ' + plural(n, 'code', 'codes') + ' and import ' + plural(count, 'student', 'students')
      : 'Import ' + plural(count, 'student', 'students');
  }
  return plan;
}

export function changeMapping(store, select) {
  if (!pending) return;
  const i = Number(select.getAttribute('data-roster-map'));
  if (!(i >= 0 && i < pending.mapping.length)) return;
  pending.mapping[i] = select.value;
  renderPlan(store);
}

export function changeClassName(store, input) {
  if (!pending) return;
  pending.className = input.value;
  /* Once the field has an error, it clears as soon as the name is there (FORM-08). */
  if (input.value.trim()) setClassInvalid('');
  renderPlan(store);
}

/* "Choose another file": back to the first view, nothing kept. */
export function chooseAnotherFile() {
  pending = null;
  showView('choose');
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
  const out = importRoster(store, pending.file, pending.mapping, pending.className);
  if (!out.ok) {
    const plan = renderPlan(store);
    const missing = plan && plan.problems.find((p) => p.code === 'class_name_missing');
    if (missing) {
      setClassInvalid(missing.message);
      const input = $(CLASS_INPUT_ID);
      if (input) input.focus({ preventScroll: true });
      announce(missing.message + ' Nothing has been imported.');
    } else {
      announce('Nothing has been imported. The reasons are listed in the dialog.');
    }
    return null;
  }
  const students = out.added.students.length;
  const codes = out.added.students.filter((s) => s.idFrom === 'random').length;
  const names = out.added.classes.map((c) => c.name);
  const message = 'Imported ' + plural(students, 'student', 'students') + ' from “' + pending.fileName
    + '” into ' + listWords(names) + (codes ? ', with ' + plural(codes, 'new code', 'new codes') : '') + '.';
  lastImport = { classIds: out.added.classes.map((c) => c.id), message };
  pending = null;
  closeModal(MODAL_ID);
  announce(message);
  return { classIds: lastImport.classIds };
}

/* A year switch or a restore: the dialog's file was checked against a year that is no longer open. */
export function forgetImport() {
  lastImport = null;
}
