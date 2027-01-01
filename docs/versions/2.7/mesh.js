/* Receptor mesh model for AAP 2.7 containerized.
 * Port of installer roles/receptor/tasks/facts.yml (peer computation) and
 * preflight/tasks/receptor.yml (validation). Pure functions; no DOM, no network. */
(function (root) {
  'use strict';
  var CONTROLLER_TYPES = ['control', 'hybrid'], EXEC_TYPES = ['execution', 'hop'], PROTOCOLS = ['tcp', 'udp'];

  function build(ctx) {
    var controllers = ctx.groupHosts('automationcontroller'), execs = ctx.groupHosts('execution_nodes');
    var errors = [], warnings = [], notes = [], nodes = {}, edges = [];
    // Verified by running the installer's peer tasks: ansible-core 2.16 and 2.18 turn a list-looking string back
    // into a list when templating; 2.19 and 2.20 keep it a string (2.14 not runnable here; assumed like 2.16).
    var convertsStrings = ctx.ansibleMinor === null || ctx.ansibleMinor === undefined || ctx.ansibleMinor <= 18;

    controllers.filter(function (h) { return execs.indexOf(h) >= 0; }).forEach(function (h) {
      errors.push({ hosts: [h], vars: [], message: 'Host is in both [automationcontroller] and [execution_nodes]; execution nodes cannot be on a controller node.' });
    });

    [['controller', controllers, CONTROLLER_TYPES, 'hybrid'], ['execution', execs, EXEC_TYPES, 'execution']].forEach(function (spec) {
      spec[1].forEach(function (h) {
        if (nodes[h]) return;
        var type = ctx.get(h, 'receptor_type', spec[3]), proto = ctx.get(h, 'receptor_protocol', 'tcp');
        if (spec[2].indexOf(type) < 0 && !ctx.isTemplated(type)) {
          errors.push({ hosts: [h], vars: ['receptor_type'], message: 'Invalid receptor_type "' + type + '" for a ' + spec[0] + ' node; allowed: ' + spec[2].join(', ') + '.' });
        }
        if (PROTOCOLS.indexOf(proto) < 0 && !ctx.isTemplated(proto)) {
          errors.push({ hosts: [h], vars: ['receptor_protocol'], message: 'Invalid receptor_protocol "' + proto + '"; allowed: tcp, udp.' });
        }
        var peers = ctx.get(h, 'receptor_peers'), plist = null;
        if (typeof peers === 'string' && !ctx.isTemplated(peers)) {
          var parsed = null;
          try { parsed = JSON.parse(peers); } catch (e) { parsed = null; }
          if (Array.isArray(parsed) && parsed.every(function (x) { return typeof x === 'string'; })) {
            // e.g. [group:vars] receptor_peers='["a","b"]': Ansible keeps a JSON-looking STRING. The installer's
            // templating turns it back into a list on ansible-core 2.14-2.18 (verified 2.16 and 2.18), but
            // ansible-core 2.20 leaves it a string and the receptor config template then iterates characters.
            var how = 'receptor_peers is stored as the text ' + peers + ' rather than a list (normal for [group:vars] in INI). ';
            if (convertsStrings) notes.push({ hosts: [h], vars: ['receptor_peers'], message: how + 'This works with ansible-core ' + ctx.ansibleCore + ', which converts list-looking strings when templating. It would break on ansible-core 2.19 or newer; a YAML inventory, host_vars, or a host line (host receptor_peers=\'["a","b"]\') works everywhere.' });
            else errors.push({ hosts: [h], vars: ['receptor_peers'], message: how + 'ansible-core ' + ctx.ansibleCore + ' keeps it a string, so the receptor config template would iterate its characters and the install fails. Use a YAML inventory, host_vars, or a host line such as: host receptor_peers=\'["a","b"]\'.' });
            plist = parsed;
          } else {
            errors.push({ hosts: [h], vars: ['receptor_peers'], message: 'receptor_peers was read as the text "' + peers + '", not a list, and it is not valid JSON. In an INI host line the inner quotes are stripped (receptor_peers=[\'a\'] becomes the text [a]); write receptor_peers=\'["a","b"]\' (single quotes outside, double inside), or use YAML/host_vars. The graph shows the list you probably intended.' });
            plist = peers.replace(/^\[|\]$/g, '').split(/[\s,'"]+/).filter(Boolean);
          }
        } else if (Array.isArray(peers)) plist = peers.slice();
        else if (peers !== undefined && !ctx.isTemplated(peers)) {
          errors.push({ hosts: [h], vars: ['receptor_peers'], message: 'receptor_peers must be a list of inventory hostnames.' });
        }
        nodes[h] = { name: h, group: spec[0], type: type, protocol: proto, port: parseInt(ctx.get(h, 'receptor_port', 27199), 10) || 27199,
                     address: ctx.get(h, 'routable_hostname') || ctx.get(h, 'ansible_host') || h, peersVar: plist, dials: [], dialedBy: [] };
      });
    });

    if (!controllers.length) return { nodes: nodes, edges: edges, errors: errors, warnings: warnings, notes: notes, single: false, controllers: controllers, execs: execs };
    var single = controllers.length === 1 && execs.length === 0;

    function add(src, dst, kind) {
      if (!nodes[dst]) { errors.push({ hosts: [src], vars: ['receptor_peers'], message: 'receptor_peers entry "' + dst + '" is not a host in [automationcontroller] or [execution_nodes]; the installer would fail looking it up.' }); return; }
      if (dst === src) { warnings.push({ hosts: [src], vars: ['receptor_peers'], message: 'Host lists itself as a receptor peer.' }); return; }
      if (!edges.some(function (e) { return e.src === src && e.dst === dst; })) edges.push({ src: src, dst: dst, kind: kind });
    }
    var targeted = [];
    execs.forEach(function (h) { targeted = targeted.concat(nodes[h].peersVar || []); });
    controllers.forEach(function (c, i) {
      var explicit = nodes[c].peersVar;
      (explicit !== null ? explicit : execs.filter(function (e) { return targeted.indexOf(e) < 0; })).forEach(function (p) {
        add(c, p, explicit !== null ? 'controller to node (explicit)' : 'controller to node');
      });
      controllers.slice(i + 1).forEach(function (o) { add(c, o, 'controller mesh'); });
    });
    execs.forEach(function (h) { (nodes[h].peersVar || []).forEach(function (p) { add(h, p, 'node to peer'); }); });

    var adj = {};
    Object.keys(nodes).forEach(function (h) { adj[h] = {}; });
    edges.forEach(function (e) {
      nodes[e.src].dials.push(e.dst); nodes[e.dst].dialedBy.push(e.src);
      adj[e.src][e.dst] = adj[e.dst][e.src] = true;
    });
    var seen = {}, stack = [controllers[0]];
    while (stack.length) { var x = stack.pop(); if (seen[x]) continue; seen[x] = true; Object.keys(adj[x]).forEach(function (y) { stack.push(y); }); }
    Object.keys(nodes).forEach(function (h) {
      if (seen[h]) return;
      (nodes[h].group === 'execution' || h !== controllers[0] ? errors : warnings).push({ hosts: [h], vars: ['receptor_peers'],
        message: (nodes[h].group === 'controller' ? 'Controller is partitioned from ' : 'Not connected to the mesh: no peering path to ') + controllers[0] + '; jobs can never reach this node.' });
    });
    Object.keys(nodes).forEach(function (h) {
      var deg = Object.keys(adj[h]).length;
      if (nodes[h].type === 'hop' && deg < 2) warnings.push({ hosts: [h], vars: ['receptor_type', 'receptor_peers'],
        message: 'Hop node has ' + deg + ' connection(s); a hop should relay between at least two nodes. To put a node behind a hop, set receptor_peers on the HOP (hop dials the node), not on the node.' });
    });
    return { nodes: nodes, edges: edges, errors: errors, warnings: warnings, notes: notes, single: single, controllers: controllers, execs: execs };
  }

  var api = { build: build };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.AIA = root.AIA || {}; root.AIA._last = api; }
})(typeof self !== 'undefined' ? self : this);
