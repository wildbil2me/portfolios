/*
  What an id may be: the one place it is decided (WO-1.8). docs/qr-spec.md § 1 is the rule, on paper:

    studentId     1–24 bytes
    assignmentId  1–12 bytes
    alphabet      A–Z a–z 0–9 - _ .   ASCII only, so one character is one byte

  Core, because the core refuses an id it cannot encode before stamping (core-contract.md § 2a), and the
  shell's import and hand-entry checks must be the same check, not a copy of it. Generation is not here:
  only the standalone mints ids (app/shell/ids.js); in the module Planbook owns them.

  ── THE ANSWER IS A VALUE, BY NAME ──

  Each check returns { ok: true }, or { ok: false, reason } with one of:

    'empty'          the id is '' (or absent: undefined or null)
    'bad_character'  a character outside the alphabet; `character` is that character (the whole code
                     point, so an emoji is named whole) and `codePoint` its 'U+0020' form, because a
                     tab, a no-break space or a zero-width space cannot be seen when it is shown
    'too_long'       over the limit; `bytes` is the id's length and `max` the limit (24 or 12)

  They are checked in that order. The first bad character is named before the length is judged, so a
  25-byte id with a space in it is named for the space: the fix the teacher has to make either way, and
  the only one the length rule cannot tell her. After the character check every character is ASCII, so
  the string's length IS its byte length.

  A value that is not a string at all (a number, an object) throws a TypeError: ids are strings in every
  source, so one that is not is a bug in the caller, and a thrown error means a bug (core-contract.md § 4).

  ── NEVER CLEANED UP ──

  The id is checked exactly as given: never trimmed, upper-cased or stripped of a character to make it
  pass. An id that is silently changed no longer matches what the teacher typed, or what is already on
  paper. It is refused, and the reason says why. Comparison is exact and case-sensitive (qr-spec.md § 1).

  Pure: no DOM, storage, network or library (tools/check-core.mjs). Tested in tools/tests/ids.test.mjs.
*/

export const STUDENT_ID_MAX_BYTES = 24;
export const ASSIGNMENT_ID_MAX_BYTES = 12;

const ALPHABET = /^[A-Za-z0-9._-]$/;

function check(id, max) {
  if (id === undefined || id === null || id === '') return { ok: false, reason: 'empty' };
  if (typeof id !== 'string') throw new TypeError(`an id is a string, not ${typeof id}`);
  for (const character of id) {
    if (!ALPHABET.test(character)) {
      const codePoint = 'U+' + character.codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
      return { ok: false, reason: 'bad_character', character, codePoint };
    }
  }
  if (id.length > max) return { ok: false, reason: 'too_long', bytes: id.length, max };
  return { ok: true };
}

/* A student id: 1–24 bytes from the alphabet (qr-spec.md § 1). */
export function checkStudentId(id) {
  return check(id, STUDENT_ID_MAX_BYTES);
}

/* An assignment id: 1–12 bytes from the alphabet (qr-spec.md § 1). */
export function checkAssignmentId(id) {
  return check(id, ASSIGNMENT_ID_MAX_BYTES);
}
