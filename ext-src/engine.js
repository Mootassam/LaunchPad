'use strict';
/* global LPLIB */
// LaunchPad engine inside Chrome: your products + progress (chrome.storage), the site tabs, fill / upload,
// link checks. Runs in the extension's background worker; the pages call it through chrome.runtime messages.
const L = LPLIB;
const { Store, STATUSES, CATS, SITES, valuesFor, COPY_FIELDS, lengths, domainOf, pageFill, checkMany, ex } = L;

let store = null; let loading = null;
const busy = { checks: false, auto: false };
let helper = null;               // { pid, sid, queue, tabId, windowId }

L.saveText = (text) => { chrome.storage.local.set({ lpdata: text }); };
function load() {
  if (store) return Promise.resolve(store);
  if (!loading) loading = chrome.storage.local.get(['lpdata']).then(async (r) => { L.initText = r.lpdata || null; store = new Store('lp'); await seed(); return store; });
  return loading;
}
// first run: GlotChat with all its details, logo and pictures, ready to list
async function dataUrl(file) {
  const res = await fetch(chrome.runtime.getURL(file));
  const type = res.headers.get('content-type') || (/\.png$/.test(file) ? 'image/png' : 'image/jpeg');
  const bytes = new Uint8Array(await res.arrayBuffer());
  let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return `data:${type.split(';')[0]};base64,${btoa(bin)}`;
}
async function seed() {
  if (!self.LP_SEED || store.products().length || !store.settings.firstRun) return;
  const { _logo, _shots, _sha, ...fields } = self.LP_SEED;
  const logo = await dataUrl(_logo).catch(() => '');
  const shots = []; for (const f of _shots) { const d = await dataUrl(f).catch(() => ''); if (d) shots.push(d); }
  store.addProduct({ ...fields, logo, screenshots: shots });
  store.setSettings({ firstRun: false, installerShas: { [fields.installerPath]: _sha } });
  store.save(true);
}
async function getHelper() {
  if (helper) return helper;
  const r = await chrome.storage.session.get('helper');
  helper = r.helper || null;
  return helper;
}
const saveHelper = () => chrome.storage.session.set({ helper });
const send = (ch, data) => { chrome.runtime.sendMessage({ lpEvent: ch, data }).catch(() => {}); };
const changed = (what) => send('changed', what);

// ------------------------------------------------------------------ sites
function allSites() {
  const edits = store.data.siteEdits; const out = [];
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
const isWeb = (u) => /^https?:\/\//i.test(u || '');

// ------------------------------------------------------------------ the site tab + the side panel
async function tabOf(h) {
  if (!h) return null;
  try { return await chrome.tabs.get(h.tabId); } catch (_) { return null; }
}
async function openSubmit(pid, sid, queue, closeOld, windowId) {
  const p = store.product(pid); const s = siteById(sid);
  if (!p) throw new Error('Choose a product first.');
  if (!s) throw new Error('Site not found.');
  const h = (await getHelper()) || { queue: [] };
  h.pid = pid; h.sid = sid;
  if (Array.isArray(queue)) h.queue = queue.filter((x) => x !== sid);
  const url = siteUrl(s, p);
  const old = await tabOf(h);
  let tab;
  if (old) {                     // a new tab next to the last one: a form you already filled is never lost
    tab = await chrome.tabs.create({ url, windowId: old.windowId, index: old.index + 1, active: true });
    if (closeOld) chrome.tabs.remove(old.id).catch(() => {});
  } else tab = await chrome.tabs.create(windowId ? { url, windowId, active: true } : { url, active: true });
  h.tabId = tab.id; h.windowId = tab.windowId;
  helper = h; await saveHelper();
  const r = store.rec(pid, sid);
  if (!r || r.status === 'todo') { store.setRec(pid, sid, { status: 'doing' }); store.log(pid, sid, 'Opened'); changed('progress'); }
  send('helper-load', helperState());
  send('helper', { open: true, pid, sid });
  return { windowId: tab.windowId };
}

function helperState() {
  if (!helper) return null;
  const p = store.product(helper.pid); const s = siteById(helper.sid);
  if (!p || !s) return null;
  const v = valuesFor(p, s, { utm: store.settings.utm });
  return {
    product: { id: p.id, name: p.name, logo: p.logo, color: p.color, screenshots: p.screenshots || [], hasLogo: /^data:image\//.test(p.logo || '') },
    site: s, cat: CATS[s.cat], rec: store.rec(p.id, s.id) || { status: 'todo' },
    fields: COPY_FIELDS.filter(([k]) => v[k]).map(([k, label]) => ({ k, label, v: v[k] })),
    queue: (helper.queue || []).map((x) => { const q = siteById(x); return q ? { id: q.id, name: q.name } : null; }).filter(Boolean),
    dark: false,
  };
}

async function navState() {
  const h = await getHelper(); if (!h) return;
  const t = await tabOf(h);
  if (!t) return send('nav', { url: '', error: 'The site tab was closed. Press the house button to open it again.' });
  send('nav', { url: t.url || t.pendingUrl || '', title: t.title, googleBlocked: false, back: true, fwd: true, loading: t.status === 'loading' });
}
// the panel works on the tab you are looking at (after a login popup or a link, it follows you)
chrome.tabs.onActivated.addListener(async ({ tabId, windowId }) => {
  const h = await getHelper(); if (!h || h.windowId !== windowId || h.tabId === tabId) return;
  const t = await chrome.tabs.get(tabId).catch(() => null);
  if (t && isWeb(t.url)) { h.tabId = tabId; await saveHelper(); navState(); }
});
chrome.tabs.onUpdated.addListener(async (tabId) => { const h = await getHelper(); if (h && h.tabId === tabId) navState(); });
chrome.tabs.onRemoved.addListener(async (tabId) => { const h = await getHelper(); if (h && h.tabId === tabId) navState(); });

async function liveTab() {
  const h = await getHelper();
  if (!h) throw new Error('Press Start on a site first.');
  const t = await tabOf(h);
  if (!t) throw new Error('The site tab was closed. Press the house button to open it again.');
  if (!isWeb(t.url)) throw new Error('This tab is not a website.');
  return t;
}

async function inFrames(values, opt) {
  const t = await liveTab();
  const res = await chrome.scripting.executeScript({ target: { tabId: t.id, allFrames: true }, world: 'ISOLATED', func: pageFill, args: [values || {}, opt] });
  return res.map((r) => r.result).filter(Boolean);
}
async function fillPage(overwrite) {
  await getHelper();
  const p = store.product(helper.pid); const s = siteById(helper.sid);
  const v = valuesFor(p, s, { utm: store.settings.utm });
  const res = await inFrames(v, { mode: 'fill', overwrite: !!overwrite });
  const out = { filled: [], missed: [], files: 0 };
  for (const r of res) { out.filled.push(...(r.filled || [])); out.missed.push(...(r.missed || [])); out.files += r.files || 0; }
  return out;
}
async function insertValue(text) {
  const res = await inFrames({}, { mode: 'insert', text: String(text || '') });
  return res.some((r) => r.inserted);
}

// runs inside the site: puts your images into its upload boxes like a real file pick
function pageAttach(which, logo, shots) {
  const inputs = [...document.querySelectorAll('input[type=file]')];
  if (!inputs.length) return { count: 0 };
  const toFile = (f) => {
    const [head, b64] = f.data.split(','); const mime = (head.match(/data:([^;]+)/) || [])[1] || 'image/png';
    const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new File([u], f.name, { type: mime, lastModified: Date.now() });
  };
  let count = 0; const used = [];
  for (const el of inputs) {
    if (el.disabled) continue;
    const accept = (el.getAttribute('accept') || '').toLowerCase();
    if (accept && !/image|png|jpe?g|webp|\*/.test(accept)) continue;                    // not an image box
    const hint = `${el.name || ''} ${el.id || ''} ${accept} ${el.getAttribute('aria-label') || ''} ${el.className || ''}`.toLowerCase();
    const isLogo = /logo|icon|avatar|thumb/.test(hint);
    let files;
    if (which === 'logo' || (which === 'auto' && isLogo)) files = logo ? [logo] : shots.slice(0, 1);
    else files = shots.length ? (el.multiple ? shots : [shots[used.length % shots.length]]) : logo ? [logo] : [];
    if (!files.length) continue;
    const dt = new DataTransfer(); for (const f of files) dt.items.add(toFile(f));
    el.files = dt.files;
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    used.push(...files.map((f) => f.name)); count++;
    if (which === 'logo') break;
  }
  return { count, files: used };
}
async function attachFiles(which) {
  const t = await liveTab();
  const p = store.product(helper.pid);
  const ext = (d) => ((d.match(/^data:image\/(\w+)/) || [])[1] || 'png').replace('jpeg', 'jpg');
  const logo = /^data:image\//.test(p.logo || '') ? { name: `${slug(p.name)}-logo.${ext(p.logo)}`, data: p.logo } : null;
  const shots = (p.screenshots || []).filter((d) => /^data:image\//.test(d)).map((d, i) => ({ name: `${slug(p.name)}-screenshot-${i + 1}.${ext(d)}`, data: d }));
  if (!logo && !shots.length) throw new Error('Add a logo or screenshots to the product first (Product info → Images).');
  const res = await chrome.scripting.executeScript({ target: { tabId: t.id, allFrames: true }, world: 'ISOLATED', func: pageAttach, args: [which, logo, shots] });
  let count = 0; const files = [];
  for (const r of res) if (r.result) { count += r.result.count; files.push(...(r.result.files || [])); }
  if (!count) return { count: 0, note: 'This page has no upload box yet (some sites show it after a click). Click "Upload" on the page, then try again.' };
  return { count, files };
}
const slug = (s) => String(s || 'app').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'app';

async function helperNav(what, url) {
  const h = await getHelper(); if (!h) return false;
  const p = store.product(h.pid); const s = siteById(h.sid);
  const t = await tabOf(h);
  if (what === 'home' && !t) { await openSubmit(h.pid, h.sid, null, false, h.windowId); return true; }
  if (!t) throw new Error('The site tab was closed. Press the house button to open it again.');
  if (what === 'back') await chrome.tabs.goBack(t.id).catch(() => {});
  else if (what === 'fwd') await chrome.tabs.goForward(t.id).catch(() => {});
  else if (what === 'reload') await chrome.tabs.reload(t.id);
  else if (what === 'home') await chrome.tabs.update(t.id, { url: siteUrl(s, p) });
  else if (what === 'go' && url) await chrome.tabs.update(t.id, { url: /^https?:\/\//i.test(url) ? url : 'https://' + url });
  await chrome.tabs.update(t.id, { active: true }); await chrome.windows.update(t.windowId, { focused: true }).catch(() => {});
  return true;
}

async function nextInQueue() {
  const h = await getHelper();
  if (!h || !(h.queue || []).length) return false;
  const next = h.queue.shift();
  return openSubmit(h.pid, next, null, true, h.windowId);
}

// ------------------------------------------------------------------ one-click "website info" pages (opening the page creates it)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function runAutoPages(pid, sids) {
  if (busy.auto) throw new Error('Already running.');
  const p = store.product(pid);
  if (!p || !p.website) throw new Error('Add your website to the product first.');
  busy.auto = true;
  const w = await chrome.windows.create({ url: 'about:blank', state: 'minimized', focused: false });
  const tabId = w.tabs[0].id;
  let done = 0, ok = 0;
  try {
    for (const sid of sids) {
      const s = siteById(sid); if (!s) continue;
      const url = siteUrl(s, p);
      let code = 0;
      try {
        await chrome.tabs.update(tabId, { url });
        await sleep(800);
        const t0 = Date.now();
        while (Date.now() - t0 < 30000) { const t = await chrome.tabs.get(tabId); if (t.status === 'complete') break; await sleep(500); }
        await sleep(2500);                                        // let the site build its page
        const [r] = await chrome.scripting.executeScript({ target: { tabId }, func: () => (performance.getEntriesByType('navigation')[0] || {}).responseStatus || 0 });
        code = (r && r.result) || 0;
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
    chrome.windows.remove(w.id).catch(() => {});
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
  const jobs = (sids && sids.length ? sids : Object.keys(all)).map((sid) => ({ sid, rec: all[sid] })).filter((j) => j.rec && isWeb(j.rec.listingUrl))
    .map((j) => ({ ...j, url: j.rec.listingUrl, product: p }));
  if (!jobs.length) throw new Error('No listing links yet. When a site lists you, paste the link to your page there.');
  busy.checks = true;
  const fetchFn = (url, opts = {}) => { const headers = { ...(opts.headers || {}) }; delete headers['user-agent']; return fetch(url, { ...opts, headers, credentials: 'omit' }); };
  try {
    await checkMany(fetchFn, jobs, (j, res, done, total) => { store.setRec(pid, j.sid, { check: res }); send('check-progress', { sid: j.sid, res, done, total }); }, 4);
  } finally { busy.checks = false; changed('progress'); }
  store.log(pid, null, `Checked ${jobs.length} listing pages`);
  return { count: jobs.length };
}

// ------------------------------------------------------------------ actions the pages can call
const H = new Map();
const on = (ch, fn) => H.set(ch, fn);
const fileName = (p, tail) => `${String(p.name || 'app').replace(/[^\w-]+/g, '_')}${tail}`;

on('state', async () => ({ settings: store.settings, products: store.products(), progress: store.data.progress, sites: allSites(), cats: CATS, statuses: STATUSES,
  activity: store.data.activity.slice(0, 60), version: chrome.runtime.getManifest().version, data: 'Saved inside Chrome (LaunchPad extension). Make a backup from time to time.',
  dark: false, helper: (await getHelper()) ? { pid: helper.pid, sid: helper.sid } : null, busy }));
on('settings', (patch) => { const s = store.setSettings(patch); changed('settings'); return s; });
on('product-add', (f) => { const p = store.addProduct(f || {}); changed('products'); return p; });
on('product-update', (pid, patch) => { const p = store.updateProduct(pid, patch); changed('products'); return p; });
on('product-remove', (pid) => { store.removeProduct(pid); changed('products'); return true; });
on('product-duplicate', (pid) => { const p = store.product(pid); const { id, created, updated, ...rest } = p; const n = store.addProduct({ ...rest, name: p.name + ' (copy)' }); changed('products'); return n; });
on('installer-sha', (name, sha) => { store.setSettings({ installerShas: { ...(store.settings.installerShas || {}), [name]: sha } }); return true; });

on('rec-set', (pid, sid, patch) => { const r = store.setRec(pid, sid, patch || {}); if (patch && patch.status) { const s = siteById(sid); store.log(pid, sid, `${s ? s.name : sid}: ${patch.status}`); } changed('progress'); return r; });
on('rec-bulk', (pid, sids, status) => { for (const sid of sids) store.setRec(pid, sid, { status }); store.log(pid, null, `${sids.length} sites marked ${status}`); changed('progress'); return sids.length; });
on('site-add', (s) => { if (!s || !s.name || !isWeb(s.url)) throw new Error('Give the site a name and a link that starts with https://'); const site = store.addSite(s); changed('sites'); return site; });
on('site-edit', (sid, patch) => { const allowed = {}; for (const k of ['url', 'tip', 'hidden', 'name', 'cat', 'tier', 'kind', 'cost', 'lang']) if (patch[k] !== undefined) allowed[k] = patch[k]; store.editSite(sid, allowed); changed('sites'); return true; });
on('site-reset', (sid) => { delete store.data.siteEdits[sid]; store.save(); changed('sites'); return true; });
on('site-remove', (sid) => { store.removeSite(sid); changed('sites'); return true; });

on('open-submit', (pid, sid, queue, windowId) => openSubmit(pid, sid, queue, false, windowId));
on('helper-state', async () => { await getHelper(); setTimeout(navState, 50); return helperState(); });
on('helper-fill', (overwrite) => fillPage(overwrite));
on('helper-clear', async () => { await inFrames({}, { mode: 'clear' }); return true; });
on('helper-insert', (text) => insertValue(text));
on('helper-attach', (which) => attachFiles(which || 'auto'));
on('helper-nav', (what, url) => helperNav(what, url));
on('helper-status', async (status, extra) => {
  const h = await getHelper(); if (!h) throw new Error('Press Start on a site first.');
  const patch = { status, ...(extra || {}) };
  if (status === 'listed' && !patch.listingUrl) { const t = await tabOf(h); const u = t && t.url; if (u && !u.startsWith(siteById(h.sid).home)) patch.listingUrl = u; }
  store.setRec(h.pid, h.sid, patch);
  const s = siteById(h.sid); store.log(h.pid, h.sid, `${s.name}: ${status}`);
  changed('progress');
  return helperState();
});
on('helper-current-url', async () => { const t = await tabOf(await getHelper()); return t ? t.url : ''; });
on('helper-next', () => nextInQueue());
on('helper-close', async () => { helper = null; await saveHelper(); send('helper', { open: false }); return true; });

on('auto-run', (pid, sids) => runAutoPages(pid, sids));
on('checks-run', (pid, sids) => runChecks(pid, sids));

on('texts', (pid) => { const p = store.product(pid); return { lengths: lengths(p), en: valuesFor(p, { id: 'preview', lang: 'en' }, { utm: false }), zh: valuesFor(p, { id: 'preview', lang: 'zh' }, { utm: false }) }; });
on('pad-preview', (pid) => ex.pad(store.product(pid)));
on('pad-file', (pid) => { const p = store.product(pid); return { name: fileName(p, '_pad.xml'), text: ex.pad(p), type: 'application/xml' }; });
on('winget-files', async (pid) => {
  const p = store.product(pid);
  const sha = (store.settings.installerShas || {})[p.installerPath || ''];
  L.sha = sha || ''; L.out = {};
  const r = await ex.winget({ ...p, installerPath: sha ? 'sha256:' + p.installerPath : '' }, 'winget');
  if (!r.ok) return r;
  return { ...r, dir: 'Downloads', out: Object.entries(L.out).map(([f, text]) => ({ name: f.split('/').pop(), text })) };
});
on('csv-file', (pid) => {
  const p = store.product(pid); const recs = store.data.progress[pid] || {};
  const rows = [['Site', 'Category', 'Value', 'Cost', 'Status', 'Updated', 'Listing URL', 'Backlink', 'Version shown', 'Note', 'Site URL']];
  for (const s of allSites()) {
    const r = recs[s.id] || {};
    rows.push([s.name, (CATS[s.cat] || {}).name || s.cat, ['', 'High', 'Good', 'Small'][s.tier] || '', s.cost, r.status || 'todo', r.updated ? new Date(r.updated).toISOString().slice(0, 10) : '', r.listingUrl || '', r.check ? (r.check.backlink || r.check.state) : '', r.check ? r.check.version || '' : '', r.note || '', siteUrl(s, p)]);
  }
  return { name: fileName(p, '_listings.csv'), text: ex.csv(rows), type: 'text/csv' };
});
on('backup-file', () => ({ name: `LaunchPad-backup-${new Date().toISOString().slice(0, 10)}.json`, text: JSON.stringify(store.data, null, 1), type: 'application/json' }));
on('backup-import', (text) => {
  const d = JSON.parse(String(text || '').replace(/^\uFEFF/, ''));
  if (!d || !Array.isArray(d.products) || typeof d.progress !== 'object') throw new Error('This is not a LaunchPad backup.');
  chrome.storage.local.set({ lpdataBeforeRestore: JSON.stringify(store.data) });
  store.data = { ...store.data, ...d, settings: { ...store.data.settings, ...(d.settings || {}), firstRun: false } };
  store.save(true);
  changed('all');
  return true;
});
on('open-url', (url) => { if (isWeb(url)) chrome.tabs.create({ url }); return true; });
on('open-dashboard', () => openDashboard());

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || !msg.ch || msg.lpEvent) return false;
  (async () => {
    try {
      await load();
      const fn = H.get(msg.ch);
      if (!fn) throw new Error('Unknown action: ' + msg.ch);
      reply({ ok: true, data: await fn(...(msg.args || [])) });
    } catch (err) { reply({ ok: false, error: String(err && err.message || err) }); }
  })();
  return true;
});

// the toolbar button opens LaunchPad (one tab, reused)
async function openDashboard() {
  const url = chrome.runtime.getURL('ui/index.html');
  const [t] = await chrome.tabs.query({ url });
  if (t) { await chrome.tabs.update(t.id, { active: true }); await chrome.windows.update(t.windowId, { focused: true }); return true; }
  await chrome.tabs.create({ url });
  return true;
}
chrome.action.onClicked.addListener(() => { openDashboard(); });
chrome.runtime.onInstalled.addListener((d) => { if (d.reason === 'install') openDashboard(); });
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch(() => {});
