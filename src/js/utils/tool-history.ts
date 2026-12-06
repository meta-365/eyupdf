/**
 * Recent & Favorite PDF Tools persistence (localStorage).
 * Handles deduplication, MRU ordering, and disabled-tool filtering safely.
 */
import { isToolDisabled } from './disabled-tools.js';

const FAVORITES_KEY = 'eyupdf_favorites';
const RECENT_KEY = 'eyupdf_recent_tools';
const MAX_RECENT = 8;

function readList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is string =>
        typeof item === 'string' && item.trim().length > 0
    );
  } catch {
    return [];
  }
}

function writeList(key: string, list: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // Ignore private-mode / quota errors
  }
}

export function getFavorites(): string[] {
  return readList(FAVORITES_KEY).filter((id) => !isToolDisabled(id));
}

export function isFavorite(toolId: string): boolean {
  return getFavorites().includes(toolId);
}

export function toggleFavorite(toolId: string): boolean {
  if (!toolId) return false;
  const current = readList(FAVORITES_KEY);
  const exists = current.includes(toolId);
  const next = exists
    ? current.filter((id) => id !== toolId)
    : [toolId, ...current.filter((id) => id !== toolId)];
  writeList(FAVORITES_KEY, next);
  return !exists;
}

export function getRecentTools(): string[] {
  return readList(RECENT_KEY)
    .filter((id) => !isToolDisabled(id))
    .slice(0, MAX_RECENT);
}

export function recordToolUsage(toolId: string): void {
  if (!toolId || isToolDisabled(toolId)) return;
  const current = readList(RECENT_KEY);
  const next = [toolId, ...current.filter((id) => id !== toolId)].slice(
    0,
    MAX_RECENT
  );
  writeList(RECENT_KEY, next);
}

export function clearRecentTools(): void {
  try {
    localStorage.removeItem(RECENT_KEY);
  } catch {
    // ignore
  }
}
