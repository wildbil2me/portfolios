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
    suffixesFor()  core/logic/naming.js      its (2) or (3), from the record's filings and this scan (WO-4.11)
    tally()        core/logic/tally.js       the arithmetic: pages ready + pages unresolved = pages scanned
                                             (WO-4.6)
  This file hands them the year's data field by field (the roster snapshot is built here, as
  core-contract.md § 2a says the shell does), and turns what they answer into words, an order and rows.
  It decides nothing about a section and changes none of its pages: the review's changes (WO-4.8) are
  core/logic/review.js's, which file.js calls; judge() there is classify() with the review's own two holds,
  and assignmentFor() and missingFrom() say which assignment a held section files under and who is missing.

  ── WHAT A HELD ROW OFFERS (WO-4.8) ──

  Split… on any section of two pages or more (its pages after the first become New section from here);
  Assign… on a held one, which opens the students missing from the scan (printed this assignment, not
  filed, no section here) first, one button each, then a search of the year's students by name or id; and
  Exclude. A cover seen but not read has that panel open from the start, with its name block, cut out of
  the scan (core/pdf/name-crop.js), over the buttons, then Someone else… (the search) and Not a cover.
  A section held as a duplicate (two or more of one student and assignment in the scan) also offers Both
  are theirs (WO-4.14, review.js keepBoth()): the teacher says every copy is the student's, and each is
  then filed under its own number in page order, none and (2), or (3) and (4) after two filings. A kept
  row offers Hold again (holdBoth()), which puts them all back as they were; it is the way back until
  WO-4.13's undo.
  A student's button carries the section's first page and its place in the list it was drawn in, never
  the student's id or name in an attribute; file.js keeps the list.
  IN A MIXED SCAN (WO-4.15), a held section with no code of its own (leading pages, a cover seen but not
  read, pages split off) is not given the assignment of the section beside it, which at the boundary
  between two assignments is the wrong one: its panel asks which assignment first, the scan's own then
  the year's others, one pill each, none chosen, and lists and searches nothing until one is. It then says
  "These pages will be filed under <title>." before any student is picked, and the missing list and the
  search are that assignment's. The choice is the teacher's, held in the page (file.js), never written. A
  section with its own code, and every section of a scan of one assignment, is as WO-4.8 made it.

  ── AFTER FILING (WO-5.6) ──

  What filing did with a section is laid over its judgement by the core (core/logic/after-filing.js), in reviewOf(),
  so the rows and the sum still come from one call. A FILED row says ✓ Filed, and nothing changes it: its pages are in
  the folder, and is offered one thing, File again… (below). One that MAY BE FILED is held, says so, and offers
  nothing: sending it again could file it twice. A REFUSED one is held with Google's answer and stays changeable like any held row, with File again (that
  section alone, to the folder the student has now) and, when picking a folder could mend it, Pick this folder….
  Those two write, so unlike every other button here they are on edit-strip.js's WRITE_CONTROLS. While a filing
  runs or is paused every row's buttons are disabled: what was confirmed at the tap is what is being filed. Each row
  then says where it is (WO-5.8): ⏳ Waiting, ↻ Uploading, ✓ Filed, ✕ Held when Google refused it.

  ── THE SAME SCAN CHOSEN AGAIN (WO-5.8) ──

  reviewOf() is handed the scan's SHA-256, and what the record says of this scan's pages (core/logic/scan-record.js) is
  laid over the review with what this page's own filing left, on every paint. So a section filed by any run of the
  scan is locked from the first drawing, before anything can be confirmed; and since the record knows the pages that
  were filed and the review forgets a split, the SECTIONS ARE CUT TO FIT THE RECORD: a row says what is on record for
  its pages. A filing whose run has no scan on record (restored from Drive) locks nothing, and its row says that it
  may be this scan (unmatchedFiling()).
  File again… is the deliberate way to a second file. It opens a panel on that one row, which says the name the file
  will get and that the first stays, and only the button in it sends: the student sees what lands, and nothing here
  takes it back. One panel is open at a time, and there is no such button for more than one row.

  ── WRITES NOTHING ──

  It reads the open year's document and never writes it, the store or anything else: a split is a
  proposal (rubricPrint §6; core-contract.md § 3, "Review … Core writes to the block: Nothing"). There is
  no store here at all: the document is handed in. Nothing here sends anything anywhere either: it
  imports nothing from app/google/, auth.js or picker.js (tools/tests/file-review.test.mjs holds it).

  ── THE ORDER (the work order) ──

  Unresolved sections first, in page order, since each needs the teacher before anything can be filed;
  then the ready ones by assignment, class and name (assignment title, class name, last name, first name,
  as a person reads them, with numbers in order: Block 2 before Block 10), page order breaking a tie. In a
  scan of one assignment that is the WO-4.7 order, class and name.

  ── A MIXED SCAN (WO-4.9) ──

  The code carries the assignment and the student, not the class (DESIGN.md § QR payload), so one scan can
  hold make-ups from three classes and two assignments. When the READY sections fall in more than one
  assignment-and-class, the list is drawn in groups (reviewGroups()): the held sections first, under a
  Held heading, as before; then one group per assignment, its title over it, and inside it one group per
  class, its name over it. Each heading carries its counts, sections and pages, and the pages under the
  headings add up to the sum line: the Held heading's pages are its unresolved pages, the assignments'
  are its ready pages. The groups are drawn from the rows on every paint, so a section a split, an assign
  or a keep-both changes (WO-4.8, WO-4.14) is drawn in the group it now belongs to. A held section stays
  in the held group until it is ready, because it needs the teacher first and may not be anyone's yet.
  When the ready sections are all of one assignment and one class, nothing changes: no heading, the list
  as WO-4.7 drew it.
  The Long flag's norm is the core's, per assignment (quarantine.js); in a scan of more than one
  assignment its words say so ("most sections of this assignment").

  ── A LONG SECTION IS CONFIRMED BY ITSELF (WO-4.16) ──

  A cover the reader neither read nor saw joins its pages to the section before it, which stays ready with a ⚠ Long
  flag, and the page sum still balances. From length alone that looks like added lined paper, so it is never a hold
  (quarantine.js § LENGTH). But a sweep must not take it: Confirm all ready ticks every ready section the core did not
  flag longer_than_norm (`long` on the row, from the flag, never from its words), and the line over the list says how
  many are left and what to do (longLeftWords()). Its own Confirm ticks it, in one tap.
  The same for one Google refused (WO-5.12): File all N refused sections again leaves it out if it is long now (inAgain(),
  the one rule for what is sent and for the number on the button), however it was confirmed the first time, since a refusal
  clears the tick. longRefusedWords() says how many wait for their own File again, which sends it in one tap.

  ── WHAT EACH SECTION SAYS ──

    the student     'Last, First'; 'Unknown student' for a code naming nobody in this year; for a section
                    with no code, what it is: 'Pages before the first cover', 'Cover found, code
                    unreadable' (a cover seen but not read, WO-4.12), 'Cover sheet not read' (a code
                    found and not a whole one), and, after the teacher's changes (WO-4.8), 'Pages split
                    off, not assigned yet' and 'Excluded pages'
    its line        the class, the assignment, the page range and count, and the blank pages, kept
    the file name   fileName()'s, with the suffix naming.js suffixesFor() gives it (WO-4.11): `(2)` for a
                    student filed once for this assignment, counted from the record only, never from
                    Drive; and the second of two sections for one student and assignment in this scan
                    numbered after the first, IF the first is filed too (WO-5.5). Under it, why: "Already
                    filed once: this will be (2)". Once filed, the name its file got
    its flags       one line each, a badge with a glyph and a word (CHIP-02) and a sentence:
                      firm   every reason the section is held, red ✕, and the sentence opens "Held:". A
                             section SHORTER than its print is one of these (suspicious_length)
                      soft   longer_than_norm and may_hold_missing, gold ⚠, opening "Not held:". A section
                             LONGER than the scan's norm is ready, with this flag to look at, and Confirm all
                             ready leaves it out (WO-4.16, above)
    its pages       a strip of small thumbnails, each with its page number, a blank one labelled Blank
                    (WO-4.4). The thumbnails are canvases file.js made while the scan was read, handed in

  The class of a student is the class of the newest print job that printed them this assignment, else the
  first class whose roster they are on, else none (classNameFor()). It is both the word on the row and
  the class group a ready row is drawn in, so a student in two classes is grouped under the class that
  printed them this assignment.

  Names and every word are drawn as text (textContent), never markup; a name and a file name are cut with
  an ellipsis, the whole of each in its title (LIST-04). A section is keyed by its first page, a page
  number: no id or name goes in an attribute but the page (CLAUDE.md, WO-1.5).
*/

import { splitPages } from '../core/logic/split.js';
import { looksBlank, labelBlanks } from '../core/logic/blank.js';
import { judge, assignmentFor, assignmentsIn, missingFrom } from '../core/logic/review.js';
import { fileName, suffixFor, suffixesFor } from '../core/logic/naming.js';
import { afterFiling, mayFileAgain, mayFileTwice, folderMayHelp, TOO_FAST } from '../core/logic/after-filing.js';
import { openUploads, recordedAs } from '../core/logic/run-record.js';
import { placesOf, fitToRecord, outcomesOnRecord, unmatchedFiling } from '../core/logic/scan-record.js';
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

/* The scan's sections as read: splitPages() and labelBlanks(). `pages` is pageOf() of every page, in page
   order. The review's changes (WO-4.8) start from these and are kept in their place (file.js). */
export function splitScan(pages) {
  return labelBlanks(splitPages(pages.map((p) => p.entry)), pages.map((p) => p.blank));
}

/* The sections of a scan, judged against the year as it is now: the sections as read (splitScan()), or as
   the teacher has changed them (`split`, WO-4.8), put through review.js judge(), which is quarantine.js
   classify() with the review's own two holds (split off, excluded). Pure, and cheap: no page is rendered
   again, so the screen judges afresh on every paint, and a folder set meanwhile is seen at once. */
export function judgeScan(pages, doc, split = null) {
  return judge(split || splitScan(pages), rosterSnapshot(doc), assignmentsOf(doc), printsOf(doc));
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
  `split` is the sections as the teacher has changed them (WO-4.8), or null for the sections as read.
  `ownRuns` is the ids of the runs that filed THIS scan (WO-5.4) and `goingRun` the one filing it now, or '': a
  section one of them has filed, or is sending, shows the name its FILE got, read from the record (WO-5.5),
  so a row never contradicts the folder.
  `outcomes` is what filing left on this scan's sections (WO-5.6), a Map by first page of after-filing.js
  outcomeOf()'s, or null. `sha256` is the scan's (WO-5.8), or '' when it is not known: what the record says of the scan
  comes first, and `split` is then the sections cut to fit it. The run going on now has uploads of its own in `open`,
  which are on their way and not in doubt, so those are left out: the ones in doubt are in `outcomes`.
  → { split, sections, rows, sum: { scanned, ready, unresolved } | null, problem: '' | words }
     `split` the sections judged, unjudged (what review.js's changes take); `sections` judged
*/
export function reviewOf(pages, doc, split = null, ownRuns = null, goingRun = '', outcomes = null, sha256 = '') {
  const places = placesOf(doc && doc.portfolios, sha256, (runId) => runId === goingRun);
  const base = fitToRecord(split || splitScan(pages), places);
  const laid = places.length ? outcomesOnRecord(base, places, outcomes || undefined) : outcomes;
  const sections = afterFiling(judgeScan(pages, doc, base), laid, rosterSnapshot(doc));
  const rows = reviewRows(sections, doc, ownRuns, goingRun);
  try {
    return { split: base, sections, rows, sum: tally(sections, pages.length), problem: '' };
  } catch (e) {
    return { split: base, sections, rows, sum: null, problem: String((e && e.message) || e) };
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

/* The name as a sentence says it: 'Joy Adeyemi'. */
const spokenName = (s) => [text(s.first).trim(), text(s.last).trim()].filter(Boolean).join(' ');

/* Google's answer to a refused upload, for whoever has to look it up: '403 insufficientFilePermissions'. */
const answerWords = (o) => (o.googleStatus ? ' (Google’s answer: ' + o.googleStatus + (o.googleReason ? ' ' + o.googleReason : '') + ')' : '');

/*
  Why a section was refused (WO-5.6), in one or two sentences, for its row and for the result under the button. `o` is
  after-filing.js outcomeOf()'s, or file-job.js's answer, which has the same fields; `person` 'Joy Adeyemi', or ''. It
  says what Google said and what can be done, and guesses no cause it was not told.
*/
export function refusedWords(o, person) {
  const whose = person ? person + '’s' : 'the student’s';
  const Whose = whose.charAt(0).toUpperCase() + whose.slice(1);
  if (o.why === 'pdf_failed') return Whose + ' pages could not be copied into a PDF, so nothing was sent.';
  const answer = answerWords(o);
  if (o.googleReason === 'storageQuotaExceeded') {
    return 'Google did not take ' + whose + ' file: it says this account’s storage is full' + answer + '. Free up space, then file it again.';
  }
  if (o.googleStatus === 429 || TOO_FAST.includes(o.googleReason)) {
    return 'Google did not take ' + whose + ' file: it says too much is being sent just now' + answer + '. Wait a while, then file it again.';
  }
  if (folderMayHelp({ kind: 'refused', ...o })) {
    return Whose + ' folder refused the file' + answer + '. ' + (o.googleStatus === 404
      ? 'It may have been deleted, or this Google account may not be able to open it.'
      : 'This Google account may not be able to add files to it.');
  }
  return 'Google did not take ' + whose + ' file' + answer + '. Nothing was put in the folder.';
}

const personName = (s) => [text(s.last).trim(), text(s.first).trim()].filter(Boolean).join(', ');

/* The firm flags: every reason a section is held. `s` is the section, `who` the student's name or ''. */
function reasonWords(reason, s, who, person) {
  const first = s.from;
  switch (reason) {
    case 'upload_refused':
    case 'pdf_failed':
      return { badge: 'Refused', text: 'Held: ' + refusedWords(s.outcome, person) };
    case 'may_be_filed':
      return { badge: 'May be filed', text: 'Held: ' + (s.outcome.googleStatus ? 'this file was sent, and Google failed while taking it (' + s.outcome.googleStatus + ')'
        : s.outcome.why ? 'this file was sent, and Google gave no answer' : 'an upload of these pages was started, and the record does not say how it ended')
        + ', so it may or may not be in ' + (person ? person + '’s' : 'the') + ' folder. It is not sent again until Check against Drive, at the foot of this screen, has found out.' };
    case 'leading_pages':
      return { badge: 'No cover', text: 'Held: these pages come before the first cover sheet in the scan, so they are nobody’s yet.' };
    case 'unknown_format':
      return { badge: 'Newer code', text: 'Held: the code on page ' + first + ' is from a newer version of Portfolios, which this copy cannot read.' };
    case 'unreadable_payload':
      return { badge: 'Unreadable code', text: 'Held: the code on page ' + first + ' was found but is not a whole Portfolios code, so whose sheet it is cannot be told.' };
    case 'cover_unread':
      return { badge: 'Code not read', text: 'Held: page ' + first + ' looks like a cover sheet, but its code could not be read. Its name is shown below: say whose it is, or that it is not a cover.' };
    case 'split_off':
      return { badge: 'Not assigned', text: 'Held: you split these pages off. Assign them to a student, or exclude them.' };
    case 'excluded':
      return { badge: 'Excluded', text: 'Held: you excluded these pages. They are counted as unresolved and never filed. Assign them to a student to bring them back.' };
    case 'unknown_student':
      return { badge: 'Unknown student', text: 'Held: the code names the student id ' + (s.code ? s.code.studentId : '') + ', who is not in this year’s class lists.' };
    case 'unknown_assignment':
      return { badge: 'Unknown assignment', text: 'Held: the code names an assignment this year does not have.' };
    case 'duplicate_code':
      return { badge: 'Twice', text: 'Held: ' + (who || 'this student') + ' has more than one cover for this assignment in this scan. Say which is theirs: Exclude a copy that is not, Assign… it to the student it belongs to, or, if every copy is theirs, Both are theirs.' };
    case 'suspicious_length':
      return { badge: 'Short', text: 'Held: ' + plural(s.pages, 'page', 'pages') + ', fewer than the ' + s.printed + ' printed. A page may be missing, or the next cover sheet may not be this student’s.' };
    case 'no_folder':
      return { badge: 'No folder', text: 'Held: ' + (who || 'this student') + ' has no portfolio folder yet. Set it on the Roster screen before filing.' };
    default:
      return { badge: 'Held', text: 'Held: ' + reason + '.' };
  }
}

/* The soft flags: never a hold. A refused section's button is File again, so its Long flag says that one (WO-5.12). */
function softWords(flag, s, names, mixed) {
  if (flag === 'longer_than_norm') {
    /* The norm is the section's own assignment's (quarantine.js): said so when the scan holds more than one. */
    return { badge: 'Long', text: 'Not held: ' + plural(s.pages, 'page', 'pages') + ', more than the ' + s.norm + ' most sections' + (mixed ? ' of this assignment' : '') + ' have in this scan. Usually lined paper; look at the pages before you '
      + (s.outcome && s.outcome.kind === 'refused' ? 'file it again. Filing the refused sections all at once leaves this one out.' : 'confirm. Confirm all ready leaves this one out.') };
  }
  if (flag === 'may_hold_missing') {
    return { badge: 'May hold another', text: 'Not held: long enough to hold the sheets of ' + names + ', printed this assignment and with no section of their own in this scan.' };
  }
  return { badge: 'Check', text: 'Not held: ' + flag + '.' };
}

/* How many times, as a person says it: once, twice, 3 times. */
const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times');

/*
  Why a file name carries a suffix (WO-4.11), from suffixesFor()'s { filed, unsure, used?, before, suffix }: '' when it
  carries none. The record's filings first, then its uploads that may have landed (WO-5.5), then the sections
  of the same student and assignment earlier in this scan. Those are not filed yet, so with one the number
  is said with an `if`: the file is numbered without it when it is not filed (file-job.js).
    filed 1            'Already filed once: this will be (2)'
    unsure 1           'An earlier upload of theirs may be in the folder: this will be (2)'
    used 3             'Already filed twice, and a (3) is used already: this will be (4)' (WO-5.7, naming.js)
    before 1           'Another section of theirs for this assignment comes earlier in this scan: this will be (2) if that one is filed too'
    filed 1, before 1  'Already filed once, and another section of theirs … earlier in this scan: this will be (3) if …'
*/
export function suffixWords(n) {
  if (!n || !n.suffix) return '';
  const why = [];
  if (n.filed) why.push('already filed ' + times(n.filed));
  if (n.unsure) why.push(n.unsure === 1 ? 'an earlier upload of theirs may be in the folder' : n.unsure + ' earlier uploads of theirs may be in the folder');
  if (n.used) why.push('a (' + n.used + ') is used already');
  if (n.before) why.push(n.before === 1 ? 'another section of theirs for this assignment comes earlier in this scan'
    : n.before + ' other sections of theirs for this assignment come earlier in this scan');
  const all = why.join(', and ');
  return all.charAt(0).toUpperCase() + all.slice(1) + ': this will be ' + n.suffix
    + (n.before ? ' if ' + (n.before === 1 ? 'that one is' : 'those are') + ' filed too' : '');
}

/* The same line for a section this scan's own filing has named already, from run-record.js recordedAs(). With `o`, what
   the record says of its pages (WO-5.8): the file's pages when they are not exactly these, and its other files. */
export function recordedWords(as, o = null) {
  if (!as.landed) return 'Sent under this name, and not recorded as filed yet';
  return 'Filed under this name' + (o && o.part ? ', in a file of ' + rangeWords(...o.part).toLowerCase() : '')
    + (o && o.also ? '. Also filed from these pages: ' + o.also.join('; ') : '');
}

/* What a filed section says besides (WO-5.8): a second file of it in doubt, or refused. */
function filedFlags(o, person) {
  const out = [];
  if (o.doubt) {
    out.push({ firm: false, badge: 'Second file?', text: 'These pages are filed. A second file of them was sent too, and may or may not be in the folder. Check against Drive, at the foot of this screen, finds out.' });
  }
  if (o.refusal) out.push({ firm: false, badge: 'Not filed again', text: refusedWords(o.refusal, person) + ' The file already there is as it was.' });
  return out;
}
/* A file from a run with no scan on record, of the same student, assignment and pages: maybe this scan, maybe not. */
const unmatchedWords = (f) => ({ firm: false, badge: 'Filed before?', text: 'Not held: “' + f.name + '” is on record from these page numbers of a scan Portfolios has no details of, so it cannot tell whether it was this one. If it was, leave this section unconfirmed, or its pages are filed a second time.' });

/* A section whose pages are in the folder, or may be: not to be changed or sent again (WO-5.6). */
const isLocked = (s) => !!(s.outcome && s.outcome.kind !== 'refused');

/* A list of names as a sentence: 'A', 'A and B', 'A, B and C'. */
function nameList(names) {
  if (names.length <= 1) return names.join('');
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}

/* ── the rows ──────────────────────────────────────────────────────────────────────────────── */

/*
  One row per section, in the review's order (the header). `sections` is judgeScan()'s answer, `ownRuns` and
  `goingRun` reviewOf()'s.
  → [{ key, from, to, pages, status, ready, title, line, file, fileWhy, flags: [{ firm, badge, text }], long,
       perPage, blanks, group, sort, filed, locked, person, fileAgain, pickFolder, twice }]
     long     the core flagged it longer_than_norm: Confirm all ready leaves it out (WO-4.16), and so does File all N
              refused sections again (WO-5.12)
     filed    in the folder already (WO-5.6); locked  filed, or may be: nothing on the row can be changed
     fileAgain, pickFolder   what a refused row offers
     twice    what a filed row's File again… would make (WO-5.8): { file, suffix }, the name a second file of these
              pages would get now, or null when it is not offered
     fileWhy  why the file name carries a suffix (suffixWords()), that the file has it (recordedWords()), or ''
     group    the assignment and class the row is grouped under in a mixed scan (WO-4.9):
              { assignmentId, assignment, className }, the assignment's id and title and the class's
              name ('' for none), or null for a section with no code
*/
export function reviewRows(sections, doc, ownRuns = null, goingRun = '') {
  const students = new Map(rosterSnapshot(doc).students.map((s) => [s.id, s]));
  const titles = new Map(assignmentsOf(doc).map((a) => [a.id, a.title]));
  /* The suffixes, in page order, from the record and this scan (WO-4.11, WO-5.5): computed before the
     rows are sorted, so "earlier in this scan" means earlier in the stack. */
  const block = doc && doc.portfolios;
  const named = new Map(sections.map((s) => [s, recordedAs(block, s, ownRuns, goingRun)]));
  const numbers = suffixesFor(filingsOf(doc), sections, { unsure: openUploads(block), recorded: (s) => named.get(s) !== null || !!(s.outcome && s.outcome.recorded) });
  /* More than one assignment among the coded sections: the Long flag says its norm is the assignment's. */
  const mixed = new Set(sections.filter((s) => s.code).map((s) => s.code.assignmentId)).size > 1;

  const rows = sections.map((s, index) => {
    const student = s.code ? students.get(s.code.studentId) || null : null;
    const who = student ? personName(student) : '';
    const assignmentTitle = s.code && titles.has(s.code.assignmentId) ? titles.get(s.code.assignmentId) : '';
    const className = student ? classNameFor(doc, student.id, s.code.assignmentId) : '';
    const excluded = s.excluded === true;
    const locked = isLocked(s);
    /* What the section is when nobody's code is on it. An excluded one is named for whose it was, or
       for what it was before it was excluded, so the row still says which pages these are. */
    const kind = excluded ? (s.code ? '' : 'excluded') : s.reason;

    let title;
    if (student) title = who || 'A student with no name';
    else if (s.code) title = 'Unknown student';
    else if (kind === 'leading_pages') title = 'Pages before the first cover';
    else if (kind === 'cover_unread') title = 'Cover found, code unreadable';
    else if (kind === 'split_off') title = 'Pages split off, not assigned yet';
    else if (kind === 'excluded') title = 'Excluded pages';
    else title = 'Cover sheet not read';

    let blanks = 0;
    for (const p of s.perPage || []) blanks += p.blank ? 1 : 0;
    const line = [
      className,
      s.code ? (assignmentTitle || 'An assignment this year does not have') : '',
      rangeWords(s.from, s.to) + ' · ' + plural(s.pages, 'page', 'pages'),
      blanks ? plural(blanks, 'blank page', 'blank pages') + ', kept' : '',
      s.assigned === true ? 'assigned by you' : '',
      s.keptBoth === true ? 'every copy kept by you' : '',
    ].filter(Boolean).join(' · ');

    let file = null;
    let fileWhy = '';
    if (student && assignmentTitle && !excluded) {
      const n = numbers[index];
      /* One that is filed, or may be, keeps the name it was sent under, whatever the record holds by now. */
      const sent = locked && s.outcome.name ? { name: s.outcome.name, landed: s.outcome.kind === 'filed' } : null;
      const as = (locked && s.outcome.recorded && sent) || named.get(s) || sent;
      try { file = as ? as.name : fileName(student, { title: assignmentTitle }, n ? n.suffix : ''); } catch { file = null; }
      if (file) fileWhy = as ? recordedWords(as, s.outcome) : suffixWords(n);
    }
    /* The name a second file would get: the upload's own number, from the record as it is (file-job.js). */
    let twice = null;
    if (mayFileTwice(s) && student && assignmentTitle) {
      const suffix = suffixFor(filingsOf(doc), student.id, s.code.assignmentId, openUploads(block));
      try { twice = { file: fileName(student, { title: assignmentTitle }, suffix), suffix }; } catch { twice = null; }
    }

    const flags = s.reasons.map((r) => ({ firm: true, ...reasonWords(r, s, who, student ? spokenName(student) : '') }));
    const missing = (s.swallowed || []).map((id) => (students.get(id) ? personName(students.get(id)) : id) || id);
    for (const f of s.flags) flags.push({ firm: false, ...softWords(f, s, nameList(missing), mixed) });
    if (s.outcome && s.outcome.kind === 'filed') flags.push(...filedFlags(s.outcome, student ? spokenName(student) : ''));
    const before = locked || excluded ? null : unmatchedFiling(block, s);
    if (before) flags.push(unmatchedWords(before));

    return {
      key: s.from, from: s.from, to: s.to, pages: s.pages, status: s.status, ready: s.status === 'ready',
      title, line, file, fileWhy, flags, blanks, long: s.flags.includes('longer_than_norm'),
      /* WO-4.8: where it is in page order, and what can be done to it. */
      index, excluded, assigned: s.assigned === true,
      /* WO-4.14: held as one of a duplicate pair (Both are theirs), or kept as theirs by the teacher (Hold again). */
      duplicate: !excluded && s.reasons.includes('duplicate_code'), keptBoth: s.keptBoth === true,
      coverUnread: !excluded && s.reason === 'cover_unread',
      filed: !!(s.outcome && s.outcome.kind === 'filed'), locked, person: student ? spokenName(student) : '',
      fileAgain: mayFileAgain(s), pickFolder: mayFileAgain(s) && folderMayHelp(s.outcome), twice,
      /* A cover's pages cannot join a section already filed (WO-5.6). */
      beforeFiled: index > 0 && isLocked(sections[index - 1]),
      before: index > 0 && !isLocked(sections[index - 1]) ? { from: sections[index - 1].from, to: sections[index - 1].to } : null,
      perPage: (s.perPage || []).map((p) => ({ page: p.page, blank: !!p.blank })),
      group: s.code ? { assignmentId: s.code.assignmentId, assignment: assignmentTitle, className } : null,
      sort: { assignment: assignmentTitle, className, last: student ? text(student.last) : '', first: student ? text(student.first) : '' },
    };
  });

  const collate = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  const held = rows.filter((r) => !r.ready);
  const ready = rows.filter((r) => r.ready).sort((a, b) => collate(a.sort.assignment, b.sort.assignment)
    || collate(a.group ? a.group.assignmentId : '', b.group ? b.group.assignmentId : '') || collate(a.sort.className, b.sort.className)
    || collate(a.sort.last, b.sort.last) || collate(a.sort.first, b.sort.first) || a.from - b.from);
  return held.concat(ready);
}

/*
  The rows in groups, for a mixed scan (WO-4.9): null when the ready rows are all of one assignment and one
  class (or there are none), and the list is drawn as it always was. Otherwise
    → { held: { rows, sections, pages }, assignments: [{ assignmentId, title, sections, pages,
          classes: [{ className, sections, pages, rows }] }] }
  in reviewRows()'s order, which is already assignment, then class. `sections` and `pages` count the rows
  under each heading; every page of a row is counted once, so the held pages are tally()'s unresolved and
  the assignments' pages add up to its ready (tools/tests/file-review.test.mjs holds both). A ready row
  always has a code (a section with none is held), so every one has a group.
*/
export function reviewGroups(rows) {
  const ready = rows.filter((r) => r.ready && r.group);
  const keyOf = (r) => JSON.stringify([r.group.assignmentId, r.group.className]);
  if (new Set(ready.map(keyOf)).size <= 1) return null;
  const held = rows.filter((r) => !ready.includes(r));
  const assignments = [];
  for (const r of ready) {
    let a = assignments[assignments.length - 1];
    if (!a || a.assignmentId !== r.group.assignmentId) {
      a = { assignmentId: r.group.assignmentId, title: r.group.assignment, sections: 0, pages: 0, classes: [] };
      assignments.push(a);
    }
    let c = a.classes[a.classes.length - 1];
    if (!c || c.className !== r.group.className) {
      c = { className: r.group.className, sections: 0, pages: 0, rows: [] };
      a.classes.push(c);
    }
    c.rows.push(r); c.sections++; c.pages += r.pages; a.sections++; a.pages += r.pages;
  }
  return { held: { rows: held, sections: held.length, pages: held.reduce((n, r) => n + r.pages, 0) }, assignments };
}

/* A group's counts as its heading says them: '4 sections · 8 pages', with `tail` after the pages when given
   ('ready', 'unresolved'), the sum line's own words. */
export function groupCountWords(g, tail = '') {
  return plural(g.sections, 'section', 'sections') + ' · ' + plural(g.pages, 'page', 'pages') + (tail ? ' ' + tail : '');
}

/* What a group's heading is called: the assignment's title or the class's name, and words for neither. */
export const groupTitle = (title, none) => (text(title).trim() ? text(title) : none);

/* ── whose is it? the choices for a held section (WO-4.8) ──────────────────────────────────── */

/* How many students a search shows at most: enough for a shared first name in a year, few enough to scan. */
export const SEARCH_LIMIT = 8;

/* A name or a query as it is compared: no accents, no case. 'Nguyễn' is found by 'nguyen'. */
const fold = (v) => text(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/* A student as a button: the name, and under it the class and the id, so two students who share a name can
   be told apart, as the name block on the cover tells them apart. */
function choiceOf(doc, student, assignmentId) {
  return {
    id: student.id,
    who: personName(student) || 'A student with no name',
    line: [classNameFor(doc, student.id, assignmentId), student.id].filter(Boolean).join(' · '),
  };
}
const byName = (a, b) => a.who.localeCompare(b.who, undefined, { numeric: true, sensitivity: 'base' });

/* The year's students (dropped ones included: a late sheet still resolves) whose name or id has every word
   of `query` in it, by name, at most SEARCH_LIMIT. → { list, more } — `more` when some were left out. An
   empty query finds nobody. */
export function searchStudents(doc, query, assignmentId) {
  const words = fold(query).split(/[\s,]+/).filter(Boolean);
  if (!words.length) return { list: [], more: false };
  const found = rosterSnapshot(doc).students.filter((s) => {
    const hay = fold(s.first + ' ' + s.last + ' ' + s.id);
    return words.every((w) => hay.includes(w));
  }).map((s) => choiceOf(doc, s, assignmentId)).sort(byName);
  return { list: found.slice(0, SEARCH_LIMIT), more: found.length > SEARCH_LIMIT };
}

/*
  What a held section can be assigned to, for the panel under its row. `split` is reviewOf()'s (the
  sections as the teacher has them, unjudged), `index` the section's place in it, `query` what is typed in
  the search, `fallback` the assignment the scan was read against (file-review.js expectedCovers()), used
  only when no cover in the scan was read. The decisions are the core's (review.js): which assignment
  (assignmentFor()) and who is missing (missingFrom()).
  A MIXED SCAN (WO-4.15): when the sections' codes name two or more assignments (review.js
  assignmentsIn()), a section with no code of its own is not given its neighbour's assignment: the panel
  asks (`ask`), and the assignment is `chosen`, the one the teacher picked for this section (file.js keeps
  it, in the page), or none yet, when there is nothing to list and nothing to search. A section with its
  own code keeps it, and a scan of one assignment is as WO-4.8 made it, `chosen` unread.
  → { assignmentId, title, missing: [{ id, who, line }], found: { list, more }, ask, options }
     missing  the students printed this assignment, not filed for it and with no section in this scan, by
              name: shown first, one button each (WO-4.8). Only students in the year's roster
     found    searchStudents()'s, for the query
     ask      true when the panel asks which assignment (WO-4.15)
     options  when it asks, the assignments it offers: [{ id, title, inScan }], the scan's own first, in
              page order, then the year's others in the year's order; [] when it does not ask. Only the
              year's assignments: a code naming one the year does not have offers nothing to file under
*/
export function assignChoices(split, index, doc, query, fallback, chosen = null) {
  const year = assignmentsOf(doc);
  const own = split[index] && split[index].code ? split[index].code.assignmentId : null;
  const here = assignmentsIn(split);
  const ask = !own && here.length > 1;
  const options = ask ? here.filter((id) => year.some((a) => a.id === id)).map((id) => ({ id, title: year.find((a) => a.id === id).title, inScan: true }))
    .concat(year.filter((a) => !here.includes(a.id)).map((a) => ({ id: a.id, title: a.title, inScan: false }))) : [];
  const assignmentId = ask ? (options.some((o) => o.id === chosen) ? chosen : null)
    : assignmentFor(split, index) || (typeof fallback === 'string' && fallback ? fallback : null);
  const title = assignmentId ? (year.find((a) => a.id === assignmentId) || { title: '' }).title : '';
  if (!assignmentId) return { assignmentId: null, title: '', missing: [], found: { list: [], more: false }, ask, options };
  const students = new Map(rosterSnapshot(doc).students.map((s) => [s.id, s]));
  const missing = missingFrom(split, printsOf(doc), filingsOf(doc), assignmentId)
    .filter((id) => students.has(id)).map((id) => choiceOf(doc, students.get(id), assignmentId)).sort(byName);
  return { assignmentId, title, missing, found: searchStudents(doc, query, assignmentId), ask, options };
}

/*
  The review's counts. `sum` is tally()'s (WO-4.6): the PAGES, ready + unresolved = scanned, which the
  tiles and the sum line show, every figure in them a page. `ready` and `held` count SECTIONS, and are
  only ever said as sections, in words (reviewStatusWords()), so the two are never side by side as bare
  numbers to be confused. The shell counts no page itself: the sums are the core's. `filed` counts the sections
  filed from this scan (WO-5.6), which are not in `ready`, since nothing is left to confirm; their pages are in
  `pagesReady`.
  → { scanned, pagesReady, pagesUnresolved, ready, held, filed, blanks }
*/
export function reviewCounts(rows, sum) {
  let ready = 0, held = 0, filed = 0, blanks = 0;
  for (const r of rows) { if (r.filed) filed++; else if (r.ready) ready++; else held++; blanks += r.blanks; }
  return { scanned: sum.scanned, pagesReady: sum.ready, pagesUnresolved: sum.unresolved, ready, held, filed, blanks };
}

/* What Confirm all ready ticks (WO-4.16): a ready section, not filed yet, that is not long. */
export const inSweep = (r) => r.ready && !r.filed && !r.long;

/* How many long sections are ready and still wait for their own Confirm. A held one, or one filed, does not. */
export const longLeft = (rows, confirmed) => rows.filter((r) => r.ready && !r.filed && r.long && !confirmed.has(r.key)).length;

/* What Confirm all ready leaves, on the line over the list and in its announcement: '' when it leaves none. */
export function longLeftWords(n) {
  if (!n) return '';
  return n === 1 ? '1 ⚠ Long section is left for you: look at its pages, then confirm it.'
    : n + ' ⚠ Long sections are left for you: look at their pages, then confirm each one.';
}

/* What File all N refused sections again sends (WO-5.12): a section only a refusal holds, that is not long now. */
export const inAgain = (r) => r.fileAgain && !r.long;

/* How many long sections only a refusal holds: each waits for its own File again. Never in longLeft() too, which counts
   ready ones. */
export const longRefused = (rows) => rows.filter((r) => r.fileAgain && r.long).length;

/* What File all N refused sections again leaves, in the callout under File and aloud: '' when it leaves none. */
export function longRefusedWords(n) {
  if (!n) return '';
  return n === 1 ? '1 refused ⚠ Long section is left for you, since another student’s pages may be inside it: look at its pages, then tap File again on its row.'
    : n + ' refused ⚠ Long sections are left for you, since another student’s pages may be inside them: look at their pages, then tap File again on each row.';
}

/* What the first figure counts: once a section is filed, the filed pages are in it, and it says so (WO-5.8). */
const readyWord = (filed) => (filed ? 'ready or filed' : 'ready');

/* The arithmetic as the screen says it (WO-4.6): '64 pages ready + 6 unresolved = 70 scanned', and with a section filed
   '64 pages ready or filed + 6 unresolved = 70 scanned'. */
export function sumWords(counts) {
  return plural(counts.pagesReady, 'page', 'pages') + ' ' + readyWord(counts.filed) + ' + ' + counts.pagesUnresolved + ' unresolved = '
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
   number, a blank one labelled Blank. Every page is in it: nothing is left out for looking blank. While the
   section is being split (WO-4.8), every page after its first is a button, "New section from here", the
   thumbnail inside it: the page it starts the new section at is the page tapped. */
function thumbStrip(row, thumbs, splitting) {
  const strip = el('div', 'review-thumbs');
  row.perPage.forEach((p, k) => {
    const cuts = splitting && k > 0;
    const cell = el(cuts ? 'button' : 'div', 'scan-thumb' + (cuts ? ' scan-thumb-split' : ''));
    const shown = thumbs && thumbs.get(p.page);
    const frame = shown || el('div', 'scan-thumb-img scan-thumb-none');
    if (cuts) {
      cell.type = 'button';
      cell.setAttribute('data-review-split', String(p.page));
      /* The visible words first, then which page (WCAG 2.5.3). */
      cell.setAttribute('aria-label', 'New section from here, page ' + p.page + (p.blank ? ', blank' : ''));
      frame.removeAttribute('role');
      frame.removeAttribute('aria-label');
      frame.setAttribute('aria-hidden', 'true');
    } else {
      frame.removeAttribute('aria-hidden');
      frame.setAttribute('role', 'img');
      frame.setAttribute('aria-label', 'Page ' + p.page + (p.blank ? ', blank' : ''));
    }
    const num = el('span', 'scan-thumb-num', String(p.page));
    num.setAttribute('aria-hidden', 'true');
    cell.append(frame, num);
    if (p.blank) {
      const b = el('span', 'badge badge-neutral', 'Blank');
      b.setAttribute('aria-hidden', 'true');
      cell.append(b);
    }
    if (cuts) {
      const words = el('span', 'scan-thumb-cut', 'New section from here');
      words.setAttribute('aria-hidden', 'true');
      cell.append(words);
    }
    strip.append(cell);
  });
  return strip;
}

/* A plain outline button (BTN-01), with the attribute that wires it and, after its visible words, which
   section it is for (WCAG 2.5.3). */
function action(words, hook, key, row, extra) {
  const b = el('button', 'class-action-btn' + (extra ? ' ' + extra : ''), words);
  b.type = 'button';
  b.setAttribute(hook, String(key));
  b.setAttribute('aria-label', words.replace(/…$/, '') + ', ' + row.title + ', ' + rangeWords(row.from, row.to).toLowerCase());
  return b;
}

/*
  The students a held section can be given to, drawn into `box`: `which` is 'missing', the ones missing
  from this scan, shown first, one button each; or 'found', what the search for `query` found. `choices` is assignChoices()'s; each button carries the
  section's key and its place in the list [missing…, found…], never the student's id or name in an
  attribute (WO-1.5's habit here): file.js keeps the list it drew and reads the id from it.
*/
export function paintChoices(box, key, choices, which, query) {
  box.textContent = '';
  const button = (c, n) => {
    const b = el('button', 'class-action-btn review-choice');
    b.type = 'button';
    b.setAttribute('data-review-pick', String(key));
    b.setAttribute('data-review-choice', String(n));
    b.append(el('span', 'review-choice-name', c.who), el('span', 'review-choice-line', c.line));
    b.title = c.who + (c.line ? ' · ' + c.line : '');
    /* The two lines are two blocks; said as one, with a pause between (the visible words, in order: WCAG 2.5.3). */
    b.setAttribute('aria-label', 'Assign to ' + c.who + (c.line ? ', ' + c.line : ''));
    return b;
  };
  const missing = choices.missing;
  if (which === 'missing') {
    /* The first list: the students missing from this scan. */
    if (missing.length) {
      const list = el('div', 'review-choices');
      missing.forEach((c, n) => list.append(button(c, n)));
      box.append(list);
    }
    return;
  }
  /* The second: what the search found. */
  const words = String(query || '').trim();
  if (!words) { box.append(el('p', 'field-hint', 'Type part of a first or last name, or an id.')); return; }
  if (!choices.found.list.length) { box.append(el('p', 'field-hint', 'Nobody in this year’s class lists matches “' + words + '”.')); return; }
  const list = el('div', 'review-choices');
  choices.found.list.forEach((c, n) => list.append(button(c, missing.length + n)));
  box.append(list);
  if (choices.found.more) box.append(el('p', 'field-hint', 'More match: type more of the name to see them.'));
}

/*
  Which assignment, in a mixed scan (WO-4.15): one pill a choice (TOGGLE-01: exactly one of the row is
  chosen, so the solid on-state; TOGGLE-02: aria-pressed in step, the row a role="group" with its label).
  The scan's assignments first, then, after "Others this year:", the year's others. Each carries the
  section's key and its place in choices.options, never an id (the habit of paintChoices()); file.js keeps
  the list. None is pressed until the teacher chooses.
*/
function assignmentPills(row, choices) {
  const group = el('div', 'review-assignments');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Which assignment, ' + rangeWords(row.from, row.to).toLowerCase());
  const pill = (o, n) => {
    const on = o.id === choices.assignmentId;
    const words = groupTitle(o.title, 'An assignment with no title');
    const b = el('button', 'pill' + (on ? ' active' : ''), words);
    b.type = 'button';
    b.title = words;
    b.setAttribute('data-review-assignment', String(row.key));
    b.setAttribute('data-review-assignment-choice', String(n));
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    return b;
  };
  choices.options.forEach((o, n) => {
    if (!o.inScan && (n === 0 || choices.options[n - 1].inScan)) group.append(el('span', 'review-assignments-other', 'Others this year:'));
    group.append(pill(o, n));
  });
  return group;
}

/*
  The panel under a held row (WO-4.8): for a cover seen but not read, its name block, cut out of the scan,
  then the students missing from the scan, the search and Not a cover; for any other held section, while
  Assign… is open, the missing students and the search. In a mixed scan, a section with no code of its own
  is asked which assignment first (WO-4.15, assignmentPills()), and its students are listed only once one
  is chosen. `ui` is { open, query, crops, panels }: which row's search is open, what is typed in it, the
  name-block crops by page and each row's choices.
*/
function assignPanel(row, ui) {
  const panel = el('div', 'review-panel');
  const choices = ui.panels.get(row.key);
  const searching = !!(ui.open && ui.open.key === row.key && ui.open.mode === 'assign');

  if (row.coverUnread) {
    const crop = ui.crops && ui.crops.get(row.from);
    if (crop) {
      crop.setAttribute('role', 'img');
      crop.setAttribute('aria-label', 'The name block on page ' + row.from + ', as scanned: the name, class and student id');
      const frame = el('div', 'review-crop');
      frame.append(crop);
      panel.append(frame);
    } else {
      panel.append(el('p', 'pf-tab-status', 'The name block on page ' + row.from + ' could not be cut out of the scan. Open the PDF at page ' + row.from + ' to read the name on it.'));
    }
  }

  /* WO-4.15: a mixed scan asks which assignment first, none chosen, and says the one chosen by title. */
  if (choices && choices.ask) {
    panel.append(el('p', 'pf-tab-status', 'This scan holds more than one assignment. Which one are '
      + rangeWords(row.from, row.to).toLowerCase() + ' for?'));
    panel.append(assignmentPills(row, choices));
    panel.append(choices.assignmentId
      ? el('p', 'pf-tab-status review-filed-under', 'These pages will be filed under ' + (choices.title || 'an assignment with no title') + '.')
      : el('p', 'field-hint', 'Choose the assignment first. The students it was printed for who have no section in this scan are listed then.'));
  }

  if (choices && choices.ask && !choices.assignmentId) {
    /* Nothing to list or search until the assignment is chosen. */
  } else if (!choices || !choices.assignmentId) {
    panel.append(el('p', 'pf-tab-status', 'No assignment is known for these pages: no cover sheet in this scan was read, and nothing printed is on record. They can be excluded, or the scan read again once the assignment is printed.'));
  } else {
    panel.append(el('p', 'pf-tab-status', choices.missing.length
      ? 'Whose is it? Printed ' + (choices.title || 'this assignment') + ', with no section in this scan:'
      : 'Everyone printed ' + (choices.title || 'this assignment') + ' has a section in this scan or is filed already. Find the student by name:'));
    const missing = el('div', 'review-missing');
    paintChoices(missing, row.key, choices, 'missing');
    panel.append(missing);
    if (searching) {
      const field = el('div', 'field review-search');
      const label = el('label', 'field-label', 'Find a student by name or id');
      label.setAttribute('for', 'reviewSearch');
      const input = el('input', 'field-input');
      input.type = 'search';
      input.id = 'reviewSearch';
      input.setAttribute('data-review-search', String(row.key));
      input.setAttribute('autocomplete', 'off');
      input.setAttribute('aria-describedby', 'reviewFound');
      input.value = ui.query || '';
      const found = el('div', 'review-found');
      found.id = 'reviewFound';
      found.setAttribute('data-review-found', String(row.key));
      found.setAttribute('aria-live', 'polite');
      paintChoices(found, row.key, choices, 'found', ui.query);
      field.append(label, input, found);
      panel.append(field);
    }
  }

  const tail = el('div', 'review-panel-actions');
  if (row.coverUnread && choices && choices.assignmentId) {
    const other = action('Someone else…', 'data-review-assign-open', row.key, row);
    other.setAttribute('aria-expanded', searching ? 'true' : 'false');
    tail.append(other);
  }
  if (row.coverUnread && row.beforeFiled) {
    tail.append(el('span', 'field-hint', 'These pages cannot join the section before: it has been sent to Drive.'));
  }
  if (row.coverUnread && row.before) {
    tail.append(action('Not a cover', 'data-review-not-cover', row.key, row));
    tail.append(el('span', 'field-hint', 'Not a cover: these pages join the section before, ' + rangeWords(row.before.from, row.before.to).toLowerCase() + '.'));
  }
  if (tail.children && tail.children.length) panel.append(tail);
  return panel;
}

/* One section's row (LIST-01, LIST-02): its words, its status badge, its actions, then the strip of its
   pages across the row's width, and under a held row the panel that says whose it is (WO-4.8). The
   actions: Split… on any section of two pages or more; Assign… on a held one (a cover seen but not read
   has its panel open already); Both are theirs on one held as a duplicate, and Hold again on one kept so
   (WO-4.14), both plain outline buttons like Assign…; Exclude on any not excluded yet, tinted only on hover
   (BTN-02); and Confirm, a toggle, on a ready one. A filed row has File again… alone (WO-5.8). */
function sectionRow(row, confirmed, thumbs, ui) {
  const on = row.ready && confirmed;
  const node = el('div', 'row review-row' + (on ? ' selected' : ''));
  node.setAttribute('role', 'listitem');

  const main = el('div', 'row-main');
  const name = el('div', 'row-name', row.title);
  name.title = row.title;
  main.append(name, el('div', 'row-sub', row.line));
  const fileWords = row.file ? 'File name: ' + row.file
    : row.excluded ? 'No file name: excluded, never filed.' : 'No file name: nobody’s sheet yet.';
  const file = el('div', 'row-sub review-file', fileWords);
  file.title = fileWords;
  main.append(file);
  /* Why the name ends (2) (WO-4.11): a line of its own, so the name above keeps its whole width. */
  if (row.file && row.fileWhy) main.append(el('div', 'row-sub', row.fileWhy));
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

  const sending = ui && ui.progress ? ui.progress : null;
  node.append(sending && sending.now === row.key ? badge('info', '↻', 'Uploading') : sending && sending.waiting.has(row.key) ? badge('neutral', '⏳', 'Waiting')
    : row.filed ? badge('ok', '✓', 'Filed') : row.ready ? badge('ok', '✓', 'Ready') : row.excluded ? badge('neutral', '–', 'Excluded') : badge('bad', '✕', 'Held'));

  const open = ui && ui.open && ui.open.key === row.key ? ui.open.mode : '';
  const actions = el('div', 'row-actions');
  if (row.locked) {
    /* Filed, or it may be: nothing here changes it (WO-5.6). A filed one may be filed again, deliberately (WO-5.8). */
    if (row.twice) {
      const more = action('File again…', 'data-file-twice-open', row.key, row);
      more.setAttribute('aria-expanded', open === 'twice' ? 'true' : 'false');
      actions.append(more);
      node.append(actions);
    }
    node.append(thumbStrip(row, thumbs, false));
    if (row.twice && open === 'twice') node.append(twicePanel(row, ui));
    return node;
  }
  if (row.pickFolder) actions.append(filingAction('Pick this folder…', 'data-file-pick-folder', row, ui));
  if (row.fileAgain) actions.append(filingAction('File again', 'data-file-again', row, ui));
  if (row.pages > 1) {
    const split = action('Split…', 'data-review-split-open', row.key, row);
    split.setAttribute('aria-expanded', open === 'split' ? 'true' : 'false');
    actions.append(split);
  }
  if (!row.ready && !row.coverUnread) {
    const assign = action('Assign…', 'data-review-assign-open', row.key, row);
    assign.setAttribute('aria-expanded', open === 'assign' ? 'true' : 'false');
    actions.append(assign);
  }
  if (row.duplicate) actions.append(action('Both are theirs', 'data-review-keep-both', row.key, row));
  if (row.keptBoth && !row.excluded && !row.duplicate) actions.append(action('Hold again', 'data-review-hold-both', row.key, row));
  if (!row.excluded) actions.append(action('Exclude', 'data-review-exclude', row.key, row, 'delete'));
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
  if (row.pickFolder) {
    const hint = el('p', 'pf-tab-status review-split-hint', 'Pick this folder… opens Google’s file picker: choose '
      + (row.person ? row.person + '’s' : 'the student’s') + ' folder, the same one or a new one, and these pages are filed there. File again tries the folder as it is.');
    node.append(hint);
  }
  if (ui && ui.notice && ui.notice.key === row.key) {
    const note = el('div', 'pf-callout pf-callout-caution review-notice');
    const sign = el('span', 'pf-callout-glyph', '⚠');
    sign.setAttribute('aria-hidden', 'true');
    note.append(sign, el('p', '', ui.notice.words));
    node.append(note);
  }
  if (open === 'split') {
    node.append(el('p', 'pf-tab-status review-split-hint', 'Tap the page a new section starts at. The pages from it to the end of this section become a section of their own, held until you assign it.'));
  }
  node.append(thumbStrip(row, thumbs, open === 'split'));
  if (ui && (row.coverUnread || (open === 'assign' && !row.ready))) node.append(assignPanel(row, ui));
  return node;
}

/* Under a filed row whose File again… is open (WO-5.8): what a second file will be called and what happens to the first,
   then the one button that sends it, which says its number, and Cancel. Outline both: the panel's .primary is
   elsewhere (BTN-04). */
function twicePanel(row, ui) {
  const panel = el('div', 'review-panel');
  const words = el('p', 'pf-tab-status', 'This puts a second file of ' + rangeWords(row.from, row.to).toLowerCase() + ' in '
    + (row.person ? row.person + '’s' : 'the student’s') + ' folder: “' + row.twice.file + '”. The file already there stays, and everyone who can open the folder sees both.');
  const bar = el('div', 'review-panel-actions');
  bar.append(filingAction('File again as ' + row.twice.suffix, 'data-file-twice', row, ui), action('Cancel', 'data-file-twice-open', row.key, row));
  panel.append(words, bar);
  return panel;
}

/* A refused row's button that files (WO-5.6): disabled in a read-only window, as File N confirmed sections is. */
function filingAction(words, hook, row, ui) {
  const b = action(words, hook, row.key, row);
  b.disabled = !!(ui && ui.readOnly);
  return b;
}

/* Every control in `node`, disabled in place (BTN-03). */
function disableAll(node) {
  for (const k of Array.from(node.children || [])) {
    if (/^(button|input)$/i.test(k.tagName)) k.disabled = true;
    disableAll(k);
  }
}

function stat(value, label) {
  const box = el('div', 'stat');
  box.append(el('div', 'stat-value', String(value)), el('div', 'stat-label', label));
  return box;
}

/*
  The review into its elements: the sum and the counts, the line over the list, Confirm all ready, and the rows.
  `ids` names the elements (file.js owns them); `confirmed` is the set of confirmed keys; `thumbs` the
  page → canvas map; `ui` (WO-4.8) { open, query, crops, panels }: which row has Split… or Assign… open
  ({ key, mode: 'split' | 'assign' } or null), what is typed in its search, the name-block crops by page and
  each held row's choices (assignChoices()) by key; and (WO-5.6) `locked`, true while this scan is being filed or
  its filing is paused, when nothing in the review can be changed, `progress`, { now, waiting } while it is (WO-5.8): the
  first page of the section being uploaded, or null, and a Set of those still to be sent, `readOnly`, and `notice`, { key, words } or null, what
  the last Pick this folder… came to on its row. → nothing; draws only.
*/
export function paintReview(ids, rows, counts, confirmed, thumbs, ui = null) {
  const $ = (id) => document.getElementById(id);
  const sum = $(ids.sum);
  if (sum) sum.textContent = sumWords(counts);
  const stats = $(ids.stats);
  if (stats) {
    /* Every tile a count of pages, in the sum's order: ready + unresolved = scanned (WO-4.6). */
    const pages = (n, word) => (n === 1 ? 'Page ' : 'Pages ') + word;
    stats.textContent = '';
    stats.append(stat(counts.pagesReady, pages(counts.pagesReady, readyWord(counts.filed))),
      stat(counts.pagesUnresolved, pages(counts.pagesUnresolved, 'unresolved')),
      stat(counts.scanned, pages(counts.scanned, 'scanned')), stat(counts.blanks, 'Blank, kept'));
  }
  const locked = !!(ui && ui.locked);
  const ready = rows.filter((r) => r.ready && !r.filed);
  const done = ready.reduce((n, r) => n + (confirmed.has(r.key) ? 1 : 0), 0);
  const status = $(ids.status);
  if (status) status.textContent = reviewStatusWords(counts, done, longLeft(rows, confirmed));
  const all = $(ids.all);
  if (all) {
    /* Off once all it would tick is ticked, long sections still open or not: the line under it says those (WO-4.16). */
    all.disabled = locked || !rows.some((r) => inSweep(r) && !confirmed.has(r.key));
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
    const groups = reviewGroups(rows);
    if (!groups) {
      for (const r of rows) list.append(sectionRow(r, confirmed.has(r.key), thumbs, ui));
    } else {
      /* WO-4.9: a mixed scan, in groups, each a list item with its heading and its own list of rows. */
      const rowsOf = (rs) => {
        const inner = el('div', 'row-list');
        inner.setAttribute('role', 'list');
        for (const r of rs) inner.append(sectionRow(r, confirmed.has(r.key), thumbs, ui));
        return inner;
      };
      if (groups.held.rows.length) {
        const held = groupNode('review-group', 'h3', 'review-group-head', 'Held', groupCountWords(groups.held, 'unresolved'));
        held.append(rowsOf(groups.held.rows));
        list.append(held);
      }
      for (const a of groups.assignments) {
        const node = groupNode('review-group', 'h3', 'review-group-head', groupTitle(a.title, 'An assignment with no title'), groupCountWords(a, readyWord(a.classes.some((c) => c.rows.some((r) => r.filed)))));
        const classes = el('div', 'review-classes');
        classes.setAttribute('role', 'list');
        for (const c of a.classes) {
          const cls = groupNode('review-class', 'h4', 'review-class-head', groupTitle(c.className, 'No class'), groupCountWords(c));
          cls.append(rowsOf(c.rows));
          classes.append(cls);
        }
        node.append(classes);
        list.append(node);
      }
    }
    if (locked) disableAll(list);
  }
}

/* A group (WO-4.9): a list item opening with its heading, the name cut with an ellipsis and whole in its
   title (LIST-04), then its counts. The caller appends what it holds. */
function groupNode(className, tag, headClass, name, count) {
  const node = el('div', className);
  node.setAttribute('role', 'listitem');
  const head = el(tag, headClass);
  const n = el('span', 'review-group-name', name);
  n.title = name;
  /* The dot opens the counts, so a class named Block 2 is never read run into its count ("Block 24 sections"). */
  head.append(n, el('span', 'review-group-count', '· ' + count));
  node.append(head);
  return node;
}

/* The line over the list: what is held, what is ready, how many of those are confirmed, and (WO-4.16) how many long
   ones, `left`, still wait for their own Confirm. */
export function reviewStatusWords(counts, done, left = 0) {
  const held = counts.held
    ? plural(counts.held, 'section is', 'sections are') + ' held, first below: each says why. '
    : 'Nothing is held. ';
  const filed = counts.filed ? plural(counts.filed, 'section is', 'sections are') + ' filed. ' : '';
  if (!counts.ready) return held + filed + (filed ? 'Nothing else is ready to confirm.' : 'No section is ready to confirm.');
  return held + filed + plural(counts.ready, 'section is', 'sections are') + ' ready; ' + done + ' of ' + counts.ready + ' confirmed.'
    + (left ? ' ' + longLeftWords(left) : '');
}
