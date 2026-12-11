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
