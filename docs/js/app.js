/* UI wiring. All user data is inserted with textContent (never innerHTML) except the generated SVG,
 * which is built from esc()-escaped strings. No storage, no network, no URL/hash updates. */
(function () {
  'use strict';
  var A = window.AIA, $ = function (id) { return document.getElementById(id); };
  var state = { result: null, mesh: null, version: null, sevFilter: { error: true, warning: true, info: true } };
  var timer = null;

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

  function analyze() {
    var text = $('inv').value;
    if (!state.version) return;
    if (!text.trim()) { $('result-panel').hidden = true; $('hint').hidden = true; state.result = null; return; }
    var model = A.parser.parse(text, { yaml: window.jsyaml });
    var ver = state.version;
    var ctx = A.inventory.create(model, ver, { ansibleCore: $('acore').value || undefined }), partial = $('partial').checked;
    var res = A.analyzer.run(ctx, ver.rules, { partial: partial });
    model.errors.forEach(function (e) {
      res.findings.unshift({ id: 'PARSE-001', component: 'inventory', severity: 'error', kind: 'invalid', title: 'Inventory syntax', message: e.message, hosts: [], vars: [], line: e.line || undefined, source: 'Ansible inventory parser' });
    });
    state.result = res; state.model = model; state.ctx = ctx; state.mesh = ver.mesh.build(ctx);
    showHint(ctx, partial);
    render();
  }

  function showHint(ctx, partial) {
    var missing = ctx.version.coreGroups.filter(function (g) { return !ctx.hasGroup(g); });
    var h = $('hint');
    if (!partial && missing.length) { h.hidden = false; h.textContent = 'This looks like a partial inventory (no [' + missing.join('] / [') + '] hosts). Tick "Partial inventory" so missing groups and variables are reported as info instead of errors.'; }
    else h.hidden = true;
  }

  function render() {
    var r = state.result; $('result-panel').hidden = false;
    var c = { error: 0, warning: 0, info: 0 };
    r.findings.forEach(function (f) { c[f.severity]++; });
    var box = $('counts'); box.textContent = '';
    if (!c.error && !c.warning) { var ok = el('span', 'pill ok', 'No errors or warnings'); box.appendChild(ok); }
    ['error', 'warning', 'info'].forEach(function (s) { var sp = el('span', 'count'); sp.appendChild(el('span', 'pill ' + s, s)); sp.appendChild(document.createTextNode(c[s])); box.appendChild(sp); });
    renderFindings(); renderMesh(); renderSummary();
  }

  function renderFindings() {
    var pane = $('pane-findings'); pane.textContent = '';
    var filters = el('div', 'filters');
    ['error', 'warning', 'info'].forEach(function (s) {
      var l = el('label', 'chk'), cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = state.sevFilter[s];
      cb.addEventListener('change', function () { state.sevFilter[s] = cb.checked; renderFindings(); });
      l.appendChild(cb); l.appendChild(document.createTextNode(' ' + s)); filters.appendChild(l);
    });
    var cp = el('button', 'btn secondary', 'Copy findings as text'); cp.type = 'button'; cp.addEventListener('click', function () { copy(findingsText(), cp); });
    filters.appendChild(cp); pane.appendChild(filters);
    var shown = state.result.findings.filter(function (f) { return state.sevFilter[f.severity]; });
    if (!shown.length) pane.appendChild(el('p', 'muted', state.result.findings.length ? 'No findings match the filter.' : 'No findings.'));
    shown.forEach(function (f) {
      var d = el('div', 'finding ' + f.severity), top = el('div');
      top.appendChild(el('span', 'pill ' + f.severity, f.severity)); top.appendChild(el('strong', null, f.id + '  ' + f.title));
      d.appendChild(top); d.appendChild(el('div', null, f.message));
      var meta = el('div', 'meta'), bits = [];
      if (f.downgraded) bits.push('shown as info because partial mode is on');
      if (f.line) bits.push('line ' + f.line);
      bits.push(f.component + ' \u00b7 ' + f.source);
      meta.textContent = bits.join(' \u00b7 ');
      if (f.vars && f.vars.length) { f.vars.forEach(function (v) { d.appendChild(el('span', 'chip', v)); }); }
      if (f.hosts && f.hosts.length) { f.hosts.slice(0, 10).forEach(function (h) { d.appendChild(el('span', 'chip', h)); }); if (f.hosts.length > 10) d.appendChild(el('span', 'muted', ' +' + (f.hosts.length - 10) + ' more')); }
      d.appendChild(meta); pane.appendChild(d);
    });
  }
  function findingsText() {
    return state.result.findings.map(function (f) {
      return '[' + f.severity.toUpperCase() + '] ' + f.id + ' ' + f.title + (f.line ? ' (line ' + f.line + ')' : '') + '\n  ' + f.message +
        (f.hosts.length ? '\n  hosts: ' + f.hosts.join(', ') : '') + (f.vars.length ? '\n  vars: ' + f.vars.join(', ') : '');
    }).join('\n');
  }

  function renderMesh() {
    var m = state.mesh, wrap = $('mesh-svg'), tbl = $('mesh-table');
    wrap.innerHTML = A.render.svg(m);      // SVG string: all inventory text passed through esc()
    tbl.textContent = '';
    var names = Object.keys(m.nodes); if (!names.length) return;
    if (m.single) tbl.appendChild(el('p', 'muted', 'Single controller with no execution nodes: receptor runs local-only (no listener, no mesh).'));
    var t = el('table'), head = el('tr');
    ['Node', 'Group', 'Type', 'Listens', 'Dials (outbound)', 'Dialed by (inbound)'].forEach(function (h) { head.appendChild(el('th', null, h)); });
    t.appendChild(head);
    names.forEach(function (h) {
      var n = m.nodes[h], r = el('tr');
      [h, n.group, n.type, m.single ? 'local-only' : n.protocol + ':' + n.port, n.dials.join(', ') || '-', n.dialedBy.join(', ') || '-'].forEach(function (c) { r.appendChild(el('td', null, c)); });
      t.appendChild(r);
    });
    tbl.appendChild(t);
  }

  function renderSummary() {
    var pane = $('pane-summary'); pane.textContent = ''; var ctx = state.ctx;
    var names = Object.keys(ctx.groups).filter(function (g) { return g !== 'all' && ctx.groupHosts(g).length; });
    pane.appendChild(el('p', 'muted', ctx.allHosts().length + ' hosts, ' + names.length + ' populated groups (' + state.model.format.toUpperCase() + ' inventory).'));
    var t = el('table'), head = el('tr');
    ['Group', 'Hosts', 'Names'].forEach(function (h) { head.appendChild(el('th', null, h)); }); t.appendChild(head);
    names.forEach(function (g) { var hs = ctx.groupHosts(g), r = el('tr'); r.appendChild(el('td', null, g)); r.appendChild(el('td', null, String(hs.length))); r.appendChild(el('td', null, hs.join(', '))); t.appendChild(r); });
    pane.appendChild(t);
    var multi = ctx.allHosts().filter(function (h) { return ctx.groupsOf(h).filter(function (g) { return g !== 'ungrouped'; }).length > 1; });
    if (multi.length) pane.appendChild(el('p', 'muted', 'Hosts in more than one group (components co-located): ' + multi.join(', ')));
    var sec = []; Object.keys(ctx.groups).forEach(function (g) { Object.keys(ctx.groups[g].vars).forEach(function (k) { if (ctx.isSecretName(k) && sec.indexOf(k) < 0) sec.push(k); }); });
    Object.keys(state.model.hosts).forEach(function (h) { Object.keys(state.model.hosts[h].vars).forEach(function (k) { if (ctx.isSecretName(k) && sec.indexOf(k) < 0) sec.push(k); }); });
    pane.appendChild(el('p', 'muted', sec.length ? sec.length + ' secret-looking variables are set in plain text (values are never shown here). Consider ansible-vault or environment-provided secrets before sharing this file.' : 'No secret-looking variables set in this inventory.'));
  }

  function copy(text, btn) {
    var done = function () { var s = $('copied'); var old = btn.textContent; btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = old; }, 1200); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    else { fallbackCopy(text); done(); }
  }
  function fallbackCopy(text) { var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) { /* ignore */ } document.body.removeChild(ta); }

  function selectTab(name) {
    document.querySelectorAll('.tabs button').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === name)); });
    ['findings', 'mesh', 'summary'].forEach(function (n) { $('pane-' + n).hidden = n !== name; });
  }

  function setVersion(id) {
    state.version = A.versions[id];
    var ac = state.version.ansibleCore, cs = $('acore'); cs.textContent = '';
    if (ac) ac.options.forEach(function (o) { var op = el('option', null, o + (ac.supported.indexOf(o) < 0 ? ' (not supported)' : '')); op.value = o; cs.appendChild(op); });
    if (ac) cs.value = ac.default;
    cs.disabled = !ac;
    var ex = $('example'), keep = ex.options[0]; ex.textContent = ''; ex.appendChild(keep);
    var labels = { good: 'Enterprise with a hop node (clean)', bad: 'Common mistakes', partial: 'Partial: controllers + execution nodes only' };
    Object.keys(state.version.examples || {}).forEach(function (k) { var o = el('option', null, labels[k] || k); o.value = k; ex.appendChild(o); });
    analyze();
  }
  function loadText(t) { $('inv').value = t; analyze(); }

  // ---- bootstrap: wait for the version packs, then fill the version menu (newest first) ----
  A.whenReady(function (errors) {
    var sel = $('version'), ids = Object.keys(A.versions);
    if (!ids.length) { $('hint').hidden = false; $('hint').textContent = 'No version pack could be loaded: ' + errors.join('; '); return; }
    (A.versionIds || ids).forEach(function (id) { if (A.versions[id]) { var o = el('option', null, A.versions[id].label); o.value = id; sel.appendChild(o); } });
    sel.addEventListener('change', function () { setVersion(sel.value); });
    setVersion(sel.value);
  });

  $('inv').addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(analyze, 300); });
  $('partial').addEventListener('change', analyze);
  $('acore').addEventListener('change', analyze);
  $('clear').addEventListener('click', function () { $('inv').value = ''; $('example').value = ''; analyze(); });
  $('example').addEventListener('change', function (e) { if (e.target.value) { loadText(state.version.examples[e.target.value]); $('partial').checked = e.target.value === 'partial'; analyze(); } });
  document.querySelectorAll('.tabs button').forEach(function (b) { b.addEventListener('click', function () { selectTab(b.dataset.tab); }); });
  $('dl-svg').addEventListener('click', function () {
    if (!state.mesh) return;
    var blob = new Blob([A.render.svg(state.mesh)], { type: 'image/svg+xml' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'receptor-mesh.svg'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  $('cp-mermaid').addEventListener('click', function (e) { if (state.mesh) copy(A.render.mermaid(state.mesh), e.target); });
  $('cp-dot').addEventListener('click', function (e) { if (state.mesh) copy(A.render.dot(state.mesh), e.target); });

  function readFile(f) { var fr = new FileReader(); fr.onload = function () { loadText(String(fr.result)); }; fr.readAsText(f); }
  $('file').addEventListener('change', function (e) { if (e.target.files[0]) readFile(e.target.files[0]); e.target.value = ''; });
  var ta = $('inv');
  ['dragenter', 'dragover'].forEach(function (ev) { ta.addEventListener(ev, function (e) { e.preventDefault(); ta.classList.add('drag'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { ta.addEventListener(ev, function (e) { e.preventDefault(); ta.classList.remove('drag'); }); });
  ta.addEventListener('drop', function (e) { if (e.dataTransfer.files[0]) readFile(e.dataTransfer.files[0]); });
})();
