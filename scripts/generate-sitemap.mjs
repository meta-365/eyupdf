import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DIST_DIR = path.resolve(__dirname, '../dist');
const SITE_URL = (process.env.SITE_URL || 'https://example.com').replace(/\/+$/, '');
const BASE_PATH = (process.env.BASE_URL || '/').replace(/\/+$/, '');

const DEFAULT_LANG = 'zh';
const LANGUAGES = ['zh', 'en'];

const PRIORITY_MAP = {
  index: 1.0,
  'merge-pdf': 0.9,
  'split-pdf': 0.9,
  'compress-pdf': 0.9,
  'edit-pdf': 0.9,
  'word-to-pdf': 0.9,
  'excel-to-pdf': 0.9,
  'powerpoint-to-pdf': 0.9,
  'jpg-to-pdf': 0.9,
  'pdf-to-docx': 0.9,
  'pdf-to-excel': 0.9,
  'pdf-to-jpg': 0.9,
};

function getPriority(pageName) {
  return PRIORITY_MAP[pageName] || 0.7;
}

function buildUrl(lang, pageName) {
  const pagePath = pageName === 'index' ? '' : `${pageName}.html`;
  const parts = [SITE_URL];
  if (BASE_PATH && BASE_PATH !== '/') parts.push(BASE_PATH.replace(/^\//, ''));
  if (lang && lang !== DEFAULT_LANG) parts.push(lang);
  if (pagePath) parts.push(pagePath);
  const url = parts.filter(Boolean).join('/').replace(/\/+$/, '') || SITE_URL;
  return pagePath ? url : `${url}/`;
}

function generateSitemap() {
  console.log('🗺️  Generating zh-default + en sitemap...');

  const htmlFiles = fs
    .readdirSync(DIST_DIR)
    .filter((file) => file.endsWith('.html'))
    .map((file) => file.replace('.html', ''))
    .filter((file) => file !== '404')
    .sort();

  const today = new Date().toISOString().split('T')[0];

  let sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
`;

  for (const pageName of htmlFiles) {
    const priority = getPriority(pageName);
    for (const lang of LANGUAGES) {
      const url = buildUrl(lang, pageName);
      sitemap += `  <url>
    <loc>${url}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${priority}</priority>
`;
      for (const altLang of LANGUAGES) {
        const altUrl = buildUrl(altLang, pageName);
        sitemap += `    <xhtml:link rel="alternate" hreflang="${altLang}" href="${altUrl}"/>
`;
      }
      const defaultUrl = buildUrl(DEFAULT_LANG, pageName);
      sitemap += `    <xhtml:link rel="alternate" hreflang="x-default" href="${defaultUrl}"/>
  </url>
`;
    }
  }

  sitemap += `</urlset>
`;

  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemap, 'utf-8');
  fs.writeFileSync(path.resolve(__dirname, '../public/sitemap.xml'), sitemap, 'utf-8');

  const urlCount = htmlFiles.length * LANGUAGES.length;
  console.log(
    `✅ Sitemap generated with ${urlCount} URLs (${htmlFiles.length} pages × ${LANGUAGES.length} languages)`
  );
}

generateSitemap();
