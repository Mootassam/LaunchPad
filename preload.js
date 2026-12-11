'use strict';
// The only bridge between LaunchPad's windows and its engine (the pages have no access to files or programs).
const { contextBridge, ipcRenderer } = require('electron');

const call = (ch) => (...a) => ipcRenderer.invoke(ch, ...a).then((r) => { if (!r || !r.ok) throw new Error((r && r.error) || 'Something went wrong.'); return r.data; });
const CH = ['state', 'settings', 'product-add', 'product-update', 'product-remove', 'product-duplicate', 'pick-images', 'pick-installer', 'image-url',
  'rec-set', 'rec-bulk', 'site-add', 'site-edit', 'site-reset', 'site-remove', 'open-submit',
  'helper-state', 'helper-fill', 'helper-clear', 'helper-insert', 'helper-attach', 'helper-nav', 'helper-status', 'helper-current-url', 'helper-next', 'helper-close',
  'auto-run', 'checks-run', 'texts', 'pad-preview', 'pad-save', 'winget-save', 'sha256', 'csv-save', 'backup-save', 'backup-restore',
  'open-url', 'open-data', 'show-file', 'copy', 'sites-logout', 'google-status', 'google-login', 'google-logout'];
const api = {};
for (const ch of CH) api[ch.replace(/-([a-z])/g, (m, c) => c.toUpperCase())] = call(ch);
const EVENTS = ['changed', 'theme', 'helper', 'helper-load', 'nav', 'auto-progress', 'check-progress'];
api.on = (ev, fn) => { if (!EVENTS.includes(ev)) return () => {}; const h = (e, d) => fn(d); ipcRenderer.on(ev, h); return () => ipcRenderer.off(ev, h); };
contextBridge.exposeInMainWorld('lp', api);
