/**
 * Shared WASM Engine Loading Progress & Cache API Hit Detection Helper
 */
import { getLanguageFromUrl } from '../i18n/i18n.js';

export type WasmBadgeKind = 'cache-hit' | 'downloading' | 'initializing';

export interface WasmLoaderMeta {
  badge?: WasmBadgeKind;
  badgeText?: string;
  detail?: string;
}

export function isZhUi(): boolean {
  try {
    return getLanguageFromUrl() === 'zh';
  } catch {
    return (
      typeof document !== 'undefined' &&
      (document.documentElement.lang || '').toLowerCase().startsWith('zh')
    );
  }
}

export function formatMb(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Checks whether ALL provided URLs are already present in Cache Storage.
 * Searches all caches via `caches.match()` so it never depends on a hardcoded SW version.
 */
export async function detectCacheHit(urls: string[]): Promise<boolean> {
  if (
    typeof caches === 'undefined' ||
    !Array.isArray(urls) ||
    urls.length === 0
  ) {
    return false;
  }
  try {
    const checks = await Promise.all(
      urls.map((u) => {
        const abs =
          typeof location !== 'undefined'
            ? new URL(u, location.href).href
            : u;
        return caches.match(abs, { ignoreSearch: false });
      })
    );
    return checks.every((hit) => Boolean(hit));
  } catch {
    return false;
  }
}

export function getBadgeLabel(kind: WasmBadgeKind): string {
  const zh = isZhUi();
  if (kind === 'cache-hit') {
    return zh
      ? '⚡ 命中本地缓存 · 快速启动'
      : '⚡ Cached locally · Fast start';
  }
  if (kind === 'downloading') {
    return zh
      ? '⬇ 首次下载引擎 · 完成后自动缓存'
      : '⬇ First-time download · Cached locally after load';
  }
  return zh ? '⚙ 正在初始化本地 WASM 运行时' : '⚙ Initializing local WASM runtime';
}
