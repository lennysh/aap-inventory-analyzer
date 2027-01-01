/* SVG + Mermaid renderers for the Receptor mesh. Pure string builders; every inventory-derived
 * string goes through esc(). No DOM access, no network. */
(function (root) {
  'use strict';
  var COLORS = { control: ['#fde2e2', '#c9190b'], hybrid: ['#fde2e2', '#c9190b'], execution: ['#e6f1fa', '#0066cc'], hop: ['#fff4d6', '#b98412'], lost: ['#eeeeee', '#6a6e73'] };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clip(s, n) { return s.length > n ? s.slice(0, n - 1) + '\u2026' : s; }

  function layout(mesh) {
    var names = Object.keys(mesh.nodes), adj = {}, layer = {};
    names.forEach(function (h) { adj[h] = []; });
    mesh.edges.forEach(function (e) { adj[e.src].push(e.dst); adj[e.dst].push(e.src); });
    var q = mesh.controllers.slice();
    q.forEach(function (c) { layer[c] = 0; });
    while (q.length) { var x = q.shift(); adj[x].forEach(function (y) { if (layer[y] === undefined) { layer[y] = layer[x] + 1; q.push(y); } }); }
    var max = 0; names.forEach(function (h) { if (layer[h] !== undefined) max = Math.max(max, layer[h]); });
    var lostLayer = max + 1, hasLost = false;
    names.forEach(function (h) { if (layer[h] === undefined) { layer[h] = lostLayer; hasLost = true; } });
    var cols = [];
    names.forEach(function (h) { (cols[layer[h]] = cols[layer[h]] || []).push(h); });
    return { cols: cols, layer: layer, hasLost: hasLost };
  }

  function svg(mesh, opts) {
    var names = Object.keys(mesh.nodes);
    if (!names.length) return '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="60"><text x="10" y="35" font-family="sans-serif" font-size="14" fill="#6a6e73">No controller or execution nodes found.</text></svg>';
    var L = layout(mesh), W = 210, H = 50, GX = 150, GY = 24, PAD = 30, pos = {};
    var tallest = Math.max.apply(null, L.cols.filter(Boolean).map(function (c) { return c.length; }));
    var height = PAD * 2 + tallest * (H + GY) - GY + 20, width = PAD * 2 + L.cols.length * (W + GX) - GX + 30;
    L.cols.forEach(function (col, ci) {
      if (!col) return;
      var off = (tallest - col.length) * (H + GY) / 2;
      col.forEach(function (h, ri) { pos[h] = { x: PAD + 30 + ci * (W + GX), y: PAD + 10 + off + ri * (H + GY) }; });
    });
    var out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '" width="' + width + '" height="' + height + '" font-family="Helvetica, Arial, sans-serif">',
      '<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#4d4d4d"/></marker></defs>'];
    mesh.edges.forEach(function (e) {
      var a = pos[e.src], b = pos[e.dst], n = mesh.nodes[e.dst], label = esc(n.protocol + ':' + n.port), thick = e.kind === 'controller mesh';
      var d, lx, ly;
      if (L.layer[e.src] === L.layer[e.dst]) {            // same column: arc on the left side
        var x = a.x, y1 = a.y + H / 2, y2 = b.y + H / 2, bow = 36 + Math.abs(y2 - y1) * 0.12;
        d = 'M' + x + ' ' + y1 + ' C' + (x - bow) + ' ' + y1 + ' ' + (x - bow) + ' ' + y2 + ' ' + x + ' ' + y2; lx = x - bow * 0.75; ly = (y1 + y2) / 2;
      } else {
        var fwd = L.layer[e.dst] > L.layer[e.src], x1 = fwd ? a.x + W : a.x, x2 = fwd ? b.x : b.x + W, y1b = a.y + H / 2, y2b = b.y + H / 2, mx = (x1 + x2) / 2;
        d = 'M' + x1 + ' ' + y1b + ' C' + mx + ' ' + y1b + ' ' + mx + ' ' + y2b + ' ' + x2 + ' ' + y2b; lx = mx; ly = (y1b + y2b) / 2 - 5;
      }
      out.push('<path d="' + d + '" fill="none" stroke="#4d4d4d" stroke-width="' + (thick ? 2.6 : 1.3) + '" marker-end="url(#ar)"><title>' + esc(e.src + ' dials ' + e.dst + ' (' + e.kind + ')') + '</title></path>');
      out.push('<text x="' + lx + '" y="' + ly + '" text-anchor="middle" font-size="10" fill="#4d4d4d" stroke="#fff" stroke-width="3" paint-order="stroke">' + label + '</text>');
    });
    names.forEach(function (h) {
      var n = mesh.nodes[h], p = pos[h], lost = L.layer[h] === L.cols.length - 1 && L.hasLost;
      var c = COLORS[lost ? 'lost' : n.type] || COLORS.execution;
      var shape = n.type === 'hop'
        ? '<polygon points="' + [p.x + 18, p.y, p.x + W - 18, p.y, p.x + W, p.y + H / 2, p.x + W - 18, p.y + H, p.x + 18, p.y + H, p.x, p.y + H / 2].join(' ') + '" fill="' + c[0] + '" stroke="' + c[1] + '" stroke-width="1.6"/>'
        : '<rect x="' + p.x + '" y="' + p.y + '" width="' + W + '" height="' + H + '" rx="' + (n.group === 'controller' ? 4 : 14) + '" fill="' + c[0] + '" stroke="' + c[1] + '" stroke-width="' + (n.group === 'controller' ? 2.2 : 1.6) + '"' + (lost ? ' stroke-dasharray="5 4"' : '') + '/>';
      out.push('<g><title>' + esc(h + (n.address !== h ? ' (' + n.address + ')' : '') + ' - ' + n.type + ', listens ' + n.protocol + ':' + n.port) + '</title>' + shape +
        '<text x="' + (p.x + W / 2) + '" y="' + (p.y + 21) + '" text-anchor="middle" font-size="12" font-weight="bold" fill="#151515">' + esc(clip(h, 30)) + '</text>' +
        '<text x="' + (p.x + W / 2) + '" y="' + (p.y + 37) + '" text-anchor="middle" font-size="11" fill="#4d4d4d">' + esc(n.type + (lost ? ' - NOT CONNECTED' : '')) + '</text></g>');
    });
    out.push('</svg>');
    return out.join('');
  }

  function mermaid(mesh) {
    var names = Object.keys(mesh.nodes), id = {}, lines = ['flowchart LR'];
    names.forEach(function (h, i) { id[h] = 'n' + i; });
    function q(s) { return String(s).replace(/"/g, '#quot;').replace(/[<>]/g, ''); }
    names.forEach(function (h) {
      var n = mesh.nodes[h], o = n.type === 'hop' ? '{{"' : n.group === 'controller' ? '[["' : '["', c = n.type === 'hop' ? '"}}' : n.group === 'controller' ? '"]]' : '"]';
      lines.push('  ' + id[h] + o + q(h) + '<br/>' + q(n.type) + c);
    });
    mesh.edges.forEach(function (e) { var n = mesh.nodes[e.dst]; lines.push('  ' + id[e.src] + (e.kind === 'controller mesh' ? ' ==>|' : ' -->|') + n.protocol + ':' + n.port + '| ' + id[e.dst]); });
    lines.push('  %% arrow = who DIALS whom; thick = controller full mesh');
    return lines.join('\n');
  }

  function dot(mesh) {
    var out = ['digraph receptor_mesh {', '  rankdir=LR;', '  node [style=filled];'];
    function q(s) { return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"'; }
    Object.keys(mesh.nodes).forEach(function (h) {
      var n = mesh.nodes[h], c = COLORS[n.type] || COLORS.execution;
      out.push('  ' + q(h) + ' [shape=' + (n.type === 'hop' ? 'diamond' : n.group === 'controller' ? 'box' : 'ellipse') + ', fillcolor=' + q(c[0]) + ', label=' + q(h + '\n' + n.type) + '];');
    });
    mesh.edges.forEach(function (e) { var n = mesh.nodes[e.dst]; out.push('  ' + q(e.src) + ' -> ' + q(e.dst) + ' [label=' + q(n.protocol + ':' + n.port) + (e.kind === 'controller mesh' ? ', penwidth=2.5' : '') + '];'); });
    out.push('}');
    return out.join('\n');
  }

  var api = { svg: svg, mermaid: mermaid, dot: dot, esc: esc, layout: layout };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.AIA = root.AIA || {}; root.AIA.render = api; }
})(typeof self !== 'undefined' ? self : this);
