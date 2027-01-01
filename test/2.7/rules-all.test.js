const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const P = require('../../docs/js/parser.js'), I = require('../../docs/js/inventory.js'), A = require('../../docs/js/analyzer.js');
const V = require('../helpers/version')('2.7'), create = m => I.create(m, V);

const dir = path.join(__dirname, '..', '..', 'docs', 'versions', '2.7', 'rules');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js') && !f.startsWith('_')).sort();
const all = [];
files.forEach(f => require(path.join(dir, f)).forEach(r => all.push({ file: f, rule: r })));

test('rules-all: every rules file exports an array', () => {
  files.forEach(f => assert.ok(Array.isArray(require(path.join(dir, f))), f));
  assert.ok(files.length >= 11, 'expected the component rule files, found ' + files.join(', '));
});
test('rules-all: rule ids are unique across all files', () => {
  const seen = {};
  all.forEach(({ file, rule }) => { assert.ok(!seen[rule.id], rule.id + ' in ' + file + ' duplicates ' + seen[rule.id]); seen[rule.id] = file; });
});
test('rules-all: every rule has the required fields', () => {
  all.forEach(({ file, rule: r }) => {
    const where = r.id + ' (' + file + ')';
    assert.match(r.id, /^[A-Z]+-\d{3}$/, where + ' id format');
    assert.ok(['error', 'warning', 'info'].includes(r.severity), where + ' severity');
    assert.ok(['missing', 'invalid', 'topology', 'advice'].includes(r.kind), where + ' kind');
    assert.ok(typeof r.component === 'string' && r.component, where + ' component');
    assert.ok(typeof r.title === 'string' && r.title, where + ' title');
    assert.ok(typeof r.source === 'string' && r.source, where + ' source');
    assert.ok(Array.isArray(r.requires), where + ' requires');
    assert.equal(typeof r.check, 'function', where + ' check');
  });
});
test('rules-all: rules files contain no network or eval primitives', () => {
  files.forEach(f => {
    const s = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.ok(!/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|eval|importScripts)\b|new Function|https?:\/\/(?!\*)/.test(s.replace(/'[^'\n]*https?:\/\/[^'\n]*'|"[^"\n]*https?:\/\/[^"\n]*"|\/\^https\?:[^\n]*|\/\*[\s\S]*?\*\//g, '')), f + ' must stay offline');
  });
});
function run(text, partial) {
  const m = P.parseIni(text);
  assert.deepEqual(m.errors, []);
  return A.run(create(m), all.map(x => x.rule), { partial: !!partial });
}
test('rules-all: known-good enterprise inventory yields zero errors from all rule files', () => {
  const text = fs.readFileSync(path.join(__dirname, 'good-enterprise.ini'), 'utf8');
  const f = run(text).findings.filter(x => x.severity === 'error');
  assert.deepEqual(f.map(x => x.id + ': ' + x.message), []);
});
test('rules-all: every rule survives an empty inventory and a hostile one without internal errors', () => {
  ['', '[automationcontroller]\nc1\n[all:vars]\nx={{ y }}\ncontroller_admin_password=$ANSIBLE_VAULT;1.1;AES256\n'].forEach(t => {
    const r = run(t, true);
    r.findings.forEach(f => assert.ok(!/Internal error/.test(f.message), f.id + ': ' + f.message));
  });
});
test('rules-all: a broken enterprise inventory is reported', () => {
  const text = fs.readFileSync(path.join(__dirname, 'good-enterprise.ini'), 'utf8')
    .replace('controller_admin_password=changeme\n', '').replace('[redis]\ngateway1.example.org\n', '[redis]\n');
  const ids = run(text).findings.map(x => x.id);
  assert.ok(ids.includes('CTRL-001'));
  assert.ok(ids.includes('REDIS-002'));
});
test('rules-all: secrets never appear in messages', () => {
  const text = fs.readFileSync(path.join(__dirname, 'good-enterprise.ini'), 'utf8')
    .replace('gateway_admin_password=changeme', 'gateway_admin_password=Sup3rS3cretValue').replace('hub_pg_sslmode', 'x')
    + '\n[automationhub:vars]\nhub_pg_cert_auth=True\n';
  run(text).findings.forEach(f => assert.ok(!f.message.includes('Sup3rS3cretValue')));
});
