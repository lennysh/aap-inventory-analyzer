const test = require('node:test'), assert = require('node:assert');
const P = require('../../docs/js/parser.js'), I = require('../../docs/js/inventory.js'), A = require('../../docs/js/analyzer.js');
const V = require('../helpers/version')('2.7'), create = m => I.create(m, V);
const rules = require('../../docs/versions/2.7/rules/automationmetrics.js');
const SPEC = {
 "groups": "[automationgateway]\ng1.example.org\n[automationcontroller]\nc1.example.org\n[automationmetrics]\nm1.example.org\n",
 "vars": {
  "automationmetrics_pg_host": "db.example.org",
  "automationmetrics_pg_password": "changeme",
  "automationmetrics_controller_read_pg_host": "db.example.org",
  "automationmetrics_controller_read_pg_password": "changeme"
 },
 "good": [
  {
   "name": "no controller: read settings not needed",
   "groups": "[automationgateway]\ng1\n[automationmetrics]\nm1\n",
   "rm": [
    "automationmetrics_controller_read_pg_host",
    "automationmetrics_controller_read_pg_password"
   ]
  },
  {
   "name": "skip_install with controller only: file not included",
   "groups": "[automationcontroller]\nc1\n",
   "set": {
    "automationmetrics_skip_install": "True"
   },
   "rm": [
    "automationmetrics_pg_host",
    "automationmetrics_pg_password",
    "automationmetrics_controller_read_pg_host",
    "automationmetrics_controller_read_pg_password"
   ]
  },
  {
   "name": "matching controller db name",
   "set": {
    "controller_pg_database": "tower",
    "automationmetrics_controller_read_pg_database": "tower"
   }
  },
  {
   "name": "cert auth for both users",
   "set": {
    "automationmetrics_pg_cert_auth": "True",
    "automationmetrics_pg_tls_cert": "/c.crt",
    "automationmetrics_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "automationmetrics_pg_sslmode": "verify-full",
    "automationmetrics_controller_read_pg_cert_auth": "True",
    "automationmetrics_controller_read_pg_tls_cert": "/c.crt",
    "automationmetrics_controller_read_pg_tls_key": "/c.key",
    "automationmetrics_controller_read_pg_sslmode": "verify-ca"
   },
   "rm": [
    "automationmetrics_pg_password",
    "automationmetrics_controller_read_pg_password"
   ]
  }
 ],
 "cases": [
  {
   "id": "MET-001",
   "name": "controller without metrics host",
   "groups": "[automationgateway]\ng1\n[automationcontroller]\nc1\n",
   "kind": "missing"
  },
  {
   "id": "MET-002",
   "name": "metrics without gateway",
   "groups": "[automationcontroller]\nc1\n[automationmetrics]\nm1\n"
  },
  {
   "id": "MET-003",
   "name": "bad sslmode",
   "set": {
    "automationmetrics_pg_sslmode": "maybe"
   }
  },
  {
   "id": "MET-004",
   "name": "pg host missing",
   "rm": [
    "automationmetrics_pg_host"
   ]
  },
  {
   "id": "MET-005",
   "name": "pg password missing",
   "rm": [
    "automationmetrics_pg_password"
   ]
  },
  {
   "id": "MET-006",
   "name": "controller read host missing",
   "rm": [
    "automationmetrics_controller_read_pg_host"
   ]
  },
  {
   "id": "MET-007",
   "name": "controller read password missing",
   "rm": [
    "automationmetrics_controller_read_pg_password"
   ]
  },
  {
   "id": "MET-008",
   "name": "bad read sslmode",
   "set": {
    "automationmetrics_controller_read_pg_sslmode": "maybe"
   }
  },
  {
   "id": "MET-009",
   "name": "read database differs from controller database",
   "set": {
    "automationmetrics_controller_read_pg_database": "other"
   }
  },
  {
   "id": "MET-010",
   "name": "cert auth with managed db",
   "set": {
    "automationmetrics_pg_cert_auth": "True",
    "automationmetrics_pg_tls_cert": "/c.crt",
    "automationmetrics_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "automationmetrics_pg_sslmode": "verify-full"
   },
   "rm": [
    "automationmetrics_pg_password"
   ],
   "moreGroups": "[database]\nd1\n"
  },
  {
   "id": "MET-011",
   "name": "cert auth without files",
   "set": {
    "automationmetrics_pg_cert_auth": "True",
    "automationmetrics_pg_sslmode": "verify-full"
   },
   "rm": [
    "automationmetrics_pg_password"
   ]
  },
  {
   "id": "MET-012",
   "name": "cert auth wrong sslmode",
   "set": {
    "automationmetrics_pg_cert_auth": "True",
    "automationmetrics_pg_tls_cert": "/c.crt",
    "automationmetrics_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "automationmetrics_pg_sslmode": "require"
   },
   "rm": [
    "automationmetrics_pg_password"
   ]
  },
  {
   "id": "MET-013",
   "name": "read cert auth with managed db",
   "set": {
    "automationmetrics_controller_read_pg_cert_auth": "True",
    "automationmetrics_controller_read_pg_tls_cert": "/c.crt",
    "automationmetrics_controller_read_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "automationmetrics_controller_read_pg_sslmode": "verify-full"
   },
   "rm": [
    "automationmetrics_controller_read_pg_password"
   ],
   "moreGroups": "[database]\nd1\n"
  },
  {
   "id": "MET-014",
   "name": "read cert auth without files",
   "set": {
    "automationmetrics_controller_read_pg_cert_auth": "True",
    "automationmetrics_controller_read_pg_sslmode": "verify-full"
   },
   "rm": [
    "automationmetrics_controller_read_pg_password"
   ]
  },
  {
   "id": "MET-015",
   "name": "read cert auth without sslmode",
   "set": {
    "automationmetrics_controller_read_pg_cert_auth": "True",
    "automationmetrics_controller_read_pg_tls_cert": "/c.crt",
    "automationmetrics_controller_read_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "automationmetrics_controller_read_pg_sslmode": "x"
   },
   "rm": [
    "automationmetrics_controller_read_pg_password",
    "automationmetrics_controller_read_pg_sslmode"
   ]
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

test('automationmetrics: known-good minimal inventory has no error findings', () => {
  const f = run(build({})).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
});
(SPEC.good || []).forEach(c => test('automationmetrics good: ' + c.name, () => {
  const f = run(build(c)).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
}));
SPEC.cases.forEach(c => test('automationmetrics ' + c.id + ': ' + c.name, () => {
  const f = run(build(c));
  const ids = f.map(x => x.id);
  [].concat(c.id).forEach(id => assert.ok(ids.includes(id), 'expected ' + id + ' in ' + JSON.stringify(ids)));
  (c.absent || []).forEach(id => assert.ok(!ids.includes(id), 'did not expect ' + id));
  if (c.sev) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).severity, c.sev);
  if (c.kind) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).kind, c.kind);
  if (c.noLeak) f.forEach(x => assert.ok(!x.message.includes(c.noLeak), 'message leaks a value'));
}));
