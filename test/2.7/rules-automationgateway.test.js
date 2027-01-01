const test = require('node:test'), assert = require('node:assert');
const P = require('../../docs/js/parser.js'), I = require('../../docs/js/inventory.js'), A = require('../../docs/js/analyzer.js');
const V = require('../helpers/version')('2.7'), create = m => I.create(m, V);
const rules = require('../../docs/versions/2.7/rules/automationgateway.js');
const SPEC = {
 "groups": "[automationgateway]\ng1.example.org\n",
 "vars": {
  "gateway_admin_password": "changeme",
  "gateway_pg_host": "db.example.org",
  "gateway_pg_password": "changeme"
 },
 "good": [
  {
   "name": "cert auth",
   "set": {
    "gateway_pg_cert_auth": "True",
    "gateway_pg_tls_cert": "/c.crt",
    "gateway_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "gateway_pg_sslmode": "verify-full"
   },
   "rm": [
    "gateway_pg_password"
   ]
  },
  {
   "name": "main url with scheme",
   "set": {
    "gateway_main_url": "https://aap.example.org"
   }
  }
 ],
 "cases": [
  {
   "id": "GW-001",
   "name": "no gateway host",
   "groups": "[automationcontroller]\nc1.example.org\n",
   "kind": "missing"
  },
  {
   "id": "GW-002",
   "name": "admin password missing",
   "rm": [
    "gateway_admin_password"
   ]
  },
  {
   "id": "GW-003",
   "name": "bad sslmode",
   "set": {
    "gateway_pg_sslmode": "maybe"
   }
  },
  {
   "id": "GW-004",
   "name": "pg host missing",
   "rm": [
    "gateway_pg_host"
   ]
  },
  {
   "id": "GW-005",
   "name": "pg password missing",
   "rm": [
    "gateway_pg_password"
   ]
  },
  {
   "id": "GW-006",
   "name": "cert auth with managed db",
   "set": {
    "gateway_pg_cert_auth": "True",
    "gateway_pg_tls_cert": "/c.crt",
    "gateway_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "gateway_pg_sslmode": "verify-full"
   },
   "rm": [
    "gateway_pg_password"
   ],
   "moreGroups": "[database]\nd1\n"
  },
  {
   "id": "GW-007",
   "name": "cert auth without files",
   "set": {
    "gateway_pg_cert_auth": "True",
    "gateway_pg_sslmode": "verify-full"
   },
   "rm": [
    "gateway_pg_password"
   ]
  },
  {
   "id": "GW-008",
   "name": "cert auth with wrong sslmode",
   "set": {
    "gateway_pg_cert_auth": "True",
    "gateway_pg_tls_cert": "/c.crt",
    "gateway_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "gateway_pg_sslmode": "disable"
   },
   "rm": [
    "gateway_pg_password"
   ]
  },
  {
   "id": "GW-009",
   "name": "main url without scheme",
   "set": {
    "gateway_main_url": "aap.example.org"
   }
  }
 ]
};

function render(groups, vars, extra) {
  const lines = Object.keys(vars).map(k => k + '=' + vars[k]);
  return groups + '\n[all:vars]\n' + lines.join('\n') + '\n' + (extra || '');
}
function run(text) {
  const m = P.parseIni(text);
  assert.deepEqual(m.errors, [], 'inventory should parse cleanly');
  return A.run(create(m), rules, { partial: false }).findings;
}
function build(c) {
  if (c.text) return c.text;
  const v = Object.assign({}, SPEC.vars, c.set || {});
  (c.rm || []).forEach(k => delete v[k]);
  return render((c.groups !== undefined ? c.groups : SPEC.groups) + (c.moreGroups || ''), v, c.extra);
}

test('automationgateway: known-good minimal inventory has no error findings', () => {
  const f = run(build({})).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
});
(SPEC.good || []).forEach(c => test('automationgateway good: ' + c.name, () => {
  const f = run(build(c)).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
}));
SPEC.cases.forEach(c => test('automationgateway ' + c.id + ': ' + c.name, () => {
  const f = run(build(c));
  const ids = f.map(x => x.id);
  [].concat(c.id).forEach(id => assert.ok(ids.includes(id), 'expected ' + id + ' in ' + JSON.stringify(ids)));
  (c.absent || []).forEach(id => assert.ok(!ids.includes(id), 'did not expect ' + id));
  if (c.sev) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).severity, c.sev);
  if (c.kind) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).kind, c.kind);
  if (c.noLeak) f.forEach(x => assert.ok(!x.message.includes(c.noLeak), 'message leaks a value'));
}));
