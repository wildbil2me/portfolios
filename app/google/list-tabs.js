/*
  The Doc's tabs (WO-3.7): listTabs(docId, { token }) reads the Doc the teacher picked with the Docs API's
  documents.get and `includeTabsContent=true`, and answers a flat list of its tabs, nested ones included,
  in the order Google Docs shows them:

    { ok: true, tabs: [{ id, title, depth, pageSize }] }      depth 0 a top-level tab, 1 its child, …
                                                              pageSize { width, height } in points, or
                                                              null when the API does not report one
    { ok: false, reason, status? }                            reason one of TAB_REASONS, never thrown

  Lifted from the tab-export spike (app/spike/tab-export/tab-export.js readTabs() and pageSizeText()),
  which read real Docs with this exact call on 2026-12-13: the recursive walk of `tabs` and `childTabs`,
  and the page size at `documentTab.documentStyle.pageSize`.

  ── WHAT IT DOES NOT DECIDE ──

  Whether a page size is Letter is the shell's to say (shell/print-tabs.js), against the stamper's own
  LETTER (core/pdf/stamp.js), so there is one copy of that rule. This file reports the size as Google
  gives it. A pageless tab (`documentFormat.documentMode` PAGELESS) still reports a page setup, and it is
  reported by that size like any other: whether its export comes out on that size is not known yet, and
  the stamper's own `not_letter` check on the exported PDF (WO-3.3) refuses it if it does not.

  ── THE ADDRESS AND THE TOKEN ──

  The Doc's Drive id goes in the path of Google's own API, which has no other form and goes only to
  Google (CLAUDE.md § Student data stays out of the repo). The token goes only in the Authorization
  header. A Doc id is the teacher's prompt, never a student's name or id.

  ── WHAT EACH REFUSAL MEANS ──

    no_token        the shell handed no token (signed out, or the hour ran out): nothing was sent
    token_refused   Google answered 401: the token is no good. The shell that handed it drops the
                    session (shell/auth.js refused()); this file imports nothing from the shell
    no_access       403: the token is fine, but this Doc was not granted to the app (drive.file admits
                    only a Doc picked in the Picker), or the Docs API is off for the project
    not_found       404: the Doc is gone, or in the trash
    network         the request never got an answer (offline, or Google out of reach)
    google_error    any other answer: a 5xx, a 429, or a body that is not the document it should be
    no_tabs         the document came back with no tab in it

  Plain ES module, imports nothing (app/google/README.md). `fetch` can be handed in, for the tests.
*/

export const DOCS_API = 'https://docs.googleapis.com/v1/documents/';

export const TAB_REASONS = Object.freeze(['no_token', 'token_refused', 'no_access', 'not_found', 'network',
  'google_error', 'no_tabs']);

/* A Docs API Dimension in points, or null. The API's one unit is PT; an unknown one is not guessed at. */
function points(dim) {
  if (!dim || typeof dim.magnitude !== 'number' || !Number.isFinite(dim.magnitude)) return null;
  if (dim.unit && dim.unit !== 'PT') return null;
  return dim.magnitude;
}

/* A tab's page size, { width, height } in points, or null when the API does not report both. */
export function tabPageSize(node) {
  const style = node && node.documentTab && node.documentTab.documentStyle;
  const size = style && style.pageSize;
  if (!size) return null;
  const width = points(size.width);
  const height = points(size.height);
  return width === null || height === null ? null : { width, height };
}

/*
  The tree, flat: every tab in document order, each followed by its own children (depth-first, as the
  Docs tab bar lists them). Answers the list, or null when the response is not a document with tabs in
  the shape the API documents (a tab with no id cannot be chosen or exported, so it makes the answer
  unusable, not shorter). Pure: exported for tools/tests/print-tabs.test.mjs.
*/
export function flattenTabs(doc) {
  if (!doc || !Array.isArray(doc.tabs)) return null;
  const flat = [];
  let broken = false;
  (function walk(list, depth) {
    for (const node of list) {
      const props = node && node.tabProperties;
      const id = props && typeof props.tabId === 'string' ? props.tabId : '';
      if (!id) { broken = true; return; }
      flat.push({
        id,
        title: typeof props.title === 'string' ? props.title : '',
        depth,
        pageSize: tabPageSize(node),
      });
      if (Array.isArray(node.childTabs)) walk(node.childTabs, depth + 1);
      if (broken) return;
    }
  })(doc.tabs, 0);
  return broken ? null : flat;
}

/* The answer to a status that is not 2xx. */
function refusalFor(status) {
  if (status === 401) return { ok: false, reason: 'token_refused', status };
  if (status === 403) return { ok: false, reason: 'no_access', status };
  if (status === 404) return { ok: false, reason: 'not_found', status };
  return { ok: false, reason: 'google_error', status };
}

export async function listTabs(docId, opts = {}) {
  const token = opts.token;
  const send = typeof opts.fetch === 'function' ? opts.fetch : (u, init) => fetch(u, init);
  if (typeof token !== 'string' || !token) return { ok: false, reason: 'no_token' };
  if (typeof docId !== 'string' || !docId) return { ok: false, reason: 'not_found' };

  let res;
  try {
    res = await send(DOCS_API + encodeURIComponent(docId) + '?includeTabsContent=true', {
      method: 'GET',
      headers: { Authorization: 'Bearer ' + token },
    });
  } catch (e) {
    return { ok: false, reason: 'network' };
  }
  if (!res || !res.ok) return refusalFor(res ? res.status : 0);

  let doc;
  try {
    doc = await res.json();
  } catch (e) {
    return { ok: false, reason: 'google_error', status: res.status };
  }
  const tabs = flattenTabs(doc);
  if (!tabs) return { ok: false, reason: 'google_error', status: res.status };
  if (!tabs.length) return { ok: false, reason: 'no_tabs' };
  return { ok: true, tabs };
}
