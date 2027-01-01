/* Rules from preflight/automationcontroller.yml (file/dir existence checks need the control node and are not evaluated). */
(function (root) { 'use strict'; var U = (typeof module!=='undefined' && module.exports) ? require('../../../js/rule-util.js') : root.AIA.util;
  var C = 'automationcontroller', F = 'automationcontroller.yml';
  var rules = [
    U.requiredRule({ id: 'CTRL-001', component: 'controller', title: 'Controller admin password is set', file: F, task: 'Ensure controller admin password is provided', requires: [C], names: ['controller_admin_password'], when: function () { return true; } })
  ];
  var fam = U.pgFamily({ comp: 'controller', requires: [C], file: F, vp: 'controller_pg', label: 'Controller', sslLabel: 'controller', ids: { ssl: 'CTRL-002', host: 'CTRL-004', pass: 'CTRL-005', ext: 'CTRL-006', files: 'CTRL-007', verify: 'CTRL-008' } });
  // keep ids ordered: 001, 002 (ssl), 003 (memory), 004.. (pg)
  rules.push(fam[0]);
  rules.push(U.scopeRule({ id: 'CTRL-003', component: 'controller', severity: 'error', kind: 'invalid', title: 'controller_percent_memory_capacity is a float between 0.01 and 1.0', file: F, task: 'Ensure controller_percent_memory_capacity valid choice', requires: [C],
    test: function (ctx, g) {
      if (!g.has('controller_percent_memory_capacity')) return [];
      var v = g.get('controller_percent_memory_capacity');
      if (U.opaque(ctx, v)) return [];
      if (typeof v === 'number' && v >= 0.01 && v <= 1.0) return [];
      return [{ vars: ['controller_percent_memory_capacity'], message: 'Invalid controller_percent_memory_capacity defined (' + JSON.stringify(v) + '). Provide a float between 0.01 and 1.0 (for example 0.5). Note the installer tests for a float type, so a bare integer such as 1 may be rejected: write 1.0.' }];
    } }));
  fam.slice(1).forEach(function (r) { rules.push(r); });
  rules.push(
    U.requiredRule({ id: 'CTRL-009', component: 'controller', title: 'controller_license_file is set when controller_postinstall is true', file: F, task: 'Ensure controller license file is provided', requires: [C], names: ['controller_license_file'],
      when: function (ctx, g) { return U.flag(ctx, g.get('controller_postinstall'), false) === true; }, tail: 'when controller_postinstall=true.' }),
    U.requiredRule({ id: 'CTRL-010', component: 'controller', title: 'controller_postinstall_dir is set when controller_postinstall is true', file: F, task: 'Ensure controller postinstall dir is provided', requires: [C], names: ['controller_postinstall_dir'],
      when: function (ctx, g) { return U.flag(ctx, g.get('controller_postinstall'), false) === true; }, tail: 'when controller_postinstall=true.' })
  );
  function imgList(id, varName, task, title) {
    return U.scopeRule({ id: id, component: 'controller', severity: 'error', kind: 'invalid', title: title, file: F, task: task, requires: [C],
      test: function (ctx, g) { return U.imageListFindings(ctx, g, varName); } });
  }
  rules.push(imgList('CTRL-011', 'ee_extra_images', 'Check EE extra images structure', 'ee_extra_images items have name and image'));
  rules.push(
    U.requiredRule({ id: 'CTRL-012', component: 'controller', title: 'metrics_utility_extra_settings is set when metrics-utility is enabled', file: F, task: 'Ensure metrics_utility_extra_settings is defined when metrics-utility is enabled', requires: [C], names: ['metrics_utility_extra_settings'],
      when: function (ctx, g) { return U.flag(ctx, g.get('metrics_utility_enabled'), false) === true; }, tail: 'when metrics_utility_enabled=true.' }),
    U.scopeRule({ id: 'CTRL-013', component: 'controller', severity: 'error', kind: 'invalid', title: 'metrics_utility_extra_settings items have setting and value', file: F, task: 'Validate metrics_utility_extra_settings structure', requires: [C],
      test: function (ctx, g) {
        if (U.flag(ctx, g.get('metrics_utility_enabled'), false) !== true || !g.has('metrics_utility_extra_settings')) return [];
        var v = g.get('metrics_utility_extra_settings');
        if (U.opaque(ctx, v)) return [];
        if (!Array.isArray(v)) return [{ vars: ['metrics_utility_extra_settings'], message: 'metrics_utility_extra_settings must be a list of {setting, value} items (pass it as a list in a vars file or a Python literal list in the inventory).' }];
        var bad = v.filter(function (it) { return !it || typeof it !== 'object' || !U.isStr(it.setting) || !it.setting.length || !('value' in it); });
        return bad.length ? [{ vars: ['metrics_utility_extra_settings'], message: 'Each item in metrics_utility_extra_settings must have both "setting" and "value" keys defined and not empty (' + bad.length + ' item(s) do not).' }] : [];
      } }),
    U.scopeRule({ id: 'CTRL-014', component: 'controller', severity: 'error', kind: 'missing', title: 'metrics_utility report settings are present', file: F, task: 'Ensure essential report variables are provided', requires: [C],
      test: function (ctx, g) {
        if (U.flag(ctx, g.get('metrics_utility_enabled'), false) !== true || !g.has('metrics_utility_extra_settings')) return [];
        var v = g.get('metrics_utility_extra_settings');
        if (U.opaque(ctx, v) || !Array.isArray(v)) return [];
        var have = {}; v.forEach(function (it) { if (it && typeof it === 'object') have[it.setting] = true; });
        var need = ['METRICS_UTILITY_PRICE_PER_NODE', 'METRICS_UTILITY_REPORT_COMPANY_NAME', 'METRICS_UTILITY_REPORT_EMAIL', 'METRICS_UTILITY_REPORT_SKU', 'METRICS_UTILITY_REPORT_TYPE'];
        var miss = need.filter(function (n) { return !have[n]; });
        return miss.length ? [{ vars: ['metrics_utility_extra_settings'], message: 'Essential report variables missing from metrics_utility_extra_settings: ' + miss.join(', ') + ' are required for report generation.' }] : [];
      } })
  );
  if (typeof module !== 'undefined' && module.exports) module.exports = rules;
  else { root.AIA = root.AIA || {}; root.AIA._last = rules; }
})(typeof self !== 'undefined' ? self : this);
