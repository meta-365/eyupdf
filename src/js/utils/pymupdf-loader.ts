import { WasmProvider } from './wasm-provider.js';
import { dom, showLoader } from '../ui.js';
import {
  detectCacheHit,
  formatMb,
  getBadgeLabel,
  isZhUi,
} from './wasm-progress.js';
import type {
  PyMuPDFInstance,
  PyMuPDFCompressOptions,
  PyMuPDFExtractTextOptions,
  PyMuPDFRasterizeOptions,
} from '@/types';

let cachedPyMuPDF: PyMuPDFInstance | null = null;
let loadPromise: Promise<PyMuPDFInstance> | null = null;

export interface PyMuPDFInterface {
  load(): Promise<void>;
  compressPdf(
    file: Blob,
    options: PyMuPDFCompressOptions
  ): Promise<{ blob: Blob; compressedSize: number }>;
  convertToPdf(file: Blob, ext: string): Promise<Blob>;
  extractText(file: Blob, options?: PyMuPDFExtractTextOptions): Promise<string>;
  extractImages(file: Blob): Promise<Array<{ data: Uint8Array; ext: string }>>;
  extractTables(file: Blob): Promise<unknown[]>;
  toSvg(file: Blob, pageNum: number): Promise<string>;
  renderPageToImage(file: Blob, pageNum: number, scale: number): Promise<Blob>;
  getPageCount(file: Blob): Promise<number>;
  rasterizePdf(
    file: Blob | File,
    options: PyMuPDFRasterizeOptions
  ): Promise<Blob>;
}

export async function loadPyMuPDF(): Promise<PyMuPDFInstance> {
  if (cachedPyMuPDF) {
    return cachedPyMuPDF;
  }

  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = (async () => {
    if (!WasmProvider.isConfigured('pymupdf')) {
      throw new Error(
        'PyMuPDF is not configured. Please configure it in Advanced Settings.'
      );
    }
    if (!WasmProvider.isConfigured('ghostscript')) {
      throw new Error(
        'Ghostscript is not configured. PyMuPDF requires Ghostscript for some operations. Please configure both in Advanced Settings.'
      );
    }

    const pymupdfUrl = WasmProvider.getUrl('pymupdf')!;
    const gsUrl = WasmProvider.getUrl('ghostscript')!;
    const normalizedPymupdf = pymupdfUrl.endsWith('/')
      ? pymupdfUrl
      : `${pymupdfUrl}/`;

    const loaderVisible = () =>
      Boolean(dom.loaderModal && !dom.loaderModal.classList.contains('hidden'));
    const zh = isZhUi();

    const cacheHit = await detectCacheHit([
      `${normalizedPymupdf}dist/index.js`,
      `${normalizedPymupdf}pyodide.asm.wasm`,
    ]);
    const initialBadge = cacheHit ? 'cache-hit' : 'downloading';

    if (loaderVisible()) {
      showLoader(
        cacheHit
          ? zh
            ? '从本地缓存载入 PyMuPDF 引擎…'
            : 'Loading PyMuPDF engine from local cache...'
          : zh
            ? '正在下载 PyMuPDF WASM 引擎 (~53 MB)…'
            : 'Downloading PyMuPDF WASM engine (~53 MB)...',
        cacheHit ? 35 : 8,
        {
          badge: initialBadge,
          badgeText: getBadgeLabel(initialBadge),
          detail: cacheHit ? 'PyMuPDF + Pyodide (Cache)' : 'PyMuPDF + Pyodide (~53 MB)',
        }
      );
    }

    const originalFetch =
      typeof window !== 'undefined' && typeof window.fetch === 'function'
        ? window.fetch.bind(window)
        : null;
    let totalBytesLoaded = 0;
    let filesCompleted = 0;
    const EXPECTED_BYTES = 53.5 * 1024 * 1024;
    const targetPrefix =
      typeof location !== 'undefined'
        ? new URL(normalizedPymupdf, location.href).href
        : normalizedPymupdf;

    if (originalFetch && typeof window !== 'undefined') {
      window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const reqUrl =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.href
              : input.url;
        const absUrl =
          typeof location !== 'undefined'
            ? new URL(reqUrl, location.href).href
            : reqUrl;
        const res = await originalFetch(input, init);
        if (!absUrl.startsWith(targetPrefix) || !res.ok || !loaderVisible()) {
          return res;
        }
        const cl = Number(res.headers.get('content-length') || '0');
        filesCompleted += 1;
        if (cl > 0) totalBytesLoaded += cl;
        const pct = cacheHit
          ? Math.min(92, 35 + filesCompleted * 6)
          : Math.min(92, Math.max(12, Math.round((totalBytesLoaded / EXPECTED_BYTES) * 85)));
        const stageBadge = pct >= 85 ? 'initializing' : initialBadge;
        showLoader(
          pct >= 85
            ? zh
              ? '正在初始化 PyMuPDF WASM 运行时…'
              : 'Initializing PyMuPDF WASM runtime...'
            : cacheHit
              ? zh
                ? `从本地缓存载入 PyMuPDF 组件 (${filesCompleted})…`
                : `Loading cached PyMuPDF assets (${filesCompleted})...`
              : zh
                ? `正在下载 PyMuPDF 引擎 (${formatMb(totalBytesLoaded)} / ~53.5 MB)…`
                : `Downloading PyMuPDF (${formatMb(totalBytesLoaded)} / ~53.5 MB)...`,
          pct,
          {
            badge: stageBadge,
            badgeText: getBadgeLabel(stageBadge),
            detail:
              totalBytesLoaded > 0
                ? `${formatMb(totalBytesLoaded)} · ${filesCompleted} ${zh ? '个模块' : 'modules'}`
                : undefined,
          }
        );
        return res;
      };
    }

    try {
      const wrapperUrl = `${normalizedPymupdf}dist/index.js`;
      const module = await import(/* @vite-ignore */ wrapperUrl);

      if (typeof module.PyMuPDF !== 'function') {
        throw new Error(
          'PyMuPDF module did not export expected PyMuPDF class.'
        );
      }

      cachedPyMuPDF = new module.PyMuPDF({
        assetPath: normalizedPymupdf,
        ghostscriptUrl: gsUrl,
      });

      await cachedPyMuPDF.load();

      if (loaderVisible()) {
        showLoader(
          zh ? 'PyMuPDF 引擎就绪，正在处理文档…' : 'PyMuPDF ready, processing PDF...',
          100,
          {
            badge: 'cache-hit',
            badgeText: getBadgeLabel('cache-hit'),
          }
        );
      }

      console.log('[PyMuPDF Loader] Successfully loaded');
      return cachedPyMuPDF;
    } catch (error: unknown) {
      loadPromise = null;
      const msg = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to load PyMuPDF from CDN: ${msg}`, {
        cause: error,
      });
    } finally {
      if (originalFetch && typeof window !== 'undefined') {
        window.fetch = originalFetch;
      }
    }
  })();

  return loadPromise;
}

export function isPyMuPDFAvailable(): boolean {
  return (
    WasmProvider.isConfigured('pymupdf') &&
    WasmProvider.isConfigured('ghostscript')
  );
}

export function clearPyMuPDFCache(): void {
  cachedPyMuPDF = null;
  loadPromise = null;
}
