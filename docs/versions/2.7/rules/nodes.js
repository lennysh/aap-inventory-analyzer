/* Inventory-evaluable per-host checks from preflight/nodes.yml (OS, RAM, podman, BYOK image and certificate contents need the live hosts and are not evaluated). TLS pairs are in tls.js. */
(function (root) { 'use strict'; var U = (typeof module!=='undefined' && module.exports) ? require('../../../js/rule-util.js') : root.AIA.util;
  var PLAY = ['automationcontroller', 'automationeda', 'automationgateway', 'automationhub', 'ansiblelightspeed', 'ansiblemcp', 'automationmetrics', 'database', 'execution_nodes', 'redis'];
  function playHosts(ctx) { var seen = {}, out = []; PLAY.forEach(function (g) { ctx.groupHosts(g).forEach(function (h) { if (!seen[h]) { seen[h] = true; out.push(h); } }); }); return out; }
  var rules = [
    { id: 'NODE-001', component: 'nodes', severity: 'error', kind: 'invalid', title: 'Remote user is not root', source: 'preflight/nodes.yml: Ensure remote user is non root', requires: [],
      check: function (ctx) {
        var out = [];
        playHosts(ctx).forEach(function (h) {
          var u = ctx.get(h, 'ansible_user');
          if (U.isStr(u) && !U.opaque(ctx, u) && u === 'root') out.push({ hosts: [h], vars: ['ansible_user'], message: 'the remote user should be a non root user: ansible_user=root. Connect as a regular user that can sudo (the installer uses become), and do not install as root.' });
        });
        return U.merge(out);
      } },
    { id: 'NODE-002', component: 'nodes', severity: 'error', kind: 'invalid', title: 'Gateway address is an FQDN or IPv4 address when Hub is deployed', source: 'preflight/nodes.yml: Ensure automation gateway hostname is not IPv6 when automation hub is present', requires: ['automationgateway', 'automationhub'],
      check: function (ctx) {
        var out = [];
        ctx.groupHosts('automationgateway').forEach(function (h) {
          var url = ctx.get(h, 'gateway_main_url'), raw = ctx.get(h, 'routable_hostname');
          if (raw === undefined) raw = ctx.get(h, 'ansible_host');
          if (raw === undefined) raw = h;
          var name, via;
          if (url !== undefined) {
            if (!U.isStr(url) || U.opaque(ctx, url)) return;
            var m = /^[A-Za-z][A-Za-z0-9+.-]*:\/\/(?:[^@\/]*@)?(\[[^\]]*\]|[^\/:?#]*)/.exec(url);
            if (!m) return;
            name = m[1].replace(/^\[|\]$/g, ''); via = 'gateway_main_url';
          } else {
            if (!U.isStr(raw) || U.opaque(ctx, raw)) return;
            name = raw.replace(/^\[|\]$/g, ''); via = ctx.isDefined(h, 'routable_hostname') ? 'routable_hostname' : (ctx.isDefined(h, 'ansible_host') ? 'ansible_host' : 'the inventory host name');
          }
          if (name.indexOf('.') < 0) out.push({ hosts: [h], vars: url !== undefined ? ['gateway_main_url'] : [], message: 'Automation Gateway requires an FQDN or IPv4 address when Automation Hub is present, as IPv6 addresses are not supported for container registry operations (OCI spec limitation). The gateway address (from ' + via + ') contains no dot, so it is an IPv6 address or a short host name: use a fully qualified name or IPv4 address, or set gateway_main_url/routable_hostname accordingly.' });
        });
        return U.merge(out);
      } },
    { id: 'NODE-003', component: 'nodes', severity: 'error', kind: 'missing', title: 'Custom receptor certificates need custom_ca_cert (or ca_tls_cert)', source: 'preflight/nodes.yml: Ensure custom CA is provided when using custom receptor certificates', requires: [],
      check: function (ctx) {
        var out = [], seen = {};
        ['automationcontroller', 'execution_nodes'].forEach(function (g) {
          ctx.groupHosts(g).forEach(function (h) {
            if (seen[h]) return; seen[h] = true;
            if (ctx.isDefined(h, 'receptor_tls_cert') && !ctx.isDefined(h, 'ca_tls_cert') && !ctx.isDefined(h, 'custom_ca_cert'))
              out.push({ hosts: [h], vars: ['receptor_tls_cert', 'custom_ca_cert'], message: 'When receptor_tls_cert is provided without ca_tls_cert, custom_ca_cert must also be set to the CA certificate that signed the receptor certificates.' });
          });
        });
        return U.merge(out);
      } },
    { id: 'NODE-004', component: 'nodes', severity: 'info', kind: 'advice', title: 'Custom receptor certificate needs the AAP SAN otherName OID', source: 'preflight/nodes.yml: Ensure receptor TLS certificate uses SAN extension with OID (certificate content cannot be read here)', requires: [],
      check: function (ctx) {
        var hosts = [];
        ['automationcontroller', 'execution_nodes'].forEach(function (g) { ctx.groupHosts(g).forEach(function (h) { if (ctx.isDefined(h, 'receptor_tls_cert') && hosts.indexOf(h) < 0) hosts.push(h); }); });
        return hosts.length ? [{ hosts: hosts, vars: ['receptor_tls_cert'], message: 'receptor_tls_cert is set. The installer will fail if that certificate lacks a SAN extension with an otherName entry with OID 1.3.6.1.4.1.2312.19.1 (this cannot be verified from the inventory; check with openssl x509 -text).' }] : [];
      } },
    { id: 'NODE-005', component: 'nodes', severity: 'info', kind: 'advice', title: 'BYOK chatbot image must be loaded into podman on Lightspeed hosts', source: 'preflight/nodes.yml: Ensure BYOK image is loaded (live host check)', requires: ['ansiblelightspeed'],
      check: function (ctx) {
        var hosts = ctx.groupHosts('ansiblelightspeed').filter(function (h) { return ctx.isDefined(h, 'lightspeed_chatbot_byok_image'); });
        return hosts.length ? [{ hosts: hosts, vars: ['lightspeed_chatbot_byok_image'], message: 'lightspeed_chatbot_byok_image is set: before running the installer, podman must be installed on these hosts and the image loaded with "podman load -i /path/to/byok-image.tar"; the preflight fails otherwise.' }] : [];
      } }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = rules;
  else { root.AIA = root.AIA || {}; root.AIA._last = rules; }
})(typeof self !== 'undefined' ? self : this);
