'use strict';
/* global lp, esc, I, toast, favicon, STATUS, KIND, busyBtn */
// The panel on the right of the submit window: fill the page, copy/insert your texts, save the result.

const $ = (s, r = document) => r.querySelector(s);
const hp = $('#hp');
let H = null;               // helper state from the engine
let nav = { url: '', back: false, fwd: false, loading: false };
let lastResult = '';
let showAll = false;
let loaded = false;

function render() {
  if (!H) {
    hp.innerHTML = loaded && window.chrome && chrome.runtime && chrome.runtime.id
      ? `<div class="hp-empty" style="flex-direction:column;gap:12px;text-align:center;padding:24px"><b style="font-size:15px">No site open yet</b><span style="color:var(--muted)">Open LaunchPad and press <b>Start</b> on a site. It opens in a tab and your texts appear here.</span><button class="btn primary" data-a="dash">Open LaunchPad</button></div>`
      : '<div class="hp-empty"><span class="spin"></span></div>';
    return;
  }
  document.documentElement.dataset.theme = H.dark ? 'dark' : 'light';
  const s = H.site; const r = H.rec; const st = r.status;
  const MAIN = ['name', 'tagline', 'short', 'long', 'website', 'download', 'email', 'contactName', 'publisher', 'version', 'category', 'tags', 'pricing', 'price'];
  const isMsg = s.kind === 'email';
  const fields = H.fields.filter((f) => showAll || MAIN.includes(f.k) || (isMsg && ['subject', 'pitch'].includes(f.k)));
  if (isMsg) fields.sort((a, b) => (['subject', 'pitch'].includes(b.k) ? 1 : 0) - (['subject', 'pitch'].includes(a.k) ? 1 : 0));
  hp.innerHTML = `
  <div class="hp-nav" style="position:relative">
    <button class="btn xs icon ghost" data-a="back" ${nav.back ? '' : 'disabled'} title="Back">${I('back', 'sm')}</button>
    <button class="btn xs icon ghost" data-a="fwd" ${nav.fwd ? '' : 'disabled'} title="Forward">${I('fwd', 'sm')}</button>
    <button class="btn xs icon ghost" data-a="reload" title="Reload">${nav.loading ? '<span class="spin" style="width:12px;height:12px"></span>' : I('reload', 'sm')}</button>
    <input class="inp grow" id="addr" value="${esc(nav.url)}" spellcheck="false" title="${esc(nav.url)}">
    <button class="btn xs icon ghost" data-a="home" title="Back to the submit page">${I('home', 'sm')}</button>
    ${window.chrome && chrome.runtime && chrome.runtime.id ? '' : `<button class="btn xs icon ghost" data-a="external" title="Open in my browser">${I('ext', 'sm')}</button>`}
  </div>
  <div class="hp-head">${favicon(s)}<div class="grow"><h2 class="ellipsis">${esc(s.name)}</h2>
    <div class="row wrap" style="gap:6px;margin-top:5px"><span class="pill st-${st}">${STATUS[st].label}</span><span class="tag">${esc(KIND[s.kind] || '')}</span>${s.cost !== 'free' ? `<span class="tag ${s.cost}">${s.cost === 'paid' ? 'Paid' : 'Free + paid'}</span>` : ''}${s.lang === 'zh' ? '<span class="tag lang">中文 texts</span>' : ''}</div></div></div>
  <div class="hp-body">
    ${nav.error ? `<div class="err">${esc(nav.error)}</div>` : ''}
    ${nav.googleBlocked ? `<div class="callout info">${I('info')}<div><b>Google sign-in only works in your own browser.</b> Google blocks it inside apps. Open this site in Chrome (you are already signed in to Google there), press "Continue with Google", then copy your texts from this panel.<div style="margin-top:8px"><button class="btn sm primary" data-a="external">${I('ext', 'sm')}Open in Chrome</button></div></div></div>` : ''}
    ${/just a moment|attention required|verify you are human/i.test(nav.title || '') ? `<div class="callout warn">${I('warn')}<div>The site is checking that you are human (Cloudflare). Wait a few seconds or tick the box. If it keeps failing, press ${I('ext', 'sm')} to finish this site in your own browser (copy your texts from here).</div></div>` : ''}
    ${s.tip ? `<div class="tipbox">${I('bulb')}<div>${esc(s.tip)}</div></div>` : ''}
    <div class="hp-actions">
      <button class="btn primary wide" data-a="fill" data-busy-text="Filling">${I('wand')}Fill this page</button>
      <button class="btn sm" data-a="attach-logo" ${H.product.hasLogo ? '' : 'disabled'}>${I('image', 'sm')}Put logo</button>
      <button class="btn sm" data-a="attach-shots" ${H.product.screenshots.length ? '' : 'disabled'}>${I('upload', 'sm')}Put screenshots</button>
    </div>
    ${lastResult}
    <div class="sec-t">Your texts <span class="faint" style="text-transform:none;letter-spacing:0;font-weight:600">click a field on the page, then Insert</span></div>
    <div class="flist">${fields.map((f) => `<div class="fitem" data-k="${f.k}"><div class="txt" data-a="copy" title="Click to copy"><div class="k">${esc(f.label)}</div><div class="v">${esc(f.v)}</div></div>
      <div class="b"><button class="btn xs icon ghost" data-a="copy" title="Copy">${I('copy', 'sm')}</button><button class="btn xs" data-a="insert" title="Type it into the field you clicked on the page">${I('insert', 'sm')}Insert</button></div></div>`).join('')}</div>
    <button class="btn sm ghost" data-a="more">${showAll ? 'Show fewer' : `Show all ${H.fields.length} fields`}</button>
  </div>
  <div class="hp-foot">
    <div class="status-grid">${[['submitted', 'Sent'], ['listed', 'Listed'], ['rejected', 'Rejected'], ['skipped', 'Skip']].map(([k, l]) => `<button class="status-btn ${st === k ? 'on' : ''}" style="--c:${STATUS[k].c}" data-a="status" data-v="${k}">${l}</button>`).join('')}</div>
    <div class="row"><input class="inp" id="lurl" placeholder="Link to my page there (when listed)" value="${esc(r.listingUrl || '')}" spellcheck="false" style="height:32px;font-size:12.5px"><button class="btn sm icon" data-a="use-url" title="Use this page's address">${I('link', 'sm')}</button></div>
    <div class="row"><span class="faint grow" style="font-size:12px">${H.queue.length ? `${H.queue.length} more in the queue · next: ${esc(H.queue[0].name)}` : 'Last site of the queue'}</span>
      <button class="btn sm ${['submitted', 'listed', 'rejected', 'skipped'].includes(st) ? 'primary' : ''}" data-a="next" ${H.queue.length ? '' : 'disabled'}>Next site${I('next', 'sm')}</button></div>
  </div>`;
}

function flash(k) { const el = document.querySelector(`.fitem[data-k="${k}"]`); if (el) { el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 700); } }
const valueOf = (k) => (H.fields.find((f) => f.k === k) || {}).v || '';

const A = {
  dash: () => lp.openDashboard(),
  back: () => lp.helperNav('back'), fwd: () => lp.helperNav('fwd'), reload: () => lp.helperNav('reload'), home: () => lp.helperNav('home'), external: () => lp.helperNav('external'),
  fill: (el) => busyBtn(el, async () => {
    const r = await lp.helperFill(false);
    const n = r.filled.length;
    lastResult = `<div class="result">${n ? `<b>${n} field${n > 1 ? 's' : ''} filled</b> (green on the page). Check them, then submit on the page.` : 'No empty field I understand on this page. Open the submit form (you may need to sign in first), or use Insert below.'}
      ${r.missed.length ? `<div class="miss">Fill yourself (orange): ${esc([...new Set(r.missed)].slice(0, 6).join(', '))}</div>` : ''}
      ${r.files ? `<div class="faint" style="margin-top:4px">${r.files} upload box${r.files > 1 ? 'es' : ''} found: use "Put logo" / "Put screenshots".</div>` : ''}</div>`;
    render();
  }),
  'attach-logo': async () => { const r = await lp.helperAttach('logo'); toast(r.count ? 'Logo added to the upload box' : r.note, r.count ? 'ok' : 'info', 4500); },
  'attach-shots': async () => { const r = await lp.helperAttach('auto'); toast(r.count ? `Added to ${r.count} upload box${r.count > 1 ? 'es' : ''}` : r.note, r.count ? 'ok' : 'info', 4500); },
  copy: async (el) => { const k = el.closest('.fitem').dataset.k; await lp.copy(valueOf(k)); flash(k); toast('Copied: paste with Ctrl+V', 'ok', 1600); },
  insert: async (el) => { const k = el.closest('.fitem').dataset.k; const ok = await lp.helperInsert(valueOf(k)); if (ok) flash(k); else { await lp.copy(valueOf(k)); toast('Click a field on the page first. (Copied it too: Ctrl+V works.)', 'info', 3500); } },
  more: () => { showAll = !showAll; render(); },
  status: async (el) => {
    const v = el.dataset.v;
    const extra = {}; const u = $('#lurl').value.trim(); if (u) extra.listingUrl = u;
    H = await lp.helperStatus(v, extra);
    toast(v === 'listed' ? 'Listed! 🎉' : `Saved: ${STATUS[v].label}`, 'ok', 1800);
    render();
  },
  'use-url': async () => { const u = await lp.helperCurrentUrl(); $('#lurl').value = u; await lp.recSet(H.product.id, H.site.id, { listingUrl: u }); toast('Saved this page as your listing', 'ok', 1800); },
  next: async () => { lastResult = ''; await lp.helperNext(); },
};

document.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-a]');
  if (!a || a.disabled || !A[a.dataset.a]) return;
  try { await A[a.dataset.a](a, e); } catch (err) { toast(err.message, 'bad', 4000); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'addr') lp.helperNav('go', e.target.value.trim());
  if (e.key === 'Enter' && e.target.id === 'lurl') { lp.recSet(H.product.id, H.site.id, { listingUrl: e.target.value.trim() }).then(() => toast('Saved', 'ok', 1200)); }
});
document.addEventListener('change', (e) => { if (e.target.id === 'lurl') lp.recSet(H.product.id, H.site.id, { listingUrl: e.target.value.trim() }).catch(() => {}); });

lp.on('helper-load', (st) => { H = st; lastResult = ''; nav = { url: '', back: false, fwd: false, loading: true }; render(); });
lp.on('nav', (n) => {
  nav = { ...nav, ...n, error: n.error || (n.url && n.url !== nav.url ? '' : nav.error) };
  if (n.error === undefined && n.loading) nav.error = '';
  const addr = $('#addr');
  if (addr && document.activeElement === addr) return;            // you are typing an address
  if (H) render();
});
lp.on('changed', async (what) => { if (what === 'progress' || what === 'products' || what === 'settings') { const st = await lp.helperState(); if (st) { H = st; if (document.activeElement && ['lurl', 'addr'].includes(document.activeElement.id)) return; render(); } } });
lp.on('theme', ({ dark }) => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; });

lp.helperState().then((st) => { loaded = true; H = st || null; render(); }).catch(() => { loaded = true; render(); });
