'use strict';
// Run: npm test  (node --test, no Electron needed)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { SITES, CATS } = require('../lib/sites');
const { fit, valuesFor, tracked, lengths } = require('../lib/texts');
const { analyse } = require('../lib/checks');
const ex = require('../lib/exporters');
const { Store } = require('../lib/store');

const P = { name: 'GlotChat', nameZh: 'GlotChat', tagline: 'All-in-one messenger with AI translation', short: 'Short text about the app.', shortZh: '中文简介', long: 'A long text. It has two sentences.', website: 'https://www.glotchat.com/', downloadUrl: 'https://download.glotchat.com/GlotChat-Setup-1.7.1.exe', version: '1.7.1', email: 'a@b.c', contactName: 'Sam Lee', pricing: 'Free trial', price: '$15/month', tags: 'chat, translator' };

test('site list is clean', () => {
  const ids = new Set();
  for (const s of SITES) {
    assert.ok(!ids.has(s.id), 'duplicate id ' + s.id); ids.add(s.id);
    assert.ok(CATS[s.cat], 'bad category ' + s.id);
    assert.match(s.url, /^https:\/\//, 'url ' + s.id);
    assert.ok([1, 2, 3].includes(s.tier));
    assert.ok(['free', 'freemium', 'paid'].includes(s.cost));
  }
  assert.ok(SITES.length >= 150);
});

test('fit cuts at words and sentences', () => {
  assert.strictEqual(fit('Hello world. Second sentence here.', 20), 'Hello world.');
  assert.ok(fit('one two three four five six', 12).endsWith('…'));
  assert.ok(fit('one two three four five six', 12).length <= 12);
  assert.strictEqual(fit('short', 50), 'short');
});

test('tracking tag + Chinese texts', () => {
  const u = tracked('https://www.glotchat.com/', { id: 'softpedia' }, true);
  assert.match(u, /utm_source=softpedia/);
  assert.strictEqual(tracked('https://x.com/', { id: 'a' }, false), 'https://x.com/');
  const zh = valuesFor(P, { id: 'onlinedown', lang: 'zh' }, { utm: false });
  assert.strictEqual(zh.short, '中文简介');
  assert.match(zh.pitch, /您好/);
  const en = valuesFor(P, { id: 'x', lang: 'en' }, { utm: true });
  assert.strictEqual(en.firstName, 'Sam'); assert.strictEqual(en.lastName, 'Lee');
  assert.match(en.website, /utm_source=x/);
});

test('description lengths never exceed the limit', () => {
  const L = lengths({ ...P, long: 'word '.repeat(600) });
  for (const [k, max] of [['d45', 45], ['d80', 80], ['d250', 250], ['d450', 450], ['d2000', 2000]]) assert.ok(L[k].length <= max, k);
});

test('backlink + version check', () => {
  const html = '<p>GlotChat version 1.7.0</p><a href="https://www.glotchat.com/?utm_source=x" rel="nofollow">site</a>';
  const r = analyse(html, P);
  assert.strictEqual(r.backlink, 'nofollow');
  assert.strictEqual(r.version, 'old');
  const r2 = analyse('<a href="https://glotchat.com/">GlotChat 1.7.1</a>', P);
  assert.strictEqual(r2.backlink, 'follow');
  assert.strictEqual(r2.version, 'current');
  assert.strictEqual(analyse('<p>nothing</p>', P).backlink, 'none');
});

test('PAD file is valid-looking XML with escaped text', () => {
  const x = ex.pad({ ...P, name: 'A & B <x>' });
  assert.match(x, /<Program_Name>A &amp; B &lt;x&gt;<\/Program_Name>/);
  assert.match(x, /<Primary_Download_URL>https:\/\/download\.glotchat\.com/);
  assert.match(x, /<Char_Desc_45>/);
});

test('winget files: hash, versioned link, 3 files', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lp-'));
  const inst = path.join(dir, 'setup.exe'); fs.writeFileSync(inst, 'Inno Setup fake installer');
  const r = await ex.winget({ ...P, publisher: 'GlotChat', installerPath: inst, installerUrl: P.downloadUrl }, dir);
  assert.ok(r.ok, JSON.stringify(r.problems));
  assert.strictEqual(r.type, 'inno');
  assert.strictEqual(r.files.length, 3);
  const inst2 = fs.readFileSync(path.join(r.dir, 'GlotChat.GlotChat.installer.yaml'), 'utf8');
  assert.match(inst2, /InstallerSha256: [0-9A-F]{64}/);
  const bad = await ex.winget({ ...P, installerPath: '' }, dir);
  assert.ok(!bad.ok);
});

test('store: progress, history, safety copy', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lp-'));
  const s = new Store(dir);
  const p = s.addProduct({ name: 'X', screenshots: ['a.png', 5] });
  assert.deepStrictEqual(p.screenshots, ['a.png']);
  s.setRec(p.id, 'softpedia', { status: 'submitted' });
  s.setRec(p.id, 'softpedia', { status: 'listed', listingUrl: 'https://x' });
  const r = s.rec(p.id, 'softpedia');
  assert.strictEqual(r.history.length, 2); assert.ok(r.submittedAt && r.listedAt);
  assert.throws(() => s.setRec(p.id, 'x', { status: 'nope' }));
  s.save(true);
  fs.writeFileSync(path.join(dir, 'data.json'), '{broken');
  const s2 = new Store(dir);                       // broken file -> safety copy
  assert.strictEqual(s2.products().length, 1);
});
