/* Built-in example inventories (fake hostnames and dummy passwords). */
(function (root) {
  'use strict';
  var ex = {
    good: "# Enterprise topology: external database, 2 controllers, hop node, dummy values only\n[automationgateway]\ngateway1.example.org\ngateway2.example.org\n\n[automationcontroller]\ncontroller1.example.org\ncontroller2.example.org\n\n[execution_nodes]\n# controllers dial hop1; hop1 dials exec2, so controllers do not dial exec2 directly\nhop1.example.org receptor_type=hop receptor_peers='[\"exec2.example.org\"]'\nexec1.example.org\nexec2.example.org\n\n[automationhub]\nhub1.example.org\nhub2.example.org\n\n[automationeda]\neda1.example.org\neda2.example.org\n\n[automationmetrics]\nmetrics1.example.org\n\n[redis]\ngateway1.example.org\ngateway2.example.org\nhub1.example.org\nhub2.example.org\neda1.example.org\neda2.example.org\n\n[all:vars]\npostgresql_admin_username=postgres\npostgresql_admin_password=changeme\nregistry_username=changeme\nregistry_password=changeme\n\ngateway_admin_password=changeme\ngateway_pg_host=externaldb.example.org\ngateway_pg_database=gateway\ngateway_pg_username=gateway\ngateway_pg_password=changeme\n\ncontroller_admin_password=changeme\ncontroller_pg_host=externaldb.example.org\ncontroller_pg_database=awx\ncontroller_pg_username=awx\ncontroller_pg_password=changeme\n\nhub_admin_password=changeme\nhub_pg_host=externaldb.example.org\nhub_pg_database=pulp\nhub_pg_username=pulp\nhub_pg_password=changeme\nhub_shared_data_path=nfs.example.org:/export/hub\n\neda_admin_password=changeme\neda_pg_host=externaldb.example.org\neda_pg_database=eda\neda_pg_username=eda\neda_pg_password=changeme\n\nautomationmetrics_pg_host=externaldb.example.org\nautomationmetrics_pg_database=metrics_service\nautomationmetrics_pg_username=metrics_service\nautomationmetrics_pg_password=changeme\nautomationmetrics_controller_read_pg_host=externaldb.example.org\nautomationmetrics_controller_read_pg_password=changeme\n",
    bad: [
      '[automationgateway]', 'gateway1.example.org', '', '[automationcontroler]', 'controller1.example.org receptor_type=execution', 'controller2.example.org', '',
      '[execution_nodes]', '# INI quoting mistake: inner quotes are stripped, so this is the STRING "[exec1.example.org]"',
      'exec2.example.org receptor_peers=[\'exec1.example.org\']', 'exec1.example.org', 'hop1.example.org receptor_type=hop', 'exec3.example.org receptor_peers=\'["ghost.example.org"]\'', '',
      '[all:vars]', 'controler_admin_password=changeme', 'gateway_admin_password=changeme', 'receptor_protocol=quic', ''].join('\n'),
    partial: [
      '# just the mesh part of a bigger inventory', '[automationcontroller]', 'controller1.example.org', 'controller2.example.org', '',
      '[execution_nodes]', 'exec1.example.org', 'hop1.example.org receptor_type=hop receptor_peers=\'["exec2.example.org","exec3.example.org"]\'', 'exec2.example.org', 'exec3.example.org', ''].join('\n')
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = ex;
  else { root.AIA = root.AIA || {}; root.AIA._last = ex; }
})(typeof self !== 'undefined' ? self : this);
