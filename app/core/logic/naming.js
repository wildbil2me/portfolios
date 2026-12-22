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
