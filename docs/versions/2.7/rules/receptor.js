/* Receptor mesh rules (facts.yml peer logic + preflight/receptor.yml). Findings come from mesh.js. */
(function (root) {
  'use strict';
  function make(id, severity, key, title) {
    return { id: id, component: 'receptor', severity: severity, kind: 'topology', title: title,
      source: 'preflight/receptor.yml + receptor/tasks/facts.yml', requires: ['automationcontroller'],
      check: function (ctx) { return ctx.version.mesh.build(ctx)[key]; } };
  }
  var rules = [
    make('RCPT-001', 'error', 'errors', 'Receptor mesh configuration error'),
    make('RCPT-002', 'warning', 'warnings', 'Receptor mesh warning'),
    make('RCPT-003', 'info', 'notes', 'Receptor mesh note')
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = rules;
  else { root.AIA = root.AIA || {}; root.AIA._last = rules; }
})(typeof self !== 'undefined' ? self : this);
