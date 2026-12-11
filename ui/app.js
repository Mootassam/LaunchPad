'use strict';
/* global lp, esc, I, toast, ago, favicon, STATUS, KIND, COST, initial, colorOf, debounce, busyBtn */
// LaunchPad main window.

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const view = $('#view');

let S = null;                          // state from the engine
const ui = {
  page: 'dashboard', pid: null, drawer: null, sel: new Set(), lang: 'en', imgCache: new Map(),
  f: { cat: 'all', status: 'all', q: '', cost: 'all', lang: 'all', sort: 'value', dir: 1 },
  checking: null, auto: null,
};
const CAT_ORDER = ['download', 'store', 'directory', 'launch', 'chinese', 'search', 'ai', 'stats', 'profile', 'community'];
const COST_RANK = { free: 0, freemium: 1, paid: 2 };
const KIND_RANK = { form: 0, account: 0, repo: 1, email: 2, post: 3, auto: 4 };

// ------------------------------------------------------------------ data helpers
const product = () => S.products.find((p) => p.id === ui.pid) || null;
const sites = () => S.sites.filter((s) => !s.hidden && (S.settings.showPaid || s.cost !== 'paid'));
const recOf = (sid, pid = ui.pid) => ((S.progress[pid] || {})[sid]) || { status: 'todo' };
const siteById = (sid) => S.sites.find((s) => s.id === sid);
function counts(pid = ui.pid) {
  const c = { todo: 0, doing: 0, submitted: 0, listed: 0, rejected: 0, skipped: 0, total: 0 };
  for (const s of sites()) { c[recOf(s.id, pid).status]++; c.total++; }
  c.active = c.total - c.skipped;
  return c;
}
function priority(a, b) {
  return a.tier - b.tier || COST_RANK[a.cost] - COST_RANK[b.cost] || (KIND_RANK[a.kind] || 0) - (KIND_RANK[b.kind] || 0) || CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat) || a.name.localeCompare(b.name);
}
function nextSites(n = 6) {
  return sites().filter((s) => recOf(s.id).status === 'todo' && s.kind !== 'auto' && s.cost !== 'paid').sort(priority).slice(0, n);   // never paid ones
}
function followUps() {
  const days = +S.settings.followUpDays || 14;
  return sites().map((s) => ({ s, r: recOf(s.id) })).filter(({ r }) => r.status === 'submitted' && r.at && Date.now() - r.at > days * 86400000).sort((a, b) => a.r.at - b.r.at);
}
function completeness(p) {
  const need = [['name', 'Name'], ['tagline', 'Tagline'], ['short', 'Short description'], ['long', 'Full description'], ['website', 'Website'], ['downloadUrl', 'Download link'], ['email', 'Email'], ['version', 'Version'], ['category', 'Category'], ['tags', 'Tags'], ['pricing', 'Pricing'], ['logo', 'Logo'], ['contactName', 'Your name']];
  const missing = need.filter(([k]) => !String(p[k] || '').trim()).map(([, l]) => l);
  if (!(p.screenshots || []).length) missing.push('Screenshots');
  return { pct: Math.round(100 * (need.length + 1 - missing.length) / (need.length + 1)), missing };
}

async function refresh() {
  S = await lp.state();
  document.documentElement.dataset.theme = S.dark ? 'dark' : 'light';
  if (!ui.pid || !S.products.some((p) => p.id === ui.pid)) ui.pid = S.settings.lastProduct && S.products.some((p) => p.id === S.settings.lastProduct) ? S.settings.lastProduct : (S.products[0] || {}).id || null;
}

// ------------------------------------------------------------------ sidebar
function renderSide() {
  $('#prodList').innerHTML = S.products.map((p) => {
    const c = counts(p.id);
    const pct = c.active ? Math.round(100 * c.listed / c.active) : 0;
    return `<button class="prod ${p.id === ui.pid ? 'on' : ''}" data-prod="${p.id}">
      ${avatar(p)}
      <div class="grow"><div class="nm ellipsis">${esc(p.name)}</div><div class="bar"><i style="width:${pct}%"></i></div></div></button>`;
  }).join('') || `<div class="faint" style="padding:6px 12px;font-size:12.5px">No product yet.</div>`;
  const c = ui.pid ? counts() : null;
  const items = [
    ['dashboard', 'home', 'Overview'],
    ['sites', 'grid', 'Sites', c ? c.total : ''],
    ['product', 'box', 'Product info'],
    ['toolkit', 'tool', 'Toolkit'],
    ['checks', 'shield', 'Link checks', c ? c.listed || '' : ''],
  ];
  $('#nav').innerHTML = items.map(([id, ic, label, n]) => `<button class="nav-item ${ui.page === id ? 'on' : ''}" data-page="${id}">${I(ic)}${label}${n !== '' && n != null ? `<span class="count">${n}</span>` : ''}</button>`).join('');
  $$('.side-foot .nav-item').forEach((b) => b.classList.toggle('on', ui.page === b.dataset.page));
}
function avatar(p, cls = '') {
  const url = p.logo ? ui.imgCache.get(p.logo) : null;
  if (p.logo && !ui.imgCache.has(p.logo)) { ui.imgCache.set(p.logo, null); lp.imageUrl(p.logo).then((d) => { ui.imgCache.set(p.logo, d); if (d) $$(`[data-av="${CSS.escape(p.id)}"]`).forEach((el) => { el.innerHTML = `<img src="${d}" alt="">`; }); }).catch(() => {}); }
  return `<div class="avatar ${cls}" data-av="${esc(p.id)}" style="background:${url ? 'transparent' : esc(p.color || colorOf(p.name))}">${url ? `<img src="${url}" alt="">` : esc(initial(p.name))}</div>`;
}

// ------------------------------------------------------------------ router
const PAGES = { dashboard: pDashboard, sites: pSites, product: pProduct, toolkit: pToolkit, checks: pChecks, settings: pSettings };
function go(page, opts = {}) {
  if (page !== ui.page) ui.sel.clear();
  ui.page = page;
  Object.assign(ui.f, opts.f || {});
  render(true);
}
function render(scrollTop) {
  if (after._productCleanup) { after._productCleanup(); after._productCleanup = null; }   // the product form's listeners
  renderSide();
  const crumbs = { dashboard: 'Overview', sites: 'Sites', product: 'Product info', toolkit: 'Toolkit', checks: 'Link checks', settings: 'Settings' };
  const p = product();
  $('#crumb').innerHTML = `${p && ui.page !== 'settings' ? `<b>${esc(p.name)}</b>${I('fwd', 'sm')}` : ''}${crumbs[ui.page]}`;
  if (!p && ui.page !== 'settings') { view.innerHTML = welcome(); return; }
  const y = view.scrollTop;
  view.innerHTML = `<div class="page">${PAGES[ui.page]()}</div>`;
  view.scrollTop = scrollTop ? 0 : y;
  after[ui.page] && after[ui.page]();
}
const after = { settings: () => googleBox() };

function welcome() {
  return `<div class="page"><div class="card" style="max-width:640px;margin:60px auto;text-align:center;padding:44px">
    <div class="logo-mark" style="width:60px;height:60px;border-radius:18px;margin:0 auto 18px">${I('rocket', 'xl')}</div>
    <h1>Welcome to LaunchPad</h1>
    <p class="sub" style="max-width:460px;margin:10px auto 22px">Add your product once (name, texts, links, logo, screenshots). LaunchPad then opens each of ${S.sites.length} sites, fills the forms for you and tracks every listing.</p>
    <button class="btn primary lg" data-act="add-product">${I('plus')}Add my first product</button></div></div>`;
}

// ------------------------------------------------------------------ OVERVIEW
function pDashboard() {
  const p = product(); const c = counts();
  const pct = c.active ? Math.round(100 * c.listed / c.active) : 0;
  const R = 54, L = 2 * Math.PI * R;
  const comp = completeness(p);
  const next = nextSites(6);
  const fu = followUps();
  const autoSites = sites().filter((s) => s.kind === 'auto');
  const autoTodo = autoSites.filter((s) => ['todo', 'doing'].includes(recOf(s.id).status));
  const stat = (k, label, c2) => `<button class="stat" data-act="filter-status" data-v="${k}" style="--c:${c2}"><b>${c[k]}</b><span>${label}</span></button>`;
  const cats = CAT_ORDER.filter((k) => S.cats[k]).map((k) => {
    const list = sites().filter((s) => s.cat === k);
    if (!list.length) return '';
    const by = (st) => list.filter((s) => recOf(s.id).status === st).length;
    const w = (n) => (100 * n / list.length).toFixed(1);
    const L2 = by('listed'), W = by('submitted'), D = by('doing');
    return `<div class="catbar" data-act="filter-cat" data-v="${k}"><span class="nm ellipsis">${esc(S.cats[k].short)}</span>
      <div class="track"><i style="width:${w(L2)}%;background:var(--ok)"></i><i style="width:${w(W)}%;background:var(--warn)"></i><i style="width:${w(D)}%;background:var(--info)"></i></div>
      <span class="num">${L2 + W}/${list.length}</span></div>`;
  }).join('');
  const acts = S.activity.filter((a) => a.product === ui.pid).slice(0, 8);
  return `
  <div class="hero">
    <div class="ring"><svg viewBox="0 0 132 132"><circle class="bg" cx="66" cy="66" r="${R}"/><circle class="fg" cx="66" cy="66" r="${R}" stroke-dasharray="${L}" stroke-dashoffset="${L - L * pct / 100}"/></svg>
      <div class="mid"><div><b>${pct}%</b><span>listed</span></div></div></div>
    <div class="grow">
      <div class="row">${avatar(p, 'lg')}<div class="grow"><h1>${esc(p.name)}</h1><p class="sub">${c.listed} of ${c.active} sites list you${c.submitted ? ` · ${c.submitted} waiting for review` : ''}${p.version ? ` · version ${esc(p.version)}` : ''}</p></div>
        <button class="btn primary lg" data-act="start-next" ${next.length ? '' : 'disabled'}>${I('play')}Start next site</button></div>
      <div class="stats">${stat('listed', 'Listed', 'var(--ok)')}${stat('submitted', 'Waiting', 'var(--warn)')}${stat('doing', 'In progress', 'var(--info)')}${stat('todo', 'To do', 'var(--faint)')}${stat('rejected', 'Rejected', 'var(--bad)')}</div>
    </div>
  </div>
  ${comp.missing.length ? `<div class="callout warn" style="margin-bottom:16px">${I('warn')}<div class="grow"><b>Your product info is ${comp.pct}% ready.</b> Missing: ${esc(comp.missing.join(', '))}. The more you fill in, the more fields LaunchPad fills for you on every site.</div><button class="btn sm" data-page="product">Complete it</button></div>` : ''}
  <div class="grid g-main">
    <div class="col" style="gap:16px">
      <div class="card">
        <div class="card-h"><div class="grow"><h2>Up next</h2><p>The best free sites you have not done yet</p></div><button class="btn sm ghost" data-page="sites">All sites ${I('fwd', 'sm')}</button></div>
        <div class="next-list">${next.length ? next.map((s) => `
          <div class="next">${favicon(s)}<div class="grow"><div class="nm">${esc(s.name)}</div><div class="meta">${tags(s)}<span>${esc(KIND[s.kind] || '')}</span></div></div>
          <button class="btn sm" data-act="open-drawer" data-sid="${s.id}">Details</button><button class="btn sm primary" data-act="start" data-sid="${s.id}">${I('play', 'sm')}Start</button></div>`).join('')
          : `<div class="empty">${I('check')}<h3>All free sites done!</h3>Great job. Check your waiting sites and run the link checks.</div>`}</div>
      </div>
      <div class="card">
        <div class="card-h"><div class="tk-icon">${I('zap')}</div><div class="grow"><h2>One click: ${autoSites.length} website info pages</h2><p>Sites like HypeStat, Website Informer and Trustpilot make a public page about your website when someone opens it. LaunchPad opens them all in the background: free backlinks in about a minute.</p></div></div>
        ${ui.auto ? `<div class="col"><div class="progress"><i style="width:${Math.round(100 * ui.auto.done / ui.auto.total)}%"></i></div><span class="faint" style="font-size:12.5px">Opening ${ui.auto.done} of ${ui.auto.total}…</span></div>`
          : `<div class="row"><button class="btn primary" data-act="auto-run" ${autoTodo.length && p.website ? '' : 'disabled'}>${I('zap')}${autoTodo.length ? `Create ${autoTodo.length} pages` : 'All created'}</button>${!p.website ? '<span class="faint">Add your website first.</span>' : ''}<span class="grow"></span><button class="btn sm ghost" data-act="filter-cat" data-v="stats">See them</button></div>`}
      </div>
    </div>
    <div class="col" style="gap:16px">
      ${fu.length ? `<div class="card"><div class="card-h"><div class="grow"><h2>Follow up</h2><p>Waiting more than ${S.settings.followUpDays} days: check if they listed you</p></div></div>
        ${fu.slice(0, 5).map(({ s, r }) => `<div class="next">${favicon(s)}<div class="grow"><div class="nm">${esc(s.name)}</div><div class="meta">sent ${ago(r.at)}</div></div><button class="btn sm" data-act="open-drawer" data-sid="${s.id}">Update</button></div>`).join('')}</div>` : ''}
      <div class="card"><div class="card-h"><div class="grow"><h2>Progress by type</h2><p>Click a row to see its sites</p></div></div>${cats}
        <div class="row" style="gap:14px;margin-top:10px;font-size:12px" ><span class="res" style="--c:var(--ok)"><span class="dot"></span>Listed</span><span class="res" style="--c:var(--warn)"><span class="dot"></span>Waiting</span><span class="res" style="--c:var(--info)"><span class="dot"></span>In progress</span></div></div>
      <div class="card"><div class="card-h"><div class="grow"><h2>Recent activity</h2></div></div>
        ${acts.length ? acts.map((a) => `<div class="act"><time>${ago(a.at)}</time><span class="grow">${esc(a.text)}</span></div>`).join('') : '<div class="faint" style="font-size:13px">Nothing yet. Press <b>Start next site</b> to begin.</div>'}</div>
    </div>
  </div>`;
}
function tags(s) {
  return `${s.tier === 1 ? '<span class="tag t1">★ High value</span>' : ''}${s.cost !== 'free' ? `<span class="tag ${s.cost}">${s.cost === 'paid' ? 'Paid' : 'Free + paid'}</span>` : ''}${s.lang !== 'en' ? `<span class="tag lang">${esc(s.lang.toUpperCase())}</span>` : ''}${s.custom ? '<span class="tag">Yours</span>' : ''}`;
}

// ------------------------------------------------------------------ SITES
function filtered() {
  const f = ui.f; const q = f.q.trim().toLowerCase();
  let list = sites().filter((s) => {
    if (f.cat !== 'all' && s.cat !== f.cat) return false;
    const st = recOf(s.id).status;
    if (f.status === 'open' ? !['todo', 'doing'].includes(st) : f.status === 'done' ? !['rejected', 'skipped'].includes(st) : f.status !== 'all' && st !== f.status) return false;
    if (f.cost !== 'all' && s.cost !== f.cost) return false;
    if (f.lang !== 'all' && (f.lang === 'zh' ? s.lang !== 'zh' : s.lang === 'zh')) return false;
    if (q && !(`${s.name} ${s.url} ${s.home} ${s.tip}`.toLowerCase().includes(q))) return false;
    return true;
  });
  const by = {
    value: priority,
    name: (a, b) => a.name.localeCompare(b.name),
    status: (a, b) => Object.keys(STATUS).indexOf(recOf(a.id).status) - Object.keys(STATUS).indexOf(recOf(b.id).status) || priority(a, b),
    updated: (a, b) => (recOf(b.id).updated || 0) - (recOf(a.id).updated || 0),
    cat: (a, b) => CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat) || priority(a, b),
  };
  list.sort(by[f.sort] || priority);
  if (f.dir < 0) list.reverse();
  return list;
}
function pSites() {
  const f = ui.f;
  const all = sites();
  const catCount = (k) => all.filter((s) => s.cat === k).length;
  const list = filtered();
  const stCount = (k) => all.filter((s) => (f.cat === 'all' || s.cat === f.cat) && recOf(s.id).status === k).length;
  const sortTh = (k, label, style = '') => `<th class="sortable" data-sort="${k}" style="${style}">${label}${f.sort === k ? (f.dir > 0 ? ' ↓' : ' ↑') : ''}</th>`;
  return `
  <div class="page-head"><div class="grow"><h1>Sites</h1><p>${all.length} places to list ${esc(product().name)}: download sites, directories, launch platforms, Chinese sites and more.</p></div>
    <button class="btn" data-act="add-site">${I('plus')}Add a site</button>
    <button class="btn primary" data-act="start-queue">${I('play')}Start these ${list.filter((s) => ['todo', 'doing'].includes(recOf(s.id).status)).length ? `(${list.filter((s) => ['todo', 'doing'].includes(recOf(s.id).status)).length})` : ''}</button></div>
  <div class="chips" style="margin-bottom:12px">
    <button class="chip ${f.cat === 'all' ? 'on' : ''}" data-act="cat" data-v="all">All <span class="n">${all.length}</span></button>
    ${CAT_ORDER.filter((k) => S.cats[k] && catCount(k)).map((k) => `<button class="chip ${f.cat === k ? 'on' : ''}" data-act="cat" data-v="${k}" title="${esc(S.cats[k].hint)}">${esc(S.cats[k].short)} <span class="n">${catCount(k)}</span></button>`).join('')}
  </div>
  <div class="toolbar">
    <div class="seg">${[['all', 'All'], ['todo', 'To do'], ['doing', 'In progress'], ['submitted', 'Waiting'], ['listed', 'Listed'], ['rejected', 'Rejected'], ['skipped', 'Skipped']].map(([k, l]) => `<button class="${f.status === k ? 'on' : ''}" data-act="status" data-v="${k}">${l}${k !== 'all' ? ` <span class="n">${stCount(k)}</span>` : ''}</button>`).join('')}</div>
    <span class="grow"></span>
    <select class="sel" id="fCost" style="width:150px"><option value="all">Any price</option><option value="free" ${f.cost === 'free' ? 'selected' : ''}>Free only</option><option value="freemium" ${f.cost === 'freemium' ? 'selected' : ''}>Free + paid extras</option><option value="paid" ${f.cost === 'paid' ? 'selected' : ''}>Paid</option></select>
    <select class="sel" id="fLang" style="width:140px"><option value="all">All languages</option><option value="zh" ${f.lang === 'zh' ? 'selected' : ''}>Chinese only</option><option value="intl" ${f.lang === 'intl' ? 'selected' : ''}>Not Chinese</option></select>
    <div class="search" style="width:240px">${I('search')}<input class="inp" id="fQ" placeholder="Search sites…" value="${esc(f.q)}" spellcheck="false"></div>
  </div>
  ${f.cat !== 'all' ? `<div class="callout info" style="margin-bottom:12px">${I('info')}<div>${esc(S.cats[f.cat].hint)}</div></div>` : ''}
  <div class="card pad0"><div class="tbl-wrap"><table class="table">
    <thead><tr><th style="width:38px"><input type="checkbox" class="cbx" id="selAll" ${list.length && list.every((s) => ui.sel.has(s.id)) ? 'checked' : ''}></th>${sortTh('name', 'Site')}${sortTh('cat', 'Type', 'width:130px')}${sortTh('value', 'How', 'width:160px')}${sortTh('status', 'Status', 'width:130px')}${sortTh('updated', 'Updated', 'width:110px')}<th style="width:150px"></th></tr></thead>
    <tbody id="siteRows">${list.map(row).join('') || `<tr><td colspan="7"><div class="empty">${I('search')}<h3>No site matches</h3>Change the filters above.</div></td></tr>`}</tbody>
  </table></div></div>
  ${ui.sel.size ? bulkBar() : ''}`;
}
function row(s) {
  const r = recOf(s.id);
  const st = STATUS[r.status];
  return `<tr data-sid="${s.id}" class="${ui.drawer === s.id ? 'on' : ''}">
    <td data-stop><input type="checkbox" class="cbx" data-selsite="${s.id}" ${ui.sel.has(s.id) ? 'checked' : ''}></td>
    <td><div class="site-cell">${favicon(s)}<div class="grow"><div class="row" style="gap:7px"><span class="nm ellipsis">${esc(s.name)}</span>${tags(s)}</div><div class="dom ellipsis">${esc(hostOf(s.home || s.url))}${r.note ? ` · ${esc(r.note.slice(0, 60))}` : ''}</div></div></div></td>
    <td class="muted" style="font-size:13px">${esc(S.cats[s.cat] ? S.cats[s.cat].short : s.cat)}</td>
    <td class="muted" style="font-size:13px">${esc(KIND[s.kind] || '')}</td>
    <td><span class="pill st-${r.status}">${st.label}</span></td>
    <td class="faint" style="font-size:12.5px">${r.updated ? ago(r.updated) : ''}</td>
    <td data-stop><div class="acts">${r.listingUrl ? `<button class="btn xs icon" title="Open my listing" data-act="open-link" data-url="${esc(r.listingUrl)}">${I('link', 'sm')}</button>` : ''}
      <button class="btn xs" data-act="start" data-sid="${s.id}">${I('play', 'sm')}${['todo'].includes(r.status) ? 'Start' : 'Open'}</button></div></td></tr>`;
}
function bulkBar() {
  return `<div class="bulk"><b>${ui.sel.size} selected</b>
    <button class="btn sm primary" data-act="bulk-start">${I('play', 'sm')}Start them</button>
    <select class="sel" id="bulkStatus" style="height:30px;width:150px;font-size:12.5px"><option value="">Mark as…</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select>
    <button class="btn sm ghost" data-act="bulk-clear">${I('x', 'sm')}</button></div>`;
}
after.sites = () => {
  const q = $('#fQ');
  if (q) q.addEventListener('input', debounce(() => { ui.f.q = q.value; rerenderRows(); }, 120));
  $('#fCost') && $('#fCost').addEventListener('change', (e) => { ui.f.cost = e.target.value; render(); });
  $('#fLang') && $('#fLang').addEventListener('change', (e) => { ui.f.lang = e.target.value; render(); });
  $('#bulkStatus') && $('#bulkStatus').addEventListener('change', async (e) => { if (!e.target.value) return; const n = await lp.recBulk(ui.pid, [...ui.sel], e.target.value); toast(`${n} sites marked "${STATUS[e.target.value].label}"`); ui.sel.clear(); await refresh(); render(); });
  $('#selAll') && $('#selAll').addEventListener('change', (e) => { for (const s of filtered()) e.target.checked ? ui.sel.add(s.id) : ui.sel.delete(s.id); render(); });
};
function rerenderRows() {
  const body = $('#siteRows'); if (!body) return render();
  const list = filtered();
  body.innerHTML = list.map(row).join('') || `<tr><td colspan="7"><div class="empty">${I('search')}<h3>No site matches</h3>Change the filters above.</div></td></tr>`;
}

// ------------------------------------------------------------------ drawer: one site
function openDrawer(sid) { ui.drawer = sid; drawDrawer(); $$('#siteRows tr').forEach((tr) => tr.classList.toggle('on', tr.dataset.sid === sid)); }
function closeDrawer() { ui.drawer = null; $('#layer').innerHTML = ''; $$('#siteRows tr.on').forEach((tr) => tr.classList.remove('on')); }
function drawDrawer() {
  const s = siteById(ui.drawer); if (!s) return closeDrawer();
  const r = recOf(s.id); const p = product();
  const url = String(s.url).replace(/\{domain\}/g, hostOf(p.website) || 'example.com');
  const ck = r.check;
  $('#layer').innerHTML = `<div class="scrim" data-act="close-drawer"></div><aside class="drawer">
    <div class="drawer-h">${favicon(s)}<div class="grow"><h2>${esc(s.name)}</h2><div class="row wrap" style="gap:6px;margin-top:6px">${tags(s)}<span class="tag">${esc(S.cats[s.cat] ? S.cats[s.cat].short : s.cat)}</span></div></div><button class="btn icon ghost" data-act="close-drawer">${I('x')}</button></div>
    <div class="drawer-b">
      ${s.tip ? `<div class="tipbox">${I('bulb')}<div>${esc(s.tip)}</div></div>` : ''}
      <dl class="kv"><dt>How</dt><dd>${esc(KIND[s.kind] || s.kind)}${s.acc ? ' · needs an account' : ''}</dd><dt>Price</dt><dd>${esc(COST[s.cost])}</dd><dt>Link</dt><dd><a class="link" data-act="open-link" data-url="${esc(url)}">${esc(url)}</a></dd></dl>
      <div class="field"><label>Status</label><div class="status-grid">${Object.entries(STATUS).map(([k, v]) => `<button class="status-btn ${r.status === k ? 'on' : ''}" style="--c:${v.c}" data-act="set-status" data-v="${k}">${v.label}</button>`).join('')}</div></div>
      <div class="field"><label>Link to my page on this site</label><div class="row"><input class="inp" id="dUrl" placeholder="https://… (paste it when they list you)" value="${esc(r.listingUrl || '')}" spellcheck="false">${r.listingUrl ? `<button class="btn icon" data-act="open-link" data-url="${esc(r.listingUrl)}" title="Open">${I('ext')}</button>` : ''}</div>
        <span class="hint">Used by Link checks to see your backlink and version.</span></div>
      ${ck ? `<div class="field"><label>Last check · ${ago(ck.at)}</label><div class="row wrap">${checkCells(ck)}</div></div>` : ''}
      <div class="field"><label>Account used</label><input class="inp" id="dAcc" placeholder="e.g. my Google account / username" value="${esc(r.account || '')}" spellcheck="false"></div>
      <div class="field"><label>Notes</label><textarea class="ta" id="dNote" placeholder="Anything to remember (review time, contact person…)">${esc(r.note || '')}</textarea></div>
      ${(r.history || []).length ? `<div class="field"><label>History</label><div class="hist">${r.history.slice().reverse().map((h) => `<div><span class="pill st-${h.s}">${STATUS[h.s].label}</span><span class="faint">${new Date(h.at).toLocaleString()}</span></div>`).join('')}</div></div>` : ''}
      <details><summary class="faint" style="cursor:pointer;font-size:12.5px;font-weight:650">Edit this site</summary><div class="col" style="margin-top:10px">
        <div class="field"><label>Submit link</label><input class="inp" id="dSiteUrl" value="${esc(s.url)}" spellcheck="false"></div>
        <div class="field"><label>Tip</label><textarea class="ta" id="dSiteTip" style="min-height:60px">${esc(s.tip || '')}</textarea></div>
        <div class="row"><button class="btn sm" data-act="site-save">${I('save', 'sm')}Save site</button>${s.edited ? `<button class="btn sm ghost" data-act="site-reset">Reset to default</button>` : ''}<span class="grow"></span>
        ${s.custom ? `<button class="btn sm danger" data-act="site-remove">${I('trash', 'sm')}Remove</button>` : `<button class="btn sm ghost" data-act="site-hide">${I('eyeoff', 'sm')}Hide this site</button>`}</div></div></details>
    </div>
    <div class="drawer-f"><button class="btn" data-act="open-link" data-url="${esc(url)}">${I('ext')}In my browser</button><span class="grow"></span><button class="btn primary" data-act="start" data-sid="${s.id}">${I('play')}Open + fill</button></div>
  </aside>`;
  const save = debounce(async () => {
    await lp.recSet(ui.pid, s.id, { listingUrl: $('#dUrl').value.trim(), note: $('#dNote').value, account: $('#dAcc').value });
    await refresh(); rerenderRows();
  }, 400);
  for (const id of ['#dUrl', '#dNote', '#dAcc']) $(id).addEventListener('input', save);
}
function checkCells(ck) {
  if (ck.state !== 'ok') {
    const m = { blocked: ['The site blocks robots: open it yourself to check', 'var(--warn)'], gone: ['Page not found (removed?)', 'var(--bad)'], error: [ck.error || `Error ${ck.code}`, 'var(--bad)'] }[ck.state] || ['Unknown', 'var(--faint)'];
    return `<span class="res" style="--c:${m[1]}"><span class="dot"></span>${esc(m[0])}</span>`;
  }
  const bl = { follow: ['Backlink (follow)', 'var(--ok)'], nofollow: ['Backlink (nofollow)', 'var(--info)'], mention: ['Mentioned, no direct link', 'var(--warn)'], none: ['No link to your site', 'var(--bad)'] }[ck.backlink];
  const vv = { current: ['Current version shown', 'var(--ok)'], old: [`Old version (${(ck.versions || []).join(', ')})`, 'var(--bad)'], unknown: ['Version not found', 'var(--faint)'] }[ck.version];
  return `<span class="res" style="--c:${bl[1]}"><span class="dot"></span>${bl[0]}</span><span class="res" style="--c:${vv[1]}"><span class="dot"></span>${esc(vv[0])}</span>`;
}

// ------------------------------------------------------------------ PRODUCT
const F = (k, label, o = {}) => {
  const p = product(); const zh = o.zh && ui.lang === 'zh';
  const key = zh ? k + 'Zh' : k;
  const v = p[key] || '';
  const cnt = o.max ? `<span class="cnt ${v.length > o.max ? 'over' : ''}" data-cnt="${key}">${v.length}/${o.max}</span>` : '';
  const ph = esc(zh ? (o.phZh || '中文…') : (o.ph || ''));
  const input = o.area ? `<textarea class="ta" data-f="${key}" placeholder="${ph}" style="min-height:${o.h || 90}px" ${o.max ? `data-max="${o.max}"` : ''}>${esc(v)}</textarea>`
    : o.options ? `<select class="sel" data-f="${key}"><option value=""></option>${o.options.map((x) => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}${v && !o.options.includes(v) ? `<option selected>${esc(v)}</option>` : ''}</select>`
      : `<input class="inp" data-f="${key}" value="${esc(v)}" placeholder="${ph}" spellcheck="${o.spell ? 'true' : 'false'}" ${o.max ? `data-max="${o.max}"` : ''}>`;
  return `<div class="field ${o.full ? 'full' : ''}"><label>${label}${zh ? ' <span class="tag lang">中文</span>' : ''}${cnt}</label>${input}${o.hint ? `<span class="hint">${o.hint}</span>` : ''}</div>`;
};
function pProduct() {
  const p = product(); const comp = completeness(p);
  const zhTabs = `<div class="seg langtabs"><button class="${ui.lang === 'en' ? 'on' : ''}" data-act="lang" data-v="en">English</button><button class="${ui.lang === 'zh' ? 'on' : ''}" data-act="lang" data-v="zh">中文</button></div>`;
  return `
  <div class="page-head"><div class="grow"><h1>Product info</h1><p>Fill this once. LaunchPad uses it to fill every site's form. Changes save by themselves.</p></div>
    <div class="meter"><div class="progress"><i style="width:${comp.pct}%"></i></div><b id="compPct">${comp.pct}%</b></div><span class="savebadge" id="saved">${I('check', 'sm')}Saved</span></div>
  <div class="card" style="padding:4px 26px">
    <div class="form-sec"><div class="about"><h2>Name + texts</h2><p>Most sites want a short tagline (about 60 characters), a short description (about 160) and a longer one. Chinese sites get the 中文 version.</p><div style="margin-top:12px">${zhTabs}</div></div>
      <div class="fgrid">${F('name', 'Product name', { zh: true, ph: 'GlotChat', spell: true })}${F('version', 'Version', { ph: '1.7.1' })}
        ${F('tagline', 'Tagline', { zh: true, max: 60, full: true, ph: 'One short line that says what it does', spell: true })}
        ${F('short', 'Short description', { zh: true, max: 160, area: true, full: true, h: 64, ph: '1-2 sentences', spell: true })}
        ${F('long', 'Full description', { zh: true, max: 2000, area: true, full: true, h: 170, ph: 'What it does, who it is for, main features, free trial…', spell: true })}
        ${F('tags', 'Tags / keywords', { zh: true, full: true, ph: 'comma, separated, keywords', hint: 'Separate with commas. Used for tags, keywords and PAD files.' })}</div></div>
    <div class="form-sec"><div class="about"><h2>Links</h2><p>Your website link gets a small tracking tag per site (<span class="mono">utm_source</span>) so you can see in your analytics which site sends visitors. You can turn this off in Settings.</p></div>
      <div class="fgrid">${F('website', 'Website', { ph: 'https://www.example.com/' })}${F('downloadUrl', 'Download page or link', { ph: 'https://www.example.com/download/' })}
        ${F('pricingUrl', 'Pricing page', { ph: 'https://…/pricing/' })}${F('installerUrl', 'Direct installer link (this version)', { ph: 'https://…/App-Setup-1.0.0.exe', hint: 'For winget + download sites that want a direct file.' })}
        ${F('logoUrl', 'Logo link (online)', { ph: 'https://…/logo.png' })}${F('screenshotUrl', 'Screenshot link (online)', { ph: 'https://…/screenshot.png' })}
        ${F('youtube', 'Video (YouTube)', { ph: 'https://youtube.com/…' })}${F('padUrl', 'PAD file link', { ph: 'https://…/pad.xml', hint: 'After you upload the PAD file from Toolkit.' })}
        ${F('telegram', 'Telegram', { ph: 'https://t.me/…' })}${F('twitter', 'X / Twitter', { ph: 'https://x.com/…' })}${F('github', 'GitHub', { ph: 'https://github.com/…' })}</div></div>
    <div class="form-sec"><div class="about"><h2>Details</h2><p>Download sites ask for these.</p></div>
      <div class="fgrid">${F('category', 'Category', { ph: 'Communications / Chat & Instant Messaging' })}${F('pricing', 'Pricing model', { options: ['Free', 'Free trial', 'Freemium', 'Paid', 'Open source'] })}
        ${F('price', 'Price', { ph: '$15/month' })}${F('license', 'License', { options: ['Freeware', 'Shareware (free trial)', 'Commercial', 'Open source (MIT)', 'Open source (GPL)'] })}
        ${F('platforms', 'Platforms', { ph: 'Windows 10, Windows 11 (64-bit)' })}${F('languages', 'App languages', { ph: 'English, Chinese, …' })}
        ${F('releaseDate', 'Release date', { ph: 'YYYY-MM-DD' })}${F('fileSizeMB', 'File size (MB)', { ph: '145' })}
        <div class="field full"><label>Installer on this PC</label><div class="row"><input class="inp" data-f="installerPath" value="${esc(p.installerPath || '')}" placeholder="C:\\…\\App-Setup.exe (for the SHA256 + file size)" spellcheck="false"><button class="btn" data-act="pick-installer">${I('file')}Choose…</button></div></div>
        ${F('releaseNotes', "What's new in this version", { area: true, full: true, h: 70 })}
        ${F('competitors', 'Alternative to (competitors)', { full: true, ph: 'Rambox, Ferdium, Franz', hint: 'For "alternative to" sites like AlternativeTo and SaaSHub.' })}</div></div>
    <div class="form-sec"><div class="about"><h2>You + company</h2><p>For contact fields. Use an email you check: sites send confirmation links.</p></div>
      <div class="fgrid">${F('contactName', 'Your name', { ph: 'First Last' })}${F('email', 'Email', { ph: 'you@example.com' })}${F('publisher', 'Company / publisher', { ph: 'GlotChat' })}${F('country', 'Country', { ph: '' })}
        ${F('wingetId', 'winget ID', { ph: 'Publisher.AppName' })}<div class="field"><label>Color</label><input class="inp" type="color" data-f="color" value="${esc(p.color || '#6d5efc')}" style="padding:3px;height:38px"></div></div></div>
    <div class="form-sec"><div class="about"><h2>Logo + screenshots</h2><p>LaunchPad puts these into the site's upload boxes for you. PNG or JPG. Screenshots: 1280×800 or bigger looks best.</p></div>
      <div class="col"><span class="lbl">Logo</span><div class="thumbs" id="logoBox"></div><span class="lbl" style="margin-top:8px">Screenshots (up to 12)</span><div class="thumbs" id="shotBox"></div></div></div>
    <div class="form-sec"><div class="about"><h2>Manage</h2><p>Copy this product to list a similar app quickly, or delete it.</p></div>
      <div class="row"><button class="btn" data-act="dup-product">${I('copy')}Duplicate</button><button class="btn danger" data-act="del-product">${I('trash')}Delete product</button></div></div>
  </div>`;
}
after.product = () => {
  const save = debounce(async (patch) => {
    try { await lp.productUpdate(ui.pid, patch); const b = $('#saved'); if (b) { b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 1200); } } catch (e) { toast(e.message, 'bad'); }
  }, 350);
  let pending = {};
  const flush = debounce(() => { const p = pending; pending = {}; save(p); }, 10);
  view.addEventListener('input', onInput);
  view.addEventListener('change', onInput);
  function onInput(e) {
    const el = e.target.closest('[data-f]'); if (!el || ui.page !== 'product') return;
    const k = el.dataset.f; const p = product(); p[k] = el.value; pending[k] = el.value;
    const c = $(`[data-cnt="${k}"]`); if (c) { const max = +el.dataset.max; c.textContent = `${el.value.length}/${max}`; c.classList.toggle('over', el.value.length > max); }
    const comp = completeness(p); const m = $('.meter'); if (m) { m.querySelector('i').style.width = comp.pct + '%'; $('#compPct').textContent = comp.pct + '%'; }
    if (k === 'name' || k === 'color') renderSide();
    flush();
  }
  after._productCleanup = () => { view.removeEventListener('input', onInput); view.removeEventListener('change', onInput); };
  drawImages();
};
async function drawImages() {
  const p = product(); if (!p) return;
  const thumb = async (f, i, logo) => { const d = await lp.imageUrl(f).catch(() => null); return `<div class="thumb ${logo ? 'logo' : ''}" style="background-image:url('${d || ''}')" title="${esc(f)}"><button data-act="${logo ? 'rm-logo' : 'rm-shot'}" data-i="${i}">${I('x', 'sm')}</button></div>`; };
  const lb = $('#logoBox'), sb = $('#shotBox'); if (!lb) return;
  lb.innerHTML = (p.logo ? await thumb(p.logo, 0, true) : '') + (p.logo ? '' : `<button class="thumb logo add" data-act="add-logo">${I('plus', 'lg')}</button>`);
  const shots = await Promise.all((p.screenshots || []).map((f, i) => thumb(f, i, false)));
  sb.innerHTML = shots.join('') + ((p.screenshots || []).length < 12 ? `<button class="thumb add" data-act="add-shots">${I('plus', 'lg')}</button>` : '');
}

// ------------------------------------------------------------------ TOOLKIT
function pToolkit() {
  return `
  <div class="page-head"><div class="grow"><h1>Toolkit</h1><p>Ready-made texts and files that download sites and package managers ask for.</p></div></div>
  <div class="grid g2">
    <div class="card tk-card"><div class="row"><div class="tk-icon">${I('list')}</div><div class="grow"><h2>Text pack</h2><p class="sub" style="font-size:12.5px">Your description in the lengths sites ask for (45 / 80 / 250 / 450 / 2000 characters).</p></div></div><div id="tkLengths" class="col"><div class="faint">Loading…</div></div></div>
    <div class="card tk-card"><div class="row"><div class="tk-icon">${I('mail')}</div><div class="grow"><h2>Email to a download site</h2><p class="sub" style="font-size:12.5px">For sites that take submissions by email or a contact form.</p></div><div class="seg"><button class="${ui.lang === 'en' ? 'on' : ''}" data-act="lang" data-v="en">EN</button><button class="${ui.lang === 'zh' ? 'on' : ''}" data-act="lang" data-v="zh">中文</button></div></div><div id="tkPitch" class="col"></div></div>
    <div class="card tk-card"><div class="row"><div class="tk-icon">${I('file')}</div><div class="grow"><h2>PAD file</h2><p class="sub" style="font-size:12.5px">The standard file many download sites read automatically. Save it, upload it to your website (e.g. <span class="mono">yoursite.com/pad.xml</span>), then paste that link in Product info → PAD file link.</p></div></div>
      <div class="row"><button class="btn primary" data-act="pad-save">${I('download')}Save PAD file</button><button class="btn" data-act="pad-preview">${I('eye')}Preview</button></div><div id="padBox"></div></div>
    <div class="card tk-card"><div class="row"><div class="tk-icon">${I('terminal')}</div><div class="grow"><h2>winget files</h2><p class="sub" style="font-size:12.5px">So anyone can install with <span class="mono">winget install</span>. LaunchPad computes the installer's SHA256 and writes the 3 files. Then open a pull request at github.com/microsoft/winget-pkgs with them.</p></div></div>
      <div class="row"><button class="btn primary" data-act="winget" data-busy-text="Computing SHA256">${I('terminal')}Create winget files</button><button class="btn ghost" data-act="open-link" data-url="https://learn.microsoft.com/windows/package-manager/package/repository">How to submit</button></div><div id="wingetBox"></div></div>
    <div class="card tk-card"><div class="row"><div class="tk-icon">${I('chart')}</div><div class="grow"><h2>Report</h2><p class="sub" style="font-size:12.5px">Every site with its status, link and check result, as a spreadsheet (opens in Excel).</p></div></div><div class="row"><button class="btn" data-act="csv">${I('download')}Save report (CSV)</button></div></div>
    <div class="card tk-card"><div class="row"><div class="tk-icon">${I('save')}</div><div class="grow"><h2>Backup</h2><p class="sub" style="font-size:12.5px">LaunchPad keeps a copy every day by itself (last 7 days). Save one to a USB drive or the cloud too.</p></div></div><div class="row"><button class="btn" data-act="backup">${I('download')}Save backup</button><button class="btn ghost" data-act="restore">${I('upload')}Restore…</button></div></div>
  </div>`;
}
after.toolkit = async () => {
  const t = await lp.texts(ui.pid);
  const line = (k, v) => `<div class="textline"><span class="k">${k}</span><span class="t">${esc(v || '—')}</span><button class="btn xs icon ghost" data-act="copy" data-text="${esc(v)}" title="Copy">${I('copy', 'sm')}</button></div>`;
  const L = t.lengths;
  if ($('#tkLengths')) $('#tkLengths').innerHTML = line('45', L.d45) + line('80', L.d80) + line('250', L.d250) + line('450', L.d450) + line('2000', L.d2000);
  const v = ui.lang === 'zh' ? t.zh : t.en;
  if ($('#tkPitch')) $('#tkPitch').innerHTML = line('Subject', v.subject) + line('Text', v.pitch);
};

// ------------------------------------------------------------------ CHECKS
function pChecks() {
  const list = sites().map((s) => ({ s, r: recOf(s.id) })).filter(({ r }) => r.listingUrl);
  const ck = list.filter(({ r }) => r.check && r.check.state === 'ok');
  const n = (f) => ck.filter(({ r }) => f(r.check)).length;
  return `
  <div class="page-head"><div class="grow"><h1>Link checks</h1><p>LaunchPad opens each page where you are listed and checks the link to your website and the version shown.</p></div>
    <button class="btn primary" data-act="run-checks" ${list.length && !ui.checking ? '' : 'disabled'}>${ui.checking ? `<span class="spin"></span>Checking ${ui.checking.done}/${ui.checking.total}` : `${I('shield')}Check ${list.length} pages`}</button></div>
  ${ui.checking ? `<div class="progress" style="margin-bottom:16px"><i style="width:${Math.round(100 * ui.checking.done / ui.checking.total)}%"></i></div>` : ''}
  <div class="grid g4" style="margin-bottom:16px">
    <div class="card"><div class="muted" style="font-size:12.5px;font-weight:650">Listing links</div><b style="font-size:26px">${list.length}</b></div>
    <div class="card"><div class="muted" style="font-size:12.5px;font-weight:650">Follow backlinks</div><b style="font-size:26px;color:var(--ok)">${n((c) => c.backlink === 'follow')}</b></div>
    <div class="card"><div class="muted" style="font-size:12.5px;font-weight:650">Nofollow / mention</div><b style="font-size:26px;color:var(--info)">${n((c) => c.backlink === 'nofollow' || c.backlink === 'mention')}</b></div>
    <div class="card"><div class="muted" style="font-size:12.5px;font-weight:650">Old version shown</div><b style="font-size:26px;color:${n((c) => c.version === 'old') ? 'var(--bad)' : 'inherit'}">${n((c) => c.version === 'old')}</b></div>
  </div>
  <div class="card pad0">${list.length ? `<div class="tbl-wrap"><table class="table"><thead><tr><th>Site</th><th>Result</th><th style="width:120px">Checked</th><th style="width:90px"></th></tr></thead><tbody>
    ${list.map(({ s, r }) => `<tr data-sid="${s.id}"><td><div class="site-cell">${favicon(s)}<div class="grow"><div class="nm">${esc(s.name)}</div><div class="dom ellipsis" style="max-width:380px">${esc(r.listingUrl)}</div></div></div></td>
      <td><div class="row wrap">${r.check ? checkCells(r.check) : '<span class="faint">Not checked yet</span>'}</div></td><td class="faint" style="font-size:12.5px">${r.check ? ago(r.check.at) : ''}</td>
      <td data-stop><button class="btn xs" data-act="open-link" data-url="${esc(r.listingUrl)}">${I('ext', 'sm')}Open</button></td></tr>`).join('')}</tbody></table></div>`
    : `<div class="empty">${I('link')}<h3>No listing links yet</h3>When a site lists you, open it in <b>Sites</b> and paste the link to your page there (or press <b>Listed</b> while you are on that page in the submit window: the link is saved for you).</div>`}</div>`;
}

// ------------------------------------------------------------------ SETTINGS
function pSettings() {
  const st = S.settings;
  const sw = (k, on) => `<label class="switch"><input type="checkbox" data-set="${k}" ${on ? 'checked' : ''}><span></span></label>`;
  const line = (title, sub, ctl) => `<div class="row" style="padding:15px 0;border-top:1px solid var(--line)"><div class="grow"><b>${title}</b><div class="muted" style="font-size:12.5px;margin-top:2px">${sub}</div></div>${ctl}</div>`;
  return `
  <div class="page-head"><div class="grow"><h1>Settings</h1><p>LaunchPad ${esc(S.version)}</p></div></div>
  <div class="card" style="padding:6px 22px">
    ${line('Theme', 'Dark, light, or follow Windows.', `<div class="seg">${['dark', 'light', 'system'].map((t) => `<button class="${st.theme === t ? 'on' : ''}" data-act="theme" data-v="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>`).replace('border-top:1px solid var(--line)', 'border-top:0')}
    ${line('Track visitors per site', 'Adds utm_source=&lt;site&gt; to your website link, so Google Analytics / your stats show which site sends visitors.', sw('utm', st.utm))}
    ${line('Show paid sites', 'Some directories charge to list you. They are never in "Up next".', sw('showPaid', st.showPaid))}
    ${line('Follow-up after', 'Remind me to check a waiting site after this many days.', `<select class="sel" data-set="followUpDays" style="width:120px">${[7, 10, 14, 21, 30].map((d) => `<option value="${d}" ${+st.followUpDays === d ? 'selected' : ''}>${d} days</option>`).join('')}</select>`)}
    ${line('Google account', 'Sign in to Google once here. After that, the "Continue with Google" button on every site just asks which account: no email or password to type.', `<div class="row" id="g-box"><span class="muted" style="font-size:12.5px">Checking…</span></div>`)}
    ${line('Site logins', 'LaunchPad keeps you signed in to the sites (in its own browser, separate from Chrome). Sign out of all of them here.', `<button class="btn danger" data-act="logout">${I('logout')}Sign out of all sites</button>`)}
    ${line('Your data', esc(S.data), `<div class="row"><button class="btn" data-act="open-data">${I('ext')}Open folder</button><button class="btn" data-act="backup">${I('download')}Backup</button><button class="btn ghost" data-act="restore">Restore…</button></div>`)}
    ${line('Hidden sites', `${S.sites.filter((s) => s.hidden).length} hidden`, `<button class="btn" data-act="unhide" ${S.sites.some((s) => s.hidden) ? '' : 'disabled'}>${I('eye')}Show all again</button>`)}
  </div>`;
}

async function googleBox() {
  const box = $('#g-box'); if (!box) return;
  let g; try { g = await lp.googleStatus(); } catch (_) { g = { signedIn: false, emails: [] }; }
  if (!$('#g-box')) return;
  box.innerHTML = g.signedIn
    ? `<span class="pill st-listed" style="margin-right:8px">${esc(g.emails[0] || 'Signed in')}</span><button class="btn ghost" data-act="google-logout">Sign out</button>`
    : `<button class="btn primary" data-act="google-login">${I('user')}Sign in to Google</button>`;
}

// ------------------------------------------------------------------ modals
function modal(html, cls = '') {
  $('#layer').innerHTML = `<div class="scrim" data-act="close-modal"></div><div class="modal-wrap" data-act="close-modal-bg"><div class="modal ${cls}">${html}</div></div>`;
  const first = $('#layer input, #layer textarea'); if (first) setTimeout(() => first.focus(), 50);
}
function closeModal() { $('#layer').innerHTML = ''; }
function addProductModal() {
  modal(`<div class="modal-h"><div class="tk-icon">${I('box')}</div><div class="grow"><h2>Add a product</h2><p class="sub">You can fill in the rest on the Product info page.</p></div></div>
    <div class="modal-b"><div class="field"><label>Name</label><input class="inp" id="mName" placeholder="QRHoney"></div><div class="field"><label>Website</label><input class="inp" id="mWeb" placeholder="https://…" spellcheck="false"></div>
    ${S.products.length ? `<label class="row" style="font-size:13px"><input type="checkbox" class="cbx" id="mCopy" checked> Copy my name, email and company from ${esc(product() ? product().name : '')}</label>` : ''}</div>
    <div class="modal-f"><button class="btn ghost" data-act="close-modal">Cancel</button><button class="btn primary" data-act="add-product-go">${I('plus')}Add product</button></div>`);
}
function addSiteModal() {
  modal(`<div class="modal-h"><div class="tk-icon">${I('globe')}</div><div class="grow"><h2>Add a site</h2><p class="sub">Any site you found that lists software. It stays in your list for every product.</p></div></div>
    <div class="modal-b"><div class="fgrid"><div class="field"><label>Name</label><input class="inp" id="sName" placeholder="Site name"></div>
      <div class="field"><label>Type</label><select class="sel" id="sCat">${CAT_ORDER.map((k) => `<option value="${k}">${esc(S.cats[k].name)}</option>`).join('')}</select></div>
      <div class="field full"><label>Submit link</label><input class="inp" id="sUrl" placeholder="https://…/submit" spellcheck="false"><span class="hint">Tip: use {domain} for your website's domain (e.g. https://site.com/info/{domain}).</span></div>
      <div class="field"><label>How</label><select class="sel" id="sKind">${Object.entries(KIND).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
      <div class="field"><label>Price</label><select class="sel" id="sCost">${Object.entries(COST).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
      <div class="field"><label>Value</label><select class="sel" id="sTier"><option value="1">High</option><option value="2" selected>Good</option><option value="3">Small</option></select></div>
      <div class="field"><label>Language</label><select class="sel" id="sLang"><option value="en">English / international</option><option value="zh">Chinese</option><option value="es">Spanish</option><option value="pt">Portuguese</option><option value="de">German</option><option value="fr">French</option><option value="ru">Russian</option><option value="ar">Arabic</option></select></div>
      <div class="field full"><label>Tip (optional)</label><input class="inp" id="sTip"></div></div></div>
    <div class="modal-f"><button class="btn ghost" data-act="close-modal">Cancel</button><button class="btn primary" data-act="add-site-go">${I('plus')}Add site</button></div>`, 'wide');
}
function confirmModal(title, text, okLabel, onOk, danger) {
  modal(`<div class="modal-h"><div class="grow"><h2>${esc(title)}</h2><p class="sub">${esc(text)}</p></div></div>
    <div class="modal-f"><button class="btn ghost" data-act="close-modal">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" id="mOk">${esc(okLabel)}</button></div>`);
  $('#mOk').addEventListener('click', async () => { closeModal(); await onOk(); });
}

// ------------------------------------------------------------------ actions
async function startSites(list) {
  if (!list.length) return toast('Nothing to start here.', 'info');
  await lp.openSubmit(ui.pid, list[0], list.slice(1, 60));
}
const ACT = {
  'add-product': addProductModal,
  'add-product-go': async () => {
    const name = $('#mName').value.trim(); if (!name) return toast('Give it a name.', 'bad');
    const cur = product(); const copy = $('#mCopy') && $('#mCopy').checked && cur;
    const p = await lp.productAdd({ name, website: $('#mWeb').value.trim(), ...(copy ? { contactName: cur.contactName, email: cur.email, publisher: cur.publisher, country: cur.country, telegram: cur.telegram } : {}) });
    closeModal(); await refresh(); ui.pid = p.id; await lp.settings({ lastProduct: p.id }); go('product');
  },
  'dup-product': async () => { const p = await lp.productDuplicate(ui.pid); await refresh(); ui.pid = p.id; go('product'); toast('Copied. Rename it and change what is different.'); },
  'del-product': () => confirmModal(`Delete ${product().name}?`, 'Its info and all its listing progress are removed from LaunchPad. The sites themselves are not changed.', 'Delete', async () => { await lp.productRemove(ui.pid); ui.pid = null; await refresh(); go('dashboard'); }, true),
  'start': (el) => startSites([el.dataset.sid, ...filtered().filter((s) => s.id !== el.dataset.sid && ['todo', 'doing'].includes(recOf(s.id).status)).map((s) => s.id)]),
  'start-next': () => startSites(nextSites(60).map((s) => s.id)),
  'start-queue': () => startSites(filtered().filter((s) => ['todo', 'doing'].includes(recOf(s.id).status) && s.kind !== 'auto').map((s) => s.id)),
  'bulk-start': () => startSites([...ui.sel]),
  'bulk-clear': () => { ui.sel.clear(); render(); },
  'open-drawer': (el) => openDrawer(el.dataset.sid),
  'close-drawer': closeDrawer,
  'close-modal': closeModal,
  'close-modal-bg': (el, e) => { if (e.target === el) closeModal(); },
  'set-status': async (el) => { await lp.recSet(ui.pid, ui.drawer, { status: el.dataset.v }); await refresh(); drawDrawer(); rerenderRows(); renderSide(); },
  'site-save': async () => { await lp.siteEdit(ui.drawer, { url: $('#dSiteUrl').value.trim(), tip: $('#dSiteTip').value }); await refresh(); drawDrawer(); toast('Site saved'); },
  'site-reset': async () => { await lp.siteReset(ui.drawer); await refresh(); drawDrawer(); },
  'site-hide': async () => { await lp.siteEdit(ui.drawer, { hidden: true }); closeDrawer(); await refresh(); render(); toast('Hidden. Show it again in Settings.', 'info'); },
  'site-remove': async () => { await lp.siteRemove(ui.drawer); closeDrawer(); await refresh(); render(); },
  'unhide': async () => { for (const s of S.sites.filter((x) => x.hidden)) await lp.siteEdit(s.id, { hidden: false }); await refresh(); render(); toast('All sites are visible again.'); },
  'add-site': addSiteModal,
  'add-site-go': async () => {
    try { await lp.siteAdd({ name: $('#sName').value.trim(), cat: $('#sCat').value, url: $('#sUrl').value.trim(), kind: $('#sKind').value, cost: $('#sCost').value, tier: $('#sTier').value, lang: $('#sLang').value, tip: $('#sTip').value.trim() }); closeModal(); await refresh(); render(); toast('Site added'); } catch (e) { toast(e.message, 'bad'); }
  },
  'cat': (el) => { ui.f.cat = el.dataset.v; ui.sel.clear(); render(); },
  'status': (el) => { ui.f.status = el.dataset.v; render(); },
  'filter-status': (el) => go('sites', { f: { status: el.dataset.v, cat: 'all', q: '' } }),
  'filter-cat': (el) => go('sites', { f: { cat: el.dataset.v, status: 'all', q: '' } }),
  'lang': (el) => { ui.lang = el.dataset.v; render(); },
  'open-link': (el) => lp.openUrl(el.dataset.url),
  'copy': async (el) => { await lp.copy(el.dataset.text); toast('Copied'); },
  'pick-installer': async () => {
    const r = await lp.pickInstaller(); if (!r) return;
    const patch = { installerPath: r.path, fileSizeMB: String(r.mb), installerType: r.type };
    await lp.productUpdate(ui.pid, patch); Object.assign(product(), patch); render(); toast(`Installer: ${r.mb} MB (${r.type})`);
  },
  'add-logo': async () => { const f = await lp.pickImages(false); if (!f) return; await lp.productUpdate(ui.pid, { logo: f[0] }); product().logo = f[0]; ui.imgCache.delete(f[0]); drawImages(); renderSide(); },
  'rm-logo': async () => { await lp.productUpdate(ui.pid, { logo: '' }); product().logo = ''; drawImages(); renderSide(); },
  'add-shots': async () => { const f = await lp.pickImages(true); if (!f) return; const p = product(); const list = [...(p.screenshots || []), ...f.filter((x) => !(p.screenshots || []).includes(x))].slice(0, 12); await lp.productUpdate(ui.pid, { screenshots: list }); p.screenshots = list; drawImages(); },
  'rm-shot': async (el) => { const p = product(); const list = (p.screenshots || []).filter((_, i) => i !== +el.dataset.i); await lp.productUpdate(ui.pid, { screenshots: list }); p.screenshots = list; drawImages(); },
  'auto-run': async () => {
    const ids = sites().filter((s) => s.kind === 'auto' && ['todo', 'doing'].includes(recOf(s.id).status)).map((s) => s.id);
    ui.auto = { done: 0, total: ids.length }; render();
    try { const r = await lp.autoRun(ui.pid, ids); toast(`${r.ok} of ${r.done} pages created`); } catch (e) { toast(e.message, 'bad'); }
    ui.auto = null; await refresh(); render();
  },
  'run-checks': async () => {
    ui.checking = { done: 0, total: sites().filter((s) => recOf(s.id).listingUrl).length }; render();
    try { const r = await lp.checksRun(ui.pid); toast(`${r.count} pages checked`); } catch (e) { toast(e.message, 'bad'); }
    ui.checking = null; await refresh(); render();
  },
  'pad-save': async () => { const f = await lp.padSave(ui.pid); if (f) { toast('PAD file saved'); lp.showFile(f); } },
  'pad-preview': async () => { const x = await lp.padPreview(ui.pid); $('#padBox').innerHTML = `<pre class="code">${esc(x)}</pre>`; },
  'winget': async (el) => busyBtn(el, async () => {
    const r = await lp.wingetSave(ui.pid); if (!r) return;
    if (!r.ok) { $('#wingetBox').innerHTML = `<div class="callout warn">${I('warn')}<div>${r.problems.map(esc).join('<br>')}</div></div>`; return; }
    $('#wingetBox').innerHTML = `<div class="callout ok">${I('check')}<div class="grow"><b>3 files created</b> for <span class="mono">${esc(r.id)}</span> (${esc(r.type)} installer)<br><span class="mono" style="font-size:11.5px">SHA256 ${esc(r.sha)}</span>${(r.warnings || []).length ? `<br><span style="color:var(--warn)">${r.warnings.map(esc).join('<br>')}</span>` : ''}</div><button class="btn sm" data-act="show" data-f="${esc(r.dir)}">Show</button></div>`;
  }),
  'show': (el) => lp.showFile(el.dataset.f),
  'csv': async () => { const f = await lp.csvSave(ui.pid); if (f) { toast('Report saved'); lp.showFile(f); } },
  'backup': async () => { const f = await lp.backupSave(); if (f) { toast('Backup saved'); lp.showFile(f); } },
  'restore': () => confirmModal('Restore a backup?', 'Your current data is replaced by the backup (a copy of the current data is kept in the data folder first).', 'Choose backup…', async () => { try { if (await lp.backupRestore()) { await refresh(); render(); toast('Backup restored'); } } catch (e) { toast(e.message, 'bad'); } }),
  'theme': async (el) => { await lp.settings({ theme: el.dataset.v }); await refresh(); render(); },
  'open-data': () => lp.openData(),
  'google-login': async () => { await lp.googleLogin(); toast('Sign in in the Google window. It closes by itself when done.'); },
  'google-logout': () => confirmModal('Sign out of Google?', 'LaunchPad forgets your Google login. Sites you already joined stay signed in.', 'Sign out', async () => { await lp.googleLogout(); toast('Signed out of Google'); }, true),
  'logout': () => confirmModal('Sign out of all sites?', 'Removes the logins and cookies LaunchPad keeps for the sites. Your products and progress stay.', 'Sign out', async () => { await lp.sitesLogout(); toast('Signed out of all sites'); }, true),
};

document.addEventListener('click', async (e) => {
  const prodBtn = e.target.closest('[data-prod]');
  if (prodBtn) { ui.pid = prodBtn.dataset.prod; ui.sel.clear(); closeDrawer(); await lp.settings({ lastProduct: ui.pid }); S.settings.lastProduct = ui.pid; return render(true); }
  const pg = e.target.closest('[data-page]');
  if (pg) { closeDrawer(); closeModal(); return go(pg.dataset.page); }
  const sortTh = e.target.closest('th[data-sort]');
  if (sortTh) { const k = sortTh.dataset.sort; if (ui.f.sort === k) ui.f.dir *= -1; else { ui.f.sort = k; ui.f.dir = 1; } return render(); }
  const sel = e.target.closest('[data-selsite]');
  if (sel) { sel.checked ? ui.sel.add(sel.dataset.selsite) : ui.sel.delete(sel.dataset.selsite); const b = $('.bulk'); if (b) b.remove(); if (ui.sel.size) view.querySelector('.page').insertAdjacentHTML('beforeend', bulkBar()); after.sites(); return; }
  const a = e.target.closest('[data-act]');
  if (a && ACT[a.dataset.act]) { try { await ACT[a.dataset.act](a, e); } catch (err) { toast(err.message, 'bad'); } return; }
  if (e.target.closest('[data-stop]')) return;
  const tr = e.target.closest('tr[data-sid]');
  if (tr) openDrawer(tr.dataset.sid);
});
document.addEventListener('change', async (e) => {
  const el = e.target.closest('[data-set]'); if (!el) return;
  const v = el.type === 'checkbox' ? el.checked : el.value;
  await lp.settings({ [el.dataset.set]: v }); S.settings[el.dataset.set] = v;
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if ($('.modal')) closeModal(); else if ($('.drawer')) closeDrawer(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && ui.page === 'sites') { e.preventDefault(); const q = $('#fQ'); if (q) { q.focus(); q.select(); } }
  if (e.key === 'Enter' && $('#mName') && document.activeElement && ['mName', 'mWeb'].includes(document.activeElement.id)) ACT['add-product-go']();
});
$('#btnAddProd').addEventListener('click', addProductModal);

// ------------------------------------------------------------------ live updates from the engine
const softRefresh = debounce(async (what) => {
  await refresh();
  if (ui.page === 'product' && what === 'products') return renderSide();     // you are typing: do not redraw the form
  if (ui.page === 'sites') { rerenderRows(); renderSide(); if (ui.drawer && !document.activeElement.closest('.drawer')) drawDrawer(); return; }
  if (ui.page === 'toolkit' && what === 'products') return;
  render();
}, 120);
lp.on('changed', softRefresh);
lp.on('theme', ({ dark }) => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; });
lp.on('auto-progress', (p) => { if (ui.auto) { ui.auto.done = p.done; ui.auto.total = p.total; const bar = $('.progress i'); if (bar && ui.page === 'dashboard') { bar.style.width = Math.round(100 * p.done / p.total) + '%'; bar.parentElement.nextElementSibling.textContent = `Opening ${p.done} of ${p.total}…`; } } });
lp.on('check-progress', (p) => { if (ui.checking) { ui.checking.done = p.done; ui.checking.total = p.total; if (ui.page === 'checks') { const b = $('[data-act="run-checks"]'); if (b) b.innerHTML = `<span class="spin"></span>Checking ${p.done}/${p.total}`; const bar = $('.progress i'); if (bar) bar.style.width = Math.round(100 * p.done / p.total) + '%'; } } });

(async () => { await refresh(); render(true); })().catch((e) => { view.innerHTML = `<div class="page"><div class="callout warn" style="margin-top:40px">${I('warn')}<div>LaunchPad could not start: ${esc(e.message)}</div></div></div>`; });
