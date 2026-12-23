'use strict';
// LaunchPad pages inside the extension: window.lp talks to the engine (background) with chrome.runtime
// messages; files (images, installer, backups) are picked and saved right here in the page.
(() => {
  const call = (ch) => async (...args) => {
    const r = await chrome.runtime.sendMessage({ ch, args });
    if (!r || !r.ok) throw new Error((r && r.error) || 'Something went wrong.');
    return r.data;
  };
  const CH = ['state', 'settings', 'product-add', 'product-update', 'product-remove', 'product-duplicate',
    'rec-set', 'rec-bulk', 'site-add', 'site-edit', 'site-reset', 'site-remove',
    'helper-state', 'helper-fill', 'helper-clear', 'helper-insert', 'helper-attach', 'helper-nav', 'helper-status', 'helper-current-url', 'helper-next', 'helper-close',
    'auto-run', 'checks-run', 'texts', 'pad-preview', 'open-url', 'open-dashboard'];
  const api = {};
  for (const ch of CH) api[ch.replace(/-([a-z])/g, (x, c) => c.toUpperCase())] = call(ch);

  // --- theme: the engine has no screen, so light/dark is worked out here
  const sysDark = matchMedia('(prefers-color-scheme: dark)');
  const isDark = (settings) => { const t = settings && settings.theme; return t === 'light' ? false : t === 'dark' ? true : sysDark.matches; };
  let lastSettings = null;
  api.state = async () => { const s = await call('state')(); lastSettings = s.settings; s.dark = isDark(s.settings); return s; };
  api.helperState = async () => { const st = await call('helper-state')(); if (st) { if (!lastSettings) lastSettings = (await call('state')()).settings; st.dark = isDark(lastSettings); } return st; };

  // --- Start: open the site tab, then the side panel next to it (must happen in the click itself)
  let myWindow = null;
  chrome.windows.getCurrent().then((w) => { myWindow = w.id; }).catch(() => {});
  api.openSubmit = async (pid, sid, queue) => {
    let panel = null;
    if (myWindow != null && chrome.sidePanel && chrome.sidePanel.open) panel = chrome.sidePanel.open({ windowId: myWindow }).catch(() => 'no');
    const r = await call('open-submit')(pid, sid, queue, myWindow);
    if ((await panel) === 'no' && typeof toast === 'function') toast('Click the LaunchPad icon (top right of Chrome), then "Open side panel", to see your texts next to the site.', 'info', 6000);
    return r;
  };
  api.helperNext = async () => { const r = await call('helper-next')(); return r; };

  // --- files picked in the page (the engine cannot open files)
  const pick = (accept, multiple) => new Promise((resolve) => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept; inp.multiple = !!multiple;
    inp.addEventListener('change', () => resolve([...inp.files]), { once: true });
    addEventListener('focus', () => setTimeout(() => { if (!inp.files.length) resolve(null); }, 600), { once: true });
    inp.click();
  });
  const asDataUrl = (file) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(file); });
  // shrink big pictures so they fit in Chrome's storage and upload fast (sites rarely want more than 1920 px)
  async function shrink(file, maxW) {
    const url = await asDataUrl(file);
    if (/svg|gif|icon/.test(file.type) || file.size < 400 * 1024) return url;
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, maxW / img.naturalWidth);
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return file.type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9);
  }
  api.pickImages = async (multi) => {
    const files = await pick('image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/x-icon', multi);
    if (!files || !files.length) return null;
    const out = []; for (const f of files) out.push(await shrink(f, multi ? 1920 : 1024));
    return out;
  };
  api.imageUrl = async (f) => (/^data:image\//.test(f || '') ? f : null);
  api.pickInstaller = async () => {
    const files = await pick('.exe,.msi,.msix,.msixbundle,.zip', false);
    if (!files || !files.length) return null;
    const f = files[0];
    const buf = await f.arrayBuffer();
    const sha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    let type = /\.msi$/i.test(f.name) ? 'msi' : /\.msix(bundle)?$/i.test(f.name) ? 'msix' : 'exe';
    if (type === 'exe') { const head = new TextDecoder('latin1').decode(new Uint8Array(buf, 0, Math.min(buf.byteLength, 4 * 1024 * 1024))); if (/Inno Setup/i.test(head)) type = 'inno'; else if (/Nullsoft|NSIS/i.test(head)) type = 'nullsoft'; }
    await call('installer-sha')(f.name, sha);
    return { path: f.name, mb: +(f.size / 1048576).toFixed(1), type, sha };
  };
  api.sha256 = async () => '';

  // --- files saved from the page (they go to your Downloads folder)
  const download = (name, text, type) => {
    const url = URL.createObjectURL(new Blob([text], { type: (type || 'text/plain') + ';charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return name;
  };
  const save = (ch) => async (...a) => { const f = await call(ch)(...a); return download(f.name, f.text, f.type); };
  api.padSave = save('pad-file');
  api.csvSave = (pid) => save('csv-file')(pid);
  api.backupSave = save('backup-file');
  api.wingetSave = async (pid) => {
    const r = await call('winget-files')(pid);
    if (!r.ok) return r;
    for (const f of r.out) download(f.name, f.text, 'text/yaml');
    return { ...r, dir: 'your Downloads folder' };
  };
  api.backupRestore = async () => {
    const files = await pick('.json,application/json', false);
    if (!files || !files.length) return null;
    return call('backup-import')(await files[0].text());
  };
  api.copy = async (text) => { await navigator.clipboard.writeText(String(text == null ? '' : text)); return true; };
  api.showFile = async () => true;      // files are in your Downloads folder
  api.openData = async () => true;
  api.sitesLogout = async () => { throw new Error('LaunchPad uses your own Chrome logins. Use each site\'s Sign out.'); };

  // --- events from the engine
  const subs = {};
  const fire = (ev, data) => { for (const f of subs[ev] || []) { try { f(data); } catch (_) {} } };
  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg || !msg.lpEvent) return;
    if (msg.lpEvent === 'helper-load' && msg.data) msg.data.dark = isDark(lastSettings);
    fire(msg.lpEvent, msg.data);
    if (msg.lpEvent === 'changed' && (msg.data === 'settings' || msg.data === 'all')) call('state')().then((s) => { lastSettings = s.settings; fire('theme', { dark: isDark(s.settings) }); }).catch(() => {});
  });
  sysDark.addEventListener('change', () => fire('theme', { dark: isDark(lastSettings) }));
  api.on = (ev, fn) => { (subs[ev] = subs[ev] || []).push(fn); return () => { subs[ev] = subs[ev].filter((x) => x !== fn); }; };
  window.lp = api;
})();
