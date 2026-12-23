/*
  File naming (WO-4.7): the name a section of a scan is filed under in the student's Drive folder. Core,
  because both shells must name a file the same way (core-contract.md § 4: "the shell never … names a
  file"), and the filing record keeps the name it was given (data-model.md § Filings, `name`).

  ── THE CALL ──

    fileName(student, assignment, suffix)

      student     { first, last }, the roster snapshot's student (core-contract.md § 2a). Only `first`
                  and `last` are read; the id is never part of a name
      assignment  { title }, core-contract.md § 2b's assignment. Only `title` is read
      suffix      the resubmission number's words, from the record: '(2)', '(3)', … (WO-4.11's
                  suffixFor(), data-model.md § Derived), or '', null or undefined for none

      → '{assignment} - {last}, {first}.pdf', with ' {suffix}' before '.pdf' when there is one:
          fileName({ first: 'Joy', last: 'Adeyemi' }, { title: 'Crucible essay' }, '(2)')
            → 'Crucible essay - Adeyemi, Joy (2).pdf'      (data-model.md § Filings' own example)

  The default pattern, and for now the only one: custom patterns come later, if asked for (WO-4.7, Out of
  scope). A part that is empty after cleaning is left out with its separator: a student with only a first
  name is '{assignment} - {first}.pdf'. A student and an assignment with nothing to name the file by at
  all is a caller's bug: a section reaches naming only with a student who has a name and an assignment
  that has a title (a title is required, WO-3.8). That throws a TypeError, as does a student or an
  assignment that is not an object, or a suffix that is not a string.

  ── CHARACTERS A FILE CANNOT HOLD ──

  Drive's own web page will take almost any character in a name. The places the file goes next will not:
  Drive for desktop and a plain download both write the name to a disk, and Windows refuses
  \ / : * ? " < > | in a file name, while macOS shows a `:` as a `/`. A `/` is also how every one of them
  reads a folder. So each is replaced, by what keeps the title's meaning rather than one blanket mark:

    /  \  |        →  -        'Unit 3/4 essay'        → 'Unit 3-4 essay'
    :              →  ' -'     'Act 2: Reading check'  → 'Act 2 - Reading check'
    "              →  '        'The "Crucible" essay'  → "The 'Crucible' essay"
    *  ?  <  >     →  nothing  'Why? essay'            → 'Why essay'
    a control character (a tab, a newline) → a space

  Then every run of spaces is one space, and each part is trimmed of spaces and of trailing dots (Windows
  drops a name's trailing dot, so 'Prompt 3.' would come down as 'Prompt 3', a different name from the
  record's). Letters, accents, apostrophes, commas, brackets and hyphens are kept as they are. Of the
  student, only the two names go in, never the id.

  ── THE SUFFIX: (2), (3), FROM THE RECORD (WO-4.11) ──

    suffixFor(filings, studentId, assignmentId, unsure)

      filings      the block's `filings` (data-model.md § Filings): [{ studentId, assignmentId, … }]. An
                   entry that is not an object is skipped, as quarantine.js skips a print's empty copy
      unsure       optional: the record's uploads that may or may not be in the folder (run-record.js
                   openUploads()), each counted as a filing is (WO-5.5, below)
      → ''     when the record holds none for that student and assignment
        '(2)'  when it holds one, '(3)' for two, and so on: the count of earlier ones, plus one; or one more than
               the highest number already in their names, when that is higher (below)

  THIS IS THE NAME A FILE GETS: file-job.js calls it just before each upload (WO-5.5).

  data-model.md § Derived, never stored: "Count of earlier filings for that pair: 0 → none, 1 → (2),
  2 → (3)". COUNTED FROM THE RECORD ONLY, never from the student's folder, which the app cannot list
  (DESIGN.md § Direction; data-model.md § Filings): nothing here, or in the screen that shows it, asks
  Drive. A filing whose file was later deleted in Drive still counts (data-model.md § Filings: it is not
  removed from the record), so its number is not given again. Only the two ids are compared, as given.

  WHY AN OPEN UPLOAD COUNTS (WO-5.5). It got no answer, or a 5xx, so its file may be in the folder. Counting
  it can leave a gap (a (2) whose first never landed); not counting it can put two files with one name in the
  folder at once, which nobody can tell apart. WO-5.7 asks Drive, and the entry becomes a filing or goes.

  A NUMBER ALREADY USED STAYS USED (WO-5.7). The count alone can fall behind the numbers given: an upload that never
  landed is closed after a (3) was numbered past it, or a record rebuilt from Drive has the plain file and the (3) and
  no (2). Counted, the next would be (3) again. So the `name` of each filing and open upload is read for its number
  (numberIn()), and the next is past the highest. Both numbers here, the forecast and the file's own, come from
  usedSoFar(), so they cannot differ. A filing with no name, or one renamed in Drive before the record was
  rebuilt, has only the count. A number skipped does no harm.

    suffixesFor(filings, sections, { unsure, recorded })

      THE REVIEW'S FORECAST, for a scan's rows: the numbers if every section of the scan that can still be
      filed is, in page order. The file's own number is suffixFor()'s, counted when it is uploaded.
      sections     the review's sections, judged or not (quarantine.js, review.js): { from, to, code,
                   excluded? }, in page order
      unsure       as suffixFor()'s
      recorded     optional, (section) → true when this scan's own filing has already put the section in
                   `filings` or `open`, where it is counted, so it is not counted again as `before`
      → one entry per section, in the same order: null for a section with no code, one the teacher
        excluded (it is never filed) or one recorded (it has its name); else { filed, unsure, used?, before, suffix }
          filed   the record's filings for the section's student and assignment
          unsure  its open uploads for them
          used    the highest number already given, when it is past filed + unsure; else absent
          before  the sections EARLIER IN THIS SCAN for the same two, not excluded and not recorded
          suffix  the suffix of the number after those: '' for the first, '(2)', '(3)', …

  WHY `before`. Two sections for one student and assignment in one scan are both held as duplicate_code
  (quarantine.js, WO-4.5), because one may be a misread of someone else's code. If the teacher keeps
  both, the second is filed beside the first, never over it, so it is numbered after it (WO-4.11). The
  record cannot say so yet: filings are written as each upload lands (Phase 5), after the review. So the
  sections before it in page order count as filings to come. Every section of the pair that is not
  excluded counts, held or ready; an excluded one never will be filed, and does not. Page order, not the
  order sections are confirmed in, so the number does not move as she ticks. If an earlier one is then not
  filed (not confirmed, or refused), the later one is numbered without it: a (2) always has a filing, or an
  upload that may be one, before it (WO-5.5). The row says so ("if that one is filed too").

  Pure: no DOM, storage, network or library (tools/check-core.mjs). Tested in tools/tests/naming.test.mjs.
*/

/* The replacements above, in one table. */
const REPLACE = Object.freeze({
  '/': '-', '\\': '-', '|': '-',
  ':': ' -',
  '"': "'",
  '*': '', '?': '', '<': '', '>': '',
});
const UNSAFE = /[/\\|:"*?<>]/g;
/* Control characters, C0 and C1, and DEL: never a visible part of a name. */
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/g;

/* One part of a name (the title, the last name, the first name, the suffix), made safe to write to a disk. */
export function cleanPart(text) {
  return String(text ?? '')
    .replace(CONTROL, ' ')
    .replace(UNSAFE, (c) => REPLACE[c])
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.\s]+$/, '');
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/* The file's name: '{assignment} - {last}, {first}' and the suffix, '.pdf' at the end. */
export function fileName(student, assignment, suffix) {
  if (!isObject(student)) throw new TypeError(`fileName: a student is { first, last }, not ${JSON.stringify(student) ?? typeof student}`);
  if (!isObject(assignment)) throw new TypeError(`fileName: an assignment is { title }, not ${JSON.stringify(assignment) ?? typeof assignment}`);
  if (suffix !== undefined && suffix !== null && typeof suffix !== 'string') {
    throw new TypeError(`fileName: a suffix is a string like '(2)', or none, not ${typeof suffix}`);
  }

  const title = cleanPart(assignment.title);
  const who = [cleanPart(student.last), cleanPart(student.first)].filter(Boolean).join(', ');
  const base = [title, who].filter(Boolean).join(' - ');
  if (!base) throw new TypeError('fileName: the student has no name and the assignment no title, so there is nothing to name the file by');
  const more = cleanPart(suffix);
  return base + (more ? ' ' + more : '') + '.pdf';
}

/* The words of filing number n + 1, after n earlier: '' for the first, '(2)' for the second, and so on. */
function suffixAfter(n) {
  return n > 0 ? '(' + (n + 1) + ')' : '';
}

/* How many of the record's filings (or open uploads) are for this student and assignment. */
function filedCount(filings, studentId, assignmentId) {
  let n = 0;
  for (const f of filings) {
    if (isObject(f) && f.studentId === studentId && f.assignmentId === assignmentId) n++;
  }
  return n;
}

/* The number in a filed name: 3 for '… (3).pdf', 1 for one with none, 0 for no name. Two digits at most, so a
   title or a name that ends in a year is not read as one. */
function numberIn(name) {
  if (typeof name !== 'string' || !name) return 0;
  const m = / \(([2-9]|[1-9]\d)\)\.pdf$/.exec(name);
  return m ? Number(m[1]) : 1;
}

/* What the record has used for this student and assignment: { filed, unsure, used?, n }, `n` the last number taken. */
function usedSoFar(filings, unsure, studentId, assignmentId) {
  const filed = filedCount(filings, studentId, assignmentId);
  const sent = filedCount(unsure, studentId, assignmentId);
  let top = 0;
  for (const f of [...filings, ...unsure]) {
    if (isObject(f) && f.studentId === studentId && f.assignmentId === assignmentId) top = Math.max(top, numberIn(f.name));
  }
  return { filed, unsure: sent, ...(top > filed + sent ? { used: top } : {}), n: Math.max(filed + sent, top) };
}

function checkFilings(filings, who) {
  if (!Array.isArray(filings)) throw new TypeError(`${who}: filings are the record's list, an array, not ${typeof filings}`);
}

/* The suffix for the next filing of this student and assignment, from the record (data-model.md § Derived). */
export function suffixFor(filings, studentId, assignmentId, unsure = []) {
  checkFilings(filings, 'suffixFor');
  checkFilings(unsure, 'suffixFor');
  if (typeof studentId !== 'string' || studentId === '') throw new TypeError('suffixFor: a student id is a non-empty string');
  if (typeof assignmentId !== 'string' || assignmentId === '') throw new TypeError('suffixFor: an assignment id is a non-empty string');
  return suffixAfter(usedSoFar(filings, unsure, studentId, assignmentId).n);
}

/* Every section's suffix in one scan, forecast: the record, then the sections of the pair before it here. */
export function suffixesFor(filings, sections, { unsure = [], recorded = () => false } = {}) {
  checkFilings(filings, 'suffixesFor');
  checkFilings(unsure, 'suffixesFor');
  if (!Array.isArray(sections)) throw new TypeError(`suffixesFor: sections are an array, not ${typeof sections}`);
  const seen = new Map();
  return sections.map((s, i) => {
    if (!isObject(s)) throw new TypeError(`suffixesFor: section ${i + 1} is not an object`);
    if (!s.code || s.excluded === true) return null;
    const { studentId, assignmentId } = s.code;
    if (typeof studentId !== 'string' || typeof assignmentId !== 'string') {
      throw new TypeError(`suffixesFor: section ${i + 1}'s code is { studentId, assignmentId }`);
    }
    if (recorded(s)) return null;
    const key = JSON.stringify([studentId, assignmentId]);
    const before = seen.get(key) || 0;
    seen.set(key, before + 1);
    const { n, ...counts } = usedSoFar(filings, unsure, studentId, assignmentId);
    return { ...counts, before, suffix: suffixAfter(n + before) };
  });
}
