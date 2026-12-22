'use strict';
// LaunchPad pages run in Chrome and talk to the LaunchPad engine on 127.0.0.1 (secret token from the link).
(() => {
  const m = location.hash.match(/t=([\w-]+)/);
  if (m) { sessionStorage.setItem('lpTok', m[1]); history.replaceState(null, '', location.pathname); }
  const tok = sessionStorage.getItem('lpTok') || '';
  const call = (ch) => async (...a) => {
    let r;
    try { r = await fetch('/api/' + ch, { method: 'POST', headers: { 'content-type': 'application/json', 'x-lp': tok }, body: JSON.stringify(a) }); }
    catch (_) { throw new Error('LaunchPad is closed. Open it again from the Start menu.'); }
    if (r.status === 403) throw new Error('This LaunchPad window is old. Close it and open LaunchPad again.');
    const j = await r.json();
    if (!j || !j.ok) throw new Error((j && j.error) || 'Something went wrong.');
    return j.data;
  };
  const CH = ['state', 'settings', 'product-add', 'product-update', 'product-remove', 'product-duplicate', 'pick-images', 'pick-installer', 'image-url',
    'rec-set', 'rec-bulk', 'site-add', 'site-edit', 'site-reset', 'site-remove', 'open-submit',
    'helper-state', 'helper-fill', 'helper-clear', 'helper-insert', 'helper-attach', 'helper-nav', 'helper-status', 'helper-current-url', 'helper-next', 'helper-close',
    'auto-run', 'checks-run', 'texts', 'pad-preview', 'pad-save', 'winget-save', 'sha256', 'csv-save', 'backup-save', 'backup-restore',
    'open-url', 'open-data', 'show-file', 'copy', 'sites-logout'];
  const api = {};
  for (const ch of CH) api[ch.replace(/-([a-z])/g, (x, c) => c.toUpperCase())] = call(ch);
  const subs = {};
  const es = new EventSource('/events?t=' + encodeURIComponent(tok));
  es.onmessage = (e) => { let d; try { d = JSON.parse(e.data); } catch (_) { return; } for (const f of subs[d.ch] || []) { try { f(d.data); } catch (_) {} } };
  api.on = (ev, fn) => { (subs[ev] = subs[ev] || []).push(fn); return () => { subs[ev] = subs[ev].filter((x) => x !== fn); }; };
  window.lp = api;
})();
