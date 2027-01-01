/* Inventory context: group flattening + Ansible-style variable precedence.
 * Wraps the model from parser.js. Pure functions, no DOM, no network. */
(function (root) {
  'use strict';

  var SECRET_RE = /(pass(word|phrase)?|secret|token|_key$|^key$|private|credential|vault)/i;
  function isSecretName(n) { return SECRET_RE.test(n) && !/(_key_file|_keyfile|_key_path|_cert|_ca_|_tls_key$)/i.test(n) ? true : /(password|passphrase|secret|token)/i.test(n); }

  function create(model, version, opts) {
    var core = (opts && opts.ansibleCore) || (version && version.ansibleCore && version.ansibleCore.default) || null;
    var groups = model.groups, hostCache = {}, flatCache = {};

    // depth = longest path from 'all' (top-level groups are children of all)
    var depth = { all: 0 };
    (function calc(g, d, seen) {
      if (seen.indexOf(g) >= 0) return;
      (groups[g] ? groups[g].children : []).forEach(function (c) {
        if ((depth[c] === undefined || depth[c] < d + 1)) { depth[c] = d + 1; }
        calc(c, d + 1, seen.concat(g));
      });
    })('all', 0, []);
    Object.keys(groups).forEach(function (g) { if (depth[g] === undefined) depth[g] = 1; });

    function groupHosts(name, seen) {
      if (!groups[name]) return [];
      if (name === 'all') return Object.keys(model.hosts);
      if (!seen && flatCache[name]) return flatCache[name];
      seen = seen || [];
      if (seen.indexOf(name) >= 0) return [];
      var out = groups[name].hosts.slice();
      groups[name].children.forEach(function (c) {
        groupHosts(c, seen.concat(name)).forEach(function (h) { if (out.indexOf(h) < 0) out.push(h); });
      });
      if (!seen.length) flatCache[name] = out;
      return out;
    }
    function groupsOf(host) {
      return Object.keys(groups).filter(function (g) { return g !== 'all' && groupHosts(g).indexOf(host) >= 0; });
    }
    // merged variables with provenance {value, line, source}
    function varsDetailed(host) {
      if (hostCache[host]) return hostCache[host];
      var out = {}, gs = groupsOf(host).sort(function (a, b) { return depth[a] - depth[b] || (a < b ? -1 : 1); });
      ['all'].concat(gs).forEach(function (g) {
        var v = groups[g].vars;
        Object.keys(v).forEach(function (k) { out[k] = { value: v[k].value, line: v[k].line, source: 'group ' + g }; });
      });
      var hv = model.hosts[host] ? model.hosts[host].vars : {};
      Object.keys(hv).forEach(function (k) { out[k] = { value: hv[k].value, line: hv[k].line, source: 'host ' + host }; });
      return (hostCache[host] = out);
    }
    function vars(host) {
      var d = varsDetailed(host), o = {};
      Object.keys(d).forEach(function (k) { o[k] = d[k].value; });
      return o;
    }
    function get(host, name, dflt) { var d = varsDetailed(host)[name]; return d === undefined ? dflt : d.value; }
    function isDefined(host, name) { return varsDetailed(host)[name] !== undefined; }
    function isTemplated(v) { return typeof v === 'string' && v.indexOf('{{') >= 0; }
    function truthy(v) { // Ansible `| bool`
      if (typeof v === 'boolean') return v;
      if (typeof v === 'number') return v !== 0;
      return typeof v === 'string' && /^(true|yes|on|1|y|t)$/i.test(v.trim());
    }
    function allHosts() { return Object.keys(model.hosts); }
    // a variable is "set somewhere" if any host (or all) defines it
    function definedAnywhere(name) { return allHosts().some(function (h) { return isDefined(h, name); }); }
    function hasGroup(name) { return groupHosts(name).length > 0; }
    function isVault(v) { return typeof v === 'string' && /^\$ANSIBLE_VAULT;/.test(v); }

    return {
      model: model, version: version, ansibleCore: core, ansibleMinor: core ? parseInt(String(core).split('.')[1], 10) : null, groups: groups, groupHosts: groupHosts, groupsOf: groupsOf, vars: vars, varsDetailed: varsDetailed,
      get: get, isDefined: isDefined, isTemplated: isTemplated, truthy: truthy, allHosts: allHosts,
      definedAnywhere: definedAnywhere, hasGroup: hasGroup, isSecretName: isSecretName, isVault: isVault
    };
  }

  var api = { create: create, isSecretName: isSecretName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.AIA = root.AIA || {}; root.AIA.inventory = api; }
})(typeof self !== 'undefined' ? self : this);
