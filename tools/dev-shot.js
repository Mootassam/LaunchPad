'use strict';
// Development only: screenshots every page (LP_SHOT=<folder>), then quits.
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = async function shot(win, dir, ctx) {
  fs.mkdirSync(dir, { recursive: true });
  const js = (c) => win.webContents.executeJavaScript(c);
  const snap = async (name) => { await wait(900); win.focus(); const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(dir, name + '.png'), img.toPNG()); };
  try {
    await wait(1500);
    for (const p of ['dashboard', 'sites', 'product', 'toolkit', 'checks', 'settings']) { await js(`go('${p}')`); await snap(p); }
    await js(`go('sites'); openDrawer('softpedia')`); await snap('drawer');
    await js(`closeDrawer(); ACT['add-site']()`); await snap('modal');
    await js(`closeModal(); document.documentElement.dataset.theme='light'; go('dashboard')`); await snap('dashboard-light');
    if (process.env.LP_SHOT_GOOGLE) {               // the "Sign in to Google" window
      const { BrowserWindow } = require('electron');
      await js(`go('settings'); lp.googleLogin()`); await wait(7000);
      const g = BrowserWindow.getAllWindows().find((w) => w !== win && /google/i.test(w.webContents.getURL()));
      if (g) { fs.writeFileSync(path.join(dir, 'google.txt'), g.webContents.getURL() + '\n' + g.webContents.getTitle()); fs.writeFileSync(path.join(dir, 'google.png'), (await g.webContents.capturePage()).toPNG()); g.close(); await wait(800); }
      await snap('settings-after');
    }
    if (process.env.LP_SHOT_HELPER) {
      const pid = await js('ui.pid');
      ctx.openSubmit(pid, process.env.LP_SHOT_HELPER, []);
      await wait(9000);
      const h = ctx.helper();
      const r = await h.panel.webContents.executeJavaScript(`document.querySelector('[data-a=fill]').click(); 1`);
      await wait(2500);
      h.win.focus(); await wait(800);
      const dump = await h.site.webContents.executeJavaScript(`[...document.querySelectorAll('input,textarea,select')].filter(e=>e.offsetParent).map(e=>(e.name||e.id||e.placeholder)+' = '+String(e.value).slice(0,70)+' ['+(e.getAttribute('data-launchpad')||'')+']').join('\\n')`);
      fs.writeFileSync(path.join(dir, 'helper-fields.txt'), dump);
      // the panel, drawn in the main window (views cannot be captured while hidden)
      win.setSize(420, 900); await win.loadFile(path.join(__dirname, '..', 'ui', 'helper.html')); await wait(1200);
      await win.webContents.executeJavaScript(`document.querySelector('[data-a=fill]') && 1`);
      try { fs.writeFileSync(path.join(dir, 'helper-panel.png'), (await win.webContents.capturePage()).toPNG()); } catch (e) { fs.writeFileSync(path.join(dir, 'panel-error.txt'), String(e)); }
      fs.writeFileSync(path.join(dir, 'helper-title.txt'), h.site.webContents.getTitle() + ' | ' + process.versions.chrome);
      fs.writeFileSync(path.join(dir, 'helper-result.txt'), await h.panel.webContents.executeJavaScript(`document.querySelector('.result') ? document.querySelector('.result').innerText : 'no result'`));
    }
  } catch (e) { fs.writeFileSync(path.join(dir, 'error.txt'), String(e.stack || e)); }
  app.exit(0);
};
