'use strict';
// Everything you enter, saved in %APPDATA%\LaunchPad\data.json.
// Atomic writes (a crash never leaves half a file) + one safety copy per day (last 7 kept).
const fs = require('fs');
const path = require('path');
const { readJson, writeAtomic, id } = require('./util');

const STATUSES = ['todo', 'doing', 'submitted', 'listed', 'rejected', 'skipped'];

const PRODUCT_FIELDS = ['name', 'nameZh', 'tagline', 'taglineZh', 'short', 'shortZh', 'long', 'longZh', 'website', 'downloadUrl', 'pricingUrl',
  'version', 'releaseDate', 'category', 'tags', 'tagsZh', 'pricing', 'price', 'platforms', 'license', 'languages', 'installerPath', 'fileSizeMB',
  'publisher', 'contactName', 'email', 'country', 'telegram', 'twitter', 'github', 'youtube', 'logo', 'logoUrl', 'screenshots', 'screenshotUrl',
  'releaseNotes', 'competitors', 'color', 'padUrl', 'wingetId', 'installerType', 'installerUrl'];

const DEFAULTS = {
  version: 1,
  settings: { theme: 'dark', utm: true, showPaid: true, followUpDays: 14, lastProduct: null, firstRun: true },
  products: [],
  progress: {},        // productId -> siteId -> { status, at, updated, listingUrl, note, account, history:[{s,at}], check }
  customSites: [],     // sites you add yourself
  siteEdits: {},       // siteId -> { url, tip, hidden }
  activity: [],        // [{ at, product, site, text }]
};

class Store {
  constructor(dir) {
    this.dir = dir;
    this.file = path.join(dir, 'data.json');
    let d = readJson(this.file);
    if (!d || typeof d !== 'object') d = this.newest();      // broken file: use the latest safety copy
    this.data = d && typeof d === 'object' ? { ...clone(DEFAULTS), ...d, settings: { ...DEFAULTS.settings, ...(d.settings || {}) } } : clone(DEFAULTS);
    for (const k of ['products', 'customSites', 'activity']) if (!Array.isArray(this.data[k])) this.data[k] = [];
    for (const k of ['progress', 'siteEdits']) if (!this.data[k] || typeof this.data[k] !== 'object') this.data[k] = {};
    this.timer = null;
  }
  newest() {
    try {
      const dir = path.join(this.dir, 'backups');
      const files = fs.readdirSync(dir).filter((f) => /^data-\d{4}-\d\d-\d\d\.json$/.test(f)).sort().reverse();
      for (const f of files) { const d = readJson(path.join(dir, f)); if (d) return d; }
    } catch (_) {}
    return null;
  }
  save(now = false) {
    clearTimeout(this.timer);
    const write = () => {
      try {
        const text = JSON.stringify(this.data, null, 1);
        writeAtomic(this.file, text);
        const day = new Date().toISOString().slice(0, 10);
        const dir = path.join(this.dir, 'backups');
        const snap = path.join(dir, `data-${day}.json`);
        if (!fs.existsSync(snap)) {
          writeAtomic(snap, text);
          const old = fs.readdirSync(dir).filter((f) => /^data-.*\.json$/.test(f)).sort().reverse().slice(7);
          for (const f of old) fs.rmSync(path.join(dir, f), { force: true });
        }
      } catch (_) { /* the next save tries again */ }
    };
    if (now) write(); else this.timer = setTimeout(write, 250);
  }
  get settings() { return this.data.settings; }
  setSettings(patch) { Object.assign(this.data.settings, patch || {}); this.save(); return this.data.settings; }

  // ---------------- products
  products() { return this.data.products; }
  product(pid) { return this.data.products.find((p) => p.id === pid) || null; }
  addProduct(fields) {
    const p = { id: id(), created: Date.now(), screenshots: [], ...clean(fields) };
    if (!p.name) p.name = 'New product';
    this.data.products.push(p);
    this.data.progress[p.id] = {};
    this.data.settings.lastProduct = p.id;
    this.save();
    return p;
  }
  updateProduct(pid, patch) {
    const p = this.product(pid);
    if (!p) throw new Error('Product not found.');
    Object.assign(p, clean(patch));
    p.updated = Date.now();
    this.save();
    return p;
  }
  removeProduct(pid) {
    this.data.products = this.data.products.filter((p) => p.id !== pid);
    delete this.data.progress[pid];
    if (this.data.settings.lastProduct === pid) this.data.settings.lastProduct = this.data.products[0] ? this.data.products[0].id : null;
    this.save();
  }

  // ---------------- progress
  rec(pid, sid) { return ((this.data.progress[pid] || {})[sid]) || null; }
  setRec(pid, sid, patch) {
    if (!this.product(pid)) throw new Error('Product not found.');
    const all = this.data.progress[pid] || (this.data.progress[pid] = {});
    const r = all[sid] || (all[sid] = { status: 'todo', history: [] });
    if (patch.status && !STATUSES.includes(patch.status)) throw new Error('Unknown status.');
    const was = r.status;
    for (const k of ['status', 'listingUrl', 'note', 'account', 'check']) if (patch[k] !== undefined) r[k] = patch[k];
    r.updated = Date.now();
    if (patch.status && patch.status !== was) {
      r.at = Date.now();
      r.history = [...(r.history || []), { s: patch.status, at: r.at }].slice(-20);
      if (patch.status === 'submitted' && !r.submittedAt) r.submittedAt = r.at;
      if (patch.status === 'listed') r.listedAt = r.at;
    }
    this.save();
    return r;
  }
  log(pid, sid, text) {
    this.data.activity.unshift({ at: Date.now(), product: pid, site: sid, text });
    this.data.activity.length = Math.min(this.data.activity.length, 300);
    this.save();
  }

  // ---------------- sites
  addSite(s) {
    const site = { id: 'my-' + id(), name: s.name, cat: s.cat || 'directory', url: s.url, home: s.home || '', tier: +s.tier || 2, kind: s.kind || 'form', cost: s.cost || 'free', acc: s.acc !== false, lang: s.lang || 'en', tip: s.tip || '', custom: true };
    this.data.customSites.push(site);
    this.save();
    return site;
  }
  editSite(sid, patch) {
    const own = this.data.customSites.find((s) => s.id === sid);
    if (own) Object.assign(own, patch);
    else this.data.siteEdits[sid] = { ...(this.data.siteEdits[sid] || {}), ...patch };
    this.save();
  }
  removeSite(sid) {
    this.data.customSites = this.data.customSites.filter((s) => s.id !== sid);
    for (const pid of Object.keys(this.data.progress)) delete this.data.progress[pid][sid];
    this.save();
  }
}

function clean(o) {
  const out = {};
  for (const k of PRODUCT_FIELDS) {
    if (o[k] === undefined) continue;
    if (k === 'screenshots') out[k] = Array.isArray(o[k]) ? o[k].filter((x) => typeof x === 'string').slice(0, 12) : [];
    else out[k] = typeof o[k] === 'string' ? o[k] : o[k] == null ? '' : String(o[k]);
  }
  return out;
}
const clone = (o) => JSON.parse(JSON.stringify(o));

module.exports = { Store, STATUSES, PRODUCT_FIELDS };
