'use strict';
// LaunchPad: list your products on hundreds of download sites, directories and launch platforms.
if (process.argv.includes('--uninstall')) { require('./uninstall'); return; }
const { app, BrowserWindow, BaseWindow, WebContentsView, ipcMain, dialog, shell, Menu, nativeTheme, session, clipboard, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { Store, STATUSES } = require('./lib/store');
const { CATS, SITES } = require('./lib/sites');
const { valuesFor, COPY_FIELDS, lengths, domainOf } = require('./lib/texts');
const { pageFill } = require('./lib/fill');
const { checkMany } = require('./lib/checks');
const ex = require('./lib/exporters');
const { writeAtomic } = require('./lib/util');

app.setAppUserModelId('com.launchpad.app');
if (process.env.LP_DATA) app.setPath('userData', process.env.LP_DATA);          // tests use a throw-away folder
if (!app.requestSingleInstanceLock()) { app.quit(); return; }

const DATA = app.getPath('userData');            // %APPDATA%\LaunchPad
const store = new Store(DATA);
const SITE_PART = 'persist:lp-sites';            // your logins on the sites are kept here (separate from the app)
const CHROME_UA = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome} Safari/537.36`;
const PANEL_W = 384;
let win = null;
let helper = null;                               // { win, site, panel, pid, sid, queue }
const busy = { checks: false, auto: false };

const send = (ch, data) => { if (win && !win.isDestroyed()) win.webContents.send(ch, data); };
const sendPanel = (ch, data) => { if (helper && !helper.panel.webContents.isDestroyed()) helper.panel.webContents.send(ch, data); };
const changed = (what) => { send('changed', what); sendPanel('changed', what); };

// ------------------------------------------------------------------ sites: built-in + your edits + your own
function allSites() {
  const edits = store.data.siteEdits;
  const out = [];
  for (const s of SITES) { const e = edits[s.id]; out.push(e ? { ...s, ...e, edited: true } : s); }
  for (const s of store.data.customSites) out.push({ ...s, home: s.home || originOf(s.url) });
  return out;
}
const siteById = (sid) => allSites().find((s) => s.id === sid) || null;
function originOf(u) { try { return new URL(u.replace(/\{(domain|url)\}/g, 'example.com')).origin; } catch (_) { return ''; } }
function siteUrl(site, p) {
  const dom = domainOf(p.website) || 'example.com';
  return String(site.url || site.home).replace(/\{domain\}/g, dom).replace(/\{url\}/g, encodeURIComponent(p.website || ''));
}

// ------------------------------------------------------------------ first run: your products, ready to go
function seed() {
  if (!store.settings.firstRun) return;
  store.settings.firstRun = false;
  if (store.products().length) return store.save();
  const logo = 'D:\\polychat-landing\\assets\\img\\icon-512.png';
  const og = 'D:\\polychat-landing\\assets\\og\\en-home.jpg';
  store.addProduct({
    name: 'GlotChat', nameZh: 'GlotChat',
    tagline: 'All-in-one messenger with AI translation for PC',
    taglineZh: '电脑版多合一聚合聊天 + 自动翻译',
    short: 'All-in-one messenger for PC: WhatsApp, Telegram, Messenger, Instagram, Discord, BAND & Threads in one window, every chat translated by AI. Free trial.',
    shortZh: 'GlotChat 是电脑版多合一聚合聊天软件：WhatsApp、Telegram、Messenger、Instagram、Discord、BAND、Threads 多个账号在一个窗口，所有聊天自动翻译，支持全球主流语言，发送前可核对译文。免费送 5 万字符。',
    long: 'GlotChat is a Windows desktop app — an all-in-one messenger for business. It opens the official websites of WhatsApp, Telegram, Facebook Messenger, Instagram, Discord, BAND and Threads for each account in its own isolated session, several accounts per app, each with its own notifications and proxy.\n\nIt adds two-way translation of messages in every app (plus voice notes and text in photos on WhatsApp and Telegram), online with AI (Claude, ChatGPT or Qwen) or offline on your own PC. Before a reply is sent, it shows the translation translated back into your language and checks that prices, numbers and links are unchanged.\n\nFree trial: 50,000 characters of AI translation, unlimited accounts, no payment. Made for teams selling across borders: exporters, real estate, clinics, travel and marketing agencies.',
    website: 'https://www.glotchat.com/', downloadUrl: 'https://www.glotchat.com/download/', pricingUrl: 'https://www.glotchat.com/pricing/',
    installerUrl: 'https://download.glotchat.com/GlotChat-Setup-1.7.1.exe',
    version: '1.7.1', releaseDate: '2026-12-08', category: 'Communications / Chat & Instant Messaging',
    tags: 'whatsapp, telegram, translator, multiple accounts, all-in-one messenger, chat translation, multi account, messenger',
    tagsZh: 'WhatsApp多开, Telegram多开, 聊天翻译, 聚合聊天, 外贸, 翻译软件',
    pricing: 'Free trial', price: '$15/month', platforms: 'Windows 10, Windows 11 (64-bit)', license: 'Shareware (free trial)',
    languages: 'English, Chinese, Arabic, Turkish, Spanish, Portuguese, Russian', fileSizeMB: '145', publisher: 'GlotChat', telegram: 'https://t.me/GlotChat',
    competitors: 'Rambox, Ferdium, Franz, WhatsApp Web', color: '#22c55e',
    logo: fs.existsSync(logo) ? logo : '', logoUrl: 'https://www.glotchat.com/assets/img/icon-512.png',
    screenshots: fs.existsSync(og) ? [og] : [], screenshotUrl: 'https://www.glotchat.com/assets/og/en-home.jpg', wingetId: 'GlotChat.GlotChat',
  });
}

// ------------------------------------------------------------------ the submit window: the site on the left, your info on the right
function layoutHelper() {
  if (!helper) return;
  const { width: w, height: h } = helper.win.getContentBounds();
  helper.site.setBounds({ x: 0, y: 0, width: Math.max(200, w - PANEL_W), height: h });
  helper.panel.setBounds({ x: Math.max(200, w - PANEL_W), y: 0, width: PANEL_W, height: h });
}

function createHelper() {
  const dark = nativeTheme.shouldUseDarkColors;
  const bw = new BaseWindow({ width: 1480, height: 920, minWidth: 980, minHeight: 600, title: 'LaunchPad · Submit', backgroundColor: dark ? '#0d1220' : '#f6f7fb', icon: path.join(__dirname, 'assets', 'icon.png'), show: false });
  const ses = session.fromPartition(SITE_PART);
  const site = new WebContentsView({ webPreferences: { session: ses, contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true } });
  const panel = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false } });
  site.setBackgroundColor('#ffffff');
  panel.setBackgroundColor(dark ? '#0d1220' : '#f6f7fb');
  bw.contentView.addChildView(site);
  bw.contentView.addChildView(panel);
  helper = { win: bw, site, panel, pid: null, sid: null, queue: [] };
  layoutHelper();
  for (const ev of ['resize', 'resized', 'maximize', 'unmaximize', 'restore', 'enter-full-screen', 'leave-full-screen']) bw.on(ev, () => { layoutHelper(); setTimeout(layoutHelper, 60); });
  bw.on('closed', () => { try { site.webContents.close(); panel.webContents.close(); } catch (_) {} helper = null; send('helper', { open: false }); });
  panel.webContents.loadFile(path.join(__dirname, 'ui', 'helper.html'));
  panel.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  panel.webContents.on('will-navigate', (e) => e.preventDefault());

  const wc = site.webContents;
  // logins with Google / GitHub open popups: let them work, in the same session
  wc.setWindowOpenHandler(({ url }) => {
    if (!/^https?:/i.test(url)) return { action: 'deny' };
    return { action: 'allow', overrideBrowserWindowOptions: { width: 560, height: 720, autoHideMenuBar: true, webPreferences: { session: ses, sandbox: true, contextIsolation: true } } };
  });
  const navState = () => sendPanel('nav', { url: wc.getURL(), title: wc.getTitle(), back: wc.navigationHistory.canGoBack(), fwd: wc.navigationHistory.canGoForward(), loading: wc.isLoading() });
  for (const ev of ['did-navigate', 'did-navigate-in-page', 'did-start-loading', 'did-stop-loading', 'page-title-updated']) wc.on(ev, navState);
  wc.on('did-fail-load', (e, code, desc, url, main) => { if (main && code !== -3) sendPanel('nav', { url, error: desc || 'The page did not load.' }); });
  wc.on('render-process-gone', () => sendPanel('nav', { error: 'The page crashed. Press Reload.' }));
  bw.show();
  return helper;
}

function openSubmit(pid, sid, queue) {
  const p = store.product(pid); const s = siteById(sid);
  if (!p) throw new Error('Choose a product first.');
  if (!s) throw new Error('Site not found.');
  if (!helper) createHelper();
  helper.pid = pid; helper.sid = sid;
  if (Array.isArray(queue)) helper.queue = queue.filter((x) => x !== sid);
  const url = siteUrl(s, p);
  helper.site.webContents.loadURL(url).catch(() => {});
  helper.win.setTitle(`${s.name} · ${p.name} · LaunchPad`);
  const r = store.rec(pid, sid);
  if (!r || r.status === 'todo') { store.setRec(pid, sid, { status: 'doing' }); store.log(pid, sid, 'Opened'); changed('progress'); }
  if (helper.win.isMinimized()) helper.win.restore();
  helper.win.show(); helper.win.focus();
  sendPanel('helper-load', helperState());
  send('helper', { open: true, pid, sid });
  return true;
}

function helperState() {
  if (!helper) return null;
  const p = store.product(helper.pid); const s = siteById(helper.sid);
  if (!p || !s) return null;
  const v = valuesFor(p, s, { utm: store.settings.utm });
  return {
    product: { id: p.id, name: p.name, logo: p.logo, color: p.color, screenshots: p.screenshots || [], hasLogo: !!(p.logo && fs.existsSync(p.logo)) },
    site: s, cat: CATS[s.cat], rec: store.rec(p.id, s.id) || { status: 'todo' },
    fields: COPY_FIELDS.filter(([k]) => v[k]).map(([k, label]) => ({ k, label, v: v[k] })),
    queue: helper.queue.map((x) => { const q = siteById(x); return q ? { id: q.id, name: q.name } : null; }).filter(Boolean),
    dark: nativeTheme.shouldUseDarkColors,
  };
}

// run the fill code in every frame of the page (forms inside iframes too)
async function inFrames(fnArgs) {
  const wc = helper.site.webContents;
  const code = `(${pageFill.toString()})(${JSON.stringify(fnArgs.values || {})}, ${JSON.stringify(fnArgs.opt)})`;
  const frames = [wc.mainFrame, ...wc.mainFrame.framesInSubtree.filter((f) => f !== wc.mainFrame)];
  const results = [];
  for (const f of frames) {
    try { const r = await Promise.race([f.executeJavaScript(code), new Promise((res) => setTimeout(() => res(null), 4000))]); if (r) results.push(r); } catch (_) { /* a frame that does not allow it */ }
  }
  return results;
}

async function fillPage(overwrite) {
  if (!helper) throw new Error('The submit window is closed.');
  const p = store.product(helper.pid); const s = siteById(helper.sid);
  const v = valuesFor(p, s, { utm: store.settings.utm });
  const res = await inFrames({ values: v, opt: { mode: 'fill', overwrite: !!overwrite } });
  const out = { filled: [], missed: [], files: 0 };
  for (const r of res) { out.filled.push(...(r.filled || [])); out.missed.push(...(r.missed || [])); out.files += r.files || 0; }
  return out;
}

async function insertValue(text) {
  if (!helper) throw new Error('The submit window is closed.');
  const res = await inFrames({ opt: { mode: 'insert', text: String(text || '') } });
  const ok = res.some((r) => r.inserted);
  if (ok) helper.site.webContents.focus();
  return ok;
}

// put your logo / screenshots into the page's "upload" boxes (Chrome DevTools protocol, like a real file pick)
async function attachFiles(which) {
  if (!helper) throw new Error('The submit window is closed.');
  const p = store.product(helper.pid);
  const logo = p.logo && fs.existsSync(p.logo) ? p.logo : null;
  const shots = (p.screenshots || []).filter((f) => fs.existsSync(f));
  if (!logo && !shots.length) throw new Error('Add a logo or screenshots to the product first.');
  const dbg = helper.site.webContents.debugger;
  let attached = false;
  try {
    if (!dbg.isAttached()) { dbg.attach('1.3'); attached = true; }
    const { root } = await dbg.sendCommand('DOM.getDocument', { depth: -1, pierce: true });
    const { nodeIds } = await dbg.sendCommand('DOM.querySelectorAll', { nodeId: root.nodeId, selector: 'input[type=file]' });
    if (!nodeIds.length) return { count: 0, note: 'This page has no upload box yet (some sites show it after a click). Click "Upload" on the page, then try again.' };
    let count = 0; const used = [];
    for (const nodeId of nodeIds) {
      const { node } = await dbg.sendCommand('DOM.describeNode', { nodeId });
      const attrs = {}; for (let i = 0; i < (node.attributes || []).length; i += 2) attrs[node.attributes[i].toLowerCase()] = node.attributes[i + 1];
      if ('disabled' in attrs) continue;
      const hint = `${attrs.name || ''} ${attrs.id || ''} ${attrs.accept || ''} ${attrs['aria-label'] || ''} ${attrs.class || ''}`.toLowerCase();
      if (attrs.accept && !/image|png|jpe?g|webp|\*/.test(attrs.accept)) continue;      // not an image box
      const isLogo = /logo|icon|avatar|thumb/.test(hint);
      const multiple = 'multiple' in attrs;
      let files;
      if (which === 'logo' || (which === 'auto' && isLogo)) files = logo ? [logo] : shots.slice(0, 1);
      else if (which === 'shots' || which === 'auto') files = shots.length ? (multiple ? shots : [shots[used.length % shots.length]]) : logo ? [logo] : [];
      if (!files || !files.length) continue;
      await dbg.sendCommand('DOM.setFileInputFiles', { nodeId, files });
      used.push(...files); count++;
      if (which === 'logo') break;
    }
    return { count, files: used.map((f) => path.basename(f)) };
  } finally {
    if (attached) { try { dbg.detach(); } catch (_) {} }
  }
}

function nextInQueue() {
  if (!helper || !helper.queue.length) return false;
  const next = helper.queue.shift();
  return openSubmit(helper.pid, next);
}

// ------------------------------------------------------------------ one-click "website info" pages (opening the page creates it)
async function runAutoPages(pid, sids) {
  if (busy.auto) throw new Error('Already running.');
  const p = store.product(pid);
  if (!p || !p.website) throw new Error('Add your website to the product first.');
  busy.auto = true;
  const ses = session.fromPartition(SITE_PART);
  const hidden = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { session: ses, sandbox: true, contextIsolation: true, javascript: true, images: false } });
  hidden.webContents.setAudioMuted(true);
  hidden.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  let done = 0, ok = 0;
  try {
    for (const sid of sids) {
      const s = siteById(sid); if (!s) continue;
      const url = siteUrl(s, p);
      let code = 0;
      const onNav = (e, u, httpCode) => { if (httpCode) code = httpCode; };
      hidden.webContents.on('did-navigate', onNav);
      await Promise.race([hidden.webContents.loadURL(url).catch(() => {}), new Promise((r) => setTimeout(r, 30000))]);
      await new Promise((r) => setTimeout(r, 2500));          // let the site build its page
      hidden.webContents.off('did-navigate', onNav);
      done++;
      const good = code >= 200 && code < 400;
      if (good) ok++;
      const prev = store.rec(pid, sid);
      if (!prev || ['todo', 'doing'].includes(prev.status)) store.setRec(pid, sid, { status: good ? 'listed' : 'submitted', listingUrl: url, note: good ? '' : `The site answered ${code || 'nothing'}: open it to check.` });
      send('auto-progress', { done, total: sids.length, sid, good, code });
    }
    store.log(pid, null, `Created ${ok} website info pages`);
  } finally {
    busy.auto = false;
    if (!hidden.isDestroyed()) hidden.destroy();
    changed('progress');
  }
  return { done, ok };
}

// ------------------------------------------------------------------ checks: backlink + version on your listing pages
async function runChecks(pid, sids) {
  if (busy.checks) throw new Error('A check is already running.');
  const p = store.product(pid);
  if (!p) throw new Error('Product not found.');
  const all = store.data.progress[pid] || {};
  const jobs = (sids && sids.length ? sids : Object.keys(all)).map((sid) => ({ sid, rec: all[sid] })).filter((j) => j.rec && j.rec.listingUrl && /^https?:/i.test(j.rec.listingUrl))
    .map((j) => ({ ...j, url: j.rec.listingUrl, product: p }));
  if (!jobs.length) throw new Error('No listing links yet. When a site lists you, paste the link to your page there.');
  busy.checks = true;
  const ses = session.fromPartition(SITE_PART);
  const fetchFn = (url, opts) => ses.fetch(url, opts);
  try {
    await checkMany(fetchFn, jobs, (j, res, done, total) => {
      store.setRec(pid, j.sid, { check: res });
      send('check-progress', { sid: j.sid, res, done, total });
    }, 4);
  } finally { busy.checks = false; changed('progress'); }
  store.log(pid, null, `Checked ${jobs.length} listing pages`);
  return { count: jobs.length };
}

// ------------------------------------------------------------------ IPC
const H = (ch, fn) => ipcMain.handle(ch, async (e, ...a) => { try { return { ok: true, data: await fn(...a) }; } catch (err) { return { ok: false, error: String(err && err.message || err) }; } });

H('state', () => ({ settings: store.settings, products: store.products(), progress: store.data.progress, sites: allSites(), cats: CATS, statuses: STATUSES,
  activity: store.data.activity.slice(0, 60), version: app.getVersion(), data: DATA, dark: nativeTheme.shouldUseDarkColors, helper: helper ? { pid: helper.pid, sid: helper.sid } : null, busy }));
H('settings', (patch) => { const s = store.setSettings(patch); theme(); changed('settings'); return s; });
H('product-add', (f) => { const p = store.addProduct(f || {}); changed('products'); return p; });
H('product-update', (pid, patch) => { const p = store.updateProduct(pid, patch); changed('products'); return p; });
H('product-remove', (pid) => { store.removeProduct(pid); changed('products'); return true; });
H('product-duplicate', (pid) => { const p = store.product(pid); const { id, created, updated, ...rest } = p; const n = store.addProduct({ ...rest, name: p.name + ' (copy)' }); changed('products'); return n; });
H('pick-images', async (multi) => {
  const r = await dialog.showOpenDialog(BrowserWindow.getFocusedWindow() || win, { properties: multi ? ['openFile', 'multiSelections'] : ['openFile'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'ico'] }] });
  return r.canceled ? null : r.filePaths;
});
H('pick-installer', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], title: 'Choose your installer', filters: [{ name: 'Installers', extensions: ['exe', 'msi', 'msix', 'zip'] }] });
  if (r.canceled) return null;
  const f = r.filePaths[0]; const info = ex.fileInfo(f);
  return { path: f, mb: info ? info.mb : 0, type: ex.installerKind(f) };
});
H('image-url', (f) => { try { if (!f || !fs.existsSync(f)) return null; const img = nativeImage.createFromPath(f); if (img.isEmpty()) return null; const s = img.getSize(); const r = s.width > 640 ? img.resize({ width: 640 }) : img; return r.toDataURL(); } catch (_) { return null; } });

H('rec-set', (pid, sid, patch) => { const r = store.setRec(pid, sid, patch || {}); if (patch && patch.status) { const s = siteById(sid); store.log(pid, sid, `${s ? s.name : sid}: ${patch.status}`); } changed('progress'); return r; });
H('rec-bulk', (pid, sids, status) => { for (const sid of sids) store.setRec(pid, sid, { status }); store.log(pid, null, `${sids.length} sites marked ${status}`); changed('progress'); return sids.length; });
H('site-add', (s) => { if (!s || !s.name || !/^https?:\/\//i.test(s.url || '')) throw new Error('Give the site a name and a link that starts with https://'); const site = store.addSite(s); changed('sites'); return site; });
H('site-edit', (sid, patch) => { const allowed = {}; for (const k of ['url', 'tip', 'hidden', 'name', 'cat', 'tier', 'kind', 'cost', 'lang']) if (patch[k] !== undefined) allowed[k] = patch[k]; store.editSite(sid, allowed); changed('sites'); return true; });
H('site-reset', (sid) => { delete store.data.siteEdits[sid]; store.save(); changed('sites'); return true; });
H('site-remove', (sid) => { store.removeSite(sid); changed('sites'); return true; });

H('open-submit', (pid, sid, queue) => openSubmit(pid, sid, queue));
H('helper-state', () => helperState());
H('helper-fill', (overwrite) => fillPage(overwrite));
H('helper-clear', async () => { if (helper) await inFrames({ opt: { mode: 'clear' } }); return true; });
H('helper-insert', (text) => insertValue(text));
H('helper-attach', (which) => attachFiles(which || 'auto'));
H('helper-nav', (what, url) => {
  if (!helper) return false;
  const wc = helper.site.webContents;
  if (what === 'back' && wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack();
  else if (what === 'fwd' && wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward();
  else if (what === 'reload') wc.reload();
  else if (what === 'home') { const p = store.product(helper.pid); const s = siteById(helper.sid); wc.loadURL(siteUrl(s, p)).catch(() => {}); }
  else if (what === 'go' && url) { const u = /^https?:\/\//i.test(url) ? url : 'https://' + url; wc.loadURL(u).catch(() => {}); }
  else if (what === 'external') shell.openExternal(wc.getURL());
  return true;
});
H('helper-status', (status, extra) => {
  if (!helper) throw new Error('The submit window is closed.');
  const patch = { status, ...(extra || {}) };
  if (status === 'listed' && !patch.listingUrl) { const u = helper.site.webContents.getURL(); if (u && !u.startsWith(siteById(helper.sid).home)) patch.listingUrl = u; }
  store.setRec(helper.pid, helper.sid, patch);
  const s = siteById(helper.sid); store.log(helper.pid, helper.sid, `${s.name}: ${status}`);
  changed('progress');
  return helperState();
});
H('helper-current-url', () => (helper ? helper.site.webContents.getURL() : ''));
H('helper-next', () => nextInQueue());
H('helper-close', () => { if (helper) helper.win.close(); return true; });

H('auto-run', (pid, sids) => runAutoPages(pid, sids));
H('checks-run', (pid, sids) => runChecks(pid, sids));

H('texts', (pid) => { const p = store.product(pid); return { lengths: lengths(p), en: valuesFor(p, { id: 'preview', lang: 'en' }, { utm: false }), zh: valuesFor(p, { id: 'preview', lang: 'zh' }, { utm: false }) }; });
H('pad-preview', (pid) => ex.pad(store.product(pid)));
H('pad-save', async (pid) => {
  const p = store.product(pid);
  const r = await dialog.showSaveDialog(win, { title: 'Save PAD file', defaultPath: path.join(app.getPath('desktop'), `${p.name.replace(/[^\w-]+/g, '_')}_pad.xml`), filters: [{ name: 'PAD XML', extensions: ['xml'] }] });
  if (r.canceled) return null;
  fs.writeFileSync(r.filePath, ex.pad(p), 'utf8');
  return r.filePath;
});
H('winget-save', async (pid) => {
  const p = store.product(pid);
  const r = await dialog.showOpenDialog(win, { title: 'Choose where to save the winget files', properties: ['openDirectory', 'createDirectory'], defaultPath: app.getPath('desktop') });
  if (r.canceled) return null;
  return ex.winget(p, r.filePaths[0]);
});
H('sha256', async (file) => ex.sha256File(file));
H('csv-save', async (pid) => {
  const p = store.product(pid); const recs = store.data.progress[pid] || {};
  const rows = [['Site', 'Category', 'Value', 'Cost', 'Status', 'Updated', 'Listing URL', 'Backlink', 'Version shown', 'Note', 'Site URL']];
  for (const s of allSites()) {
    const r = recs[s.id] || {};
    rows.push([s.name, (CATS[s.cat] || {}).name || s.cat, ['', 'High', 'Good', 'Small'][s.tier] || '', s.cost, r.status || 'todo', r.updated ? new Date(r.updated).toISOString().slice(0, 10) : '', r.listingUrl || '', r.check ? (r.check.backlink || r.check.state) : '', r.check ? r.check.version || '' : '', r.note || '', siteUrl(s, p)]);
  }
  const d = await dialog.showSaveDialog(win, { title: 'Save report', defaultPath: path.join(app.getPath('desktop'), `${p.name.replace(/[^\w-]+/g, '_')}_listings.csv`), filters: [{ name: 'CSV (Excel)', extensions: ['csv'] }] });
  if (d.canceled) return null;
  fs.writeFileSync(d.filePath, ex.csv(rows), 'utf8');
  return d.filePath;
});
H('backup-save', async () => {
  const d = await dialog.showSaveDialog(win, { title: 'Save a backup', defaultPath: path.join(app.getPath('documents'), `LaunchPad-backup-${new Date().toISOString().slice(0, 10)}.json`), filters: [{ name: 'Backup', extensions: ['json'] }] });
  if (d.canceled) return null;
  fs.writeFileSync(d.filePath, JSON.stringify(store.data, null, 1), 'utf8');
  return d.filePath;
});
H('backup-restore', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Restore a backup', properties: ['openFile'], filters: [{ name: 'Backup', extensions: ['json'] }] });
  if (r.canceled) return null;
  const d = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8').replace(/^\uFEFF/, ''));
  if (!d || !Array.isArray(d.products) || typeof d.progress !== 'object') throw new Error('This is not a LaunchPad backup.');
  writeAtomic(path.join(DATA, `data-before-restore-${Date.now()}.json`), JSON.stringify(store.data));
  store.data = { ...store.data, ...d, settings: { ...store.data.settings, ...(d.settings || {}) } };
  store.save(true);
  changed('all');
  return true;
});
H('open-url', (url) => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); return true; });
H('open-data', () => shell.openPath(DATA));
H('show-file', (f) => { shell.showItemInFolder(f); return true; });
H('copy', (text) => { clipboard.writeText(String(text == null ? '' : text)); return true; });
H('sites-logout', async () => { await session.fromPartition(SITE_PART).clearStorageData(); changed('google'); return true; });

// ---- one Google login for every "Continue with Google" button (kept in the sites' browser)
let googleWin = null;
async function googleStatus() {
  const ses = session.fromPartition(SITE_PART);
  const sid = await ses.cookies.get({ url: 'https://accounts.google.com', name: 'SID' }).catch(() => []);
  if (!sid.length) return { signedIn: false, emails: [] };
  let emails = [];
  try {
    const r = await ses.fetch('https://accounts.google.com/ListAccounts?gpsia=1&source=ChromiumBrowser&json=standard', { method: 'POST' });
    const t = await r.text();
    emails = [...new Set((t.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) || []))].slice(0, 5);
  } catch (_) {}
  return { signedIn: true, emails };
}
H('google-status', () => googleStatus());
H('google-login', () => {
  if (googleWin && !googleWin.isDestroyed()) { googleWin.focus(); return true; }
  const ses = session.fromPartition(SITE_PART);
  googleWin = new BrowserWindow({ width: 520, height: 720, title: 'Sign in to Google', icon: path.join(__dirname, 'assets', 'icon.png'), autoHideMenuBar: true, parent: win || undefined,
    webPreferences: { session: ses, sandbox: true, contextIsolation: true } });
  googleWin.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) googleWin.loadURL(url); return { action: 'deny' }; });
  googleWin.webContents.on('did-navigate', async (_e, url) => {             // signed in: Google sends you to myaccount -> close by itself
    if (/^https:\/\/myaccount\.google\.com/i.test(url) && (await googleStatus()).signedIn) setTimeout(() => { if (googleWin && !googleWin.isDestroyed()) googleWin.close(); }, 1200);
  });
  googleWin.on('closed', () => { googleWin = null; changed('google'); });
  googleWin.loadURL('https://accounts.google.com/ServiceLogin?continue=https%3A%2F%2Fmyaccount.google.com%2F');
  return true;
});
H('google-logout', async () => {
  const ses = session.fromPartition(SITE_PART);
  for (const c of await ses.cookies.get({})) if (/(^|\.)(google|youtube)\.com$/i.test(c.domain.replace(/^\./, '')) || /google\.com$/i.test(c.domain)) {
    await ses.cookies.remove(`http${c.secure ? 's' : ''}://${c.domain.replace(/^\./, '')}${c.path}`, c.name).catch(() => {});
  }
  changed('google'); return true;
});

// ------------------------------------------------------------------ window + theme
function theme() {
  const t = store.settings.theme;
  nativeTheme.themeSource = t === 'light' ? 'light' : t === 'dark' ? 'dark' : 'system';
  const dark = nativeTheme.shouldUseDarkColors;
  if (win && !win.isDestroyed()) { try { win.setTitleBarOverlay({ color: dark ? '#0b101c' : '#f6f7fb', symbolColor: dark ? '#9aa6bf' : '#4b5568', height: 44 }); } catch (_) {} }
  send('theme', { dark }); sendPanel('theme', { dark });
}
nativeTheme.on('updated', () => { send('theme', { dark: nativeTheme.shouldUseDarkColors }); sendPanel('theme', { dark: nativeTheme.shouldUseDarkColors }); });

async function createWindow() {
  try { await session.defaultSession.clearCache(); await session.defaultSession.clearCodeCaches({}); } catch (_) {}
  theme();
  const dark = nativeTheme.shouldUseDarkColors;
  win = new BrowserWindow({
    width: 1380, height: 880, minWidth: 1080, minHeight: 680, show: false, backgroundColor: dark ? '#0b101c' : '#f6f7fb',
    titleBarStyle: 'hidden', titleBarOverlay: { color: dark ? '#0b101c' : '#f6f7fb', symbolColor: dark ? '#9aa6bf' : '#4b5568', height: 44 },
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true },
  });
  win.loadFile(path.join(__dirname, 'ui', 'index.html'));
  win.once('ready-to-show', () => { win.show(); if (process.env.LP_SHOT) require('./tools/dev-shot')(win, process.env.LP_SHOT, { openSubmit, helper: () => helper }); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('closed', () => { win = null; if (helper) helper.win.close(); });
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  session.fromPartition(SITE_PART).setUserAgent(CHROME_UA);     // sites see a normal Chrome browser
  seed();
  createWindow();
});
app.on('window-all-closed', () => { store.save(true); app.quit(); });
app.on('before-quit', () => store.save(true));
