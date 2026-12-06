/**
 * LibreOffice WASM Converter Wrapper
 *
 * Uses @matbee/libreoffice-converter package for document conversion.
 * Handles progress tracking and provides simpler API.
 */

import { WorkerBrowserConverter } from '@matbee/libreoffice-converter/browser';
import type { InputFormat } from '@matbee/libreoffice-converter/browser';
import { dom, showLoader } from '../ui.js';
import {
  detectCacheHit,
  getBadgeLabel,
  isZhUi,
} from './wasm-progress.js';

const LIBREOFFICE_LOCAL_PATH = import.meta.env.BASE_URL + 'libreoffice-wasm/';

export interface LoadProgress {
  phase: 'loading' | 'initializing' | 'converting' | 'complete' | 'ready';
  percent: number;
  message: string;
  cacheHit?: boolean;
}

function formatLibreOfficeStage(
  percent: number,
  rawMsg: string,
  cacheHit: boolean
): string {
  const zh = isZhUi();
  const lower = (rawMsg || '').toLowerCase();
  const pct = Math.max(0, Math.min(100, Math.round(percent)));
  if (lower.includes('compile') || lower.includes('filesystem') || lower.includes('init') || pct >= 82) {
    return zh
      ? `正在初始化 LibreOffice WASM 引擎 (${pct}%)…`
      : `Initializing LibreOffice WASM engine (${pct}%)...`;
  }
  if (cacheHit) {
    return zh
      ? `从本地缓存载入 LibreOffice 引擎 (${pct}%)…`
      : `Loading LibreOffice engine from cache (${pct}%)...`;
  }
  return zh
    ? `正在下载 LibreOffice WASM 引擎 (~74 MB · ${pct}%)…`
    : `Downloading LibreOffice WASM engine (~74 MB · ${pct}%)...`;
}

export type ProgressCallback = (progress: LoadProgress) => void;

// Singleton for converter instance
let converterInstance: LibreOfficeConverter | null = null;

export class LibreOfficeConverter {
  private converter: WorkerBrowserConverter | null = null;
  private initialized = false;
  private initializing = false;
  private basePath: string;

  constructor(basePath?: string) {
    this.basePath = basePath || LIBREOFFICE_LOCAL_PATH;
  }

  async initialize(onProgress?: ProgressCallback): Promise<void> {
    if (this.initialized) return;

    if (this.initializing) {
      while (this.initializing) {
        await new Promise((r) => setTimeout(r, 100));
      }
      return;
    }

    this.initializing = true;
    let progressCallback = onProgress; // Store original callback

    try {
      const wasmUrl = `${this.basePath}soffice.wasm.gz`;
      const dataUrl = `${this.basePath}soffice.data.gz`;
      const cacheHit = await detectCacheHit([wasmUrl, dataUrl]);
      const badgeKind = cacheHit ? 'cache-hit' : 'downloading';
      const initialMsg = formatLibreOfficeStage(0, '', cacheHit);

      if (dom.loaderModal && !dom.loaderModal.classList.contains('hidden')) {
        showLoader(initialMsg, 5, {
          badge: badgeKind,
          badgeText: getBadgeLabel(badgeKind),
          detail: cacheHit ? 'LibreOffice WASM (Cache)' : 'LibreOffice WASM (~74 MB)',
        });
      }

      progressCallback?.({
        phase: 'loading',
        percent: 0,
        message: initialMsg,
        cacheHit,
      });

      this.converter = new WorkerBrowserConverter({
        sofficeJs: `${this.basePath}soffice.js`,
        sofficeWasm: wasmUrl,
        sofficeData: dataUrl,
        sofficeWorkerJs: `${this.basePath}soffice.worker.js`,
        browserWorkerJs: `${this.basePath}browser.worker.global.js`,
        enableProgressTracking: true,
        verbose: false,
        onProgress: (info: {
          phase: string;
          percent: number;
          message: string;
        }) => {
          if (!this.initialized) {
            const pct = Math.max(0, Math.min(99, Math.round(info.percent)));
            const localizedMessage = formatLibreOfficeStage(
              pct,
              info.message,
              cacheHit
            );
            if (dom.loaderModal && !dom.loaderModal.classList.contains('hidden')) {
              const stageBadge = pct >= 82 ? 'initializing' : badgeKind;
              showLoader(localizedMessage, pct, {
                badge: stageBadge,
                badgeText: getBadgeLabel(stageBadge),
                detail: info.message || undefined,
              });
            }
            progressCallback?.({
              phase: info.phase as LoadProgress['phase'],
              percent: pct,
              message: localizedMessage,
              cacheHit,
            });
          }
        },
        onReady: () => {
          console.log('[LibreOffice] Ready!');
        },
        onError: (error: Error) => {
          console.error('[LibreOffice] Error:', error);
        },
      });

      await this.converter.initialize();
      this.initialized = true;

      const readyMsg = isZhUi()
        ? 'LibreOffice 转换引擎已就绪'
        : 'Conversion engine ready!';

      if (dom.loaderModal && !dom.loaderModal.classList.contains('hidden')) {
        showLoader(readyMsg, 100, {
          badge: 'cache-hit',
          badgeText: getBadgeLabel('cache-hit'),
        });
      }

      progressCallback?.({
        phase: 'ready',
        percent: 100,
        message: readyMsg,
        cacheHit,
      });

      progressCallback = undefined;
    } finally {
      this.initializing = false;
    }
  }

  isReady(): boolean {
    return this.initialized && this.converter !== null;
  }

  async convertToPdf(file: File): Promise<Blob> {
    if (!this.converter) {
      throw new Error('Converter not initialized');
    }

    console.log(`[LibreOffice] Converting ${file.name} to PDF...`);
    console.log(
      `[LibreOffice] File type: ${file.type}, Size: ${file.size} bytes`
    );

    try {
      console.log(`[LibreOffice] Reading file as ArrayBuffer...`);
      const arrayBuffer = await file.arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);
      console.log(`[LibreOffice] File loaded, ${uint8Array.length} bytes`);

      console.log(`[LibreOffice] Calling converter.convert() with buffer...`);
      const startTime = Date.now();

      // Detect input format - critical for CSV to apply import filters
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      console.log(`[LibreOffice] Detected format from extension: ${ext}`);

      const result = await this.converter.convert(
        uint8Array,
        {
          outputFormat: 'pdf',
          inputFormat: ext as InputFormat,
        },
        file.name
      );

      const duration = Date.now() - startTime;
      console.log(
        `[LibreOffice] Conversion complete! Duration: ${duration}ms, Size: ${result.data.length} bytes`
      );

      // Create a copy to avoid SharedArrayBuffer type issues
      const data = new Uint8Array(result.data);
      return new Blob([data], { type: result.mimeType });
    } catch (error) {
      console.error(`[LibreOffice] Conversion FAILED for ${file.name}:`, error);
      console.error(`[LibreOffice] Error details:`, {
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });
      throw error;
    }
  }

  async wordToPdf(file: File): Promise<Blob> {
    return this.convertToPdf(file);
  }

  async pptToPdf(file: File): Promise<Blob> {
    return this.convertToPdf(file);
  }

  async excelToPdf(file: File): Promise<Blob> {
    return this.convertToPdf(file);
  }

  async destroy(): Promise<void> {
    if (this.converter) {
      await this.converter.destroy();
    }
    this.converter = null;
    this.initialized = false;
  }
}

export function getLibreOfficeConverter(
  basePath?: string
): LibreOfficeConverter {
  if (!converterInstance) {
    converterInstance = new LibreOfficeConverter(basePath);
  }
  return converterInstance;
}
