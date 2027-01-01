const test = require('node:test'), assert = require('node:assert');
const P = require('../../docs/js/parser.js'), I = require('../../docs/js/inventory.js'), A = require('../../docs/js/analyzer.js');
const V = require('../helpers/version')('2.7'), create = m => I.create(m, V);
const rules = require('../../docs/versions/2.7/rules/ansiblelightspeed.js');
const SPEC = {
 "groups": "[ansiblelightspeed]\nl1.example.org\n",
 "vars": {
  "lightspeed_admin_password": "changeme",
  "lightspeed_pg_host": "db.example.org",
  "lightspeed_pg_password": "changeme"
 },
 "good": [
  {
   "name": "chatbot configured",
   "set": {
    "lightspeed_chatbot_model_url": "https://m.example.org",
    "lightspeed_chatbot_model_api_key": "k",
    "lightspeed_chatbot_model_id": "id",
    "lightspeed_chatbot_default_provider": "openai"
   }
  },
  {
   "name": "mcp-controller with controller",
   "set": {
    "lightspeed_chatbot_model_url": "https://m.example.org",
    "lightspeed_chatbot_model_api_key": "k",
    "lightspeed_chatbot_model_id": "id",
    "lightspeed_mcp_controller_enabled": "True"
   },
   "moreGroups": "[automationcontroller]\nc1\n"
  },
  {
   "name": "WCA on-prem with username",
   "set": {
    "lightspeed_wca_model_api_key": "k",
    "lightspeed_wca_model_type": "wca-onprem",
    "lightspeed_wca_model_username": "u"
   }
  },
  {
   "name": "IDP with WCA cloud",
   "set": {
    "lightspeed_wca_idp_url": "https://idp",
    "lightspeed_wca_model_type": "wca",
    "lightspeed_wca_idp_login": "l",
    "lightspeed_wca_idp_password": "p"
   }
  },
  {
   "name": "cert auth",
   "set": {
    "lightspeed_pg_cert_auth": "True",
    "lightspeed_pg_tls_cert": "/c.crt",
    "lightspeed_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "lightspeed_pg_sslmode": "verify-full"
   },
   "rm": [
    "lightspeed_pg_password"
   ]
  }
 ],
 "cases": [
  {
   "id": "LS-001",
   "name": "admin password missing",
   "rm": [
    "lightspeed_admin_password"
   ]
  },
  {
   "id": "LS-002",
   "name": "bad sslmode",
   "set": {
    "lightspeed_pg_sslmode": "maybe"
   }
  },
  {
   "id": "LS-003",
   "name": "pg host missing",
   "rm": [
    "lightspeed_pg_host"
   ]
  },
  {
   "id": "LS-004",
   "name": "pg password missing",
   "rm": [
    "lightspeed_pg_password"
   ]
  },
  {
   "id": "LS-005",
   "name": "cert auth with managed db",
   "set": {
    "lightspeed_pg_cert_auth": "True",
    "lightspeed_pg_tls_cert": "/c.crt",
    "lightspeed_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "lightspeed_pg_sslmode": "verify-full"
   },
   "rm": [
    "lightspeed_pg_password"
   ],
   "moreGroups": "[database]\nd1\n"
  },
  {
   "id": "LS-006",
   "name": "cert auth without files",
   "set": {
    "lightspeed_pg_cert_auth": "True",
    "lightspeed_pg_sslmode": "verify-full"
   },
   "rm": [
    "lightspeed_pg_password"
   ]
  },
  {
   "id": "LS-007",
   "name": "cert auth wrong sslmode",
   "set": {
    "lightspeed_pg_cert_auth": "True",
    "lightspeed_pg_tls_cert": "/c.crt",
    "lightspeed_pg_tls_key": "/c.key",
    "custom_ca_cert": "/ca.crt",
    "lightspeed_pg_sslmode": "require"
   },
   "rm": [
    "lightspeed_pg_password"
   ]
  },
  {
   "id": "LS-008",
   "name": "unknown chatbot provider",
   "set": {
    "lightspeed_chatbot_model_url": "https://m.example.org",
    "lightspeed_chatbot_model_api_key": "k",
    "lightspeed_chatbot_model_id": "id",
    "lightspeed_chatbot_default_provider": "gemini"
   }
  },
  {
   "id": "LS-009",
   "name": "chatbot url without api key",
   "set": {
    "lightspeed_chatbot_model_url": "https://m.example.org"
   }
  },
  {
   "id": "LS-010",
   "name": "BYOK without model url",
   "set": {
    "lightspeed_chatbot_byok_image": "localhost/byok:1"
   }
  },
  {
   "id": "LS-011",
   "name": "mcp-lightspeed without model url",
   "set": {
    "lightspeed_mcp_lightspeed_enabled": "True"
   }
  },
  {
   "id": "LS-012",
   "name": "mcp-controller without model url",
   "set": {
    "lightspeed_mcp_controller_enabled": "True"
   },
   "moreGroups": "[automationcontroller]\nc1\n"
  },
  {
   "id": "LS-013",
   "name": "mcp-controller without controller",
   "set": {
    "lightspeed_chatbot_model_url": "https://m.example.org",
    "lightspeed_chatbot_model_api_key": "k",
    "lightspeed_chatbot_model_id": "id",
    "lightspeed_mcp_controller_enabled": "True"
   },
   "kind": "topology"
  },
  {
   "id": "LS-014",
   "name": "WCA on-prem without username",
   "set": {
    "lightspeed_wca_model_api_key": "k",
    "lightspeed_wca_model_type": "wca-onprem"
   }
  },
  {
   "id": "LS-015",
   "name": "IDP with on-prem model type",
   "set": {
    "lightspeed_wca_idp_url": "https://idp",
    "lightspeed_wca_model_type": "wca-onprem",
    "lightspeed_wca_idp_login": "l",
    "lightspeed_wca_idp_password": "p"
   }
  },
  {
   "id": "LS-016",
   "name": "IDP without credentials",
   "set": {
    "lightspeed_wca_idp_url": "https://idp",
    "lightspeed_wca_model_type": "wca"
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

test('ansiblelightspeed: known-good minimal inventory has no error findings', () => {
  const f = run(build({})).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
});
(SPEC.good || []).forEach(c => test('ansiblelightspeed good: ' + c.name, () => {
  const f = run(build(c)).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
}));
SPEC.cases.forEach(c => test('ansiblelightspeed ' + c.id + ': ' + c.name, () => {
  const f = run(build(c));
  const ids = f.map(x => x.id);
  [].concat(c.id).forEach(id => assert.ok(ids.includes(id), 'expected ' + id + ' in ' + JSON.stringify(ids)));
  (c.absent || []).forEach(id => assert.ok(!ids.includes(id), 'did not expect ' + id));
  if (c.sev) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).severity, c.sev);
  if (c.kind) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).kind, c.kind);
  if (c.noLeak) f.forEach(x => assert.ok(!x.message.includes(c.noLeak), 'message leaks a value'));
}));
