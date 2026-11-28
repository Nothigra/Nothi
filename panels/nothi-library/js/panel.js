/* Nothi Library panel — sign in, see your purchases, download, unzip, import.
   Runs inside After Effects / Premiere Pro (CEP, with Node.js). */
(function () {
  'use strict';
  var C = window.NOTHI;
  var cep = window.__adobe_cep__;
  var node = typeof require === 'function';
  var fs = node ? require('fs') : null;
  var path = node ? require('path') : null;
  var os = node ? require('os') : null;
  var https = node ? require('https') : null;
  var cp = node ? require('child_process') : null;
  var $ = function (id) { return document.getElementById(id); };
  var HOST = (function () { try { return JSON.parse(cep.getHostEnvironment()).appName; } catch (e) { return 'AEFT'; } })();
  var ROOT = node ? path.join(os.homedir(), 'Documents', 'Nothi Library') : '';

  // ── small helpers ────────────────────────────────────────────────────
  function toast(msg) { var t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2600); }
  function show(id) { ['login', 'library', 'pack'].forEach(function (v) { $(v).hidden = v !== id; }); $('logout').hidden = id === 'login'; $('refresh').hidden = id !== 'library'; }
  function title(t) { if (!t) return 'Pack'; if (typeof t === 'string') return t; return t.fr || t.en || Object.values(t)[0] || 'Pack'; }
  function clean(s) { return String(s).normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'Pack'; }
  function host(script) { return new Promise(function (ok) { cep.evalScript(script, ok); }); }
  function q(s) { return JSON.stringify(String(s)); }

  // ── session (kept on this computer only) ─────────────────────────────
  var S = null;
  try { S = JSON.parse(localStorage.getItem('nothi-session')); } catch (e) { S = null; }
  function save(s) { S = s; if (s) localStorage.setItem('nothi-session', JSON.stringify(s)); else localStorage.removeItem('nothi-session'); }

  function api(method, url, body, auth) {
    var headers = { apikey: C.anonKey, 'Content-Type': 'application/json' };
    if (auth !== false && S) headers.Authorization = 'Bearer ' + S.access_token;
    return fetch(C.supabaseUrl + url, { method: method, headers: headers, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.text().then(function (t) { var d = null; try { d = t ? JSON.parse(t) : null; } catch (e) { d = t; } return { ok: r.ok, status: r.status, data: d }; }); });
  }
  function fresh() {
    if (!S) return Promise.reject(new Error('auth'));
    if (S.expires_at && S.expires_at * 1000 > Date.now() + 60000) return Promise.resolve();
    return api('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: S.refresh_token }, false).then(function (r) {
      if (!r.ok) { save(null); show('login'); throw new Error('auth'); }
      save(r.data);
    });
  }
  function call(method, url, body) { return fresh().then(function () { return api(method, url, body); }); }

  // ── sign in ──────────────────────────────────────────────────────────
  $('login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    $('login-error').hidden = true;
    api('POST', '/auth/v1/token?grant_type=password', { email: $('email').value.trim(), password: $('password').value }, false).then(function (r) {
      if (!r.ok) { $('login-error').textContent = 'Email ou mot de passe incorrect.'; $('login-error').hidden = false; return; }
      save(r.data); $('password').value = ''; load();
    }).catch(function () { $('login-error').textContent = 'Pas de connexion internet.'; $('login-error').hidden = false; });
  });
  $('logout').addEventListener('click', function () { save(null); show('login'); });
  $('refresh').addEventListener('click', function () { load(); });
  $('back').addEventListener('click', function () { show('library'); });

  // ── library ──────────────────────────────────────────────────────────
  var items = [];
  function load() {
    show('library');
    $('list').innerHTML = '<p class="muted">Chargement…</p>';
    call('GET', '/rest/v1/purchases?select=id,product_id,status,purchased_at,withdrawal_waived,withdrawal_deadline&buyer_id=eq.' + S.user.id + '&status=eq.completed&order=purchased_at.desc').then(function (r) {
      var rows = (r.ok && Array.isArray(r.data)) ? r.data : [];
      if (!rows.length) { items = []; render(); return; }
      var ids = rows.map(function (x) { return x.product_id; }).filter(Boolean);
      return call('POST', '/rest/v1/rpc/get_library_products', { p_ids: ids }).then(function (pr) {
        var products = (pr.ok && Array.isArray(pr.data)) ? pr.data : [];
        items = rows.map(function (x) {
          var p = products.filter(function (y) { return y.id === x.product_id; })[0];
          return p ? { purchase: x, product: p } : null;
        }).filter(Boolean);
        render();
      });
    }).catch(function (e) { if (e.message !== 'auth') $('list').innerHTML = '<p class="error">Impossible de charger tes packs.</p>'; });
  }
  function folderOf(p) { return path.join(ROOT, clean(title(p.title)) + '_v' + String(p.version || '1.0').replace(/[^0-9A-Za-z.]/g, '')); }
  function thumb(p) { var m = (p.media || [])[0]; return m ? (m.thumbUrl || m.posterUrl || m.url) : (p.images || [])[0]; }
  function render() {
    var k = $('search').value.toLowerCase();
    var list = items.filter(function (it) { return !k || title(it.product.title).toLowerCase().indexOf(k) >= 0; });
    $('empty').hidden = items.length > 0;
    $('list').innerHTML = '';
    list.forEach(function (it) {
      var have = node && fs.existsSync(folderOf(it.product));
      var el = document.createElement('div');
      el.className = 'item';
      var src = thumb(it.product);
      el.innerHTML = (src ? '<img alt="">' : '<span class="ph"></span>') + '<div class="grow"><b></b><small></small></div>' + (have ? '<span class="tag ok">Sur l\'ordi</span>' : '');
      if (src) el.querySelector('img').src = src;
      el.querySelector('b').textContent = title(it.product.title);
      el.querySelector('small').textContent = (it.product.software || []).slice(0, 3).join(' · ');
      el.addEventListener('click', function () { open(it); });
      $('list').appendChild(el);
    });
  }
  $('search').addEventListener('input', render);

  // ── one pack: download, unzip, import ────────────────────────────────
  var current = null;
  function open(it) {
    current = it;
    show('pack');
    $('pack-title').textContent = title(it.product.title);
    var dir = folderOf(it.product);
    var have = fs.existsSync(dir);
    var kept = it.purchase.withdrawal_waived === false && it.purchase.withdrawal_deadline && new Date(it.purchase.withdrawal_deadline) > new Date();
    $('pack-status').textContent = kept
      ? 'Tu as gardé ton droit de rétractation jusqu\'au ' + new Date(it.purchase.withdrawal_deadline).toLocaleDateString('fr-FR') + '. Télécharger maintenant y met fin.'
      : (have ? 'Déjà sur ton ordinateur : ' + dir : 'Version ' + (it.product.version || '1.0'));
    $('get').textContent = have ? 'Re-télécharger' : (kept ? 'Télécharger maintenant' : 'Télécharger');
    $('reveal').hidden = !have;
    listFiles(have ? dir : null);
  }
  $('get').addEventListener('click', function () {
    var it = current; if (!it) return;
    var btn = $('get'); btn.disabled = true; btn.textContent = 'Préparation…';
    var kept = it.purchase.withdrawal_waived === false && it.purchase.withdrawal_deadline && new Date(it.purchase.withdrawal_deadline) > new Date();
    var waive = kept ? call('POST', '/rest/v1/rpc/waive_withdrawal', { p_purchase_id: it.purchase.id }) : Promise.resolve();
    waive.then(function () { return call('POST', '/functions/v1/generate-download-url', { productId: it.product.id }); })
      .then(function (r) {
        if (!r.ok || !r.data || !r.data.downloadUrl) throw new Error((r.data && r.data.error) || 'download');
        it.purchase.withdrawal_waived = true;
        var dir = folderOf(it.product);
        fs.mkdirSync(dir, { recursive: true });
        var zip = path.join(dir, '..', path.basename(dir) + '.zip');
        btn.textContent = 'Téléchargement…';
        return download(r.data.downloadUrl, zip, function (pct) { btn.textContent = 'Téléchargement… ' + pct + ' %'; })
          .then(function () {
            btn.textContent = 'Décompression…';
            return unzip(zip, dir).then(function () { try { fs.unlinkSync(zip); } catch (e) { /* keep */ } });
          })
          .then(function () { toast('Prêt ! 🧊'); open(it); render(); });
      })
      .catch(function (e) { toast(e.message === 'no_file' ? 'Le vendeur n\'a pas encore mis le fichier.' : 'Le téléchargement n\'a pas marché.'); open(it); })
      .then(function () { btn.disabled = false; });
  });
  $('reveal').addEventListener('click', function () {
    var dir = folderOf(current.product);
    if (process.platform === 'win32') cp.exec('explorer ' + JSON.stringify(dir)); else cp.exec('open ' + JSON.stringify(dir));
  });

  function download(url, dest, onPct, hops) {
    hops = hops || 0;
    return new Promise(function (ok, fail) {
      https.get(url, function (res) {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && hops < 5) { res.resume(); download(res.headers.location, dest, onPct, hops + 1).then(ok, fail); return; }
        if (res.statusCode !== 200) { res.resume(); fail(new Error('http ' + res.statusCode)); return; }
        var total = Number(res.headers['content-length'] || 0), got = 0, last = -1;
        var out = fs.createWriteStream(dest);
        res.on('data', function (c) { got += c.length; if (total) { var p = Math.floor(got * 100 / total); if (p !== last) { last = p; onPct(p); } } });
        res.pipe(out);
        out.on('finish', function () { out.close(ok); });
        out.on('error', fail);
      }).on('error', fail);
    });
  }
  function unzip(zip, dir) {
    return new Promise(function (ok, fail) {
      var cmd = process.platform === 'win32'
        ? 'powershell -NoProfile -Command "Expand-Archive -LiteralPath \'' + zip.replace(/'/g, "''") + '\' -DestinationPath \'' + dir.replace(/'/g, "''") + '\' -Force"'
        : 'ditto -x -k ' + JSON.stringify(zip) + ' ' + JSON.stringify(dir);
      if (!/\.zip$/i.test(zip)) { ok(); return; }
      cp.exec(cmd, { maxBuffer: 1 << 20 }, function (err) { if (err) fail(err); else ok(); });
    });
  }

  // which files can go into the open app
  var IMPORTABLE = {
    AEFT: /\.(aep|aet|mov|mp4|m4v|avi|mxf|png|jpe?g|gif|psd|ai|tiff?|exr|wav|mp3|aiff?|m4a|ffx)$/i,
    PPRO: /\.(mogrt|prproj|mov|mp4|m4v|avi|mxf|png|jpe?g|gif|psd|ai|tiff?|exr|wav|mp3|aiff?|m4a|prfpset)$/i,
  };
  function walk(dir, out) {
    fs.readdirSync(dir).forEach(function (n) {
      if (/^(__MACOSX|\.DS_Store|Thumbs\.db)$/.test(n)) return;
      var f = path.join(dir, n);
      var st = fs.statSync(f);
      if (st.isDirectory()) walk(f, out); else out.push(f);
    });
    return out;
  }
  function listFiles(dir) {
    var box = $('files'); box.innerHTML = '';
    if (!dir) return;
    var re = IMPORTABLE[HOST] || IMPORTABLE.AEFT;
    var files = walk(dir, []).filter(function (f) { return re.test(f) || /\.(cube|3dl|look|lut)$/i.test(f); });
    if (!files.length) { box.innerHTML = '<p class="muted small">Rien à importer directement. Ouvre le dossier pour voir les fichiers.</p>'; return; }
    files.slice(0, 300).forEach(function (f) {
      var row = document.createElement('div'); row.className = 'file';
      var lut = /\.(cube|3dl|look|lut)$/i.test(f);
      var preset = /\.ffx$/i.test(f);
      row.innerHTML = '<span></span><button class="btn sm"></button>';
      row.querySelector('span').textContent = path.relative(dir, f);
      row.querySelector('span').title = f;
      var b = row.querySelector('button');
      b.textContent = lut ? 'Copier le chemin' : preset ? 'Appliquer au calque' : (/\.mogrt$/i.test(f) ? 'Ajouter à la séquence' : 'Importer');
      b.addEventListener('click', function () {
        if (lut) { copy(f); toast('Chemin copié : colle-le dans Lumetri / l\'effet LUT.'); return; }
        host('nothiImport(' + q(f.replace(/\\/g, '/')) + ')').then(function (res) { toast(res === 'ok' ? 'Importé ✔' : (res || 'Import impossible')); });
      });
      box.appendChild(row);
    });
  }
  function copy(text) { var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }

  // ── start ────────────────────────────────────────────────────────────
  if (!node) { document.body.innerHTML = '<p style="padding:16px">Ce panneau a besoin de Node.js (CEP). Réinstalle-le avec le fichier d\'installation.</p>'; return; }
  if (S) load(); else show('login');
})();
