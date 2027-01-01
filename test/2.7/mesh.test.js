const test = require('node:test'), assert = require('node:assert');
const P = require('../../docs/js/parser.js'), I = require('../../docs/js/inventory.js'), M = require('../helpers/version')('2.7').mesh;
const V = require('../helpers/version')('2.7'), create = m => I.create(m, V);
const fs = require('fs'), path = require('path');
const build = (t, core) => M.build(I.create(P.parseIni(t), V, core ? { ansibleCore: core } : undefined));
const pairs = m => m.edges.map(e => e.src + '>' + e.dst).sort();

test('default mesh: lower controller dials higher; targeted nodes not dialed by controllers', () => {
  const m = build("[automationcontroller]\nc1\nc2 receptor_type=control\n[execution_nodes]\ne1\ne2\nhop1 receptor_type=hop receptor_peers='[\"e3\"]'\ne3\n");
  assert.deepEqual(m.errors, []);
  assert.deepEqual(pairs(m), ['c1>c2', 'c1>e1', 'c1>e2', 'c1>hop1', 'c2>e1', 'c2>e2', 'c2>hop1', 'hop1>e3'].sort());
});
test('explicit controller peers replace default list', () => {
  const m = build("[automationcontroller]\nc1 receptor_peers='[\"h\"]'\nc2\n[execution_nodes]\nh receptor_type=hop receptor_peers='[\"e\"]'\ne\n");
  assert.deepEqual(pairs(m), ['c1>c2', 'c1>h', 'c2>h', 'h>e']);   // c2 has no explicit list: default = untargeted execs = [h]
});
test('INI string receptor_peers is an error', () => {
  const m = build("[automationcontroller]\nc1\n[execution_nodes]\ne1 receptor_peers=['c1']\n");
  assert.ok(m.errors.some(e => /not valid JSON/.test(e.message)));
});
test('validation: types, unknown peer, disconnected, hop leaf, both groups', () => {
  const m = build("[automationcontroller]\nc1 receptor_type=execution\nboth\n[execution_nodes]\nboth\ne1 receptor_peers='[\"ghost\"]'\nhop receptor_type=hop\n");
  const t = m.errors.map(e => e.message).join('\n');
  assert.match(t, /Invalid receptor_type "execution"/); assert.match(t, /ghost/); assert.match(t, /in both/);
});
test('single controller only: local-only', () => assert.equal(build("[automationcontroller]\nc1\n").single, true));
test('matches Python mesh_viz/installer example inventories', () => {
  const dir = '/home/lshirley/Syncthing/Git_Repos/github.com_lennysh/aap-notes/installer/AAP27/containerized/mesh-viz/examples/';
  if (!fs.existsSync(dir)) return;   // optional cross-check, only on the author's machine
  const m = build(fs.readFileSync(dir + 'inventory-mesh-explicit', 'utf8'));
  assert.deepEqual(m.errors, []);
  assert.deepEqual(m.nodes['controller2.example.org'].dials.sort(), ['controller3.example.org', 'exec1.example.org', 'hop1.example.org']);
  assert.deepEqual(m.nodes['exec2.example.org'].dials, ['exec3.example.org']);
});

// Reported by a user: peers set in [group:vars] as '["a","b"]' -> JSON-looking STRING. Verified with the real
// installer peer tasks on ansible-core 2.16 and 2.18 (resolves to lists); on 2.20 it stays a string.
const USER_INV = `[automationcontroller]
controller.lab.example.com
controller2.lab.example.com
[automationcontroller:vars]
receptor_type=control
receptor_peers=[]
[execution_nodes]
exec1.lab.example.com
exec2.lab.example.com
exec3.lab.example.com
hop1.lab.example.com
[local_nodes]
exec1.lab.example.com
[local_nodes:vars]
receptor_peers='["controller.lab.example.com","controller2.lab.example.com"]'
[remote_nodes]
exec2.lab.example.com
exec3.lab.example.com
[remote_nodes:vars]
receptor_peers='["hop1.lab.example.com"]'
[hop_nodes]
hop1.lab.example.com
[hop_nodes:vars]
receptor_type=hop
receptor_peers='["controller.lab.example.com","controller2.lab.example.com"]'
`;
test('group-vars JSON string peers: warning not error, edges match real installer on ansible-core 2.16/2.18', () => {
  const m = build(USER_INV);
  assert.deepEqual(m.errors, []);
  assert.deepEqual(m.warnings, []);   // supported default (2.16): no warning, just an info note
  assert.equal(m.notes.filter(w => /stored as the text/.test(w.message)).length, 4);
  assert.deepEqual(pairs(m), ['controller.lab.example.com>controller2.lab.example.com', 'exec1.lab.example.com>controller.lab.example.com',
    'exec1.lab.example.com>controller2.lab.example.com', 'exec2.lab.example.com>hop1.lab.example.com', 'exec3.lab.example.com>hop1.lab.example.com',
    'hop1.lab.example.com>controller.lab.example.com', 'hop1.lab.example.com>controller2.lab.example.com']);
});
test('non-JSON string (inner quotes stripped) stays an error', () => {
  assert.ok(build("[automationcontroller]\nc1\n[execution_nodes]\ne1 receptor_peers=['c1']\n").errors.some(e => /not valid JSON/.test(e.message)));
});

test('same inventory: fine on 2.14/2.16/2.18, an error on ansible-core 2.19/2.20 (verified with the real installer tasks)', () => {
  ['2.14', '2.16', '2.18'].forEach(c => assert.deepEqual(build(USER_INV, c).errors, [], c));
  ['2.19', '2.20'].forEach(c => { const m = build(USER_INV, c); assert.equal(m.errors.length, 4, c); assert.match(m.errors[0].message, /keeps it a string/); });
});
