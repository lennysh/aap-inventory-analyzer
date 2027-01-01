const test = require('node:test'), assert = require('node:assert');
const P = require('../../docs/js/parser.js'), I = require('../../docs/js/inventory.js'), A = require('../../docs/js/analyzer.js');
const V = require('../helpers/version')('2.7'), create = m => I.create(m, V);
const rules = require('../../docs/versions/2.7/rules/nodes.js');

const GOOD = `[automationgateway]
gw1.example.org ansible_user=cloud-user
[automationhub]
hub1.example.org
[automationcontroller]
c1.example.org ansible_user=cloud-user
[execution_nodes]
x1.example.org
`;
function run(text) {
  const m = P.parseIni(text);
  assert.deepEqual(m.errors, []);
  return A.run(create(m), rules, { partial: false }).findings;
}
const ids = f => f.map(x => x.id);

test('nodes: known-good inventory has no error findings', () => assert.deepEqual(run(GOOD).filter(x => x.severity === 'error'), []));
test('NODE-001: ansible_user=root', () => {
  const f = run(GOOD.replace('c1.example.org ansible_user=cloud-user', 'c1.example.org ansible_user=root'));
  assert.ok(ids(f).includes('NODE-001'));
  assert.deepEqual(f.find(x => x.id === 'NODE-001').hosts, ['c1.example.org']);
});
test('NODE-001: root set through group vars is found', () => assert.ok(ids(run(GOOD + '[all:vars]\nansible_user=root\n')).includes('NODE-001')));
test('NODE-002: short gateway host name with Hub present', () => assert.ok(ids(run(GOOD.replace('gw1.example.org', 'gw1'))).includes('NODE-002')));
test('NODE-002: IPv6 ansible_host with Hub present', () => assert.ok(ids(run(GOOD.replace('gw1.example.org', 'gw1 ansible_host=2001:db8::1'))).includes('NODE-002')));
test('NODE-002: IPv4 address passes', () => assert.ok(!ids(run(GOOD.replace('gw1.example.org', 'gw1 ansible_host=192.0.2.10'))).includes('NODE-002')));
test('NODE-002: gateway_main_url with an FQDN overrides a short host name', () => assert.ok(!ids(run(GOOD.replace('gw1.example.org', 'gw1') + '[all:vars]\ngateway_main_url=https://aap.example.org\n')).includes('NODE-002')));
test('NODE-002: gateway_main_url with an IPv6 literal fails', () => assert.ok(ids(run(GOOD + '[all:vars]\ngateway_main_url=https://[2001:db8::1]:443\n')).includes('NODE-002')));
test('NODE-002: not evaluated without a Hub', () => assert.ok(!ids(run(GOOD.replace('gw1.example.org', 'gw1').replace('[automationhub]\nhub1.example.org\n', ''))).includes('NODE-002')));
test('NODE-003: receptor cert without ca_tls_cert or custom_ca_cert', () => {
  assert.ok(ids(run(GOOD.replace('x1.example.org', 'x1.example.org receptor_tls_cert=/r.crt receptor_tls_key=/r.key'))).includes('NODE-003'));
});
test('NODE-003: satisfied by custom_ca_cert or ca_tls_cert', () => {
  const t = GOOD.replace('x1.example.org', 'x1.example.org receptor_tls_cert=/r.crt receptor_tls_key=/r.key');
  assert.ok(!ids(run(t + '[all:vars]\ncustom_ca_cert=/ca.crt\n')).includes('NODE-003'));
  assert.ok(!ids(run(t + '[all:vars]\nca_tls_cert=/ca.crt\nca_tls_key=/ca.key\n')).includes('NODE-003'));
});
test('NODE-004: receptor certificate OID advice is info only', () => {
  const f = run(GOOD.replace('x1.example.org', 'x1.example.org receptor_tls_cert=/r.crt receptor_tls_key=/r.key'));
  assert.equal(f.find(x => x.id === 'NODE-004').severity, 'info');
});
test('NODE-005: BYOK image advice for Lightspeed hosts', () => {
  const f = run(GOOD + '[ansiblelightspeed]\nl1.example.org\n[all:vars]\nlightspeed_chatbot_byok_image=localhost/byok:1\n');
  assert.equal(f.find(x => x.id === 'NODE-005').severity, 'info');
});
