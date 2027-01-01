const test = require('node:test'), assert = require('node:assert');
const P = require('../../docs/js/parser.js'), I = require('../../docs/js/inventory.js'), A = require('../../docs/js/analyzer.js');
const V = require('../helpers/version')('2.7'), create = m => I.create(m, V);
const rules = require('../../docs/versions/2.7/rules/tls.js');

const GOOD = `[automationcontroller]
c1.example.org controller_tls_cert=/c.crt controller_tls_key=/c.key receptor_tls_cert=/r.crt receptor_tls_key=/r.key
[execution_nodes]
x1.example.org receptor_tls_cert=/r.crt receptor_tls_key=/r.key
[automationgateway]
g1.example.org gateway_tls_cert=/g.crt gateway_tls_key=/g.key envoy_tls_cert=/e.crt envoy_tls_key=/e.key gateway_redis_tls_cert=/gr.crt gateway_redis_tls_key=/gr.key
[database]
d1.example.org postgresql_tls_cert=/p.crt postgresql_tls_key=/p.key
[redis]
r1.example.org redis_tls_cert=/r.crt redis_tls_key=/r.key
[all:vars]
ca_tls_cert=/ca.crt
ca_tls_key=/ca.key
ca_tls_key_passphrase=secret
`;
function run(text) {
  const m = P.parseIni(text);
  assert.deepEqual(m.errors, []);
  return A.run(create(m), rules, { partial: false }).findings;
}
test('tls: complete cert/key pairs produce no findings', () => assert.deepEqual(run(GOOD), []));

const cases = [
  ['TLS-001', 'controller cert without key', GOOD.replace(' controller_tls_key=/c.key', '')],
  ['TLS-001', 'key without cert (gateway envoy)', GOOD.replace(' envoy_tls_cert=/e.crt', '')],
  ['TLS-001', 'empty key value', GOOD.replace('controller_tls_key=/c.key', "controller_tls_key=''")],
  ['TLS-001', 'CA cert without CA key', GOOD.replace('ca_tls_key=/ca.key\n', '')],
  ['TLS-001', 'redis pair on the redis host', GOOD.replace(' redis_tls_key=/r.key', '')],
  ['TLS-001', 'managed postgresql pair', GOOD.replace(' postgresql_tls_key=/p.key', '')],
  ['TLS-001', 'receptor pair on an execution node', GOOD.replace('x1.example.org receptor_tls_cert=/r.crt receptor_tls_key=/r.key', 'x1.example.org receptor_tls_cert=/r.crt')],
  ['TLS-001', 'controller pg client pair only checked with cert auth', GOOD + '[automationcontroller:vars]\ncontroller_pg_cert_auth=True\ncontroller_pg_tls_cert=/x.crt\n'],
  ['TLS-002', 'empty CA key passphrase', GOOD.replace('ca_tls_key_passphrase=secret', "ca_tls_key_passphrase=''")],
  ['TLS-002', 'numeric CA key passphrase', GOOD.replace('ca_tls_key_passphrase=secret', 'ca_tls_key_passphrase=12345')]
];
cases.forEach(([id, name, text]) => test('tls ' + id + ': ' + name, () => {
  const f = run(text);
  assert.ok(f.some(x => x.id === id), 'expected ' + id + ' in ' + JSON.stringify(f.map(x => x.id)));
  f.forEach(x => assert.ok(!/12345|secret/.test(x.message), 'message must not leak a passphrase'));
}));
test('tls: pg client pair is ignored when cert auth is off', () => {
  const f = run(GOOD + '[automationcontroller:vars]\ncontroller_pg_tls_cert=/x.crt\n');
  assert.ok(!f.some(x => x.id === 'TLS-001'));
});
test('tls: hosts outside the preflight node play are ignored', () => {
  const f = run(GOOD + '[somethingelse]\nz1.example.org controller_tls_cert=/only-cert.crt\n');
  assert.ok(!f.some(x => x.id === 'TLS-001'));
});
test('tls: findings merge identical problems across hosts', () => {
  const text = GOOD.replace('c1.example.org controller_tls_cert=/c.crt controller_tls_key=/c.key', 'c[1:2].example.org controller_tls_cert=/c.crt');
  const f = run(text).filter(x => x.id === 'TLS-001' && /Controller/.test(x.message));
  assert.equal(f.length, 1);
  assert.deepEqual(f[0].hosts.sort(), ['c1.example.org', 'c2.example.org']);
});
