'use strict';
// Builds the LaunchPad Chrome extension into extension\ (run: node tools/build-ext.js).
// One source for both: lib\*.js (sites, texts, fill, checks, exporters, store) and ui\* are copied in;
// Node-only parts (files on disk) are replaced by small stand-ins that use the extension's storage.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const ext = path.join(root, 'extension');
const src = path.join(root, 'ext-src');                // hand-written extension files (engine, bridge, manifest)
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

// ---------------------------------------------------------------- vendor.js: the shared libraries
const MODS = { sites: 'lib/sites.js', texts: 'lib/texts.js', checks: 'lib/checks.js', fill: 'lib/fill.js', exporters: 'lib/exporters.js', store: 'lib/store.js' };
let vendor = `/* LaunchPad shared code, built by tools/build-ext.js from lib\\*.js — do not edit here */
(function () {
  'use strict';
  const D = {}; const M = {};
  const req = (n) => { n = n.replace(/^\\.\\//, '').replace(/\\.js$/, ''); if (!(n in M)) { const m = { exports: {} }; if (!D[n]) throw new Error('module ' + n); D[n](m, m.exports, req); M[n] = m.exports; } return M[n]; };
  // stand-ins for Node modules: data lives in chrome.storage, files come from the page as data URLs
  const LP = self.LPLIB = { initText: null, saveText: null, sha: '', out: {} };
  D.path = (m) => { m.exports = { join: (...a) => a.join('/'), basename: (f) => String(f).split(/[\\\\/]/).pop() }; };
  D.fs = (m) => { m.exports = {
    existsSync: (f) => String(f).startsWith('sha256:') || String(f).includes('/backups/'),
    readdirSync: () => { throw new Error('no folder'); }, rmSync() {}, mkdirSync() {},
    writeFileSync: (f, t) => { LP.out[f] = t; },
    createReadStream() { const e = { on(ev, cb) { if (ev === 'end') setTimeout(cb, 0); return e; } }; return e; },
    openSync() { throw new Error('no file'); }, statSync() { throw new Error('no file'); },
  }; };
  D.crypto = (m) => { m.exports = { createHash: () => ({ update() {}, digest: () => LP.sha }) }; };
  D.child_process = (m) => { m.exports = {}; };
  D.util = (m) => { m.exports = {
    readJson: () => { try { return LP.initText ? JSON.parse(LP.initText) : null; } catch (_) { return null; } },
    writeAtomic: (f, t) => { if (/data\\.json$/.test(f) && !/backups/.test(f) && LP.saveText) LP.saveText(t); },
    id: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
  }; };
`;
for (const [name, file] of Object.entries(MODS)) {
  vendor += `  D[${JSON.stringify(name)}] = function (module, exports, require) {\n${read(file)}\n};\n`;
}
vendor += `  Object.assign(LP, req('sites'), req('texts'), req('checks'), req('fill'), { ex: req('exporters') }, req('store'));\n})();\n`;
fs.writeFileSync(path.join(ext, 'vendor.js'), vendor);

// ---------------------------------------------------------------- the pages (same design as the app)
const ui = path.join(ext, 'ui');
fs.rmSync(ui, { recursive: true, force: true });
fs.mkdirSync(ui, { recursive: true });
for (const f of ['app.css', 'app.js', 'common.js', 'helper.css', 'helper.html', 'helper.js', 'index.html']) {
  let t = read('ui/' + f);
  if (f === 'app.js') {
    t = t.replace(/\$\{line\('Site logins'[^\n]*\n/, "${line('Site logins', 'LaunchPad works inside your own Chrome, so you use your normal logins on every site (Google, GitHub…). To sign out of a site, use that site\\'s own Sign out.', '')}\n");
    t = t.replace("<button class=\"btn\" data-act=\"open-data\">${I('ext')}Open folder</button>", '');
  }
  if (f === 'index.html' || f === 'helper.html') t = t.replace('<link rel="icon" href="/assets/icon.png">', '<link rel="icon" href="../icon.png">');
  fs.writeFileSync(path.join(ui, f), t);
}
fs.copyFileSync(path.join(src, 'bridge.js'), path.join(ui, 'bridge.js'));
for (const f of ['manifest.json', 'bg.js', 'seed.js', 'engine.js']) fs.copyFileSync(path.join(src, f), path.join(ext, f));
fs.rmSync(path.join(ext, 'seed'), { recursive: true, force: true });
fs.cpSync(path.join(src, 'seed'), path.join(ext, 'seed'), { recursive: true });
fs.copyFileSync(path.join(root, 'assets', 'icon.png'), path.join(ext, 'icon.png'));
console.log('extension built:', ext);
