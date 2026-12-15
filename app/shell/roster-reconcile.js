/*
  A class list brought in again over a class that already has students (WO-1.11): the reconcile, as
  data. Pure functions over plain objects, with no DOM, storage, clock or random number, so every rule
  is proved in bare Node (tools/tests/roster-reconcile.test.mjs). It knows nothing of CSV: its rows are
  { id, first, last, folderId }, so WO-1.12's Planbook backup import comes through the same two calls
  roster-csv.js makes, planReconcile() and applyReconcile().

  Lifted from rubricPrint's app/year.js reconcile() and applyReconcile() (rubricPrint §20, §21), with its
  rules and its reasons.

  ── IT RECONCILES; IT NEVER REPLACES ──

  Matched on the id and nothing else. Same id, same student: kept, with the id they already have, and
  their idFrom untouched (a code drawn by this app stays a random code; an id typed by hand stays
  typed by hand). A new id is a new student. An id already in the year but not on this class's roster
  is that student joining the class: one student, in two classes, exists once (rubricPrint §20).

  A name that differs is a CHANGE, shown before anything is saved and then applied: most are a
  correction or a marriage; one is a file meant for a different class, and the teacher sees it and
  cancels. A folder that arrives where there was none, or a different one, is shown and applied. A
  blank folder cell never clears a folder: no folder in a file is not "no folder".

  ── NAMED AND KEPT, NEVER DELETED ──

  An id on the class roster and not in the file is taken off the roster and KEPT in `students`, with
  its id and folder exactly as they were. A sheet already printed for that student may still come back
  in a scan, and a student who is not in `students` at all turns that sheet into `unknown_student`
  (rubricPrint §20; data-model.md "A student is never deleted while a sheet may be out";
  core-contract.md § 2a). Every one is named in the plan, so the screen shows them before saving.

  ── A ROW WITH NO ID CANNOT BE RECONCILED ──

  Arithmetic, not policy (rubricPrint's words): the id is the only thing there is to match on, so a row
  without one cannot be told apart from a student already in the class. Minting a code for it would
  give a second permanent id to a child who may already have one on paper (rubricPrint §21: the failure
  WO-1.11 exists for). Matching on the name instead is refused too: two students can share a name, and
  one's work would file into the other's folder. So a row with no id is put in `noId`, and the caller
  refuses the file, naming the rows. The one exception is a class with NO students yet: there is nobody
  to match against, so a row with no id is a new student and gets a code like any first import (the
  caller draws it, as a confirmed act, and hands it to applyReconcile()).

  ── ONE PLAN, ONE WRITE ──

  planReconcile() reads and draws nothing. applyReconcile() is called inside the caller's one
  store.update(), and checks everything it needs before it changes anything, because the store saves
  whatever a mutation had done when it threw.
*/

function studentsOf(doc) { return doc && Array.isArray(doc.students) ? doc.students : []; }
function classesOf(doc) { return doc && Array.isArray(doc.classes) ? doc.classes : []; }
function text(v) { return v == null ? '' : String(v); }

/*
  What bringing `rows` into the class `classId` would do, against `doc` as it is. Returns:

    classId, className
    canMint     true when the class has no students yet, so a row with no id is a new student
    entries     one per row, in file order: { row, id, status, student, rename, folder, classNames }
                  status   'new'    no student in the year has this id (or no id, when canMint)
                           'same'   on this roster already
                           'joins'  a student in the year, not on this roster: they join it
                           'no_id'  no id, and the class has students: cannot be matched
                  student  the student record it matches (absent for 'new' and 'no_id')
                  rename   { from: { first, last }, to: { first, last } } when the name differs
                  folder   { from, to } when the row brings a folder the student does not have
                  classNames  for 'joins': the classes the student is in now
    removed     { id, student } for every id on the roster that is not in the file, in roster order
    noId        the entries whose status is 'no_id'
    repeated    ids that occur in more than one row (the caller refuses these, as WO-1.9 does)
    counts      { added, joined, renamed, folders, removed, unchanged }
    changes     how many things would change: 0 means the file matches the class exactly

  Throws when the class is not in the document: the caller found it there, so its absence is a bug.
*/
export function planReconcile(doc, classId, rows) {
  const cls = classesOf(doc).find((c) => c && c.id === classId);
  if (!cls) throw new Error('planReconcile: no class with that id in this year');
  const roster = Array.isArray(cls.roster) ? cls.roster : [];
  const onRoster = new Set(roster);
  const byId = new Map(studentsOf(doc).map((s) => [s && s.id, s]));
  const canMint = roster.length === 0;

  const entries = (Array.isArray(rows) ? rows : []).map((row) => {
    const id = text(row && row.id);
    if (!id) return { row, id: '', status: canMint ? 'new' : 'no_id' };
    const student = byId.get(id);
    if (!student) return { row, id, status: 'new' };
    const entry = { row, id, status: onRoster.has(id) ? 'same' : 'joins', student };
    const to = { first: text(row.first), last: text(row.last) };
    const from = { first: text(student.first), last: text(student.last) };
    if (from.first !== to.first || from.last !== to.last) entry.rename = { from, to };
    const folder = text(row.folderId);
    if (folder && folder !== text(student.folderId)) entry.folder = { from: text(student.folderId), to: folder };
    if (entry.status === 'joins') {
      entry.classNames = classesOf(doc)
        .filter((c) => c && Array.isArray(c.roster) && c.roster.includes(id)).map((c) => text(c.name));
    }
    return entry;
  });

  const inFile = new Set(entries.filter((e) => e.id).map((e) => e.id));
  const seen = new Set();
  const removed = [];
  for (const id of roster) {
    if (inFile.has(id) || seen.has(id)) continue;
    seen.add(id);
    removed.push({ id, student: byId.get(id) || null });
  }

  const counted = new Map();
  for (const e of entries) if (e.id) counted.set(e.id, (counted.get(e.id) || 0) + 1);
  const repeated = [...counted].filter(([, n]) => n > 1).map(([id]) => id);

  const counts = {
    added: entries.filter((e) => e.status === 'new').length,
    joined: entries.filter((e) => e.status === 'joins').length,
    renamed: entries.filter((e) => e.rename).length,
    folders: entries.filter((e) => e.folder).length,
    removed: removed.length,
    unchanged: entries.filter((e) => e.status === 'same' && !e.rename && !e.folder).length,
  };
  return {
    classId, className: text(cls.name), canMint, entries, removed,
    noId: entries.filter((e) => e.status === 'no_id'), repeated, counts,
    changes: counts.added + counts.joined + counts.renamed + counts.folders + counts.removed,
  };
}

/*
  A probable id typed by hand, met by the file it replaced (WO-1.15). Say CSV student `1001` had their id
  edited by hand to `K7M3QX` (WO-1.10, `idFrom: "manual"`), and the original file is brought in again:
  `1001` reads as a new student with no folder, and `K7M3QX` is taken off the roster. One child, two
  records, shown only as one add and one removal. So each student the plan takes off the roster whose id
  was typed by hand is paired with a NEW row in the file under the same name, if there is one: the
  same comparison as `rename` above, field by field and exact, so a pair is never claimed on a looser
  match than a name change is. Each new row is paired at most once, in file order.

  Returns [{ editedId, fileId, student, row }], in roster order: `editedId` the id typed by hand,
  `fileId` the file's id for the same name, `student` the record taken off, `row` the file's row. A
  warning, never a refusal: the teacher may mean it (two students can share a name). Read-only, and
  called only by the CSV import: roster-planbook.js does not ask it.
*/
export function probableIdEdits(plan) {
  const added = plan.entries.filter((e) => e.status === 'new' && e.id);
  const used = new Set();
  const pairs = [];
  for (const r of plan.removed) {
    const s = r.student;
    if (!s || s.idFrom !== 'manual') continue;
    const e = added.find((x) => !used.has(x)
      && text(x.row && x.row.first) === text(s.first) && text(x.row && x.row.last) === text(s.last));
    if (!e) continue;
    used.add(e);
    pairs.push({ editedId: r.id, fileId: e.id, student: s, row: e.row });
  }
  return pairs;
}

/*
  The plan, applied to `doc` in place: call it inside store.update(). `opts`:

    idFrom   how a new student's id was set when the row brought one: 'csv' (the default) or, for
             WO-1.12, 'planbook'
    codes    a Map from an entry with no id to the random code drawn for it, as a confirmed act, by the
             caller (roster-csv.js buildImport()). Needed only when the class had no students.

  The roster afterwards: every student it held who is in the file, in the order they were, then the
  students joining it and the new ones, in file order. Returns what it did, by id:
  { classId, added, joined, renamed, folders, removed, kept }.

  Refuses (throws, before it changes anything) a plan with rows it cannot match, a repeated id, a row
  with no id and no code, or a class no longer in the document: each is a caller that skipped its
  checks, and the store would save a half-done change.
*/
export function applyReconcile(doc, plan, opts = {}) {
  const idFrom = opts.idFrom || 'csv';
  const codes = opts.codes instanceof Map ? opts.codes : new Map();
  const cls = classesOf(doc).find((c) => c && c.id === plan.classId);
  if (!cls) throw new Error('applyReconcile: the class is no longer in this year');
  if (plan.noId.length) throw new Error('applyReconcile: rows with no id cannot be matched to this class');
  if (plan.repeated.length) throw new Error('applyReconcile: an id occurs in more than one row');
  for (const e of plan.entries) {
    if (e.status === 'new' && !e.id && !codes.get(e)) throw new Error('applyReconcile: a new row has no id and no code');
  }
  if (!Array.isArray(doc.students)) doc.students = [];
  const byId = new Map(doc.students.map((s) => [s && s.id, s]));
  for (const e of plan.entries) {
    if (e.status !== 'new' && !byId.has(e.id)) throw new Error('applyReconcile: a matched student is no longer in this year');
  }

  const done = { classId: plan.classId, added: [], joined: [], renamed: [], folders: [], removed: [], kept: [] };
  const fileIds = [];
  for (const e of plan.entries) {
    if (e.status === 'new') {
      const id = e.id || codes.get(e);
      /* Field by field, never a spread of the row (data-model.md: a student holds what it says). */
      const student = { id, idFrom: e.id ? idFrom : 'random', first: text(e.row.first), last: text(e.row.last) };
      if (text(e.row.folderId)) student.folderId = text(e.row.folderId);
      doc.students.push(student);
      done.added.push(id);
      fileIds.push(id);
      continue;
    }
    const s = byId.get(e.id);
    if (e.rename) {
      s.first = e.rename.to.first;
      s.last = e.rename.to.last;
      done.renamed.push(e.id);
    }
    if (e.folder) {
      s.folderId = e.folder.to;
      /* The name the Picker gave the old folder is not this folder's name. */
      delete s.folderName;
      done.folders.push(e.id);
    }
    if (e.status === 'joins') done.joined.push(e.id);
    else done.kept.push(e.id);
    fileIds.push(e.id);
  }

  const leaving = new Set(plan.removed.map((r) => r.id));
  const roster = (Array.isArray(cls.roster) ? cls.roster : []).filter((id) => !leaving.has(id));
  const held = new Set(roster);
  for (const id of fileIds) {
    if (held.has(id)) continue;
    roster.push(id);
    held.add(id);
  }
  cls.roster = roster;
  done.removed = plan.removed.map((r) => r.id);
  return done;
}
