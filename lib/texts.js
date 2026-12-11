'use strict';
// Turns a product into the exact texts a site asks for (right length, right language, tracked link).

// Cut text to max characters at a word/sentence end, never mid-word.
function fit(text, max) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (!max || t.length <= max) return t;
  const cut = t.slice(0, max + 1);
  const sentence = cut.lastIndexOf('. ');
  if (sentence > max * 0.5) return cut.slice(0, sentence + 1);
  const cjk = /[　-鿿]/.test(t);
  if (cjk) { const p = Math.max(cut.lastIndexOf('。'), cut.lastIndexOf('，'), cut.lastIndexOf('、')); return (p > max * 0.6 ? cut.slice(0, p) : t.slice(0, max - 1)) + '…'; }
  const sp = cut.lastIndexOf(' ');
  return (sp > max * 0.5 ? cut.slice(0, sp) : t.slice(0, max - 1)).replace(/[,;:\-–—]$/, '') + '…';
}

const domainOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (_) { return ''; } };

function tracked(url, site, on) {
  if (!url || !on || !site) return url || '';
  try {
    const u = new URL(url);
    if (!u.searchParams.has('utm_source')) {
      u.searchParams.set('utm_source', String(site.id).replace(/^my-/, ''));
      u.searchParams.set('utm_medium', 'listing');
      u.searchParams.set('utm_campaign', 'launchpad');
    }
    return u.toString();
  } catch (_) { return url; }
}

function pickLang(p, key, zh) { return (zh && p[key + 'Zh']) || p[key] || ''; }

// All values for one site: what autofill + copy buttons use.
function valuesFor(p, site, opts = {}) {
  const zh = !!site && site.lang === 'zh';
  const website = tracked(p.website, site, opts.utm);
  const name = zh && p.nameZh ? p.nameZh : p.name || '';
  const tagline = pickLang(p, 'tagline', zh);
  const short = pickLang(p, 'short', zh) || tagline;
  const long = pickLang(p, 'long', zh) || short;
  const contact = (p.contactName || '').trim();
  const [first, ...rest] = contact.split(/\s+/);
  const tags = pickLang(p, 'tags', zh);
  const v = {
    name, nameEn: p.name || '', tagline: tagline || fit(short, 60), short: short || fit(long, 160), long,
    website, websitePlain: p.website || '', domain: domainOf(p.website), download: p.downloadUrl || website, pricingUrl: p.pricingUrl || '',
    version: p.version || '', releaseDate: p.releaseDate || '', category: p.category || '', tags, pricing: p.pricing || '', price: p.price || '',
    platforms: p.platforms || 'Windows', license: p.license || '', languages: p.languages || '', fileSize: p.fileSizeMB ? `${p.fileSizeMB} MB` : '',
    publisher: p.publisher || name, contactName: contact, firstName: first || '', lastName: rest.join(' '), email: p.email || '', country: p.country || '',
    telegram: p.telegram || '', twitter: p.twitter || '', github: p.github || '', youtube: p.youtube || '', logoUrl: p.logoUrl || '', screenshotUrl: p.screenshotUrl || '',
    releaseNotes: p.releaseNotes || '', competitors: p.competitors || '', padUrl: p.padUrl || '',
  };
  v.subject = zh ? `软件提交：${name} ${v.version}`.trim() : `Software submission: ${name} ${v.version}`.trim();
  v.pitch = pitch(p, v, zh);
  return v;
}

function pitch(p, v, zh) {
  if (zh) {
    return [`您好，`, ``, `我是 ${v.publisher} 的开发者，想提交我们的软件 ${v.name}${v.version ? ' ' + v.version : ''} 到贵站。`, ``,
      `简介：${v.short}`, ``, `官网：${v.website}`, `下载地址：${v.download}`, v.platforms ? `支持系统：${v.platforms}` : '', v.pricing ? `授权方式：${v.pricing}${v.price ? '（' + v.price + '）' : ''}` : '',
      v.padUrl ? `PAD 文件：${v.padUrl}` : '', ``, `安装包无广告、无捆绑软件。如需截图、图标或其它资料，请随时联系我。`, ``, `谢谢！`, v.contactName || v.publisher, v.email].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n').trim();
  }
  return [`Hello,`, ``, `I'm the developer of ${v.name}${v.version ? ' ' + v.version : ''} and would like to submit it to your site.`, ``,
    v.short, ``, `Website: ${v.website}`, `Download: ${v.download}`, v.platforms ? `Platform: ${v.platforms}` : '', v.pricing ? `License: ${v.pricing}${v.price ? ' (' + v.price + ')' : ''}` : '',
    v.padUrl ? `PAD file: ${v.padUrl}` : '', ``, `The installer is clean: no ads, no bundled software. I'm happy to send screenshots, an icon or anything else you need.`, ``,
    `Thank you!`, v.contactName || v.publisher, v.email].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n').trim();
}

// The fields shown with Copy / Insert buttons in the helper panel (in this order).
const COPY_FIELDS = [
  ['name', 'Product name'], ['tagline', 'Tagline'], ['short', 'Short description'], ['long', 'Full description'],
  ['website', 'Website'], ['download', 'Download link'], ['email', 'Email'], ['contactName', 'Your name'], ['publisher', 'Company / publisher'],
  ['version', 'Version'], ['category', 'Category'], ['tags', 'Tags / keywords'], ['pricing', 'Pricing'], ['price', 'Price'], ['platforms', 'Platform'],
  ['license', 'License'], ['fileSize', 'File size'], ['releaseDate', 'Release date'], ['country', 'Country'], ['telegram', 'Telegram'], ['twitter', 'X / Twitter'],
  ['github', 'GitHub'], ['youtube', 'Video'], ['logoUrl', 'Logo URL'], ['screenshotUrl', 'Screenshot URL'], ['padUrl', 'PAD file URL'],
  ['releaseNotes', 'What\'s new'], ['competitors', 'Alternative to'], ['subject', 'Email subject'], ['pitch', 'Email / message'],
];

// Description lengths most download sites + PAD files ask for.
function lengths(p) {
  const src = [p.tagline, p.short, p.long].filter(Boolean).map((x) => x.replace(/\s+/g, ' ').trim());
  // the longest text that fits: one you wrote, or the full description cut at a sentence end;
  // nothing fits: the shortest one, cut nicely
  const pick = (max) => {
    const cands = src.filter((x) => x.length <= max);
    const long = src[src.length - 1];
    if (long && long.length > max) { const c = fit(long, max); if (!c.endsWith('…')) cands.push(c); }
    return cands.sort((a, b) => b.length - a.length)[0] || fit(src[0] || '', max);
  };
  return { d45: pick(45), d80: pick(80), d250: pick(250), d450: pick(450), d2000: pick(2000) };
}

module.exports = { fit, valuesFor, tracked, domainOf, COPY_FIELDS, lengths };
