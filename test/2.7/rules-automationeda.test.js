const test = require('node:test'), assert = require('node:assert');
const P = require('../../docs/js/parser.js'), I = require('../../docs/js/inventory.js'), A = require('../../docs/js/analyzer.js');
const V = require('../helpers/version')('2.7'), create = m => I.create(m, V);
const rules = require('../../docs/versions/2.7/rules/automationeda.js');
const SPEC = {
 "groups": "[automationeda]\ne1.example.org\n",
 "vars": {
  "eda_admin_password": "changeme",
  "eda_pg_host": "db.example.org",
  "eda_pg_password": "changeme",
  "postgresql_admin_username": "postgres",
  "postgresql_admin_password": "changeme"
 },
 "good": [
  {
   "name": "external db, event stream password instead of admin creds",
   "set": {
    "eda_event_stream_pg_password": "x"
   },
   "rm": [
    "postgresql_admin_username",
    "postgresql_admin_password"
   ]
  },
  {
   "name": "event persistence with credentials",
   "set": {
    "eda_event_persistence_deploy_db": "True",
    "eda_event_persistence_pg_password": "x"
   },
   "rm": [
    "postgresql_admin_username",
    "postgresql_admin_password",
    "eda_event_stream_pg_password"
   ],
   "extra": "eda_event_stream_pg_password=x\n"
  },
  {
   "name": "split node types",
   "groups": "[automationeda]\ne1 eda_type=api\ne2 eda_type=event-stream\ne3 eda_type=worker\n"
  },
  {
   "name": "hybrid node",
   "groups": "[automationeda]\ne1 eda_type=hybrid\n"
  },
  {
   "name": "valid urls",
   "set": {
    "eda_event_stream_url": "https://a.example.org",
    "eda_event_stream_mtls_url": "https://b.example.org"
   }
  },
  {
   "name": "de_extra_images ok",
   "set": {
    "de_extra_images": "[{'name': 'a', 'image': 'q.io/a:1'}]"
   }
  }
 ],
 "cases": [
  {
   "id": "EDA-001",
   "name": "admin password missing",
   "rm": [
    "eda_admin_password"
   ]
  },
  {
   "id": "EDA-002",
   "name": "bad sslmode",
   "set": {
    "eda_pg_sslmode": "maybe"
   }
  },
  {
   "id": "EDA-003",
   "name": "external db without admin password and without event stream password",
   "rm": [
    "postgresql_admin_username",
    "postgresql_admin_password"
   ],
   "kind": "missing"
  },
  {
   "id": "EDA-004",
   "name": "bad event stream sslmode",
   "set": {
    "eda_event_stream_pg_sslmode": "maybe"
   }
  },
  {
   "id": "EDA-005",
   "name": "pg host missing",
   "rm": [
    "eda_pg_host"
   ]
  },
  {
   "id": "EDA-006",
   "name": "pg password missing",
   "rm": [
    "eda_pg_password"
   ]
  },
  {
   "id": "EDA-007",
   "name": "cert auth with managed db",
   "set": {
    "eda_pg_cert_auth": "True",
    "eda_pg_tls_cert": "/c.crt",
    "eda_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "eda_pg_sslmode": "verify-full"
   },
   "rm": [
    "eda_pg_password"
   ],
   "moreGroups": "[database]\nd1\n"
  },
  {
   "id": "EDA-008",
   "name": "cert auth without files",
   "set": {
    "eda_pg_cert_auth": "True",
    "eda_pg_sslmode": "verify-full"
   },
   "rm": [
    "eda_pg_password"
   ]
  },
  {
   "id": "EDA-009",
   "name": "cert auth with wrong sslmode",
   "set": {
    "eda_pg_cert_auth": "True",
    "eda_pg_tls_cert": "/c.crt",
    "eda_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "eda_pg_sslmode": "require"
   },
   "rm": [
    "eda_pg_password"
   ]
  },
  {
   "id": "EDA-010",
   "name": "event stream cert auth with managed db",
   "set": {
    "eda_event_stream_pg_cert_auth": "True",
    "eda_event_stream_pg_tls_cert": "/c.crt",
    "eda_event_stream_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "eda_event_stream_pg_sslmode": "verify-full"
   },
   "moreGroups": "[database]\nd1\n"
  },
  {
   "id": "EDA-011",
   "name": "event stream cert auth without files",
   "set": {
    "eda_event_stream_pg_cert_auth": "True",
    "eda_event_stream_pg_sslmode": "verify-full"
   }
  },
  {
   "id": "EDA-012",
   "name": "event stream cert auth with wrong sslmode",
   "set": {
    "eda_event_stream_pg_cert_auth": "True",
    "eda_event_stream_pg_tls_cert": "/c.crt",
    "eda_event_stream_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "eda_event_stream_pg_sslmode": "prefer"
   }
  },
  {
   "id": "EDA-013",
   "name": "event persistence on external db without credentials",
   "set": {
    "eda_event_persistence_deploy_db": "True",
    "eda_event_stream_pg_password": "x"
   },
   "rm": [
    "postgresql_admin_username",
    "postgresql_admin_password"
   ]
  },
  {
   "id": "EDA-014",
   "name": "bad event persistence sslmode",
   "set": {
    "eda_event_persistence_deploy_db": "True",
    "eda_event_persistence_pg_sslmode": "maybe"
   }
  },
  {
   "id": "EDA-015",
   "name": "event persistence cert auth with managed db",
   "set": {
    "eda_event_persistence_pg_cert_auth": "True",
    "eda_event_persistence_pg_tls_cert": "/c.crt",
    "eda_event_persistence_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "eda_event_persistence_pg_sslmode": "verify-full",
    "eda_event_persistence_deploy_db": "True"
   },
   "moreGroups": "[database]\nd1\n"
  },
  {
   "id": "EDA-016",
   "name": "event persistence cert auth without files",
   "set": {
    "eda_event_persistence_deploy_db": "True",
    "eda_event_persistence_pg_cert_auth": "True",
    "eda_event_persistence_pg_sslmode": "verify-ca"
   }
  },
  {
   "id": "EDA-017",
   "name": "event persistence cert auth wrong sslmode",
   "set": {
    "eda_event_persistence_pg_cert_auth": "True",
    "eda_event_persistence_pg_tls_cert": "/c.crt",
    "eda_event_persistence_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "eda_event_persistence_pg_sslmode": "require",
    "eda_event_persistence_deploy_db": "True"
   }
  },
  {
   "id": "EDA-018",
   "name": "invalid eda_type",
   "groups": "[automationeda]\ne1 eda_type=frontend\n"
  },
  {
   "id": "EDA-019",
   "name": "no hybrid and only api nodes",
   "groups": "[automationeda]\ne1 eda_type=api\ne2 eda_type=api\n",
   "kind": "topology"
  },
  {
   "id": "EDA-020",
   "name": "de_extra_images item missing image",
   "set": {
    "de_extra_images": "[{'name': 'a'}]"
   }
  },
  {
   "id": "EDA-021",
   "name": "event stream url without scheme",
   "set": {
    "eda_event_stream_url": "a.example.org"
   }
  },
  {
   "id": "EDA-022",
   "name": "mtls url without scheme",
   "set": {
    "eda_event_stream_mtls_url": "b.example.org"
   }
  },
  {
   "id": "EDA-023",
   "name": "identical urls",
   "set": {
    "eda_event_stream_url": "https://a.example.org",
    "eda_event_stream_mtls_url": "https://a.example.org"
   }
  },
  {
   "id": "EDA-023",
   "name": "identical prefix paths",
   "set": {
    "eda_event_stream_url": "https://a.example.org",
    "eda_event_stream_mtls_url": "https://b.example.org",
    "eda_event_stream_prefix_path": "/x",
    "eda_event_stream_mtls_prefix_path": "/x"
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

test('automationeda: known-good minimal inventory has no error findings', () => {
  const f = run(build({})).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
});
(SPEC.good || []).forEach(c => test('automationeda good: ' + c.name, () => {
  const f = run(build(c)).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
}));
SPEC.cases.forEach(c => test('automationeda ' + c.id + ': ' + c.name, () => {
  const f = run(build(c));
  const ids = f.map(x => x.id);
  [].concat(c.id).forEach(id => assert.ok(ids.includes(id), 'expected ' + id + ' in ' + JSON.stringify(ids)));
  (c.absent || []).forEach(id => assert.ok(!ids.includes(id), 'did not expect ' + id));
  if (c.sev) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).severity, c.sev);
  if (c.kind) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).kind, c.kind);
  if (c.noLeak) f.forEach(x => assert.ok(!x.message.includes(c.noLeak), 'message leaks a value'));
}));
