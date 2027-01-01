/* Versions offered by the analyzer, newest first. To add one: create docs/versions/<id>/ and list it here. */
(function (root) {
  'use strict';
  var ids = ['2.7'];
  if (typeof module !== 'undefined' && module.exports) module.exports = ids;
  else { root.AIA = root.AIA || {}; root.AIA.versionIds = ids; }
})(typeof self !== 'undefined' ? self : this);
