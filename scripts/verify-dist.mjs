#!/usr/bin/env node
/**
 * Post-build sanity check for eyuPDF (zh-default at root + /en/ secondary).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = process.env.EYUPDF_ROOT
  ? path.resolve(process.env.EYUPDF_ROOT)
  : path.resolve(__dirname, '..');
const distDir = path.join(repoRoot, 'dist');
const base = (() => {
  const raw = (process.env.BASE_URL || '/').trim().replace(/\\/g, '/');
  if (!raw || raw === '/') return '/';
  return (raw.startsWith('/') ? raw : `/${raw}`).replace(/\/+$/, '') + '/';
})();

const errors = [];
const warnings = [];

if (!fs.existsSync(distDir)) {
  console.error(`✗ dist directory not found: ${distDir}`);
  process.exit(1);
}

for (const file of [
  'index.html',
  'en/index.html',
  'merge-pdf.html',
  'en/merge-pdf.html',
  'site.webmanifest',
  'config.json',
  'sw.js',
  'sitemap.xml',
]) {
  if (!fs.existsSync(path.join(distDir, file))) {
    errors.push(`missing dist/${file}`);
  }
}

const FORBIDDEN_DIRS = [
  'zh', 'ar', 'be', 'da', 'de', 'es', 'fr', 'id', 'it', 'ja',
  'ko', 'nl', 'pt', 'ru', 'sv', 'tr', 'ua', 'vi', 'zh-TW',
];
for (const lang of FORBIDDEN_DIRS) {
  if (fs.existsSync(path.join(distDir, lang))) {
    errors.push(`unexpected directory still present in dist/: ${lang}`);
  }
  if (lang !== 'zh' && fs.existsSync(path.join(distDir, 'locales', lang))) {
    errors.push(`unused locale directory still present in dist/locales/: ${lang}`);
  }
}

const FORBIDDEN_PAGES = [
  'about.html', 'contact.html', 'faq.html', 'privacy.html', 'terms.html',
  'licensing.html', 'tools.html', '404.html', 'simple-index.html',
  'pdf-converter.html', 'pdf-editor.html', 'pdf-security.html', 'pdf-merge-split.html',
  'CHANGELOG.md', 'robots.txt',
];
for (const page of FORBIDDEN_PAGES) {
  if (fs.existsSync(path.join(distDir, page))) {
    errors.push(`removed unused file still present in dist/: ${page}`);
  }
}

function walkAll(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkAll(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

const allFiles = walkAll(distDir);
const htmlFiles = [];
let brCount = 0;
let mapCount = 0;

for (const file of allFiles) {
  if (file.endsWith('.br')) brCount++;
  if (file.endsWith('.map')) mapCount++;
  if (file.endsWith('.html') && !file.includes(`${path.sep}assets${path.sep}`)) {
    htmlFiles.push(file);
  }
}

if (brCount > 0) errors.push(`found ${brCount} unused .br files in dist/`);
if (mapCount > 0) errors.push(`found ${mapCount} unused .map sourcemap files in dist/`);

// Verify root index & tool page default to zh-CN and /en/ to en
const rootIndex = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
if (!/<html[^>]*lang="zh-CN"/i.test(rootIndex)) {
  errors.push('dist/index.html does not have lang="zh-CN"');
}
const rootMerge = fs.readFileSync(path.join(distDir, 'merge-pdf.html'), 'utf8');
if (!/<html[^>]*lang="zh-CN"/i.test(rootMerge) || !rootMerge.includes('合并 PDF')) {
  errors.push('dist/merge-pdf.html is not pre-rendered in Chinese');
}
const enMerge = fs.readFileSync(path.join(distDir, 'en/merge-pdf.html'), 'utf8');
if (!/<html[^>]*lang="en"/i.test(enMerge) || !enMerge.includes('Merge PDF')) {
  errors.push('dist/en/merge-pdf.html is not pre-rendered in English');
}

const driveLetterRe = /\b[a-zA-Z]:[\\/](?=[A-Za-z])/;
const rootAttrRe = base === '/' ? null : /(?:href|src|content)="\/(?!\/)/g;

for (const file of htmlFiles) {
  const rel = path.relative(distDir, file);
  const html = fs.readFileSync(file, 'utf8');

  if (driveLetterRe.test(html)) {
    errors.push(`${rel}: URL contains a drive letter (e.g. S:/eyupdf/...)`);
  }
  if (base !== '/' && html.includes(`${base}${base.replace(/^\//, '')}`)) {
    errors.push(`${rel}: base path is duplicated (${base}${base.slice(1)})`);
  }
  if (!rel.startsWith('pdfjs') && /application\/ld\+json/i.test(html)) {
    errors.push(`${rel}: leftover JSON-LD marketing script`);
  }
  if (!rel.startsWith('pdfjs') && !rel.endsWith('index.html') && /<section\b/i.test(html)) {
    errors.push(`${rel}: leftover <section> block on tool page`);
  }
  if (rootAttrRe && !rel.startsWith('pdfjs')) {
    const matches = html.match(rootAttrRe) || [];
    const offending = matches
      .map((m) => m.replace(/^[^"]*"/, ''))
      .filter((url) => url !== '/' && !url.startsWith('//') && !url.startsWith(base))
      .slice(0, 3);
    if (offending.length > 0) {
      warnings.push(
        `${rel}: ${offending.length}+ root-absolute URL(s) not prefixed with ${base} (${offending.join(', ')})`
      );
    }
  }
}

const manifestPath = path.join(distDir, 'site.webmanifest');
if (fs.existsSync(manifestPath)) {
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    for (const icon of manifest.icons || []) {
      if (typeof icon.src === 'string' && icon.src.startsWith('/')) {
        errors.push(`site.webmanifest: icon "${icon.src}" is root-absolute`);
      }
    }
  } catch (error) {
    errors.push(`site.webmanifest: cannot parse (${error.message})`);
  }
}

console.log(
  `verify-dist: base=${base}, ${htmlFiles.length} html file(s), ${allFiles.length} total files checked`
);
for (const warning of warnings) console.warn(`  ⚠ ${warning}`);
for (const error of errors) console.error(`  ✗ ${error}`);

if (errors.length > 0) {
  console.error(`✗ ${errors.length} error(s) - do not deploy this dist.`);
  process.exit(1);
}
console.log('✅ dist looks deployable');
