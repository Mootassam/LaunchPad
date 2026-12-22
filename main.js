'use strict';
// LaunchPad: list your products on hundreds of download sites, directories and launch platforms.
// Since 1.1.0 everything opens in your real Google Chrome (Cloudflare checks + Google sign-in work there).
// This program is the engine: it keeps your data, serves the LaunchPad pages on 127.0.0.1 only, and talks
// to Chrome (its own LaunchPad profile) when you press Fill / Upload / Back… It shows no window of its own.
if (process.argv.includes('--uninstall')) { require('./uninstall'); return; }
const { app, dialog, shell, nativeTheme, clipboard, nativeImage, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const crypto = require('crypto');
const { Store, STATUSES } = require('./lib/store');
const { CATS, SITES } = require('./lib/sites');
const { valuesFor, COPY_FIELDS, lengths, domainOf } = require('./lib/texts');
const { pageFill } = require('./lib/fill');
const { checkMany } = require('./lib/checks');
const ex = require('./lib/exporters');
const { writeAtomic } = require('./lib/util');
const { ChromeHost } = require('./lib/chrome');

app.setAppUserModelId('com.launchpad.app');
if (process.env.LP_DATA) app.setPath('userData', process.env.LP_DATA);          // tests use a throw-away folder
if (!app.requestSingleInstanceLock()) { app.quit(); return; }

const DATA = app.getPath('userData');            // %APPDATA%\LaunchPad
const store = new Store(DATA);
const chrome = new ChromeHost({ profile: path.join(DATA, 'chrome') });   // your logins on the sites are kept here
const CHROME_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const TOKEN = crypto.randomBytes(18).toString('base64url');            // only LaunchPad's own pages know it
const PANEL_W = 420;
const UI = path.join(__dirname, 'ui');
let base = '';                                   // http://127.0.0.1:<port>
let mainT = null;                                // Chrome target id of the LaunchPad window
let helper = null;                               // { pid, sid, queue, siteT, panelT }
const busy = { checks: false, auto: false };
const clients = new Set();                       // open LaunchPad pages (server-sent events)

const send = (ch, data) => { const msg = `data: ${JSON.stringify({ ch, data })}\n\n`; for (const r of clients) { try { r.write(msg); } catch (_) {} } };
const sendPanel = send;
const changed = (what) => send('changed', what);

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

// ------------------------------------------------------------------ the submit windows: the site (left) + your info panel (right), both Chrome
function areas() {
  const wa = screen.getPrimaryDisplay().workArea;
  const pw = Math.min(PANEL_W, Math.round(wa.width * 0.32));
  return { site: { x: wa.x, y: wa.y, width: wa.width - pw, height: wa.height }, panel: { x: wa.x + wa.width - pw, y: wa.y, width: pw, height: wa.height } };
}
const alive = async (id) => !!id && (await chrome.targets()).some((t) => t.targetId === id);
const pageUrl = (file) => `${base}/ui/${file}#t=${TOKEN}`;

async function ensurePanel() {
  if (await alive(helper.panelT)) return;
  const a = areas();
  chrome.launch([`--app=${pageUrl('helper.html')}`, `--window-position=${a.panel.x},${a.panel.y}`, `--window-size=${a.panel.width},${a.panel.height}`]);
  const t = await chrome.waitTarget((x) => x.url.startsWith(`${base}/ui/helper.html`) && x.targetId !== mainT);
  if (!t) throw new Error('The LaunchPad panel did not open in Chrome.');
  helper.panelT = t.targetId;
  await chrome.place(t.targetId, a.panel).catch(() => {});
}

async function openSubmit(pid, sid, queue, closeOld) {
  const p = store.product(pid); const s = siteById(sid);
  if (!p) throw new Error('Choose a product first.');
  if (!s) throw new Error('Site not found.');
  if (!helper) helper = { pid, sid, queue: [], siteT: null, panelT: null };
  helper.pid = pid; helper.sid = sid;
  if (Array.isArray(queue)) helper.queue = queue.filter((x) => x !== sid);
  const url = siteUrl(s, p);
  const a = areas();
  if (await alive(helper.siteT)) {
    // a new tab in the site window: a form you already filled is never lost ("Leave site?" never blocks)
    const c = await chrome.connect(); const old = helper.siteT;
    helper.siteT = (await c.send('Target.createTarget', { url })).targetId;
    if (closeOld) c.send('Target.closeTarget', { targetId: old }).catch(() => {});      // "Next site": the last one is done
    await chrome.front(helper.siteT);
  } else helper.siteT = await chrome.newWindow(url, a.site);
  await ensurePanel();
  const r = store.rec(pid, sid);
  if (!r || r.status === 'todo') { store.setRec(pid, sid, { status: 'doing' }); store.log(pid, sid, 'Opened'); changed('progress'); }
  await chrome.front(helper.panelT); await chrome.front(helper.siteT);
  sendPanel('helper-load', helperState());
  send('helper', { open: true, pid, sid });
  navState();
  return true;
}

async function siteUrlNow() {
  if (!helper || !helper.siteT) return '';
  const t = (await chrome.targets()).find((x) => x.targetId === helper.siteT);
  return t ? t.url : '';
}
async function navState() {
  if (!helper || !helper.siteT) return;
  try {
    const t = (await chrome.targets()).find((x) => x.targetId === helper.siteT);
    if (!t) return sendPanel('nav', { url: '', error: 'The site window was closed. Press "Open the site" (home) to open it again.' });
    const h = await chrome.page(helper.siteT, 'Page.getNavigationHistory').catch(() => null);
    sendPanel('nav', { url: t.url, title: t.title, googleBlocked: false, back: !!(h && h.currentIndex > 0), fwd: !!(h && h.currentIndex < h.entries.length - 1), loading: false });
  } catch (_) {}
}

async function helperNav(what, url) {
  if (!helper) return false;
  const p = store.product(helper.pid); const s = siteById(helper.sid);
  if (what === 'home' && !(await alive(helper.siteT))) { helper.siteT = await chrome.newWindow(siteUrl(s, p), areas().site); return true; }
  if (!(await alive(helper.siteT))) throw new Error('The site window was closed.');
  const T = helper.siteT;
  if (what === 'back' || what === 'fwd') {
    const h = await chrome.page(T, 'Page.getNavigationHistory');
    const e = h.entries[h.currentIndex + (what === 'back' ? -1 : 1)];
    if (e) await chrome.page(T, 'Page.navigateToHistoryEntry', { entryId: e.id });
  } else if (what === 'reload') await chrome.page(T, 'Page.reload', {});
  else if (what === 'home') await chrome.page(T, 'Page.navigate', { url: siteUrl(s, p) });
  else if (what === 'go' && url) await chrome.page(T, 'Page.navigate', { url: /^https?:\/\//i.test(url) ? url : 'https://' + url });
  else if (what === 'external') shell.openExternal(await siteUrlNow());     // your everyday Chrome / browser
  await chrome.front(T);
  setTimeout(navState, 400);
  return true;
}

async function closeHelper() {
  if (!helper) return true;
  const c = await chrome.connect();
  for (const id of [helper.panelT]) if (id) await c.send('Target.closeTarget', { targetId: id }).catch(() => {});
  helper = null; send('helper', { open: false });
  return true;
}

// run the fill code in every frame of the page (forms inside iframes too)
async function inFrames(fnArgs) {
  if (!helper || !(await alive(helper.siteT))) throw new Error('The site window is closed. Press "Open the site" first.');
  const code = `(${pageFill.toString()})(${JSON.stringify(fnArgs.values || {})}, ${JSON.stringify(fnArgs.opt)})`;
  return chrome.evalFrames(helper.siteT, code);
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
  if (ok) await chrome.front(helper.siteT);
  return ok;
}

// put your logo / screenshots into the page's "upload" boxes (Chrome DevTools protocol, like a real file pick)
async function attachFiles(which) {
  if (!helper || !(await alive(helper.siteT))) throw new Error('The site window is closed.');
  const p = store.product(helper.pid);
  const logo = p.logo && fs.existsSync(p.logo) ? p.logo : null;
  const shots = (p.screenshots || []).filter((f) => fs.existsSync(f));
  if (!logo && !shots.length) throw new Error('Add a logo or screenshots to the product first.');
  const T = helper.siteT;
  const send2 = (m, prm) => chrome.page(T, m, prm);
  const { root } = await send2('DOM.getDocument', { depth: -1, pierce: true });
  const { nodeIds } = await send2('DOM.querySelectorAll', { nodeId: root.nodeId, selector: 'input[type=file]' });
  if (!nodeIds.length) return { count: 0, note: 'This page has no upload box yet (some sites show it after a click). Click "Upload" on the page, then try again.' };
  let count = 0; const used = [];
  for (const nodeId of nodeIds) {
    const { node } = await send2('DOM.describeNode', { nodeId });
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
    await send2('DOM.setFileInputFiles', { nodeId, files });
    used.push(...files); count++;
    if (which === 'logo') break;
  }
  return { count, files: used.map((f) => path.basename(f)) };
}

function nextInQueue() {
  if (!helper || !helper.queue.length) return false;
  const next = helper.queue.shift();
  return openSubmit(helper.pid, next, null, true);
}

// ------------------------------------------------------------------ one-click "website info" pages (opening the page creates it)
async function runAutoPages(pid, sids) {
  if (busy.auto) throw new Error('Already running.');
  const p = store.product(pid);
  if (!p || !p.website) throw new Error('Add your website to the product first.');
  busy.auto = true;
  const c = await chrome.connect();
  const T = await chrome.newWindow('about:blank');
  try { const { windowId } = await c.send('Browser.getWindowForTarget', { targetId: T }); await c.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } }); } catch (_) {}
  let done = 0, ok = 0;
  try {
    for (const sid of sids) {
      const s = siteById(sid); if (!s) continue;
      const url = siteUrl(s, p);
      let code = 0;
      try {
        await chrome.page(T, 'Page.navigate', { url }, 30000);
        const t0 = Date.now();
        while (Date.now() - t0 < 30000) {
          const r = await chrome.page(T, 'Runtime.evaluate', { expression: 'document.readyState', returnByValue: true }).catch(() => null);
          if (r && r.result && r.result.value === 'complete') break;
          await new Promise((res) => setTimeout(res, 500));
        }
        await new Promise((res) => setTimeout(res, 2500));          // let the site build its page
        const st = await chrome.page(T, 'Runtime.evaluate', { expression: "(performance.getEntriesByType('navigation')[0]||{}).responseStatus||0", returnByValue: true }).catch(() => null);
        code = (st && st.result && st.result.value) || 0;
      } catch (_) { /* counted as not good */ }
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
    await c.send('Target.closeTarget', { targetId: T }).catch(() => {});
    changed('progress');
  }
  return { done, ok };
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
  const fetchFn = (url, opts = {}) => fetch(url, { ...opts, headers: { 'user-agent': CHROME_UA, 'accept-language': 'en-US,en;q=0.9', ...(opts.headers || {}) } });
  try {
    await checkMany(fetchFn, jobs, (j, res, done, total) => {
      store.setRec(pid, j.sid, { check: res });
      send('check-progress', { sid: j.sid, res, done, total });
    }, 4);
  } finally { busy.checks = false; changed('progress'); }
  store.log(pid, null, `Checked ${jobs.length} listing pages`);
  return { count: jobs.length };
}


// ------------------------------------------------------------------ IPC over HTTP (127.0.0.1 only, secret token)
const HANDLERS = new Map();
function H(ch, fn) { HANDLERS.set(ch, fn); }

H('state', () => ({ settings: store.settings, products: store.products(), progress: store.data.progress, sites: allSites(), cats: CATS, statuses: STATUSES,
  activity: store.data.activity.slice(0, 60), version: app.getVersion(), data: DATA, dark: nativeTheme.shouldUseDarkColors, helper: helper ? { pid: helper.pid, sid: helper.sid } : null, busy }));
H('settings', (patch) => { const s = store.setSettings(patch); theme(); changed('settings'); return s; });
H('product-add', (f) => { const p = store.addProduct(f || {}); changed('products'); return p; });
H('product-update', (pid, patch) => { const p = store.updateProduct(pid, patch); changed('products'); return p; });
H('product-remove', (pid) => { store.removeProduct(pid); changed('products'); return true; });
H('product-duplicate', (pid) => { const p = store.product(pid); const { id, created, updated, ...rest } = p; const n = store.addProduct({ ...rest, name: p.name + ' (copy)' }); changed('products'); return n; });
H('pick-images', async (multi) => {
  const r = await dialog.showOpenDialog({ properties: multi ? ['openFile', 'multiSelections'] : ['openFile'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'ico'] }] });
  return r.canceled ? null : r.filePaths;
});
H('pick-installer', async () => {
  const r = await dialog.showOpenDialog({ properties: ['openFile'], title: 'Choose your installer', filters: [{ name: 'Installers', extensions: ['exe', 'msi', 'msix', 'zip'] }] });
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
H('helper-nav', (what, url) => helperNav(what, url));
H('helper-status', async (status, extra) => {
  if (!helper) throw new Error('The submit window is closed.');
  const patch = { status, ...(extra || {}) };
  if (status === 'listed' && !patch.listingUrl) { const u = await siteUrlNow(); if (u && !u.startsWith(siteById(helper.sid).home)) patch.listingUrl = u; }
  store.setRec(helper.pid, helper.sid, patch);
  const s = siteById(helper.sid); store.log(helper.pid, helper.sid, `${s.name}: ${status}`);
  changed('progress');
  return helperState();
});
H('helper-current-url', () => siteUrlNow());
H('helper-next', () => nextInQueue());
H('helper-close', () => closeHelper());

H('auto-run', (pid, sids) => runAutoPages(pid, sids));
H('checks-run', (pid, sids) => runChecks(pid, sids));

H('texts', (pid) => { const p = store.product(pid); return { lengths: lengths(p), en: valuesFor(p, { id: 'preview', lang: 'en' }, { utm: false }), zh: valuesFor(p, { id: 'preview', lang: 'zh' }, { utm: false }) }; });
H('pad-preview', (pid) => ex.pad(store.product(pid)));
H('pad-save', async (pid) => {
  const p = store.product(pid);
  const r = await dialog.showSaveDialog({ title: 'Save PAD file', defaultPath: path.join(app.getPath('desktop'), `${p.name.replace(/[^\w-]+/g, '_')}_pad.xml`), filters: [{ name: 'PAD XML', extensions: ['xml'] }] });
  if (r.canceled) return null;
  fs.writeFileSync(r.filePath, ex.pad(p), 'utf8');
  return r.filePath;
});
H('winget-save', async (pid) => {
  const p = store.product(pid);
  const r = await dialog.showOpenDialog({ title: 'Choose where to save the winget files', properties: ['openDirectory', 'createDirectory'], defaultPath: app.getPath('desktop') });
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
  const d = await dialog.showSaveDialog({ title: 'Save report', defaultPath: path.join(app.getPath('desktop'), `${p.name.replace(/[^\w-]+/g, '_')}_listings.csv`), filters: [{ name: 'CSV (Excel)', extensions: ['csv'] }] });
  if (d.canceled) return null;
  fs.writeFileSync(d.filePath, ex.csv(rows), 'utf8');
  return d.filePath;
});
H('backup-save', async () => {
  const d = await dialog.showSaveDialog({ title: 'Save a backup', defaultPath: path.join(app.getPath('documents'), `LaunchPad-backup-${new Date().toISOString().slice(0, 10)}.json`), filters: [{ name: 'Backup', extensions: ['json'] }] });
  if (d.canceled) return null;
  fs.writeFileSync(d.filePath, JSON.stringify(store.data, null, 1), 'utf8');
  return d.filePath;
});
H('backup-restore', async () => {
  const r = await dialog.showOpenDialog({ title: 'Restore a backup', properties: ['openFile'], filters: [{ name: 'Backup', extensions: ['json'] }] });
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
H('sites-logout', async () => { const c = await chrome.connect(); await c.send('Storage.clearCookies', {}); return true; });



// ------------------------------------------------------------------ theme
function theme() {
  const t = store.settings.theme;
  nativeTheme.themeSource = t === 'light' ? 'light' : t === 'dark' ? 'dark' : 'system';
  send('theme', { dark: nativeTheme.shouldUseDarkColors });
}
nativeTheme.on('updated', () => send('theme', { dark: nativeTheme.shouldUseDarkColors }));

// ------------------------------------------------------------------ the local server
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
function serve(req, res) {
  const host = req.headers.host || '';
  if (host !== base.replace('http://', '')) { res.writeHead(403); return res.end(); }          // blocks other sites (DNS rebinding)
  const u = new URL(req.url, base);
  const hdr = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
  if (u.pathname === '/events') {
    if (u.searchParams.get('t') !== TOKEN) { res.writeHead(403); return res.end(); }
    res.writeHead(200, { ...hdr, 'content-type': 'text/event-stream', connection: 'keep-alive' });
    res.write('retry: 1500\n\n');
    clients.add(res); req.on('close', () => clients.delete(res));
    return;
  }
  if (u.pathname.startsWith('/api/')) {
    if (req.method !== 'POST' || req.headers['x-lp'] !== TOKEN) { res.writeHead(403); return res.end(); }
    const fn = HANDLERS.get(u.pathname.slice(5));
    let body = '';
    req.on('data', (d) => { body += d; if (body.length > 5e6) req.destroy(); });
    req.on('end', async () => {
      let out;
      try { if (!fn) throw new Error('Unknown action.'); const args = body ? JSON.parse(body) : []; out = { ok: true, data: await fn(...(Array.isArray(args) ? args : [])) }; }
      catch (err) { out = { ok: false, error: String(err && err.message || err) }; }
      res.writeHead(200, { ...hdr, 'content-type': 'application/json' });
      res.end(JSON.stringify(out === undefined ? null : out, (k, v) => (v === undefined ? null : v)));
    });
    return;
  }
  if (u.pathname === '/' ) { res.writeHead(302, { location: '/ui/index.html' }); return res.end(); }
  const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
  const file = path.normalize(path.join(__dirname, rel));
  const okDir = file.startsWith(UI + path.sep) || file.startsWith(path.join(__dirname, 'assets') + path.sep);
  if (!okDir || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { ...hdr, 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}

function listen() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer(serve);
    const tryPort = (port) => {
      srv.once('error', (e) => { if (port) tryPort(0); else reject(e); });
      srv.listen(port, '127.0.0.1', () => { base = `http://127.0.0.1:${srv.address().port}`; resolve(srv); });
    };
    tryPort(Number(process.env.LP_PORT) || 47615);
  });
}

// ------------------------------------------------------------------ start: open LaunchPad in Chrome
async function openMain() {
  if (mainT && await alive(mainT).catch(() => false)) { await chrome.front(mainT); return; }
  const wa = screen.getPrimaryDisplay().workArea;
  const w = Math.min(1380, wa.width), h = Math.min(880, wa.height);
  chrome.launch([`--app=${pageUrl('index.html')}`, `--window-size=${w},${h}`, `--window-position=${wa.x + Math.round((wa.width - w) / 2)},${wa.y + Math.round((wa.height - h) / 2)}`]);
  await chrome.connect();
  const t = await chrome.waitTarget((x) => x.url.startsWith(`${base}/ui/index.html`) && (!helper || x.targetId !== helper.panelT));
  if (t) mainT = t.targetId;
}

async function start() {
  seed(); theme();
  await listen();
  await openMain();
  const c = await chrome.connect();
  c.on((method, prm) => {
    if (method === 'closed') { store.save(true); app.quit(); return; }                        // Chrome closed
    if (method === 'Target.targetDestroyed') {
      if (prm.targetId === mainT) { mainT = null; closeHelper().catch(() => {}).finally(() => { store.save(true); setTimeout(() => app.quit(), 300); }); }  // you closed LaunchPad
      else if (helper && prm.targetId === helper.panelT) { helper.panelT = null; }
      else if (helper && prm.targetId === helper.siteT) navState();
    }
    if (method === 'Target.targetInfoChanged' && helper && prm.targetInfo && prm.targetInfo.targetId === helper.siteT) navState();
  });
}

app.on('second-instance', () => { openMain().catch(() => {}); });
app.whenReady().then(() => start().catch((e) => {
  dialog.showErrorBox('LaunchPad', String(e && e.message || e));
  app.quit();
}));
app.on('window-all-closed', () => { /* LaunchPad has no windows of its own: it lives in Chrome */ });
app.on('before-quit', () => store.save(true));
