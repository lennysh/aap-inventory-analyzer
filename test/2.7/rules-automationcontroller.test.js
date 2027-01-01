const test = require('node:test'), assert = require('node:assert');
const P = require('../../docs/js/parser.js'), I = require('../../docs/js/inventory.js'), A = require('../../docs/js/analyzer.js');
const V = require('../helpers/version')('2.7'), create = m => I.create(m, V);
const rules = require('../../docs/versions/2.7/rules/automationcontroller.js');
const SPEC = {
 "groups": "[automationcontroller]\nc1.example.org\n",
 "vars": {
  "controller_admin_password": "changeme",
  "controller_pg_host": "db.example.org",
  "controller_pg_password": "changeme"
 },
 "good": [
  {
   "name": "certificate authentication fully configured",
   "set": {
    "controller_pg_cert_auth": "True",
    "controller_pg_tls_cert": "/c.crt",
    "controller_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "controller_pg_sslmode": "verify-full"
   },
   "rm": [
    "controller_pg_password"
   ]
  },
  {
   "name": "memory capacity and images",
   "set": {
    "controller_percent_memory_capacity": "0.5",
    "ee_extra_images": "[{'name': 'a', 'image': 'quay.io/a/b:1'}]",
    "controller_pg_sslmode": "require"
   }
  },
  {
   "name": "postinstall configured",
   "set": {
    "controller_postinstall": "True",
    "controller_license_file": "/l.zip",
    "controller_postinstall_dir": "/pi"
   }
  },
  {
   "name": "metrics utility configured",
   "set": {
    "metrics_utility_enabled": "True",
    "metrics_utility_extra_settings": "[{'setting': 'METRICS_UTILITY_PRICE_PER_NODE', 'value': 1}, {'setting': 'METRICS_UTILITY_REPORT_COMPANY_NAME', 'value': 'x'}, {'setting': 'METRICS_UTILITY_REPORT_EMAIL', 'value': 'a@b'}, {'setting': 'METRICS_UTILITY_REPORT_SKU', 'value': 's'}, {'setting': 'METRICS_UTILITY_REPORT_TYPE', 'value': 't'}]"
   }
  }
 ],
 "cases": [
  {
   "id": "CTRL-001",
   "name": "admin password missing",
   "rm": [
    "controller_admin_password"
   ],
   "kind": "missing"
  },
  {
   "id": "CTRL-001",
   "name": "numeric admin password",
   "set": {
    "controller_admin_password": "123456"
   },
   "noLeak": "123456"
  },
  {
   "id": "CTRL-001",
   "name": "password set only in group vars is invisible to localhost preflight",
   "rm": [
    "controller_admin_password"
   ],
   "extra": "[automationcontroller:vars]\ncontroller_admin_password=x\n",
   "kind": "invalid"
  },
  {
   "id": "CTRL-002",
   "name": "bad sslmode",
   "set": {
    "controller_pg_sslmode": "on"
   }
  },
  {
   "id": "CTRL-003",
   "name": "memory capacity above 1.0",
   "set": {
    "controller_percent_memory_capacity": "5.0"
   }
  },
  {
   "id": "CTRL-003",
   "name": "memory capacity not a number",
   "set": {
    "controller_percent_memory_capacity": "lots"
   }
  },
  {
   "id": "CTRL-004",
   "name": "pg host missing",
   "rm": [
    "controller_pg_host"
   ],
   "kind": "missing"
  },
  {
   "id": "CTRL-005",
   "name": "pg password missing",
   "rm": [
    "controller_pg_password"
   ]
  },
  {
   "id": "CTRL-006",
   "name": "cert auth with managed database",
   "set": {
    "controller_pg_cert_auth": "True",
    "controller_pg_tls_cert": "/c.crt",
    "controller_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "controller_pg_sslmode": "verify-full"
   },
   "rm": [
    "controller_pg_password"
   ],
   "moreGroups": "[database]\nd1.example.org\n"
  },
  {
   "id": "CTRL-007",
   "name": "cert auth without certificate files",
   "set": {
    "controller_pg_cert_auth": "True",
    "controller_pg_sslmode": "verify-ca"
   },
   "rm": [
    "controller_pg_password"
   ]
  },
  {
   "id": "CTRL-008",
   "name": "cert auth with sslmode prefer",
   "set": {
    "controller_pg_cert_auth": "True",
    "controller_pg_tls_cert": "/c.crt",
    "controller_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "controller_pg_sslmode": "prefer"
   },
   "rm": [
    "controller_pg_password"
   ]
  },
  {
   "id": "CTRL-009",
   "name": "postinstall without license file",
   "set": {
    "controller_postinstall": "True",
    "controller_postinstall_dir": "/pi"
   }
  },
  {
   "id": "CTRL-010",
   "name": "postinstall without dir",
   "set": {
    "controller_postinstall": "True",
    "controller_license_file": "/l.zip"
   }
  },
  {
   "id": "CTRL-011",
   "name": "ee_extra_images item without image",
   "set": {
    "ee_extra_images": "[{'name': 'a'}]"
   }
  },
  {
   "id": "CTRL-012",
   "name": "metrics utility without settings",
   "set": {
    "metrics_utility_enabled": "True"
   }
  },
  {
   "id": "CTRL-013",
   "name": "metrics utility setting item without value",
   "set": {
    "metrics_utility_enabled": "True",
    "metrics_utility_extra_settings": "[{'setting': 'A'}]"
   }
  },
  {
   "id": "CTRL-014",
   "name": "metrics utility missing report settings",
   "set": {
    "metrics_utility_enabled": "True",
    "metrics_utility_extra_settings": "[{'setting': 'A', 'value': 1}]"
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

test('automationcontroller: known-good minimal inventory has no error findings', () => {
  const f = run(build({})).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
});
(SPEC.good || []).forEach(c => test('automationcontroller good: ' + c.name, () => {
  const f = run(build(c)).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
}));
SPEC.cases.forEach(c => test('automationcontroller ' + c.id + ': ' + c.name, () => {
  const f = run(build(c));
  const ids = f.map(x => x.id);
  [].concat(c.id).forEach(id => assert.ok(ids.includes(id), 'expected ' + id + ' in ' + JSON.stringify(ids)));
  (c.absent || []).forEach(id => assert.ok(!ids.includes(id), 'did not expect ' + id));
  if (c.sev) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).severity, c.sev);
  if (c.kind) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).kind, c.kind);
  if (c.noLeak) f.forEach(x => assert.ok(!x.message.includes(c.noLeak), 'message leaks a value'));
}));
