/* Rules from preflight/ansiblemcp.yml. That file only runs for install_standalone_mcp.yml, i.e. an [ansiblemcp] group without an [automationgateway] group. */
(function (root) { 'use strict'; var U = (typeof module!=='undefined' && module.exports) ? require('../../../js/rule-util.js') : root.AIA.util;
  var M = 'ansiblemcp', F = 'ansiblemcp.yml';
  var rules = [
    { id: 'MCP-001', component: 'mcp', severity: 'error', kind: 'missing', title: 'Standalone MCP has an AAP base URL', source: 'preflight/ansiblemcp.yml: Ensure MCP has a base URL in standalone mode', requires: [M],
      check: function (ctx) {
        if (ctx.groupHosts('automationgateway').length) return [];
        var g = U.scope(ctx), v = g.get('mcp_public_base_url'), st = U.fill(ctx, v);
        if (st === 'ok' && (U.opaque(ctx, v) || (U.isStr(v) && /^https?:\/\/.*/.test(v)))) return [];
        var msg = 'mcp_public_base_url should be defined and point at an AAP base URL (http:// or https://). It is required when the MCP server is installed standalone (an [ansiblemcp] group with no [automationgateway] group).';
        if (st === 'undefined') { var els = U.definedOn(ctx, 'mcp_public_base_url'); return [{ kind: els.length ? 'invalid' : 'missing', hosts: els, vars: ['mcp_public_base_url'], message: msg + (els.length ? ' It is only set on some groups/hosts; the variable check runs on the control host and only sees [all:vars].' : '') }]; }
        return [{ kind: 'invalid', vars: ['mcp_public_base_url'], message: msg }];
      } },
    { id: 'MCP-002', component: 'mcp', severity: 'warning', kind: 'invalid', title: 'mcp_public_base_url format', source: 'preflight/ansiblemcp.yml: Ensure MCP has a base URL in standalone mode (format part)', requires: [M],
      check: function (ctx) {
        if (!ctx.groupHosts('automationgateway').length) return [];
        var g = U.scope(ctx), v = g.get('mcp_public_base_url');
        return (U.isStr(v) && v.length && !U.opaque(ctx, v) && !/^https?:\/\/.*/.test(v)) ? [{ vars: ['mcp_public_base_url'], message: 'mcp_public_base_url should start with http:// or https:// (the standalone MCP preflight requires this format).' }] : [];
      } }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = rules;
  else { root.AIA = root.AIA || {}; root.AIA._last = rules; }
})(typeof self !== 'undefined' ? self : this);
