import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  getLanguageFromUrl,
  maybeRedirectChineseBrowser,
  DEFAULT_LANGUAGE,
} from '@/js/i18n/i18n';

describe('getLanguageFromUrl & Chinese-default routing', () => {
  const originalLocation = window.location;
  const originalNavigator = window.navigator;

  beforeEach(() => {
    Object.defineProperty(window, 'location', {
      value: {
        ...originalLocation,
        pathname: '/',
        search: '',
        hash: '',
        replace: vi.fn(),
      },
      writable: true,
      configurable: true,
    });

    localStorage.clear();

    Object.defineProperty(window, 'navigator', {
      value: { ...originalNavigator, userAgent: 'Mozilla/5.0 Chrome/125' },
      writable: true,
      configurable: true,
    });
    Object.defineProperty(window.navigator, 'languages', {
      value: ['en-US', 'en'],
      configurable: true,
    });

    vi.stubEnv('BASE_URL', '/s/eyupdf/');
    vi.stubEnv('VITE_DEFAULT_LANGUAGE', '');
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      value: originalLocation,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(window, 'navigator', {
      value: originalNavigator,
      writable: true,
      configurable: true,
    });
    vi.unstubAllEnvs();
  });

  it('defaults to zh at canonical root regardless of browser language', () => {
    expect(DEFAULT_LANGUAGE).toBe('zh');
    window.location.pathname = '/s/eyupdf/';
    expect(getLanguageFromUrl()).toBe('zh');
    window.location.pathname = '/s/eyupdf/merge-pdf.html';
    expect(getLanguageFromUrl()).toBe('zh');
  });

  it('returns en when URL explicitly uses /en/ prefix', () => {
    window.location.pathname = '/s/eyupdf/en/';
    expect(getLanguageFromUrl()).toBe('en');
    window.location.pathname = '/s/eyupdf/en/merge-pdf.html';
    expect(getLanguageFromUrl()).toBe('en');
  });

  it('returns zh when URL explicitly uses legacy /zh/ prefix', () => {
    window.location.pathname = '/s/eyupdf/zh/merge-pdf.html';
    expect(getLanguageFromUrl()).toBe('zh');
  });

  it('honors VITE_DEFAULT_LANGUAGE env fallback when set', () => {
    window.location.pathname = '/s/eyupdf/';
    vi.stubEnv('VITE_DEFAULT_LANGUAGE', 'en');
    expect(getLanguageFromUrl()).toBe('en');
  });

  it('does NOT redirect on canonical Chinese root or /en/ pages', () => {
    window.location.pathname = '/s/eyupdf/merge-pdf.html';
    expect(maybeRedirectChineseBrowser()).toBe(false);
    expect(window.location.replace).not.toHaveBeenCalled();

    window.location.pathname = '/s/eyupdf/en/merge-pdf.html';
    expect(maybeRedirectChineseBrowser()).toBe(false);
    expect(window.location.replace).not.toHaveBeenCalled();
  });

  it('redirects legacy /zh/ paths to canonical Chinese root', () => {
    window.location.pathname = '/s/eyupdf/zh/merge-pdf.html';
    expect(maybeRedirectChineseBrowser()).toBe(true);
    expect(window.location.replace).toHaveBeenCalledWith(
      '/s/eyupdf/merge-pdf.html'
    );
  });

  it('honors explicit ?lang=en query switch', () => {
    window.location.pathname = '/s/eyupdf/merge-pdf.html';
    window.location.search = '?lang=en';
    expect(maybeRedirectChineseBrowser()).toBe(true);
    expect(window.location.replace).toHaveBeenCalledWith(
      '/s/eyupdf/en/merge-pdf.html'
    );
  });

  it('honors explicit ?lang=zh query switch from /en/', () => {
    window.location.pathname = '/s/eyupdf/en/merge-pdf.html';
    window.location.search = '?lang=zh';
    expect(maybeRedirectChineseBrowser()).toBe(true);
    expect(window.location.replace).toHaveBeenCalledWith(
      '/s/eyupdf/merge-pdf.html'
    );
  });
});
