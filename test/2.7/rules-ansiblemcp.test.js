const test = require('node:test'), assert = require('node:assert');
const P = require('../../docs/js/parser.js'), I = require('../../docs/js/inventory.js'), A = require('../../docs/js/analyzer.js');
const V = require('../helpers/version')('2.7'), create = m => I.create(m, V);
const rules = require('../../docs/versions/2.7/rules/ansiblemcp.js');
const SPEC = {
 "groups": "[ansiblemcp]\nm1.example.org\n",
 "vars": {
  "mcp_public_base_url": "https://aap.example.org"
 },
 "good": [
  {
   "name": "with gateway, no url needed",
   "rm": [
    "mcp_public_base_url"
   ],
   "moreGroups": "[automationgateway]\ng1\n"
  }
 ],
 "cases": [
  {
   "id": "MCP-001",
   "name": "standalone without base URL",
   "rm": [
    "mcp_public_base_url"
   ],
   "kind": "missing"
  },
  {
   "id": "MCP-001",
   "name": "standalone with scheme-less URL",
   "set": {
    "mcp_public_base_url": "aap.example.org"
   },
   "kind": "invalid"
  },
  {
   "id": "MCP-002",
   "name": "bad URL alongside a gateway is only a warning",
   "set": {
    "mcp_public_base_url": "aap.example.org"
   },
   "moreGroups": "[automationgateway]\ng1\n",
   "sev": "warning",
   "absent": [
    "MCP-001"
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

test('ansiblemcp: known-good minimal inventory has no error findings', () => {
  const f = run(build({})).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
});
(SPEC.good || []).forEach(c => test('ansiblemcp good: ' + c.name, () => {
  const f = run(build(c)).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
}));
SPEC.cases.forEach(c => test('ansiblemcp ' + c.id + ': ' + c.name, () => {
  const f = run(build(c));
  const ids = f.map(x => x.id);
  [].concat(c.id).forEach(id => assert.ok(ids.includes(id), 'expected ' + id + ' in ' + JSON.stringify(ids)));
  (c.absent || []).forEach(id => assert.ok(!ids.includes(id), 'did not expect ' + id));
  if (c.sev) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).severity, c.sev);
  if (c.kind) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).kind, c.kind);
  if (c.noLeak) f.forEach(x => assert.ok(!x.message.includes(c.noLeak), 'message leaks a value'));
}));
