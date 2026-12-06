/**
 * EyuPDF Service Worker
 * Caches WASM files and static assets for offline support and faster loading
 * Version: 1.3.1 (Eyupdf-v19)
 */

// Bump this whenever static assets or server MIME/encoding headers change
// so clients immediately drop any stale or corrupted cache entries.
const CACHE_VERSION = 'Eyupdf-v19';
const CACHE_NAME = `${CACHE_VERSION}-static`;

const trustedCdnOrigins = new Set(['https://cdn.jsdelivr.net']);

const getBasePath = () => {
  const scope = self.registration?.scope || self.location.href;
  const url = new URL(scope);
  return url.pathname.replace(/\/$/, '') || '';
};

const LANG_PREFIX_RE = /^\/(en|zh)(\/|$)/;

const CACHEABLE_EXTENSIONS =
  /\.(js|mjs|css|wasm|whl|zip|png|jpg|jpeg|gif|svg|woff|woff2|ttf|gz|br)$/;

function stripBasePath(pathname) {
  const basePath = getBasePath();
  if (basePath && pathname.startsWith(basePath)) {
    return pathname.slice(basePath.length) || '/';
  }
  return pathname;
}

function isHtmlOrDynamicConfig(pathname) {
  const rel = stripBasePath(pathname);
  return (
    rel.endsWith('.html') ||
    rel === '/' ||
    rel === '/config.json' ||
    rel === '/site.webmanifest' ||
    rel.includes('/locales/') ||
    LANG_PREFIX_RE.test(rel)
  );
}

function shouldCache(pathname, isCDN = false) {
  const rel = stripBasePath(pathname);
  if (
    rel === '/config.json' ||
    rel === '/sw.js' ||
    rel === '/site.webmanifest' ||
    rel.includes('/locales/')
  ) {
    return false;
  }

  if (isCDN) {
    return (
      pathname.includes('/@bentopdf/pymupdf-wasm') ||
      pathname.includes('/@bentopdf/gs-wasm') ||
      pathname.includes('/@matbee/libreoffice-converter') ||
      CACHEABLE_EXTENSIONS.test(pathname)
    );
  }

  return (
    rel.includes('/libreoffice-wasm/') ||
    rel.includes('/embedpdf/') ||
    rel.includes('/assets/') ||
    rel.includes('/wasm/') ||
    CACHEABLE_EXTENSIONS.test(rel)
  );
}

function isResponseCacheable(request, response) {
  if (!response || !response.ok || response.status !== 200) return false;
  if (response.type === 'opaque') return false;

  // Never cache JS/MJS served with broken MIME types (e.g. application/octet-stream)
  const pathname = new URL(request.url).pathname;
  if (/\.(m?js)$/i.test(pathname)) {
    const ct = (response.headers.get('content-type') || '').toLowerCase();
    if (ct && !ct.includes('javascript') && !ct.includes('ecmascript')) {
      return false;
    }
  }
  return true;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(() => self.skipWaiting())
      .catch((error) => {
        console.error('[ServiceWorker] Cache installation failed:', error);
      })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames.map((cacheName) => {
            if (
              (cacheName.startsWith('Eyupdf-') ||
                cacheName.startsWith('bentopdf-')) &&
              cacheName !== CACHE_NAME
            ) {
              return caches.delete(cacheName);
            }
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  const isCDN = trustedCdnOrigins.has(url.origin);
  const isLocal = url.origin === location.origin;

  if (!isLocal && !isCDN) return;

  if (
    isLocal &&
    (url.searchParams.has('t') ||
      url.searchParams.has('import') ||
      url.searchParams.has('direct') ||
      url.pathname.includes('/@vite') ||
      url.pathname.includes('/@id') ||
      url.pathname.includes('/@fs'))
  ) {
    return;
  }

  // Never cache-hijack service worker updates themselves
  if (isLocal && stripBasePath(url.pathname) === '/sw.js') {
    return;
  }

  if (isLocal && isHtmlOrDynamicConfig(url.pathname)) {
    event.respondWith(networkFirstStrategy(event.request));
  } else if (shouldCache(url.pathname, isCDN)) {
    event.respondWith(cacheFirstStrategy(event.request, isCDN));
  }
});

/**
 * Exact-URL cache-first strategy.
 * Stores cloned Response objects directly without reading into ArrayBuffer,
 * preserving Content-Encoding / Content-Length headers and avoiding SW OOM
 * on large WASM archives (such as soffice.wasm.gz).
 */
async function cacheFirstStrategy(request, isCDN) {
  const url = new URL(request.url);
  const cache = await caches.open(CACHE_NAME);

  try {
    const cachedResponse = await cache.match(request);
    if (cachedResponse) {
      if (isResponseCacheable(request, cachedResponse)) {
        return cachedResponse;
      }
      await cache.delete(request);
    }

    let networkResponse = await fetch(request);

    // Self-heal poisoned browser HTTP immutable disk caches: if Chrome served a
    // stale .js/.mjs response with non-JS MIME (e.g. application/octet-stream)
    // from its HTTP cache, bypass the HTTP cache once with cache: 'reload'.
    if (
      networkResponse.ok &&
      /\.(m?js)$/i.test(url.pathname) &&
      !isResponseCacheable(request, networkResponse)
    ) {
      try {
        networkResponse = await fetch(request, { cache: 'reload' });
      } catch (reloadErr) {
        console.warn('[ServiceWorker] Reload bypass failed for:', url.pathname, reloadErr);
      }
    }

    if (isResponseCacheable(request, networkResponse)) {
      try {
        await cache.put(request, networkResponse.clone());
      } catch (cacheErr) {
        console.warn('[ServiceWorker] Skipping cache.put:', url.pathname, cacheErr);
      }
    }

    return networkResponse;
  } catch (error) {
    if (isCDN) {
      const localPath = getLocalPathForCDNUrl(url.pathname);
      if (localPath) {
        const fileName = url.pathname.split('/').pop();
        const localUrl = `${getBasePath()}${localPath}${fileName}`;
        try {
          const fallbackResponse = await fetch(localUrl);
          if (isResponseCacheable(new Request(localUrl), fallbackResponse)) {
            await cache.put(localUrl, fallbackResponse.clone()).catch(() => {});
            return fallbackResponse;
          }
        } catch (fallbackError) {
          console.error(
            '[ServiceWorker] Both CDN and local failed for:',
            fileName,
            fallbackError
          );
        }
      }
    }
    throw error;
  }
}

async function networkFirstStrategy(request) {
  try {
    const networkResponse = await fetch(request);
    if (isResponseCacheable(request, networkResponse)) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, networkResponse.clone()).catch(() => {});
    }
    return networkResponse;
  } catch (error) {
    const cache = await caches.open(CACHE_NAME);
    const cachedResponse = await cache.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    throw error;
  }
}

function getLocalPathForCDNUrl(pathname) {
  if (pathname.includes('/@matbee/libreoffice-converter')) {
    return '/libreoffice-wasm/';
  }
  return null;
}

self.addEventListener('message', (event) => {
  if (!event.data) return;

  if (event.origin && event.origin !== self.location.origin) {
    return;
  }

  const source = event.source;
  if (source && typeof source === 'object' && 'url' in source) {
    try {
      const sourceOrigin = new URL(source.url).origin;
      if (sourceOrigin !== self.location.origin) {
        return;
      }
    } catch {
      return;
    }
  }

  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (event.data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.delete(CACHE_NAME).then(() => {
        console.log('[ServiceWorker] Cache cleared');
      })
    );
    return;
  }

  if (
    event.data.type === 'SET_TRUSTED_CDN_HOSTS' &&
    Array.isArray(event.data.hosts)
  ) {
    for (const origin of event.data.hosts) {
      if (typeof origin !== 'string') continue;
      try {
        const parsed = new URL(origin);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          continue;
        }
        trustedCdnOrigins.add(parsed.origin);
      } catch (e) {
        console.warn(
          '[ServiceWorker] Ignoring malformed trusted-host origin:',
          origin,
          e
        );
      }
    }
  }
});
