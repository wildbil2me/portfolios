/* The tab export spike's script, moved out of its page in WO-1.5 so the site's Content Security Policy
   (app/_headers: script-src with no 'unsafe-inline') lets it run. The code is as it was, except that it
   waits for Google's own globals rather than flags that inline onload= attributes used to set: those
   attributes are inline script too, and the policy refuses them. And route A2 is gone (see Route A).  */
(function () {
  'use strict';

  var PREFIX = 'pfspike:';
  /* The one scope string lives in shell/auth.js, and this page takes it from there (WO-2.1), so the
     string occurs once in app/ (tools/tests/auth.test.mjs). A dynamic import works from a classic
     script; waitForLibs() below waits for it as it waits for Google's globals. */
  var SCOPE = null;
  import('../../shell/auth.js').then(function (m) { SCOPE = m.SCOPE; });
  var DRIVE = 'https://www.googleapis.com/drive/v3/files/';
  var DOCS = 'https://docs.googleapis.com/v1/documents/';
  var token = null;
  var tokenClient = null;
  var doc = null;        // {id, name}
  var tabs = [];         // flat: [{id, title, depth, path:[indexes], node}]
  var chosen = null;     // one entry of tabs

  function $(id) { return document.getElementById(id); }
  function get(k) { try { return localStorage.getItem(PREFIX + k) || ''; } catch (e) { return ''; } }
  function put(k, v) { try { localStorage.setItem(PREFIX + k, v); } catch (e) {} }

  function stamp() { return new Date().toTimeString().slice(0, 8); }
  function log(line) { $('log').textContent += '[' + stamp() + '] ' + line + '\n'; $('log').scrollTop = 1e9; }
  function ms(t0) { return Math.round(performance.now() - t0) + ' ms'; }

  function cfg() { return { clientId: get('clientId'), apiKey: get('apiKey'), appId: get('appId') }; }

  /* ── Google libraries ───────────────────────────────────────────────── */
  var waited = 0;
  (function waitForLibs() {
    if (SCOPE && window.google && google.accounts && google.accounts.oauth2 && window.gapi && typeof gapi.load === 'function') {
      gapi.load('picker', function () { log('Google libraries loaded. Origin: ' + location.origin); initAuth(); });
      return;
    }
    if ((waited += 200) > 15000) { $('authStatus').textContent = '✕ Google libraries did not load. Check the network, and the console (F12) for a line naming the Content Security Policy, then reload.'; return; }
    setTimeout(waitForLibs, 200);
  })();

  function initAuth() {
    var c = cfg();
    if (!c.clientId) { $('authStatus').textContent = 'No saved Google values on this address. Enter them on the folder access test page first.'; return; }
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: c.clientId,
      scope: SCOPE,
      callback: function (resp) {
        if (resp.error) { log('Sign-in failed: ' + resp.error + (resp.error_description ? ' — ' + resp.error_description : '')); return; }
        token = resp.access_token;
        var granted = resp.scope || '';
        log('Signed in. Scopes granted: ' + granted);
        var broader = granted.split(' ').filter(function (s) {
          return (s.indexOf('/auth/drive') !== -1 && s !== SCOPE) || s.indexOf('/auth/documents') !== -1;
        });
        if (broader.length) log('⚠ A broader scope is also granted (' + broader.join(', ') + '). The test is only meaningful with drive.file alone.');
        $('authStatus').textContent = '✓ Signed in (drive.file).';
        $('pick').disabled = false;
        $('cleanup').disabled = !leftovers().length;
      },
      error_callback: function (err) { log('Sign-in window problem: ' + (err && err.type)); }
    });
    $('signIn').disabled = false;
    $('authStatus').textContent = 'Ready to sign in.';
    if (leftovers().length) log('Note: ' + leftovers().length + ' copy/copies from an earlier run were never deleted. Sign in, then "Delete leftover copies".');
  }

  $('signIn').addEventListener('click', function () {
    if (tokenClient) tokenClient.requestAccessToken({ prompt: token ? '' : 'consent' });
  });

  /* ── Picker ─────────────────────────────────────────────────────────── */
  $('pick').addEventListener('click', function () {
    var c = cfg();
    if (!c.apiKey || !c.appId) { log('Picker needs the API key and project number (saved on the folder access test page).'); return; }
    var view = new google.picker.DocsView(google.picker.ViewId.DOCUMENTS);
    new google.picker.PickerBuilder()
      .addView(view)
      .setOAuthToken(token)
      .setDeveloperKey(c.apiKey)
      .setAppId(c.appId)
      .setTitle('Pick a Doc with several tabs')
      .setCallback(onPicked)
      .build()
      .setVisible(true);
  });

  function onPicked(data) {
    if (data.action !== google.picker.Action.PICKED) return;
    var d = data.docs[0];
    doc = { id: d.id, name: d.name };
    chosen = null; setRouteButtons();
    log('Picked Doc "' + doc.name + '" (' + doc.id + ').');
    readTabs(doc.id).then(function (r) {
      if (!r) return;
      tabs = r.flat;
      log('  documents.get: ✓ ' + tabs.length + ' tab(s) in ' + r.time + ':');
      tabs.forEach(function (t, i) {
        log('    ' + (i + 1) + '. ' + indentText(t.depth) + '"' + t.title + '" id=' + t.id + ' · ' + pageSizeText(t.node));
      });
      renderTabs();
      if (tabs.length === 1) choose(tabs[0]);
    });
  }

  /* ── Docs API: the tab list ─────────────────────────────────────────── */
  function readTabs(docId) {
    var t0 = performance.now();
    return api('GET', DOCS + encodeURIComponent(docId) + '?includeTabsContent=true').then(function (r) {
      if (!r.ok) { log('  documents.get: ✕ REFUSED — ' + why(r)); return null; }
      var flat = [];
      (function walk(list, depth, path) {
        (list || []).forEach(function (node, i) {
          var p = path.concat(i);
          flat.push({ id: node.tabProperties.tabId, title: node.tabProperties.title, depth: depth, path: p, node: node });
          walk(node.childTabs, depth + 1, p);
        });
      })(r.json.tabs, 0, []);
      return { flat: flat, time: ms(t0) };
    });
  }

  function indentText(depth) { return depth ? new Array(depth + 1).join('  ') + '└ ' : ''; }

  function pageSizeText(node) {
    var st = node.documentTab && node.documentTab.documentStyle;
    if (!st) return 'no documentStyle';
    var mode = st.documentFormat && st.documentFormat.documentMode;
    var ps = st.pageSize;
    var size = 'size unknown';
    if (ps && ps.width && ps.height) {
      var w = ps.width.magnitude, h = ps.height.magnitude;
      size = w + '×' + h + ' ' + (ps.width.unit || '') + ' (' + paperName(w, h) + ')';
    }
    return size + (mode ? ', mode ' + mode : '');
  }

  function paperName(w, h) {
    function near(a, b) { return Math.abs(a - b) < 2; }
    if (near(w, 612) && near(h, 792)) return 'US Letter';
    if (near(w, 595.3) && near(h, 841.9)) return 'A4 — would be refused';
    if (near(w, 792) && near(h, 612)) return 'US Letter landscape';
    return 'other';
  }

  function renderTabs() {
    var box = $('tabList');
    box.innerHTML = '';
    tabs.forEach(function (t, i) {
      var row = document.createElement('div');
      row.className = 'row' + (t.depth ? ' indent-' + Math.min(t.depth, 2) : '');
      row.setAttribute('role', 'button'); row.tabIndex = 0;
      var main = document.createElement('div'); main.className = 'row-main';
      var n = document.createElement('div'); n.className = 'row-name'; n.textContent = (i + 1) + '. ' + t.title;
      var s = document.createElement('div'); s.className = 'row-sub'; s.textContent = t.id + ' · ' + pageSizeText(t.node);
      main.appendChild(n); main.appendChild(s); row.appendChild(main);
      var b = document.createElement('span');
      b.className = 'badge ' + (chosen === t ? 'badge-ok' : 'badge-neutral');
      b.textContent = chosen === t ? '✓ chosen' : 'choose';
      row.appendChild(b);
      row.addEventListener('click', function () { choose(t); });
      row.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(t); } });
      box.appendChild(row);
    });
  }

  function choose(t) {
    chosen = t;
    var idx = tabs.indexOf(t) + 1;
    log('Chose tab ' + idx + ' of ' + tabs.length + ': "' + t.title + '" (' + t.id + ')' +
        (idx === 1 && tabs.length > 1 ? ' ⚠ this is the FIRST tab; a later one is a stronger test.' : ''));
    renderTabs();
    setRouteButtons();
  }

  function setRouteButtons() {
    ['runA', 'runB', 'runD', 'runE'].forEach(function (id) { $(id).disabled = !(doc && chosen); });
  }

  /* ── HTTP ───────────────────────────────────────────────────────────── */
  function api(method, url, body, headers) {
    var h = { Authorization: 'Bearer ' + token };
    for (var k in (headers || {})) h[k] = headers[k];
    return fetch(url, { method: method, headers: h, body: body }).then(function (res) {
      return res.text().then(function (t) {
        var j = null; try { j = JSON.parse(t); } catch (e) {}
        return { ok: res.ok, status: res.status, json: j, text: t };
      });
    });
  }
  function why(r) {
    var e = r.json && r.json.error;
    if (!e) return 'HTTP ' + r.status + (r.text ? ' — ' + r.text.slice(0, 200) : '');
    var reason = e.errors && e.errors[0] ? e.errors[0].reason : (e.status || '');
    return 'HTTP ' + r.status + ' ' + (reason ? '[' + reason + '] ' : '') + e.message;
  }

  /* Fetch a URL expected to be a PDF; resolves to {ok, status, type, blob} or rejects (network/CORS). */
  function fetchPdf(url, init) {
    return fetch(url, init).then(function (res) {
      return res.blob().then(function (b) { return { ok: res.ok, status: res.status, type: res.headers.get('Content-Type') || '', blob: b }; });
    });
  }

  /* Approximate facts about a PDF, read as text: page objects and the first MediaBox. */
  function inspectPdf(blob) {
    return blob.arrayBuffer().then(function (buf) {
      var s = new TextDecoder('latin1').decode(new Uint8Array(buf));
      var isPdf = s.slice(0, 5) === '%PDF-';
      var pages = (s.match(/\/Type\s*\/Page(?![A-Za-z])/g) || []).length;
      var mb = s.match(/\/MediaBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/);
      var box = mb ? { w: +mb[3] - +mb[1], h: +mb[4] - +mb[2] } : null;
      return {
        isPdf: isPdf,
        text: (isPdf ? '' : 'NOT A PDF (starts "' + s.slice(0, 40).replace(/\s+/g, ' ') + '") · ') +
              blob.size + ' bytes · ~' + pages + ' page(s) [counted /Type /Page, approximate]' +
              ' · first MediaBox ' + (box ? Math.round(box.w) + '×' + Math.round(box.h) + ' pt (' + paperName(box.w, box.h) + ')' : 'not found (may be compressed)')
      };
    });
  }

  function offerPdf(label, blob) {
    var box = $('pdfList');
    if (box.querySelector('.status')) box.innerHTML = '';
    var row = document.createElement('div'); row.className = 'row';
    var a = document.createElement('a');
    a.className = 'pdf-link'; a.href = URL.createObjectURL(blob); a.target = '_blank'; a.rel = 'noopener';
    a.textContent = 'Open PDF — ' + label;
    row.appendChild(a);
    box.appendChild(row);
  }

  function reportPdf(prefix, label, r, t0) {
    if (!r.ok) {
      return r.blob.text().then(function (t) {
        var j = null; try { j = JSON.parse(t); } catch (e) {}
        log(prefix + '✕ ' + why({ status: r.status, json: j, text: t }) + ' (' + ms(t0) + ')');
        return false;
      });
    }
    return inspectPdf(r.blob).then(function (info) {
      log(prefix + (info.isPdf ? '✓ ' : '? ') + 'HTTP ' + r.status + ' · ' + info.text + ' · ' + ms(t0));
      if (info.isPdf) offerPdf(label, r.blob);
      return info.isPdf;
    });
  }

  function exportUrl() {
    return 'https://docs.google.com/document/d/' + encodeURIComponent(doc.id) + '/export?format=pdf&tab=' + encodeURIComponent(chosen.id);
  }

  /* ── Route A: the docs.google.com per-tab export, from this page ────── */
  $('runA').addEventListener('click', function () {
    log('ROUTE A — fetch ' + exportUrl().replace(doc.id, '<docId>') + ':');
    var t0 = performance.now();
    fetchPdf(exportUrl(), { headers: { Authorization: 'Bearer ' + token } })
      .then(function (r) { return reportPdf('  A1 (Bearer header): ', 'A1 tab "' + chosen.title + '"', r, t0); },
            function (e) { log('  A1 (Bearer header): ✕ ' + e.name + ': ' + e.message + ' (' + ms(t0) + ') — the console says why.'); })
      .then(function () {
        /* A2 (the token as an access_token= query parameter) was removed in WO-1.5: it put the token in
           an address, which the site's address rule forbids (CLAUDE.md). Its result, and "Never A2", are
           recorded in docs/spike-tab-export.md. */
        log('  A2 (token in URL): removed, never run again. See docs/spike-tab-export.md.');
      })
      .then(function () {
        /* The browser's own Google cookies, no token. */
        var t2 = performance.now();
        return fetchPdf(exportUrl(), { credentials: 'include' })
          .then(function (r) { return reportPdf('  A3 (Google cookies, no token): ', 'A3 tab "' + chosen.title + '"', r, t2); },
                function (e) { log('  A3 (Google cookies, no token): ✕ ' + e.name + ': ' + e.message + ' (' + ms(t2) + ') — the console says why.'); });
      })
      .then(function () { log('ROUTE A done.'); });
  });

  /* ── Route B: Drive API files.export (CORS-enabled) ─────────────────── */
  $('runB').addEventListener('click', function () {
    log('ROUTE B — Drive files.export as PDF (expect every tab):');
    var base = DRIVE + encodeURIComponent(doc.id) + '/export?mimeType=application/pdf';
    var t0 = performance.now();
    fetchPdf(base, { headers: { Authorization: 'Bearer ' + token } })
      .then(function (r) { return reportPdf('  B1 (whole Doc): ', 'B1 whole Doc', r, t0); },
            function (e) { log('  B1: ✕ ' + e.name + ': ' + e.message); })
      .then(function () {
        /* Undocumented: does Drive's export honour a tab parameter? Costs one call to find out. */
        var t1 = performance.now();
        return fetchPdf(base + '&tab=' + encodeURIComponent(chosen.id), { headers: { Authorization: 'Bearer ' + token } })
          .then(function (r) { return reportPdf('  B2 (+ &tab=, undocumented): ', 'B2 with &tab=', r, t1); },
                function (e) { log('  B2: ✕ ' + e.name + ': ' + e.message); });
      })
      .then(function () {
        return api('GET', DRIVE + encodeURIComponent(doc.id) + '?fields=exportLinks').then(function (r) {
          if (!r.ok) { log('  exportLinks: ✕ ' + why(r)); return; }
          var pdf = r.json.exportLinks && r.json.exportLinks['application/pdf'];
          log('  exportLinks PDF: ' + (pdf ? pdf.replace(doc.id, '<docId>') : 'none'));
        });
      })
      .then(function () { log('ROUTE B done. Page counts above, against ' + tabs.length + ' tab(s): does B1 hold every tab? does B2 differ from B1?'); });
  });

  /* ── Route D: copy, delete the other tabs in the copy, export, delete the copy ── */
  function leftovers() { try { return JSON.parse(get('copies') || '[]'); } catch (e) { return []; } }
  function remember(id) { var l = leftovers(); l.push(id); put('copies', JSON.stringify(l)); $('cleanup').disabled = false; }
  function forget(id) { put('copies', JSON.stringify(leftovers().filter(function (x) { return x !== id; }))); $('cleanup').disabled = !leftovers().length; }

  function deleteFile(id) {
    return api('DELETE', DRIVE + encodeURIComponent(id)).then(function (r) {
      var ok = r.ok || r.status === 204;
      if (ok) forget(id);
      return { ok: ok, why: ok ? '' : why(r) };
    });
  }

  $('runD').addEventListener('click', function () {
    var target = chosen, copyId = null, t0 = performance.now();
    log('ROUTE D — copy, keep only "' + target.title + '", export, delete the copy:');
    api('POST', DRIVE + encodeURIComponent(doc.id) + '/copy?fields=id,name',
        JSON.stringify({ name: 'portfolios-tab-export-test copy ' + new Date().toISOString() }),
        { 'Content-Type': 'application/json' })
      .then(function (r) {
        if (!r.ok) throw new Error('files.copy refused — ' + why(r));
        copyId = r.json.id; remember(copyId);
        log('  D1 files.copy: ✓ copy ' + copyId + ' (' + ms(t0) + '). If this page dies, delete it with "Delete leftover copies".');
        return readTabs(copyId);
      })
      .then(function (r) {
        if (!r) throw new Error('documents.get on the copy refused');
        var keep = null;
        r.flat.forEach(function (t) { if (t.path.join('.') === target.path.join('.')) keep = t; });
        if (!keep) throw new Error('the copy has a different tab structure; chosen tab not found by position');
        var sameIds = r.flat.length === tabs.length && r.flat.every(function (t, i) { return t.id === tabs[i].id; });
        log('  D2 copy\'s tabs: ' + r.flat.length + '; tab ids ' + (sameIds ? 'SAME as the original' : 'DIFFERENT from the original') +
            '; keeping "' + keep.title + '" (' + keep.id + ').');
        /* Delete: every tab not on the path to the kept tab, and the kept tab's own children.
           Deleting a tab deletes its children, so delete only the topmost of each unwanted branch. */
        var keepPath = keep.path.join('.');
        var dels = r.flat.filter(function (t) {
          var p = t.path.join('.');
          var onPath = keepPath === p || keepPath.indexOf(p + '.') === 0;
          if (onPath) return false;
          var parent = t.path.slice(0, -1).join('.');
          var parentOnPath = parent === '' || keepPath === parent || keepPath.indexOf(parent + '.') === 0;
          return parentOnPath;
        });
        if (keep.depth > 0) log('  ⚠ the kept tab is nested: its parent tab(s) cannot be deleted without deleting it, so their own content stays in the export.');
        if (!dels.length) { log('  D3 nothing to delete (one tab).'); return; }
        log('  D3 batchUpdate: ' + dels.length + ' deleteTab request(s)…');
        var t1 = performance.now();
        return api('POST', DOCS + encodeURIComponent(copyId) + ':batchUpdate',
          JSON.stringify({ requests: dels.map(function (t) { return { deleteTab: { tabId: t.id } }; }) }),
          { 'Content-Type': 'application/json' }).then(function (b) {
            if (!b.ok) throw new Error('batchUpdate deleteTab refused — ' + why(b));
            log('  D3 batchUpdate: ✓ (' + ms(t1) + ')');
          });
      })
      .then(function () {
        var t2 = performance.now();
        return fetchPdf(DRIVE + encodeURIComponent(copyId) + '/export?mimeType=application/pdf', { headers: { Authorization: 'Bearer ' + token } })
          .then(function (r) { return reportPdf('  D4 export of the trimmed copy: ', 'D tab "' + target.title + '"', r, t2); });
      })
      .catch(function (e) { log('  ✕ ' + e.message); })
      .then(function () {
        if (!copyId) return;
        return deleteFile(copyId).then(function (d) {
          log('  D5 delete copy: ' + (d.ok ? '✓ deleted' : '✕ NOT deleted — ' + d.why + ' (still listed under "Delete leftover copies")'));
        });
      })
      .then(function () { log('ROUTE D done in ' + ms(t0) + '.'); });
  });

  /* ── Route E: the manual fallback, in the browser ───────────────────── */
  $('runE').addEventListener('click', function () {
    log('ROUTE E — opened the per-tab export in a new browser tab (your own Google sign-in). Report whether it downloaded exactly the chosen tab.');
    window.open(exportUrl(), '_blank', 'noopener');
  });

  $('cleanup').addEventListener('click', function () {
    var list = leftovers();
    log('Deleting ' + list.length + ' leftover copy/copies…');
    var chain = Promise.resolve();
    list.forEach(function (id) {
      chain = chain.then(function () {
        return deleteFile(id).then(function (d) { log('  ' + id + ': ' + (d.ok ? 'deleted' : 'not deleted — ' + d.why)); });
      });
    });
  });

  /* ── Copy results ───────────────────────────────────────────────────── */
  $('copyLog').addEventListener('click', function () {
    var text = $('log').textContent;
    function done(ok) { $('copyStatus').textContent = ok ? '✓ Copied.' : 'Select the text below and copy it by hand.'; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    } else { done(false); }
  });
})();
