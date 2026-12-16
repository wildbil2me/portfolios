/*
  Folders matched to students, the shell's half (WO-2.4): what the Picker returned, planned against the
  year, and the one write of what the teacher ticked. The matching itself is the core's
  (app/core/logic/folder-match.js, matchFolders()): it proposes and writes nothing. This file builds what
  the dialog shows from its answer, and saves. Pure functions over the year document and a store handed
  in, with no DOM, so every rule is proved in bare Node (tools/tests/folder-setup.test.mjs). The dialog
  that draws it is roster.js's "Set up folders" section.

  Shaped like roster-reconcile.js and roster-id-edit.js: a plan that reads and writes nothing, then ONE
  store.update() that plans again against the year as it is at the press and writes only if the plan is
  the one the teacher saw.

  ── THE APP PROPOSES, THE TEACHER CONFIRMS (rubricPrint §6; phase 2's first rule) ──

  No folder lands on a student unless the teacher saw that pairing and left it ticked, or chose it by hand:

    - A proposal that SETS a folder (the student has none) or REPEATS one (the same folder again) starts
      ticked. Saving a repeat writes the same id, and the name the Picker gives the folder now.
    - A proposal that CHANGES a folder (the student has a different one) starts UNTICKED, always, and is
      shown old → new. Ticking it by default would be the silent re-point rubricPrint §15 warns of: the
      new folder may be the wrong one, and the old one may be where this term's work already is.
    - An unsure (ambiguous) student, or one with no folder in the pick, may be given by hand any picked
      folder the app could not pair: the folders with no student and the unsure ones. One folder, one
      student: a folder chosen for two is refused by name, and nothing is saved.
    - A proposal whose folder ANOTHER student holds in the store now (any student in the year document,
      the dropped and other classes' included) starts UNTICKED, whatever its kind, under a caution naming
      the holder, and the menus mark such a folder. Saving is refused, by name, if any folder would be
      held by two students AFTER the save; moving the holder off it in the same save is not a clash.

  ── WHAT IS WRITTEN ──

  `folderId` and `folderName` on each student ticked or chosen, and nothing else on the student: never
  `first` or `last` (the folder's name is not the student's name; it is kept only to show it), never an id.
  A folder the Picker gave no name gets no `folderName` (a name kept from an earlier folder would be
  another folder's name). Cancel writes nothing, because nothing before saveFolderSetup() writes.

  ── WHO IS MATCHED, AND WHO IS LISTED ──

  The core is handed every student on the roster of a class that is not archived (studentsOnRosters()),
  so a range of folders covering several classes matches across all of them. Every proposal is grouped
  under a class, the one Set up folders was opened from first: a student in two classes is listed once,
  under that class if they are in it, else under their first. A student with no folder in the pick is
  LISTED only if they are in the class it was opened from or in a class the pick matched someone in: the
  other classes' students are counted, not listed, because a range of one class's folders says nothing
  about the other four.
*/

import { matchFolders, studentsOnRosters } from '../core/logic/folder-match.js';
import { displayName, plural } from './roster-csv.js';

function classesOf(doc) { return doc && Array.isArray(doc.classes) ? doc.classes : []; }
function studentsOf(doc) { return doc && Array.isArray(doc.students) ? doc.students : []; }

/* The classes that are current: every one not archived (data-model.md, `archived`). */
function currentClasses(doc) { return classesOf(doc).filter((c) => c && !c.archived); }

/*
  What the folders `folders` ([{ id, name }], the Picker's answer) would do in `doc`, opened from the class
  `classId`. Reads and writes nothing. Returns:

    docId, year, classId, className, folders   what it was planned against
    result        matchFolders()'s answer
    groups        [{ classId, className, rows }], the opened class first: each row one `matched` entry,
                  { student, folder, kind, heldBy, classNames, holders }. `holders` is every OTHER student
                  in the year document holding that folder now (see `holders` below); `heldBy` is the
                  core's, which sees only the pool it was handed
    holders       Map from a picked folder's id to every student in the year document's `students` whose
                  folderId it is now: the dropped, and those in classes the pick never touched, included
    ambiguous     result.ambiguous that are shown (every one with a folder; one with none only if it
                  touches a listed class), each student with their classNames
    unmatchedFolders  result.unmatchedFolders
    unmatchedStudents [{ student, classNames }] listed (see the header); `othersUnlisted` counts the rest
    handStudents  [{ student, classNames, unsure }]: the ambiguous students shown, then the listed
                  unmatched; each may be given a folder by hand. `unsure` is the ambiguous reason, or ''.
    handFolders   the folders that may be given by hand: every picked folder not in `matched`, in the
                  order picked
    counts        { picked, matched, unsure, noStudent } in folders: matched + unsure + noStudent = picked
*/
export function planFolderSetup(doc, folders, classId) {
  const current = currentClasses(doc);
  const pool = studentsOnRosters(current, studentsOf(doc));
  const result = matchFolders(Array.isArray(folders) ? folders : [], pool);
  const opened = current.find((c) => c.id === classId) || null;

  const memberOf = new Map();
  for (const c of current) {
    for (const id of Array.isArray(c.roster) ? c.roster : []) {
      if (!memberOf.has(id)) memberOf.set(id, []);
      if (!memberOf.get(id).includes(c)) memberOf.get(id).push(c);
    }
  }
  const classesFor = (s) => memberOf.get(s.id) || [];
  const namesFor = (s) => classesFor(s).map((c) => String(c.name == null ? '' : c.name));
  const homeOf = (s) => {
    const cs = classesFor(s);
    return (opened && cs.includes(opened)) ? opened : cs[0] || null;
  };

  /* The class groups, the opened class first, then the year's order. */
  const order = opened ? [opened].concat(current.filter((c) => c !== opened)) : current.slice();
  const byClass = new Map(order.map((c) => [c, []]));
  for (const m of result.matched) {
    const home = homeOf(m.student);
    if (home) byClass.get(home).push(Object.assign({}, m, { classNames: namesFor(m.student) }));
  }
  const groups = order.filter((c) => byClass.get(c).length)
    .map((c) => ({ classId: c.id, className: String(c.name == null ? '' : c.name), rows: byClass.get(c) }));

  /* The classes whose students are listed: the opened one, and any the pick matched or was unsure in. */
  const listed = new Set(opened ? [opened] : []);
  for (const m of result.matched) classesFor(m.student).forEach((c) => listed.add(c));
  for (const a of result.ambiguous) {
    if (a.folders.length) a.students.forEach((s) => classesFor(s).forEach((c) => listed.add(c)));
  }
  const inListed = (s) => classesFor(s).some((c) => listed.has(c));

  const ambiguous = result.ambiguous
    .filter((a) => a.folders.length || a.students.some(inListed))
    .map((a) => Object.assign({}, a, { students: a.students.map((s) => ({ student: s, classNames: namesFor(s) })) }));
  const unmatchedStudents = result.unmatchedStudents.filter((u) => inListed(u.student))
    .map((u) => ({ student: u.student, classNames: namesFor(u.student) }));

  const handStudents = [];
  for (const a of ambiguous) for (const s of a.students) handStudents.push(Object.assign({ unsure: a.reason }, s));
  for (const u of unmatchedStudents) handStudents.push(Object.assign({ unsure: '' }, u));

  const matchedFolders = new Set(result.matched.map((m) => m.folder.id));
  const picked = [];
  const seen = new Set();
  for (const f of Array.isArray(folders) ? folders : []) {
    if (!f || seen.has(f.id)) continue;
    seen.add(f.id);
    picked.push(f);
  }
  const handFolders = picked.filter((f) => !matchedFolders.has(f.id));

  /* Who holds each picked folder in the store now: every student in the year, dropped or in a class the
     pick never touched as well, not only the pool matchFolders() was handed (its `heldBy` covers only
     those). A proposal's own student is not a holder of their own row. */
  const holders = new Map();
  for (const s of studentsOf(doc)) {
    if (!s || !s.folderId || !seen.has(s.folderId)) continue;
    if (!holders.has(s.folderId)) holders.set(s.folderId, []);
    holders.get(s.folderId).push(s);
  }
  const othersHolding = (folderId, student) => (holders.get(folderId) || []).filter((s) => s.id !== student.id);
  for (const g of groups) for (const r of g.rows) r.holders = othersHolding(r.folder.id, r.student);

  const unsure = result.ambiguous.reduce((n, a) => n + a.folders.length, 0);
  return {
    docId: doc ? doc.docId : null, year: doc ? doc.year : null,
    classId, className: opened ? String(opened.name == null ? '' : opened.name) : '',
    folders: picked, result, groups, ambiguous, unmatchedFolders: result.unmatchedFolders, unmatchedStudents, holders,
    othersUnlisted: result.unmatchedStudents.length - unmatchedStudents.length,
    handStudents, handFolders,
    counts: { picked: picked.length, matched: result.matched.length, unsure, noStudent: result.unmatchedFolders.length },
  };
}

/* The ticks a plan starts with: every proposal that sets or repeats a folder, by student id. Never a change,
   and never a folder another student holds in the store now, whatever its kind: ticking it would leave
   two students on one folder. */
export function defaultTicks(plan) {
  const ticked = new Set();
  for (const g of plan.groups) {
    for (const r of g.rows) {
      if (r.holders && r.holders.length) continue;
      if (r.kind === 'sets' || r.kind === 'repeats') ticked.add(r.student.id);
    }
  }
  return ticked;
}

/* A plan as a string to compare: equal strings mean the year would be offered exactly what was shown. */
export function planKey(plan) {
  return JSON.stringify([
    plan.docId, plan.year, plan.classId,
    plan.groups.map((g) => [g.classId, g.rows.map((r) => [r.folder.id, r.student.id, r.kind, r.student.folderId || ''])]),
    plan.ambiguous.map((a) => [a.reason, a.folders.map((f) => f.id), a.students.map((s) => s.student.id)]),
    plan.unmatchedFolders.map((u) => u.folder.id),
    plan.handStudents.map((h) => [h.student.id, h.student.folderId || '']),
    plan.folders.map((f) => [f.id, (plan.holders.get(f.id) || []).map((s) => s.id)]),
  ]);
}

/*
  The teacher's choices, checked against the plan: `choices` is { ticked: Set of student ids, byHand: Map
  from student id to folder id ('' or absent for none) }. Writes nothing. Returns { ok: true, writes } or
  { ok: false, code, message, folderId, studentIds }:

    folder_twice   one folder is chosen by hand for two or more students
    folder_held    a ticked proposal or a hand choice gives a student a folder that another student in the
                   year document still holds after the save (not moved off it in this same save)

  `writes` is [{ studentId, name, folderId, folderName, kind, byHand }] in the order shown: the ticked
  proposals, class by class, then the folders chosen by hand. A tick on a student who is not a proposal,
  or a folder by hand that is not one of the plan's handFolders, for a student who is not one of its
  handStudents, is ignored: the dialog cannot make one.
*/
export function checkChoices(plan, choices) {
  const ticked = choices && choices.ticked instanceof Set ? choices.ticked : new Set();
  const byHand = choices && choices.byHand instanceof Map ? choices.byHand : new Map();
  const writes = [];
  for (const g of plan.groups) {
    for (const r of g.rows) {
      if (!ticked.has(r.student.id)) continue;
      writes.push({ studentId: r.student.id, name: displayName(r.student), folderId: r.folder.id,
        folderName: r.folder.name || '', kind: r.kind, byHand: false });
    }
  }
  const offered = new Map(plan.handFolders.map((f) => [f.id, f]));
  const takers = new Map();
  for (const h of plan.handStudents) {
    const folderId = byHand.get(h.student.id);
    if (!folderId || !offered.has(folderId)) continue;
    if (!takers.has(folderId)) takers.set(folderId, []);
    takers.get(folderId).push(h.student);
    const folder = offered.get(folderId);
    const now = h.student.folderId || '';
    writes.push({ studentId: h.student.id, name: displayName(h.student), folderId, folderName: folder.name || '',
      kind: !now ? 'sets' : now === folderId ? 'repeats' : 'changes', byHand: true });
  }
  for (const [folderId, students] of takers) {
    if (students.length < 2) continue;
    const folder = offered.get(folderId);
    const names = students.map((s) => displayName(s) || 'a student with no name');
    return {
      ok: false, code: 'folder_twice', folderId, studentIds: students.map((s) => s.id),
      message: '“' + (folder.name || 'A folder with no name') + '” is chosen for ' + names.slice(0, -1).join(', ')
        + ' and ' + names[names.length - 1] + '. A folder belongs to one student: choose it for one of them. '
        + 'Nothing has been saved.',
    };
  }

  /* The store as it would be AFTER the save: a folder written to a student is a clash if another student
     still holds it then. One who is moved off it in this same save (their own tick or hand choice of a
     different folder) no longer holds it. Two writes of one folder cannot reach here: a proposal's folder
     is never offered by hand, and two hand choices of one folder are folder_twice above. */
  const writtenTo = new Map(writes.map((w) => [w.studentId, w.folderId]));
  const folderNames = new Map(plan.folders.map((f) => [f.id, f.name || '']));
  for (const w of writes) {
    const stay = (plan.holders.get(w.folderId) || [])
      .filter((s) => s.id !== w.studentId && !writtenTo.has(s.id));
    if (!stay.length) continue;
    const holderNames = stay.map((s) => displayName(s) || 'a student with no name');
    const folder = folderNames.get(w.folderId) || 'A folder with no name';
    return {
      ok: false, code: 'folder_held', folderId: w.folderId,
      studentIds: stay.map((s) => s.id).concat([w.studentId]),
      message: '“' + folder + '” is already the folder of ' + andList(holderNames) + ', so it cannot be given to '
        + (w.name || 'a student with no name') + ' as well. A folder belongs to one student: leave it with ' + andList(holderNames)
        + ', or give ' + (holderNames.length === 1 ? 'them' : 'each of them') + ' another folder in this same save. '
        + 'Nothing has been saved.',
    };
  }
  return { ok: true, writes };
}

/* "A", "A and B", "A, B and C". */
function andList(names) {
  return names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}

/*
  SAVE: the plan made again against the year as it is now and, only if it is the plan the teacher saw and
  her choices are clean, `folderId` and `folderName` written on each chosen student in ONE store.update()
  (one save, `rev` up by one). Returns { ok: true, writes, counts: { sets, changes, repeats } } or
  { ok: false, code, message }:

    no_year        no year is open
    changed        the year changed under the dialog (another class list, a folder set, a year switch):
                   `plan` is the new plan, for the dialog to show again
    folder_twice   checkChoices()'s refusals: one folder chosen for two students, or a folder another
    folder_held    student holds in the year now, given to a second (checked again here, at the press)
    nothing        nothing is ticked or chosen
    not_saved      the store refused the change (a read-only window, a year being opened)

  On every refusal nothing is called on the store.
*/
export function saveFolderSetup(store, plan, choices) {
  const doc = store.getDoc();
  if (!doc) {
    return { ok: false, code: 'no_year', message: 'No school year is open, so there is nowhere to save these '
      + 'folders. Nothing has been saved.' };
  }
  const again = planFolderSetup(doc, plan.folders, plan.classId);
  if (planKey(again) !== planKey(plan)) {
    return { ok: false, code: 'changed', plan: again, message: 'The school year changed while this was open, so '
      + 'nothing has been saved. The folders are matched again against the year as it is now: check them, then '
      + 'save.' };
  }
  const checked = checkChoices(again, choices);
  if (!checked.ok) return checked;
  const writes = checked.writes;
  if (!writes.length) {
    return { ok: false, code: 'nothing', message: 'Nothing is ticked, so there is nothing to save. Nothing has been saved.' };
  }
  try {
    store.update((d) => {
      const byId = new Map(studentsOf(d).map((s) => [s && s.id, s]));
      for (const w of writes) {
        const s = byId.get(w.studentId);
        s.folderId = w.folderId;
        if (w.folderName) s.folderName = w.folderName;
        else delete s.folderName;
      }
    });
  } catch (e) {
    return { ok: false, code: 'not_saved', message: String(e && e.message ? e.message : e) };
  }
  const counts = { sets: 0, changes: 0, repeats: 0 };
  for (const w of writes) counts[w.kind]++;
  return { ok: true, writes, counts };
}

/* What a save did, in one sentence for the Roster screen and the live region. */
export function savedWords(out) {
  const n = out.writes.length;
  const bits = [];
  if (out.counts.sets) bits.push(out.counts.sets + ' new');
  if (out.counts.changes) bits.push(out.counts.changes + ' changed');
  if (out.counts.repeats) bits.push(out.counts.repeats + ' the same as before');
  return 'Saved the folders of ' + plural(n, 'student', 'students') + ' (' + bits.join(', ') + ').';
}
