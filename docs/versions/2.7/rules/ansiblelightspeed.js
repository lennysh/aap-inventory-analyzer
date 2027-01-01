/* Rules from preflight/ansiblelightspeed.yml (tech preview component). */
(function (root) { 'use strict'; var U = (typeof module!=='undefined' && module.exports) ? require('../../../js/rule-util.js') : root.AIA.util;
  var L = 'ansiblelightspeed', F = 'ansiblelightspeed.yml';
  function on(ctx, g, n) { return g.has(n) && U.flag(ctx, g.get(n), false) === true; }
  var rules = [
    U.requiredRule({ id: 'LS-001', component: 'lightspeed', title: 'Lightspeed admin password is set', file: F, task: 'Ensure lightspeed admin password is provided', requires: [L], names: ['lightspeed_admin_password'], when: function () { return true; } })
  ];
  U.pgFamily({ comp: 'lightspeed', requires: [L], file: F, vp: 'lightspeed_pg', label: 'Lightspeed', sslLabel: 'lightspeed', ids: { ssl: 'LS-002', host: 'LS-003', pass: 'LS-004', ext: 'LS-005', files: 'LS-006', verify: 'LS-007' } }).forEach(function (r) { rules.push(r); });
  function needModelUrl(id, flag, task, what) {
    return U.requiredRule({ id: id, component: 'lightspeed', title: 'lightspeed_chatbot_model_url is set when using ' + what, file: F, task: task, requires: [L], names: ['lightspeed_chatbot_model_url'],
      when: function (ctx, g) { return flag === 'lightspeed_chatbot_byok_image' ? g.has(flag) : on(ctx, g, flag); }, tail: 'when using ' + what + '.' });
  }
  rules.push(
    U.enumRule({ id: 'LS-008', component: 'lightspeed', title: 'lightspeed_chatbot_default_provider is valid', file: F, task: 'Ensure lightspeed chatbot default provider is a valid choice', requires: [L], name: 'lightspeed_chatbot_default_provider', allowed: ['rhoai', 'openai', 'azure'],
      when: function (ctx, g) { return g.has('lightspeed_chatbot_model_url'); }, msg: 'lightspeed_chatbot_default_provider must be set to any of the supported providers; invalid value' }),
    U.scopeRule({ id: 'LS-009', component: 'lightspeed', severity: 'error', kind: 'missing', title: 'Chatbot model API key and model id are set', file: F, task: 'When using lightspeed chatbot, assert model configuration.', requires: [L],
      test: function (ctx, g) {
        if (!g.has('lightspeed_chatbot_model_url')) return [];
        return ['lightspeed_chatbot_model_api_key', 'lightspeed_chatbot_model_id'].filter(function (n) { return !g.has(n); }).map(function (n) {
          return { kind: 'missing', vars: [n], message: n + ' must be set when lightspeed_chatbot_model_url is defined (lightspeed_chatbot_model_api_key and lightspeed_chatbot_model_id must be set and not empty).' };
        });
      } }),
    needModelUrl('LS-010', 'lightspeed_chatbot_byok_image', 'When using chatbot BYOK, assert chatbot model URL is defined', 'chatbot BYOK (lightspeed_chatbot_byok_image)'),
    needModelUrl('LS-011', 'lightspeed_mcp_lightspeed_enabled', 'When using lightspeed mcp-lightspeed', 'mcp-lightspeed'),
    needModelUrl('LS-012', 'lightspeed_mcp_controller_enabled', 'Ensure Lightspeed Chatbot is defined', 'mcp-controller'),
    { id: 'LS-013', component: 'lightspeed', severity: 'error', kind: 'topology', title: 'mcp-controller needs an [automationcontroller] host', source: 'preflight/ansiblelightspeed.yml: Ensure automation controller is enabled', requires: [L],
      check: function (ctx) {
        var g = U.scope(ctx);
        return (on(ctx, g, 'lightspeed_mcp_controller_enabled') && !ctx.groupHosts('automationcontroller').length)
          ? [{ vars: ['lightspeed_mcp_controller_enabled'], message: 'automationcontroller must be enabled when using lightspeed-mcp-controller: add a host to [automationcontroller] or disable lightspeed_mcp_controller_enabled.' }] : [];
      } },
    U.scopeRule({ id: 'LS-014', component: 'lightspeed', severity: 'error', kind: 'missing', title: 'WCA on-prem needs lightspeed_wca_model_username', file: F, task: 'When using lightspeed WCA on-prem, assert WCA username is defined', requires: [L],
      test: function (ctx, g) {
        if (!g.has('lightspeed_wca_model_api_key') || g.get('lightspeed_wca_model_type') !== 'wca-onprem' || g.has('lightspeed_wca_model_username')) return [];
        return [{ kind: 'missing', vars: ['lightspeed_wca_model_username'], message: 'lightspeed_wca_model_username must be set when using an WCA on-prem deployment (lightspeed_wca_model_type=wca-onprem).' }];
      } }),
    U.scopeRule({ id: 'LS-015', component: 'lightspeed', severity: 'error', kind: 'invalid', title: 'An external IDP is only supported with WCA cloud', file: F, task: 'Only WCA cloud supports using an external IDP', requires: [L],
      test: function (ctx, g) {
        if (!g.has('lightspeed_wca_idp_url') || !g.has('lightspeed_wca_model_type')) return [];
        var t = g.get('lightspeed_wca_model_type');
        return (U.opaque(ctx, t) || t === 'wca') ? [] : [{ vars: ['lightspeed_wca_model_type'], message: 'lightspeed_wca_model_type must be "wca" (cloud) when using an IDP (lightspeed_wca_idp_url is set), but it is ' + JSON.stringify(t) + '.' }];
      } }),
    U.scopeRule({ id: 'LS-016', component: 'lightspeed', severity: 'error', kind: 'missing', title: 'WCA IDP login and password are set', file: F, task: 'WCA IDP authentication information checks.', requires: [L],
      test: function (ctx, g) {
        if (!g.has('lightspeed_wca_idp_url')) return [];
        return ['lightspeed_wca_idp_login', 'lightspeed_wca_idp_password'].filter(function (n) { return !g.has(n); }).map(function (n) {
          return { kind: 'missing', vars: [n], message: 'WCA IDP missing login/password: ' + n + ' must be set when lightspeed_wca_idp_url is defined.' };
        });
      } })
  );
  if (typeof module !== 'undefined' && module.exports) module.exports = rules;
  else { root.AIA = root.AIA || {}; root.AIA._last = rules; }
})(typeof self !== 'undefined' ? self : this);
