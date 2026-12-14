/*
  Minting and clash-finding for student ids: the standalone's half of the id rules (WO-1.8). What an id
  may be is the core's (app/core/logic/ids.js); only the standalone makes new ones, because in the module
  Planbook owns every id (data-model.md § The standalone's year document).

  ── THE RANDOM CODE ──

  6 characters from 23456789ABCDEFGHJKMNPQRSTUVWXYZ (31 of them, no 0 O 1 I L), so a teacher can read a
  code off a sheet and type it when the QR will not decode. 31^6 is 887 million codes. Each is drawn with
  crypto.getRandomValues, NEVER Math.random: an id is printed on paper and has to be unguessable and
  evenly spread, and Math.random is neither promised to be.

  Each character is drawn by rejection: a byte of 248 or more (31 × 8 = 248) is thrown away and redrawn,
  so every character is equally likely. Taking every byte modulo 31 would favour the first eight.

  A code that is already in `taken` (every student id in the year, data-model.md) is redrawn. With a
  class or a school in the year a clash is about one in a million per draw, so the redraw limit below is
  only ever met by a bug (a `taken` that holds every code), and that throws rather than spin.

  ── COLLISIONS ──

  findCollisions(ids) names every id that occurs more than once and where: the check WO-1.9's import and
  WO-1.10's hand entry refuse on (`roster_id_collision`). Comparison is exact and case-sensitive, as the
  core compares ids (qr-spec.md § 1): `K7M3QX` and `k7m3qx` are two ids. Nothing is trimmed or folded
  first; an id is never cleaned up (WO-1.8, Traps).

  No DOM and no storage, so it is tested in bare Node (tools/tests/ids.test.mjs).
*/

export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 6;

const ACCEPT_BELOW = 256 - (256 % CODE_ALPHABET.length);   // 248: the bytes that map evenly
const MAX_DRAWS = 1000;

function drawCode() {
  let code = '';
  const bytes = new Uint8Array(16);
  while (code.length < CODE_LENGTH) {
    globalThis.crypto.getRandomValues(bytes);
    for (const b of bytes) {
      if (b >= ACCEPT_BELOW) continue;
      code += CODE_ALPHABET[b % CODE_ALPHABET.length];
      if (code.length === CODE_LENGTH) break;
    }
  }
  return code;
}

/* A new random student code that is not in `taken` (a Set, an array or any iterable of ids; absent
   means none taken). */
export function randomStudentCode(taken) {
  const seen = taken instanceof Set ? taken : new Set(taken || []);
  for (let i = 0; i < MAX_DRAWS; i++) {
    const code = drawCode();
    if (!seen.has(code)) return code;
  }
  throw new Error(`randomStudentCode: ${MAX_DRAWS} draws all clashed with the ids taken`);
}

/*
  ── RECORD IDS: newId(prefix) ──

  The id of a record that is never printed: a class (`c_…`) now, an assignment (`a_…`) later. Planbook's
  newId(): the prefix, `_`, and 10 base-36 characters, so 12 characters in all, inside qr-spec.md § 1's
  alphabet and its 12-byte assignment limit. It is the `newId(prefix)` the shell hands the core
  (core-contract.md § 2). Drawn with crypto.getRandomValues by rejection, as drawCode() is (a byte of 252
  or more is redrawn: 36 × 7 = 252), and redrawn on a clash with `taken`. 36^10 makes a clash a
  theoretical event; the check is there so the answer never depends on the odds.

  Not for students: a student's id is printed and has its own shape (randomStudentCode() above).
*/
const BASE36 = '0123456789abcdefghijklmnopqrstuvwxyz';
const BASE36_ACCEPT_BELOW = 256 - (256 % BASE36.length);   // 252
const RECORD_ID_LENGTH = 10;

export function newId(prefix, taken) {
  if (typeof prefix !== 'string' || !/^[a-z]{1,4}$/.test(prefix)) {
    throw new TypeError(`newId: the prefix is 1–4 lower-case letters, not ${JSON.stringify(prefix)}`);
  }
  const seen = taken instanceof Set ? taken : new Set(taken || []);
  const bytes = new Uint8Array(16);
  for (let n = 0; n < MAX_DRAWS; n++) {
    let tail = '';
    while (tail.length < RECORD_ID_LENGTH) {
      globalThis.crypto.getRandomValues(bytes);
      for (const b of bytes) {
        if (b >= BASE36_ACCEPT_BELOW) continue;
        tail += BASE36[b % BASE36.length];
        if (tail.length === RECORD_ID_LENGTH) break;
      }
    }
    const id = prefix + '_' + tail;
    if (!seen.has(id)) return id;
  }
  throw new Error(`newId: ${MAX_DRAWS} draws all clashed with the ids taken`);
}

/* Every id that occurs more than once in `ids`, as [{ id, indexes }], in order of first appearance;
   `indexes` are the positions in `ids` where it occurs. [] when every id is unique. */
export function findCollisions(ids) {
  const at = new Map();
  let i = 0;
  for (const id of ids) {
    if (at.has(id)) at.get(id).push(i);
    else at.set(id, [i]);
    i++;
  }
  const out = [];
  for (const [id, indexes] of at) if (indexes.length > 1) out.push({ id, indexes });
  return out;
}
