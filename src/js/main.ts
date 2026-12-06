import { categories } from './config/tools.js';
import { dom, switchView, hideAlert } from './ui.js';
import { ShortcutsManager } from './logic/shortcuts.js';
import { createIcons, icons } from 'lucide';
import '@phosphor-icons/web/regular';
import * as pdfjsLib from 'pdfjs-dist';
import '../css/styles.css';
import './sw-register.js';
import {
  escapeHtml,
  formatShortcutDisplay,
} from './utils/helpers.js';
import {
  initI18n,
  applyTranslations,
  rewriteLinks,
  injectLanguageSwitcher,
  getLanguageFromUrl,
  maybeRedirectChineseBrowser,
  t,
} from './i18n/index.js';
import {
  loadRuntimeConfig,
  isToolDisabled,
  isCurrentPageDisabled,
  getToolIdFromPath,
} from './utils/disabled-tools.js';
import {
  getFavorites,
  isFavorite,
  toggleFavorite,
  getRecentTools,
  recordToolUsage,
  clearRecentTools,
} from './utils/tool-history.js';

const redirectingForLang = maybeRedirectChineseBrowser();

const STAR_SVG_OUTLINE =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
const STAR_SVG_FILLED =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';

const TOPBAR_APP_ICONS: Record<string, string> = {
  grid: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="2" y="2" width="5" height="5" rx="1.2" fill="currentColor"/><rect x="9" y="2" width="5" height="5" rx="1.2" fill="currentColor" opacity="0.45"/><rect x="2" y="9" width="5" height="5" rx="1.2" fill="currentColor" opacity="0.45"/><rect x="9" y="9" width="5" height="5" rx="1.2" fill="currentColor"/></svg>',
  home: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/><path d="M9 21v-6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v6"/></svg>',
  transfer: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="17 2 21 6 17 10"/><line x1="3" y1="6" x2="21" y2="6"/><polyline points="7 22 3 18 7 14"/><line x1="21" y1="18" x2="3" y2="18"/></svg>',
  pdf: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>',
  image: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>',
  cube: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
  board: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8M12 18v3"/><path d="M7.5 13.5 10.5 9.5l3 3 3-4"/></svg>',
  matting: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>',
  media: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>',
  transcribe: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4"/><path d="M8 6v12"/><path d="M12 4v16"/><path d="M16 8v5"/><path d="M15 17h6"/><path d="M15 20.5h4"/></svg>',
};

const TOPBAR_CHECK_SVG =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

const DEFAULT_TOOLBOX_APPS = [
  { id: 'eyupdf', name: 'eyuPDF', href: './', tag: '本地 PDF 工具箱', icon: 'pdf' },
];

function initTopbarAppSwitcher() {
  const wrap = document.querySelector<HTMLElement>('.eyu-app-switcher');
  if (!wrap || wrap.dataset.bound === '1') return;
  const trigger = wrap.querySelector<HTMLButtonElement>('.eyu-app-trigger');
  if (!trigger) return;
  wrap.dataset.bound = '1';

  const menu = document.createElement('div');
  menu.className = 'eyu-app-menu';
  menu.setAttribute('role', 'menu');
  wrap.appendChild(menu);

  const buildRow = (
    app: { id: string; name: string; href: string; tag?: string; icon?: string },
    isCurrent: boolean
  ) => {
    const rawHref = String(app.href || '/');
    const safeHref = rawHref.startsWith('/') || rawHref.startsWith('./') ? rawHref : '/';
    const a = document.createElement('a');
    a.className = 'eyu-app-menu__item' + (isCurrent ? ' is-current' : '');
    a.href = safeHref;
    a.setAttribute('data-no-rewrite', 'true');
    a.setAttribute('role', 'menuitem');
    if (isCurrent) a.setAttribute('aria-current', 'page');

    const main = document.createElement('span');
    main.className = 'eyu-app-menu__main';

    const ico = document.createElement('span');
    ico.className = 'eyu-app-menu__icon';
    ico.setAttribute('aria-hidden', 'true');
    ico.innerHTML = TOPBAR_APP_ICONS[app.icon || 'grid'] || TOPBAR_APP_ICONS.grid;

    const text = document.createElement('span');
    text.className = 'eyu-app-menu__text';

    const label = document.createElement('span');
    label.className = 'eyu-app-menu__label';
    label.textContent = app.name;
    text.appendChild(label);

    if (app.tag) {
      const sub = document.createElement('span');
      sub.className = 'eyu-app-menu__sub';
      sub.textContent = app.tag;
      text.appendChild(sub);
    }

    main.append(ico, text);
    a.appendChild(main);

    if (isCurrent) {
      const chk = document.createElement('span');
      chk.className = 'eyu-app-menu__check';
      chk.innerHTML = TOPBAR_CHECK_SVG;
      a.appendChild(chk);
    }
    return a;
  };

  const isEn = getLanguageFromUrl() === 'en';
  if (isEn) {
    trigger.setAttribute('aria-label', 'Switch App');
    const homeBtn = document.querySelector<HTMLAnchorElement>('.eyu-home-btn');
    if (homeBtn) {
      homeBtn.title = 'Back to Home';
      homeBtn.setAttribute('aria-label', 'Back to Home');
    }
  }

  const render = (apps: typeof DEFAULT_TOOLBOX_APPS) => {
    menu.textContent = '';
    const heading = document.createElement('div');
    heading.className = 'eyu-app-menu__heading';
    heading.textContent = isEn ? 'Switch App' : '切换工具';
    menu.appendChild(heading);

    apps.forEach((app) => menu.appendChild(buildRow(app, app.id === 'eyupdf')));

    if (apps.length > 1) {
      const sep = document.createElement('div');
      sep.className = 'eyu-app-menu__sep';
      sep.setAttribute('role', 'separator');
      menu.appendChild(sep);

      menu.appendChild(
        buildRow(
          {
            id: 'home',
            name: isEn ? 'Back to Home' : '返回首页',
            href: '/',
            tag: isEn ? 'Browse all tools' : '查看全部工具',
            icon: 'grid',
          },
          false
        )
      );
    }
  };

  render(DEFAULT_TOOLBOX_APPS);

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = !wrap.classList.contains('is-open');
    wrap.classList.toggle('is-open', opening);
    trigger.setAttribute('aria-expanded', opening ? 'true' : 'false');
  });

  document.addEventListener('click', () => {
    wrap.classList.remove('is-open');
    trigger.setAttribute('aria-expanded', 'false');
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      wrap.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
    }
  });

  fetch('/apps.json', { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .then((cfg) => {
      if (!cfg || !Array.isArray(cfg.apps) || cfg.apps.length === 0) return;
      render(
        cfg.apps.map((item: any) => ({
          id: String(item.id || ''),
          name: String(item.name || item.id || ''),
          href: String(item.href || '/'),
          tag: String(item.tag || ''),
          icon: String(item.icon || 'grid'),
        }))
      );
    })
    .catch(() => {});
}

const init = async () => {
  if (redirectingForLang) return;
  initTopbarAppSwitcher();
  await initI18n();
  await loadRuntimeConfig();
  injectLanguageSwitcher();
  applyTranslations();

  // Keep "Back to Tools" on /en/ when user is browsing in English mode
  const activeLang = getLanguageFromUrl();
  if (activeLang === 'en') {
    const backToToolsBtn = document.getElementById('back-to-tools');
    if (backToToolsBtn) {
      const basePath = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
      backToToolsBtn.addEventListener(
        'click',
        (e) => {
          e.preventDefault();
          e.stopImmediatePropagation();
          window.location.href = `${basePath}/en/`.replace(/\/+/g, '/');
        },
        { capture: true }
      );
    }
  }

  if (isCurrentPageDisabled()) {
    document.title = t('disabledTool.title') || 'Tool Unavailable';
    const main = document.querySelector('main') || document.body;
    const heading = t('disabledTool.heading') || 'This tool has been disabled';
    const message =
      t('disabledTool.message') ||
      'This tool is not available in your deployment. Contact your administrator for more information.';
    const backHome = t('disabledTool.backHome') || 'Back to Home';
    main.innerHTML = `
      <div class="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <i class="ph ph-prohibit text-6xl text-gray-500 mb-4"></i>
        <h1 class="text-2xl font-bold text-white mb-2">${escapeHtml(heading)}</h1>
        <p class="text-gray-400 mb-6">${escapeHtml(message)}</p>
        <a href="${escapeHtml(import.meta.env.BASE_URL)}" class="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition">${escapeHtml(backHome)}</a>
      </div>
    `;
    rewriteLinks();
    return;
  }

  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();

  // Hide shortcuts buttons on mobile devices (Android/iOS)
  // exclude iPad -> users can connect keyboard and use shortcuts
  const isMobile = /Android|iPhone|iPod/i.test(navigator.userAgent);
  const keyboardShortcutBtn = document.getElementById('shortcut');
  const shortcutSettingsBtn = document.getElementById('open-shortcuts-btn');

  if (isMobile) {
    if (keyboardShortcutBtn) keyboardShortcutBtn.style.display = 'none';
    if (shortcutSettingsBtn) shortcutSettingsBtn.style.display = 'none';
  } else {
    if (keyboardShortcutBtn) {
      keyboardShortcutBtn.textContent = navigator.userAgent
        .toUpperCase()
        .includes('MAC')
        ? '⌘ + K'
        : 'Ctrl + K';
    }
  }

  const categoryTranslationKeys: Record<string, string> = {
    'Popular Tools': 'tools:categories.popularTools',
    'Edit & Annotate': 'tools:categories.editAnnotate',
    'Convert to PDF': 'tools:categories.convertToPdf',
    'Convert from PDF': 'tools:categories.convertFromPdf',
    'Organize & Manage': 'tools:categories.organizeManage',
    'Optimize & Repair': 'tools:categories.optimizeRepair',
    'Secure PDF': 'tools:categories.securePdf',
  };

  const toolTranslationKeys: Record<string, string> = {
    'PDF Workflow Builder': 'tools:pdfWorkflow',
    'PDF Multi Tool': 'tools:pdfMultiTool',
    'Merge PDF': 'tools:mergePdf',
    'Split PDF': 'tools:splitPdf',
    'Compress PDF': 'tools:compressPdf',
    'PDF Editor': 'tools:pdfEditor',
    'JPG to PDF': 'tools:jpgToPdf',
    'Sign PDF': 'tools:signPdf',
    'Crop PDF': 'tools:cropPdf',
    'Extract Pages': 'tools:extractPages',
    'Duplicate & Organize': 'tools:duplicateOrganize',
    'Delete Pages': 'tools:deletePages',
    'Edit Bookmarks': 'tools:editBookmarks',
    'Table of Contents': 'tools:tableOfContents',
    'Page Numbers': 'tools:pageNumbers',
    'Add Page Labels': 'tools:addPageLabels',
    'Add Watermark': 'tools:addWatermark',
    'Header & Footer': 'tools:headerFooter',
    'Invert Colors': 'tools:invertColors',
    'Background Color': 'tools:backgroundColor',
    'Change Text Color': 'tools:changeTextColor',
    'Add Stamps': 'tools:addStamps',
    'Bates Numbering': 'tools:batesNumbering',
    'Remove Annotations': 'tools:removeAnnotations',
    'PDF Form Filler': 'tools:pdfFormFiller',
    'Create PDF Form': 'tools:createPdfForm',
    'Remove Blank Pages': 'tools:removeBlankPages',
    'Images to PDF': 'tools:imageToPdf',
    'PNG to PDF': 'tools:pngToPdf',
    'WebP to PDF': 'tools:webpToPdf',
    'SVG to PDF': 'tools:svgToPdf',
    'BMP to PDF': 'tools:bmpToPdf',
    'HEIC to PDF': 'tools:heicToPdf',
    'TIFF to PDF': 'tools:tiffToPdf',
    'Text to PDF': 'tools:textToPdf',
    'JSON to PDF': 'tools:jsonToPdf',
    'PDF to JPG': 'tools:pdfToJpg',
    'PDF to PNG': 'tools:pdfToPng',
    'PDF to WebP': 'tools:pdfToWebp',
    'PDF to BMP': 'tools:pdfToBmp',
    'PDF to TIFF': 'tools:pdfToTiff',
    'PDF to CBZ': 'tools:pdfToCbz',
    'PDF to Greyscale': 'tools:pdfToGreyscale',
    'PDF to JSON': 'tools:pdfToJson',
    'OCR PDF': 'tools:ocrPdf',
    'Alternate & Mix Pages': 'tools:alternateMix',
    'PDF Overlay': 'tools:pdfOverlay',
    'Organize & Duplicate': 'tools:duplicateOrganize',
    'Add Attachments': 'tools:addAttachments',
    'Extract Attachments': 'tools:extractAttachments',
    'Edit Attachments': 'tools:editAttachments',
    'Divide Pages': 'tools:dividePages',
    'Add Blank Page': 'tools:addBlankPage',
    'Reverse Pages': 'tools:reversePages',
    'Rotate PDF': 'tools:rotatePdf',
    'Rotate by Custom Degrees': 'tools:rotateCustom',
    'N-Up PDF': 'tools:nUpPdf',
    'Combine to Single Page': 'tools:combineToSinglePage',
    'View Metadata': 'tools:viewMetadata',
    'Edit Metadata': 'tools:editMetadata',
    'PDFs to ZIP': 'tools:pdfsToZip',
    'Compare PDFs': 'tools:comparePdfs',
    'Posterize PDF': 'tools:posterizePdf',
    'Fix Page Size': 'tools:fixPageSize',
    'Linearize PDF': 'tools:linearizePdf',
    'Page Dimensions': 'tools:pageDimensions',
    'Remove Restrictions': 'tools:removeRestrictions',
    'Repair PDF': 'tools:repairPdf',
    'Encrypt PDF': 'tools:encryptPdf',
    'Sanitize PDF': 'tools:sanitizePdf',
    'Decrypt PDF': 'tools:decryptPdf',
    'Flatten PDF': 'tools:flattenPdf',
    'Remove Metadata': 'tools:removeMetadata',
    'Change Permissions': 'tools:changePermissions',
    'Email to PDF': 'tools:emailToPdf',
    'Font to Outline': 'tools:fontToOutline',
    'Deskew PDF': 'tools:deskewPdf',
    'Digital Signature': 'tools:digitalSignPdf',
    'Validate Signature': 'tools:validateSignaturePdf',
    'Timestamp PDF': 'tools:timestampPdf',
    'Scanner Effect': 'tools:scannerEffect',
    'Adjust Colors': 'tools:adjustColors',
    'Markdown to PDF': 'tools:markdownToPdf',
    'PDF Booklet': 'tools:pdfBooklet',
    'Word to PDF': 'tools:wordToPdf',
    'Excel to PDF': 'tools:excelToPdf',
    'PowerPoint to PDF': 'tools:powerpointToPdf',
    'XPS to PDF': 'tools:xpsToPdf',
    'MOBI to PDF': 'tools:mobiToPdf',
    'EPUB to PDF': 'tools:epubToPdf',
    'FB2 to PDF': 'tools:fb2ToPdf',
    'CBZ to PDF': 'tools:cbzToPdf',
    'WPD to PDF': 'tools:wpdToPdf',
    'WPS to PDF': 'tools:wpsToPdf',
    'XML to PDF': 'tools:xmlToPdf',
    'Pages to PDF': 'tools:pagesToPdf',
    'ODG to PDF': 'tools:odgToPdf',
    'ODS to PDF': 'tools:odsToPdf',
    'ODP to PDF': 'tools:odpToPdf',
    'PUB to PDF': 'tools:pubToPdf',
    'VSD to PDF': 'tools:vsdToPdf',
    'PSD to PDF': 'tools:psdToPdf',
    'ODT to PDF': 'tools:odtToPdf',
    'CSV to PDF': 'tools:csvToPdf',
    'RTF to PDF': 'tools:rtfToPdf',
    'PDF to SVG': 'tools:pdfToSvg',
    'PDF to CSV': 'tools:pdfToCsv',
    'PDF to Excel': 'tools:pdfToExcel',
    'PDF to Text': 'tools:pdfToText',
    'Extract Tables': 'tools:extractTables',
    'PDF to Word': 'tools:pdfToWord',
    'Extract Images': 'tools:extractImages',
    'PDF to Markdown': 'tools:pdfToMarkdown',
    'Prepare PDF for AI': 'tools:preparePdfForAi',
    'PDF OCG': 'tools:pdfOcg',
    'PDF to PDF/A': 'tools:pdfToPdfa',
    'Rasterize PDF': 'tools:rasterizePdf',
  };

  // Build deduplicated map of enabled tools (used by both Quick Access bar & individual tool visit tracking)
  const toolById = new Map<
    string,
    { id: string; href: string; name: string; icon: string; subtitle?: string }
  >();
  categories.forEach((cat) => {
    cat.tools.forEach((tool) => {
      if (!isToolDisabled(tool.id) && !toolById.has(tool.id)) {
        toolById.set(tool.id, tool);
      }
    });
  });

  if (!dom.toolGrid) {
    const pageToolId = getToolIdFromPath();
    if (pageToolId && toolById.has(pageToolId)) {
      recordToolUsage(pageToolId);
    }
  }

  // Homepage-only tool grid rendering (not used on individual tool pages)
  if (dom.toolGrid) {
    dom.toolGrid.textContent = '';

    const quickAccessBar = document.getElementById('quick-access-bar');
    const currentLang = getLanguageFromUrl();
    const basePath = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');

    const tr = (key: string, zhFallback: string, enFallback: string) => {
      const val = t(key);
      if (!val || val === key) {
        return currentLang === 'zh' ? zhFallback : enFallback;
      }
      return val;
    };

    const getLocalizedToolTitle = (tool: { name: string }) => {
      const toolKey = toolTranslationKeys[tool.name];
      if (!toolKey) return tool.name;
      const key = `${toolKey}.name`;
      const val = t(key);
      return !val || val === key ? tool.name : val;
    };

    const getLocalizedToolHref = (tool: { id: string; href: string }) => {
      let clean = tool.href || `${tool.id}.html`;
      if (basePath && basePath !== '/' && clean.startsWith(basePath)) {
        clean = clean.slice(basePath.length);
      }
      clean = clean.replace(/^\/+(?:en|zh)\//, '').replace(/^\/+/, '');
      const prefix = currentLang === 'en' ? `${basePath}/en` : basePath;
      return `${prefix}/${clean}`.replace(/\/+/g, '/');
    };

    const updateFavoriteButtons = (toolId: string, fav: boolean) => {
      const label = fav
        ? tr('quickAccess.removeFavorite', '取消收藏', 'Remove bookmark')
        : tr('quickAccess.addFavorite', '收藏此工具', 'Bookmark tool');
      document
        .querySelectorAll<HTMLButtonElement>(`[data-fav-toggle="${toolId}"]`)
        .forEach((btn) => {
          btn.classList.toggle('is-favorite', fav);
          btn.setAttribute('aria-pressed', fav ? 'true' : 'false');
          btn.setAttribute('aria-label', label);
          btn.title = label;
          btn.innerHTML = fav ? STAR_SVG_FILLED : STAR_SVG_OUTLINE;
        });
    };

    const renderQuickAccessBar = () => {
      if (!quickAccessBar) return;
      const favIds = getFavorites().filter((id) => toolById.has(id));
      const recentIds = getRecentTools().filter((id) => toolById.has(id));

      quickAccessBar.textContent = '';
      if (favIds.length === 0 && recentIds.length === 0) {
        quickAccessBar.classList.add('hidden');
        return;
      }

      const buildGroup = (
        titleText: string,
        ids: string[],
        isFavGroup: boolean
      ) => {
        const group = document.createElement('div');
        group.className = 'quick-access__group';

        const head = document.createElement('div');
        head.className = 'quick-access__head';

        const h = document.createElement('h2');
        h.className = 'quick-access__title';
        h.textContent = titleText;
        head.appendChild(h);

        if (!isFavGroup) {
          const clearBtn = document.createElement('button');
          clearBtn.type = 'button';
          clearBtn.className = 'quick-access__clear';
          clearBtn.dataset.clearRecent = 'true';
          clearBtn.textContent = tr('quickAccess.clearRecent', '清空记录', 'Clear');
          head.appendChild(clearBtn);
        }

        const list = document.createElement('div');
        list.className = 'quick-access__list';

        ids.forEach((id) => {
          const tool = toolById.get(id);
          if (!tool) return;
          const a = document.createElement('a');
          a.className = 'quick-access__chip';
          a.href = getLocalizedToolHref(tool);
          a.dataset.toolId = tool.id;
          a.setAttribute('data-no-rewrite', 'true');

          if (isFavGroup) {
            const star = document.createElement('span');
            star.className = 'quick-access__chip-star';
            star.innerHTML = STAR_SVG_FILLED;
            a.appendChild(star);
          }

          const label = document.createElement('span');
          label.textContent = getLocalizedToolTitle(tool);
          a.appendChild(label);
          list.appendChild(a);
        });

        group.append(head, list);
        return group;
      };

      if (favIds.length > 0) {
        quickAccessBar.appendChild(
          buildGroup(
            tr('quickAccess.favorites', '我的收藏', 'Favorites'),
            favIds,
            true
          )
        );
      }
      if (recentIds.length > 0) {
        quickAccessBar.appendChild(
          buildGroup(
            tr('quickAccess.recent', '最近使用', 'Recently Used'),
            recentIds,
            false
          )
        );
      }
      const activeSearchBar = document.getElementById('search-bar');
      if (!(activeSearchBar instanceof HTMLInputElement && activeSearchBar.value.trim())) {
        quickAccessBar.classList.remove('hidden');
      }
    };

    renderQuickAccessBar();

    let collapsedCategories: string[] = [];
    try {
      const stored = localStorage.getItem('collapsedCategories');
      if (stored) collapsedCategories = JSON.parse(stored);
    } catch {
      localStorage.removeItem('collapsedCategories');
    }

    function saveCollapsedCategories() {
      localStorage.setItem(
        'collapsedCategories',
        JSON.stringify(collapsedCategories)
      );
    }

    const filteredCategories = categories
      .map((category) => ({
        ...category,
        tools: category.tools.filter((tool) => !isToolDisabled(tool.id)),
      }))
      .filter((category) => category.tools.length > 0);

    filteredCategories.forEach((category) => {
      const categoryGroup = document.createElement('div');
      categoryGroup.className = 'category-group col-span-full';

      const heading = document.createElement('h2');
      heading.className = 'category-heading';

      const header = document.createElement('button');
      header.className = 'category-header';
      header.type = 'button';

      const title = document.createElement('span');
      const categoryKey = categoryTranslationKeys[category.name];
      title.textContent = categoryKey ? t(categoryKey) : category.name;

      const chevron = document.createElement('i');
      chevron.setAttribute('data-lucide', 'chevron-down');
      chevron.className =
        'category-chevron w-4 h-4 text-gray-400 transition-transform duration-200';

      header.append(title, chevron);
      heading.appendChild(header);

      const toolsContainer = document.createElement('div');
      toolsContainer.className =
        'category-tools grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 md:gap-4';

      const isCollapsed = collapsedCategories.includes(category.name);
      if (isCollapsed) {
        categoryGroup.classList.add('collapsed');
        toolsContainer.style.maxHeight = '0px';
      }

      toolsContainer.addEventListener('transitionend', (e) => {
        if ((e as TransitionEvent).propertyName !== 'max-height') return;
        if (!categoryGroup.classList.contains('collapsed')) {
          toolsContainer.style.maxHeight = 'none';
          toolsContainer.style.overflow = 'visible';
        }
      });

      header.addEventListener('click', () => {
        const collapsed = categoryGroup.classList.toggle('collapsed');
        if (collapsed) {
          toolsContainer.style.maxHeight = toolsContainer.scrollHeight + 'px';
          toolsContainer.style.overflow = 'hidden';
          requestAnimationFrame(() => {
            toolsContainer.style.maxHeight = '0px';
          });
          if (!collapsedCategories.includes(category.name)) {
            collapsedCategories.push(category.name);
          }
        } else {
          toolsContainer.style.overflow = 'hidden';
          toolsContainer.style.maxHeight = toolsContainer.scrollHeight + 'px';
          collapsedCategories = collapsedCategories.filter(
            (n) => n !== category.name
          );
        }
        saveCollapsedCategories();
      });

      category.tools.forEach((tool) => {
        let toolCard: HTMLDivElement | HTMLAnchorElement;

        if (tool.href) {
          toolCard = document.createElement('a');
          toolCard.href = getLocalizedToolHref(tool);
          toolCard.setAttribute('data-no-rewrite', 'true');
          toolCard.className =
            'tool-card block cursor-pointer no-underline';
          toolCard.dataset.toolId = tool.id;
        } else {
          toolCard = document.createElement('div');
          toolCard.className =
            'tool-card cursor-pointer';
          toolCard.dataset.toolId = getToolId(tool);
        }

        const fav = isFavorite(tool.id);
        const favBtn = document.createElement('button');
        favBtn.type = 'button';
        favBtn.className = fav ? 'tool-card__fav is-favorite' : 'tool-card__fav';
        favBtn.dataset.favToggle = tool.id;
        favBtn.setAttribute('aria-pressed', fav ? 'true' : 'false');
        const favLabel = fav
          ? tr('quickAccess.removeFavorite', '取消收藏', 'Remove bookmark')
          : tr('quickAccess.addFavorite', '收藏此工具', 'Bookmark tool');
        favBtn.setAttribute('aria-label', favLabel);
        favBtn.title = favLabel;
        favBtn.innerHTML = fav ? STAR_SVG_FILLED : STAR_SVG_OUTLINE;
        toolCard.appendChild(favBtn);

        const iconWrap = document.createElement('span');
        iconWrap.className = 'tool-card__icon';
        iconWrap.setAttribute('aria-hidden', 'true');

        const icon = document.createElement('i');
        icon.className = 'w-5 h-5 text-gray-200';

        if (tool.icon.startsWith('ph-')) {
          icon.className = `ph ${tool.icon} text-xl text-gray-200`;
        } else {
          icon.setAttribute('data-lucide', tool.icon);
        }
        iconWrap.appendChild(icon);

        const toolName = document.createElement('h3');
        toolName.className = 'tool-card__title';
        const toolKey = toolTranslationKeys[tool.name];
        toolName.textContent = toolKey ? t(`${toolKey}.name`) : tool.name;

        toolCard.append(iconWrap, toolName);

        if (tool.subtitle) {
          const toolSubtitle = document.createElement('p');
          toolSubtitle.className = 'tool-card__desc';
          toolSubtitle.textContent = toolKey
            ? t(`${toolKey}.subtitle`)
            : tool.subtitle;
          toolCard.appendChild(toolSubtitle);
        }

        toolsContainer.appendChild(toolCard);
      });

      categoryGroup.append(heading, toolsContainer);
      dom.toolGrid.appendChild(categoryGroup);

      if (!isCollapsed) {
        toolsContainer.style.maxHeight = 'none';
        toolsContainer.style.overflow = 'visible';
      }
    });

    const searchBar = document.getElementById('search-bar');
    const categoryGroups = dom.toolGrid.querySelectorAll('.category-group');

    const searchResultsContainer = document.createElement('div');
    searchResultsContainer.id = 'search-results';
    searchResultsContainer.className =
      'hidden grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-6 col-span-full';
    dom.toolGrid.insertBefore(searchResultsContainer, dom.toolGrid.firstChild);

    searchBar.addEventListener('input', () => {
      // @ts-expect-error TS(2339) FIXME: Property 'value' does not exist on type 'HTMLEleme... Remove this comment to see the full error message
      const searchTerm = searchBar.value.toLowerCase().trim();

      if (!searchTerm) {
        searchResultsContainer.classList.add('hidden');
        searchResultsContainer.innerHTML = '';
        renderQuickAccessBar();
        categoryGroups.forEach((group) => {
          (group as HTMLElement).style.display = '';
          const toolCards = group.querySelectorAll('.tool-card');
          toolCards.forEach((card) => {
            (card as HTMLElement).style.display = '';
          });
        });
        return;
      }

      if (quickAccessBar) {
        quickAccessBar.classList.add('hidden');
      }

      categoryGroups.forEach((group) => {
        (group as HTMLElement).style.display = 'none';
      });

      searchResultsContainer.innerHTML = '';
      searchResultsContainer.classList.remove('hidden');

      const seenToolIds = new Set<string>();
      const allTools: HTMLElement[] = [];

      categoryGroups.forEach((group) => {
        const toolCards = Array.from(group.querySelectorAll('.tool-card'));

        toolCards.forEach((card) => {
          const toolName = (
            card.querySelector('h3')?.textContent || ''
          ).toLowerCase();
          const toolSubtitle = (
            card.querySelector('p')?.textContent || ''
          ).toLowerCase();
          const toolHref =
            (card as HTMLAnchorElement).href ||
            (card as HTMLElement).dataset.toolId ||
            '';

          const toolId =
            toolHref.split('/').pop()?.replace('.html', '') || toolName;

          const isMatch =
            toolName.includes(searchTerm) || toolSubtitle.includes(searchTerm);
          const isDuplicate = seenToolIds.has(toolId);

          if (isMatch && !isDuplicate) {
            seenToolIds.add(toolId);
            allTools.push(card.cloneNode(true) as HTMLElement);
          }
        });
      });

      allTools.forEach((tool) => {
        searchResultsContainer.appendChild(tool);
      });
    });

    window.addEventListener('keydown', function (e) {
      const key = e.key.toLowerCase();
      const isMac = navigator.userAgent.toUpperCase().includes('MAC');
      const isCtrlK = e.ctrlKey && key === 'k';
      const isCmdK = isMac && e.metaKey && key === 'k';

      if (isCtrlK || isCmdK) {
        e.preventDefault();
        searchBar.focus();
      }
    });

    const handleGridInteraction = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const favBtn = target.closest<HTMLButtonElement>('[data-fav-toggle]');
      if (favBtn) {
        e.preventDefault();
        e.stopPropagation();
        const tid = favBtn.dataset.favToggle;
        if (tid) {
          const nowFav = toggleFavorite(tid);
          updateFavoriteButtons(tid, nowFav);
          renderQuickAccessBar();
        }
        return;
      }

      const card = target.closest<HTMLElement>('[data-tool-id]');
      if (card && card.dataset.toolId) {
        recordToolUsage(card.dataset.toolId);
      }
    };

    dom.toolGrid.addEventListener('click', handleGridInteraction);
    dom.toolGrid.addEventListener('auxclick', (e) => {
      const target = e.target as HTMLElement | null;
      const card = target?.closest<HTMLElement>('[data-tool-id]');
      if (card?.dataset.toolId) recordToolUsage(card.dataset.toolId);
    });

    if (quickAccessBar) {
      quickAccessBar.addEventListener('click', (e) => {
        const target = e.target as HTMLElement | null;
        if (!target) return;
        if (target.closest('[data-clear-recent]')) {
          clearRecentTools();
          renderQuickAccessBar();
          return;
        }
        const chip = target.closest<HTMLElement>('[data-tool-id]');
        if (chip?.dataset.toolId) {
          recordToolUsage(chip.dataset.toolId);
        }
      });
    }
  }

  if (dom.backToGridBtn) {
    dom.backToGridBtn.addEventListener('click', () => switchView('grid'));
  }

  if (dom.alertOkBtn) {
    dom.alertOkBtn.addEventListener('click', hideAlert);
  }

  createIcons({ icons });

  // Initialize Shortcuts System
  ShortcutsManager.init();

  // Tab switching for settings modal
  const shortcutsTabBtn = document.getElementById('shortcuts-tab-btn');
  const preferencesTabBtn = document.getElementById('preferences-tab-btn');
  const shortcutsTabContent = document.getElementById('shortcuts-tab-content');
  const preferencesTabContent = document.getElementById(
    'preferences-tab-content'
  );
  const shortcutsTabFooter = document.getElementById('shortcuts-tab-footer');
  const preferencesTabFooter = document.getElementById(
    'preferences-tab-footer'
  );
  const resetShortcutsBtn = document.getElementById('reset-shortcuts-btn');

  if (shortcutsTabBtn && preferencesTabBtn) {
    shortcutsTabBtn.addEventListener('click', () => {
      shortcutsTabBtn.classList.add('bg-indigo-600', 'text-white');
      shortcutsTabBtn.classList.remove('text-gray-300');
      preferencesTabBtn.classList.remove('bg-indigo-600', 'text-white');
      preferencesTabBtn.classList.add('text-gray-300');
      shortcutsTabContent?.classList.remove('hidden');
      preferencesTabContent?.classList.add('hidden');
      shortcutsTabFooter?.classList.remove('hidden');
      preferencesTabFooter?.classList.add('hidden');
      resetShortcutsBtn?.classList.remove('hidden');
    });

    preferencesTabBtn.addEventListener('click', () => {
      preferencesTabBtn.classList.add('bg-indigo-600', 'text-white');
      preferencesTabBtn.classList.remove('text-gray-300');
      shortcutsTabBtn.classList.remove('bg-indigo-600', 'text-white');
      shortcutsTabBtn.classList.add('text-gray-300');
      preferencesTabContent?.classList.remove('hidden');
      shortcutsTabContent?.classList.add('hidden');
      preferencesTabFooter?.classList.remove('hidden');
      shortcutsTabFooter?.classList.add('hidden');
      resetShortcutsBtn?.classList.add('hidden');
    });
  }

  // Full-width toggle functionality
  const fullWidthToggle = document.getElementById(
    'full-width-toggle'
  ) as HTMLInputElement;
  const toolInterface = document.getElementById('tool-interface');

  const savedFullWidth = localStorage.getItem('fullWidthMode') !== 'false';
  if (fullWidthToggle) {
    fullWidthToggle.checked = savedFullWidth;
    applyFullWidthMode(savedFullWidth);
  }

  function applyFullWidthMode(enabled: boolean) {
    if (toolInterface) {
      if (enabled) {
        toolInterface.classList.remove('max-w-4xl');
      } else {
        toolInterface.classList.add('max-w-4xl');
      }
    }

    // Apply to all page uploaders
    const pageUploaders = document.querySelectorAll('#tool-uploader');
    pageUploaders.forEach((uploader) => {
      if (enabled) {
        uploader.classList.remove('max-w-2xl', 'max-w-5xl');
      } else {
        // Restore original max-width (most are max-w-2xl, add-stamps is max-w-5xl)
        if (
          !uploader.classList.contains('max-w-2xl') &&
          !uploader.classList.contains('max-w-5xl')
        ) {
          uploader.classList.add('max-w-2xl');
        }
      }
    });
  }

  if (fullWidthToggle) {
    fullWidthToggle.addEventListener('change', (e) => {
      const enabled = (e.target as HTMLInputElement).checked;
      localStorage.setItem('fullWidthMode', enabled.toString());
      applyFullWidthMode(enabled);
    });
  }

  const compactModeToggle = document.getElementById(
    'compact-mode-toggle'
  ) as HTMLInputElement;

  const savedCompactMode = localStorage.getItem('compactMode') === 'true';
  if (compactModeToggle) {
    compactModeToggle.checked = savedCompactMode;
  }
  applyCompactMode(savedCompactMode);

  function applyCompactMode(enabled: boolean) {
    if (dom.toolGrid) {
      dom.toolGrid.classList.toggle('compact-mode', enabled);
      dom.toolGrid
        .querySelectorAll('.category-group:not(.collapsed) .category-tools')
        .forEach((container) => {
          (container as HTMLElement).style.maxHeight = 'none';
        });
    }
  }

  if (compactModeToggle) {
    compactModeToggle.addEventListener('change', (e) => {
      const enabled = (e.target as HTMLInputElement).checked;
      localStorage.setItem('compactMode', enabled.toString());
      applyCompactMode(enabled);
    });
  }

  // Shortcuts UI Handlers
  if (dom.openShortcutsBtn) {
    dom.openShortcutsBtn.addEventListener('click', () => {
      renderShortcutsList();
      dom.shortcutsModal.classList.remove('hidden');
    });
  }

  if (dom.closeShortcutsModalBtn) {
    dom.closeShortcutsModalBtn.addEventListener('click', () => {
      dom.shortcutsModal.classList.add('hidden');
    });
  }

  // Close modal on outside click
  if (dom.shortcutsModal) {
    dom.shortcutsModal.addEventListener('click', (e) => {
      if (e.target === dom.shortcutsModal) {
        dom.shortcutsModal.classList.add('hidden');
      }
    });
  }

  if (dom.resetShortcutsBtn) {
    dom.resetShortcutsBtn.addEventListener('click', async () => {
      const confirmed = await showWarningModal(
        t('settings.warnings.resetTitle'),
        t('settings.warnings.resetMessage'),
        true
      );

      if (confirmed) {
        ShortcutsManager.reset();
        renderShortcutsList();
      }
    });
  }

  if (dom.exportShortcutsBtn) {
    dom.exportShortcutsBtn.addEventListener('click', () => {
      ShortcutsManager.exportSettings();
    });
  }

  if (dom.importShortcutsBtn) {
    dom.importShortcutsBtn.addEventListener('click', () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json';
      input.onchange = (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = async (e) => {
            const content = e.target?.result as string;
            if (ShortcutsManager.importSettings(content)) {
              renderShortcutsList();
              await showWarningModal(
                t('settings.warnings.importSuccessTitle'),
                t('settings.warnings.importSuccessMessage'),
                false
              );
            } else {
              await showWarningModal(
                t('settings.warnings.importFailTitle'),
                t('settings.warnings.importFailMessage'),
                false
              );
            }
          };
          reader.readAsText(file);
        }
      };
      input.click();
    });
  }

  if (dom.shortcutSearch) {
    dom.shortcutSearch.addEventListener('input', (e) => {
      const term = (e.target as HTMLInputElement).value.toLowerCase();
      const sections = dom.shortcutsList.querySelectorAll('.category-section');

      sections.forEach((section) => {
        const items = section.querySelectorAll('.shortcut-item');
        let visibleCount = 0;

        items.forEach((item) => {
          const text = item.textContent?.toLowerCase() || '';
          if (text.includes(term)) {
            item.classList.remove('hidden');
            visibleCount++;
          } else {
            item.classList.add('hidden');
          }
        });

        if (visibleCount === 0) {
          section.classList.add('hidden');
        } else {
          section.classList.remove('hidden');
        }
      });
    });
  }

  // Reserved shortcuts that commonly conflict with browser/OS functions
  const RESERVED_SHORTCUTS: Record<string, { mac?: string; windows?: string }> =
    {
      'mod+w': { mac: 'Closes tab', windows: 'Closes tab' },
      'mod+t': { mac: 'Opens new tab', windows: 'Opens new tab' },
      'mod+n': { mac: 'Opens new window', windows: 'Opens new window' },
      'mod+shift+n': {
        mac: 'Opens incognito window',
        windows: 'Opens incognito window',
      },
      'mod+q': { mac: 'Quits application (cannot be overridden)' },
      'mod+m': { mac: 'Minimizes window' },
      'mod+h': { mac: 'Hides window' },
      'mod+r': { mac: 'Reloads page', windows: 'Reloads page' },
      'mod+shift+r': { mac: 'Hard reloads page', windows: 'Hard reloads page' },
      'mod+l': { mac: 'Focuses address bar', windows: 'Focuses address bar' },
      'mod+d': { mac: 'Bookmarks page', windows: 'Bookmarks page' },
      'mod+shift+t': {
        mac: 'Reopens closed tab',
        windows: 'Reopens closed tab',
      },
      'mod+shift+w': { mac: 'Closes window', windows: 'Closes window' },
      'mod+tab': { mac: 'Switches tabs', windows: 'Switches apps' },
      'alt+f4': { windows: 'Closes window' },
      'ctrl+tab': { mac: 'Switches tabs', windows: 'Switches tabs' },
    };

  function getReservedShortcutWarning(
    combo: string,
    isMac: boolean
  ): string | null {
    const reserved = RESERVED_SHORTCUTS[combo];
    if (!reserved) return null;

    const description = isMac ? reserved.mac : reserved.windows;
    if (!description) return null;

    return description;
  }

  function showWarningModal(
    title: string,
    message: string,
    confirmMode: boolean = true
  ): Promise<boolean> {
    return new Promise((resolve) => {
      if (
        !dom.warningModal ||
        !dom.warningTitle ||
        !dom.warningMessage ||
        !dom.warningCancelBtn ||
        !dom.warningConfirmBtn
      ) {
        resolve(confirmMode ? confirm(message) : (alert(message), true));
        return;
      }

      dom.warningTitle.textContent = title;
      dom.warningMessage.innerHTML = message;
      dom.warningModal.classList.remove('hidden');
      dom.warningModal.classList.add('flex');

      if (confirmMode) {
        dom.warningCancelBtn.style.display = '';
        dom.warningConfirmBtn.textContent = t('warning.proceed') || 'Proceed';
      } else {
        dom.warningCancelBtn.style.display = 'none';
        dom.warningConfirmBtn.textContent = t('common.ok') || 'OK';
      }

      const handleConfirm = () => {
        cleanup();
        resolve(true);
      };

      const handleCancel = () => {
        cleanup();
        resolve(false);
      };

      const handleBackdrop = (e: MouseEvent) => {
        if (e.target === dom.warningModal) {
          if (confirmMode) {
            handleCancel();
          } else {
            handleConfirm();
          }
        }
      };

      const cleanup = () => {
        dom.warningModal?.classList.add('hidden');
        dom.warningModal?.classList.remove('flex');
        dom.warningConfirmBtn?.removeEventListener('click', handleConfirm);
        dom.warningCancelBtn?.removeEventListener('click', handleCancel);
        dom.warningModal?.removeEventListener('click', handleBackdrop);
      };

      dom.warningConfirmBtn.addEventListener('click', handleConfirm);
      dom.warningCancelBtn.addEventListener('click', handleCancel);
      dom.warningModal.addEventListener('click', handleBackdrop);
    });
  }

  function getToolId(tool: { id?: string; href?: string }): string {
    if (tool.id) return tool.id;
    if (tool.href) {
      const match = tool.href.match(/\/([^/]+)\.html$/);
      return match ? match[1] : tool.href;
    }
    return 'unknown';
  }

  function renderShortcutsList() {
    if (!dom.shortcutsList) return;
    dom.shortcutsList.innerHTML = '';

    const allShortcuts = ShortcutsManager.getAllShortcuts();
    const isMac = navigator.userAgent.toUpperCase().includes('MAC');
    const shortcutCategories = categories
      .map((category) => ({
        ...category,
        tools: category.tools.filter((tool) => !isToolDisabled(tool.id)),
      }))
      .filter((category) => category.tools.length > 0);
    const allTools = shortcutCategories.flatMap((c) => c.tools);

    shortcutCategories.forEach((category) => {
      const section = document.createElement('div');
      section.className = 'category-section mb-6 last:mb-0';

      const header = document.createElement('h3');
      header.className =
        'text-gray-400 text-xs font-bold uppercase tracking-wider mb-3 pl-1';
      const categoryKey = categoryTranslationKeys[category.name];
      header.textContent = categoryKey ? t(categoryKey) : category.name;
      section.appendChild(header);

      const itemsContainer = document.createElement('div');
      itemsContainer.className = 'space-y-2';
      section.appendChild(itemsContainer);

      let hasTools = false;

      category.tools.forEach((tool) => {
        hasTools = true;
        const toolId = getToolId(tool);
        const currentShortcut = allShortcuts.get(toolId) || '';

        const item = document.createElement('div');
        item.className =
          'shortcut-item flex items-center justify-between p-3 bg-gray-900 rounded-lg border border-gray-700 hover:border-gray-600 transition-colors';

        const left = document.createElement('div');
        left.className = 'flex items-center gap-3';

        const icon = document.createElement('i');
        if (tool.icon.startsWith('ph-')) {
          icon.className = `ph ${tool.icon} w-5 h-5 text-indigo-400`;
        } else {
          icon.className = 'w-5 h-5 text-indigo-400';
          icon.setAttribute('data-lucide', tool.icon);
        }

        const name = document.createElement('span');
        name.className = 'text-gray-200 font-medium';
        const toolKey = toolTranslationKeys[tool.name];
        name.textContent = toolKey ? t(`${toolKey}.name`) : tool.name;

        left.append(icon, name);

        const right = document.createElement('div');
        right.className = 'relative';

        const input = document.createElement('input');
        input.type = 'text';
        input.className =
          'shortcut-input w-32 bg-gray-800 border border-gray-600 text-white text-center text-sm rounded px-2 py-1 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all';
        input.placeholder = t('settings.clickToSet');
        input.value = formatShortcutDisplay(currentShortcut, isMac);
        input.readOnly = true;

        const clearBtn = document.createElement('button');
        clearBtn.className =
          'absolute -right-2 -top-2 bg-gray-700 hover:bg-red-600 text-white rounded-full p-0.5 hidden group-hover:block shadow-sm';
        clearBtn.innerHTML = '<i data-lucide="x" class="w-3 h-3"></i>';
        if (currentShortcut) {
          right.classList.add('group');
        }

        clearBtn.onclick = (e) => {
          e.stopPropagation();
          ShortcutsManager.setShortcut(toolId, '');
          renderShortcutsList();
        };

        input.onkeydown = async (e) => {
          e.preventDefault();
          e.stopPropagation();

          if (e.key === 'Backspace' || e.key === 'Delete') {
            ShortcutsManager.setShortcut(toolId, '');
            renderShortcutsList();
            return;
          }

          const keys: string[] = [];
          // On Mac: metaKey = Command, ctrlKey = Control
          // On Windows/Linux: metaKey is rare, ctrlKey = Ctrl
          if (isMac) {
            if (e.metaKey) keys.push('mod'); // Command on Mac
            if (e.ctrlKey) keys.push('ctrl'); // Control on Mac (separate from Command)
          } else {
            if (e.ctrlKey || e.metaKey) keys.push('mod'); // Ctrl on Windows/Linux
          }
          if (e.altKey) keys.push('alt');
          if (e.shiftKey) keys.push('shift');

          let key = e.key.toLowerCase();

          if (e.altKey && e.code) {
            if (e.code.startsWith('Key')) {
              key = e.code.slice(3).toLowerCase();
            } else if (e.code.startsWith('Digit')) {
              key = e.code.slice(5);
            }
          }

          const isModifier = ['control', 'shift', 'alt', 'meta'].includes(key);
          const isDeadKey = key === 'dead' || key.startsWith('dead');

          // Ignore dead keys (used for accented characters on Mac with Option key)
          if (isDeadKey) {
            input.value = formatShortcutDisplay(
              ShortcutsManager.getShortcut(toolId) || '',
              isMac
            );
            return;
          }

          if (!isModifier) {
            keys.push(key);
          }

          const combo = keys.join('+');

          input.value = formatShortcutDisplay(combo, isMac);

          if (!isModifier) {
            const existingToolId = ShortcutsManager.findToolByShortcut(combo);

            if (existingToolId && existingToolId !== toolId) {
              const existingTool = allTools.find(
                (t) => getToolId(t) === existingToolId
              );
              const existingToolName = existingTool?.name || existingToolId;
              const displayCombo = formatShortcutDisplay(combo, isMac);

              const existingToolKey = existingTool
                ? toolTranslationKeys[existingTool.name]
                : null;
              const translatedToolName = existingToolKey
                ? t(`${existingToolKey}.name`)
                : existingToolName;

              await showWarningModal(
                t('settings.warnings.alreadyInUse'),
                `<strong>${escapeHtml(displayCombo)}</strong> ${t('settings.warnings.assignedTo')}<br><br>` +
                  `<em>"${escapeHtml(translatedToolName)}"</em><br><br>` +
                  t('settings.warnings.chooseDifferent'),
                false
              );

              input.value = formatShortcutDisplay(
                ShortcutsManager.getShortcut(toolId) || '',
                isMac
              );
              input.classList.remove('border-indigo-500', 'text-indigo-400');
              input.blur();
              return;
            }

            const reservedWarning = getReservedShortcutWarning(combo, isMac);
            if (reservedWarning) {
              const displayCombo = formatShortcutDisplay(combo, isMac);
              const shouldProceed = await showWarningModal(
                t('settings.warnings.reserved'),
                `<strong>${escapeHtml(displayCombo)}</strong> ${t('settings.warnings.commonlyUsed')}<br><br>` +
                  `"<em>${escapeHtml(reservedWarning)}</em>"<br><br>` +
                  `${t('settings.warnings.unreliable')}<br><br>` +
                  t('settings.warnings.useAnyway')
              );

              if (!shouldProceed) {
                // Revert display
                input.value = formatShortcutDisplay(
                  ShortcutsManager.getShortcut(toolId) || '',
                  isMac
                );
                input.classList.remove('border-indigo-500', 'text-indigo-400');
                input.blur();
                return;
              }
            }

            ShortcutsManager.setShortcut(toolId, combo);
            // Re-render to update all inputs (show conflicts in real-time)
            renderShortcutsList();
          }
        };

        input.onfocus = () => {
          input.value = t('settings.pressKeys');
          input.classList.add('border-indigo-500', 'text-indigo-400');
        };

        input.onblur = () => {
          input.value = formatShortcutDisplay(
            ShortcutsManager.getShortcut(toolId) || '',
            isMac
          );
          input.classList.remove('border-indigo-500', 'text-indigo-400');
        };

        right.append(input);
        if (currentShortcut) right.append(clearBtn);

        item.append(left, right);
        itemsContainer.appendChild(item);
      });

      if (hasTools) {
        dom.shortcutsList.appendChild(section);
      }
    });

    createIcons({ icons });
  }

  const scrollToTopBtn = document.getElementById('scroll-to-top-btn');

  if (scrollToTopBtn) {
    let lastScrollY = window.scrollY;

    window.addEventListener(
      'scroll',
      () => {
        const currentScrollY = window.scrollY;

        if (currentScrollY < lastScrollY && currentScrollY > 300) {
          scrollToTopBtn.classList.add('visible');
        } else {
          scrollToTopBtn.classList.remove('visible');
        }

        lastScrollY = currentScrollY;
      },
      { passive: true }
    );

    scrollToTopBtn.addEventListener('click', () => {
      window.scrollTo({
        top: 0,
        behavior: 'instant',
      });
    });
  }

  // Rewrite links after all dynamic content is fully loaded
  rewriteLinks();
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
