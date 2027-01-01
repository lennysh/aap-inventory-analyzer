const test = require('node:test'), assert = require('node:assert');
const P = require('../../docs/js/parser.js'), I = require('../../docs/js/inventory.js'), A = require('../../docs/js/analyzer.js');
const V = require('../helpers/version')('2.7'), create = m => I.create(m, V);
const rules = require('../../docs/versions/2.7/rules/automationhub.js');
const SPEC = {
 "groups": "[automationhub]\nh1.example.org\n",
 "vars": {
  "hub_admin_password": "changeme",
  "hub_pg_host": "db.example.org",
  "hub_pg_password": "changeme"
 },
 "good": [
  {
   "name": "two hubs with NFS share",
   "groups": "[automationhub]\nh1.example.org\nh2.example.org\n",
   "set": {
    "hub_shared_data_path": "nfs.example.org:/export/hub"
   }
  },
  {
   "name": "two hubs with s3",
   "groups": "[automationhub]\nh1.example.org\nh2.example.org\n",
   "set": {
    "hub_storage_backend": "s3",
    "hub_s3_access_key": "a",
    "hub_s3_secret_key": "b"
   }
  },
  {
   "name": "azure storage",
   "set": {
    "hub_storage_backend": "azure",
    "hub_azure_account_key": "a",
    "hub_azure_account_name": "b"
   }
  },
  {
   "name": "signing configured",
   "set": {
    "hub_collection_signing": "True",
    "hub_collection_auto_sign": "True",
    "hub_collection_signing_key": "/k",
    "hub_container_signing": "True",
    "hub_container_signing_key": "/k2",
    "hub_collection_signing_pass": "p",
    "hub_main_url": "https://hub.example.org",
    "hub_galaxy_importer": "{'ansible-lint': True}"
   }
  },
  {
   "name": "cert auth",
   "set": {
    "hub_pg_cert_auth": "True",
    "hub_pg_tls_cert": "/c.crt",
    "hub_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "hub_pg_sslmode": "verify-ca"
   },
   "rm": [
    "hub_pg_password"
   ]
  }
 ],
 "cases": [
  {
   "id": "HUB-001",
   "name": "admin password missing",
   "rm": [
    "hub_admin_password"
   ]
  },
  {
   "id": "HUB-002",
   "name": "bad sslmode",
   "set": {
    "hub_pg_sslmode": "yes"
   }
  },
  {
   "id": "HUB-003",
   "name": "pg host missing",
   "rm": [
    "hub_pg_host"
   ]
  },
  {
   "id": "HUB-004",
   "name": "pg password missing",
   "rm": [
    "hub_pg_password"
   ]
  },
  {
   "id": "HUB-005",
   "name": "cert auth with managed db",
   "set": {
    "hub_pg_cert_auth": "True",
    "hub_pg_tls_cert": "/c.crt",
    "hub_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "hub_pg_sslmode": "verify-ca"
   },
   "rm": [
    "hub_pg_password"
   ],
   "moreGroups": "[database]\nd1\n"
  },
  {
   "id": "HUB-006",
   "name": "cert auth without files",
   "set": {
    "hub_pg_cert_auth": "True",
    "hub_pg_sslmode": "verify-full"
   },
   "rm": [
    "hub_pg_password"
   ]
  },
  {
   "id": "HUB-007",
   "name": "cert auth with wrong sslmode",
   "set": {
    "hub_pg_cert_auth": "True",
    "hub_pg_tls_cert": "/c.crt",
    "hub_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "hub_pg_sslmode": "require"
   },
   "rm": [
    "hub_pg_password"
   ]
  },
  {
   "id": "HUB-008",
   "name": "invalid storage backend",
   "set": {
    "hub_storage_backend": "nfs"
   }
  },
  {
   "id": "HUB-009",
   "name": "two hubs file storage without shared path",
   "groups": "[automationhub]\nh1.example.org\nh2.example.org\n",
   "kind": "missing"
  },
  {
   "id": "HUB-009",
   "name": "shared path not host:dir",
   "groups": "[automationhub]\nh1.example.org\nh2.example.org\n",
   "set": {
    "hub_shared_data_path": "/export/hub"
   },
   "kind": "invalid"
  },
  {
   "id": "HUB-010",
   "name": "azure without credentials",
   "set": {
    "hub_storage_backend": "azure"
   }
  },
  {
   "id": "HUB-011",
   "name": "s3 without keys",
   "set": {
    "hub_storage_backend": "s3"
   },
   "noLeak": "zzz"
  },
  {
   "id": "HUB-012",
   "name": "empty galaxy importer",
   "set": {
    "hub_galaxy_importer": "{}"
   }
  },
  {
   "id": "HUB-012",
   "name": "galaxy importer as a string",
   "set": {
    "hub_galaxy_importer": "{\"a\": true}"
   }
  },
  {
   "id": "HUB-013",
   "name": "main url without scheme",
   "set": {
    "hub_main_url": "hub.example.org"
   }
  },
  {
   "id": "HUB-014",
   "name": "postinstall without dir",
   "set": {
    "hub_postinstall": "True"
   }
  },
  {
   "id": "HUB-015",
   "name": "auto sign without signing",
   "set": {
    "hub_collection_auto_sign": "True"
   }
  },
  {
   "id": "HUB-016",
   "name": "collection signing without key",
   "set": {
    "hub_collection_signing": "True"
   }
  },
  {
   "id": "HUB-017",
   "name": "container signing without key",
   "set": {
    "hub_container_signing": "True"
   }
  },
  {
   "id": "HUB-018",
   "name": "empty signing passphrase",
   "set": {
    "hub_collection_signing": "True",
    "hub_collection_signing_key": "/k",
    "hub_collection_signing_pass": "''"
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

test('automationhub: known-good minimal inventory has no error findings', () => {
  const f = run(build({})).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
});
(SPEC.good || []).forEach(c => test('automationhub good: ' + c.name, () => {
  const f = run(build(c)).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
}));
SPEC.cases.forEach(c => test('automationhub ' + c.id + ': ' + c.name, () => {
  const f = run(build(c));
  const ids = f.map(x => x.id);
  [].concat(c.id).forEach(id => assert.ok(ids.includes(id), 'expected ' + id + ' in ' + JSON.stringify(ids)));
  (c.absent || []).forEach(id => assert.ok(!ids.includes(id), 'did not expect ' + id));
  if (c.sev) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).severity, c.sev);
  if (c.kind) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).kind, c.kind);
  if (c.noLeak) f.forEach(x => assert.ok(!x.message.includes(c.noLeak), 'message leaks a value'));
}));
