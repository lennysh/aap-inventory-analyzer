/* Rules from preflight/automationgateway.yml. main.yml includes this file unconditionally, so these run even without a gateway group (missing-kind findings are downgraded for partial inventories). */
(function (root) { 'use strict'; var U = (typeof module!=='undefined' && module.exports) ? require('../../../js/rule-util.js') : root.AIA.util;
  var F = 'automationgateway.yml';
  var rules = [
    { id: 'GW-001', component: 'gateway', severity: 'error', kind: 'missing', title: 'An [automationgateway] host is defined', source: 'preflight/automationgateway.yml: Ensure a gateway node is present', requires: [],
      check: function (ctx) { return ctx.groupHosts('automationgateway').length ? [] : [{ vars: [], message: 'You must have a host set in the [automationgateway] section.' }]; } },
    U.requiredRule({ id: 'GW-002', component: 'gateway', title: 'Gateway admin password is set', file: F, task: 'Ensure gateway admin password is provided', names: ['gateway_admin_password'], when: function () { return true; } })
  ];
  U.pgFamily({ comp: 'gateway', file: F, vp: 'gateway_pg', label: 'Gateway', sslLabel: 'gateway', ids: { ssl: 'GW-003', host: 'GW-004', pass: 'GW-005', ext: 'GW-006', files: 'GW-007', verify: 'GW-008' } }).forEach(function (r) { rules.push(r); });
  rules.push(U.urlRule({ id: 'GW-009', component: 'gateway', file: F, task: 'Ensure automation gateway url format when provided', requires: [], name: 'gateway_main_url' }));
  if (typeof module !== 'undefined' && module.exports) module.exports = rules;
  else { root.AIA = root.AIA || {}; root.AIA._last = rules; }
})(typeof self !== 'undefined' ? self : this);
