const test = require('node:test'), assert = require('node:assert');
const P = require('../../docs/js/parser.js'), I = require('../../docs/js/inventory.js'), A = require('../../docs/js/analyzer.js');
const V = require('../helpers/version')('2.7'), create = m => I.create(m, V);
const rules = require('../../docs/versions/2.7/rules/redis.js');
const SPEC = {
 "groups": "[redis]\nr1.example.org\nr2.example.org\nr3.example.org\nr4.example.org\nr5.example.org\nr6.example.org\n",
 "vars": {},
 "good": [
  {
   "name": "standalone with one host",
   "groups": "[redis]\nr1.example.org\n",
   "set": {
    "redis_mode": "standalone"
   }
  },
  {
   "name": "explicit cluster with 6 hosts",
   "set": {
    "redis_mode": "cluster"
   }
  }
 ],
 "cases": [
  {
   "id": "REDIS-001",
   "name": "invalid mode",
   "set": {
    "redis_mode": "sentinel"
   }
  },
  {
   "id": "REDIS-002",
   "name": "default cluster mode with 3 hosts",
   "groups": "[redis]\nr1\nr2\nr3\n",
   "kind": "topology"
  },
  {
   "id": "REDIS-002",
   "name": "no redis group at all is a missing-kind finding",
   "groups": "[automationgateway]\ng1.example.org\n",
   "kind": "missing"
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

test('redis: known-good minimal inventory has no error findings', () => {
  const f = run(build({})).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
});
(SPEC.good || []).forEach(c => test('redis good: ' + c.name, () => {
  const f = run(build(c)).filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
}));
SPEC.cases.forEach(c => test('redis ' + c.id + ': ' + c.name, () => {
  const f = run(build(c));
  const ids = f.map(x => x.id);
  [].concat(c.id).forEach(id => assert.ok(ids.includes(id), 'expected ' + id + ' in ' + JSON.stringify(ids)));
  (c.absent || []).forEach(id => assert.ok(!ids.includes(id), 'did not expect ' + id));
  if (c.sev) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).severity, c.sev);
  if (c.kind) assert.equal(f.find(x => x.id === [].concat(c.id)[0]).kind, c.kind);
  if (c.noLeak) f.forEach(x => assert.ok(!x.message.includes(c.noLeak), 'message leaks a value'));
}));
