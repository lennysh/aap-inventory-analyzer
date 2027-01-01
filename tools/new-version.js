#!/usr/bin/env node
// Scaffold a new version pack by copying an existing one:  node tools/new-version.js 2.8 --from 2.7
// Then follow the checklist it prints (and README "Adding a new AAP version").
const fs = require('fs'), path = require('path');
const id = process.argv[2], from = process.argv[process.argv.indexOf('--from') + 1];
if (!/^\d+\.\d+$/.test(id || '') || !from || process.argv.indexOf('--from') < 0) { console.error('usage: new-version.js <id e.g. 2.8> --from <existing id>'); process.exit(2); }
const root = path.join(__dirname, '..'), src = path.join(root, 'docs', 'versions', from), dst = path.join(root, 'docs', 'versions', id);
if (!fs.existsSync(src)) { console.error('no such version: ' + from); process.exit(1); }
if (fs.existsSync(dst)) { console.error('already exists: ' + dst); process.exit(1); }
fs.cpSync(src, dst, { recursive: true });
let v = fs.readFileSync(path.join(dst, 'version.js'), 'utf8').replace(new RegExp("id: '" + from.replace('.', '\\.') + "'"), "id: '" + id + "'").replace(new RegExp('AAP ' + from.replace('.', '\\.') + ' '), 'AAP ' + id + ' ');
fs.writeFileSync(path.join(dst, 'version.js'), v);
const tdir = path.join(root, 'test', from), ndir = path.join(root, 'test', id);
if (fs.existsSync(tdir)) { fs.cpSync(tdir, ndir, { recursive: true });
  for (const f of fs.readdirSync(ndir).filter(f => f.endsWith('.js'))) { const p = path.join(ndir, f); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').split("'" + from + "'").join("'" + id + "'").split('/' + from + '/').join('/' + id + '/')); } }
const mf = path.join(root, 'docs', 'versions', 'manifest.js');
fs.writeFileSync(mf, fs.readFileSync(mf, 'utf8').replace("var ids = [", "var ids = ['" + id + "', "));
console.log(`Created docs/versions/${id}/ (copy of ${from}), test/${id}/, and listed ${id} first in docs/versions/manifest.js.
Next:
  1. node tools/gen-varcatalog.js <${id} installer>/README.md docs/versions/${id}/varcatalog.js "${id} containerized" tools/extras/${id}.txt (optional)
  2. diff <${from} installer>/roles/preflight/tasks <${id} installer>/roles/preflight/tasks  -> edit docs/versions/${id}/rules/*.js (add/remove/change rules; keep ids stable for unchanged rules)
  3. diff roles/receptor (facts.yml, templates) and preflight/receptor.yml -> edit docs/versions/${id}/mesh.js
  4. update examples.js and coreGroups in version.js; update test/${id}/*.test.js expectations
  5. npm test`);
