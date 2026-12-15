/*
  The payload: what the code on a sheet says, built and read in one file (WO-3.1), so the writer and the
  reader can never disagree. docs/qr-spec.md § 1–2 is the rule, on paper:

    PF1|<studentId>|<assignmentId>

  Every sheet ever printed carries one, and every later build must still read it: the reading rules
  below may widen, never narrow, and `PF1` is accepted forever (qr-spec.md § 2).

  What an id may be is decided once, in ids.js (WO-1.8). Both directions go through it, and this file
  holds no copy of the alphabet or the limits.

  ── BUILDING ──

    buildPayload(studentId, assignmentId)
      → { ok: true, payload }            'PF1|K7M3QX|a_k3j9x0q2mz'; at most 41 bytes, so it always fits
                                         the version-3 symbol (qr-encode.js, 42 bytes)
      → { ok: false, reason: 'id_not_encodable', field, why }
                                         `field` is 'studentId' or 'assignmentId', the one refused (the
                                         student id first, when both are); `why` is ids.js's answer for
                                         it, unchanged: { ok: false, reason: 'empty' | 'bad_character' |
                                         'too_long', … }. Never truncated, never cleaned up (rubricPrint §4)

  A refusal is a value, by name (core-contract.md § 4): the caller names the student. An id that is not a
  string at all is a bug, and ids.js throws a TypeError for it.

  ── READING ──

    readPayload(text), where text is what a QR decoder found, exactly as decoded:
      → { kind: 'not_ours' }               it does not start with `PF`. Ignored: a QR a student pasted in,
                                           or one in the prompt, is just a picture (rule 2)
      → { kind: 'unknown_format' }         `PF` followed by anything but `1|`: a newer build's sheet.
                                           Quarantined, never ignored (rule 3)
      → { kind: 'unreadable_payload', why, … }
                                           `PF1|…` that breaks § 1 (rule 4). Quarantined. `why` is:
                                             'field_count'   not exactly two `|` after PF1; `fields` is
                                                             how many fields there are, PF1 included
                                             'empty' | 'bad_character' | 'too_long'
                                                             ids.js's reason, with `field` ('studentId'
                                                             or 'assignmentId') and ids.js's detail
                                                             (`character`, `codePoint`; `bytes`, `max`)
      → { kind: 'ours', studentId, assignmentId }
                                           valid: starts a section (rule 5, the caller's join)

  The text is read exactly as decoded: never trimmed or case-folded, so `pf1|…` is not ours and a
  trailing newline is a bad character. A text that is not a string throws a TypeError: "nothing decoded"
  is the caller's to say, not a payload.

  Pure: no DOM, storage, network or library (tools/check-core.mjs). Tested in tools/tests/payload.test.mjs.
*/

import { checkStudentId, checkAssignmentId } from './ids.js';

/* The format marker and the separator (qr-spec.md § 1). */
const APP = 'PF';
const FORMAT = 'PF1';
const SEPARATOR = '|';

/* The whole payload for one student's copy of one assignment, or id_not_encodable. */
export function buildPayload(studentId, assignmentId) {
  const student = checkStudentId(studentId);
  if (!student.ok) return { ok: false, reason: 'id_not_encodable', field: 'studentId', why: student };
  const assignment = checkAssignmentId(assignmentId);
  if (!assignment.ok) return { ok: false, reason: 'id_not_encodable', field: 'assignmentId', why: assignment };
  return { ok: true, payload: [FORMAT, studentId, assignmentId].join(SEPARATOR) };
}

/* What a decoded code means: ours, not ours, a format this build does not know, or broken. */
export function readPayload(text) {
  if (typeof text !== 'string') throw new TypeError(`a decoded code is a string, not ${typeof text}`);
  if (!text.startsWith(APP)) return { kind: 'not_ours' };
  if (!text.startsWith(FORMAT + SEPARATOR)) return { kind: 'unknown_format' };

  const fields = text.split(SEPARATOR);
  if (fields.length !== 3) return { kind: 'unreadable_payload', why: 'field_count', fields: fields.length };

  const [, studentId, assignmentId] = fields;
  for (const [field, result] of [['studentId', checkStudentId(studentId)],
                                 ['assignmentId', checkAssignmentId(assignmentId)]]) {
    if (!result.ok) {
      const { ok, reason, ...detail } = result;
      return { kind: 'unreadable_payload', why: reason, field, ...detail };
    }
  }
  return { kind: 'ours', studentId, assignmentId };
}
