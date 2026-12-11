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
