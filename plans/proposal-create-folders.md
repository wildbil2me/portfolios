# Proposal: create the missing portfolio folders, named the teacher's way

**Status** ACCEPTED — 2026-12-16, **Ship 2** (roadmap Phase 6). The owner settled the five decisions below.
Its two follow-up questions were settled the same day (§ Settled after). It becomes a work order, **WO-6.x**, in a Phase 6
file when that phase opens. Optional sharing is a separate line in Phase 8.

## Why

Today every student folder has to exist before the app can use it: Set up folders… finds folders, and it
never makes one (DESIGN.md § Direction: "nothing is moved or created"). That suits the owner, who already
has folders. It doesn't suit **a teacher starting fresh** (Phase 8), who would have to make thirty folders
by hand and name them exactly as the matcher expects, or **a new class or a mid-year arrival**, where the
folder is one more chore before the cover sheet can print.

The `drive.file` scope already allows it: an app may create files and folders, and it keeps full access to
what it created. No new scope, no new consent screen.

## What it does

On a class's Roster screen, a new action, **Create missing folders…**, opens one dialog:

1. **Where: one parent folder for the year, and a subfolder per class by default.**
   - **The parent.** Pick it once with the Picker, or let the app make "Portfolios 2026-27" at the top of
     My Drive. It is remembered for the year, so the next class's run doesn't ask again.
   - **The class subfolder** is named by the class label ("Period 3"). The app creates it the first time,
     tags it, and reuses it after that.
   - **No subfolders, as an option:** student folders go straight into the parent.
   - **A student in two classes** gets one folder, in the class whose dialog made it first. After that they
     have a `folderId`, so the other class's run skips them.
2. **The naming pattern, one for the whole year.** It's a text field with tokens, and it's prefilled with
   the owner's likely pattern, `{last}, {first} – Class of {grad}`.
   - The tokens are `{first}`, `{last}`, `{class}` (the class label), `{year}` (the year document's year)
     and **`{grad}`, the student's graduation year**. These follow DESIGN.md's file-naming pattern, plus
     `{grad}`.
   - The pattern must contain `{first}` and `{last}`.
   - A live preview shows three of the class's students' folder names.
   - A student the pattern can't name, for example one with `{grad}` in the pattern and no graduation year
     recorded, is listed as needing it, not skipped silently.
3. **Who.** The current roster's students with **no `folderId`** are listed, each ticked by default, with
   the name their folder will get. Students who already have a folder aren't listed: this never re-points
   anyone. Dropped students are left out.
4. **Create.** Folders are created one at a time, with progress shown ("12 of 27"). Then `folderId` and
   `folderName` are written for every student whose folder was created, **in one save**. Any that fail
   are listed by name with Google's reason, and a re-run finishes the job.

The pattern and the parent are saved in the year document's settings. The same pattern is the one Set up
folders… reads names with.

## The rules that keep it safe

- **The name and the student come from the same record**, so a created folder can't be given to the wrong
  student, which matching could do. That's why this isn't 🚩, unlike WO-2.3/2.4. The teacher still sees
  every name before anything is created (Phase 2 rule 1).
- **Never two folders for one student.**
  - Only students with no `folderId` are offered.
  - Each folder the app creates, class subfolders included, carries a private Drive tag (`appProperties`)
    with the record id. A re-run after a crash or a lost connection first lists its own tagged folders,
    which `drive.file` allows, and reuses them instead of creating a second.
  - **The limit:** the app can't see folders the teacher made by hand inside the parent (the spike: picking
    a parent grants nothing inside it). So the dialog says plainly: *if some students already have folders,
    run Set up folders… first.* It also links to it.
- **The names round-trip.** Every created name has to match back to its student through `matchFolders()`,
  so a later Set up folders… over the same range proposes the same pairings. The preview checks this
  before Create is allowed, and names any student whose name wouldn't match back, with why. The owner's
  pattern needs the suffix change to the matcher (§ Settled after, B).
- **Created folders are private to the teacher.** Nobody else can see them until they're shared. That's
  right for a teacher keeping them as records; for a digital passback, see § Sharing.
- **No student data in an address.** Folder names and tags go in request bodies to Google's API, as the
  Picker and uploads already do (WO-1.5). The new calls are listed in `tools/tests/addresses.test.mjs`.

## Not in it

- **Sharing the folders with students.** It's a separate roadmap line; see § Sharing.
- Renaming or moving existing folders. Changing the pattern later doesn't rename what already exists.
- Folders inside a student's folder (DESIGN.md § Subfolders stays as it is).

## The owner's decisions, 2026-12-16

1. **Ship 2.** The owner's own classes already have folders, so Ship 1 doesn't need this.
2. **One parent per year, with a subfolder per class as the default.** Putting everything in the parent
   is an option.
3. **One pattern for the whole year.**
4. **The pattern will most likely be the name and the graduation year.** This led to § Settled after.
5. **Sharing through the app is optional, and goes on the roadmap** (Phase 8). Some teachers will keep the
   folders as their own records; others will use them as a digital passback. Both are worthy uses. Sharing
   stays the teacher's responsibility, and at some stage the app should make it easier.

## Settled after, 2026-12-16 (the owner's answers to A and B)

**A. The graduation year: a class default, overridden per student.**
- A class carries a graduation year, set once, since most classes are one grade.
- A student can override it, for mixed-year classes.
- `{grad}` resolves student → class, the same order DESIGN.md's file naming uses (student → class →
  settings).
- A CSV "Graduation year" / "Class of" / "Grad" column fills the student's own value.
- A student whose class and record both lack a graduation year is listed as needing one, never skipped.
- This is new student data, so data-model.md's "no student data beyond names and ids" is reworded to allow a
  graduation year (still no grades or contacts).
- **No roster source has to carry it**, Planbook backups included. `{grad}` is only a token: a teacher who
  uses it sets the class's year once and overrides the odd student, and a teacher who doesn't use it never
  needs one.

**B. The matcher: the student's name, then an optional suffix.**
- A folder name is **the name part**, then **an optional suffix**, both set once for the year.
  - **The name part:** "Last, First" or "First Last". The matcher already reads either.
  - **The suffix:** free text with tokens, e.g. `– Class of {grad}`, `– Portfolio`, `– {class}`.
- `matchFolders()` gains one optional parameter, the suffix. It strips the suffix from the end of a folder
  name, then matches the name as today. Tokens in the suffix are read loosely:
  - `{grad}` reads as any four-digit year.
  - `{class}` reads as any of the year's class labels.
  - `{year}` reads as the year document's year.
- With no suffix, the matcher behaves exactly as now, so WO-2.4's tests stand.
- It is one row's worth of change to core-contract.md § 1, and it may be cut as its own small core work
  order ahead of the create-folders one.
- **Text before the name** (a prefix) isn't supported. Such a folder lands under "No student", where the
  teacher pairs it by hand. A prefix can be added the same way later if a tester asks for it.
- **The graduation year isn't compared at first.** Two same-name students stay "unsure", as now.
- The default for the owner: name part "Last, First", suffix `– Class of {grad}`.

So the dialog's "naming pattern" field (§ What it does, step 2) becomes **two settings: the name order and
the suffix**. `folderNameFor()` takes them, and the pattern-level `{first}`/`{last}` rule falls away.

## Sharing (the Phase 8 line)

This is optional and **off by default**. It's for a teacher who wants each student to see their own folder
(the digital passback), and it's not needed for a teacher who keeps the folders as records. When it's cut:
- **It needs each student's email.** A Planbook backup already carries them, and a CSV could have an email
  column; today the CSV import shows it as "Not imported". That reverses data-model.md's "no contacts" rule,
  so it is the owner's decision at the time, with `docs/FERPA.md` (Phase 8) saying what is stored and why.
- **It's the step where a wrong pairing becomes exposure** (ROADMAP § The risk). It shows every
  student → email → folder before sharing anything, shares as viewer only, and never shares a folder the
  teacher didn't confirm.
- `drive.file` allows the app to share what it created. Sharing a folder the teacher made by hand may be
  refused under `drive.file`, and needs testing first.

## Draft work order (WO-6.x, once Phase 6 opens)

**Size** M (L if the matcher's suffix is folded in) · **Depends on** WO-2.4 (the matcher, and the dialog and one-save
pattern), WO-2.7 (the "No folder yet" counts this action fixes), and the matcher-suffix work order if cut separately

**Acceptance (draft)**
- [ ] A spike line first: under `drive.file`, on the live site, the app creates a folder inside a picked
      parent, then a subfolder inside that, then uploads a file into the subfolder after a reload. This is
      expected to work, because uploads into picked folders already do. If it doesn't, stop and revise.
- [ ] `folderNameFor(order, suffix, student, cls, year)` in `app/core/logic/` is pure and imports nothing.
      It is tested on both name orders, every suffix token, accents and apostrophes, `{grad}` from the
      class, overridden by the student, and missing from both (the student is named as needing it), and
      characters Drive rejects or trims.
- [ ] `matchFolders()` with a suffix strips it and matches as before; with none, every WO-2.4 test passes
      unchanged.
- [ ] Every name the default pattern makes matches back to its student through `matchFolders()`, for a
      30-student class including `O'Brien`, `Smith-Jones` and `José`. A pattern that wouldn't round-trip
      is refused before Create, naming the students it fails for.
- [ ] The class subfolder is created once and reused, and is found by its tag after a reload. "No
      subfolders" puts student folders straight in the parent.
- [ ] Only current students without `folderId` are offered; dropped students and students with folders
      never are. A student in two classes gets one folder.
- [ ] Created folders are written in one save (`rev` up by one). A failure part-way saves what was made and
      lists the rest by name. A re-run reuses the app's own tagged folders and never makes a second folder
      for a student.
- [ ] No name, record id or token appears in any address. `addresses.test.mjs` lists the new calls.
- [ ] 🙋 The owner, on the live site, with a test roster:
  - creates a class's folders under the year's parent;
  - checks the names and the class subfolder in Drive;
  - runs Set up folders… over them and gets every one back as the same folder;
  - re-runs Create missing folders… and gets "nothing to create".
- [ ] `node tools/test.mjs` passes, and the conformance check shows no new violation.

**When it's cut, also change:**
- `docs/DESIGN.md` § Direction: "nothing is moved or created" becomes "nothing existing is moved, and
  folders are created only when the teacher asks for the missing ones". § Students gains the folder-name
  pattern and `{grad}` beside the file-name pattern.
- `docs/data-model.md`: `gradYear` on the class and the student, the year's folder settings (the name
  order, the suffix, the parent id, and the class subfolder ids), and the "no student data beyond names
  and ids" line reworded to match (A).
