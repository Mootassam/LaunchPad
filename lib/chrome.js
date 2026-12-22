'use strict';
// LaunchPad runs inside the user's real Google Chrome (Cloudflare checks and Google sign-in work there).
// Chrome is started with its own LaunchPad profile and a local debugging port; LaunchPad talks to it with
// the Chrome DevTools Protocol only when you press a button (fill, upload, back...), never in the background.
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

function findChrome() {
  const env = process.env;
  const list = [
    env.LP_CHROME,
    path.join(env.ProgramFiles || 'C:\\Program Files', 'Google\\Chrome\\Application\\chrome.exe'),
    path.join(env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Google\\Chrome\\Application\\chrome.exe'),
    env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe'),
  ].filter(Boolean);
  for (const f of list) if (fs.existsSync(f)) return f;
  for (const hive of ['HKLM', 'HKCU']) {               // the path Chrome registered itself
    try {
      const out = execFileSync('reg', ['query', `${hive}\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\chrome.exe`, '/ve'], { encoding: 'utf8', windowsHide: true });
      const m = out.match(/REG_SZ\s+(.+chrome\.exe)/i);
      if (m && fs.existsSync(m[1].trim())) return m[1].trim();
    } catch (_) { /* not there */ }
  }
  return null;
}

// a tiny CDP client over one WebSocket to the browser; pages are reached with flat sessions
class Cdp {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.wait = new Map(); this.handlers = new Set();
    ws.addEventListener('message', (ev) => {
      let m; try { m = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString('utf8')); } catch (_) { return; }
      if (m.id && this.wait.has(m.id)) { const w = this.wait.get(m.id); this.wait.delete(m.id); m.error ? w.rej(new Error(m.error.message)) : w.res(m.result); return; }
      if (m.method) for (const h of this.handlers) { try { h(m.method, m.params || {}, m.sessionId); } catch (_) {} }
    });
    ws.addEventListener('close', () => { for (const w of this.wait.values()) w.rej(new Error('Chrome was closed.')); this.wait.clear(); this.closed = true; for (const h of this.handlers) { try { h('closed', {}); } catch (_) {} } });
  }
  send(method, params = {}, sessionId, timeout = 15000) {
    if (this.closed) return Promise.reject(new Error('Chrome was closed.'));
    const id = ++this.id;
    return new Promise((res, rej) => {
      const t = setTimeout(() => { if (this.wait.delete(id)) rej(new Error('Chrome did not answer.')); }, timeout);
      this.wait.set(id, { res: (v) => { clearTimeout(t); res(v); }, rej: (e) => { clearTimeout(t); rej(e); } });
      this.ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
    });
  }
  on(fn) { this.handlers.add(fn); return () => this.handlers.delete(fn); }
}

class ChromeHost {
  constructor({ profile, exe }) { this.profile = profile; this.exe = exe || findChrome(); this.cdp = null; this.sessions = new Map(); }

  args(extra) {
    return [`--user-data-dir=${this.profile}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check',
      '--disable-features=ChromeWhatsNewUI', ...extra];
  }
  // open a window in LaunchPad's Chrome (starts Chrome the first time, later Chrome just adds the window)
  launch(extra) {
    if (!this.exe) throw new Error('Google Chrome is not installed. Install it from google.com/chrome, then open LaunchPad again.');
    const p = spawn(this.exe, this.args(extra), { detached: true, stdio: 'ignore', windowsHide: false });
    p.unref();
  }

  async connect(timeoutMs = 20000) {
    if (this.cdp && !this.cdp.closed) return this.cdp;
    const file = path.join(this.profile, 'DevToolsActivePort');
    const t0 = Date.now(); let lastErr = null;
    while (Date.now() - t0 < timeoutMs) {
      try {
        const [port, wsPath] = fs.readFileSync(file, 'utf8').split(/\r?\n/);
        const ws = new WebSocket(`ws://127.0.0.1:${port.trim()}${wsPath.trim()}`);
        await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', () => rej(new Error('no connection')), { once: true }); });
        this.cdp = new Cdp(ws); this.sessions.clear();
        this.cdp.on((method, p) => { if (method === 'Target.detachedFromTarget') for (const [k, v] of this.sessions) if (v === p.sessionId) this.sessions.delete(k); });
        await this.cdp.send('Target.setDiscoverTargets', { discover: true });
        return this.cdp;
      } catch (e) { lastErr = e; await new Promise((r) => setTimeout(r, 300)); }
    }
    throw new Error('Could not connect to Chrome' + (lastErr ? ` (${lastErr.message})` : '') + '. Close all LaunchPad Chrome windows and try again.');
  }

  async targets() { const c = await this.connect(); return (await c.send('Target.getTargets')).targetInfos.filter((t) => t.type === 'page'); }
  async session(targetId) {
    if (this.sessions.has(targetId)) return this.sessions.get(targetId);
    const c = await this.connect();
    const { sessionId } = await c.send('Target.attachToTarget', { targetId, flatten: true });
    this.sessions.set(targetId, sessionId);
    return sessionId;
  }
  async page(targetId, method, params, timeout) { const c = await this.connect(); return c.send(method, params || {}, await this.session(targetId), timeout); }
  async newWindow(url, bounds) {
    const c = await this.connect();
    const { targetId } = await c.send('Target.createTarget', { url, newWindow: true });
    if (bounds) await this.place(targetId, bounds).catch(() => {});
    return targetId;
  }
  async place(targetId, b) {
    const c = await this.connect();
    const { windowId } = await c.send('Browser.getWindowForTarget', { targetId });
    await c.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } }).catch(() => {});
    await c.send('Browser.setWindowBounds', { windowId, bounds: { left: b.x, top: b.y, width: b.width, height: b.height } });
  }
  async front(targetId) { const c = await this.connect(); await c.send('Target.activateTarget', { targetId }).catch(() => {}); }
  async waitTarget(test, timeoutMs = 15000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) { const t = (await this.targets()).find(test); if (t) return t; await new Promise((r) => setTimeout(r, 250)); }
    return null;
  }

  // run code in every frame of a page, in a private "world" (the site's own scripts cannot see it)
  async evalFrames(targetId, expression) {
    const { frameTree } = await this.page(targetId, 'Page.getFrameTree');
    const frames = []; const walk = (n) => { frames.push(n.frame.id); (n.childFrames || []).forEach(walk); }; walk(frameTree);
    const out = [];
    for (const frameId of frames) {
      try {
        const { executionContextId } = await this.page(targetId, 'Page.createIsolatedWorld', { frameId, worldName: 'launchpad', grantUniveralAccess: false });
        const r = await this.page(targetId, 'Runtime.evaluate', { expression, contextId: executionContextId, returnByValue: true, awaitPromise: true, userGesture: true }, 6000);
        if (r && r.result && r.result.value) out.push(r.result.value);
      } catch (_) { /* a frame that does not allow it (other site, still loading) */ }
    }
    return out;
  }
}

module.exports = { findChrome, ChromeHost };
