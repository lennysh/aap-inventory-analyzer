const test = require('node:test'), assert = require('node:assert');
const P = require('../docs/js/parser.js'), I = require('../docs/js/inventory.js');

test('INI host-line quoting matches Ansible (inner quotes consumed)', () => {
  const m = P.parseIni("[execution_nodes]\na receptor_peers=['x','y']\nb receptor_peers='[\"x\",\"y\"]'\n");
  assert.equal(m.hosts.a.vars.receptor_peers.value, '[x,y]');           // string!
  assert.deepEqual(m.hosts.b.vars.receptor_peers.value, ['x', 'y']);    // list
});
test('[group:vars] literal_eval keeps lists; True/False bool, true stays string', () => {
  const m = P.parseIni("[all:vars]\nl=['a','b']\nb=True\ns=true\nn=27199\nq='text here'\n");
  const v = m.groups.all.vars;
  assert.deepEqual(v.l.value, ['a', 'b']); assert.strictEqual(v.b.value, true);
  assert.strictEqual(v.s.value, 'true'); assert.strictEqual(v.n.value, 27199); assert.strictEqual(v.q.value, 'text here');
});
test('ranges, children, ungrouped, precedence', () => {
  const m = P.parseIni("solo.example.org\n[web]\nw[01:03].example.org\n[site:children]\nweb\n[site:vars]\nx=site\n[web:vars]\nx=web\n[all:vars]\nx=all\ny=all\n");
  assert.deepEqual(m.groups.web.hosts, ['w01.example.org', 'w02.example.org', 'w03.example.org']);
  assert.deepEqual(m.groups.ungrouped.hosts, ['solo.example.org']);
  const c = I.create(m);
  assert.equal(c.get('w02.example.org', 'x'), 'web');   // deeper group wins over parent and all
  assert.equal(c.get('w02.example.org', 'y'), 'all');
  assert.deepEqual(c.groupHosts('site').length, 3);
});
test('YAML inventory', () => {
  const yaml = require('../docs/vendor/js-yaml.min.js');
  const m = P.parse("all:\n  children:\n    automationcontroller:\n      hosts:\n        c1.example.org:\n          receptor_type: control\n  vars:\n    foo: 1\n", { yaml });
  assert.equal(m.format, 'yaml'); assert.equal(I.create(m).get('c1.example.org', 'receptor_type'), 'control');
  assert.equal(I.create(m).get('c1.example.org', 'foo'), 1);
});
test('parse errors are reported with line numbers', () => {
  const m = P.parseIni("[a]\nhost badtoken\n[b:oops]\n");
  assert.ok(m.errors.some(e => e.line === 2)); assert.ok(m.errors.some(e => e.line === 3));
});
