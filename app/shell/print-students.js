/*
  The Print screen's fourth step (WO-3.11): the students. Every student on the class's current roster gets
  a cover sheet by default, the absent included, because their sheet goes in the make-up folder
  (docs/DESIGN.md § How it works). Sometimes one is left out on purpose, and sometimes one sheet is needed
  twice (a lost sheet, a spare for a student who spoils theirs). And a student with no folder yet is asked
  about here, before printing, never discovered at filing (phase 2's owner decisions, 2026-12-15).

  ── WHAT IT SHOWS ──

    the roster      every student on the class's CURRENT roster, in roster order, each ticked: a row with
                    the name, a line saying how many cover sheets they get, ⚠ No folder where they have
                    none, and two toggles (TOGGLE-01, the wash on-state; aria-pressed kept in step):
                      ✓ Print / Print   ticked or not. Unticked, the student gets no sheet at all
                      ✓ +1 / +1         one extra copy, printed straight after the first: the same
                                        student, the same sheet, so the two copies are byte-identical
                                        (stamp.js). Unticking a student takes their +1 away too
    the counts      the cover sheets and, once the tab is a PDF (print-export.js), the pages: the prompt's
                    page count a copy, plus the blank qr-spec.md § 6 puts after each copy of an odd-page
                    prompt (core/pdf/class-pdf.js `padded`), so the number is what goes to the printer
    the question    when a TICKED student has no folder (folder-gaps.js folderGaps(), the one rule): a
                    caution callout naming them, with three answers. It never blocks: every answer is
                    one tap, and nothing else on the screen is held back while it is open
                      Print anyway         they stay ticked; their sheets print, are scanned, and are
                                           filed once they have a folder (a sheet printed without a
                                           folder cannot be mis-filed, only not filed yet)
                      Leave them out       they are unticked, as if each had been unticked by hand
                      Set up their folders the folder dialogs the Roster screen uses: one student's own
                                           (folder-one.js, `data-folder-one`) for one, the whole class's
                                           one pick (roster-folders.js, `data-folders-setup`) for more.
                                           A folder saved takes the student off the question at the next
                                           paint, with no answer needed. Both are writes, so a read-only
                                           window disables them (edit-strip.js WRITE_CONTROLS)
                    A student ticked again later, or newly ticked, with no folder is asked about again
                    unless Print anyway was already said for them.

  A DROPPED student (on no roster, or off this class's) is not listed: nobody prints for them (data-model.md
  § Students, "a dropped student leaves the roster"). A roster id with no student record is not listed
  either: there is no name to print, and the Roster screen already shows that row. An id listed twice is
  listed once. All three are folderGaps()'s rules too, so the list and the question cannot disagree.

  ── WHERE THE CHOICES ARE KEPT: IN THIS PAGE, FOR THE SESSION ──

  As the Doc and the tab are (print.js's header): in this module's memory, one entry per class under
  print.js's key (the open year document's docId and the class id). NOT in the year document, IndexedDB,
  localStorage or any address: who was printed for is recorded on the print, WO-3.12's, when printing is
  confirmed. A reload forgets the choices and every student is ticked again, which is the default the
  step exists to keep. Ticking is not a write, so a read-only window may tick (it can print nothing).

  ── WHAT WO-3.12 READS ──

  studentsForPrint() answers the list in buildClassPdf()'s own form: `copies`, [{ id, first, last }] in
  print order, the roster snapshot's shape (core-contract.md § 2a), a +1 as the same object again straight
  after the first. Handed as it is to buildClassPdf(libs, promptBytes, copies, label, assignmentId), and
  one `{ studentId }` per entry is the print record's `copies` (data-model.md § Prints). Until the question
  is answered it answers { ok: false, reason: 'folder_question' }: that is the "before going on".

  Names and every word are drawn as text (textContent), never markup, and a name is cut with an ellipsis
  with the whole of it in the title (LIST-04). A student id is put in a `data-` attribute of a button in the
  page, never in an address (CLAUDE.md, WO-1.5).
*/

import { folderGaps, gapName } from './folder-gaps.js';
import { plural } from './roster-csv.js';

const STEP_ID = 'printStudentsStep';
const STATUS_ID = 'printStudentsStatus';
const COUNTS_ID = 'printStudentsCounts';
const PAGES_ID = 'printStudentsPages';
const LIST_ID = 'printStudentsList';
const ASK_ID = 'printStudentsAsk';

const $ = (id) => document.getElementById(id);

/* Per class (print.js's key): { off: Set, extra: Set, anyway: Set } of student ids. No entry = the
   default, everyone ticked, nobody twice, nothing answered. */
const choices = new Map();

function choiceFor(key) {
  let c = choices.get(key);
  if (!c) { c = { off: new Set(), extra: new Set(), anyway: new Set() }; choices.set(key, c); }
  return c;
}

const EMPTY = Object.freeze({ off: new Set(), extra: new Set(), anyway: new Set() });

/* ── the rule ─────────────────────────────────────────────────────────────────────────────── */

/* The class of that id in the year document, or null. */
function classOf(doc, classId) {
  const classes = doc && Array.isArray(doc.classes) ? doc.classes : [];
  return classes.find((c) => c && c.id === classId) || null;
}

/*
  The students on the class's current roster, in roster order, each once, each with a student record:
  [{ id, first, last, name, noFolder }]. `noFolder` is folderGaps()'s answer, not a second rule.
*/
export function rosterStudents(doc, classId) {
  const cls = classOf(doc, classId);
  if (!cls || !Array.isArray(cls.roster)) return [];
  const byId = new Map((Array.isArray(doc.students) ? doc.students : [])
    .filter((s) => s && typeof s.id === 'string').map((s) => [s.id, s]));
  const gaps = new Set(folderGaps(doc, classId).map((s) => s.id));
  const seen = new Set();
  const out = [];
  for (const id of cls.roster) {
    if (seen.has(id)) continue;
    seen.add(id);
    const s = byId.get(id);
    if (!s) continue;
    out.push({
      id,
      first: s.first == null ? '' : String(s.first),
      last: s.last == null ? '' : String(s.last),
      name: gapName(s),
      noFolder: gaps.has(id),
    });
  }
  return out;
}

/*
  The step's state for a class, from the year and that class's choices. Pure: `choice` is
  { off, extra, anyway } (sets of ids), or nothing for the default.
    → { rows, copies, total, students, sheets, ask, anyway }
      rows      every student listed, in roster order: { id, first, last, name, noFolder, ticked, extra,
                anyway }
      copies    the print order, [{ id, first, last }]: a ticked student once, a +1 twice in a row
      total     students listed; students: ticked; sheets: copies.length
      ask       the ticked students with no folder the question is still open for, in roster order
      anyway    the ticked students with no folder printed anyway
*/
export function studentsStep(doc, classId, choice) {
  const c = choice || EMPTY;
  const rows = rosterStudents(doc, classId).map((s) => {
    const ticked = !c.off.has(s.id);
    return { ...s, ticked, extra: ticked && c.extra.has(s.id), anyway: ticked && s.noFolder && c.anyway.has(s.id) };
  });
  const copies = [];
  for (const r of rows) {
    if (!r.ticked) continue;
    const copy = { id: r.id, first: r.first, last: r.last };
    copies.push(copy);
    if (r.extra) copies.push({ ...copy });
  }
  const ticked = rows.filter((r) => r.ticked);
  return {
    rows,
    copies,
    total: rows.length,
    students: ticked.length,
    sheets: copies.length,
    ask: ticked.filter((r) => r.noFolder && !r.anyway),
    anyway: ticked.filter((r) => r.anyway),
  };
}

/*
  Pages to print for `sheets` copies of a prompt of `pages` pages (qr-spec.md § 6): a blank after every
  copy when `pages` is odd, as core/pdf/class-pdf.js buildClassPdf() pads. `pages` null (the tab is not a
  PDF yet) → null. → { perCopy, total, padded } or null.
*/
export function pageCount(sheets, pages) {
  if (!Number.isInteger(pages) || pages < 1) return null;
  const padded = pages % 2 === 1;
  const perCopy = padded ? pages + 1 : pages;
  return { perCopy, total: sheets * perCopy, padded };
}

/* ── the words ────────────────────────────────────────────────────────────────────────────── */

/* "Adeyemi, Joy", "Adeyemi, Joy and Brown, Sam", "Adeyemi, Joy; Brown, Sam and Chen, Li": a name holds a
   comma, so three or more are parted with semicolons. */
export function nameList(names) {
  if (names.length < 2) return names.join('');
  if (names.length === 2) return names[0] + ' and ' + names[1];
  return names.slice(0, -1).join('; ') + ' and ' + names[names.length - 1];
}

/* The line above the counts. `className` names the class. Pure. */
export function studentsStatusWords(step, className) {
  const cls = className || 'this class';
  if (!step.total) return 'Nobody on the ' + cls + ' roster can be printed for yet.';
  const left = step.total - step.students;
  let words = left
    ? step.students + ' of the ' + plural(step.total, 'student', 'students') + ' on the ' + cls + ' roster '
      + (step.students === 1 ? 'gets' : 'get') + ' a cover sheet; ' + left + (left === 1 ? ' is' : ' are')
      + ' left out.'
    : 'Everyone on the ' + cls + ' roster gets a cover sheet, the absent included: their sheet goes in the '
      + 'make-up folder.';
  words += ' Tap Print to leave a student out, or +1 for a second copy of their sheet.';
  if (step.anyway.length) {
    words += ' Printing anyway for ' + plural(step.anyway.length, 'student', 'students') + ' with no folder yet.';
  }
  return words;
}

/* The line under the counts: what the pages are, or that they come with the PDF. Pure. */
export function pagesWords(step, pages) {
  if (!step.sheets) return 'Nobody is ticked, so there is nothing to print. Tick a student to print their sheet.';
  const count = pageCount(step.sheets, pages);
  if (!count) return 'The page count is shown once the tab is made into a PDF.';
  const each = plural(pages, 'page', 'pages');
  if (!count.padded) return 'Each cover sheet is ' + each + '.';
  return 'Each cover sheet is ' + each + ', and a blank page follows it, so printed two-sided every cover starts '
    + 'on the front of a fresh sheet of paper.';
}

/* A row's second line. Pure. */
export function studentLineWords(row) {
  if (!row.ticked) return 'Left out of this print.';
  let words = row.extra ? '2 cover sheets, one after the other.' : '1 cover sheet.';
  if (row.anyway) words += ' No folder yet: printing anyway, filed once they have one.';
  else if (row.noFolder) words += ' No folder yet: asked about below the list.';
  return words;
}

/* The question's words, for the students it is open for. Pure. */
export function askWords(ask) {
  const n = ask.length;
  const names = nameList(ask.map((r) => r.name));
  return {
    head: n === 1 ? names + ' has no folder yet'
      : plural(n, 'student', 'students') + ' you are printing for have no folder yet',
    body: (n === 1 ? '' : names + '. ')
      + 'Their cover ' + (n === 1 ? 'sheet' : 'sheets') + ' can be printed and scanned, but the work cannot be '
      + 'filed in Drive until ' + (n === 1 ? 'they have a folder' : 'each has a folder') + '. Print anyway, leave '
      + 'them out of this print, or set up ' + (n === 1 ? 'their folder' : 'their folders') + ' first.',
    anyway: 'Print anyway',
    leave: 'Leave them out',
    setUp: n === 1 ? 'Set up their folder…' : 'Set up their folders…',
  };
}

/* ── the state ────────────────────────────────────────────────────────────────────────────── */

/* The step for a class's key, from the open year. */
export function studentsFor(key, doc, classId) {
  return studentsStep(doc, classId, key ? choices.get(key) : null);
}

/* Print / ✓ Print: ticks or unticks a student. Unticking takes their +1 away. → the row after, or null. */
export function toggleStudent(key, doc, classId, id) {
  if (!key || !rosterStudents(doc, classId).some((s) => s.id === id)) return null;
  const c = choiceFor(key);
  if (c.off.has(id)) c.off.delete(id);
  else { c.off.add(id); c.extra.delete(id); }
  return studentsFor(key, doc, classId).rows.find((r) => r.id === id) || null;
}

/* +1 / ✓ +1: a second copy for a ticked student, or not. → the row after, or null (no such student, or
   one not ticked: their +1 is disabled, and this is the second lock). */
export function toggleExtra(key, doc, classId, id) {
  const row = key ? studentsFor(key, doc, classId).rows.find((r) => r.id === id) : null;
  if (!row || !row.ticked) return null;
  const c = choiceFor(key);
  if (c.extra.has(id)) c.extra.delete(id);
  else c.extra.add(id);
  return studentsFor(key, doc, classId).rows.find((r) => r.id === id) || null;
}

/*
  An answer to the question, for every student it is open for: 'anyway' keeps them ticked and asks no
  more about them; 'leave' unticks them. → the students it answered for (rows), or [] when nothing was
  open. ('Set up their folders' is not an answer kept here: it opens a folder dialog, and a folder saved
  closes the question for that student on its own.)
*/
export function answerQuestion(key, doc, classId, answer) {
  if (!key || (answer !== 'anyway' && answer !== 'leave')) return [];
  const ask = studentsFor(key, doc, classId).ask;
  const c = choiceFor(key);
  for (const r of ask) {
    if (answer === 'anyway') c.anyway.add(r.id);
    else { c.off.add(r.id); c.extra.delete(r.id); }
  }
  return ask;
}

/*
  What printing uses (WO-3.12). `pages` is the exported tab's page count (print-export.js chosenSnapshot()
  .pages), or null before the export.
    → { ok: true, copies, students, sheets, pages, padded, printedAnyway }
        copies         buildClassPdf()'s `copies`, as it is: [{ id, first, last }], a +1 next to the first
        pages          pages to print in all (null before the export); padded: a blank after each copy
        printedAnyway  the ids of students printed with no folder, the question answered Print anyway
    → { ok: false, reason: 'no_students' }      nobody on the roster to print for
    → { ok: false, reason: 'nobody_ticked' }    every student unticked
    → { ok: false, reason: 'folder_question', ask: [ids] }   the question is still open
  Writes nothing.
*/
export function studentsForPrint(key, doc, classId, pages) {
  const step = studentsFor(key, doc, classId);
  if (!step.total) return { ok: false, reason: 'no_students' };
  if (!step.sheets) return { ok: false, reason: 'nobody_ticked' };
  if (step.ask.length) return { ok: false, reason: 'folder_question', ask: step.ask.map((r) => r.id) };
  const count = pageCount(step.sheets, pages);
  return {
    ok: true,
    copies: step.copies.map((c) => ({ ...c })),
    students: step.students,
    sheets: step.sheets,
    pages: count ? count.total : null,
    padded: count ? count.padded : null,
    printedAnyway: step.anyway.map((r) => r.id),
  };
}

/* ── the screen ───────────────────────────────────────────────────────────────────────────── */

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

/* A glyph a screen reader skips (ICON-03), in its own span. */
function glyph(symbol, className) {
  const node = el('span', className || '', symbol);
  node.setAttribute('aria-hidden', 'true');
  return node;
}

function stat(value, label) {
  const box = el('div', 'stat');
  box.append(el('div', 'stat-value', String(value)), el('div', 'stat-label', label));
  return box;
}

/* A toggle's words and state, kept in step (TOGGLE-02), as roster.js's setTick() keeps its own. */
function toggle(on, word, attr, id, label) {
  const b = el('button', 'toggle-btn' + (on ? ' active' : ''), on ? '✓ ' + word : word);
  b.type = 'button';
  b.setAttribute(attr, id);
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
  /* The visible word first, then whose it is (WCAG 2.5.3). */
  b.setAttribute('aria-label', label);
  return b;
}

/* One student's row (LIST-01, LIST-02): name and line, ⚠ No folder, then the two toggles. */
function studentRow(r) {
  const row = el('div', 'row' + (r.ticked ? ' selected' : ''));
  row.setAttribute('role', 'listitem');
  const main = el('div', 'row-main');
  const name = el('div', 'row-name', r.name);
  name.title = r.name;
  main.append(name, el('div', 'row-sub', studentLineWords(r)));
  row.append(main);
  if (r.noFolder) {
    const b = el('span', 'badge badge-warn');
    b.append(glyph('⚠'), el('span', '', 'No folder'));
    row.append(b);
  }
  const actions = el('div', 'row-actions');
  const extra = toggle(r.extra, '+1', 'data-print-extra', r.id, '+1, a second copy for ' + r.name);
  if (!r.ticked) extra.disabled = true;
  actions.append(extra, toggle(r.ticked, 'Print', 'data-print-student', r.id, 'Print ' + r.name));
  row.append(actions);
  return row;
}

/* The question's callout: hidden with nothing open. */
function paintAsk(ask) {
  const box = $(ASK_ID);
  if (!box) return;
  box.textContent = '';
  box.classList.toggle('hidden', !ask.length);
  if (!ask.length) return;
  const words = askWords(ask);
  box.append(glyph('⚠', 'pf-callout-glyph'), el('p', 'pf-callout-head', words.head), el('p', '', words.body));
  const actions = el('div', 'gap-actions');
  const anyway = el('button', 'class-action-btn', words.anyway);
  anyway.type = 'button';
  anyway.setAttribute('data-print-gaps-anyway', '');
  const leave = el('button', 'class-action-btn', words.leave);
  leave.type = 'button';
  leave.setAttribute('data-print-gaps-leave', '');
  const setUp = el('button', 'class-action-btn', words.setUp);
  setUp.type = 'button';
  setUp.setAttribute('aria-haspopup', 'dialog');
  if (ask.length === 1) setUp.setAttribute('data-folder-one', ask[0].id);
  else setUp.setAttribute('data-folders-setup', '');
  actions.append(anyway, leave, setUp);
  box.append(actions);
}

/*
  The step, for a class's key. `cls` is the class open on the tabs ({ name }), or null, which hides it.
  `pages` is the exported tab's page count, or null. → the step's state, or null.
*/
export function paintStudents(key, doc, classId, cls, pages) {
  const box = $(STEP_ID);
  const show = !!(key && cls);
  if (box) box.classList.toggle('hidden', !show);
  if (!show) return null;
  const step = studentsFor(key, doc, classId);

  const status = $(STATUS_ID);
  if (status) status.textContent = studentsStatusWords(step, cls.name);

  const counts = $(COUNTS_ID);
  if (counts) {
    counts.textContent = '';
    const count = pageCount(step.sheets, pages);
    counts.append(stat(step.sheets, step.sheets === 1 ? 'Cover sheet' : 'Cover sheets'));
    if (count && step.sheets) counts.append(stat(count.total, count.total === 1 ? 'Page' : 'Pages'));
  }
  const line = $(PAGES_ID);
  if (line) line.textContent = pagesWords(step, pages);

  const list = $(LIST_ID);
  if (list) {
    list.textContent = '';
    if (!step.rows.length) {
      /* LIST-05: never a list that collapses to nothing. A listitem, as the list's only child. */
      const empty = el('p', 'empty-state', 'No students on the ' + (cls.name || 'class') + ' roster to print for.');
      empty.setAttribute('role', 'listitem');
      list.append(empty);
    }
    for (const r of step.rows) list.append(studentRow(r));
  }
  paintAsk(step.ask);
  return step;
}

/* A toggle drawn again by a repaint, found by its attribute (never a selector built from the id), so focus
   goes back to the control that was tapped (A11Y-07). Else the step's line. */
export function focusStudentControl(attr, id) {
  const list = $(LIST_ID);
  const again = list && typeof list.querySelectorAll === 'function'
    ? Array.from(list.querySelectorAll('[' + attr + ']')).find((b) => b.getAttribute(attr) === id && !b.disabled)
    : null;
  const target = again || $(STATUS_ID);
  if (target && typeof target.focus === 'function') target.focus({ preventScroll: true });
}

/* After the question is answered its callout goes, with the button tapped: focus to the step's line. */
export function focusStudentsStatus() {
  const status = $(STATUS_ID);
  if (status && typeof status.focus === 'function') status.focus({ preventScroll: true });
}
