/* Inventory hygiene: misspelled/unknown installer variables and group names. */
(function (root) {
  'use strict';
  var KNOWN_GROUPS = ['automationgateway', 'automationcontroller', 'execution_nodes', 'automationhub', 'automationeda',
    'ansiblelightspeed', 'ansiblemcp', 'automationmetrics', 'database', 'redis'];
  var EXTRA_PREFIXES = ['automationgateway', 'automationhub', 'automationeda', 'automationcontroller', 'ansiblelightspeed'];
  var cache = null;
  // component prefixes of installer variables (from the catalog), so we only police names that look like installer vars
  function catalog(ctx) {
    if (cache && cache.cat === ctx.version.varCatalog) return cache;
    var CAT = ctx.version.varCatalog, counts = {};
    Object.keys(CAT).forEach(function (n) { var p = n.split('_')[0]; counts[p] = (counts[p] || 0) + 1; });
    cache = { cat: CAT, names: Object.keys(CAT), prefixes: Object.keys(counts).filter(function (p) { return counts[p] >= 4; }).concat(EXTRA_PREFIXES) };
    return cache;
  }

  function lev(a, b) {
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) d[i] = [i];
    for (j = 1; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function nearest(word, list, max) {
    var best = null, bd = 1e9;
    list.forEach(function (c) { var d = lev(word, c); if (d < bd) { bd = d; best = c; } });
    return best !== null && bd <= (max === undefined ? Math.max(2, Math.floor(word.length * 0.25)) : max) ? best : null;
  }
  function where(g, host) { return host ? 'host ' + host : '[' + g + ':vars]'; }

  var rules = [
    { id: 'INV-001', component: 'inventory', severity: 'warning', kind: 'invalid', title: 'Unknown installer variable',
      source: 'installer README variable tables', requires: [],
      check: function (ctx) {
        var out = [], m = ctx.model, C = catalog(ctx), CAT = C.cat, PREFIXES = C.prefixes, names = C.names;
        function scan(vars, label, host) {
          Object.keys(vars).forEach(function (k) {
            var pfx = k.split('_')[0];
            if (CAT[k] || /^(ansible_|_)/.test(k) || (PREFIXES.indexOf(pfx) < 0 && !(pfx.length >= 5 && nearest(pfx, PREFIXES, 2)))) return;
            var s = nearest(k, names);
            out.push({ hosts: host ? [host] : [], vars: [k], line: vars[k].line || undefined,
              message: '"' + k + '" (' + label + ') is not a documented AAP ' + ctx.version.id + ' ' + ctx.version.installer + ' installer variable, so the installer ignores it.' + (s ? ' Did you mean "' + s + '"?' : '') });
          });
        }
        Object.keys(m.groups).forEach(function (g) { scan(m.groups[g].vars, where(g), null); });
        Object.keys(m.hosts).forEach(function (h) { scan(m.hosts[h].vars, where(null, h), h); });
        return out;
      } },
    { id: 'INV-002', component: 'inventory', severity: 'warning', kind: 'invalid', title: 'Unknown inventory group',
      source: 'installer playbooks (hosts: lines)', requires: [],
      check: function (ctx) {
        var out = [];
        Object.keys(ctx.groups).forEach(function (g) {
          if (g === 'all' || g === 'ungrouped' || KNOWN_GROUPS.indexOf(g) >= 0) return;
          var s = nearest(g, KNOWN_GROUPS, Math.max(2, Math.floor(g.length * 0.3)));
          if (s) out.push({ hosts: ctx.groupHosts(g), vars: [], message: 'Group [' + g + '] is not an installer group. Did you mean [' + s + ']? Hosts in a misspelled group get no components installed.' });
        });
        return out;
      } }
  ];
  if (typeof module !== 'undefined' && module.exports) { module.exports = rules; module.exports.nearest = nearest; }
  else { root.AIA = root.AIA || {}; root.AIA._last = rules; }
})(typeof self !== 'undefined' ? self : this);
