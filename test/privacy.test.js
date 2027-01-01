// Static guarantees behind the "nothing leaves your browser" promise.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const DOCS = path.join(__dirname, '..', 'docs');
function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]); }
const files = walk(DOCS).filter(f => /\.(js|html|css)$/.test(f));
const ours = files.filter(f => !f.includes(path.sep + 'vendor' + path.sep));
const read = f => fs.readFileSync(f, 'utf8');

test('index.html carries a CSP that blocks all network access', () => {
  const html = read(path.join(DOCS, 'index.html'));
  const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  assert.match(csp, /default-src 'none'/); assert.match(csp, /connect-src 'none'/);
  assert.match(csp, /script-src 'self'(?!\s+'unsafe)/); assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval|https?:|\*/);
  assert.match(csp, /form-action 'none'/);
});
test('no network / storage / dynamic-code APIs in our code', () => {
  const bad = /\b(fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts|indexedDB|localStorage|sessionStorage|document\.cookie|navigator\.serviceWorker|new Worker|eval\s*\(|new Function|\.innerHTML\s*\+?=(?!\s*A\.render\.svg))/;
  ours.forEach(f => { const m = bad.exec(read(f)); assert.ok(!m, `${path.relative(DOCS, f)} uses ${m && m[0]}`); });
});
test('vendored libraries contain no network/dynamic-code APIs', () => {
  files.filter(f => f.includes(path.sep + 'vendor' + path.sep) && f.endsWith('.js')).forEach(f => {
    const m = /(fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts|eval\s*\(|new Function)/.exec(read(f));
    assert.ok(!m, `${path.basename(f)} uses ${m && m[0]}`);
  });
});
test('no absolute URLs outside comments/namespace strings; every asset is local', () => {
  ours.forEach(f => {
    const src = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/<!--[\s\S]*?-->/g, '');
    const urls = (src.match(/https?:\/\/[^\s"'<>)]+/g) || []).filter(u => u !== 'http://www.w3.org/2000/svg');
    assert.deepEqual(urls, [], `${path.relative(DOCS, f)} references ${urls}`);
  });
  const html = read(path.join(DOCS, 'index.html'));
  (html.match(/(?:src|href)="[^"]+"/g) || []).forEach(a => assert.doesNotMatch(a, /="(?:[a-z]+:)?\/\//, a));
});
test('inline scripts/styles are absent (CSP would block them and they hide behavior)', () => {
  const html = read(path.join(DOCS, 'index.html'));
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>\s*\S/); assert.doesNotMatch(html, /<style[\s>]/); assert.doesNotMatch(html, /\sstyle="/); assert.doesNotMatch(html, /\son[a-z]+="/);
});
