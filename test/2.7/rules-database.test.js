const test = require('node:test'), assert = require('node:assert');
const P = require('../../docs/js/parser.js'), I = require('../../docs/js/inventory.js'), A = require('../../docs/js/analyzer.js');
const V = require('../helpers/version')('2.7'), create = m => I.create(m, V);
const rules = require('../../docs/versions/2.7/rules/database.js');
const SPEC = {
 "groups": "[database]\ndb1.example.org\n",
 "vars": {
  "postgresql_admin_password": "changeme"
 },
 "good": [
  {
   "name": "managed db with admin user postgres",
   "set": {
    "postgresql_admin_username": "postgres",
    "postgresql_effective_cache_size": "4096MB",
    "postgresql_shared_buffers": "1024MB",
    "postgresql_password_encryption": "scram-sha-256"
   }
  },
  {
   "name": "external db with both admin creds",
   "groups": "[automationcontroller]\nc1.example.org\n",
   "set": {
    "postgresql_admin_username": "postgres"
   }
  },
  {
   "name": "external db without admin creds",
   "groups": "[automationcontroller]\nc1.example.org\n",
   "rm": [
    "postgresql_admin_password"
   ]
  }
 ],
 "cases": [
  {
   "id": "DB-001",
   "name": "external db with only a password",
   "groups": "[automationcontroller]\nc1.example.org\n"
  },
  {
   "id": "DB-001",
   "name": "external db with only a username",
   "groups": "[automationcontroller]\nc1.example.org\n",
   "set": {
    "postgresql_admin_username": "admin"
   },
   "rm": [
    "postgresql_admin_password"
   ]
  },
  {
   "id": "DB-001",
   "name": "external db with empty password",
   "groups": "[automationcontroller]\nc1.example.org\n",
   "set": {
    "postgresql_admin_username": "admin",
    "postgresql_admin_password": "''"
   }
  },
  {
   "id": "DB-002",
   "name": "two managed databases",
   "groups": "[database]\ndb1.example.org\ndb2.example.org\n",
   "kind": "topology"
  },
  {
   "id": "DB-003",
   "name": "managed admin user not postgres",
   "set": {
    "postgresql_admin_username": "dba"
   }
  },
  {
   "id": "DB-004",
   "name": "managed db without password",
   "rm": [
    "postgresql_admin_password"
   ],
   "kind": "missing"
  },
  {
   "id": "DB-005",
   "name": "effective cache size in GB",
   "set": {
    "postgresql_effective_cache_size": "4GB"
   }
  },
  {
   "id": "DB-005",
   "name": "effective cache size bare number",
   "set": {
    "postgresql_effective_cache_size": "4096"
   }
  },
  {
   "id": "DB-006",
   "name": "shared buffers in GB",
   "set": {
    "postgresql_shared_buffers": "1GB"
   }
  },
  {
   "id": "DB-007",
   "name": "bad password encryption",
   "set": {
    "postgresql_password_encryption": "plain"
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

test('database: known-good minimal inventory has no error findings', () => {
  const f = run(build({})).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
});
(SPEC.good || []).forEach(c => test('database good: ' + c.name, () => {
  const f = run(build(c)).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
}));
SPEC.cases.forEach(c => test('database ' + c.id + ': ' + c.name, () => {
  const f = run(build(c));
  const ids = f.map(x => x.id);
  [].concat(c.id).forEach(id => assert.ok(ids.includes(id), 'expected ' + id + ' in ' + JSON.stringify(ids)));
  (c.absent || []).forEach(id => assert.ok(!ids.includes(id), 'did not expect ' + id));
  if (c.sev) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).severity, c.sev);
  if (c.kind) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).kind, c.kind);
  if (c.noLeak) f.forEach(x => assert.ok(!x.message.includes(c.noLeak), 'message leaks a value'));
}));
