/* Rules from preflight/tls.yml, applied per host exactly where nodes.yml includes it (cert/key pairing and CA passphrase). Whether the files exist or match cannot be checked from an inventory. */
(function (root) { 'use strict'; var U = (typeof module!=='undefined' && module.exports) ? require('../../../js/rule-util.js') : root.AIA.util;
  var PLAY = ['automationcontroller', 'automationeda', 'automationgateway', 'automationhub', 'ansiblelightspeed', 'ansiblemcp', 'automationmetrics', 'database', 'execution_nodes', 'redis'];
  function inG(ctx, h, g) { return ctx.groupHosts(g).indexOf(h) >= 0; }
  function certAuth(name) { return function (ctx, h) { var v = ctx.get(h, name); return v !== undefined && ctx.truthy(v) && !U.opaque(ctx, v); }; }
  function always() { return true; }
  // [label, certVar, keyVar, applies(ctx, host)]
  function grp(g, f) { return function (ctx, h) { return inG(ctx, h, g) && (!f || f(ctx, h)); }; }
  var PAIRS = [
    ['CA', 'ca_tls_cert', 'ca_tls_key', always],
    ['Controller', 'controller_tls_cert', 'controller_tls_key', grp('automationcontroller')],
    ['Controller PostgreSQL client', 'controller_pg_tls_cert', 'controller_pg_tls_key', grp('automationcontroller', certAuth('controller_pg_cert_auth'))],
    ['Hub', 'hub_tls_cert', 'hub_tls_key', grp('automationhub')],
    ['Hub PostgreSQL client', 'hub_pg_tls_cert', 'hub_pg_tls_key', grp('automationhub', certAuth('hub_pg_cert_auth'))],
    ['EDA', 'eda_tls_cert', 'eda_tls_key', grp('automationeda')],
    ['EDA PostgreSQL client', 'eda_pg_tls_cert', 'eda_pg_tls_key', grp('automationeda', certAuth('eda_pg_cert_auth'))],
    ['EDA event stream PostgreSQL client', 'eda_event_stream_pg_tls_cert', 'eda_event_stream_pg_tls_key', grp('automationeda', certAuth('eda_event_stream_pg_cert_auth'))],
    ['Automation metrics', 'automationmetrics_tls_cert', 'automationmetrics_tls_key', grp('automationmetrics', function (ctx, h) { return ctx.isDefined(h, 'automationmetrics_tls_cert') && ctx.isDefined(h, 'automationmetrics_tls_key'); })],
    ['Automation metrics PostgreSQL client', 'automationmetrics_pg_tls_cert', 'automationmetrics_pg_tls_key', grp('automationmetrics', certAuth('automationmetrics_pg_cert_auth'))],
    ['Lightspeed', 'lightspeed_tls_cert', 'lightspeed_tls_key', grp('ansiblelightspeed')],
    ['Lightspeed PostgreSQL client', 'lightspeed_pg_tls_cert', 'lightspeed_pg_tls_key', grp('ansiblelightspeed', certAuth('lightspeed_pg_cert_auth'))],
    ['Gateway', 'gateway_tls_cert', 'gateway_tls_key', grp('automationgateway')],
    ['Gateway envoy proxy', 'envoy_tls_cert', 'envoy_tls_key', grp('automationgateway')],
    ['Gateway redis client', 'gateway_redis_tls_cert', 'gateway_redis_tls_key', grp('automationgateway')],
    ['Gateway PostgreSQL client', 'gateway_pg_tls_cert', 'gateway_pg_tls_key', grp('automationgateway', certAuth('gateway_pg_cert_auth'))],
    ['Redis', 'redis_tls_cert', 'redis_tls_key', function (ctx, h) { var gw = ctx.groupHosts('automationgateway'); return inG(ctx, h, 'redis') || (gw.length > 0 && gw[0] === h); }],
    ['PostgreSQL (managed database)', 'postgresql_tls_cert', 'postgresql_tls_key', grp('database')],
    ['Receptor', 'receptor_tls_cert', 'receptor_tls_key', function (ctx, h) { return inG(ctx, h, 'automationcontroller') || inG(ctx, h, 'execution_nodes'); }]
  ];
  var rules = [
    { id: 'TLS-001', component: 'tls', severity: 'error', kind: 'invalid', title: 'TLS certificate and key are given together', source: 'preflight/tls.yml: Ensure both TLS certificate and key are provided', requires: [],
      check: function (ctx) {
        var out = [], inPlay = {};
        PLAY.forEach(function (g) { ctx.groupHosts(g).forEach(function (h) { inPlay[h] = true; }); });
        Object.keys(inPlay).forEach(function (h) {
          PAIRS.forEach(function (p) {
            if (!p[3](ctx, h)) return;
            var c = ctx.get(h, p[1]), k = ctx.get(h, p[2]);
            if (c === undefined && k === undefined) return;
            var sc = U.fill(ctx, c), sk = U.fill(ctx, k), bad = [];
            if (sc !== 'ok') bad.push(p[1]);
            if (sk !== 'ok') bad.push(p[2]);
            if (!bad.length) return;
            out.push({ hosts: [h], vars: [p[1], p[2]], message: 'You need to provide both TLS certificate and key files for ' + p[0] + ': ' + (c === undefined || k === undefined ? (c === undefined ? p[2] + ' is set but ' + p[1] + ' is not' : p[1] + ' is set but ' + p[2] + ' is not') : bad.join(' and ') + ' is empty or not a path string') + '.' });
          });
        });
        return U.merge(out);
      } },
    { id: 'TLS-002', component: 'tls', severity: 'error', kind: 'invalid', title: 'CA key passphrase is not empty when provided', source: 'preflight/tls.yml: Ensure TLS key passphrase is not empty when provided (CA include in nodes.yml)', requires: [],
      check: function (ctx) {
        var out = [];
        PLAY.forEach(function (gn) {
          ctx.groupHosts(gn).forEach(function (h) {
            var v = ctx.get(h, 'ca_tls_key_passphrase');
            if (v === undefined) return;
            var st = U.fill(ctx, v);
            if (st === 'empty' || st === 'nolen') out.push({ hosts: [h], vars: ['ca_tls_key_passphrase'], message: 'The TLS key passphrase must not be empty: ca_tls_key_passphrase is ' + (st === 'empty' ? 'set but empty; remove it if the CA key is not encrypted.' : 'not a text value (a number or boolean); put the value in quotes.') });
          });
        });
        return U.merge(out);
      } }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = rules;
  else { root.AIA = root.AIA || {}; root.AIA._last = rules; }
})(typeof self !== 'undefined' ? self : this);
