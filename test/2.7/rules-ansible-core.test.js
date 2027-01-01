const test = require('node:test'), assert = require('node:assert');
const P = require('../../docs/js/parser.js'), I = require('../../docs/js/inventory.js'), A = require('../../docs/js/analyzer.js');
const V = require('../helpers/version')('2.7');
const ids = core => A.run(I.create(P.parseIni('[automationcontroller]\nc1\n'), V, core ? { ansibleCore: core } : undefined), V.rules, { partial: true }).findings.map(f => f.id);
test('CORE-000 only for ansible-core releases the installer does not support', () => {
  assert.ok(!ids().includes('CORE-000')); assert.ok(!ids('2.14').includes('CORE-000')); assert.ok(!ids('2.16').includes('CORE-000'));
  ['2.18', '2.19', '2.20'].forEach(c => assert.ok(ids(c).includes('CORE-000'), c));
});
