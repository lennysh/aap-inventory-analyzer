/* Rules from preflight/redis.yml */
(function (root) { 'use strict'; var U = (typeof module!=='undefined' && module.exports) ? require('../../../js/rule-util.js') : root.AIA.util;
  var rules = [
    U.enumRule({ id: 'REDIS-001', component: 'redis', title: 'redis_mode is valid', file: 'redis.yml', task: 'Ensure redis mode is a valid choice', name: 'redis_mode', allowed: ['cluster', 'standalone'], msg: 'Invalid redis mode value' }),
    { id: 'REDIS-002', component: 'redis', severity: 'error', kind: 'topology', title: 'Redis cluster mode needs at least 6 [redis] hosts', source: 'preflight/redis.yml: Ensure redis cluster is correctly configured', requires: [],
      check: function (ctx) {
        var g = U.scope(ctx), mode = g.has('redis_mode') ? g.get('redis_mode') : 'cluster';
        if (U.opaque(ctx, mode) || mode !== 'cluster') return [];
        var n = ctx.groupHosts('redis').length;
        if (n >= 6) return [];
        var msg = 'A [redis] group with at least 6 nodes is required for redis cluster mode (the default). Found ' + n + '. Add hosts to [redis] or set redis_mode=standalone (for example for a single-node growth topology).';
        return [{ kind: n === 0 ? 'missing' : 'topology', hosts: ctx.groupHosts('redis'), vars: ['redis_mode'], message: msg }];
      } }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = rules;
  else { root.AIA = root.AIA || {}; root.AIA._last = rules; }
})(typeof self !== 'undefined' ? self : this);
