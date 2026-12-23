# LaunchPad

List your software on 160+ download sites, software directories, launch platforms,
Chinese sites, search engines and website-info pages, and track every listing.

- **Product info**: fill your texts (English + 中文), links, logo, screenshots once.
- **Submit window**: opens each site with your info panel next to it.
  *Fill this page* types your info into the form (only empty text fields it understands;
  never passwords, captchas, checkboxes or the Submit button). *Put logo / screenshots*
  fills the upload boxes. *Insert* types one text into the field you clicked.
- **One click**: creates the ~18 automatic website-info pages (HypeStat, Trustpilot…).
- **Link checks**: backlink (follow / nofollow) + version shown on every listing page.
- **Toolkit**: description lengths (45/80/250/450/2000), email pitch (EN/中文),
  PAD XML, winget manifests (SHA256 computed), CSV report, backup.

Data: `%APPDATA%\LaunchPad\data.json` (+ a daily safety copy, last 7 days).
Site logins live in LaunchPad's own browser session (Settings → Sign out of all sites).

Dev: `node_modules\electron\dist\electron.exe .` · tests: `npm test` ·
installer: `powershell -ExecutionPolicy Bypass -File build.ps1` ·
install on this PC when Smart App Control blocks Setup.exe:
`node_modules\electron\dist\electron.exe tools\install-local.js`

## Chrome extension (recommended since 2026-12-22)

`extension\` is LaunchPad as a Chrome extension: it works inside your normal Chrome, so Google sign-in
and Cloudflare checks just work. Build it with `node tools/build-ext.js` (copies `lib\` + `ui\` and the
hand-written files in `ext-src\`). Install: Chrome → `chrome://extensions` → Developer mode → Load unpacked → `extension`.
Move your data from the app: Settings → Restore… → choose a LaunchPad backup / `LaunchPad-import.json`.
