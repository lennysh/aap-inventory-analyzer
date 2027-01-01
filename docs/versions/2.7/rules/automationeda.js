/* Rules from preflight/automationeda.yml (de_extra_images etc.). */
(function (root) { 'use strict'; var U = (typeof module!=='undefined' && module.exports) ? require('../../../js/rule-util.js') : root.AIA.util;
  var E = 'automationeda', F = 'automationeda.yml', TYPES = ['api', 'hybrid', 'event-stream', 'worker'];
  var rules = [
    U.requiredRule({ id: 'EDA-001', component: 'eda', title: 'EDA admin password is set', file: F, task: 'Ensure eda admin password is provided', requires: [E], names: ['eda_admin_password'], when: function () { return true; } })
  ];
  // Credentials for a secondary DB user (event stream / event persistence) on an external DB without admin credentials.
  function secondaryCreds(id, label, pv, user, file, task, extraWhen) {
    return U.scopeRule({ id: id, component: 'eda', severity: 'error', kind: 'missing', title: 'EDA ' + label + ' database credentials are set for an external database', file: F, task: task, requires: [E],
      test: function (ctx, g) {
        if (!U.noDb(ctx) || g.has('postgresql_admin_password') || (extraWhen && !extraWhen(ctx, g))) return [];
        var pw = g.get(pv + '_password'), cert = U.flag(ctx, g.get(pv + '_cert_auth'), false);
        if (cert !== false) return [];
        var st = U.fill(ctx, pw);
        if (st === 'ok') return [];
        var f = U.reqFinding(ctx, pv + '_password', st, '');
        f.message = 'When using an external database without postgresql_admin_password, you must configure authentication for the ' + label + ' database user. Either set ' + pv + '_password for password authentication, or set ' + pv + '_cert_auth=true with the required TLS certificate and key for certificate authentication. The ' + label + ' user (' + user + ' by default) must be pre-created on your external database.' + (st === 'undefined' ? '' : ' Note: ' + pv + '_password is set but unusable (empty or not text).');
        return [f];
      } });
  }
  function ssl(id, label, name, file, task, extraWhen) {
    return U.enumRule({ id: id, component: 'eda', title: label + ' sslmode is valid', file: F, task: task, requires: [E], name: name, allowed: U.SSL_MODES, when: extraWhen, msg: 'Invalid ' + label + ' postgresql sslmode value' });
  }
  var main = U.pgFamily({ comp: 'eda', requires: [E], file: F, vp: 'eda_pg', label: 'EDA', sslLabel: 'eda', ids: { ssl: 'EDA-002', host: 'EDA-005', pass: 'EDA-006', ext: 'EDA-007', files: 'EDA-008', verify: 'EDA-009' } });
  rules.push(main[0]);
  rules.push(secondaryCreds('EDA-003', 'event stream', 'eda_event_stream_pg', 'eda_event_stream', F, 'Ensure eda event stream postgresql credentials are provided for external database'));
  rules.push(ssl('EDA-004', 'EDA event stream', 'eda_event_stream_pg_sslmode', F, 'Ensure eda event stream postgresql sslmode is a valid choice'));
  main.slice(1).forEach(function (r) { rules.push(r); });
  // event stream user cert auth (no password/host/sslmode-enum rules of its own beyond the ones above/below)
  var es = U.pgFamily({ comp: 'eda', requires: [E], file: F, vp: 'eda_event_stream_pg', label: 'EDA event stream', sslLabel: 'eda event stream', ids: { ssl: 'x1', host: 'x2', pass: 'x3', ext: 'EDA-010', files: 'EDA-011', verify: 'EDA-012' } });
  [es[3], es[4], es[5]].forEach(function (r) { rules.push(r); });
  rules.push(secondaryCreds('EDA-013', 'event persistence', 'eda_event_persistence_pg', 'eda_event_persistence', F, 'Ensure eda event persistence postgresql credentials are provided for external database',
    function (ctx, g) { return U.flag(ctx, g.get('eda_event_persistence_deploy_db'), false) === true; }));
  var persistOn = function (ctx, g) { return U.flag(ctx, g.get('eda_event_persistence_deploy_db'), false) === true; };
  rules.push(ssl('EDA-014', 'EDA event persistence', 'eda_event_persistence_pg_sslmode', F, 'Ensure eda event persistence postgresql sslmode is a valid choice', persistOn));
  var ep = U.pgFamily({ comp: 'eda', requires: [E], file: F, vp: 'eda_event_persistence_pg', label: 'EDA event persistence', sslLabel: 'eda event persistence', when: persistOn, ids: { ssl: 'x1', host: 'x2', pass: 'x3', ext: 'EDA-015', files: 'EDA-016', verify: 'EDA-017' } });
  [ep[3], ep[4], ep[5]].forEach(function (r) { rules.push(r); });
  rules.push(
    { id: 'EDA-018', component: 'eda', severity: 'error', kind: 'invalid', title: 'eda_type is valid', source: 'preflight/automationeda.yml: Ensure eda type is a valid choice', requires: [E],
      check: function (ctx) {
        var out = [];
        ctx.groupHosts(E).forEach(function (h) {
          var v = ctx.get(h, 'eda_type');
          if (v === undefined || U.opaque(ctx, v) || TYPES.indexOf(v) >= 0) return;
          out.push({ hosts: [h], vars: ['eda_type'], message: 'Invalid eda_type value (' + JSON.stringify(v) + '). Only api, hybrid, event-stream and worker are allowed.' });
        });
        return U.merge(out);
      } },
    { id: 'EDA-019', component: 'eda', severity: 'error', kind: 'topology', title: 'Without hybrid nodes, EDA needs api, event-stream and worker nodes', source: 'preflight/automationeda.yml: Ensure api, event-stream and worker node exist when no hybrid', requires: [E],
      check: function (ctx) {
        var hosts = ctx.groupHosts(E), cnt = { api: 0, hybrid: 0, 'event-stream': 0, worker: 0 }, dflt = 0;
        for (var i = 0; i < hosts.length; i++) {
          var v = ctx.get(hosts[i], 'eda_type');
          if (v === undefined) dflt++;
          else if (U.opaque(ctx, v)) return [];
          else if (cnt[v] !== undefined) cnt[v]++;
        }
        if (dflt > 0 || cnt.hybrid > 0 || (cnt.api > 0 && cnt['event-stream'] > 0 && cnt.worker > 0)) return [];
        var miss = ['api', 'event-stream', 'worker'].filter(function (t) { return cnt[t] === 0; });
        return [{ hosts: hosts, vars: ['eda_type'], message: 'You need at least 1 api node, 1 event-stream node and 1 worker node if there are no hybrid nodes (every [automationeda] host sets eda_type and none is hybrid). Missing: ' + miss.join(', ') + '. Add hosts with those eda_type values or make a host hybrid (or leave eda_type unset).' }];
      } },
    U.scopeRule({ id: 'EDA-020', component: 'eda', severity: 'error', kind: 'invalid', title: 'de_extra_images items have name and image', file: F, task: 'Check DE extra images structure', requires: [E],
      test: function (ctx, g) { return U.imageListFindings(ctx, g, 'de_extra_images'); } }),
    U.urlRule({ id: 'EDA-021', component: 'eda', file: F, task: 'Ensure automation eda event-stream url format when provided', requires: [E], name: 'eda_event_stream_url' }),
    U.urlRule({ id: 'EDA-022', component: 'eda', file: F, task: 'Ensure automation eda event-stream mtls url format when provided', requires: [E], name: 'eda_event_stream_mtls_url' }),
    U.scopeRule({ id: 'EDA-023', component: 'eda', severity: 'error', kind: 'invalid', title: 'EDA event stream URL and mTLS URL are different', file: F, task: 'Ensure automation eda event-stream url and mtls url are not the same', requires: [E],
      test: function (ctx, g) {
        if (!g.has('eda_event_stream_url') || !g.has('eda_event_stream_mtls_url')) return [];
        var a = g.get('eda_event_stream_url'), b = g.get('eda_event_stream_mtls_url');
        var p = g.has('eda_event_stream_prefix_path') ? g.get('eda_event_stream_prefix_path') : 'eda-event-streams';
        var q = g.has('eda_event_stream_mtls_prefix_path') ? g.get('eda_event_stream_mtls_prefix_path') : 'mtls/eda-event-streams';
        if ([a, b, p, q].some(function (x) { return U.opaque(ctx, x); })) return [];
        if (a !== b && p !== q) return [];
        return [{ vars: ['eda_event_stream_url', 'eda_event_stream_mtls_url'], message: 'EDA event stream URL and mTLS URL cannot be the same with the same path (' + (a === b ? 'eda_event_stream_url equals eda_event_stream_mtls_url' : 'eda_event_stream_prefix_path equals eda_event_stream_mtls_prefix_path') + '). Use distinct URLs and different prefix paths.' }];
      } })
  );
  if (typeof module !== 'undefined' && module.exports) module.exports = rules;
  else { root.AIA = root.AIA || {}; root.AIA._last = rules; }
})(typeof self !== 'undefined' ? self : this);
