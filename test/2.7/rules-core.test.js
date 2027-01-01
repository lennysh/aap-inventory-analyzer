const test = require('node:test'), assert = require('node:assert');
const P = require('../../docs/js/parser.js'), I = require('../../docs/js/inventory.js'), A = require('../../docs/js/analyzer.js');
const V = require('../helpers/version')('2.7'), create = m => I.create(m, V);
const rules = require('../../docs/versions/2.7/rules/core.js');
const SPEC = {
 "groups": "[automationcontroller]\nc1.example.org\n",
 "vars": {
  "registry_username": "changeme",
  "registry_password": "changeme"
 },
 "good": [
  {
   "name": "registry_auth=False needs no credentials",
   "set": {
    "registry_auth": "False"
   },
   "rm": [
    "registry_username",
    "registry_password"
   ]
  },
  {
   "name": "bundle install needs no credentials",
   "set": {
    "bundle_install": "True",
    "bundle_dir": "/opt/bundle"
   },
   "rm": [
    "registry_username",
    "registry_password"
   ]
  },
  {
   "name": "valid feature_flags",
   "set": {
    "feature_flags": "{'FEATURE_FOO_ENABLED': True, 'feature_bar_enabled': False}"
   }
  },
  {
   "name": "templated registry password is opaque",
   "set": {
    "registry_password": "'{{ lookup(\"env\", \"RP\") }}'"
   }
  }
 ],
 "cases": [
  {
   "id": "CORE-001",
   "name": "registry_password missing",
   "rm": [
    "registry_password"
   ]
  },
  {
   "id": "CORE-001",
   "name": "registry_username missing",
   "rm": [
    "registry_username"
   ],
   "kind": "missing"
  },
  {
   "id": "CORE-001",
   "name": "numeric registry password cannot be |length-ed",
   "set": {
    "registry_password": "123456"
   },
   "noLeak": "123456"
  },
  {
   "id": "CORE-001",
   "name": "registry creds only on a group are not seen by localhost preflight",
   "rm": [
    "registry_username",
    "registry_password"
   ],
   "extra": "[automationcontroller:vars]\nregistry_username=u\nregistry_password=p\n",
   "kind": "invalid"
  },
  {
   "id": "CORE-002",
   "name": "bundle_install without bundle_dir",
   "set": {
    "bundle_install": "True"
   },
   "rm": [
    "registry_username",
    "registry_password"
   ],
   "kind": "missing"
  },
  {
   "id": "CORE-003",
   "name": "feature_flags as a string (INI true is not literal)",
   "set": {
    "feature_flags": "{'FEATURE_X': true}"
   }
  },
  {
   "id": "CORE-004",
   "name": "feature_flags key without FEATURE_ prefix",
   "set": {
    "feature_flags": "{'X_ENABLED': True}"
   }
  },
  {
   "id": "CORE-004",
   "name": "feature_flags value not boolean",
   "set": {
    "feature_flags": "{'FEATURE_X': 'yes'}"
   }
  },
  {
   "id": "CORE-005",
   "name": "placeholder left in",
   "set": {
    "registry_password": "<your RHN password>"
   },
   "sev": "warning"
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

test('core: known-good minimal inventory has no error findings', () => {
  const f = run(build({})).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
});
(SPEC.good || []).forEach(c => test('core good: ' + c.name, () => {
  const f = run(build(c)).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
}));
SPEC.cases.forEach(c => test('core ' + c.id + ': ' + c.name, () => {
  const f = run(build(c));
  const ids = f.map(x => x.id);
  [].concat(c.id).forEach(id => assert.ok(ids.includes(id), 'expected ' + id + ' in ' + JSON.stringify(ids)));
  (c.absent || []).forEach(id => assert.ok(!ids.includes(id), 'did not expect ' + id));
  if (c.sev) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).severity, c.sev);
  if (c.kind) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).kind, c.kind);
  if (c.noLeak) f.forEach(x => assert.ok(!x.message.includes(c.noLeak), 'message leaks a value'));
}));
