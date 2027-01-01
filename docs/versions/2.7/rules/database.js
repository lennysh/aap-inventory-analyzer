/* Rules from preflight/database.yml (managed [database] vs external database). postgresql.yml needs a live server and is not evaluated. */
(function (root) { 'use strict'; var U = (typeof module!=='undefined' && module.exports) ? require('../../../js/rule-util.js') : root.AIA.util;
  function dbCount(ctx) { return ctx.groupHosts('database').length; }
  var rules = [
    U.scopeRule({ id: 'DB-001', component: 'database', severity: 'error', kind: 'missing', title: 'External database admin user and password are both set when either is', file: 'database.yml', task: 'Ensure postgresql admin user and password are not empty when provided',
      test: function (ctx, g) {
        if (dbCount(ctx) !== 0 || !(g.has('postgresql_admin_username') || g.has('postgresql_admin_password'))) return [];
        var out = [];
        ['postgresql_admin_username', 'postgresql_admin_password'].forEach(function (n) {
          var st = U.fill(ctx, g.get(n));
          if (st !== 'ok') out.push(U.reqFinding(ctx, n, st, '(postgresql_admin_username and postgresql_admin_password must not be empty with external database; set both or neither).'));
        });
        return out;
      } }),
    { id: 'DB-002', component: 'database', severity: 'error', kind: 'topology', title: 'Only one managed database host', source: 'preflight/database.yml: Ensure only one managed database', requires: ['database'],
      check: function (ctx) {
        var h = ctx.groupHosts('database');
        return h.length > 1 ? [{ hosts: h, message: 'only one managed database is supported, but the [database] group has ' + h.length + ' hosts. Keep a single host in [database] (use an external database for HA).' }] : [];
      } },
    U.scopeRule({ id: 'DB-003', component: 'database', severity: 'error', kind: 'invalid', title: 'Managed database admin user is postgres', file: 'database.yml', task: 'Ensure postgresql admin username is postgres if provided', requires: ['database'],
      test: function (ctx, g) {
        if (!g.has('postgresql_admin_username')) return [];
        var v = g.get('postgresql_admin_username');
        return (U.opaque(ctx, v) || v === 'postgres') ? [] : [{ vars: ['postgresql_admin_username'], hosts: ctx.groupHosts('database'), message: 'postgresql_admin_username can only be set to "postgres" with managed database (a [database] host is defined); remove it or set it to postgres.' }];
      } }),
    U.requiredRule({ id: 'DB-004', component: 'database', severity: 'error', title: 'Managed database admin password is set', file: 'database.yml', task: 'Ensure postgresql admin password is provided', requires: ['database'], names: ['postgresql_admin_password'],
      when: function () { return true; }, tail: 'with managed database (a [database] host is defined).' })
  ];
  [['DB-005', 'postgresql_effective_cache_size', 'Check the postgresql_effective_cache_size format'], ['DB-006', 'postgresql_shared_buffers', 'Check the postgresql_shared_buffers format']].forEach(function (d) {
    rules.push(U.scopeRule({ id: d[0], component: 'database', severity: 'error', kind: 'invalid', title: d[1] + ' format is <int>MB', file: 'database.yml', task: d[2], requires: ['database'],
      test: function (ctx, g) {
        if (!g.has(d[1])) return [];
        var v = g.get(d[1]);
        if (U.opaque(ctx, v) || (U.isStr(v) && /^\d+MB$/.test(v))) return [];
        return [{ vars: [d[1]], message: 'The ' + d[1] + ' format should be <int>MB (for example 4096MB); GB units and bare numbers are rejected. Found ' + JSON.stringify(v) + '.' }];
      } }));
  });
  rules.push(U.enumRule({ id: 'DB-007', component: 'database', title: 'postgresql_password_encryption is valid', file: 'database.yml', task: 'Ensure postgresql password encryption is valid', requires: ['database'],
    name: 'postgresql_password_encryption', allowed: ['md5', 'scram-sha-256'], msg: 'Invalid postgresql_password_encryption value' }));
  if (typeof module !== 'undefined' && module.exports) module.exports = rules;
  else { root.AIA = root.AIA || {}; root.AIA._last = rules; }
})(typeof self !== 'undefined' ? self : this);
