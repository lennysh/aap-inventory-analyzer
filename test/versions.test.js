// Contract every version pack (docs/versions/<id>/) must satisfy. Adding a version = adding a folder; these run on it automatically.
const test = require('node:test'), assert = require('node:assert');
const P = require('../docs/js/parser.js'), I = require('../docs/js/inventory.js'), A = require('../docs/js/analyzer.js');
const load = require('./helpers/version'), ids = load.ids;

test('manifest lists at least one version, each unique', () => { assert.ok(ids().length >= 1); assert.equal(new Set(ids()).size, ids().length); });

ids().forEach(id => {
  const v = load(id);
  test(`[${id}] pack has the required parts`, () => {
    assert.equal(v.id, id);
    ['installer', 'label'].forEach(k => assert.ok(v[k], k));
    assert.ok(Array.isArray(v.coreGroups) && v.coreGroups.length);
    assert.ok(v.varCatalog && Object.keys(v.varCatalog).length > 50, 'varCatalog');
    assert.equal(typeof v.mesh.build, 'function');
    assert.ok(v.examples.good && v.examples.bad, 'examples good + bad');
    assert.ok(v.rules.length > 5);
    assert.ok(v.ansibleCore.supported.length && v.ansibleCore.options.includes(v.ansibleCore.default) && v.ansibleCore.supported.includes(v.ansibleCore.default), 'ansibleCore default must be a supported option');
  });
  test(`[${id}] rule ids are unique and well-formed`, () => {
    const seen = new Set();
    v.rules.forEach(r => { assert.ok(r.id && r.component && r.title && r.source && typeof r.check === 'function', r.id); assert.ok(!seen.has(r.id), 'dup ' + r.id); seen.add(r.id); });
  });
  test(`[${id}] mesh result honours the contract used by the renderer`, () => {
    const m = v.mesh.build(I.create(P.parseIni(v.examples.good), v));
    ['nodes', 'edges', 'errors', 'warnings', 'controllers', 'execs'].forEach(k => assert.ok(k in m, k));
    assert.ok(Object.keys(m.nodes).length > 0);
    Object.values(m.nodes).forEach(n => ['name', 'group', 'type', 'protocol', 'port', 'dials', 'dialedBy'].forEach(k => assert.ok(k in n, k)));
  });
  test(`[${id}] the "good" example has no errors and the "bad" example has some`, () => {
    const run = t => A.run(I.create(P.parseIni(t), v), v.rules, { partial: false }).findings;
    assert.deepEqual(run(v.examples.good).filter(f => f.severity === 'error').map(f => f.id + ' ' + f.message), []);
    assert.ok(run(v.examples.bad).some(f => f.severity === 'error'));
  });
});
