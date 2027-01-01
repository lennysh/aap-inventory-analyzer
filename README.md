# AAP inventory analyzer

[![ci](https://github.com/lennysh/aap-inventory-analyzer/actions/workflows/ci.yml/badge.svg)](https://github.com/lennysh/aap-inventory-analyzer/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/live%20demo-GitHub%20Pages-blue)](https://lennysh.github.io/aap-inventory-analyzer/)
![AAP 2.7 containerized](https://img.shields.io/badge/AAP-2.7%20containerized-ee0000)
![Runs in your browser](https://img.shields.io/badge/privacy-runs%20in%20browser-brightgreen)
![Node >= 20](https://img.shields.io/badge/node-%3E%3D20-339933)

**Try it: <https://lennysh.github.io/aap-inventory-analyzer/>** (nothing is uploaded; see [Privacy](#privacy-everything-runs-in-your-browser)).

A static web page that checks an **Ansible Automation Platform containerized installer inventory** (complete or partial) for mistakes and draws the **Receptor mesh**, before you run `install.yml`. Currently supports **AAP 2.7 containerized**; the design makes adding other versions a matter of adding a folder (see below).

## Privacy: everything runs in your browser

Inventories often contain passwords and hostnames, so the page is built so that nothing can leave the tab:

- No backend, no upload, no analytics, no fonts/CDN/scripts from elsewhere. The only third-party code is a vendored copy of [js-yaml](https://github.com/nodeca/js-yaml) 4.1.0 (MIT, `docs/vendor/`, sha256 `45dc3dd0...7ebd7`), used to read YAML inventories.
- A Content-Security-Policy in `index.html` (`default-src 'none'`, `connect-src 'none'`, `form-action 'none'`, scripts only from the same origin, no inline scripts) makes the browser itself refuse network requests.
- Nothing is stored (no localStorage/cookies) and the inventory is never put in the URL.
- Secret-looking variable values (`*password*`, `*secret*`, `*token*`, ...) are never shown in results.
- `npm test` includes `test/privacy.test.js`, which fails if the page gains a network/storage/dynamic-code API, an absolute URL, an inline script/style, or a weaker CSP.
- You can check it yourself (DevTools -> Network stays empty) or run it offline: open `docs/index.html` from disk, it needs no server.

## Using it

Paste or drop an inventory (INI or YAML). Findings update as you type.

- **Partial inventories:** tick *Partial inventory* when you only pasted a fragment. Rules that report something **missing** (required group/variable absent) are shown as info instead of errors; wrong values and topology problems are still errors. The page suggests this when no `[automationgateway]` / `[automationcontroller]` hosts are present.
- **Findings** have an id (e.g. `CTRL-004`), a plain-English message, the affected hosts/variables and the installer preflight file they come from.
- **Receptor mesh** tab: arrows show who *dials* whom (a link is two-way once up; the label is the target's protocol:port, which must be reachable inbound). Export SVG, Mermaid or Graphviz DOT.
- **Inventory summary** tab: groups and hosts, co-located components, count of secrets set in plain text.

## ansible-core selector

The **ansible-core** menu is the release on the machine that runs the installer (it is not in the inventory). It defaults to what the selected AAP version supports (2.7: 2.14 on RHEL 9, 2.16 on RHEL 10; default 2.16). It changes results where behaviour differs: e.g. an INI `[group:vars] receptor_peers='[...]'` is a plain info note on 2.14/2.16/2.18 but an error on 2.19/2.20, and picking a release the installer does not support raises CORE-000. The 2.14 behaviour is inferred (not runnable when tested); 2.16, 2.18, 2.19 and 2.20 were verified by running the installer's tasks.

## What is checked (2.7 containerized)

About 120 rules derived from the installer's preflight tasks: required variables per component, enums/formats, database and certificate-auth combinations, TLS cert/key pairs, hub storage, EDA node types, Lightspeed/MCP/metrics requirements, feature flags, Receptor peering (types, unknown/unreachable peers, hop nodes, INI list-quoting trap), plus misspelled variables/groups with "did you mean" suggestions.

**Important detail:** the installer's variable preflight runs on `localhost`, so it only sees `[all:vars]`. A required variable set only in e.g. `[automationcontroller:vars]` is reported with a note to move it to `[all:vars]`.

**Not checkable from an inventory** (so not reported): OS/RAM/podman state, files that must exist on the control node (license, bundles, signing keys), certificate contents, live database reachability/version.

## Versions: how the code is organized

```
docs/
  index.html  css/  vendor/
  js/                    # version-independent: parser, variable precedence, rule engine, rule helpers, SVG/Mermaid/DOT renderer, UI, loader
  versions/
    manifest.js          # list of version ids offered (newest first)
    2.7/                 # EVERYTHING that differs between AAP versions
      version.js         # id, label, installer, coreGroups, ansibleCore (supported/default/options), and the list of files below
      varcatalog.js      # documented installer variables (generated)
      mesh.js            # Receptor peering model for this version
      examples.js        # example inventories (good / bad / partial)
      rules/*.js         # one file per installer component
test/                    # shared tests + test/<id>/ per version
tools/                   # gen-varcatalog.js, new-version.js
```

Shared code never mentions a version. Rules receive `ctx` (`ctx.version` is the selected pack), so a rule can differ per version without branching.

### Adding a new AAP version

1. `node tools/new-version.js 2.8 --from 2.7` copies the pack, its tests, and registers it in `docs/versions/manifest.js`. It then prints this checklist.
2. `node tools/gen-varcatalog.js <2.8 installer>/README.md docs/versions/2.8/varcatalog.js "2.8 containerized" [tools/extras/2.8.txt]`.
3. Diff the installer's `roles/preflight/tasks/` against the previous version and edit `docs/versions/2.8/rules/*.js`: add, remove or change rules; keep ids stable for unchanged rules. Rule shape: `{ id, component, severity, kind, title, source, requires:[groups], check(ctx) -> [{message, hosts, vars}] }`. `kind:'missing'` is the only kind downgraded in partial mode. Helpers are in `docs/js/rule-util.js`; the inventory API (`groupHosts`, `get`, `truthy`, ...) is in `docs/js/inventory.js`.
4. Diff `roles/receptor/` and `preflight/receptor.yml`; edit `mesh.js` if peering changed. Contract used by the renderer: `build(ctx)` returns `{nodes:{name:{name,group,type,protocol,port,address,dials[],dialedBy[]}}, edges:[{src,dst,kind}], errors[], warnings[], single, controllers[], execs[]}`.
5. Update `examples.js`, `coreGroups` and `ansibleCore` (the installer's supported ansible-core releases, from its `preflight/core.yml`), run `npm test`. `test/versions.test.js` enforces the pack contract on every listed version automatically (required parts, unique rule ids, mesh contract, the "good" example has no errors, the "bad" one has some).

A different installer type (e.g. RPM) would be another pack with its own `installer` field; the menu shows each pack's `label`.

## Development

```bash
npm test            # Node >= 20, no dependencies
python3 -m http.server -d docs 8000   # optional; file:// also works
```

Rule semantics were cross-checked against the installer's own tasks: the peer computation in `mesh.js` was compared with the real `roles/receptor/tasks/facts.yml` executed by `ansible-playbook` on sample inventories (see `mesh-viz/tests/crosscheck_installer.py` in the aap-notes repo), and each rule cites its source preflight task. Re-verify against the installer after each release.

## Publishing (GitHub Pages)

`.github/workflows/ci.yml` runs the tests and then deploys `docs/` only if they pass (`deploy` needs `test`, main branch only). Live site: <https://lennysh.github.io/aap-inventory-analyzer/>. One-time setup: Settings -> Pages -> Source: *GitHub Actions*. No build step.

## Status / license

Unofficial community tool, not supported by Red Hat. Derived from reading the installer's published preflight logic; it can lag behind the installer, so the installer's own preflight is the authority. License: not chosen yet.
