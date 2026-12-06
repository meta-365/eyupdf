import { WasmProvider } from './wasm-provider';
import type { WindowWithCoherentPdf, CpdfInstance } from '@/types';

let cpdfLoaded = false;
let cpdfLoadPromise: Promise<void> | null = null;

function getCpdfCandidateUrls(): string[] {
  const userUrl = WasmProvider.getUrl('cpdf');
  if (!userUrl) return [];
  const baseUrl = userUrl.endsWith('/') ? userUrl : `${userUrl}/`;
  const candidates = [`${baseUrl}coherentpdf.browser.min.js`];
  if (!baseUrl.endsWith('/dist/')) {
    candidates.push(`${baseUrl}dist/coherentpdf.browser.min.js`);
  }
  const localBase = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
  candidates.push(`${localBase}coherentpdf.browser.min.js`);
  return Array.from(new Set(candidates));
}

function loadScriptFromUrl(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.onload = () => {
      if (typeof (window as WindowWithCoherentPdf).coherentpdf !== 'undefined') {
        console.log('[CPDF] Loaded from:', script.src);
        resolve();
      } else {
        script.remove();
        reject(new Error('CoherentPDF script loaded without defining global coherentpdf: ' + url));
      }
    };
    script.onerror = () => {
      script.remove();
      reject(new Error('Failed to load CoherentPDF library from: ' + url));
    };
    document.head.appendChild(script);
  });
}

export function isCpdfAvailable(): boolean {
  return WasmProvider.isConfigured('cpdf');
}

export async function isCpdfLoaded(): Promise<void> {
  if (cpdfLoaded) return;

  if (cpdfLoadPromise) {
    return cpdfLoadPromise;
  }

  const candidates = getCpdfCandidateUrls();
  if (candidates.length === 0) {
    throw new Error(
      'CoherentPDF is not configured. Please configure it in WASM Settings.'
    );
  }

  cpdfLoadPromise = (async () => {
    if (typeof (window as WindowWithCoherentPdf).coherentpdf !== 'undefined') {
      cpdfLoaded = true;
      return;
    }

    let lastError: unknown = null;
    for (const url of candidates) {
      try {
        await loadScriptFromUrl(url);
        cpdfLoaded = true;
        return;
      } catch (err) {
        lastError = err;
        console.warn('[CPDF] Candidate failed, trying fallback:', url);
      }
    }

    cpdfLoadPromise = null;
    throw lastError instanceof Error
      ? lastError
      : new Error('Failed to load CoherentPDF library.');
  })();

  return cpdfLoadPromise;
}

export async function getCpdf(): Promise<CpdfInstance> {
  await isCpdfLoaded();
  return (window as WindowWithCoherentPdf).coherentpdf as CpdfInstance;
}
