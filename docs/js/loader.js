/* Loads version packs (docs/versions/<id>/) with plain <script> tags, one after another, so it works
 * under the strict CSP and from file://. Each version file leaves its export in AIA._last; the loader
 * files it under the version object. No fetch/XHR/dynamic code. */
(function () {
  'use strict';
  var A = window.AIA = window.AIA || {}, versions = A.versions = {}, ready = [], done = false, errors = [];

  function load(src, cb) {
    var s = document.createElement('script');
    s.src = src; s.async = false;
    s.onload = function () { cb(null); };
    s.onerror = function () { cb(new Error('could not load ' + src)); };
    document.head.appendChild(s);
  }
  function seq(items, step, cb) {
    var i = 0;
    (function next(err) {
      if (err) errors.push(err.message);
      if (i >= items.length) return cb();
      step(items[i++], next);
    })();
  }
  function loadVersion(id, cb) {
    var base = 'versions/' + id + '/';
    A.versionDefs = [];
    load(base + 'version.js', function (err) {
      var def = A.versionDefs[0];
      if (err || !def) { errors.push('version ' + id + ' failed to load'); return cb(); }
      var v = { id: def.id, installer: def.installer, label: def.label, coreGroups: def.coreGroups, ansibleCore: def.ansibleCore, rules: [] };
      var jobs = [];
      Object.keys(def.files).forEach(function (k) { [].concat(def.files[k]).forEach(function (f) { jobs.push([k, f]); }); });
      seq(jobs, function (job, next) {
        A._last = undefined;
        load(base + job[1], function (e) {
          if (!e) { if (job[0] === 'rules') v.rules = v.rules.concat(A._last || []); else v[job[0]] = A._last; }
          next(e);
        });
      }, function () { versions[id] = v; cb(); });
    });
  }
  A.whenReady = function (fn) { if (done) fn(errors); else ready.push(fn); };
  seq(A.versionIds || [], loadVersion, function () { done = true; ready.forEach(function (f) { f(errors); }); });
})();
