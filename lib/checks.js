'use strict';
// Checks your listing pages: is the page up, does it link to your website (backlink, follow or nofollow),
// and does it show your current version.
const { domainOf } = require('./texts');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

function versionsIn(html) {
  const out = new Set();
  const re = /(?:version|ver\.?|v)\s*[:\-]?\s*(\d+\.\d+(?:\.\d+){0,2})/gi;
  let m; while ((m = re.exec(html)) && out.size < 8) out.add(m[1]);
  return [...out];
}
const cmpVer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };

function analyse(html, product) {
  const text = String(html || '');
  const domains = [domainOf(product.website), domainOf(product.downloadUrl)].filter(Boolean);
  const uniq = [...new Set(domains.map((d) => d.split('.').slice(-2).join('.')))];       // download.glotchat.com counts as glotchat.com
  const links = [];
  const re = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>/gi;
  let m;
  while ((m = re.exec(text))) {
    const href = m[1];
    if (!/^https?:|^\/\//i.test(href)) continue;
    const host = domainOf(href.startsWith('//') ? 'https:' + href : href);
    if (!host || !uniq.some((d) => host === d || host.endsWith('.' + d))) continue;
    const rel = (/\brel\s*=\s*["']([^"']*)["']/i.exec(m[0]) || [])[1] || '';
    links.push({ href, nofollow: /nofollow|ugc|sponsored/i.test(rel) });
  }
  // some sites hide the real link behind their own redirect (?url=...) : count a mention of the domain too
  const mentioned = uniq.some((d) => text.toLowerCase().includes(d));
  const backlink = links.length ? (links.some((l) => !l.nofollow) ? 'follow' : 'nofollow') : mentioned ? 'mention' : 'none';
  const found = versionsIn(text.replace(/<[^>]+>/g, ' '));
  let version = 'unknown';
  if (product.version) {
    if (new RegExp(`(^|[^\\d.])${product.version.replace(/\./g, '\\.')}($|[^\\d])`).test(text)) version = 'current';
    else if (found.length) version = found.some((v) => cmpVer(v, product.version) < 0) ? 'old' : 'unknown';
  }
  return { backlink, links: links.length, version, versions: found.slice(0, 4) };
}

async function checkOne(fetchFn, url, product) {
  const started = Date.now();
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 25000);
    const r = await fetchFn(url, { signal: ctl.signal, headers: { 'user-agent': UA, 'accept-language': 'en-US,en;q=0.9' }, redirect: 'follow' });
    clearTimeout(t);
    if (r.status === 404 || r.status === 410) return { at: Date.now(), state: 'gone', code: r.status, ms: Date.now() - started };
    if (r.status === 403 || r.status === 429 || r.status === 503) return { at: Date.now(), state: 'blocked', code: r.status, ms: Date.now() - started };
    if (r.status >= 400) return { at: Date.now(), state: 'error', code: r.status, ms: Date.now() - started };
    const html = (await r.text()).slice(0, 3 * 1024 * 1024);
    if (/cf-browser-verification|challenge-platform|Just a moment\.\.\.|Checking your browser/i.test(html.slice(0, 20000)) && !analyse(html, product).links) {
      return { at: Date.now(), state: 'blocked', code: r.status, ms: Date.now() - started };
    }
    return { at: Date.now(), state: 'ok', code: r.status, ms: Date.now() - started, ...analyse(html, product) };
  } catch (e) {
    return { at: Date.now(), state: 'error', code: 0, error: e.name === 'AbortError' ? 'Timed out' : String(e.message || e).slice(0, 120), ms: Date.now() - started };
  }
}

// run many checks, a few at a time
async function checkMany(fetchFn, jobs, onEach, parallel = 4) {
  const q = [...jobs];
  let done = 0;
  await Promise.all(Array.from({ length: Math.min(parallel, q.length) }, async () => {
    while (q.length) {
      const j = q.shift();
      const res = await checkOne(fetchFn, j.url, j.product);
      done++;
      onEach(j, res, done, jobs.length);
    }
  }));
}

module.exports = { checkOne, checkMany, analyse, versionsIn };
