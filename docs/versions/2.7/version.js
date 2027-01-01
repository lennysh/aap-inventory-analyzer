/* AAP 2.7 containerized: everything that differs between AAP versions lives in this folder.
 * Files are given relative to this folder. Each file exports (Node) / registers (browser) one value:
 *   varCatalog  object   documented installer variables  { name: {d:description, r:required, def:default} }
 *   mesh        object   { build(ctx) } -> receptor mesh model (see docs/ADDING_A_VERSION.md for the contract)
 *   examples    object   { key: inventoryText } for the examples dropdown
 *   rules       array of files, each exporting an array of rules (concatenated in order)
 * See ../../../docs/ADDING_A_VERSION.md (repo root README) for how to add a new version. */
(function (root) {
  'use strict';
  var def = {
    id: '2.7',
    installer: 'containerized',
    label: 'AAP 2.7 - containerized',
    // groups whose absence suggests the user pasted only part of an inventory (drives the "partial" hint)
    coreGroups: ['automationgateway', 'automationcontroller'],
    // ansible-core on the machine that runs the installer. `supported` comes from the installer's
    // preflight/core.yml ("RHEL 9 with Ansible 2.14 or RHEL 10 with Ansible 2.16"); `options` also lists
    // newer releases so users can see what would break. Rules read ctx.ansibleCore.
    ansibleCore: { supported: ['2.14', '2.16'], default: '2.16', options: ['2.14', '2.16', '2.18', '2.19', '2.20'] },
    files: {
      varCatalog: 'varcatalog.js',
      mesh: 'mesh.js',
      examples: 'examples.js',
      rules: [
        
        'rules/ansible-core.js',
        'rules/inventory.js',
        'rules/receptor.js',
        'rules/core.js',
        'rules/database.js',
        'rules/redis.js',
        'rules/automationgateway.js',
        'rules/automationcontroller.js',
        'rules/automationhub.js',
        'rules/automationeda.js',
        'rules/ansiblelightspeed.js',
        'rules/ansiblemcp.js',
        'rules/automationmetrics.js',
        'rules/tls.js',
        'rules/nodes.js'
        /* add a new rule file here */
      
      ]
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = def;
  else { root.AIA = root.AIA || {}; root.AIA.versionDefs = root.AIA.versionDefs || []; root.AIA.versionDefs.push(def); }
})(typeof self !== 'undefined' ? self : this);
