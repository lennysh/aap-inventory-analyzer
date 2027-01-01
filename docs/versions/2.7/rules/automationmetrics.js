/* Rules from preflight/automationmetrics.yml. Included when [automationmetrics] has hosts, or [automationcontroller] has hosts and automationmetrics_skip_install is not true. */
(function (root) { 'use strict'; var U = (typeof module!=='undefined' && module.exports) ? require('../../../js/rule-util.js') : root.AIA.util;
  var F = 'automationmetrics.yml';
  function included(ctx, g) {
    if (ctx.groupHosts('automationmetrics').length) return true;
    return ctx.groupHosts('automationcontroller').length > 0 && U.flag(ctx, g.get('automationmetrics_skip_install'), false) === false;
  }
  function hasCtrl(ctx) { return ctx.groupHosts('automationcontroller').length > 0; }
  var rules = [
    { id: 'MET-001', component: 'metrics', severity: 'error', kind: 'missing', title: 'An [automationmetrics] host is defined when a controller is deployed', source: 'preflight/automationmetrics.yml: Ensure an automation metrics node is present', requires: ['automationcontroller'],
      check: function (ctx) {
        var g = U.scope(ctx);
        if (ctx.groupHosts('automationmetrics').length || U.flag(ctx, g.get('automationmetrics_skip_install'), false) !== false) return [];
        return [{ vars: ['automationmetrics_skip_install'], message: 'You must have a host set in the [automationmetrics] section (the Automation Metrics Service is deployed with every Automation Controller). Add a host to [automationmetrics] or set automationmetrics_skip_install=true.' }];
      } },
    { id: 'MET-002', component: 'metrics', severity: 'error', kind: 'missing', title: 'Metrics service needs an [automationgateway] group', source: 'preflight/automationmetrics.yml: Ensure automation gateway is configured when deploying automation metrics', requires: [],
      check: function (ctx) {
        return (included(ctx, U.scope(ctx)) && !ctx.groupHosts('automationgateway').length) ? [{ vars: [], message: 'automationgateway group must be defined when deploying automationmetrics.' }] : [];
      } }
  ];
  var pg = U.pgFamily({ comp: 'metrics', file: F, vp: 'automationmetrics_pg', label: 'Metrics service', sslLabel: 'automation metrics', when: included, ids: { ssl: 'MET-003', host: 'MET-004', pass: 'MET-005', ext: 'MET-010', files: 'MET-011', verify: 'MET-012' } });
  var rd = U.pgFamily({ comp: 'metrics', file: F, vp: 'automationmetrics_controller_read_pg', label: 'Metrics service controller read', sslLabel: 'automation metrics controller read', when: included,
    hostWhen: function (ctx) { return hasCtrl(ctx); }, passWhen: function (ctx) { return hasCtrl(ctx); }, ids: { ssl: 'MET-008', host: 'MET-006', pass: 'MET-007', ext: 'MET-013', files: 'MET-014', verify: 'MET-015' } });
  // order: pg ssl/host/pass, read host/pass, read ssl, db name, then the cert-auth checks
  [pg[0], pg[1], pg[2], rd[1], rd[2]].forEach(function (r) { rules.push(r); });
  rules.push(rd[0]);
  rules.push(U.scopeRule({ id: 'MET-009', component: 'metrics', severity: 'error', kind: 'invalid', title: 'Metrics controller read database matches controller_pg_database', file: F, task: 'Ensure automation metrics controller database name matches controller database',
    test: function (ctx, g) {
      if (!hasCtrl(ctx) || !g.has('automationmetrics_controller_read_pg_database')) return [];
      var a = g.get('automationmetrics_controller_read_pg_database'), b = g.has('controller_pg_database') ? g.get('controller_pg_database') : 'awx';
      if (!a || U.opaque(ctx, a) || U.opaque(ctx, b) || a === b) return [];
      return [{ vars: ['automationmetrics_controller_read_pg_database', 'controller_pg_database'], message: 'automationmetrics_controller_read_pg_database ' + JSON.stringify(a) + ' must match controller_pg_database ' + JSON.stringify(b) + ' (default awx).' }];
    } }));
  [pg[3], pg[4], pg[5], rd[3], rd[4], rd[5]].forEach(function (r) { rules.push(r); });
  if (typeof module !== 'undefined' && module.exports) module.exports = rules;
  else { root.AIA = root.AIA || {}; root.AIA._last = rules; }
})(typeof self !== 'undefined' ? self : this);
