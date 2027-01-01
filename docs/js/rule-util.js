/* Helpers shared by rule files. Pure functions; no DOM, no network.
 * A finding is { message, hosts?:[host], vars?:[varName], line? }.  The engine adds id/severity/component/source. */
(function (root) {
  'use strict';
  var U = {};

  // Hosts of a group (flattened). [] if the group is absent.
  U.hosts = function (ctx, group) { return ctx.groupHosts(group); };

  // A value we cannot judge statically: Jinja templated or vault-encrypted.
  U.opaque = function (ctx, v) { return ctx.isTemplated(v) || ctx.isVault(v); };

  // Run fn(host, vars) for every host of the groups (deduped). Findings are concatenated.
  U.eachHost = function (ctx, groups, fn) {
    var seen = {}, out = [];
    [].concat(groups).forEach(function (g) {
      ctx.groupHosts(g).forEach(function (h) {
        if (seen[h]) return; seen[h] = true;
        var r = fn(h, ctx.vars(h)); if (r) out = out.concat(r);
      });
    });
    return out;
  };

  // Group hosts by the *value* of vars so a problem shared by many hosts is one finding.
  // Given findings [{message, hosts:[h], vars:[v]}] merge identical message+vars.
  U.merge = function (findings) {
    var by = {}, order = [];
    findings.forEach(function (f) {
      var k = f.message + '|' + (f.vars || []).join(',');
      if (!by[k]) { by[k] = { message: f.message, hosts: [], vars: f.vars, line: f.line }; order.push(k); }
      (f.hosts || []).forEach(function (h) { if (by[k].hosts.indexOf(h) < 0) by[k].hosts.push(h); });
    });
    return order.map(function (k) { return by[k]; });
  };

  // Vars that must be defined (and non-empty string) on each host of `groups`.
  // Skips nothing for templated values (they count as defined).
  U.requireVars = function (ctx, groups, names, msgFn) {
    var out = [];
    U.eachHost(ctx, groups, function (h) {
      names.forEach(function (n) {
        var v = ctx.get(h, n);
        if (v === undefined || v === null || v === '') {
          out.push({ hosts: [h], vars: [n], message: msgFn ? msgFn(n) : 'Required variable "' + n + '" is not set' });
        }
      });
    });
    return U.merge(out);
  };

  U.oneOf = function (ctx, groups, name, allowed, msgFn) {
    var out = [];
    U.eachHost(ctx, groups, function (h) {
      var v = ctx.get(h, name);
      if (v === undefined || U.opaque(ctx, v)) return;
      if (allowed.indexOf(v) < 0) out.push({ hosts: [h], vars: [name], message: msgFn ? msgFn(v) : '"' + name + '" is ' + JSON.stringify(v) + '; allowed: ' + allowed.join(', ') });
    });
    return U.merge(out);
  };

  U.isBoolLike = function (v) { return typeof v === 'boolean' || (typeof v === 'string' && /^(true|false|yes|no|on|off|1|0)$/i.test(v)); };

  // ======================================================================
  // Preflight helpers (used by the per-component rule files).
  // The installer's *variable* preflight (core/database/redis/controller/hub/eda/
  // lightspeed/metrics/gateway .yml) runs in a play with `hosts: localhost`, so it only
  // sees variables from [all:vars] (or a host named localhost), never per-group/host vars.
  // The per-node checks (nodes.yml / tls.yml) run per host and see the full host vars.
  // ======================================================================
  U.isStr = function (v) { return typeof v === 'string'; };

  // Variables visible to the localhost preflight play.
  U.scope = function (ctx) {
    var m = ctx.model, v = {}, k;
    if (m.hosts && m.hosts.localhost) { var lv = ctx.vars('localhost'); for (k in lv) v[k] = lv[k]; }
    else { var av = (m.groups.all && m.groups.all.vars) || {}; for (k in av) v[k] = av[k].value; }
    return {
      vars: v,
      has: function (n) { return Object.prototype.hasOwnProperty.call(v, n); },
      get: function (n) { return v[n]; }
    };
  };

  // Status of Jinja `x is defined and x | length`: 'undefined' | 'empty' | 'nolen' (number/bool/None: |length raises) | 'ok'
  U.fill = function (ctx, v) {
    if (v === undefined) return 'undefined';
    if (U.opaque(ctx, v)) return 'ok';
    if (typeof v === 'string' || Array.isArray(v)) return v.length ? 'ok' : 'empty';
    if (v && typeof v === 'object') return Object.keys(v).length ? 'ok' : 'empty';
    return 'nolen';
  };

  // `x | default(dflt) | bool`; null when the value is templated/vault (cannot be judged).
  U.flag = function (ctx, v, dflt) {
    if (v === undefined) return !!dflt;
    if (U.opaque(ctx, v)) return null;
    return ctx.truthy(v);
  };

  U.noDb = function (ctx) { return ctx.groupHosts('database').length === 0; };

  // hosts on which a variable is defined (through any group or host line)
  U.definedOn = function (ctx, name) { return ctx.allHosts().filter(function (h) { return ctx.isDefined(h, name); }); };

  // Finding for a "must be set and not empty" failure. st comes from U.fill().
  U.reqFinding = function (ctx, name, st, tail) {
    tail = tail ? ' ' + tail : '';
    if (st === 'undefined') {
      var els = U.definedOn(ctx, name);
      if (els.length) return { kind: 'invalid', vars: [name], hosts: els,
        message: name + ' must be set and not empty, but it is only defined on some groups/hosts. The installer runs this variable check on the local control host, which only sees variables from [all:vars] (or extra vars passed with -e). Move it to [all:vars].' + tail };
      return { kind: 'missing', vars: [name], message: name + ' must be set and not empty' + tail };
    }
    if (st === 'empty') return { kind: 'invalid', vars: [name], message: name + ' is set but empty; it must be set and not empty' + tail };
    return { kind: 'invalid', vars: [name], message: name + ' was read as a number, boolean or None instead of text, and the installer\'s "| length" check fails on such values. Put the value in quotes (for example ' + name + '=\'value\' in [all:vars]).' + tail };
  };

  function src(o) { return 'preflight/' + o.file + ': ' + o.task; }

  // Rule: every name in o.names must be defined and non-empty when o.when(ctx, scope) is true.
  U.requiredRule = function (o) {
    return { id: o.id, component: o.component, severity: o.severity || 'error', kind: 'missing', title: o.title, source: src(o), requires: o.requires || [],
      check: function (ctx) {
        var g = U.scope(ctx), out = [];
        if (o.when && !o.when(ctx, g)) return [];
        o.names.forEach(function (n) { var st = U.fill(ctx, g.get(n)); if (st !== 'ok') out.push(U.reqFinding(ctx, n, st, o.tail)); });
        return out;
      } };
  };

  // Rule: if o.name is defined (and o.when passes) its value must be one of o.allowed.
  U.enumRule = function (o) {
    return { id: o.id, component: o.component, severity: o.severity || 'error', kind: 'invalid', title: o.title, source: src(o), requires: o.requires || [],
      check: function (ctx) {
        var g = U.scope(ctx);
        if (!g.has(o.name) || (o.when && !o.when(ctx, g))) return [];
        var v = g.get(o.name);
        if (U.opaque(ctx, v) || o.allowed.indexOf(v) >= 0) return [];
        var shown = ctx.isSecretName(o.name) ? '' : ' (' + JSON.stringify(v) + ')';
        return [{ vars: [o.name], message: (o.msg || ('Invalid ' + o.name + ' value')) + shown + '. Allowed values: ' + o.allowed.join(', ') + '.' }];
      } };
  };

  // Rule: generic predicate over the localhost scope. o.test(ctx, g) returns [] or [{message, vars, kind?, hosts?}].
  U.scopeRule = function (o) {
    return { id: o.id, component: o.component, severity: o.severity || 'error', kind: o.kind || 'invalid', title: o.title, source: src(o), requires: o.requires || [],
      check: function (ctx) { return o.test(ctx, U.scope(ctx)) || []; } };
  };

  var SSL_MODES = ['disable', 'allow', 'prefer', 'require', 'verify-ca', 'verify-full'];
  U.SSL_MODES = SSL_MODES;

  // The family of external-database checks every component repeats:
  //   sslmode enum, host required, password required (unless cert auth), cert auth needs external DB,
  //   cert auth needs cert/key/custom_ca_cert, cert auth needs sslmode verify-ca|verify-full.
  // o: {comp, requires, file, vp ('controller_pg'), label, ids:{ssl,host,pass,ext,files,verify}, when, hostWhen, passWhen, sslLabel}
  U.pgFamily = function (o) {
    var P = o.vp, certVar = P + '_cert_auth', R = o.requires || [];
    function inc(ctx, g) { return !o.when || o.when(ctx, g); }
    function certOn(ctx, g) { return g.has(certVar) && U.flag(ctx, g.get(certVar), false) === true; }
    function base(id, title, task, kind) { return { id: id, component: o.comp, severity: 'error', kind: kind, title: title, source: 'preflight/' + o.file + ': ' + task, requires: R }; }
    var rules = [];
    var r = base(o.ids.ssl, o.label + ' PostgreSQL sslmode is valid', 'Ensure ' + o.sslLabel + ' postgresql sslmode is a valid choice', 'invalid');
    r.check = function (ctx) {
      var g = U.scope(ctx);
      if (!inc(ctx, g) || !g.has(P + '_sslmode')) return [];
      var v = g.get(P + '_sslmode');
      if (U.opaque(ctx, v) || SSL_MODES.indexOf(v) >= 0) return [];
      return [{ vars: [P + '_sslmode'], message: 'Invalid ' + o.sslLabel + ' postgresql sslmode value (' + JSON.stringify(v) + '). Only disable, allow, prefer, require, verify-ca and verify-full values are allowed.' }];
    };
    rules.push(r);
    rules.push(U.requiredRule({ id: o.ids.host, component: o.comp, requires: R, file: o.file, title: o.label + ' PostgreSQL host is set', task: 'Ensure ' + o.sslLabel + ' postgresql host is provided', names: [P + '_host'],
      when: function (ctx, g) { return inc(ctx, g) && (!o.hostWhen || o.hostWhen(ctx, g)); },
      tail: '(there is no default; point it at the [database] host or your external PostgreSQL server).' }));
    rules.push(U.requiredRule({ id: o.ids.pass, component: o.comp, requires: R, file: o.file, title: o.label + ' PostgreSQL password is set', task: 'Ensure ' + o.sslLabel + ' postgresql password is provided', names: [P + '_password'],
      when: function (ctx, g) {
        if (!inc(ctx, g) || (o.passWhen && !o.passWhen(ctx, g))) return false;
        var f = U.flag(ctx, g.get(certVar), false); return f === false;
      }, tail: 'unless ' + certVar + ' is true.' }));
    var e = base(o.ids.ext, o.label + ' PostgreSQL certificate authentication needs an external database', 'Ensure using an external database', 'topology');
    e.check = function (ctx) {
      var g = U.scope(ctx);
      if (!inc(ctx, g) || !certOn(ctx, g) || U.noDb(ctx)) return [];
      return [{ vars: [certVar], hosts: ctx.groupHosts('database'), message: certVar + ' is true but an inventory [database] group is present. Only external database topology supports postgresql TLS authentication; remove the [database] group or set ' + certVar + '=false.' }];
    };
    rules.push(e);
    var f = base(o.ids.files, o.label + ' PostgreSQL certificate authentication needs certificate, key and CA', 'Ensure ' + o.sslLabel + ' TLS certificate/key are provided', 'missing');
    f.check = function (ctx) {
      var g = U.scope(ctx), out = [];
      if (!inc(ctx, g) || !certOn(ctx, g)) return [];
      [P + '_tls_cert', P + '_tls_key', 'custom_ca_cert'].forEach(function (n) {
        var st = U.fill(ctx, g.get(n)); if (st !== 'ok') out.push(U.reqFinding(ctx, n, st, 'when ' + certVar + ' is true (' + P + '_tls_cert, ' + P + '_tls_key and custom_ca_cert are all required).'));
      });
      return out;
    };
    rules.push(f);
    var v = base(o.ids.verify, o.label + ' PostgreSQL certificate authentication needs sslmode verify-ca or verify-full', 'Ensure ' + o.sslLabel + ' TLS certificate/key are provided with postgresql authentication enabled', 'invalid');
    v.check = function (ctx) {
      var g = U.scope(ctx);
      if (!inc(ctx, g) || !certOn(ctx, g)) return [];
      var sv = g.get(P + '_sslmode');
      if (sv !== undefined && U.opaque(ctx, sv)) return [];
      if (sv === 'verify-ca' || sv === 'verify-full') return [];
      return [{ kind: sv === undefined ? 'missing' : 'invalid', vars: [P + '_sslmode', certVar], message: P + '_sslmode must be set and using either verify-ca or verify-full value when ' + certVar + ' is true' + (sv === undefined ? '.' : ' (currently ' + JSON.stringify(sv) + ').') }];
    };
    rules.push(v);
    return rules;
  };

  // ee_extra_images / de_extra_images: list of {name, image}, both non-empty (only checked when defined and non-empty).
  U.imageListFindings = function (ctx, g, varName) {
    if (!g.has(varName)) return [];
    var v = g.get(varName);
    if (U.opaque(ctx, v)) return [];
    if (!Array.isArray(v)) {
      var n = U.isStr(v) || (v && typeof v === 'object') ? Object.keys(v).length : 0;
      return n ? [{ vars: [varName], message: 'Items in ' + varName + ' need to have both name and image keys defined and not empty. ' + varName + ' must be a list of {name, image} dictionaries (pass it with -e @vars.yml or as a Python literal list).' }] : [];
    }
    var bad = v.filter(function (it) { return !it || typeof it !== 'object' || !U.isStr(it.name) || !it.name.length || !U.isStr(it.image) || !it.image.length; });
    return bad.length ? [{ vars: [varName], message: 'Items in ' + varName + ' need to have both name and image keys defined and not empty (' + bad.length + ' of ' + v.length + ' item(s) do not).' }] : [];
  };

  // Rule: o.name, when defined, must be a non-empty http(s):// URL.
  U.urlRule = function (o) {
    return U.scopeRule({ id: o.id, component: o.component, severity: 'error', kind: 'invalid', title: o.name + ' is an http(s) URL', file: o.file, task: o.task, requires: o.requires,
      test: function (ctx, g) {
        if (!g.has(o.name) || (o.when && !o.when(ctx, g))) return [];
        var v = g.get(o.name);
        if (U.opaque(ctx, v) || (U.isStr(v) && /^https?:\/\/.*/.test(v))) return [];
        return [{ vars: [o.name], message: o.name + ' must start with http:// or https:// prefix.' }];
      } });
  };

  var api = U;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.AIA = root.AIA || {}; root.AIA.util = api; }
})(typeof self !== 'undefined' ? self : this);
