// Loads a version pack the same way the browser loader does (see docs/js/loader.js).
const path = require('path');
module.exports = function loadVersion(id) {
  const dir = path.join(__dirname, '..', '..', 'docs', 'versions', id), def = require(path.join(dir, 'version.js'));
  const v = { id: def.id, installer: def.installer, label: def.label, coreGroups: def.coreGroups, ansibleCore: def.ansibleCore, rules: [] };
  Object.keys(def.files).forEach(k => [].concat(def.files[k]).forEach(f => {
    const x = require(path.join(dir, f)); if (k === 'rules') v.rules = v.rules.concat(x); else v[k] = x;
  }));
  return v;
};
module.exports.ids = () => require('../../docs/versions/manifest.js');
