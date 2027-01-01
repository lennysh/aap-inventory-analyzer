/* Rule engine. Runs every registered rule against an inventory context.
 * Partial-inventory mode: rules whose `requires` groups are absent are skipped silently, and
 * findings of kind "missing" (required variable/group not present) are downgraded to "info"
 * because the user may have pasted only a fragment. */
(function (root) {
  'use strict';
  var ORDER = { error: 0, warning: 1, info: 2 };

  function run(ctx, rules, opts) {
    opts = opts || {};
    var partial = !!opts.partial, findings = [], skipped = [];
    rules.forEach(function (r) {
      var missingGroups = (r.requires || []).filter(function (g) { return !ctx.hasGroup(g); });
      if (missingGroups.length) { skipped.push({ id: r.id, groups: missingGroups }); return; }
      var res;
      try { res = r.check(ctx) || []; }
      catch (e) { res = [{ message: 'Internal error while evaluating this rule: ' + e.message }]; r = Object.assign({}, r, { severity: 'info' }); }
      res.forEach(function (f) {
        var sev = r.severity;
        var kind = f.kind || r.kind || 'invalid';
        if (partial && kind === 'missing') sev = 'info';
        findings.push({ id: r.id, component: r.component, severity: sev, kind: kind, title: r.title, message: f.message,
                        hosts: f.hosts || [], vars: f.vars || [], line: f.line, source: r.source, downgraded: partial && kind === 'missing' && r.severity !== 'info' });
      });
    });
    findings.sort(function (a, b) { return ORDER[a.severity] - ORDER[b.severity] || (a.component < b.component ? -1 : a.component > b.component ? 1 : 0) || (a.id < b.id ? -1 : 1); });
    return { findings: findings, skipped: skipped };
  }

  var api = { run: run };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.AIA = root.AIA || {}; root.AIA.analyzer = api; }
})(typeof self !== 'undefined' ? self : this);
