'use strict';
// GlotChat, ready the first time LaunchPad opens (facts from glotchat.com/llms.txt, 2026-12-22, version 1.7.15).
// The logo and pictures ship inside the extension (seed\) and are stored as images on first run.
self.LP_SEED = {
  name: 'GlotChat', nameZh: 'GlotChat 聚合聊天翻译',
  tagline: 'All-in-one messenger with AI translation for PC',
  taglineZh: '电脑版多合一聚合聊天 + AI 自动翻译',
  short: 'All-in-one messenger for Windows: WhatsApp, Telegram, Messenger, Instagram, Discord, BAND, Threads and TikTok accounts in one window, and every chat translated both ways by top AI. Free trial with 50,000 characters.',
  shortZh: 'GlotChat 是电脑版多合一聚合聊天软件：WhatsApp、Telegram、Messenger、Instagram、Discord、BAND、Threads、TikTok 多个账号在一个窗口，所有聊天用顶级 AI 双向自动翻译，支持全球主流语言，发送前可核对译文。免费送 5 万字符。',
  long: 'GlotChat is a Windows desktop app: an all-in-one messenger for business. It runs many WhatsApp, WhatsApp Business, Telegram, Facebook Messenger, Instagram, Discord, BAND, Threads and TikTok accounts in one window. Each account has its own isolated session, its own notifications and its own proxy, with unlimited accounts per app.\n\n' +
    'Every chat is translated both ways by top AI (Claude, ChatGPT, Qwen or Gemini): customer messages appear translated under the original, and replies written in your own language are translated before sending. Voice notes and text in photos are translated too. Before a reply is sent, GlotChat shows it translated back into your language and checks that prices, numbers and links are unchanged.\n\n' +
    'Built for teams selling across borders: quick replies written once and translated for each customer, per-account names and colours, a block on sending untranslated Chinese by mistake, and a Business plan for 3 PCs with a team code. Chat history stays on your PC; translated text is not stored.\n\n' +
    'Free trial: 50,000 characters of AI translation, unlimited accounts, no payment. Plans from $15 a month.',
  longZh: 'GlotChat 是一款 Windows 电脑版多合一聚合聊天软件，适合跨境电商和外贸团队。一个窗口同时运行多个 WhatsApp、WhatsApp Business、Telegram、Messenger、Instagram、Discord、BAND、Threads 和 TikTok 账号，每个账号独立会话、独立通知、独立代理，每个应用账号数量不限。\n\n' +
    '所有聊天用顶级 AI（Claude、ChatGPT、Qwen、Gemini）双向翻译：客户消息自动翻译显示在原文下方，你用中文回复，发送前自动翻译成客户的语言。语音消息和图片文字也能翻译。发送前显示回译，并检查价格、数字和链接没有被改动。\n\n' +
    '快捷回复写一次自动翻译给每个客户；防止误发中文；Business 套餐支持 3 台电脑和团队码。聊天记录保存在你的电脑上，翻译内容不保存。\n\n' +
    '免费试用：5 万字符 AI 翻译，账号数量不限，无需付款。套餐每月 15 美元起。',
  website: 'https://www.glotchat.com/',
  downloadUrl: 'https://www.glotchat.com/download/',
  pricingUrl: 'https://www.glotchat.com/pricing/',
  installerUrl: 'https://download.glotchat.com/GlotChat-Setup-1.7.15.exe',
  installerPath: 'GlotChat-Setup-1.7.15.exe', installerType: 'inno',
  version: '1.7.15', releaseDate: '2026-12-21',
  releaseNotes: 'Better detection of Russian, Bulgarian, Ukrainian, Serbian, Macedonian and Belarusian; Belarusian, Macedonian and Kazakh added; chats no longer jump between close languages.',
  category: 'Communications / Chat & Instant Messaging',
  tags: 'whatsapp, telegram, translator, multiple accounts, all-in-one messenger, chat translation, multi account, whatsapp business, tiktok, ai translation',
  tagsZh: 'WhatsApp多开, Telegram多开, 聊天翻译, 聚合聊天, 外贸, 跨境电商, 翻译软件, AI翻译',
  pricing: 'Free trial', price: '$15/month',
  platforms: 'Windows 10, Windows 11 (64-bit)', license: 'Shareware (free trial)',
  languages: 'English, Chinese (Simplified), Chinese (Traditional), Arabic, Turkish, Spanish, Portuguese, Russian',
  fileSizeMB: '145', publisher: 'GlotChat', contactName: 'GlotChat Team', email: 'hello@glotchat.com',
  telegram: 'https://t.me/GlotChat',
  competitors: 'Rambox, Ferdium, Franz, Wavebox, WhatsApp Web',
  color: '#22c55e',
  logoUrl: 'https://www.glotchat.com/assets/img/icon-512.png',
  screenshotUrl: 'https://www.glotchat.com/assets/og/en-home.jpg',
  wingetId: 'GlotChat.GlotChat',
  // stored as images on first run
  _logo: 'seed/logo.png',
  _shots: ['seed/shot1.jpg', 'seed/shot2.jpg', 'seed/shot3.jpg', 'seed/shot4.jpg', 'seed/shot5.jpg'],
  // the installer's SHA256 (for winget files without picking the file)
  _sha: '0928C7BBC6E0A5EE33C88E9A419DBF55E50E3372F6428C31D366BCD704FF2B62',
};
