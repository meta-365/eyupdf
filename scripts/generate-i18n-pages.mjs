import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { JSDOM } from 'jsdom';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DIST_DIR = path.resolve(__dirname, '../dist');
const LOCALES_DIR = path.resolve(__dirname, '../public/locales');
const SITE_URL = (process.env.SITE_URL || 'https://example.com').replace(/\/+$/, '');
const BASE_PATH = (process.env.BASE_URL || '/').replace(/\/$/, '');

const DEFAULT_LANG = 'zh';
const LANGUAGES = ['zh', 'en'];

const toCamelCase = (str) => str.replace(/-([a-z])/g, (g) => g[1].toUpperCase());

const KEY_MAPPING = {
  index: 'home',
  'edit-pdf': 'pdfEditor',
  'organize-pdf': 'duplicateOrganize',
  bookmark: 'editBookmarks',
  'form-filler': 'pdfFormFiller',
  'form-creator': 'createPdfForm',
  'txt-to-pdf': 'textToPdf',
  'pdf-to-docx': 'pdfToWord',
  'pdf-to-zip': 'pdfsToZip',
  'alternate-merge': 'alternateMix',
  'overlay-pdf': 'pdfOverlay',
  'pdf-layers': 'pdfOcg',
  'text-color': 'changeTextColor',
  'combine-single-page': 'combineToSinglePage',
};

function loadTranslations(lang) {
  const commonPath = path.join(LOCALES_DIR, `${lang}/common.json`);
  const toolsPath = path.join(LOCALES_DIR, `${lang}/tools.json`);
  return {
    common: fs.existsSync(commonPath)
      ? JSON.parse(fs.readFileSync(commonPath, 'utf-8'))
      : {},
    tools: fs.existsSync(toolsPath)
      ? JSON.parse(fs.readFileSync(toolsPath, 'utf-8'))
      : {},
  };
}

function getNested(obj, keyPath) {
  if (!obj || !keyPath) return undefined;
  return keyPath.split('.').reduce((acc, part) => {
    if (acc && typeof acc === 'object' && part in acc) return acc[part];
    return undefined;
  }, obj);
}

function resolveKey(rawKey, primary, fallback) {
  let ns = 'common';
  let key = rawKey;
  if (rawKey.includes(':')) {
    const idx = rawKey.indexOf(':');
    ns = rawKey.slice(0, idx);
    key = rawKey.slice(idx + 1);
  }
  const val = getNested(primary[ns], key);
  if (typeof val === 'string' && val.length > 0) return val;
  const fb = getNested(fallback[ns], key);
  if (typeof fb === 'string' && fb.length > 0) return fb;
  return null;
}

function applyStaticTranslations(document, primary, fallback) {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const rawKey = el.getAttribute('data-i18n');
    if (!rawKey) return;
    const translated = resolveKey(rawKey, primary, fallback);
    if (translated !== null) {
      el.textContent = translated;
    }
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const rawKey = el.getAttribute('data-i18n-placeholder');
    if (!rawKey) return;
    const translated = resolveKey(rawKey, primary, fallback);
    if (translated !== null) {
      el.setAttribute('placeholder', translated);
    }
  });

  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const rawKey = el.getAttribute('data-i18n-title');
    if (!rawKey) return;
    const translated = resolveKey(rawKey, primary, fallback);
    if (translated !== null) {
      el.setAttribute('title', translated);
    }
  });
}

function buildUrl(lang, pagePath) {
  const parts = [SITE_URL];
  if (BASE_PATH && BASE_PATH !== '') parts.push(BASE_PATH.replace(/^\//, ''));
  if (lang && lang !== DEFAULT_LANG) parts.push(lang);
  if (pagePath) parts.push(pagePath.replace(/^\//, ''));
  const url = parts.filter(Boolean).join('/').replace(/\/+$/, '') || SITE_URL;
  return pagePath === '' ? `${url}/` : url;
}

function writeHtmlWithGzip(outPath, html) {
  fs.writeFileSync(outPath, html, 'utf-8');
  const gzPath = `${outPath}.gz`;
  if (Buffer.byteLength(html, 'utf-8') >= 1024) {
    fs.writeFileSync(gzPath, zlib.gzipSync(Buffer.from(html, 'utf-8'), { level: 9 }));
  } else if (fs.existsSync(gzPath)) {
    fs.unlinkSync(gzPath);
  }
}

function renderHtmlForLanguage(originalContent, file, lang, allTranslations) {
  const filenameNoExt = file.replace('.html', '');
  const translationKey = KEY_MAPPING[filenameNoExt] || toCamelCase(filenameNoExt);
  const primary = allTranslations[lang];
  const fallback = allTranslations[lang === 'zh' ? 'en' : 'zh'];

  const dom = new JSDOM(originalContent);
  const document = dom.window.document;

  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.documentElement.dir = 'ltr';

  // Statically pre-render all data-i18n / placeholder / title strings so first paint has zero wrong-language flash
  applyStaticTranslations(document, primary, fallback);

  // Set localized <title> and <meta name="description">
  let title = null;
  let description = null;
  if (filenameNoExt === 'index') {
    title = lang === 'zh' ? 'PDF 处理器 - EyuPDF' : 'PDF Tools - EyuPDF';
    description =
      resolveKey('tools.subtitle', primary, fallback) ||
      (lang === 'zh'
        ? '本地离线 PDF 工具箱，所有处理均在浏览器内完成。'
        : 'Privacy-first local PDF toolkit running 100% in your browser.');
  } else {
    const entry = primary.tools[translationKey] || fallback.tools[translationKey];
    if (entry) {
      title = entry.name ? `${entry.name} - EyuPDF` : entry.pageTitle || null;
      description = entry.subtitle || null;
    }
  }

  if (title) {
    document.title = title;
  }
  if (description) {
    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute('content', description);
  }

  // Update canonical & hreflang links (zh at root = x-default, en at /en/)
  document
    .querySelectorAll('link[rel="alternate"][hreflang]')
    .forEach((el) => el.remove());

  const pagePath = filenameNoExt === 'index' ? '' : `${filenameNoExt}.html`;

  for (const l of LANGUAGES) {
    const link = document.createElement('link');
    link.rel = 'alternate';
    link.hreflang = l;
    link.href = buildUrl(l, pagePath);
    document.head.appendChild(link);
  }

  const defaultLink = document.createElement('link');
  defaultLink.rel = 'alternate';
  defaultLink.hreflang = 'x-default';
  defaultLink.href = buildUrl(DEFAULT_LANG, pagePath);
  document.head.appendChild(defaultLink);

  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.appendChild(canonical);
  }
  canonical.href = buildUrl(lang, pagePath);

  // Prefix internal links ONLY for non-default language (/en/)
  if (lang !== DEFAULT_LANG) {
    document.querySelectorAll('a[href]').forEach((link) => {
      if (link.hasAttribute('data-no-rewrite')) return;
      const href = link.getAttribute('href');
      if (!href) return;
      if (
        href.startsWith('http') ||
        href.startsWith('//') ||
        href.startsWith('#') ||
        href.startsWith('mailto:') ||
        href.startsWith('tel:') ||
        href.startsWith('javascript:') ||
        href.startsWith('data:') ||
        href.startsWith('vbscript:')
      ) {
        return;
      }
      if (href.includes('/assets/')) return;
      const escapedBasePath = BASE_PATH.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const langPrefixRegex = new RegExp(`^(${escapedBasePath})?/(en|zh)(/|$)`);
      if (langPrefixRegex.test(href)) return;

      let newHref;
      if (href.startsWith('/')) {
        const pathWithoutBase =
          BASE_PATH && href.startsWith(BASE_PATH)
            ? href.slice(BASE_PATH.length)
            : href;
        newHref = `${BASE_PATH}/${lang}${pathWithoutBase}`;
      } else {
        newHref = `${BASE_PATH}/${lang}/${href}`;
      }
      link.setAttribute('href', newHref.replace(/\/+/g, '/'));
    });
  }

  const result = dom.serialize();
  dom.window.close();
  return result;
}

async function generateI18nPages() {
  console.log('🌍 Generating zh-default + /en/ pre-rendered i18n pages...');
  console.log(`   SITE_URL: ${SITE_URL}`);
  console.log(`   BASE_PATH: ${BASE_PATH || '/'}`);

  if (!fs.existsSync(DIST_DIR)) {
    console.error('❌ dist directory not found. Please run vite build first.');
    process.exit(1);
  }

  // Clean any legacy dist/zh/ directory
  const legacyZhDir = path.join(DIST_DIR, 'zh');
  if (fs.existsSync(legacyZhDir)) {
    fs.rmSync(legacyZhDir, { recursive: true, force: true });
  }

  const enDir = path.join(DIST_DIR, 'en');
  fs.mkdirSync(enDir, { recursive: true });

  const allTranslations = {
    zh: loadTranslations('zh'),
    en: loadTranslations('en'),
  };

  const htmlFiles = fs
    .readdirSync(DIST_DIR)
    .filter((file) => file.endsWith('.html'))
    .sort();

  console.log(`   Pre-rendering ${htmlFiles.length} HTML pages × 2 languages (zh root + /en/)...`);

  for (const file of htmlFiles) {
    const rootPath = path.join(DIST_DIR, file);
    const originalContent = fs.readFileSync(rootPath, 'utf-8');

    const enHtml = renderHtmlForLanguage(originalContent, file, 'en', allTranslations);
    writeHtmlWithGzip(path.join(enDir, file), enHtml);

    const zhHtml = renderHtmlForLanguage(originalContent, file, 'zh', allTranslations);
    writeHtmlWithGzip(rootPath, zhHtml);
  }

  console.log(`✅ Generated ${htmlFiles.length} zh root pages + ${htmlFiles.length} /en/ pages (with synced .gz).`);
}

generateI18nPages();
