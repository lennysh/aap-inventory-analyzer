/* Rules from preflight/core.yml and preflight/main.yml (feature flags). Runs entirely in the browser. */
(function (root) { 'use strict'; var U = (typeof module!=='undefined' && module.exports) ? require('../../../js/rule-util.js') : root.AIA.util;
  var PLACEHOLDER = /^<[^<>]*(set your own|your [A-Za-z ]+)[^<>]*>$/i;
  var rules = [
    U.scopeRule({ id: 'CORE-001', component: 'core', severity: 'error', kind: 'missing', title: 'Registry credentials are set', file: 'core.yml', task: 'Ensure registry username and password are provided',
      test: function (ctx, g) {
        var bundle = U.flag(ctx, g.get('bundle_install'), false), auth = U.flag(ctx, g.get('registry_auth'), true), out = [];
        if (bundle !== false || auth !== true) return [];
        ['registry_username', 'registry_password'].forEach(function (n) {
          var st = U.fill(ctx, g.get(n));
          if (st !== 'ok') out.push(U.reqFinding(ctx, n, st, 'when registry_auth=true (the default) and bundle_install is not true. Set registry_auth=false only for an open registry.'));
        });
        return out;
      } }),
    U.requiredRule({ id: 'CORE-002', component: 'core', severity: 'error', title: 'bundle_dir is set for bundle installs', file: 'core.yml', task: 'Ensure bundle_dir is provided', names: ['bundle_dir'],
      when: function (ctx, g) { return U.flag(ctx, g.get('bundle_install'), false) === true; }, tail: 'when bundle_install=true (it must point at the directory holding the images/ and collections/ folders).' }),
    U.scopeRule({ id: 'CORE-003', component: 'core', severity: 'error', kind: 'invalid', title: 'feature_flags is a dictionary', file: 'main.yml', task: 'Ensure feature_flags is a dictonary',
      test: function (ctx, g) {
        if (!g.has('feature_flags')) return [];
        var v = g.get('feature_flags');
        if (U.opaque(ctx, v) || (v && typeof v === 'object' && !Array.isArray(v))) return [];
        return [{ vars: ['feature_flags'], message: 'feature_flags variable must be a dictionary. In an INI inventory use Python literal syntax, for example feature_flags={\'FEATURE_EXAMPLE_ENABLED\': True}; in a YAML inventory use a mapping.' }];
      } }),
    U.scopeRule({ id: 'CORE-004', component: 'core', severity: 'error', kind: 'invalid', title: 'feature_flags keys start with FEATURE_ and values are boolean', file: 'main.yml', task: 'Ensure feature_flags keys/values are valid',
      test: function (ctx, g) {
        var v = g.get('feature_flags'), out = [];
        if (!g.has('feature_flags') || !v || typeof v !== 'object' || Array.isArray(v) || U.opaque(ctx, v)) return [];
        Object.keys(v).forEach(function (k) {
          if (!/^FEATURE_/.test(k.toUpperCase())) out.push({ vars: ['feature_flags'], message: 'feature_flags key "' + k + '" must be prefixed with FEATURE_ (keys must be prefixed with feature_ and values must be boolean).' });
          else if (typeof v[k] !== 'boolean' && !U.opaque(ctx, v[k])) out.push({ vars: ['feature_flags'], message: 'feature_flags value for "' + k + '" must be a real boolean (True/False in an INI Python literal, true/false in YAML), not ' + JSON.stringify(v[k]) + '.' });
        });
        return out;
      } }),
    { id: 'CORE-005', component: 'core', severity: 'warning', kind: 'invalid', title: 'Template placeholder values left in the inventory', source: 'advice: example inventories ship placeholders such as <set your own>', requires: [],
      check: function (ctx) {
        var names = [], hosts = [];
        function add(n, h) { if (names.indexOf(n) < 0) names.push(n); if (h && hosts.indexOf(h) < 0) hosts.push(h); }
        Object.keys(ctx.model.groups).forEach(function (gn) {
          var gv = ctx.model.groups[gn].vars;
          Object.keys(gv).forEach(function (n) { if (U.isStr(gv[n].value) && PLACEHOLDER.test(gv[n].value.trim())) add(n); });
        });
        Object.keys(ctx.model.hosts).forEach(function (h) {
          var hv = ctx.model.hosts[h].vars;
          Object.keys(hv).forEach(function (n) { if (U.isStr(hv[n].value) && PLACEHOLDER.test(hv[n].value.trim())) add(n, h); });
        });
        return names.length ? [{ vars: names, hosts: hosts, message: names.length + ' variable(s) still contain an example placeholder (such as <set your own>) instead of a real value: ' + names.join(', ') + '. Replace them before installing.' }] : [];
      } }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = rules;
  else { root.AIA = root.AIA || {}; root.AIA._last = rules; }
})(typeof self !== 'undefined' ? self : this);
