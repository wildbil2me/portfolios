/*
  The review (WO-4.7): a read scan's sections, as the teacher checks them before anything is filed.
  Nothing is filed without this screen (ROADMAP § The risk): it is where she sees, for every section, whose
  it is, what it will be called and what the app was unsure of, and confirms it.

  ── WHAT IS THE CORE'S AND WHAT IS THIS FILE'S ──

  Every decision is the core's, called in the order core/pdf/read-scan.js's header gives:
    splitPages()   core/logic/split.js       the boundary rule: a code starts a section (WO-4.3)
    labelBlanks()  core/logic/blank.js       a blank page labelled, never dropped (WO-4.4)
    classify()     core/logic/quarantine.js  ready, or unresolved with its reasons; the soft flags (WO-4.5)
    fileName()     core/logic/naming.js      the name each section will be filed under (this work order)
    tally()        core/logic/tally.js       the arithmetic: pages ready + pages unresolved = pages scanned
                                             (WO-4.6)
  This file hands them the year's data field by field (the roster snapshot is built here, as
  core-contract.md § 2a says the shell does), and turns what they answer into words, an order and rows.
  It decides nothing about a section and changes none of its pages.

  ── WRITES NOTHING ──

  It reads the open year's document and never writes it, the store or anything else: a split is a
  proposal (rubricPrint §6; core-contract.md § 3, "Review … Core writes to the block: Nothing"). There is
  no store here at all: the document is handed in. Nothing here sends anything anywhere either: it
  imports nothing from app/google/, auth.js or picker.js (tools/tests/file-review.test.mjs holds it).

  ── THE ORDER (the work order) ──

  Unresolved sections first, in page order, since each needs the teacher before anything can be filed;
  then the ready ones by class and name (class name, last name, first name, as a person reads them, with
  numbers in order: Block 2 before Block 10), page order breaking a tie.

  ── WHAT EACH SECTION SAYS ──

    the student     'Last, First'; 'Unknown student' for a code naming nobody in this year; for a section
                    with no code, what it is: 'Pages before the first cover' or 'Cover sheet not read'
    its line        the class, the assignment, the page range and count, and the blank pages, kept
    the file name   fileName()'s, with no suffix yet: the `(2)` for a student already filed is WO-4.11's
    its flags       one line each, a badge with a glyph and a word (CHIP-02) and a sentence:
                      firm   every reason the section is held, red ✕, and the sentence opens "Held:". A
                             section SHORTER than its print is one of these (suspicious_length)
                      soft   longer_than_norm and may_hold_missing, gold ⚠, opening "Not held:". A section
                             LONGER than the scan's norm is ready, with this flag to look at
    its pages       a strip of small thumbnails, each with its page number, a blank one labelled Blank
                    (WO-4.4). The thumbnails are canvases file.js made while the scan was read, handed in

  The class of a student is the class of the newest print job that printed them this assignment, else the
  first class whose roster they are on, else none. (Grouping a mixed scan by assignment and class is
  WO-4.9's; this is only the word on the row.)

  Names and every word are drawn as text (textContent), never markup; a name and a file name are cut with
  an ellipsis, the whole of each in its title (LIST-04). A section is keyed by its first page, a page
  number: no id or name goes in an attribute but the page (CLAUDE.md, WO-1.5).
*/

import { splitPages } from '../core/logic/split.js';
import { looksBlank, labelBlanks } from '../core/logic/blank.js';
import { classify } from '../core/logic/quarantine.js';
import { fileName } from '../core/logic/naming.js';
import { tally } from '../core/logic/tally.js';

const isArray = Array.isArray;
const text = (v) => (v === undefined || v === null ? '' : String(v));

/* ── the year's data, field by field ───────────────────────────────────────────────────────── */

/* The roster snapshot (core-contract.md § 2a), built field by field, never by spreading a record:
   every class's id, name as `label` and roster; every student, dropped ones included, with their id,
   names and folder. */
export function rosterSnapshot(doc) {
  const classes = doc && isArray(doc.classes) ? doc.classes : [];
  const students = doc && isArray(doc.students) ? doc.students : [];
  return {
    classes: classes.filter((c) => c && typeof c.id === 'string').map((c) => ({
      id: c.id, label: text(c.name), roster: isArray(c.roster) ? c.roster.filter((id) => typeof id === 'string') : [],
    })),
    students: students.filter((s) => s && typeof s.id === 'string').map((s) => ({
      id: s.id, first: text(s.first), last: text(s.last),
      folderId: typeof s.folderId === 'string' && s.folderId ? s.folderId : null,
    })),
  };
}

/* The year's assignments as the core takes them: [{ id, title }] (core-contract.md § 2b). */
export function assignmentsOf(doc) {
  const list = doc && isArray(doc.assignments) ? doc.assignments : [];
  return list.filter((a) => a && typeof a.id === 'string').map((a) => ({ id: a.id, title: text(a.title) }));
}

/* The block's prints and filings, or [] while the block is absent (data-model.md: absent until written). */
export function printsOf(doc) {
  const block = doc && doc.portfolios;
  return block && isArray(block.prints) ? block.prints : [];
}
export function filingsOf(doc) {
  const block = doc && doc.portfolios;
  return block && isArray(block.filings) ? block.filings : [];
}

/* ── the core, called in its order ─────────────────────────────────────────────────────────── */

/*
  What one page of a read scan is kept as, between the read and every repaint: what the split takes
  (its decoded text, null, or { seen: true }) and whether it looks blank (true, false, or null when it
  was not judged). From readScan()'s result for the page. The histogram itself is not kept.
*/
export function pageOf(result) {
  const entry = result && result.path === 'seen' ? { seen: true } : (result && typeof result.text === 'string' ? result.text : null);
  const blank = result && isArray(result.histogram) ? looksBlank(result.histogram) : null;
  return { entry, blank };
}

/* The sections of a scan, judged against the year as it is now: splitPages(), labelBlanks(), classify().
   `pages` is pageOf() of every page, in page order. Pure, and cheap: no page is rendered again, so the
   screen judges afresh on every paint, and a folder set meanwhile is seen at once. */
export function judgeScan(pages, doc) {
  const sections = splitPages(pages.map((p) => p.entry));
  const labelled = labelBlanks(sections, pages.map((p) => p.blank));
  return classify(labelled, rosterSnapshot(doc), assignmentsOf(doc), printsOf(doc));
}

/*
  The review of a scan, whole: its sections judged, its rows and the arithmetic (WO-4.6), from one call, so
  the sum is always the sum of the sections on the screen. Every paint goes through here (file.js
  paintFile()), and so will every change to a section (WO-4.8: a move, merge, split or assignment ends in a
  paint), so the arithmetic is recomputed after each one with no second path that could forget it.
  `scanned` is the scan's own page count (`pages.length`), handed to tally() so that a page lost at the end
  of the scan is caught too. tally() throws when the pages do not add up, which is a bug
  (core-contract.md § 4); it is caught here and handed back as `problem`, its words, for the screen to show
  in place of the review: a page gone missing is never drawn over.
  → { sections, rows, sum: { scanned, ready, unresolved } | null, problem: '' | words }
*/
export function reviewOf(pages, doc) {
  const sections = judgeScan(pages, doc);
  const rows = reviewRows(sections, doc);
  try {
    return { sections, rows, sum: tally(sections, pages.length), problem: '' };
  } catch (e) {
    return { sections, rows, sum: null, problem: String((e && e.message) || e) };
  }
}

/* ── words ─────────────────────────────────────────────────────────────────────────────────── */

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

export function rangeWords(from, to) {
  return from === to ? 'Page ' + from : 'Pages ' + from + '–' + to;
}

/* The class a section's student is shown under: the newest print of this assignment that printed them,
   else the first class whose roster has them, else ''. */
export function classNameFor(doc, studentId, assignmentId) {
  const classes = doc && isArray(doc.classes) ? doc.classes : [];
  const nameOf = (id) => { const c = classes.find((k) => k && k.id === id); return c ? text(c.name) : ''; };
  let best = null;
  let bestAt = -Infinity;
  for (const job of printsOf(doc)) {
    if (!job || job.assignmentId !== assignmentId || !isArray(job.copies)) continue;
    if (!job.copies.some((c) => c && c.studentId === studentId)) continue;
    const t = Date.parse(job.at);
    const at = Number.isNaN(t) ? -Infinity : t;
    if (best === null || at >= bestAt) { best = job; bestAt = at; }
  }
  if (best && nameOf(best.classId)) return nameOf(best.classId);
  const on = classes.find((c) => c && !c.archived && isArray(c.roster) && c.roster.includes(studentId))
    || classes.find((c) => c && isArray(c.roster) && c.roster.includes(studentId));
  return on ? text(on.name) : '';
}

const personName = (s) => [text(s.last).trim(), text(s.first).trim()].filter(Boolean).join(', ');

/* The firm flags: every reason a section is held. `s` is the section, `who` the student's name or ''. */
function reasonWords(reason, s, who) {
  const first = s.from;
  switch (reason) {
    case 'leading_pages':
      return { badge: 'No cover', text: 'Held: these pages come before the first cover sheet in the scan, so they are nobody’s yet.' };
    case 'unknown_format':
      return { badge: 'Newer code', text: 'Held: the code on page ' + first + ' is from a newer version of Portfolios, which this copy cannot read.' };
    case 'unreadable_payload':
      return { badge: 'Unreadable code', text: 'Held: the code on page ' + first + ' was found but is not a whole Portfolios code, so whose sheet it is cannot be told.' };
    case 'cover_unread':
      return { badge: 'Code not read', text: 'Held: page ' + first + ' looks like a cover sheet, but its code could not be read.' };
    case 'unknown_student':
      return { badge: 'Unknown student', text: 'Held: the code names the student id ' + (s.code ? s.code.studentId : '') + ', who is not in this year’s class lists.' };
    case 'unknown_assignment':
      return { badge: 'Unknown assignment', text: 'Held: the code names an assignment this year does not have.' };
    case 'duplicate_code':
      return { badge: 'Twice', text: 'Held: ' + (who || 'this student') + ' has more than one cover for this assignment in this scan. Neither is filed until you say which is which.' };
    case 'suspicious_length':
      return { badge: 'Short', text: 'Held: ' + plural(s.pages, 'page', 'pages') + ', fewer than the ' + s.printed + ' printed. A page may be missing, or the next cover sheet may not be this student’s.' };
    case 'no_folder':
      return { badge: 'No folder', text: 'Held: ' + (who || 'this student') + ' has no portfolio folder yet. Set it on the Roster screen before filing.' };
    default:
      return { badge: 'Held', text: 'Held: ' + reason + '.' };
  }
}

/* The soft flags: never a hold. */
function softWords(flag, s, names) {
  if (flag === 'longer_than_norm') {
    return { badge: 'Long', text: 'Not held: ' + plural(s.pages, 'page', 'pages') + ', more than the ' + s.norm + ' most sections have in this scan. Usually lined paper; look at the pages before you confirm.' };
  }
  if (flag === 'may_hold_missing') {
    return { badge: 'May hold another', text: 'Not held: long enough to hold the sheets of ' + names + ', printed this assignment and with no section of their own in this scan.' };
  }
  return { badge: 'Check', text: 'Not held: ' + flag + '.' };
}

/* A list of names as a sentence: 'A', 'A and B', 'A, B and C'. */
function nameList(names) {
  if (names.length <= 1) return names.join('');
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}

/* ── the rows ──────────────────────────────────────────────────────────────────────────────── */

/*
  One row per section, in the review's order (the header). `sections` is judgeScan()'s answer.
  → [{ key, from, to, pages, status, ready, title, line, file, flags: [{ firm, badge, text }], perPage,
       blanks, sort }]
*/
export function reviewRows(sections, doc) {
  const students = new Map(rosterSnapshot(doc).students.map((s) => [s.id, s]));
  const titles = new Map(assignmentsOf(doc).map((a) => [a.id, a.title]));

  const rows = sections.map((s) => {
    const student = s.code ? students.get(s.code.studentId) || null : null;
    const who = student ? personName(student) : '';
    const assignmentTitle = s.code && titles.has(s.code.assignmentId) ? titles.get(s.code.assignmentId) : '';
    const className = student ? classNameFor(doc, student.id, s.code.assignmentId) : '';

    let title;
    if (student) title = who || 'A student with no name';
    else if (s.code) title = 'Unknown student';
    else if (s.reason === 'leading_pages') title = 'Pages before the first cover';
    else title = 'Cover sheet not read';

    let blanks = 0;
    for (const p of s.perPage || []) blanks += p.blank ? 1 : 0;
    const line = [
      className,
      s.code ? (assignmentTitle || 'An assignment this year does not have') : '',
      rangeWords(s.from, s.to) + ' · ' + plural(s.pages, 'page', 'pages'),
      blanks ? plural(blanks, 'blank page', 'blank pages') + ', kept' : '',
    ].filter(Boolean).join(' · ');

    let file = null;
    if (student && assignmentTitle) {
      try { file = fileName(student, { title: assignmentTitle }, ''); } catch { file = null; }
    }

    const flags = s.reasons.map((r) => ({ firm: true, ...reasonWords(r, s, who) }));
    const missing = (s.swallowed || []).map((id) => (students.get(id) ? personName(students.get(id)) : id) || id);
    for (const f of s.flags) flags.push({ firm: false, ...softWords(f, s, nameList(missing)) });

    return {
      key: s.from, from: s.from, to: s.to, pages: s.pages, status: s.status, ready: s.status === 'ready',
      title, line, file, flags, blanks,
      perPage: (s.perPage || []).map((p) => ({ page: p.page, blank: !!p.blank })),
      sort: { className, last: student ? text(student.last) : '', first: student ? text(student.first) : '' },
    };
  });

  const collate = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  const held = rows.filter((r) => !r.ready);
  const ready = rows.filter((r) => r.ready).sort((a, b) => collate(a.sort.className, b.sort.className)
    || collate(a.sort.last, b.sort.last) || collate(a.sort.first, b.sort.first) || a.from - b.from);
  return held.concat(ready);
}

/*
  The review's counts. `sum` is tally()'s (WO-4.6): the PAGES, ready + unresolved = scanned, which the
  tiles and the sum line show, every figure in them a page. `ready` and `held` count SECTIONS, and are
  only ever said as sections, in words (reviewStatusWords()), so the two are never side by side as bare
  numbers to be confused. The shell counts no page itself: the sums are the core's.
  → { scanned, pagesReady, pagesUnresolved, ready, held, blanks }
*/
export function reviewCounts(rows, sum) {
  let ready = 0, held = 0, blanks = 0;
  for (const r of rows) { if (r.ready) ready++; else held++; blanks += r.blanks; }
  return { scanned: sum.scanned, pagesReady: sum.ready, pagesUnresolved: sum.unresolved, ready, held, blanks };
}

/* The arithmetic as the screen says it (WO-4.6): '64 pages ready + 6 unresolved = 70 scanned'. */
export function sumWords(counts) {
  return plural(counts.pagesReady, 'page', 'pages') + ' ready + ' + counts.pagesUnresolved + ' unresolved = '
    + counts.scanned + ' scanned';
}

/* What the screen says in place of the review when tally() threw: the pages do not add up. */
export function sumProblemWords(problem) {
  return 'This scan cannot be reviewed, because Portfolios lost count of its pages: ' + problem
    + ' Nothing from it can be confirmed or filed. Choose the PDF again; if this comes back, report it with these words.';
}

/* ── how many covers the scan should hold (readScan()'s `expected`) ───────────────────────── */

/*
  The covers printed and not yet filed for the assignment printed most recently: for the class open on the
  tabs, its newest print job's assignment and that class's copies of it; on All classes, the newest print
  in the year and every class's copies of that assignment. A student filed for it already is not
  expected again (data-model.md § Filings). → { expected, assignmentId, title } with expected 0 and no
  assignment when nothing has been printed. Only ever a number handed to readScan(): it decides when the
  deep pass runs (WO-4.2), never what a section is. Reads the document; writes nothing.
*/
export function expectedCovers(doc, classId) {
  const onClass = typeof classId === 'string' && classId !== '';
  const jobs = printsOf(doc).filter((j) => j && typeof j.assignmentId === 'string' && isArray(j.copies)
    && (!onClass || j.classId === classId));
  let newest = null;
  let newestAt = -Infinity;
  for (const j of jobs) {
    const t = Date.parse(j.at);
    const at = Number.isNaN(t) ? -Infinity : t;
    if (newest === null || at >= newestAt) { newest = j; newestAt = at; }
  }
  if (!newest) return { expected: 0, assignmentId: null, title: '' };
  const assignmentId = newest.assignmentId;
  const filed = new Set(filingsOf(doc).filter((f) => f && f.assignmentId === assignmentId).map((f) => f.studentId));
  const students = new Set();
  for (const j of jobs) {
    if (j.assignmentId !== assignmentId) continue;
    for (const c of j.copies) if (c && typeof c.studentId === 'string' && !filed.has(c.studentId)) students.add(c.studentId);
  }
  const title = (assignmentsOf(doc).find((a) => a.id === assignmentId) || { title: '' }).title;
  return { expected: students.size, assignmentId, title };
}

/* ── the screen ────────────────────────────────────────────────────────────────────────────── */

function el(tag, className, words) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (words != null) node.textContent = words;
  return node;
}

/* A glyph a screen reader skips (ICON-03), in its own span. */
function glyph(symbol) {
  const node = el('span', '', symbol);
  node.setAttribute('aria-hidden', 'true');
  return node;
}

function badge(tone, symbol, word) {
  const b = el('span', 'badge badge-' + tone);
  b.append(glyph(symbol), el('span', '', word));
  return b;
}

/* The strip of a section's pages: each its thumbnail (or an empty frame, while there is none) and its page
   number, a blank one labelled Blank. Every page is in it: nothing is left out for looking blank. */
function thumbStrip(row, thumbs) {
  const strip = el('div', 'review-thumbs');
  for (const p of row.perPage) {
    const cell = el('div', 'scan-thumb');
    const shown = thumbs && thumbs.get(p.page);
    const frame = shown || el('div', 'scan-thumb-img scan-thumb-none');
    frame.setAttribute('role', 'img');
    frame.setAttribute('aria-label', 'Page ' + p.page + (p.blank ? ', blank' : ''));
    const num = el('span', 'scan-thumb-num', String(p.page));
    num.setAttribute('aria-hidden', 'true');
    cell.append(frame, num);
    if (p.blank) {
      const b = el('span', 'badge badge-neutral', 'Blank');
      b.setAttribute('aria-hidden', 'true');
      cell.append(b);
    }
    strip.append(cell);
  }
  return strip;
}

/* One section's row (LIST-01, LIST-02): its words, its status badge, its Confirm toggle when it is ready,
   then the strip of its pages across the row's width. */
function sectionRow(row, confirmed, thumbs) {
  const on = row.ready && confirmed;
  const node = el('div', 'row review-row' + (on ? ' selected' : ''));
  node.setAttribute('role', 'listitem');

  const main = el('div', 'row-main');
  const name = el('div', 'row-name', row.title);
  name.title = row.title;
  main.append(name, el('div', 'row-sub', row.line));
  const fileWords = row.file ? 'File name: ' + row.file : 'No file name: nobody’s sheet yet.';
  const file = el('div', 'row-sub review-file', fileWords);
  file.title = fileWords;
  main.append(file);
  if (row.flags.length) {
    const list = el('ul', 'review-flags');
    for (const f of row.flags) {
      const item = el('li', 'review-flag');
      item.append(f.firm ? badge('bad', '✕', f.badge) : badge('warn', '⚠', f.badge), el('span', '', ' ' + f.text));
      list.append(item);
    }
    main.append(list);
  }
  node.append(main);

  node.append(row.ready ? badge('ok', '✓', 'Ready') : badge('bad', '✕', 'Held'));

  const actions = el('div', 'row-actions');
  if (row.ready) {
    const t = el('button', 'toggle-btn' + (on ? ' active' : ''), on ? '✓ Confirm' : 'Confirm');
    t.type = 'button';
    t.setAttribute('data-review-confirm', String(row.key));
    t.setAttribute('aria-pressed', on ? 'true' : 'false');
    /* The visible word first, then which section (WCAG 2.5.3). */
    t.setAttribute('aria-label', 'Confirm ' + row.title + ', ' + rangeWords(row.from, row.to).toLowerCase());
    actions.append(t);
  }
  node.append(actions);
  node.append(thumbStrip(row, thumbs));
  return node;
}

function stat(value, label) {
  const box = el('div', 'stat');
  box.append(el('div', 'stat-value', String(value)), el('div', 'stat-label', label));
  return box;
}

/*
  The review into its elements: the sum and the counts, the line over the list, Confirm all ready, and the rows.
  `ids` names the elements (file.js owns them); `confirmed` is the set of confirmed keys; `thumbs` the
  page → canvas map. → nothing; draws only.
*/
export function paintReview(ids, rows, counts, confirmed, thumbs) {
  const $ = (id) => document.getElementById(id);
  const sum = $(ids.sum);
  if (sum) sum.textContent = sumWords(counts);
  const stats = $(ids.stats);
  if (stats) {
    /* Every tile a count of pages, in the sum's order: ready + unresolved = scanned (WO-4.6). */
    const pages = (n, word) => (n === 1 ? 'Page ' : 'Pages ') + word;
    stats.textContent = '';
    stats.append(stat(counts.pagesReady, pages(counts.pagesReady, 'ready')),
      stat(counts.pagesUnresolved, pages(counts.pagesUnresolved, 'unresolved')),
      stat(counts.scanned, pages(counts.scanned, 'scanned')), stat(counts.blanks, 'Blank, kept'));
  }
  const ready = rows.filter((r) => r.ready);
  const done = ready.reduce((n, r) => n + (confirmed.has(r.key) ? 1 : 0), 0);
  const status = $(ids.status);
  if (status) status.textContent = reviewStatusWords(counts, done);
  const all = $(ids.all);
  if (all) {
    all.disabled = !ready.length || done === ready.length;
    all.textContent = 'Confirm all ready';
  }
  const list = $(ids.list);
  if (list) {
    list.textContent = '';
    if (!rows.length) {
      /* LIST-05: never a list that collapses to nothing. */
      const empty = el('p', 'empty-state', 'This scan has no pages, so there is nothing to review. Choose another PDF.');
      empty.setAttribute('role', 'listitem');
      list.append(empty);
    }
    for (const r of rows) list.append(sectionRow(r, confirmed.has(r.key), thumbs));
  }
}

/* The line over the list: what is held, what is ready and how many of those are confirmed. */
export function reviewStatusWords(counts, done) {
  const held = counts.held
    ? plural(counts.held, 'section is', 'sections are') + ' held, first below: each says why. '
    : 'Nothing is held. ';
  if (!counts.ready) return held + 'No section is ready to confirm.';
  return held + plural(counts.ready, 'section is', 'sections are') + ' ready; ' + done + ' of ' + counts.ready + ' confirmed.';
}
