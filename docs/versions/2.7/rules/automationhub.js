/* Rules from preflight/automationhub.yml (key/dir existence checks need the control node and are not evaluated). */
(function (root) { 'use strict'; var U = (typeof module!=='undefined' && module.exports) ? require('../../../js/rule-util.js') : root.AIA.util;
  var H = 'automationhub', F = 'automationhub.yml';
  function on(ctx, g, n) { return U.flag(ctx, g.get(n), false) === true; }
  var rules = [
    U.requiredRule({ id: 'HUB-001', component: 'hub', title: 'Hub admin password is set', file: F, task: 'Ensure hub admin password is provided', requires: [H], names: ['hub_admin_password'], when: function () { return true; } })
  ];
  var fam = U.pgFamily({ comp: 'hub', requires: [H], file: F, vp: 'hub_pg', label: 'Hub', sslLabel: 'hub', ids: { ssl: 'HUB-002', host: 'HUB-003', pass: 'HUB-004', ext: 'HUB-005', files: 'HUB-006', verify: 'HUB-007' } });
  fam.forEach(function (r) { rules.push(r); });
  rules.push(
    U.enumRule({ id: 'HUB-008', component: 'hub', title: 'hub_storage_backend is valid', file: F, task: 'Ensure hub storage backend is a valid choice', requires: [H], name: 'hub_storage_backend', allowed: ['azure', 'file', 's3'], msg: 'Invalid hub storage backend value' }),
    U.scopeRule({ id: 'HUB-009', component: 'hub', severity: 'error', kind: 'invalid', title: 'Multi-node Hub with file storage needs hub_shared_data_path (NFS host:dir)', file: F, task: 'Ensure hub shared data path is provided and properly formatted for multi-instance', requires: [H],
      test: function (ctx, g) {
        var hosts = ctx.groupHosts(H), be = g.has('hub_storage_backend') ? g.get('hub_storage_backend') : 'file';
        if (hosts.length < 2 || U.opaque(ctx, be) || be !== 'file') return [];
        var v = g.has('hub_shared_data_path') ? g.get('hub_shared_data_path') : '';
        if (U.opaque(ctx, v) || (U.isStr(v) && /^[^:]+:.+$/.test(v))) return [];
        return [{ kind: g.has('hub_shared_data_path') ? 'invalid' : 'missing', hosts: hosts, vars: ['hub_shared_data_path'], message: 'Multi-Instance Automation Hub is configured (' + hosts.length + ' hosts in [automationhub] with file storage). An NFS share endpoint must be provided by setting hub_shared_data_path in host:dir format (e.g., nfs-server.example.com:/exports/hub), or use hub_storage_backend=s3/azure.' }];
      } }),
    U.requiredRule({ id: 'HUB-010', component: 'hub', title: 'Azure storage account name and key are set', file: F, task: 'Ensure Azure blob storage variables are provided', requires: [H], names: ['hub_azure_account_key', 'hub_azure_account_name'],
      when: function (ctx, g) { return g.get('hub_storage_backend') === 'azure'; }, tail: 'when hub_storage_backend=azure.' }),
    U.requiredRule({ id: 'HUB-011', component: 'hub', title: 'S3 access key and secret key are set', file: F, task: 'Ensure AWS S3 storage variables are provided', requires: [H], names: ['hub_s3_access_key', 'hub_s3_secret_key'],
      when: function (ctx, g) { return g.get('hub_storage_backend') === 's3'; }, tail: 'when hub_storage_backend=s3.' }),
    U.scopeRule({ id: 'HUB-012', component: 'hub', severity: 'error', kind: 'invalid', title: 'hub_galaxy_importer is a non-empty dictionary', file: F, task: 'Ensure hub_galaxy_importer structure is valid', requires: [H],
      test: function (ctx, g) {
        if (!g.has('hub_galaxy_importer')) return [];
        var v = g.get('hub_galaxy_importer');
        if (U.opaque(ctx, v) || (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0)) return [];
        return [{ vars: ['hub_galaxy_importer'], message: 'hub_galaxy_importer must be a non empty dictionary. In an INI inventory use a Python literal such as hub_galaxy_importer={\'ansible-lint\': True}.' }];
      } }),
    U.urlRule({ id: 'HUB-013', component: 'hub', file: F, task: 'Ensure automation hub url format when provided', requires: [H], name: 'hub_main_url' }),
    U.requiredRule({ id: 'HUB-014', component: 'hub', title: 'hub_postinstall_dir is set when hub_postinstall is true', file: F, task: 'Ensure hub postinstall directory is provided', requires: [H], names: ['hub_postinstall_dir'],
      when: function (ctx, g) { return on(ctx, g, 'hub_postinstall'); }, tail: 'when hub_postinstall=true.' }),
    U.scopeRule({ id: 'HUB-015', component: 'hub', severity: 'error', kind: 'invalid', title: 'Collection auto-sign needs collection signing', file: F, task: 'Check the collection signing when using collections auto sign', requires: [H],
      test: function (ctx, g) {
        return (U.flag(ctx, g.get('hub_collection_auto_sign'), false) === true && U.flag(ctx, g.get('hub_collection_signing'), false) === false)
          ? [{ vars: ['hub_collection_auto_sign', 'hub_collection_signing'], message: 'Collections auto sign requires to enable hub_collection_signing (hub_collection_auto_sign=true but hub_collection_signing is not true).' }] : [];
      } }),
    U.requiredRule({ id: 'HUB-016', component: 'hub', title: 'hub_collection_signing_key is set when collection signing is enabled', file: F, task: 'Check the automation hub collection signing key', requires: [H], names: ['hub_collection_signing_key'],
      when: function (ctx, g) { return on(ctx, g, 'hub_collection_signing'); }, tail: 'when hub_collection_signing=true.' }),
    U.requiredRule({ id: 'HUB-017', component: 'hub', title: 'hub_container_signing_key is set when container signing is enabled', file: F, task: 'Check the automation hub container signing key', requires: [H], names: ['hub_container_signing_key'],
      when: function (ctx, g) { return on(ctx, g, 'hub_container_signing'); }, tail: 'when hub_container_signing=true.' }),
    U.scopeRule({ id: 'HUB-018', component: 'hub', severity: 'error', kind: 'invalid', title: 'Signing key passphrases are not empty when provided', file: F, task: 'Check the automation hub collection/container signing key passphrase', requires: [H],
      test: function (ctx, g) {
        var out = [];
        [['hub_collection_signing', 'hub_collection_signing_pass'], ['hub_container_signing', 'hub_container_signing_pass']].forEach(function (p) {
          if (!on(ctx, g, p[0]) || !g.has(p[1])) return;
          var st = U.fill(ctx, g.get(p[1]));
          if (st === 'empty') out.push({ vars: [p[1]], message: p[1] + ' must not be empty (remove it if the signing key has no passphrase).' });
          else if (st === 'nolen') out.push(U.reqFinding(ctx, p[1], st, ''));
        });
        return out;
      } })
  );
  if (typeof module !== 'undefined' && module.exports) module.exports = rules;
  else { root.AIA = root.AIA || {}; root.AIA._last = rules; }
})(typeof self !== 'undefined' ? self : this);
