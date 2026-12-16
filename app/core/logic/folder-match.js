/*
  Folders matched to students by name (WO-2.4): the app PROPOSES, the teacher confirms (rubricPrint §6).
  The Picker hands back a range of folders as { id, name }, named like "Adeyemi, Joy – Portfolio";
  matchFolders() says which folder each student's name agrees with, and which it cannot say. It writes
  nothing and decides nothing: the shell shows every proposal, the teacher ticks what is right, and the
  shell writes what she ticked.

  Core, because both forms set folders the same way (the owner, 2026-12-15, phase 2's decisions): written
  once here and synced to Planbook, not copied twice. THE CORE NEVER WRITES `folderId`
  (core-contract.md § 4, "The core never writes outside its block. It does not set `folderId`"; § 2a,
  "Setting a folder is a shell act"). This file returns proposals as values; it is never handed a store.

  ── WHEN A NAME AGREES ──

  A folder's name and a student's name agree when they are the same words after normalising, in the
  student's order (first then last) or the other (last then first):

    - case:          ADEYEMI = Adeyemi
    - accents:       José = Jose (decomposed, and the marks dropped)
    - apostrophes:   O'Brien = O’Brien = OBrien (dropped, so the name is one word either way)
    - punctuation:   every other mark is a space, so a comma, a full stop, a hyphen (Smith-Jones =
                     Smith Jones), and the separators - – — | : all fall away
    - spaces:        runs of them are one
    - trailing words: TRAILING_WORDS below ("Portfolio", "Folder") are dropped from the END of a folder's
                     name, one after another. The name as it stands is tried too, so a student whose last
                     word is one of them still matches a folder of their exact name.

  So "Adeyemi, Joy – Portfolio", "Joy Adeyemi" and "ADEYEMI JOY | folder" are all Joy Adeyemi.

  ── ONLY ONE-TO-ONE IS PROPOSED ──

  Matching on half a name is how one student's folder goes to another (siblings share a surname; two
  Marias share a first name), and a folder matched to the wrong student is a folder the wrong student can
  open. So there is no partial match, no nearest match, no edit distance, no nickname and no initial: a
  name agrees exactly, after normalising, or it does not. And a proposal is made only when exactly ONE
  folder and exactly ONE student agree with each other and with nothing else. Everything tangled goes to
  `ambiguous`, whole, never to `matched`:

    same_name         two or more students have the same name (in either order), with or without a
                      folder of that name in the pick: which of them it belongs to cannot be told
    several_folders   two or more folders agree with one student
    several_students  one folder agrees with two or more students who do not share a name (Lee Kim
                      and Kim Lee, read in the other order)
    several_each      a knot of both

  A group is everything connected through an agreeing name, so a folder that agrees with a student who
  shares a name with another is in that group too.

  ── WHAT IT IS HANDED, AND WHAT IT ANSWERS ──

  `folders`   [{ id, name }], the Picker's answer, in the order chosen. Each id is taken once.
  `students`  [{ id, first, last, folderId?, folderName? }]: EVERY STUDENT ON A CURRENT ROSTER, not the
              dropped (studentsOnRosters() below makes that list from the classes the caller hands it), so
              one range covering several classes works. Each id is taken once. Ids are opaque: compared,
              never read.

  It answers { matched, ambiguous, unmatchedFolders, unmatchedStudents }:

    matched            [{ folder, student, kind, heldBy }], in folder order. `kind` is
                         'sets'     the student has no folder yet
                         'changes'  the student has a DIFFERENT folder now (the shell shows old → new and
                                    leaves it unticked: a change is always the teacher's tick)
                         'repeats'  the student has this folder already
                       `heldBy` is every OTHER student handed in whose folderId is this folder already.
    ambiguous          [{ reason, folders, students }], one per group, in the order its first member was
                       handed in (folders first). Every folder and student in it is in no other list.
    unmatchedFolders   [{ folder, reason, heldBy }], in folder order. `reason` is 'no_student' (no student's
                       name agrees) or 'no_name' (the folder has no name to match on).
    unmatchedStudents  [{ student }], in the order handed in: no folder in the pick agrees with the name.

  Every folder handed in is in exactly one of matched, ambiguous and unmatchedFolders, so their folders
  add up to the number picked; every student is in exactly one of matched, ambiguous and
  unmatchedStudents. A folder or a student that is not an object with a string id, or a list that is not
  an array, throws a TypeError: the Picker and the roster always give both, so one that does not is a bug
  in the caller, and a thrown error means a bug (core-contract.md § 4).

  Pure: no DOM, storage, network or library, and no import (tools/check-core.mjs). Tested in
  tools/tests/folder-match.test.mjs.
*/

/* Words a folder's name may END with that are not part of the student's name. Lower case, as normalised. */
export const TRAILING_WORDS = Object.freeze(['portfolio', 'portfolios', 'folder', 'folders']);

const APOSTROPHES = /['‘’ʼ`´]/g;
const MARKS = /\p{M}/gu;
const NOT_A_LETTER_OR_DIGIT = /[^\p{L}\p{N}]+/gu;

/* A name as its words: accents and apostrophes gone, lower case, every other mark a space. */
export function nameWords(text) {
  const plain = String(text == null ? '' : text)
    .normalize('NFKD').replace(MARKS, '')
    .toLowerCase()
    .replace(APOSTROPHES, '')
    .replace(NOT_A_LETTER_OR_DIGIT, ' ')
    .trim();
  return plain ? plain.split(' ') : [];
}

/* The two ways round a student's name can be written: first last, and last first. None for no name. */
export function studentKeys(student) {
  const first = nameWords(student && student.first);
  const last = nameWords(student && student.last);
  const keys = new Set();
  if (!first.length && !last.length) return keys;
  keys.add(first.concat(last).join(' '));
  keys.add(last.concat(first).join(' '));
  return keys;
}

/* What a folder's name may be read as: the whole of it, then with each trailing word taken off the end. */
export function folderKeys(name) {
  const words = nameWords(name);
  const keys = new Set();
  if (!words.length) return keys;
  keys.add(words.join(' '));
  while (words.length > 1 && TRAILING_WORDS.includes(words[words.length - 1])) {
    words.pop();
    keys.add(words.join(' '));
  }
  return keys;
}

function list(value, what) {
  if (!Array.isArray(value)) throw new TypeError(what + ' is a list, not ' + typeof value);
  return value;
}

/* Each id once, in order, refusing anything that is not an object with a string id. */
function byIdOnce(items, what) {
  const out = [];
  const seen = new Set();
  for (const item of list(items, what)) {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || item.id === '') {
      throw new TypeError('every one of ' + what + ' has a string id');
    }
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

/*
  The students on any of `classes`' rosters, in class order and then roster order, each once: the list
  matchFolders() is handed. A student in `students` who is on none of these rosters (dropped) is left out,
  and a roster id with no student record is skipped. The caller decides which classes are current (the
  standalone hands in the classes that are not archived); the core does not know what archived means.
*/
export function studentsOnRosters(classes, students) {
  const byId = new Map();
  for (const s of list(students, 'students')) if (s && typeof s.id === 'string' && !byId.has(s.id)) byId.set(s.id, s);
  const out = [];
  const seen = new Set();
  for (const c of list(classes, 'classes')) {
    for (const id of Array.isArray(c && c.roster) ? c.roster : []) {
      if (seen.has(id) || !byId.has(id)) continue;
      seen.add(id);
      out.push(byId.get(id));
    }
  }
  return out;
}

/* See the header. */
export function matchFolders(folders, students) {
  const fs = byIdOnce(folders, 'folders');
  const ss = byIdOnce(students, 'students');
  const F = fs.length;

  /* One node per folder (0 … F-1) and per student (F …), joined whenever two agree. */
  const parent = Array.from({ length: F + ss.length }, (_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; }
    return i;
  };
  const join = (a, b) => { const ra = find(a); const rb = find(b); if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb); };

  /* Which students answer to each way of writing a name. Students who share one share a name. */
  const studentsByKey = new Map();
  ss.forEach((s, j) => {
    for (const key of studentKeys(s)) {
      if (!studentsByKey.has(key)) studentsByKey.set(key, []);
      studentsByKey.get(key).push(j);
    }
  });
  const sharesName = new Set();
  for (const group of studentsByKey.values()) {
    const distinct = [...new Set(group)];
    if (distinct.length < 2) continue;
    for (const j of distinct) { sharesName.add(j); join(F + distinct[0], F + j); }
  }

  /* Each folder, joined to every student it agrees with. */
  fs.forEach((f, i) => {
    for (const key of folderKeys(f.name)) {
      for (const j of studentsByKey.get(key) || []) join(i, F + j);
    }
  });

  /* The groups, in the order their first member was handed in. */
  const groups = new Map();
  for (let n = 0; n < parent.length; n++) {
    const root = find(n);
    if (!groups.has(root)) groups.set(root, { folders: [], students: [] });
    if (n < F) groups.get(root).folders.push(n);
    else groups.get(root).students.push(n - F);
  }

  const holders = (folderId, except) => ss.filter((s) => s !== except && s.folderId === folderId);
  const matched = [];
  const ambiguous = [];
  const unmatchedFolders = [];
  const unmatchedStudents = [];
  for (const g of groups.values()) {
    const nf = g.folders.length;
    const ns = g.students.length;
    if (nf === 1 && ns === 1) {
      const folder = fs[g.folders[0]];
      const student = ss[g.students[0]];
      const now = typeof student.folderId === 'string' ? student.folderId : '';
      const kind = !now ? 'sets' : now === folder.id ? 'repeats' : 'changes';
      matched.push({ folder, student, kind, heldBy: holders(folder.id, student) });
    } else if (nf === 1 && ns === 0) {
      const folder = fs[g.folders[0]];
      unmatchedFolders.push({ folder, reason: folderKeys(folder.name).size ? 'no_student' : 'no_name', heldBy: holders(folder.id, null) });
    } else if (nf === 0 && ns === 1) {
      unmatchedStudents.push({ student: ss[g.students[0]] });
    } else {
      const reason = g.students.some((j) => sharesName.has(j)) ? 'same_name'
        : ns === 1 ? 'several_folders'
          : nf === 1 ? 'several_students' : 'several_each';
      ambiguous.push({ reason, folders: g.folders.map((i) => fs[i]), students: g.students.map((j) => ss[j]) });
    }
  }
  return { matched, ambiguous, unmatchedFolders, unmatchedStudents };
}
