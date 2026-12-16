/* The folder access spike's script, moved out of its page in WO-1.5 so the site's Content Security Policy
   (app/_headers: script-src with no 'unsafe-inline') lets it run. The code is as it was, except that it
   waits for Google's own globals rather than flags that inline onload= attributes used to set: those
   attributes are inline script too, and the policy refuses them. */
(function () {
  'use strict';

  var PREFIX = 'pfspike:';
  /* The one scope string lives in shell/auth.js, and this page takes it from there (WO-2.1), so the
     string occurs once in app/ (tools/tests/auth.test.mjs). A dynamic import works from a classic
     script; waitForLibs() below waits for it as it waits for Google's globals. */
  var SCOPE = null;
  import('../shell/auth.js').then(function (m) { SCOPE = m.SCOPE; });
  var token = null;
  var tokenClient = null;
  var picked = [];      // [{id, name}]
  var created = [];     // [{id, name}] test files this page made, for cleanup

  function $(id) { return document.getElementById(id); }
  function get(k) { try { return localStorage.getItem(PREFIX + k) || ''; } catch (e) { return ''; } }
  function put(k, v) { try { localStorage.setItem(PREFIX + k, v); } catch (e) {} }
  function drop(k) { try { localStorage.removeItem(PREFIX + k); } catch (e) {} }

  function stamp() { return new Date().toTimeString().slice(0, 8); }
  function log(line) { $('log').textContent += '[' + stamp() + '] ' + line + '\n'; $('log').scrollTop = 1e9; }

  /* ── Config ─────────────────────────────────────────────────────────── */
  ['clientId', 'apiKey', 'appId'].forEach(function (k) { $(k).value = get(k); });
  $('saveCfg').addEventListener('click', function () {
    ['clientId', 'apiKey', 'appId'].forEach(function (k) { put(k, $(k).value.trim()); });
    $('cfgStatus').textContent = '✓ Saved in this browser.';
    initAuth();
  });
  $('forgetCfg').addEventListener('click', function () {
    ['clientId', 'apiKey', 'appId'].forEach(function (k) { drop(k); $(k).value = ''; });
    $('cfgStatus').textContent = 'Forgotten.';
  });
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
    if (!window.google || !google.accounts) return;
    if (!c.clientId) { $('authStatus').textContent = 'Enter and save the client ID first.'; return; }
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: c.clientId,
      scope: SCOPE,
      callback: function (resp) {
        if (resp.error) { log('Sign-in failed: ' + resp.error + (resp.error_description ? ' — ' + resp.error_description : '')); return; }
        token = resp.access_token;
        var granted = resp.scope || '';
        log('Signed in. Scopes granted: ' + granted);
        var broader = granted.split(' ').filter(function (s) { return s.indexOf('/auth/drive') !== -1 && s !== SCOPE; });
        if (broader.length) {
          log('⚠ A broader Drive scope is also granted to this client. The test is only meaningful with drive.file alone.');
        }
        $('authStatus').textContent = '✓ Signed in (drive.file).';
        $('pick').disabled = false;
        $('runControl').disabled = false;
        $('runRemembered').disabled = !rememberedIds().length;
        $('rememberedStatus').textContent = rememberedIds().length ? rememberedIds().length + ' folder(s) remembered.' : 'Nothing remembered yet.';
      },
      error_callback: function (err) { log('Sign-in window problem: ' + (err && err.type)); }
    });
    $('signIn').disabled = false;
    $('authStatus').textContent = 'Ready to sign in.';
  }

  $('signIn').addEventListener('click', function () {
    if (tokenClient) tokenClient.requestAccessToken({ prompt: token ? '' : 'consent' });
  });

  /* ── Picker ─────────────────────────────────────────────────────────── */
  $('pick').addEventListener('click', function () {
    var c = cfg();
    if (!c.apiKey || !c.appId) { log('Picker needs the API key and project number.'); return; }
    var view = new google.picker.DocsView(google.picker.ViewId.FOLDERS)
      .setIncludeFolders(true)
      .setSelectFolderEnabled(true)
      .setMimeTypes('application/vnd.google-apps.folder');
    new google.picker.PickerBuilder()
      .addView(view)
      .enableFeature(google.picker.Feature.MULTISELECT_ENABLED)
      .setOAuthToken(token)
      .setDeveloperKey(c.apiKey)
      .setAppId(c.appId)
      .setTitle('Pick folders to test')
      .setCallback(onPicked)
      .build()
      .setVisible(true);
  });

  function onPicked(data) {
    if (data.action !== google.picker.Action.PICKED) return;
    picked = data.docs.map(function (d) { return { id: d.id, name: d.name }; });
    put('remembered', JSON.stringify(picked));
    log('Picked ' + picked.length + ' folder(s): ' + picked.map(function (f) { return f.name + ' (' + f.id + ')'; }).join(', '));
    renderFolders();
    $('runTests').disabled = !picked.length;
  }

  function rememberedIds() { try { return JSON.parse(get('remembered') || '[]'); } catch (e) { return []; } }

  function renderFolders(results) {
    var box = $('folderList');
    box.innerHTML = '';
    if (!picked.length) { box.innerHTML = '<span class="status">No folders yet.</span>'; return; }
    picked.forEach(function (f) {
      var r = (results && results[f.id]) || null;
      var row = document.createElement('div'); row.className = 'row';
      var main = document.createElement('div'); main.className = 'row-main';
      var n = document.createElement('div'); n.className = 'row-name'; n.textContent = f.name;
      var s = document.createElement('div'); s.className = 'row-sub'; s.textContent = f.id;
      main.appendChild(n); main.appendChild(s); row.appendChild(main);
      var b = document.createElement('span');
      b.className = 'badge ' + (r === null ? 'badge-neutral' : r ? 'badge-ok' : 'badge-bad');
      b.textContent = r === null ? 'not run' : r ? '✓ upload worked' : '✕ upload refused';
      row.appendChild(b);
      box.appendChild(row);
    });
  }

  /* ── Drive calls ────────────────────────────────────────────────────── */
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
    if (!e) return 'HTTP ' + r.status;
    var reason = e.errors && e.errors[0] ? e.errors[0].reason : '';
    return 'HTTP ' + r.status + ' ' + (reason ? '[' + reason + '] ' : '') + e.message;
  }

  /* A real, one-page PDF, built by hand so the spike has no dependency. */
  function tinyPdf(label) {
    var text = 'Portfolios folder-access test - ' + label + ' - ' + new Date().toISOString();
    var stream = 'BT /F1 14 Tf 72 720 Td (' + text.replace(/[()\\]/g, '') + ') Tj ET';
    var objs = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
      '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
    ];
    var out = '%PDF-1.4\n', offsets = [];
    objs.forEach(function (o, i) { offsets.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    var xref = out.length;
    out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    offsets.forEach(function (o) { out += ('0000000000' + o).slice(-10) + ' 00000 n \n'; });
    out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    return out;
  }

  function uploadInto(folderId, label) {
    var boundary = 'pfspike' + Date.now();
    var name = 'portfolios-access-test-' + label + '.pdf';
    var meta = JSON.stringify({ name: name, mimeType: 'application/pdf', parents: [folderId] });
    var body = '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + meta +
               '\r\n--' + boundary + '\r\nContent-Type: application/pdf\r\n\r\n' + tinyPdf(label) +
               '\r\n--' + boundary + '--';
    return api('POST',
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,parents',
      body, { 'Content-Type': 'multipart/related; boundary=' + boundary });
  }

  function readFolder(folderId) {
    return api('GET', 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(folderId) +
      '?supportsAllDrives=true&fields=id,name,mimeType,capabilities(canAddChildren)');
  }

  function testFolder(f, label) {
    return readFolder(f.id).then(function (r) {
      log('  read details of "' + f.name + '": ' + (r.ok
        ? 'OK — canAddChildren=' + (r.json.capabilities && r.json.capabilities.canAddChildren)
        : 'refused — ' + why(r)));
      return uploadInto(f.id, label);
    }).then(function (r) {
      if (r.ok) {
        created.push({ id: r.json.id, name: r.json.name });
        $('cleanup').disabled = false;
        log('  upload into "' + f.name + '": ✓ WORKED — file ' + r.json.id + ', parent ' + (r.json.parents || []).join(','));
      } else {
        log('  upload into "' + f.name + '": ✕ REFUSED — ' + why(r));
      }
      return r.ok;
    });
  }

  function runAll(folders, label, done) {
    var results = {};
    var chain = Promise.resolve();
    folders.forEach(function (f) {
      chain = chain.then(function () { return testFolder(f, label).then(function (ok) { results[f.id] = ok; }); });
    });
    chain.then(function () { done(results); }).catch(function (e) { log('Unexpected error: ' + e.message); });
  }

  $('runTests').addEventListener('click', function () {
    log('TEST A — picked folders, same session (' + picked.length + '):');
    runAll(picked, 'picked', function (res) {
      renderFolders(res);
      var ok = Object.keys(res).filter(function (k) { return res[k]; }).length;
      log('TEST A result: ' + ok + ' of ' + picked.length + ' uploads worked.');
    });
  });

  $('runControl').addEventListener('click', function () {
    var id = $('controlId').value.trim().replace(/^.*\/folders\//, '').replace(/[?#].*$/, '');
    if (!id) { log('Try by ID: paste a folder ID first.'); return; }
    if (picked.some(function (f) { return f.id === id; }) || rememberedIds().some(function (f) { return f.id === id; })) {
      log('Try by ID: that folder was picked on THIS address, so it tells us nothing new. Use test A or B for it.'); return;
    }
    log('TEST C — folder ' + id + ', not picked on this address (' + location.origin + '):');
    testFolder({ id: id, name: '(by ID)' }, 'by-id').then(function (ok) {
      log('TEST C result: ' + (ok
        ? 'upload WORKED. If this folder was picked on the other address: the grant belongs to the Google project (good). If it was never picked anywhere: drive.file is not the only grant on this client, and the tests prove nothing.'
        : 'refused. Expected for a never-picked folder (good control). If it WAS picked on the other address: the grant does not carry across addresses.'));
    });
  });

  $('runRemembered').addEventListener('click', function () {
    var mem = rememberedIds();
    log('TEST B — remembered folders after reload, NOT re-picked (' + mem.length + '):');
    runAll(mem, 'after-reload', function (res) {
      var ok = Object.keys(res).filter(function (k) { return res[k]; }).length;
      log('TEST B result: ' + ok + ' of ' + mem.length + ' uploads worked without picking again.');
      $('rememberedStatus').textContent = ok + ' of ' + mem.length + ' worked.';
    });
  });

  $('cleanup').addEventListener('click', function () {
    var list = created.slice();
    log('Deleting ' + list.length + ' test file(s)…');
    var chain = Promise.resolve();
    list.forEach(function (f) {
      chain = chain.then(function () {
        return api('DELETE', 'https://www.googleapis.com/drive/v3/files/' + f.id + '?supportsAllDrives=true').then(function (r) {
          log('  ' + f.name + ': ' + (r.ok || r.status === 204 ? 'deleted' : 'not deleted — ' + why(r)));
        });
      });
    });
    chain.then(function () { created = []; $('cleanup').disabled = true; });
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
