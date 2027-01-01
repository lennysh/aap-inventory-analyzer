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
    files: {
      varCatalog: 'varcatalog.js',
      mesh: 'mesh.js',
      examples: 'examples.js',
      rules: [
        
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
