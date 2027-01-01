const test = require('node:test'), assert = require('node:assert');
const P = require('../../docs/js/parser.js'), I = require('../../docs/js/inventory.js'), A = require('../../docs/js/analyzer.js');
const V = require('../helpers/version')('2.7'), create = m => I.create(m, V);
const rules = [].concat(require('../../docs/versions/2.7/rules/inventory.js'), require('../../docs/versions/2.7/rules/receptor.js'));
const run = (t, o) => A.run(create(P.parseIni(t)), rules, o).findings;

test('typo in installer variable gets a suggestion; non-installer vars are left alone', () => {
  const f = run("[all:vars]\ncontroller_pg_hots=db\nmy_custom=1\nansible_user=x\ngateway_admin_password=x\n").filter(x => x.id === 'INV-001');
  assert.equal(f.length, 1); assert.match(f[0].message, /controller_pg_host/);
});
test('typo in the component prefix is caught too', () => {
  const f = run("[all:vars]\ncontroler_admin_password=x\nmycompany_thing=1\n").filter(x => x.id === 'INV-001');
  assert.equal(f.length, 1); assert.match(f[0].message, /controller_admin_password/);
});
test('misspelled group', () => {
  const f = run("[automationcontroler]\nc1\n[automationgateway]\ng1\n").filter(x => x.id === 'INV-002');
  assert.equal(f.length, 1); assert.match(f[0].message, /automationcontroller/);
});
test('partial mode downgrades kind=missing only', () => {
  const A2 = A.run(create(P.parseIni('[automationcontroller]\nc1\n')), [{ id: 'X', component: 'x', severity: 'error', kind: 'missing', title: 't', source: 's', requires: [], check: () => [{ message: 'm' }] }], { partial: true });
  assert.equal(A2.findings[0].severity, 'info');
});
