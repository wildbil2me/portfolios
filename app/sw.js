/*
  The Portfolios service worker: the app shell, cached, so an installed Portfolios opens with the
  network off and can stamp and split there too (WO-1.4). Lifted from Planbook's sw.js (Apache 2.0,
  same owner), with its rules, its scars and its shape; what differs is said where it differs.

  Two rules govern everything below.

    1. THE CACHE OWNS THE SHELL; INDEXEDDB OWNS THE DATA. Never cache the year document, a roster, a
       scan, a PDF made from one, or any response from anywhere but this origin. The record holds the
       folder mapping and every print and filing (docs/data-model.md), and a catch-all fetch handler is
       how a Drive response full of student names ends up in the Cache Storage of a shared laptop. The
       origin test and the path test in `fetch` below are that rule, written as code.

    2. SHELL IS A HAND-MAINTAINED LIST AND CACHE IS A HAND-BUMPED STRING. A file added to app/ works in
       every online test, because a live network serves it, and is missing the first time a teacher
       opens the app offline. So the rule is enforced, not remembered: tools/tests/sw.test.mjs fails
       when a shipped file under app/ is not on SHELL, when a file on SHELL does not exist, and when a
       shell file differs from the last pushed build (origin/main) without CACHE going up.

  A service worker will not register from `file://`, and `localhost` is a secure context where a LAN
  address is not: an iPad cannot test this from `http://192.168...`. Test it on the live site.
*/

/* Bump on every deploy that changes any file in SHELL; tools/tests/sw.test.mjs fails until you do.
   The name is the version: every lookup below reads this cache and no other, and every older copy
   under SHELL_PREFIX is deleted, in `activate` and again on each launch (clearOldShells). That is what
   makes a deploy replace the shell rather than layer on top of it.

   Bump, too, when app/_headers changes what the shell is SERVED WITH, though no file in SHELL changed
   and the test cannot see it. The cache keeps each response's headers with its body, and the document
   a launch gets is the cached `./`, so the policy an installed app runs under is the one it was
   precached with. v2 (WO-1.5): the first precache to carry the Content Security Policy. v3 (WO-1.6):
   the year document store, year-document.js and the year picker; the cache still never holds the
   document itself, which is IndexedDB's. v4 (WO-1.7): backup and restore, backup.js and backup-file.js;
   a backup file is made in the page and handed to the browser's downloads, never cached. v5 (WO-1.8):
   the id rules, core/logic/ids.js and shell/ids.js, on the list before any screen imports them. v6
   (WO-1.9): the roster, shell/csv.js, shell/roster-csv.js and shell/roster.js; a CSV the teacher
   chooses is read in the page and its students go to IndexedDB, never to this cache. v7 (WO-1.10): an
   id typed by hand, shell/roster-id-edit.js, and the id dialog in index.html. v8 (WO-1.11): a class
   list brought in again, shell/class-name.js and shell/roster-reconcile.js, and what it changes shown in
   the import dialog. v9 (WO-1.14): the import dialog's Ids card given its own ids, and the
   id_not_encodable advice asked of the planner. v10 (WO-1.12): a Planbook year backup as the second
   import route, shell/roster-planbook.js and the import dialog's Planbook view; the backup the teacher
   chooses is read in the page, only its names and ids go to IndexedDB, and none of it to this cache.
   v11 (WO-1.13): a class made by hand and filled by import or by hand, shell/roster-hand.js,
   shell/class-fill.js and shell/import-route.js, the + on the class tabs, All classes' import, and
   the new-class, add-student and delete dialogs in index.html. v12 (WO-1.13): bumped past a v11 dev
   browsers had cached mid-build; All classes' import hidden while the year has no students. v14
   (WO-1.16): one editing window, shell/edit-strip.js and the read-only strip in index.html, the store's
   lock, channel and backstop, and shell/persist.js; nothing about which window edits is cached. v15
   (WO-1.18): the style-book corrections: the install banner's CSS restored, the gear, the
   in-dialog callout (.pf-callout) in shell.css, index.html and shell/roster.js, and the badges' glyphs.
   v16 (WO-1.18): the settings button draws Planbook's toothed cog in place of the 8-spoke burst. v17
   (WO-3.1): the payload and the QR writer, core/logic/payload.js and core/logic/qr-encode.js, on the
   list before any screen imports them. v18 (WO-3.2): shell/libs.js, the loader the Print and File screens
   will call for the vendored libraries; it loads nothing when imported, and the libraries themselves were
   already on the list. v19 (WO-3.3): the stamper, core/pdf/stamp.js, on the list before any screen
   imports it. v20 (WO-3.4): the code reader and the preflight, core/logic/otsu.js, core/pdf/read-code.js
   and core/pdf/preflight.js, on the list before any screen imports them. v21 (WO-3.5): the class PDF,
   core/pdf/class-pdf.js, on the list before any screen imports it. v22 (WO-2.1): Google sign-in,
   shell/auth.js and shell/google-config.js, and the Settings dialog's Google section in index.html.
   Google's own sign-in script (accounts.google.com/gsi/client) is NOT on the list: it is another
   origin, fetched by the page on a tap of Sign in and never by this worker, which leaves every other
   origin to the network; the token it brings lives in the page's memory and never in this cache. v23
   (WO-2.1, correction): shell/auth.js says "Google could not be reached" when the browser is offline,
   before loading Google's script or opening its window. v24 (WO-2.2): sign-out and an expired token,
   shell/auth.js (signOut(), ensureToken(), refused()), shell/shell.js, and the Settings dialog's Sign
   out button in index.html. The revoke goes from the page to oauth2.googleapis.com, never through this
   worker. v25 (WO-2.2, correction): shell/auth.js keeps keyboard focus when a paint hides the pressed
   button: Sign in after Sign out, Sign out after a sign-in (A11Y-07). v26 (WO-2.3): the Picker,
   shell/picker.js, the Roster screen's Set up folders… and its dialog (index.html, shell/roster.js,
   shell/class-fill.js, shell/shell.js), and google-config.js's reworded comment. Google's Picker loader
   (apis.google.com/js/api.js) is NOT on the list, for sign-in's reason: another origin, fetched by the
   page on a tap of Set up folders, never by this worker. v27 (WO-2.4): folders matched to students and
   confirmed, core/logic/folder-match.js and shell/roster-folders.js, the confirmation dialog
   (index.html, shell/roster.js, shell.css), and Set up folders… made a writing control (shell/shell.js,
   shell/edit-strip.js). v29 (WO-4.3): the boundary rule, core/logic/split.js, on the list before any
   screen imports it. v30 (WO-4.5): quarantine, core/logic/quarantine.js, on the list before any screen
   imports it. v31 (WO-5.1): shell/store.js, whose store.core.update() returns a promise for its save.
   v32 (WO-2.7): who has no folder yet, shell/folder-gaps.js, its callouts on the Roster and Print
   screens and All classes' counts (index.html, shell/roster.js, shell/shell.js, shell.css). v33 (WO-2.5):
   one student's folder, a pasted link or one pick, shell/folder-one.js, its dialog (index.html,
   shell/roster.js, shell/shell.js, shell.css), the Picker's one-folder mode (shell/picker.js) and Set
   folder… made a writing control (shell/edit-strip.js). v35 (WO-3.6): the Print screen's first step,
   Choose the prompt, shell/print.js, the Picker's pickDoc() (shell/picker.js), the step's markup
   (index.html, shell/shell.js, shell.css); the chosen Doc is held in the page, never in this cache. v37
   (WO-3.8): the Print screen's assignment step, shell/assignments.js and shell/print-assignment.js, its
   markup and Rename (index.html, shell/print.js, shell/shell.js, shell/edit-strip.js, shell.css). v38
   (WO-3.9): the chosen tab exported and kept as the snapshot, google/request.js, google/export-tab.js,
   google/snapshots.js and shell/print-export.js, the export's markup in the tab step (index.html,
   shell/print.js, shell/shell.js, shell.css). The PDF and the snapshot come from Google's API to the
   page, never through this worker, which leaves every other origin to the network. v39 (WO-3.10): page
   1's stamp areas checked after the export, core/pdf/stamp-areas.js and shell/print-stamp-areas.js, their
   two callouts in the export's part (index.html, shell/print-export.js). v40 (WO-3.11): the students
   step, shell/print-students.js, its markup on the Print screen (index.html, shell/print.js,
   shell/shell.js, shell.css). Who is ticked is held in the page, never in this cache or IndexedDB. v41
   (WO-3.12): Print, confirm, record: shell/print-confirm.js and core/logic/print-record.js, the Print
   step's markup (index.html, shell/print.js, shell/shell.js, shell/edit-strip.js, shell.css), the snapshot
   kept on I printed it and found again by its SHA-256 (shell/print-export.js, google/snapshots.js). The
   class PDF lives in the page as a blob: address, never in this cache. v42 (WO-4.2): reading a scan, the
   crop first and then the deep pass, core/pdf/read-scan.js, on the list before any screen imports it. v43
   (WO-4.12): a cover seen but not read, core/pdf/finders.js and the `seen` path in read-scan.js, and
   the cover_unread section in core/logic/split.js and quarantine.js. v44 (WO-4.4): blanks labelled,
   core/logic/blank.js, each page's grey levels in read-scan.js, and perPage carried by quarantine.js. v45
   (WO-4.7): the File screen and its review, shell/file.js and shell/file-review.js, file naming,
   core/logic/naming.js, read-scan.js's onThumbnail, and the screen's markup (index.html, shell/shell.js,
   shell.css). The scan the teacher chooses is read in the page and never put in this cache. v46
   (WO-4.6): the arithmetic, core/logic/tally.js, and its line on the review (index.html, shell/file.js,
   shell/file-review.js, shell.css). v47 (WO-4.8): split, assign, exclude and Not a cover on the review,
   core/logic/review.js, the name block of a cover seen but not read cut out by core/pdf/name-crop.js, and
   their controls (shell/file.js, shell/file-review.js, shell/shell.js, shell.css). v48 (WO-4.11): (2) and
   (3) from the record, suffixFor() and suffixesFor() in core/logic/naming.js, and the file name and its
   reason on the review (shell/file-review.js). v49 (WO-4.14): Both are theirs and Hold again on a
   duplicate, keepBoth() and holdBoth() in core/logic/review.js, and their controls (shell/file.js,
   shell/file-review.js, shell/shell.js). v50 (WO-4.9): a mixed scan's review in groups, by assignment
   then class, with their counts (shell/file-review.js, shell.css). v51 (WO-4.15): a mixed scan asks
   which assignment a held section with no code is for, assignmentsIn() in core/logic/review.js, and its
   pills (shell/file.js, shell/file-review.js, shell/shell.js, shell.css). v52 (WO-5.2):
   File N confirmed sections, a test on localhost only until v58: shell/file-send.js, the file job
   core/logic/file-job.js, a section's own PDF core/pdf/section-pdf.js and the upload
   google/upload-pdf.js, request.js's multipart() shared with google/snapshots.js, and the filing block
   (index.html, shell/file.js, shell/shell.js, shell.css). The scan and every filed PDF go from the page
   to Google's API, never through this worker. v53 (WO-5.3): every upload tagged, core/logic/filed-tags.js
   (core/logic/file-job.js, shell/file-send.js), and the filed PDFs listed by their tag,
   google/find-filed.js, on the list before any screen imports it. v54 (WO-5.4): each filing and its run
   recorded, core/logic/run-record.js (core/logic/file-job.js, shell/file-send.js, shell/store.js,
   shell/edit-strip.js), and an interrupted run shown on the File screen (index.html, shell/file.js,
   shell/file-review.js, shell/shell.js, shell.css). The record goes to IndexedDB, never to this cache.
   v55 (WO-5.5): (2) and (3) counted from the record at each upload (core/logic/file-job.js, naming.js,
   run-record.js), and the rows and the result saying the name filed (shell/file.js, file-review.js,
   file-send.js). v56 (WO-5.6): a refused section held in the review and filed again, core/logic/after-filing.js,
   and a filing that pauses (core/logic/file-job.js, run-record.js, shell/file.js, file-review.js,
   file-send.js, shell/shell.js, shell/roster.js, shell/edit-strip.js, index.html, shell.css), with
   google/reach.js, the question Try again asks first, and Google's word for a refusal (google/request.js,
   upload-pdf.js). v57 (WO-5.7): the record checked against Drive, core/logic/reconcile-drive.js and
   shell/file-check.js (core/logic/run-record.js, file-job.js, naming.js, after-filing.js, google/find-filed.js,
   shell/file.js, file-send.js, file-review.js, edit-strip.js, shell.js, index.html, shell.css). v58 (WO-5.11): filing
   works on the live site, not on localhost only (shell/file-send.js, file.js, file-check.js, shell.js, auth.js,
   index.html). v59: the File screen's note says what Check against Drive asks and records (index.html). v60
   (WO-5.8): a scan chosen again has what was filed locked, a run cut short goes on, and one filed section can be
   filed again: core/logic/scan-record.js (core/logic/run-record.js, file-job.js, after-filing.js, shell/file.js,
   file-send.js, file-review.js, edit-strip.js, shell.js, index.html, shell.css). v61 (WO-5.9): every filing's report,
   and a text file of it: core/logic/run-report.js, shell/file-report.js and shell/hand-to-browser.js, the last taken
   out of shell/backup.js (shell/file.js, shell.js, index.html, shell.css). A report is made in the page and never
   enters this cache. v62 (WO-4.16): Confirm all ready leaves the ⚠ Long sections to their own Confirm (shell/file.js,
   file-review.js, file-send.js, index.html). v63 (WO-5.12): File all N refused sections again leaves the ⚠ Long ones to
   their own File again (shell/file.js, file-review.js, file-send.js, shell.js). v64: that button drops its “all” while it leaves any (shell/file-send.js). */
const CACHE = 'portfolios-shell-v64';

/* Every cache this worker has ever made is SHELL_PREFIX plus a version. Nothing outside the prefix is
   ever deleted: another cache at this origin is not ours to judge, and IndexedDB, where the record
   lives, is not a cache at all. */
const SHELL_PREFIX = 'portfolios-shell-';

/* Relative to this file, which is why sw.js sits at the site root: a worker controls only the pages at
   or below its own directory.

   NOT ON THIS LIST, ON PURPOSE:
     - `./index.html`. Cloudflare Pages answers it with a 308 to `/`; addAll would store a redirected
       response, and Safari refuses one served to a navigation: a white screen on the home-screen icon
       (Planbook WO-8.7, found on the owner iPad minutes after its domain went live). `./` is the same
       bytes without the redirect.
     - `./spike/` and everything under it. Phase 0 test pages, not the app; the fetch handler leaves
       them to the network as well.
     - The folder READMEs, which _redirects sends to `/`, and the vendored licence files.
     - `./sw.js` itself, which the browser fetches on its own terms, and `_headers` and `_redirects`,
       which Pages reads and never serves.

   THE VENDORED LIBRARIES ARE ON IT, all seven files: they are what lets the installed app stamp cover
   sheets and split a scan with the network off (docs/libraries.md). The PAGE loads them only when the
   Print or File screen calls shell/libs.js's loadPdfLibs() (WO-3.2), so Roster and Assignments never
   parse them; the precache fetches their bytes once, in this worker, at install. Kept that way on
   purpose (WO-3.2): a teacher who opens Print with the network off must still get the libraries, and a
   page cannot fetch them for the first time offline. A version upgrade changes their folder name, so
   it changes this list and needs a bump. */
const SHELL = [
  './',
  './manifest.webmanifest',
  './shell/shell.css',
  './shell/shell.js',
  './shell/nav.js',
  './shell/prefs.js',
  './shell/modal.js',
  './shell/live-region.js',
  './shell/save-indicator.js',
  './shell/install-banner.js',
  './shell/store.js',
  './shell/year-document.js',
  './shell/year-picker.js',
  './shell/backup.js',
  './shell/backup-file.js',
  './shell/ids.js',
  './shell/csv.js',
  './shell/roster-csv.js',
  './shell/roster.js',
  './shell/roster-id-edit.js',
  './shell/class-name.js',
  './shell/roster-reconcile.js',
  './shell/roster-planbook.js',
  './shell/roster-hand.js',
  './shell/class-fill.js',
  './shell/import-route.js',
  './shell/edit-strip.js',
  './shell/persist.js',
  './shell/libs.js',
  './shell/auth.js',
  './shell/google-config.js',
  './shell/picker.js',
  './shell/print.js',
  './shell/print-tabs.js',
  './shell/print-assignment.js',
  './shell/print-export.js',
  './shell/print-stamp-areas.js',
  './shell/print-students.js',
  './shell/print-confirm.js',
  './shell/assignments.js',
  './shell/file.js',
  './shell/file-review.js',
  './shell/file-send.js',
  './shell/file-check.js',
  './shell/file-report.js',
  './shell/hand-to-browser.js',
  './google/list-tabs.js',
  './google/request.js',
  './google/export-tab.js',
  './google/snapshots.js',
  './google/upload-pdf.js',
  './google/find-filed.js',
  './google/reach.js',
  './shell/roster-folders.js',
  './shell/folder-gaps.js',
  './shell/folder-one.js',
  './core/logic/ids.js',
  './core/logic/payload.js',
  './core/logic/qr-encode.js',
  './core/logic/otsu.js',
  './core/logic/folder-match.js',
  './core/logic/split.js',
  './core/logic/quarantine.js',
  './core/logic/print-record.js',
  './core/logic/blank.js',
  './core/logic/naming.js',
  './core/logic/tally.js',
  './core/logic/review.js',
  './core/logic/file-job.js',
  './core/logic/run-record.js',
  './core/logic/scan-record.js',
  './core/logic/run-report.js',
  './core/logic/filed-tags.js',
  './core/logic/after-filing.js',
  './core/logic/reconcile-drive.js',
  './core/pdf/stamp.js',
  './core/pdf/read-code.js',
  './core/pdf/preflight.js',
  './core/pdf/class-pdf.js',
  './core/pdf/stamp-areas.js',
  './core/pdf/read-scan.js',
  './core/pdf/finders.js',
  './core/pdf/name-crop.js',
  './core/pdf/section-pdf.js',
  './icons/icon-152.png',
  './icons/icon-167.png',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './vendor/pdf-lib-1.17.1/pdf-lib.min.js',
  './vendor/fontkit-1.1.1/fontkit.umd.min.js',
  './vendor/pdfjs-6.5.438/pdf.min.mjs',
  './vendor/pdfjs-6.5.438/pdf.worker.min.mjs',
  './vendor/jsqr-1.4.0/jsQR.js',
  './vendor/noto-sans-2.015/NotoSans-Regular.ttf',
  './vendor/noto-sans-2.015/NotoSans-Bold.ttf',
];

/* The shell's cache key, and it must stay the string the precache stored: `./`, never `./index.html`. */
const INDEX = new URL('./', self.location).href;
const SHELL_PATHS = new Set(SHELL.map((p) => new URL(p, self.location).pathname));

/* The paths that ARE this app's document. Both are the same bytes (see `_headers`). Anything else
   navigable at this origin, the spike pages first, is somebody else's document, and the worker must not
   answer it out of the app's cache (Planbook WO-8.12: its privacy policy rendered the gradebook). */
const APP_DOCUMENT = new Set([
  new URL('./', self.location).pathname,
  new URL('./index.html', self.location).pathname,
]);

self.addEventListener('install', (event) => {
  /* `reload` defeats the HTTP cache during precache. Without it a deploy can precache the browser-cached
     copy of the file it is meant to replace: the cache name changes, the bytes do not, and the update
     silently does nothing. */
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

/*
  WHICH CACHES MAY GO (Planbook WO-8.18), and the rule is narrower than "every one but this" on two
  sides. Under SHELL_PREFIX only. And NEVER A NEWER ONE: the cleanup also runs from the fetch handler,
  which is the worker active right now, and that worker is still active while its successor installs
  and fills the next CACHE. Deleting every shell cache but its own would delete the cache its successor
  is filling, and the successor would activate over an empty cache: fine online, a white screen on the
  first offline launch. CACHE only ever goes up, so a higher number belongs to a newer worker and is
  left for that worker to judge. A name under the prefix whose version does not parse is not one this
  file wrote, and is treated as old.
*/
function shellVersion(name) {
  const m = /^portfolios-shell-v(\d+)$/.exec(name);
  return m ? Number(m[1]) : null;
}
const THIS_VERSION = shellVersion(CACHE);

function isOldShell(name) {
  if (name.indexOf(SHELL_PREFIX) !== 0 || name === CACHE) return false;
  const v = shellVersion(name);
  return !(v !== null && THIS_VERSION !== null && v > THIS_VERSION);
}

function clearOldShells() {
  return caches.keys()
    .then((names) => Promise.all(names.filter(isOldShell).map((n) => caches.delete(n))));
}

/* The one read of the shell, and it opens CACHE by name (Planbook WO-8.18). `caches.match()` with no
   cache name searches every cache oldest first, so one surviving old cache meant every launch served
   the old build. */
function fromCurrent(key) {
  return caches.open(CACHE).then((cache) => cache.match(key));
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    clearOldShells()
      .then(() => self.clients.claim())
  );
});

/*
  skipWaiting + claim: a new worker takes over at once rather than waiting for every window to close.
  Right while every shell module is a static import resolved at boot, so a running page is never handed
  a v2 module by a v1 page. The vendored libraries will be loaded later than boot, but each sits under a
  versioned folder name, so an old page and a new worker cannot disagree about which bytes a path means.
  The first dynamic import() of a file whose path does NOT carry its version breaks that: then drop
  skipWaiting and tell the teacher an update is ready instead.
*/

self.addEventListener('fetch', (event) => {
  const req = event.request;

  /* Anything but a plain same-origin GET goes to the network untouched and unstored: Google sign-in,
     Drive and the Picker are the cases this exists for. */
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  /* A navigation TO THE APP lands on the cached shell, or a home-screen launch offline shows the
     browser error page, which looks like data loss to a teacher. Any other navigation (the spike
     pages, a README that _redirects sends home) falls through to the network: respondWith is not
     called, and the browser does what it would have done with no worker here. */
  if (req.mode === 'navigate') {
    if (APP_DOCUMENT.has(url.pathname)) {
      const served = fromCurrent(INDEX).then((hit) => hit || fetch(req));
      event.respondWith(served);
      /* Every launch tidies up as well (Planbook WO-8.18): `activate` runs once per worker and on iOS
         has been seen not to finish, and nothing runs it again. Chained after the response settles,
         never in front of it, and a failed delete breaks nothing: the lookup above reads CACHE alone. */
      event.waitUntil(served.catch(() => {}).then(clearOldShells).catch(() => {}));
    }
    return;
  }

  /* Cache-first, and only for the shell. A URL not on the list is not the shell, and a response the
     app did not precache is not ours to keep. */
  if (!SHELL_PATHS.has(url.pathname)) return;
  event.respondWith(fromCurrent(req).then((hit) => hit || fetch(req)));
});
