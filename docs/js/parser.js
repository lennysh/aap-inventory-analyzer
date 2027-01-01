/* Ansible inventory parser (INI + YAML) - runs entirely in the browser, no network.
 * Mirrors Ansible's INI rules closely enough for the AAP containerized installer:
 *  - host lines are shell-split (quotes consumed) then each value is literal_eval'd
 *  - [group:vars] values are literal_eval'd from the raw text
 *  - [group:children], host ranges web[01:05], implicit all/ungrouped
 * Output model: { groups:{name:{hosts:[],children:[],vars:{}}}, hosts:{name:{vars:{}}}, errors:[{line,message}] }
 */
(function (root) {
  'use strict';

  // ---- Python-literal evaluation (subset: str, int, float, bool, None, list, tuple, dict) ----
  function literalEval(text) {
    var s = text.trim(), i = 0;
    function ws() { while (i < s.length && /\s/.test(s[i])) i++; }
    function fail() { throw new Error('not a literal'); }
    function str() {
      var q = s[i++], out = '';
      while (i < s.length && s[i] !== q) {
        if (s[i] === '\\') {
          var c = s[++i];
          out += ({ n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"' })[c] !== undefined ? ({ n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"' })[c] : '\\' + c;
          i++;
        } else out += s[i++];
      }
      if (s[i] !== q) fail();
      i++;
      return out;
    }
    function value() {
      ws();
      var c = s[i];
      if (c === "'" || c === '"') return str();
      if (c === '[' || c === '(') {
        var close = c === '[' ? ']' : ')', arr = []; i++; ws();
        while (s[i] !== close) {
          arr.push(value()); ws();
          if (s[i] === ',') { i++; ws(); } else if (s[i] !== close) fail();
        }
        i++; return arr;
      }
      if (c === '{') {
        var obj = {}; i++; ws();
        while (s[i] !== '}') {
          var k = value(); ws(); if (s[i] !== ':') fail(); i++;
          obj[k] = value(); ws();
          if (s[i] === ',') { i++; ws(); } else if (s[i] !== '}') fail();
        }
        i++; return obj;
      }
      var m = /^(?:[-+]?(?:\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+)|True|False|None)/.exec(s.slice(i));
      if (!m) fail();
      i += m[0].length;
      if (m[0] === 'True') return true;
      if (m[0] === 'False') return false;
      if (m[0] === 'None') return null;
      return Number(m[0]);
    }
    var v = value(); ws();
    if (i !== s.length) fail();
    return v;
  }
  function parseValue(raw) {
    try { return literalEval(raw); } catch (e) { return raw; }
  }

  // ---- shlex.split (posix) that also reports the text with quotes consumed ----
  function shlexSplit(line) {
    var out = [], cur = '', inTok = false, q = null;
    for (var i = 0; i < line.length; i++) {
      var c = line[i];
      if (q) {
        if (c === q) q = null;
        else if (c === '\\' && q === '"' && i + 1 < line.length && /["\\$`]/.test(line[i + 1])) cur += line[++i];
        else cur += c;
      } else if (c === "'" || c === '"') { q = c; inTok = true; }
      else if (c === '\\' && i + 1 < line.length) { cur += line[++i]; inTok = true; }
      else if (/\s/.test(c)) { if (inTok) { out.push(cur); cur = ''; inTok = false; } }
      else { cur += c; inTok = true; }
    }
    if (q) throw new Error('unbalanced quotes');
    if (inTok) out.push(cur);
    return out;
  }

  // ---- host ranges: web[01:05].x  /  db-[a:c] ----
  function expandRange(pattern) {
    var m = /\[([^\[\]:]+):([^\[\]:]+)(?::(\d+))?\]/.exec(pattern);
    if (!m) return [pattern];
    var a = m[1], b = m[2], step = m[3] ? parseInt(m[3], 10) : 1, vals = [];
    if (/^\d+$/.test(a) && /^\d+$/.test(b)) {
      var w = a.length > 1 && a[0] === '0' ? a.length : 0, lo = parseInt(a, 10), hi = parseInt(b, 10);
      for (var n = lo; n <= hi; n += step) { var t = String(n); while (t.length < w) t = '0' + t; vals.push(t); }
    } else if (a.length === 1 && b.length === 1) {
      for (var c = a.charCodeAt(0); c <= b.charCodeAt(0); c += step) vals.push(String.fromCharCode(c));
    } else return [pattern];
    var out = [];
    vals.forEach(function (v) {
      expandRange(pattern.slice(0, m.index) + v + pattern.slice(m.index + m[0].length)).forEach(function (x) { out.push(x); });
    });
    return out;
  }

  function newModel() {
    var m = { groups: {}, hosts: {}, errors: [], format: 'ini' };
    ensureGroup(m, 'all'); ensureGroup(m, 'ungrouped');
    return m;
  }
  function ensureGroup(m, n) { return m.groups[n] || (m.groups[n] = { name: n, hosts: [], children: [], vars: {} }); }
  function ensureHost(m, n) { return m.hosts[n] || (m.hosts[n] = { name: n, vars: {} }); }
  function addHostTo(m, g, h) { ensureHost(m, h); var G = ensureGroup(m, g); if (G.hosts.indexOf(h) < 0) G.hosts.push(h); }

  // ---- INI ----
  function parseIni(text) {
    var m = newModel(), section = { name: 'ungrouped', kind: 'hosts' };
    text.split(/\r?\n/).forEach(function (raw, idx) {
      var ln = idx + 1, line = raw.trim();
      if (!line || line[0] === '#' || line[0] === ';') return;
      var sec = /^\[([^\]]+)\]\s*(?:[#;].*)?$/.exec(line);
      if (sec) {
        var parts = sec[1].split(':'), kind = 'hosts';
        if (parts.length === 2 && parts[1] === 'vars') kind = 'vars';
        else if (parts.length === 2 && parts[1] === 'children') kind = 'children';
        else if (parts.length !== 1) { m.errors.push({ line: ln, message: 'Unknown section type "[' + sec[1] + ']"' }); section = { name: null, kind: 'skip' }; return; }
        section = { name: parts[0], kind: kind }; ensureGroup(m, parts[0]);
        return;
      }
      if (section.kind === 'skip') return;
      if (section.kind === 'vars') {
        var mv = /^([^=\s]+)\s*=\s*(.*)$/.exec(line);
        if (!mv) { m.errors.push({ line: ln, message: 'Invalid variable line in [' + section.name + ':vars]: expected key=value' }); return; }
        ensureGroup(m, section.name).vars[mv[1]] = { value: parseValue(mv[2].replace(/\s+#.*$/, '')), line: ln };
        return;
      }
      if (section.kind === 'children') {
        var c = line.replace(/\s+#.*$/, '').trim();
        ensureGroup(m, c);
        if (ensureGroup(m, section.name).children.indexOf(c) < 0) m.groups[section.name].children.push(c);
        return;
      }
      // host line
      var toks;
      try { toks = shlexSplit(line.replace(/(^|\s)#.*$/, '')); } catch (e) { m.errors.push({ line: ln, message: 'Could not parse host line: ' + e.message }); return; }
      if (!toks.length) return;
      var hostTok = toks.shift(), vars = {};
      for (var t = 0; t < toks.length; t++) {
        var kv = /^([^=]+)=(.*)$/.exec(toks[t]);
        if (!kv) { m.errors.push({ line: ln, message: 'Expected key=value but found "' + toks[t] + '" (after host "' + hostTok + '")' }); continue; }
        vars[kv[1]] = { value: parseValue(kv[2]), line: ln };
      }
      expandRange(hostTok).forEach(function (h) {
        addHostTo(m, section.name, h);
        var hv = ensureHost(m, h).vars;
        Object.keys(vars).forEach(function (k) { hv[k] = vars[k]; });
      });
    });
    return finalize(m);
  }

  // ---- YAML (needs js-yaml: jsyaml global or passed in) ----
  function parseYaml(text, yamlLib) {
    var m = newModel(); m.format = 'yaml';
    var doc;
    try { doc = yamlLib.load(text); } catch (e) { m.errors.push({ line: e.mark ? e.mark.line + 1 : 0, message: 'YAML error: ' + (e.reason || e.message) }); return finalize(m); }
    if (!doc || typeof doc !== 'object') { m.errors.push({ line: 0, message: 'YAML inventory must be a mapping with an "all" key or group names' }); return finalize(m); }
    function wrap(o) { var r = {}; Object.keys(o || {}).forEach(function (k) { r[k] = { value: o[k], line: 0 }; }); return r; }
    function walk(name, node) {
      var G = ensureGroup(m, name); node = node || {};
      Object.assign(G.vars, wrap(node.vars));
      Object.keys(node.hosts || {}).forEach(function (pat) {
        expandRange(pat).forEach(function (h) {
          addHostTo(m, name, h); Object.assign(ensureHost(m, h).vars, wrap(node.hosts[pat]));
        });
      });
      Object.keys(node.children || {}).forEach(function (c) {
        ensureGroup(m, c); if (G.children.indexOf(c) < 0) G.children.push(c);
        walk(c, node.children[c]);
      });
    }
    if (doc.all && typeof doc.all === 'object') walk('all', doc.all);
    Object.keys(doc).forEach(function (k) { if (k !== 'all') walk(k, doc[k]); });
    return finalize(m);
  }

  // ---- shared post-processing: membership, ungrouped, cycles ----
  function finalize(m) {
    var grouped = {};
    Object.keys(m.groups).forEach(function (g) {
      if (g === 'all' || g === 'ungrouped') return;
      m.groups[g].hosts.forEach(function (h) { grouped[h] = true; });
    });
    Object.keys(m.groups).forEach(function (g) {
      if (g === 'all') return;
      m.groups[g].children.forEach(function (c) { if (c === g) m.errors.push({ line: 0, message: 'Group "' + g + '" lists itself as a child' }); });
    });
    // top-level groups are implicit children of all; cycle check via DFS
    var state = {};
    (function dfs(g, path) {
      if (state[g] === 2) return;
      if (state[g] === 1) { m.errors.push({ line: 0, message: 'Group children cycle: ' + path.concat(g).join(' -> ') }); return; }
      state[g] = 1;
      (m.groups[g] ? m.groups[g].children : []).forEach(function (c) { if (c !== g) dfs(c, path.concat(g)); });
      state[g] = 2;
    })('all', []);
    Object.keys(m.groups).forEach(function (g) { if (!state[g] && g !== 'all') state[g] = 0; });
    Object.keys(m.hosts).forEach(function (h) {
      if (!grouped[h] && m.groups.ungrouped.hosts.indexOf(h) < 0) m.groups.ungrouped.hosts.push(h);
    });
    return m;
  }

  function looksLikeYaml(text) {
    var first = text.split(/\r?\n/).filter(function (l) { return l.trim() && !/^\s*#/.test(l); })[0] || '';
    return /^---/.test(first) || /^[A-Za-z0-9_\-.]+:\s*($|#)/.test(first) && !/^\[/.test(first) || /^\s*all:\s*$/.test(first);
  }
  function parse(text, opts) {
    opts = opts || {};
    var fmt = opts.format || (looksLikeYaml(text) ? 'yaml' : 'ini');
    if (fmt === 'yaml') {
      var lib = opts.yaml || root.jsyaml;
      if (!lib) { var m = newModel(); m.errors.push({ line: 0, message: 'YAML parser not loaded' }); return m; }
      return parseYaml(text, lib);
    }
    return parseIni(text);
  }

  var api = { parse: parse, parseIni: parseIni, parseYaml: parseYaml, literalEval: literalEval, shlexSplit: shlexSplit, expandRange: expandRange };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.AIA = root.AIA || {}; root.AIA.parser = api; }
})(typeof self !== 'undefined' ? self : this);
