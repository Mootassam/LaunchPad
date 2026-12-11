'use strict';
// Draws the LaunchPad icon (assets/icon.png, icon.ico, tray.png) from SVG. Run: electron tools/make-icon.js
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a6bff"/><stop offset="1" stop-color="#2f9bff"/></linearGradient>
<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd166"/><stop offset="1" stop-color="#ff7a45"/></linearGradient></defs>
<rect x="8" y="8" width="240" height="240" rx="60" fill="url(#g)"/>
<path d="M128 40c22 20 36 50 36 82 0 14-3 27-8 38h-56c-5-11-8-24-8-38 0-32 14-62 36-82z" fill="#fff"/>
<circle cx="128" cy="104" r="15" fill="#6d5efc"/>
<path d="M100 126l-26 20v34l30-18zM156 126l26 20v34l-30-18z" fill="#fff" opacity=".92"/>
<path d="M110 168h36l-8 26c-2 6-6 10-10 10s-8-4-10-10z" fill="url(#f)"/>
</svg>`;
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 256, height: 256, show: false, frame: false, transparent: true, webPreferences: { offscreen: true } });
  await w.loadURL('data:text/html,' + encodeURIComponent(`<html><body style="margin:0;background:transparent">${SVG}</body></html>`));
  await new Promise((r) => setTimeout(r, 400));
  const img = await w.webContents.capturePage({ x: 0, y: 0, width: 256, height: 256 });
  const base = img.resize({ width: 256, height: 256, quality: 'best' });
  const out = path.join(__dirname, '..', 'assets');
  fs.writeFileSync(path.join(out, 'icon.png'), base.toPNG());
  fs.writeFileSync(path.join(out, 'tray.png'), base.resize({ width: 32, height: 32, quality: 'best' }).toPNG());
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const pngs = sizes.map((s) => (s === 256 ? base : base.resize({ width: s, height: s, quality: 'best' })).toPNG());
  const head = Buffer.alloc(6); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  const dir = Buffer.alloc(16 * sizes.length); let off = 6 + dir.length;
  sizes.forEach((s, i) => { const b = i * 16; dir[b] = s === 256 ? 0 : s; dir[b + 1] = s === 256 ? 0 : s; dir.writeUInt16LE(1, b + 4); dir.writeUInt16LE(32, b + 6); dir.writeUInt32LE(pngs[i].length, b + 8); dir.writeUInt32LE(off, b + 12); off += pngs[i].length; });
  fs.writeFileSync(path.join(out, 'icon.ico'), Buffer.concat([head, dir, ...pngs]));
  console.log('icons written');
  app.exit(0);
});
