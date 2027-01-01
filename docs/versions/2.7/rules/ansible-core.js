/* The installer refuses to run on other ansible-core releases (preflight/core.yml). The release is not part of
 * the inventory, so it comes from the "ansible-core" menu (ctx.ansibleCore). */
(function (root) {
  'use strict';
  var rules = [
    { id: 'CORE-000', component: 'core', severity: 'error', kind: 'invalid', title: 'Unsupported ansible-core on the installer host',
      source: 'preflight/core.yml: Assert ansible-core version', requires: [],
      check: function (ctx) {
        var ac = ctx.version.ansibleCore;
        if (!ac || !ctx.ansibleCore || ac.supported.indexOf(ctx.ansibleCore) >= 0) return [];
        return [{ hosts: [], vars: [], message: 'ansible-core ' + ctx.ansibleCore + ' is selected, but the AAP ' + ctx.version.id + ' installer only runs on ansible-core ' + ac.supported.join(' or ') +
          ' (its preflight asserts this: "RHEL 9 with Ansible 2.14 or RHEL 10 with Ansible 2.16"). Other releases are shown so you can see what would change.' }];
      } }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = rules;
  else { root.AIA = root.AIA || {}; root.AIA._last = rules; }
})(typeof self !== 'undefined' ? self : this);
