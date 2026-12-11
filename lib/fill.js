'use strict';
// Code that runs INSIDE the site's page (every frame) to fill its form.
// It only types into empty text fields it understands. It never ticks boxes, never touches
// passwords / captchas / payment fields and never presses Submit: you check and submit yourself.

/* eslint-disable no-undef */
function pageFill(V, OPT) {
  const RULES = [
    // key, pattern on the field's label/name/placeholder (first match wins)
    ['skip', /pass(word)?|captcha|cvc|cvv|card ?number|credit|coupon|promo|otp|verification ?code|验证码|密码|search|搜索|phone|mobile|tel\b|电话|手机|qq\b|wechat|微信|zip|postal|address|地址|city|state|birth|age\b|gender/],
    ['subject', /subject|主题|标题.*邮件|email title/],
    ['email', /e-?mail|邮箱|电子邮件/],
    ['firstName', /first ?name|given ?name|名字(?!.*姓)/],
    ['lastName', /last ?name|surname|family ?name|姓氏/],
    ['logoUrl', /logo|icon|图标/],
    ['screenshotUrl', /screenshot|screen ?shot|image ?url|picture ?url|截图|图片/],
    ['youtube', /video|youtube|demo ?url|视频/],
    ['twitter', /twitter|\bx\b.*(handle|profile|url)|x\.com/],
    ['github', /github|source ?code|repo(sitory)?/],
    ['telegram', /telegram|\btg\b/],
    ['padUrl', /\bpad\b/],
    ['download', /download|installer|file ?url|direct ?link|下载/],
    ['pricingUrl', /pricing ?(page|url|link)/],
    ['version', /version|版本/],
    ['releaseDate', /release ?date|发布日期|更新日期/],
    ['fileSize', /file ?size|size ?\(?mb|大小/],
    ['price', /\bprice\b|cost|starting at|价格|售价/],
    ['pricing', /pricing|pricing ?model|license ?type|business ?model|free ?or ?paid|收费|授权/],
    ['license', /licen[cs]e/],
    ['platforms', /platform|operating ?system|\bos\b|compatib|系统|平台/],
    ['languages', /languages?|语言/],
    ['country', /country|国家|地区/],
    ['tags', /tags?|keywords?|关键词|标签/],
    ['category', /categor|分类|类别|genre/],
    ['competitors', /alternative|competitor|similar to|替代/],
    ['releaseNotes', /changelog|release ?notes|what'?s ?new|更新(内容|说明|日志)/],
    ['contactName', /(your|full|contact|author|submitter|developer|maker|founder|owner)[ _-]?name|^name$|^\s*name\s*\*?\s*$|姓名|联系人|作者/],
    ['publisher', /company|organi[sz]ation|publisher|vendor|developer|studio|公司|开发商|厂商/],
    ['name', /(product|app|application|software|tool|program|startup|project|site|brand|item)[ _-]?(name|title)|^title$|^name of|软件名|产品名|名称|标题/],
    ['tagline', /tag ?line|slogan|one[- ]?liner|headline|catch ?phrase|subtitle|sub-title|elevator|in \d+ words|一句话|标语/],
    ['short', /short|summary|brief|excerpt|简介|摘要|概述/],
    ['long', /descri|about|details|overview|features|tell us|introduc|介绍|描述|详情|说明/],
    ['pitch', /message|comment|inquiry|enquiry|your ?note|anything ?else|additional|留言|内容|备注/],
    ['website', /website|web ?site|homepage|home ?page|site ?url|\burl\b|\blink\b|domain|官网|网址|网站/],
  ];

  const filled = []; const missed = [];
  const lower = (s) => String(s || '').toLowerCase().replace(/[_\-[\]]+/g, ' ').replace(/\s+/g, ' ').trim();

  function labelOf(el) {
    const parts = [];
    if (el.id) { try { const l = el.ownerDocument.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (l) parts.push(l.innerText); } catch (_) {} }
    const wrap = el.closest('label'); if (wrap) parts.push(wrap.innerText);
    const lb = el.getAttribute('aria-labelledby');
    if (lb) for (const idv of lb.split(/\s+/)) { const n = el.ownerDocument.getElementById(idv); if (n) parts.push(n.innerText); }
    return parts.join(' ');
  }
  // the text just before the field (for forms without proper labels)
  function nearText(el) {
    let n = el; for (let i = 0; i < 3 && n; i++) {
      let prev = n.previousElementSibling;
      while (prev && !(prev.innerText || '').trim()) prev = prev.previousElementSibling;
      if (prev && prev.innerText && prev.innerText.trim().length < 120) return prev.innerText;
      n = n.parentElement;
    }
    return '';
  }
  function describe(el) {
    const strong = lower([el.getAttribute('aria-label'), labelOf(el), el.getAttribute('placeholder'), el.getAttribute('title')].filter(Boolean).join(' '));
    const attrs = lower([el.name, el.id, el.getAttribute('autocomplete'), el.getAttribute('data-name')].filter(Boolean).join(' '));
    return { text: strong || lower(nearText(el)), attrs, all: lower(strong + ' ' + attrs + ' ' + (strong ? '' : nearText(el))) };
  }
  function visible(el) {
    if (el.disabled || el.readOnly) return false;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
    const st = getComputedStyle(el); return st.visibility !== 'hidden' && st.display !== 'none' && +st.opacity > 0.05;
  }
  let PRODUCT_FORM = false;
  function keyFor(el, d) {
    const t = (el.type || '').toLowerCase();
    if (t === 'email') return 'email';
    if (t === 'password' || t === 'tel' || t === 'number' && !/version|size|price/.test(d.all)) return 'skip';
    const ac = (el.getAttribute('autocomplete') || '').toLowerCase();
    if (ac === 'email') return 'email';
    if (ac === 'given-name') return 'firstName'; if (ac === 'family-name') return 'lastName'; if (ac === 'name') return 'contactName';
    if (ac === 'organization') return 'publisher'; if (ac === 'url') return 'website'; if (ac === 'country-name') return 'country';
    for (const src of [d.text, d.attrs, d.all]) {
      if (!src) continue;
      for (const [k, re] of RULES) if (re.test(src)) {
        // a plain "Name" box on a product form is the product's name; on a contact form it is yours
        if (k === 'contactName' && /^(name|名称)\s*\*?$/.test(src) && PRODUCT_FORM) return 'name';
        return k;
      }
    }
    if (t === 'url') return 'website';
    if (el.tagName === 'TEXTAREA') return 'long';
    return null;
  }
  // a site's word limit: shorter text for short boxes
  function sized(key, el) {
    const max = +el.getAttribute('maxlength') || 0;
    let val = V[key] || '';
    if ((key === 'long' || key === 'short') && max && max < val.length) {
      for (const k of ['long', 'short', 'tagline']) if (V[k] && V[k].length <= max) { val = V[k]; break; }
    }
    if (key === 'tags' && /tag/.test(el.name || '') && el.tagName === 'INPUT' && !max) val = V.tags;
    if (max && val.length > max) val = cut(val, max);
    return val;
  }
  function cut(t, max) { if (t.length <= max) return t; const c = t.slice(0, max); const sp = c.lastIndexOf(' '); return (sp > max * 0.5 ? c.slice(0, sp) : c).replace(/[,;:\s]+$/, ''); }
  function setValue(el, val) {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    el.focus({ preventScroll: true });
    setter.call(el, val);                         // works with React / Vue forms too
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
  }
  function pickOption(sel, key) {
    const want = lower(V[key] || '');
    const words = want.split(/[\s,/&]+/).filter((w) => w.length > 2);
    let best = null, score = 0;
    for (const o of sel.options) {
      const t = lower(o.text + ' ' + o.value); if (!o.value || o.disabled) continue;
      let s = t === want ? 100 : t.includes(want) && want ? 60 : 0;
      for (const w of words) if (t.includes(w)) s += 10;
      if (key === 'pricing') { if (/free ?trial|trial/.test(want) && /trial/.test(t)) s += 30; if (/freemium/.test(want) && /freemium/.test(t)) s += 40; if (/paid|subscription|shareware/.test(want) && /paid|subscription|shareware|commercial/.test(t)) s += 25; if (want === 'free' && /^free/.test(t)) s += 30; }
      if (key === 'platforms' && /windows/.test(t) && /windows/.test(want)) s += 30;
      if (s > score) { score = s; best = o; }
    }
    return score >= 10 ? best : null;
  }
  function mark(el, ok) {
    el.style.setProperty('outline', ok ? '2px solid #22c55e' : '2px dashed #f59e0b', 'important');
    el.style.setProperty('outline-offset', '1px', 'important');
    el.setAttribute('data-launchpad', ok ? 'filled' : 'check');
  }

  if (OPT.mode === 'insert') {
    let el = document.activeElement;
    while (el && el.shadowRoot && el.shadowRoot.activeElement) el = el.shadowRoot.activeElement;
    if (!el || el === document.body) return { inserted: false };
    const text = OPT.text || '';
    if (el.isContentEditable) { el.focus(); document.execCommand('insertText', false, text); return { inserted: true }; }
    if (/^(INPUT|TEXTAREA)$/.test(el.tagName) && !/password|checkbox|radio|file|submit|button/.test(el.type)) {
      const s = el.selectionStart, e = el.selectionEnd, cur = el.value || '';
      const val = (s != null && cur) ? cur.slice(0, s) + text + cur.slice(e) : text;
      setValue(el, val); mark(el, true); return { inserted: true };
    }
    return { inserted: false };
  }

  if (OPT.mode === 'clear') {
    for (const el of document.querySelectorAll('[data-launchpad]')) { el.style.removeProperty('outline'); el.style.removeProperty('outline-offset'); el.removeAttribute('data-launchpad'); }
    return { cleared: true };
  }

  // ---- fill
  const used = {};
  const els = [...document.querySelectorAll('input, textarea, select')];
  PRODUCT_FORM = els.some((el) => /descri|tag ?line|categor|product|software|\bapp\b|tool|startup|软件|产品/.test(describe(el).all));
  for (const el of els) {
    const t = (el.type || '').toLowerCase();
    if (el.tagName === 'INPUT' && !['', 'text', 'email', 'url', 'search', 'number'].includes(t)) continue;
    if (!visible(el)) continue;
    const d = describe(el);
    const key = keyFor(el, d);
    const label = (d.text || d.attrs || el.tagName.toLowerCase()).slice(0, 60);
    if (key === 'skip') continue;
    const cur = String(el.value || '').trim();
    const has = el.tagName === 'SELECT' ? el.selectedIndex > 0 : cur !== '' && !/^https?:\/\/(www\.)?$/i.test(cur);   // "https://" alone counts as empty
    if (!key || !V[key]) { if (!has && (el.required || el.getAttribute('aria-required') === 'true')) { mark(el, false); missed.push(label); } continue; }
    if (has && !OPT.overwrite) continue;
    if (el.tagName === 'SELECT') {
      const o = pickOption(el, key);
      if (o) { setValue(el, o.value); mark(el, true); filled.push({ key, label }); } else { mark(el, false); missed.push(label); }
      continue;
    }
    // the same text twice is usually a mistake (e.g. two "name" boxes) except name/email confirmations
    if (used[key] && !['email', 'website'].includes(key) && el.tagName !== 'TEXTAREA') { mark(el, false); missed.push(label); continue; }
    const val = sized(key, el);
    if (!val) continue;
    setValue(el, val); mark(el, true); used[key] = true; filled.push({ key, label });
  }
  const files = [...document.querySelectorAll('input[type=file]')].filter((f) => !f.disabled).length;
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  return { filled, missed, files, url: location.href };
}

module.exports = { pageFill };
