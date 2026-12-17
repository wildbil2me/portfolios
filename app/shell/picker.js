/*
  Google's Picker, for folders (WO-2.3): pickFolders() opens it on the teacher's tap and answers with
  every folder chosen, or a named reason it could not. The reference is the folder spike's Picker
  (app/spike/folder-access.js, test E: one Shift-click range returned every folder in it); Planbook has no
  Picker to lift from.

  ── WHY THE PICKER AT ALL ──

  Under `drive.file` the app cannot list a teacher's folders, so it cannot find thirty student folders by
  itself. The Picker is the one documented way for a teacher to hand it their ids, and one Shift-click
  range hands it all of them (docs/spike-folder-access.md, test E). Picking is how the ids are COLLECTED,
  not what grants the write (the spike's tests C and D): nothing here asks Drive for anything.

  ── WHAT IT DOES NOT DO ──

  It writes nothing, anywhere. It imports shell/auth.js (for ensureToken()) and shell/google-config.js
  (the three public values) and nothing else, so there is no path from here to shell/store.js or the
  year document: what the teacher chose comes back as a value, and matching it to students and saving it
  is WO-2.4's. It creates, renames, moves and shares nothing: the Picker only reads the teacher's Drive,
  in Google's own frame, and hands back ids and names.

  ── THE ORDER, AND WHY ──

    1. The key, first and synchronously. With the Picker key's slot empty (or no project number) the
       answer is `no_key`, and NO GOOGLE SCRIPT IS LOADED: not the Picker's, and not sign-in's either,
       because ensureToken() would fetch Google's sign-in to ask for a token the Picker could not use.
       A broken Picker is never opened.
    2. The token, through WO-2.2's ensureToken(), CALLED BEFORE ANY AWAIT. A fresh token comes straight
       back; otherwise ensureToken() opens Google's sign-in window, and a browser lets that window through
       only inside the tap (shell/auth.js, ensureToken()'s comment). So the caller calls pickFolders()
       straight from its click handler, and this function calls ensureToken() before its own first await.
    3. The Picker's script, on first use, never at launch: Google's loader (apis.google.com/js/api.js),
       then gapi.load('picker'). Loaded after the token, so a teacher who cannot sign in never fetches it.
       The Picker is a frame in the page, not a pop-up window, so it does not need the tap's gesture.
    4. The Picker, built as the spike built it, and shown.

  ── THE VIEW: FOLDERS ONLY, IN LIST VIEW, FOLDER SELECTION AND MULTI-SELECT ON ──

  (ONE FOLDER, WO-2.5: `{ single: true }` leaves MULTISELECT_ENABLED off and gives the Picker its own
  constant title, so Google's Picker takes one folder for one student. Everything else is the same.)

  DocsView(ViewId.FOLDERS) with folders included, folder selection on, the folder MIME type as the only
  one shown, and LIST mode (names in rows, where a Shift-click range reads as a range; the grid of
  thumbnails does not). On the builder, MULTISELECT_ENABLED, and the folder MIME type as the only one
  selectable. And whatever Google sends back is filtered again here, to the folder MIME type, so a
  document chosen by mistake (or a shortcut to a folder, whose id is not the folder's) never comes back.

  ── THE NAMED REASONS ──

    cancelled      the teacher closed the Picker (Cancel, ✕ or Escape). Not an error: the screen stays
                   as it was. A Select whose every item was filtered out is NOT this: it comes back as
                   ok with no folders, so the screen can say that nothing chosen was a folder.
    no_key         the Picker key's slot in google-config.js is empty: the Picker is not set up yet.
    not_signed_in  ensureToken() came back without a token: signed out, Google's window closed or
                   blocked, sign-in off on this host. `signIn` carries ensureToken()'s own reason, so the
                   screen can say which.
    network        the browser is offline, or Google's scripts could not be fetched or loaded.

  A Picker Google refuses shows Google's own error inside its frame. Seen 2026-12-16 in headless Chrome
  with a token Google never issued: a "403. That's an error." page in a correctly placed Picker (no
  policy refusal), with no button of its own; Escape closed it and it came back here as `cancelled`. The
  Picker never reports a 401 to this page, so nothing here calls auth.js's refused().

  THE KEY AND THE TOKEN ARE NEVER WRITTEN DOWN BY THIS FILE: not logged, not announced, not returned. The
  key is handed to setDeveloperKey() and the token to setOAuthToken(), Google's documented way in, and
  the Picker's frame is Google's (docs.google.com, already in the policy's frame-src). GOOGLE'S LIBRARY
  PUTS BOTH IN THAT FRAME'S ADDRESS: its query string carries oauth_token and developerKey (seen the same
  day). That address is built by Google's code and goes only to Google; tools/tests/addresses.test.mjs
  records it beside the loader.
*/

import { ensureToken } from './auth.js';
import { CLIENT_ID, PROJECT_NUMBER, PICKER_API_KEY } from './google-config.js';

/* The four answers pickFolders() can give instead of folders. See the header. */
export const PICKER_REASONS = Object.freeze(['cancelled', 'no_key', 'not_signed_in', 'network']);

/* Google's API loader, which loads the Picker from the same origin (app/_headers, script-src). A constant
   with no path, query or fragment added; nothing is ever put in it (tools/tests/addresses.test.mjs). It is
   deliberately NOT on sw.js's SHELL list, for sign-in's reason: that list is same-origin by rule. */
const LOADER_SRC = 'https://apis.google.com/js/api.js';

/* What a Drive folder is, to the Picker and to Drive. */
export const FOLDER_MIME = 'application/vnd.google-apps.folder';

/* How long gapi.load('picker') may take before it is called unreachable. */
const LOAD_TIMEOUT_MS = 20 * 1000;

/* The Picker's titles. CONSTANTS, never a student's name: Google's library puts the title in its frame's
   address (tools/tests/addresses.test.mjs, the loader's entry). */
const TITLE = 'Choose the student folders';
const TITLE_ONE = 'Choose the student’s folder';

/* The loader's promise, kept so two taps share one fetch, and cleared on failure so a later tap (on the
   wi-fi now) tries again rather than being held to the first answer. */
let loading = null;

function gapiReady() {
  return !!(window.gapi && typeof window.gapi.load === 'function');
}

function pickerReady() {
  return !!(window.google && window.google.picker && typeof window.google.picker.PickerBuilder === 'function');
}

/* A value that can stand in a slot: a string with something in it. */
function filled(value) {
  return typeof value === 'string' && value.trim() !== '';
}

/* Google's loader script, appended once. A failed element is taken back out, so the next tap's attempt is
   the only one on the page (auth.js loadGis() does the same). */
function loadScript() {
  if (gapiReady()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = LOADER_SRC;
    el.async = true;
    el.defer = true;
    el.onload = () => {
      if (gapiReady()) resolve();
      else reject(new Error('loaded but empty'));
    };
    el.onerror = () => {
      el.remove();
      reject(new Error('did not load'));
    };
    document.head.appendChild(el);
  });
}

/* The loader, then the Picker through it (the spike's gapi.load('picker')). Resolves when
   google.picker.PickerBuilder is there to be called. */
function loadPicker() {
  if (pickerReady()) return Promise.resolve();
  if (loading) return loading;
  loading = loadScript().then(() => new Promise((resolve, reject) => {
    window.gapi.load('picker', {
      callback: () => (pickerReady() ? resolve() : reject(new Error('picker missing'))),
      onerror: () => reject(new Error('picker did not load')),
      timeout: LOAD_TIMEOUT_MS,
      ontimeout: () => reject(new Error('picker timed out')),
    });
  })).catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}

/*
  What the Picker handed back, as { id, name } for each FOLDER, in the order chosen, each id once.
  Anything that is not a folder is dropped here, whatever the view allowed: the Picker's own filters are
  Google's, and this is the line that makes "a document chosen by mistake does not come back" ours.
  Exported so the tests can hand it what Google would.
*/
export function foldersFrom(docs) {
  const out = [];
  const seen = new Set();
  for (const d of Array.isArray(docs) ? docs : []) {
    if (!d || d.mimeType !== FOLDER_MIME) continue;
    const id = typeof d.id === 'string' ? d.id : '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, name: typeof d.name === 'string' ? d.name : '' });
  }
  return out;
}

/* Build the Picker as the spike did, with list view and the folder-only selection added, show it, and
   settle on the teacher's answer. Google calls back with `loaded` first, then `picked` or `cancel`; only
   those two settle. `single` (WO-2.5) leaves multi-select off and answers one folder at most;
   `beforeShow` is called once, just before the Picker is made visible (a dialog makes way for it). */
function show(token, apiKey, appId, single, beforeShow) {
  const P = window.google.picker;
  return new Promise((resolve) => {
    let picker = null;
    let settled = false;
    const done = (out) => {
      if (settled) return;
      settled = true;
      /* The Picker hides itself on picked and cancel; dispose() takes its frame back out of the page. */
      if (picker && typeof picker.dispose === 'function') {
        try { picker.dispose(); } catch (e) { /* already gone */ }
      }
      resolve(out);
    };
    const onAnswer = (data) => {
      const action = data && data[P.Response.ACTION];
      if (action === P.Action.PICKED) {
        const folders = foldersFrom(data[P.Response.DOCUMENTS]);
        done({ ok: true, folders: single ? folders.slice(0, 1) : folders });
      } else if (action === P.Action.CANCEL) {
        done({ ok: false, reason: 'cancelled' });
      }
    };
    try {
      const view = new P.DocsView(P.ViewId.FOLDERS)
        .setIncludeFolders(true)
        .setSelectFolderEnabled(true)
        .setMimeTypes(FOLDER_MIME)
        .setMode(P.DocsViewMode.LIST);
      const builder = new P.PickerBuilder().addView(view);
      if (!single) builder.enableFeature(P.Feature.MULTISELECT_ENABLED);
      picker = builder
        .setSelectableMimeTypes(FOLDER_MIME)
        .setOAuthToken(token)
        .setDeveloperKey(apiKey)
        .setAppId(appId)
        .setTitle(single ? TITLE_ONE : TITLE)
        .setCallback(onAnswer)
        .build();
      if (typeof beforeShow === 'function') beforeShow();
      picker.setVisible(true);
    } catch (e) {
      /* Google's script is on the page but is not the Picker it should be: as far as the teacher can
         tell, Google could not be reached properly. */
      done({ ok: false, reason: 'network' });
    }
  });
}

/*
  THE ONE ENTRY. Answers { ok: true, folders: [{ id, name }] } or { ok: false, reason } (PICKER_REASONS),
  and `signIn` beside a `not_signed_in` (ensureToken()'s reason). It never throws.

  CALL IT STRAIGHT FROM THE TAP'S HANDLER, before any await of the caller's own: see step 2 in the header.

  `options` is for the tests, and for the hand check of the empty slot without editing the served file:
  `apiKey`, `appId` and `clientId` replace google-config.js's values when present (an empty string
  included), and `ensureToken` replaces auth.js's. Set up folders… calls it with no options. Two are the
  app's own (WO-2.5, Set folder…'s Pick one folder…): `single: true`, one folder, multi-select off; and
  `beforeShow`, a function called just before the Picker is shown and never when it is not (no key, no
  token, no network), so the dialog that asked stays up for every answer that opens no Picker.
*/
export async function pickFolders(options) {
  const opts = options || {};
  const apiKey = 'apiKey' in opts ? opts.apiKey : PICKER_API_KEY;
  const appId = 'appId' in opts ? opts.appId : PROJECT_NUMBER;
  const clientId = 'clientId' in opts ? opts.clientId : CLIENT_ID;
  const ask = typeof opts.ensureToken === 'function' ? opts.ensureToken : ensureToken;

  /* 1. Not set up: say so, and load nothing. */
  if (!filled(apiKey) || !filled(appId)) return { ok: false, reason: 'no_key' };

  /* 2. The token. ask() is called here, before this function's first await, so a sign-in window it opens
     opens inside the caller's tap. */
  let token;
  try {
    token = await ask(clientId);
  } catch (e) {
    token = { ok: false, reason: 'signed_out' };
  }
  if (!token || !token.ok || !filled(token.token)) {
    const why = token && token.reason ? token.reason : 'signed_out';
    if (why === 'network') return { ok: false, reason: 'network' };
    return { ok: false, reason: 'not_signed_in', signIn: why };
  }

  /* 3. The Picker's script. A browser that knows it is offline is told so before anything is fetched:
     Google's loader may be in the HTTP cache, and a Picker opened into no network is a blank frame. */
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, reason: 'network' };
  try {
    await loadPicker();
  } catch (e) {
    return { ok: false, reason: 'network' };
  }

  /* 4. The Picker. */
  return show(token.token, apiKey, appId, opts.single === true, opts.beforeShow);
}
