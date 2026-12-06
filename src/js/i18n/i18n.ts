import i18next from 'i18next';
import HttpBackend from 'i18next-http-backend';

// Chinese (zh) is the canonical default language at root `/s/eyupdf/`.
// English (en) is served under `/s/eyupdf/en/`.
export const DEFAULT_LANGUAGE = 'zh' as const;
export const supportedLanguages = ['zh', 'en'] as const;
export type SupportedLanguage = (typeof supportedLanguages)[number];

export const MANUAL_LANG_STORAGE_KEY = 'eyupdf_lang_manual';

export const languageNames: Record<SupportedLanguage, string> = {
  zh: '中文',
  en: 'English',
};

const LANG_PREFIX_RE = /^\/(en|zh)(?:\/|$)/;
const LANG_STRIP_RE = /^\/(en|zh)(\/.*)?$/;

function getRelativePathname(): { basePath: string; path: string } {
  const basePath = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  let path = window.location.pathname || '/';

  if (basePath && basePath !== '/' && path.startsWith(basePath)) {
    path = path.slice(basePath.length) || '/';
  }

  if (!path.startsWith('/')) {
    path = '/' + path;
  }

  return { basePath, path };
}

export const getExplicitUrlLanguage = (): SupportedLanguage | null => {
  const { path } = getRelativePathname();
  const langMatch = path.match(LANG_PREFIX_RE);
  if (
    langMatch &&
    supportedLanguages.includes(langMatch[1] as SupportedLanguage)
  ) {
    return langMatch[1] as SupportedLanguage;
  }
  return null;
};

/**
 * Normalizes legacy `/zh/...` URLs back to canonical Chinese root `/...`
 * and honors explicit `?lang=en|zh` query switches.
 * Root `/s/eyupdf/...` is always Chinese by default with zero redirect delay.
 */
export const maybeRedirectChineseBrowser = (): boolean => {
  if (typeof window === 'undefined') {
    return false;
  }

  const { basePath, path } = getRelativePathname();
  const buildTarget = (lang: SupportedLanguage, cleanRelPath: string) => {
    const normalizedRel = cleanRelPath.startsWith('/')
      ? cleanRelPath
      : `/${cleanRelPath}`;
    const rel = lang === 'en' ? `/en${normalizedRel}` : normalizedRel;
    return (
      basePath && basePath !== '/' ? `${basePath}${rel}` : rel
    ).replace(/\/+/g, '/');
  };

  try {
    const params = new URLSearchParams(window.location.search || '');
    const forced = params.get('lang');
    if (forced === 'en' || forced === 'zh') {
      localStorage.setItem(MANUAL_LANG_STORAGE_KEY, forced);
      localStorage.setItem('i18nextLng', forced);
      const stripped = path.replace(LANG_STRIP_RE, (_, _l, rest) => rest || '/');
      params.delete('lang');
      const qs = params.toString();
      const targetUrl =
        buildTarget(forced, stripped) +
        (qs ? `?${qs}` : '') +
        (window.location.hash || '');
      const currentFull =
        window.location.pathname +
        (window.location.search || '') +
        (window.location.hash || '');
      if (targetUrl !== currentFull) {
        window.location.replace(targetUrl);
        return true;
      }
      return false;
    }
  } catch {
    // ignore
  }

  // Redirect legacy `/zh/...` paths to canonical Chinese root `/...`
  if (/^\/zh(?:\/|$)/.test(path)) {
    const stripped = path.replace(/^\/zh(?=\/|$)/, '') || '/';
    const targetUrl =
      buildTarget('zh', stripped) +
      (window.location.search || '') +
      (window.location.hash || '');
    window.location.replace(targetUrl);
    return true;
  }

  return false;
};

export const getLanguageFromUrl = (): SupportedLanguage => {
  const urlLang = getExplicitUrlLanguage();
  if (urlLang) {
    return urlLang;
  }

  const envLang = import.meta.env?.VITE_DEFAULT_LANGUAGE;
  if (envLang && supportedLanguages.includes(envLang as SupportedLanguage)) {
    return envLang as SupportedLanguage;
  }

  return DEFAULT_LANGUAGE;
};

let initialized = false;

export const initI18n = async (): Promise<typeof i18next> => {
  if (initialized) return i18next;

  const currentLang = getLanguageFromUrl();

  try {
    localStorage.setItem('i18nextLng', currentLang);
  } catch {
    // ignore
  }

  await i18next.use(HttpBackend).init({
    lng: currentLang,
    fallbackLng: currentLang === 'zh' ? ['zh', 'en'] : ['en', 'zh'],
    supportedLngs: supportedLanguages as unknown as string[],
    ns: ['common', 'tools'],
    defaultNS: 'common',
    preload: [currentLang],
    backend: {
      loadPath: `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}locales/{{lng}}/{{ns}}.json`,
    },
    interpolation: {
      escapeValue: false,
    },
    showSupportNotice: false,
  });

  initialized = true;
  return i18next;
};

export const t = (key: string, options?: Record<string, unknown>): string => {
  return i18next.t(key, options);
};

export const changeLanguage = (lang: SupportedLanguage): void => {
  if (!supportedLanguages.includes(lang)) return;
  try {
    localStorage.setItem(MANUAL_LANG_STORAGE_KEY, lang);
    localStorage.setItem('i18nextLng', lang);
  } catch {
    // ignore
  }

  const { basePath, path: relativePath } = getRelativePathname();

  let pagePathWithoutLang = relativePath;
  const langPrefixMatch = relativePath.match(LANG_STRIP_RE);
  if (langPrefixMatch) {
    pagePathWithoutLang = langPrefixMatch[2] || '/';
  }

  if (!pagePathWithoutLang.startsWith('/')) {
    pagePathWithoutLang = '/' + pagePathWithoutLang;
  }

  const newRelativePath =
    lang === DEFAULT_LANGUAGE
      ? pagePathWithoutLang
      : `/${lang}${pagePathWithoutLang}`;

  const newPath = (
    basePath && basePath !== '/' ? basePath + newRelativePath : newRelativePath
  ).replace(/\/+/g, '/');

  const newUrl = newPath + window.location.search + window.location.hash;
  window.location.href = newUrl;
};

// Apply translations to all elements with data-i18n attributes
export const applyTranslations = (): void => {
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    const key = element.getAttribute('data-i18n');
    if (key) {
      const translation = t(key);
      if (translation && translation !== key) {
        element.textContent = translation;
      }
    }
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
    const key = element.getAttribute('data-i18n-placeholder');
    if (
      key &&
      (element instanceof HTMLInputElement ||
        element instanceof HTMLTextAreaElement)
    ) {
      const translation = t(key);
      if (translation && translation !== key) {
        element.placeholder = translation;
      }
    }
  });

  document.querySelectorAll('[data-i18n-title]').forEach((element) => {
    const key = element.getAttribute('data-i18n-title');
    if (key) {
      const translation = t(key);
      if (translation && translation !== key) {
        (element as HTMLElement).title = translation;
      }
    }
  });

  document.documentElement.lang = i18next.language === 'en' ? 'en' : 'zh-CN';
  document.documentElement.dir = 'ltr';
};

export const rewriteLinks = (): void => {
  const currentLang = getLanguageFromUrl();
  // Root URLs are already canonical Chinese; only prefix when browsing in English.
  if (currentLang === DEFAULT_LANGUAGE) return;

  const basePath = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  const links = document.querySelectorAll('a[href]');

  links.forEach((link) => {
    if (link.hasAttribute('data-no-rewrite')) return;
    const href = link.getAttribute('href');
    if (!href) return;

    if (
      href.startsWith('http') ||
      href.startsWith('//') ||
      href.startsWith('mailto:') ||
      href.startsWith('tel:') ||
      href.startsWith('#') ||
      href.startsWith('javascript:') ||
      href.startsWith('data:') ||
      href.startsWith('vbscript:')
    ) {
      return;
    }

    if (href.includes('/assets/')) {
      return;
    }

    const langPrefixRegex = new RegExp(
      `^(${basePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})?/?(en|zh)(/|$)`
    );
    if (langPrefixRegex.test(href)) {
      return;
    }

    let newHref: string;
    if (basePath && basePath !== '/' && href.startsWith(basePath)) {
      const pathAfterBase = href.slice(basePath.length);
      newHref = `${basePath}/${currentLang}${pathAfterBase}`;
    } else if (href.startsWith('/')) {
      if (basePath && basePath !== '/') {
        newHref = `${basePath}/${currentLang}${href}`;
      } else {
        newHref = `/${currentLang}${href}`;
      }
    } else if (href === '' || href === 'index.html') {
      if (basePath && basePath !== '/') {
        newHref = `${basePath}/${currentLang}/`;
      } else {
        newHref = `/${currentLang}/`;
      }
    } else {
      const cleanRelHref = href.replace(/^\.\//, '');
      if (basePath && basePath !== '/') {
        newHref = `${basePath}/${currentLang}/${cleanRelHref}`;
      } else {
        newHref = `/${currentLang}/${cleanRelHref}`;
      }
    }

    newHref = newHref.replace(/\/+/g, '/');
    link.setAttribute('href', newHref);
  });
};
