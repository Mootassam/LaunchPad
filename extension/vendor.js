/* LaunchPad shared code, built by tools/build-ext.js from lib\*.js — do not edit here */
(function () {
  'use strict';
  const D = {}; const M = {};
  const req = (n) => { n = n.replace(/^\.\//, '').replace(/\.js$/, ''); if (!(n in M)) { const m = { exports: {} }; if (!D[n]) throw new Error('module ' + n); D[n](m, m.exports, req); M[n] = m.exports; } return M[n]; };
  // stand-ins for Node modules: data lives in chrome.storage, files come from the page as data URLs
  const LP = self.LPLIB = { initText: null, saveText: null, sha: '', out: {} };
  D.path = (m) => { m.exports = { join: (...a) => a.join('/'), basename: (f) => String(f).split(/[\\/]/).pop() }; };
  D.fs = (m) => { m.exports = {
    existsSync: (f) => String(f).startsWith('sha256:') || String(f).includes('/backups/'),
    readdirSync: () => { throw new Error('no folder'); }, rmSync() {}, mkdirSync() {},
    writeFileSync: (f, t) => { LP.out[f] = t; },
    createReadStream() { const e = { on(ev, cb) { if (ev === 'end') setTimeout(cb, 0); return e; } }; return e; },
    openSync() { throw new Error('no file'); }, statSync() { throw new Error('no file'); },
  }; };
  D.crypto = (m) => { m.exports = { createHash: () => ({ update() {}, digest: () => LP.sha }) }; };
  D.child_process = (m) => { m.exports = {}; };
  D.util = (m) => { m.exports = {
    readJson: () => { try { return LP.initText ? JSON.parse(LP.initText) : null; } catch (_) { return null; } },
    writeAtomic: (f, t) => { if (/data\.json$/.test(f) && !/backups/.test(f) && LP.saveText) LP.saveText(t); },
    id: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
  }; };
  D["sites"] = function (module, exports, require) {
'use strict';
// The built-in list of places to list a product. Kept as data: the app never changes this file
// (your own sites + edits are saved in your data folder). URLs may use {domain} and {url}.
//
// cat   : download | store | directory | launch | ai | chinese | stats | search | community | profile
// tier  : 1 = high value, 2 = good, 3 = small (still a backlink)
// kind  : form (fill a form) | auto (opening the page creates it) | account (sign up + dashboard)
//         | email (they ask by email/contact form) | post (write a post, read the rules) | repo (GitHub)
// cost  : free | freemium (free listing, paid extras) | paid
// acc   : true when you need an account

const CATS = {
  download: { name: 'Download sites', short: 'Downloads', hint: 'Windows software download sites: real downloads + strong backlinks.' },
  store: { name: 'App stores & package managers', short: 'Stores', hint: 'Microsoft Store, winget, Chocolatey, Scoop: people install from here directly.' },
  directory: { name: 'Software directories', short: 'Directories', hint: 'Review + comparison sites people search before buying.' },
  launch: { name: 'Launch platforms', short: 'Launch', hint: 'Product Hunt style launch days: a burst of visitors + backlinks.' },
  ai: { name: 'AI tool directories', short: 'AI tools', hint: 'For products with AI features (translation, assistants...).' },
  chinese: { name: 'Chinese sites', short: 'Chinese', hint: 'Chinese download sites, communities and app reviews.' },
  stats: { name: 'Website info pages', short: 'Site info', hint: 'Opening the page creates a public page about your website (a free backlink).' },
  search: { name: 'Search engines', short: 'Search', hint: 'Tell every search engine your site exists (Google, Bing, Baidu, Yandex...).' },
  community: { name: 'Communities', short: 'Communities', hint: 'Posts in communities. Read each one\'s rules first: no spam.' },
  profile: { name: 'Profiles & business pages', short: 'Profiles', hint: 'Company pages: trust + backlinks.' },
};

const L = [];
function S(id, name, cat, url, o = {}) {
  L.push({ id, name, cat, url, home: o.home || origin(url), tier: o.tier || 2, kind: o.kind || 'form', cost: o.cost || 'free', acc: o.acc !== undefined ? o.acc : o.kind !== 'auto', lang: o.lang || 'en', tip: o.tip || '', win: o.win !== false, pad: !!o.pad });
}
function origin(u) { try { return new URL(u.replace(/\{(domain|url)\}/g, 'example.com')).origin; } catch (_) { return u; } }

const CN_DL_TIP = 'Scroll to the bottom of the page: look for 软件提交 / 软件发布 / 开发者 / 联系我们. Many ask you to email the installer link + description (use the Chinese text from your product).';

// ------------------------------------------------------------------ download sites
S('softpedia', 'Softpedia', 'download', 'https://www.softpedia.com/user/submit.shtml', { tier: 1, acc: false, pad: true, tip: 'Accepts a PAD file URL or the form. Editors test every program: free and clean installers only.' });
S('sourceforge', 'SourceForge', 'download', 'https://sourceforge.net/create/', { tier: 1, tip: 'Create a project, upload the installer under Files. Good for open-source and freeware; works for closed source too.' });
S('uptodown', 'Uptodown', 'download', 'https://developers.uptodown.com/', { tier: 1, tip: 'Developer console: claim or add your Windows app. Very big in Spanish/Portuguese markets.' });
S('majorgeeks', 'MajorGeeks', 'download', 'https://www.majorgeeks.com/', { tier: 1, kind: 'email', acc: false, tip: 'No public form: use the Contact page at the bottom ("Submit software") with your download link and description.' });
S('filehorse', 'FileHorse', 'download', 'https://www.filehorse.com/', { tier: 1, kind: 'email', acc: false, tip: 'Use the "Submit Software" / Contact link at the bottom of the page.' });
S('techspot', 'TechSpot Downloads', 'download', 'https://www.techspot.com/downloads/', { tier: 1, kind: 'email', acc: false, tip: 'Use "Submit a download" / Contact at the bottom of the page.' });
S('softonic', 'Softonic', 'download', 'https://developers.softonic.com/', { tier: 1, tip: 'Developer portal: add your program. Huge international audience (many languages).' });
S('filehippo', 'FileHippo', 'download', 'https://filehippo.com/', { tier: 1, kind: 'email', acc: false, tip: 'Use the Contact / "Submit software" link at the bottom of the page.' });
S('swinformer', 'Software Informer', 'download', 'https://software.informer.com/', { tier: 2, tip: 'Sign up as a developer and add your program (or claim the page if it already exists).' });
S('snapfiles', 'SnapFiles', 'download', 'https://www.snapfiles.com/', { tier: 2, kind: 'email', acc: false, tip: 'Look for "Submit" at the bottom. Freeware/shareware Windows only.' });
S('freewarefiles', 'FreewareFiles', 'download', 'https://www.freewarefiles.com/', { tier: 2, kind: 'email', acc: false });
S('softradar', 'SoftRadar', 'download', 'https://softradar.com/', { tier: 3, kind: 'email', acc: false });
S('filepuma', 'FilePuma', 'download', 'https://www.filepuma.com/', { tier: 3, kind: 'email', acc: false });
S('fileeagle', 'FileEagle', 'download', 'https://www.fileeagle.com/', { tier: 3, kind: 'email', acc: false });
S('lo4d', 'LO4D.com', 'download', 'https://www.lo4d.com/', { tier: 2, kind: 'email', acc: false, tip: 'Tests every file with many antivirus engines: a clean report page helps trust.' });
S('download3k', 'Download3K', 'download', 'https://www.download3k.com/', { tier: 3, kind: 'email', acc: false, pad: true });
S('filecroco', 'FileCroco', 'download', 'https://www.filecroco.com/', { tier: 3, kind: 'email', acc: false });
S('softpile', 'Softpile', 'download', 'https://www.softpile.com/', { tier: 3, kind: 'email', acc: false, pad: true });
S('filetransit', 'FileTransit', 'download', 'https://www.filetransit.com/', { tier: 3, kind: 'email', acc: false, pad: true });
S('softsea', 'SoftSea', 'download', 'https://www.softsea.com/', { tier: 3, kind: 'email', acc: false, pad: true });
S('fdm', 'Free Download Manager catalog', 'download', 'https://www.freedownloadmanager.org/', { tier: 2, kind: 'email', acc: false, tip: 'Software catalog: use the "Submit software" / Contact link.' });
S('malavida', 'Malavida', 'download', 'https://www.malavida.com/', { tier: 2, kind: 'email', acc: false, lang: 'es', tip: 'Spanish, English, French, Portuguese, Italian versions. Contact link at the bottom.' });
S('neowin', 'Neowin (news tip)', 'download', 'https://www.neowin.net/', { tier: 2, kind: 'email', acc: false, tip: 'Software news: send a tip about a big new version (not for every small update).' });
S('chip', 'CHIP.de Downloads', 'download', 'https://www.chip.de/downloads/', { tier: 2, kind: 'email', acc: false, lang: 'de', tip: 'Biggest German download site. Look for "Software einreichen" / Kontakt.' });
S('computerbild', 'COMPUTER BILD Downloads', 'download', 'https://www.computerbild.de/download/', { tier: 3, kind: 'email', acc: false, lang: 'de' });
S('telecharger', '01net Télécharger', 'download', 'https://www.01net.com/telecharger/', { tier: 2, kind: 'email', acc: false, lang: 'fr', tip: 'Big French download site. Contact / "proposer un logiciel".' });
S('clubic', 'Clubic Téléchargement', 'download', 'https://www.clubic.com/telecharger/', { tier: 2, kind: 'email', acc: false, lang: 'fr' });
S('dobreprogramy', 'Dobreprogramy', 'download', 'https://www.dobreprogramy.pl/', { tier: 3, kind: 'email', acc: false, lang: 'pl' });
S('softzone', 'SoftZone', 'download', 'https://www.softzone.es/', { tier: 3, kind: 'email', acc: false, lang: 'es', tip: 'Spanish software news: send a short tip with screenshots.' });
S('baixaki', 'TechTudo Downloads', 'download', 'https://www.techtudo.com.br/', { tier: 3, kind: 'email', acc: false, lang: 'pt' });
S('giveaway', 'Giveaway of the Day', 'download', 'https://www.giveawayoftheday.com/', { tier: 2, kind: 'email', acc: false, tip: 'For paid apps: give a free licence for one day = thousands of downloads + reviews.' });
S('sharewareonsale', 'SharewareOnSale', 'download', 'https://sharewareonsale.com/', { tier: 2, kind: 'email', acc: false, tip: 'Deals site for paid Windows software (free giveaways / discounts).' });

// ------------------------------------------------------------------ stores + package managers
S('msstore', 'Microsoft Store', 'store', 'https://partner.microsoft.com/dashboard', { tier: 1, kind: 'account', tip: 'Free individual developer account. You can publish your normal .exe/.msi installer (Win32 app) without repackaging.' });
S('winget', 'winget (Windows Package Manager)', 'store', 'https://github.com/microsoft/winget-pkgs', { tier: 1, kind: 'repo', tip: 'Use the "winget files" button in LaunchPad, then open a pull request with them. After that anyone can run: winget install YourApp.' });
S('chocolatey', 'Chocolatey', 'store', 'https://community.chocolatey.org/', { tier: 2, kind: 'account', tip: 'Create a package (nuspec + install script) and push it. Reviewed by moderators.' });
S('scoop', 'Scoop (Extras bucket)', 'store', 'https://github.com/ScoopInstaller/Extras', { tier: 3, kind: 'repo', tip: 'Prefers portable apps (zip). Open a pull request with a manifest.' });
S('github', 'GitHub Releases page', 'store', 'https://github.com/new', { tier: 2, kind: 'account', tip: 'A public repo with README + Releases (installer attached) ranks well on Google and gives a trusted download page.' });
S('itch', 'itch.io (tools)', 'store', 'https://itch.io/game/new', { tier: 3, kind: 'account', tip: 'itch.io accepts tools and apps too (Kind of project: Tool).' });

// ------------------------------------------------------------------ software directories
S('alternativeto', 'AlternativeTo', 'directory', 'https://alternativeto.net/', { tier: 1, tip: 'Add your app ("Suggest new application") and list it as an alternative to the big names in your field.' });
S('saashub', 'SaaSHub', 'directory', 'https://www.saashub.com/submit', { tier: 1, cost: 'freemium', tip: 'Free listing; also add yourself as an alternative to competitors.' });
S('g2', 'G2', 'directory', 'https://www.g2.com/products/new', { tier: 1, cost: 'freemium', tip: 'Free profile. Ask happy customers for reviews: G2 pages rank high on Google.' });
S('capterra', 'Capterra', 'directory', 'https://www.capterra.com/vendors/sign-up', { tier: 1, cost: 'freemium', tip: 'One free Gartner listing covers Capterra, GetApp and Software Advice. Business software only.' });
S('getapp', 'GetApp', 'directory', 'https://www.getapp.com/', { tier: 2, cost: 'freemium', kind: 'account', tip: 'Same Gartner account as Capterra (one listing shows on both).' });
S('softwareadvice', 'Software Advice', 'directory', 'https://www.softwareadvice.com/', { tier: 2, cost: 'freemium', kind: 'account', tip: 'Same Gartner account as Capterra.' });
S('trustradius', 'TrustRadius', 'directory', 'https://www.trustradius.com/', { tier: 2, cost: 'freemium', kind: 'account', tip: 'Free vendor profile (look for "For Vendors").' });
S('softwaresuggest', 'SoftwareSuggest', 'directory', 'https://www.softwaresuggest.com/', { tier: 2, cost: 'freemium', tip: 'Look for "List your software" (vendors).' });
S('crozdesk', 'Crozdesk', 'directory', 'https://crozdesk.com/', { tier: 3, cost: 'freemium', tip: 'Vendor area: "Add your software".' });
S('sfbiz', 'SourceForge Business Software', 'directory', 'https://sourceforge.net/software/', { tier: 2, cost: 'freemium', tip: 'Separate from SourceForge downloads: a free vendor listing with reviews ("List your software").' });
S('slant', 'Slant', 'directory', 'https://www.slant.co/', { tier: 2, tip: 'Add your app as an option to questions like "What is the best WhatsApp client for Windows?".' });
S('stackshare', 'StackShare', 'directory', 'https://stackshare.io/', { tier: 3, tip: 'Mostly developer tools.' });
S('softwareworld', 'SoftwareWorld', 'directory', 'https://www.softwareworld.co/', { tier: 3, cost: 'freemium' });
S('goodfirms', 'GoodFirms (software)', 'directory', 'https://www.goodfirms.co/', { tier: 3, cost: 'freemium', tip: 'Has a software directory besides companies: "Get listed".' });
S('saasworthy', 'SaaSworthy', 'directory', 'https://www.saasworthy.com/', { tier: 3, cost: 'freemium' });
S('opensourcealt', 'OpenAlternative', 'directory', 'https://openalternative.co/submit', { tier: 3, tip: 'Open-source projects only.' });
S('startupstash', 'Startup Stash', 'directory', 'https://startupstash.com/', { tier: 3, cost: 'freemium' });
S('saasgenius', 'SaaSGenius', 'directory', 'https://www.saasgenius.com/', { tier: 3, cost: 'freemium' });
S('twelvetools', 'Twelve Tools', 'directory', 'https://twelve.tools/', { tier: 3, cost: 'freemium' });
S('toolfolio', 'Tools Directory (Ctrlalt.cc)', 'directory', 'https://ctrlalt.cc/', { tier: 3 });

// ------------------------------------------------------------------ launch platforms
S('producthunt', 'Product Hunt', 'launch', 'https://www.producthunt.com/posts/new', { tier: 1, tip: 'Launch at 00:01 Pacific time on a Tuesday-Thursday. Prepare 4-6 images, a first comment, and tell your users to visit (not to upvote: that is against the rules).' });
S('hackernews', 'Hacker News (Show HN)', 'launch', 'https://news.ycombinator.com/submit', { tier: 1, kind: 'post', tip: 'Title starts with "Show HN:". Plain, honest, technical. Answer every comment.' });
S('betalist', 'BetaList', 'launch', 'https://betalist.com/submit', { tier: 1, cost: 'freemium', tip: 'Free review takes weeks; paid skips the queue. For new / early products.' });
S('indiehackers', 'Indie Hackers', 'launch', 'https://www.indiehackers.com/', { tier: 2, tip: 'Add your product, then post your story (revenue, lessons): the community loves honest numbers.' });
S('uneed', 'Uneed', 'launch', 'https://www.uneed.best/submit-a-tool', { tier: 2, cost: 'freemium', tip: 'Free launch day in the queue (or pay to skip).' });
S('fazier', 'Fazier', 'launch', 'https://fazier.com/', { tier: 2, cost: 'freemium' });
S('peerlist', 'Peerlist Launchpad', 'launch', 'https://peerlist.io/launchpad', { tier: 2, tip: 'Weekly launches; needs a Peerlist profile.' });
S('devhunt', 'DevHunt', 'launch', 'https://devhunt.org/', { tier: 3, tip: 'Developer tools only.' });
S('microlaunch', 'Microlaunch', 'launch', 'https://microlaunch.net/', { tier: 3, cost: 'freemium' });
S('tinylaunch', 'TinyLaunch', 'launch', 'https://www.tinylaunch.com/', { tier: 3, cost: 'freemium' });
S('launchingnext', 'Launching Next', 'launch', 'https://www.launchingnext.com/submit/', { tier: 3, cost: 'freemium' });
S('startupbase', 'StartupBase', 'launch', 'https://startupbase.io/', { tier: 3 });
S('sideprojectors', 'SideProjectors', 'launch', 'https://www.sideprojectors.com/', { tier: 3, tip: 'Showcase (or sell) side projects.' });
S('startupfame', 'Startup Fame', 'launch', 'https://startupfa.me/', { tier: 3, cost: 'freemium' });
S('openhunts', 'OpenHunts', 'launch', 'https://openhunts.com/', { tier: 3, cost: 'freemium' });
S('10words', '10words', 'launch', 'https://10words.io/', { tier: 3 });

// ------------------------------------------------------------------ AI tool directories
S('taaft', 'There\'s An AI For That', 'ai', 'https://theresanaiforthat.com/', { tier: 1, cost: 'paid', tip: 'The biggest AI directory. Submission is paid: decide if your AI features are the main selling point first.' });
S('futurepedia', 'Futurepedia', 'ai', 'https://www.futurepedia.io/', { tier: 1, cost: 'paid' });
S('toolify', 'Toolify.ai', 'ai', 'https://www.toolify.ai/', { tier: 1, cost: 'freemium', tip: 'Look for "Submit". Free listings wait longer.' });
S('topai', 'TopAI.tools', 'ai', 'https://topai.tools/', { tier: 2, cost: 'freemium' });
S('aitoolsfyi', 'AI Tools (aitools.fyi)', 'ai', 'https://aitools.fyi/', { tier: 2, cost: 'freemium' });
S('dangai', 'Dang.ai', 'ai', 'https://dang.ai/', { tier: 2, cost: 'freemium' });
S('aixploria', 'Aixploria', 'ai', 'https://www.aixploria.com/en/', { tier: 3, cost: 'freemium' });
S('easywithai', 'Easy With AI', 'ai', 'https://easywithai.com/', { tier: 3, cost: 'freemium' });
S('toolsforhumans', 'Tools for Humans', 'ai', 'https://www.toolsforhumans.ai/', { tier: 3, cost: 'freemium' });
S('findmyaitool', 'Find My AI Tool', 'ai', 'https://findmyaitool.com/', { tier: 3, cost: 'freemium' });
S('aitoptools', 'AI Top Tools', 'ai', 'https://aitoptools.com/', { tier: 3, cost: 'freemium' });
S('aitoolnet', 'AIToolNet', 'ai', 'https://www.aitoolnet.com/', { tier: 3, cost: 'freemium' });
S('saasaitools', 'SaaS AI Tools', 'ai', 'https://saasaitools.com/', { tier: 3, cost: 'freemium' });
S('aicenter', 'AI Center', 'ai', 'https://aicenter.ai/', { tier: 3, cost: 'freemium' });
S('aigptjournal', 'AI 工具集 (ai-bot.cn)', 'ai', 'https://ai-bot.cn/', { tier: 2, kind: 'email', acc: false, lang: 'zh', tip: 'The biggest Chinese AI tool list. Look for 提交AI工具 / 联系.' });
S('aigc', 'Toolify 中文', 'ai', 'https://www.toolify.ai/zh/', { tier: 3, cost: 'freemium', lang: 'zh', tip: 'Same listing as Toolify: add a Chinese description.' });

// ------------------------------------------------------------------ Chinese sites
S('onlinedown', '华军软件园 (onlinedown)', 'chinese', 'https://www.onlinedown.net/', { tier: 1, kind: 'email', acc: false, lang: 'zh', tip: CN_DL_TIP });
S('pconline', '太平洋下载中心 (PConline)', 'chinese', 'https://dl.pconline.com.cn/', { tier: 1, kind: 'email', acc: false, lang: 'zh', tip: CN_DL_TIP });
S('zol', 'ZOL 软件下载', 'chinese', 'https://xiazai.zol.com.cn/', { tier: 1, kind: 'email', acc: false, lang: 'zh', tip: CN_DL_TIP });
S('qqpc', '腾讯软件中心 (pc.qq.com)', 'chinese', 'https://pc.qq.com/', { tier: 1, kind: 'account', lang: 'zh', tip: 'Tencent\'s software center: needs a developer account (开放平台). Very large audience in China.' });
S('baoku360', '360 软件宝库', 'chinese', 'https://baoku.360.cn/', { tier: 1, kind: 'account', lang: 'zh', tip: '360\'s software store: developer account + the installer is scanned by 360. A clean 360 result also stops false virus warnings.' });
S('duote', '多特软件站', 'chinese', 'https://www.duote.com/', { tier: 2, kind: 'email', acc: false, lang: 'zh', tip: CN_DL_TIP });
S('pc6', 'PC6 下载站', 'chinese', 'https://www.pc6.com/', { tier: 2, kind: 'email', acc: false, lang: 'zh', tip: CN_DL_TIP });
S('cr173', '西西软件园', 'chinese', 'https://www.cr173.com/', { tier: 2, kind: 'email', acc: false, lang: 'zh', tip: CN_DL_TIP });
S('crsky', '非凡软件站', 'chinese', 'https://www.crsky.com/', { tier: 2, kind: 'email', acc: false, lang: 'zh', tip: CN_DL_TIP });
S('downcc', '绿色资源网', 'chinese', 'https://www.downcc.com/', { tier: 2, kind: 'email', acc: false, lang: 'zh', tip: CN_DL_TIP });
S('downza', '下载之家', 'chinese', 'https://www.downza.cn/', { tier: 3, kind: 'email', acc: false, lang: 'zh', tip: CN_DL_TIP });
S('pcsoft', 'PC下载网', 'chinese', 'https://www.pcsoft.com.cn/', { tier: 3, kind: 'email', acc: false, lang: 'zh', tip: CN_DL_TIP });
S('appinn', '小众软件 (appinn)', 'chinese', 'https://meta.appinn.net/', { tier: 1, kind: 'post', lang: 'zh', tip: 'Post in the 发现频道 / 原创软件 forum category with screenshots. Honest + useful posts get featured on the main site.' });
S('v2ex', 'V2EX 分享创造', 'chinese', 'https://www.v2ex.com/go/create', { tier: 1, kind: 'post', lang: 'zh', tip: 'The "分享创造" node is made for sharing what you built. Write it yourself, no ad tone.' });
S('sspai', '少数派 (sspai)', 'chinese', 'https://sspai.com/', { tier: 2, kind: 'post', lang: 'zh', tip: 'Write a "Matrix" article about your app (useful how-to style).' });
S('zhihu', '知乎', 'chinese', 'https://www.zhihu.com/', { tier: 1, kind: 'post', lang: 'zh', tip: 'Answer real questions (e.g. 电脑怎么登录多个WhatsApp) with a helpful answer that mentions your app.' });
S('juejin', '稀土掘金', 'chinese', 'https://juejin.cn/', { tier: 3, kind: 'post', lang: 'zh', tip: 'Developer community: a "how I built it" article.' });
S('csdn', 'CSDN', 'chinese', 'https://www.csdn.net/', { tier: 3, kind: 'post', lang: 'zh', tip: 'Big for SEO in Baidu: a tutorial article with a download link.' });
S('bilibili', '哔哩哔哩 (Bilibili)', 'chinese', 'https://member.bilibili.com/platform/upload/video/frame', { tier: 2, kind: 'post', lang: 'zh', tip: 'Upload a short tutorial video, put the download link in the description.' });
S('xiaohongshu', '小红书', 'chinese', 'https://creator.xiaohongshu.com/', { tier: 2, kind: 'post', lang: 'zh', tip: 'Image posts with tips ("外贸人必备...") work well. Links are limited: put the name of the site in the image.' });
S('gitee', 'Gitee', 'chinese', 'https://gitee.com/', { tier: 3, kind: 'account', lang: 'zh', tip: 'Chinese GitHub: a repo with a Chinese README + release downloads (fast inside China).' });
S('iplaysoft', '异次元软件世界', 'chinese', 'https://www.iplaysoft.com/', { tier: 2, kind: 'email', acc: false, lang: 'zh', tip: 'Famous review blog: send a short, honest pitch (投稿/联系).' });
S('kocpc', '電腦王阿達 (Taiwan)', 'chinese', 'https://www.kocpc.com.tw/', { tier: 3, kind: 'email', acc: false, lang: 'zh', tip: 'Traditional Chinese tech blog (Taiwan, Hong Kong readers).' });
S('mobile01', 'Mobile01 (Taiwan)', 'chinese', 'https://www.mobile01.com/', { tier: 3, kind: 'post', lang: 'zh', tip: 'Big Taiwan forum: post in the software section, follow its rules.' });

// ------------------------------------------------------------------ website info pages ({domain} = your website)
S('hypestat', 'HypeStat', 'stats', 'https://hypestat.com/info/{domain}', { tier: 2, kind: 'auto', tip: 'Opening the page creates it. Come back later to see your traffic estimate.' });
S('statshow', 'StatShow', 'stats', 'https://www.statshow.com/www/{domain}', { tier: 3, kind: 'auto' });
S('websiteinformer', 'Website Informer', 'stats', 'https://website.informer.com/{domain}', { tier: 2, kind: 'auto' });
S('statscrop', 'StatsCrop', 'stats', 'https://www.statscrop.com/www/{domain}', { tier: 3, kind: 'auto' });
S('similarsites', 'SimilarSites', 'stats', 'https://www.similarsites.com/site/{domain}', { tier: 3, kind: 'auto' });
S('similarweb', 'Similarweb', 'stats', 'https://www.similarweb.com/website/{domain}/', { tier: 2, kind: 'auto' });
S('builtwith', 'BuiltWith', 'stats', 'https://builtwith.com/{domain}', { tier: 3, kind: 'auto' });
S('worthofweb', 'Worth Of Web', 'stats', 'https://www.worthofweb.com/website-value/{domain}/', { tier: 3, kind: 'auto' });
S('rank2traffic', 'Rank2Traffic', 'stats', 'https://www.rank2traffic.com/{domain}', { tier: 3, kind: 'auto' });
S('ipaddress', 'IPAddress.com', 'stats', 'https://www.ipaddress.com/website/{domain}/', { tier: 3, kind: 'auto' });
S('whois', 'Who.is', 'stats', 'https://who.is/whois/{domain}', { tier: 3, kind: 'auto' });
S('robtex', 'Robtex', 'stats', 'https://www.robtex.com/dns-lookup/{domain}', { tier: 3, kind: 'auto' });
S('urlvoid', 'URLVoid', 'stats', 'https://www.urlvoid.com/scan/{domain}/', { tier: 3, kind: 'auto', tip: 'Also shows if any blocklist flags your site (fix that first!).' });
S('mywot', 'WOT (Web of Trust)', 'stats', 'https://www.mywot.com/scorecard/{domain}', { tier: 3, kind: 'auto', tip: 'Shows your trust score. Free to claim your site.' });
S('scamadviser', 'ScamAdviser', 'stats', 'https://www.scamadviser.com/check-website/{domain}', { tier: 2, kind: 'auto', tip: 'Buyers check this before paying. Claim your site to improve a low score.' });
S('trustpilot', 'Trustpilot', 'stats', 'https://www.trustpilot.com/review/{domain}', { tier: 1, kind: 'auto', tip: 'Claim your free business page, then ask happy customers for reviews (big trust boost).' });
S('sucuri', 'Sucuri SiteCheck', 'stats', 'https://sitecheck.sucuri.net/results/{domain}', { tier: 3, kind: 'auto', tip: 'Security check: make sure your site is clean.' });
S('vtotal', 'VirusTotal (URL)', 'stats', 'https://www.virustotal.com/gui/domain/{domain}', { tier: 2, kind: 'auto', tip: 'Check that no antivirus flags your domain. Also scan your installer at virustotal.com before each release.' });

// ------------------------------------------------------------------ search engines
S('gsc', 'Google Search Console', 'search', 'https://search.google.com/search-console', { tier: 1, kind: 'account', tip: 'Add your site + submit sitemap.xml.' });
S('bing', 'Bing Webmaster Tools', 'search', 'https://www.bing.com/webmasters', { tier: 1, kind: 'account', tip: 'Also feeds Yahoo, DuckDuckGo, Ecosia and ChatGPT search. Import from Google in one click.' });
S('indexnow', 'IndexNow', 'search', 'https://www.indexnow.org/', { tier: 2, kind: 'account', tip: 'Tell Bing/Yandex/Naver about new pages instantly (a key file on your site).' });
S('yandex', 'Yandex Webmaster', 'search', 'https://webmaster.yandex.com/', { tier: 2, kind: 'account', tip: 'Russian-speaking countries.' });
S('baidu', '百度搜索资源平台', 'search', 'https://ziyuan.baidu.com/', { tier: 1, kind: 'account', lang: 'zh', tip: 'Add your site + sitemap so Chinese users find you on Baidu.' });
S('so360', '360 搜索站长平台', 'search', 'https://zhanzhang.so.com/', { tier: 2, kind: 'account', lang: 'zh' });
S('sogou', '搜狗站长平台', 'search', 'https://zhanzhang.sogou.com/', { tier: 3, kind: 'account', lang: 'zh' });
S('shenma', '神马站长平台', 'search', 'https://zhanzhang.sm.cn/', { tier: 3, kind: 'account', lang: 'zh', tip: 'Mobile search in China (UC browser).' });
S('naver', 'Naver Search Advisor', 'search', 'https://searchadvisor.naver.com/', { tier: 3, kind: 'account', lang: 'ko', tip: 'Korea.' });

// ------------------------------------------------------------------ communities
S('r-sideproject', 'Reddit r/SideProject', 'community', 'https://www.reddit.com/r/SideProject/', { tier: 2, kind: 'post', tip: 'Share what you built + what you learned. Reply to every comment.' });
S('r-software', 'Reddit r/software', 'community', 'https://www.reddit.com/r/software/', { tier: 2, kind: 'post', tip: 'Read the rules: self-promotion is limited. Be a real member first.' });
S('r-alphabeta', 'Reddit r/alphaandbetausers', 'community', 'https://www.reddit.com/r/alphaandbetausers/', { tier: 3, kind: 'post', tip: 'Ask for testers / feedback.' });
S('r-indiehackers', 'Reddit r/indiehackers', 'community', 'https://www.reddit.com/r/indiehackers/', { tier: 3, kind: 'post' });
S('r-entrepreneur', 'Reddit r/EntrepreneurRideAlong', 'community', 'https://www.reddit.com/r/EntrepreneurRideAlong/', { tier: 3, kind: 'post', tip: 'Story posts about the journey, not ads.' });
S('quora', 'Quora', 'community', 'https://www.quora.com/', { tier: 2, kind: 'post', tip: 'Answer questions people really ask (e.g. "How to use two WhatsApp accounts on PC?").' });
S('devto', 'DEV Community', 'community', 'https://dev.to/new', { tier: 3, kind: 'post', tip: 'Technical "how I built it" posts.' });
S('medium', 'Medium', 'community', 'https://medium.com/new-story', { tier: 3, kind: 'post', tip: 'A tutorial article with screenshots and a link.' });
S('hashnode', 'Hashnode', 'community', 'https://hashnode.com/', { tier: 3, kind: 'post' });
S('youtube', 'YouTube', 'community', 'https://studio.youtube.com/', { tier: 1, kind: 'post', tip: 'A 1-3 minute "how to" video ranks on Google too. Link in the first line of the description.' });
S('tiktok', 'TikTok', 'community', 'https://www.tiktok.com/upload', { tier: 2, kind: 'post' });

// ------------------------------------------------------------------ profiles + business pages
S('crunchbase', 'Crunchbase', 'profile', 'https://www.crunchbase.com/', { tier: 2, tip: 'Add your company ("Add new" -> Organization).' });
S('f6s', 'F6S', 'profile', 'https://www.f6s.com/', { tier: 3, tip: 'Company profile + startup deals.' });
S('wellfound', 'Wellfound (AngelList)', 'profile', 'https://wellfound.com/', { tier: 3 });
S('linkedin', 'LinkedIn company page', 'profile', 'https://www.linkedin.com/company/setup/new/', { tier: 2, kind: 'account' });
S('facebook', 'Facebook page', 'profile', 'https://www.facebook.com/pages/create', { tier: 2, kind: 'account' });
S('x', 'X (Twitter)', 'profile', 'https://x.com/i/flow/signup', { tier: 2, kind: 'account' });
S('pinterest', 'Pinterest Business', 'profile', 'https://business.pinterest.com/', { tier: 3, kind: 'account', tip: 'Pins with your screenshots link back to your site for years.' });
S('gravatar', 'Gravatar profile', 'profile', 'https://gravatar.com/', { tier: 3, kind: 'account' });
S('aboutme', 'about.me', 'profile', 'https://about.me/', { tier: 3, kind: 'account' });
S('linktree', 'Linktree', 'profile', 'https://linktr.ee/', { tier: 3, kind: 'account' });

module.exports = { CATS, SITES: L };

};
  D["texts"] = function (module, exports, require) {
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

};
  D["checks"] = function (module, exports, require) {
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

};
  D["fill"] = function (module, exports, require) {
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

};
  D["exporters"] = function (module, exports, require) {
'use strict';
// Files that download sites and package managers ask for: PAD XML, winget manifests, CSV report.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { lengths, domainOf } = require('./texts');

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function sha256File(file) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    fs.createReadStream(file).on('data', (d) => h.update(d)).on('error', reject).on('end', () => resolve(h.digest('hex').toUpperCase()));
  });
}

// What kind of installer: Inno Setup / NSIS / MSI (winget needs to know).
function installerKind(file) {
  if (/\.msi$/i.test(file)) return 'msi';
  if (/\.msix(bundle)?$/i.test(file)) return 'msix';
  try {
    const fd = fs.openSync(file, 'r');
    const size = fs.fstatSync(fd).size;
    const chunk = Buffer.alloc(Math.min(size, 4 * 1024 * 1024));
    fs.readSync(fd, chunk, 0, chunk.length, 0);
    fs.closeSync(fd);
    const s = chunk.toString('latin1');
    if (/Inno Setup/i.test(s)) return 'inno';
    if (/Nullsoft|NSIS/i.test(s)) return 'nullsoft';
  } catch (_) {}
  return 'exe';
}

function fileInfo(file) {
  try { const st = fs.statSync(file); return { bytes: st.size, mb: +(st.size / 1048576).toFixed(1) }; } catch (_) { return null; }
}

// ------------------------------------------------------------------ PAD 4.0 (Portable Application Description)
function pad(p) {
  const L = lengths(p);
  const d = p.releaseDate ? new Date(p.releaseDate) : new Date();
  const info = p.installerPath ? fileInfo(p.installerPath) : null;
  const bytes = info ? info.bytes : Math.round((+p.fileSizeMB || 0) * 1048576);
  const freeware = /^free$/i.test(p.pricing || '') || /freeware/i.test(p.license || '');
  const cost = (/(\d+(?:\.\d+)?)/.exec(p.price || '') || [])[1] || (freeware ? '0' : '');
  const [first, ...rest] = String(p.contactName || '').trim().split(/\s+/);
  const os = /windows/i.test(p.platforms || 'Windows') ? 'Win10 x64,Win11,Windows 10,Windows 11' : (p.platforms || '');
  const t = (tag, v) => `<${tag}>${esc(v)}</${tag}>`;
  return `<?xml version="1.0" encoding="UTF-8" ?>
<XML_DIZ_INFO>
  <MASTER_PAD_VERSION_INFO>
    ${t('MASTER_PAD_VERSION', '4.0')}
    ${t('MASTER_PAD_EDITOR', 'LaunchPad')}
    ${t('MASTER_PAD_INFO', 'Portable Application Description, or PAD for short, is a data set that is used by shareware authors to disseminate information to anyone interested in their software products.')}
  </MASTER_PAD_VERSION_INFO>
  <Company_Info>
    ${t('Company_Name', p.publisher || p.name)}
    ${t('Country', p.country)}
    ${t('Company_WebSite_URL', p.website)}
    <Contact_Info>
      ${t('Author_First_Name', first || '')}
      ${t('Author_Last_Name', rest.join(' '))}
      ${t('Author_Email', p.email)}
      ${t('Contact_First_Name', first || '')}
      ${t('Contact_Last_Name', rest.join(' '))}
      ${t('Contact_Email', p.email)}
    </Contact_Info>
    <Support_Info>
      ${t('Sales_Email', p.email)}
      ${t('Support_Email', p.email)}
      ${t('General_Email', p.email)}
    </Support_Info>
  </Company_Info>
  <Program_Info>
    ${t('Program_Name', p.name)}
    ${t('Program_Version', p.version)}
    ${t('Program_Release_Month', String(d.getMonth() + 1).padStart(2, '0'))}
    ${t('Program_Release_Day', String(d.getDate()).padStart(2, '0'))}
    ${t('Program_Release_Year', d.getFullYear())}
    ${t('Program_Cost_Dollars', cost)}
    ${t('Program_Cost_Other_Code', '')}
    ${t('Program_Cost_Other', '')}
    ${t('Program_Type', freeware ? 'Freeware' : /trial|demo/i.test(p.pricing || '') ? 'Demo' : 'Shareware')}
    ${t('Program_Release_Status', 'Major Update')}
    ${t('Program_Install_Support', 'Install and Uninstall')}
    ${t('Program_OS_Support', os)}
    ${t('Program_Language', p.languages || 'English')}
    <File_Info>
      ${t('File_Size_Bytes', bytes || '')}
      ${t('File_Size_K', bytes ? Math.round(bytes / 1024) : '')}
      ${t('File_Size_MB', bytes ? (bytes / 1048576).toFixed(2) : '')}
    </File_Info>
    <Expire_Info>
      ${t('Has_Expire_Info', 'N')}
    </Expire_Info>
    ${t('Program_Change_Info', p.releaseNotes)}
    ${t('Program_Specific_Category', p.category)}
    ${t('Program_Category_Class', p.category)}
    ${t('Program_System_Requirements', p.platforms)}
  </Program_Info>
  <Program_Descriptions>
    <English>
      ${t('Keywords', (p.tags || '').split(/\s*,\s*/).filter(Boolean).join(', '))}
      ${t('Char_Desc_45', L.d45)}
      ${t('Char_Desc_80', L.d80)}
      ${t('Char_Desc_250', L.d250)}
      ${t('Char_Desc_450', L.d450)}
      ${t('Char_Desc_2000', L.d2000)}
    </English>
  </Program_Descriptions>
  <Web_Info>
    <Application_URLs>
      ${t('Application_Info_URL', p.website)}
      ${t('Application_Order_URL', p.pricingUrl || p.website)}
      ${t('Application_Screenshot_URL', p.screenshotUrl)}
      ${t('Application_Icon_URL', p.logoUrl)}
      ${t('Application_XML_File_URL', p.padUrl)}
    </Application_URLs>
    <Download_URLs>
      ${t('Primary_Download_URL', p.downloadUrl)}
    </Download_URLs>
  </Web_Info>
  <Permissions>
    ${t('Distribution_Permissions', 'You may list and link to this program. Please do not re-host or bundle it.')}
    ${t('EULA', '')}
  </Permissions>
</XML_DIZ_INFO>
`;
}

// ------------------------------------------------------------------ winget (3 YAML files, manifest schema 1.9.0)
const yq = (s) => {
  const v = String(s == null ? '' : s);
  return v === '' ? "''" : /^[\w .,()/+@-]+$/.test(v) && !/^(yes|no|true|false|null|~)$/i.test(v) && !/^[\d.]+$/.test(v) ? v : `'${v.replace(/'/g, "''")}'`;
};
function block(text, indent = '  ') { return '|-\n' + String(text || '').split(/\r?\n/).map((l) => indent + l).join('\n'); }

async function winget(p, out) {
  const problems = [];
  const id = (p.wingetId || `${(p.publisher || p.name).replace(/[^A-Za-z0-9]/g, '')}.${p.name.replace(/[^A-Za-z0-9]/g, '')}`).trim();
  if (!/^[^.\s]+(\.[^.\s]+)+$/.test(id)) problems.push('The winget ID must look like Publisher.AppName.');
  if (!p.version) problems.push('Add the version first.');
  if (!p.installerPath || !fs.existsSync(p.installerPath)) problems.push('Choose the installer file on your PC (to compute its SHA256).');
  const url = p.installerUrl || p.downloadUrl || '';
  if (!/^https:\/\//i.test(url)) problems.push('The installer link must start with https://.');
  if (url && p.version && !url.includes(p.version)) problems.push('winget wants a link that never changes for this version (with the version in it), not an "always latest" link.');
  if (problems.some((x) => !/never changes/.test(x))) return { ok: false, problems };
  const sha = await sha256File(p.installerPath);
  const type = p.installerType || installerKind(p.installerPath);
  const [pub, ...rest] = id.split('.');
  const dir = path.join(out, 'manifests', pub[0].toLowerCase(), pub, ...rest, p.version);
  fs.mkdirSync(dir, { recursive: true });
  const head = (kind) => `# Created with LaunchPad\n# yaml-language-server: $schema=https://aka.ms/winget-manifest.${kind}.1.9.0.schema.json\n\n`;
  const files = {
    [`${id}.yaml`]: head('version') + `PackageIdentifier: ${id}\nPackageVersion: ${yq(p.version)}\nDefaultLocale: en-US\nManifestType: version\nManifestVersion: 1.9.0\n`,
    [`${id}.installer.yaml`]: head('installer') + `PackageIdentifier: ${id}\nPackageVersion: ${yq(p.version)}\nInstallerType: ${type}\n` +
      (type === 'inno' || type === 'nullsoft' ? 'Scope: user\n' : '') +
      `InstallModes:\n- interactive\n- silent\n- silentWithProgress\nUpgradeBehavior: install\nInstallers:\n- Architecture: x64\n  InstallerUrl: ${url}\n  InstallerSha256: ${sha}\nManifestType: installer\nManifestVersion: 1.9.0\n`,
    [`${id}.locale.en-US.yaml`]: head('defaultLocale') + `PackageIdentifier: ${id}\nPackageVersion: ${yq(p.version)}\nPackageLocale: en-US\nPublisher: ${yq(p.publisher || p.name)}\n` +
      `PublisherUrl: ${p.website}\nPackageName: ${yq(p.name)}\nPackageUrl: ${p.website}\nLicense: ${yq(p.license || (/^free$/i.test(p.pricing || '') ? 'Freeware' : 'Proprietary'))}\n` +
      `ShortDescription: ${yq((p.tagline || p.short || '').slice(0, 256))}\nDescription: ${block(p.short || p.long)}\n` +
      ((p.tags || '').trim() ? `Tags:\n${p.tags.split(/\s*,\s*/).filter(Boolean).slice(0, 16).map((t) => '- ' + t.toLowerCase().replace(/\s+/g, '-').slice(0, 40)).join('\n')}\n` : '') +
      (p.releaseNotes ? `ReleaseNotes: ${block(p.releaseNotes)}\n` : '') + `ManifestType: defaultLocale\nManifestVersion: 1.9.0\n`,
  };
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text, 'utf8');
  return { ok: true, dir, id, sha, type, files: Object.keys(files), warnings: problems };
}

// ------------------------------------------------------------------ CSV report
function csv(rows) {
  const q = (v) => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return '﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n');
}

module.exports = { pad, winget, csv, sha256File, installerKind, fileInfo, domainOf };

};
  D["store"] = function (module, exports, require) {
'use strict';
// Everything you enter, saved in %APPDATA%\LaunchPad\data.json.
// Atomic writes (a crash never leaves half a file) + one safety copy per day (last 7 kept).
const fs = require('fs');
const path = require('path');
const { readJson, writeAtomic, id } = require('./util');

const STATUSES = ['todo', 'doing', 'submitted', 'listed', 'rejected', 'skipped'];

const PRODUCT_FIELDS = ['name', 'nameZh', 'tagline', 'taglineZh', 'short', 'shortZh', 'long', 'longZh', 'website', 'downloadUrl', 'pricingUrl',
  'version', 'releaseDate', 'category', 'tags', 'tagsZh', 'pricing', 'price', 'platforms', 'license', 'languages', 'installerPath', 'fileSizeMB',
  'publisher', 'contactName', 'email', 'country', 'telegram', 'twitter', 'github', 'youtube', 'logo', 'logoUrl', 'screenshots', 'screenshotUrl',
  'releaseNotes', 'competitors', 'color', 'padUrl', 'wingetId', 'installerType', 'installerUrl'];

const DEFAULTS = {
  version: 1,
  settings: { theme: 'dark', utm: true, showPaid: true, followUpDays: 14, lastProduct: null, firstRun: true },
  products: [],
  progress: {},        // productId -> siteId -> { status, at, updated, listingUrl, note, account, history:[{s,at}], check }
  customSites: [],     // sites you add yourself
  siteEdits: {},       // siteId -> { url, tip, hidden }
  activity: [],        // [{ at, product, site, text }]
};

class Store {
  constructor(dir) {
    this.dir = dir;
    this.file = path.join(dir, 'data.json');
    let d = readJson(this.file);
    if (!d || typeof d !== 'object') d = this.newest();      // broken file: use the latest safety copy
    this.data = d && typeof d === 'object' ? { ...clone(DEFAULTS), ...d, settings: { ...DEFAULTS.settings, ...(d.settings || {}) } } : clone(DEFAULTS);
    for (const k of ['products', 'customSites', 'activity']) if (!Array.isArray(this.data[k])) this.data[k] = [];
    for (const k of ['progress', 'siteEdits']) if (!this.data[k] || typeof this.data[k] !== 'object') this.data[k] = {};
    this.timer = null;
  }
  newest() {
    try {
      const dir = path.join(this.dir, 'backups');
      const files = fs.readdirSync(dir).filter((f) => /^data-\d{4}-\d\d-\d\d\.json$/.test(f)).sort().reverse();
      for (const f of files) { const d = readJson(path.join(dir, f)); if (d) return d; }
    } catch (_) {}
    return null;
  }
  save(now = false) {
    clearTimeout(this.timer);
    const write = () => {
      try {
        const text = JSON.stringify(this.data, null, 1);
        writeAtomic(this.file, text);
        const day = new Date().toISOString().slice(0, 10);
        const dir = path.join(this.dir, 'backups');
        const snap = path.join(dir, `data-${day}.json`);
        if (!fs.existsSync(snap)) {
          writeAtomic(snap, text);
          const old = fs.readdirSync(dir).filter((f) => /^data-.*\.json$/.test(f)).sort().reverse().slice(7);
          for (const f of old) fs.rmSync(path.join(dir, f), { force: true });
        }
      } catch (_) { /* the next save tries again */ }
    };
    if (now) write(); else this.timer = setTimeout(write, 250);
  }
  get settings() { return this.data.settings; }
  setSettings(patch) { Object.assign(this.data.settings, patch || {}); this.save(); return this.data.settings; }

  // ---------------- products
  products() { return this.data.products; }
  product(pid) { return this.data.products.find((p) => p.id === pid) || null; }
  addProduct(fields) {
    const p = { id: id(), created: Date.now(), screenshots: [], ...clean(fields) };
    if (!p.name) p.name = 'New product';
    this.data.products.push(p);
    this.data.progress[p.id] = {};
    this.data.settings.lastProduct = p.id;
    this.save();
    return p;
  }
  updateProduct(pid, patch) {
    const p = this.product(pid);
    if (!p) throw new Error('Product not found.');
    Object.assign(p, clean(patch));
    p.updated = Date.now();
    this.save();
    return p;
  }
  removeProduct(pid) {
    this.data.products = this.data.products.filter((p) => p.id !== pid);
    delete this.data.progress[pid];
    if (this.data.settings.lastProduct === pid) this.data.settings.lastProduct = this.data.products[0] ? this.data.products[0].id : null;
    this.save();
  }

  // ---------------- progress
  rec(pid, sid) { return ((this.data.progress[pid] || {})[sid]) || null; }
  setRec(pid, sid, patch) {
    if (!this.product(pid)) throw new Error('Product not found.');
    const all = this.data.progress[pid] || (this.data.progress[pid] = {});
    const r = all[sid] || (all[sid] = { status: 'todo', history: [] });
    if (patch.status && !STATUSES.includes(patch.status)) throw new Error('Unknown status.');
    const was = r.status;
    for (const k of ['status', 'listingUrl', 'note', 'account', 'check']) if (patch[k] !== undefined) r[k] = patch[k];
    r.updated = Date.now();
    if (patch.status && patch.status !== was) {
      r.at = Date.now();
      r.history = [...(r.history || []), { s: patch.status, at: r.at }].slice(-20);
      if (patch.status === 'submitted' && !r.submittedAt) r.submittedAt = r.at;
      if (patch.status === 'listed') r.listedAt = r.at;
    }
    this.save();
    return r;
  }
  log(pid, sid, text) {
    this.data.activity.unshift({ at: Date.now(), product: pid, site: sid, text });
    this.data.activity.length = Math.min(this.data.activity.length, 300);
    this.save();
  }

  // ---------------- sites
  addSite(s) {
    const site = { id: 'my-' + id(), name: s.name, cat: s.cat || 'directory', url: s.url, home: s.home || '', tier: +s.tier || 2, kind: s.kind || 'form', cost: s.cost || 'free', acc: s.acc !== false, lang: s.lang || 'en', tip: s.tip || '', custom: true };
    this.data.customSites.push(site);
    this.save();
    return site;
  }
  editSite(sid, patch) {
    const own = this.data.customSites.find((s) => s.id === sid);
    if (own) Object.assign(own, patch);
    else this.data.siteEdits[sid] = { ...(this.data.siteEdits[sid] || {}), ...patch };
    this.save();
  }
  removeSite(sid) {
    this.data.customSites = this.data.customSites.filter((s) => s.id !== sid);
    for (const pid of Object.keys(this.data.progress)) delete this.data.progress[pid][sid];
    this.save();
  }
}

function clean(o) {
  const out = {};
  for (const k of PRODUCT_FIELDS) {
    if (o[k] === undefined) continue;
    if (k === 'screenshots') out[k] = Array.isArray(o[k]) ? o[k].filter((x) => typeof x === 'string').slice(0, 12) : [];
    else out[k] = typeof o[k] === 'string' ? o[k] : o[k] == null ? '' : String(o[k]);
  }
  return out;
}
const clone = (o) => JSON.parse(JSON.stringify(o));

module.exports = { Store, STATUSES, PRODUCT_FIELDS };

};
  Object.assign(LP, req('sites'), req('texts'), req('checks'), req('fill'), { ex: req('exporters') }, req('store'));
})();
