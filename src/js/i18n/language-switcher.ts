import {
  getLanguageFromUrl,
  changeLanguage,
  type SupportedLanguage,
} from './i18n';

export const createLanguageSwitcher = (): HTMLElement => {
  const currentLang = getLanguageFromUrl();
  const nextLang: SupportedLanguage = currentLang === 'zh' ? 'en' : 'zh';

  const container = document.createElement('div');
  container.className = 'eyu-lang-toggle';
  container.id = 'language-switcher';

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'eyu-topbar__lang-btn';
  button.setAttribute(
    'aria-label',
    nextLang === 'zh' ? '切换到简体中文' : 'Switch to English'
  );
  button.title = nextLang === 'zh' ? '切换到简体中文' : 'Switch to English';

  const zhSpan = document.createElement('span');
  zhSpan.textContent = '中';
  zhSpan.className =
    currentLang === 'zh' ? 'eyu-lang-pill is-active' : 'eyu-lang-pill';

  const sep = document.createElement('span');
  sep.textContent = '/';
  sep.className = 'eyu-lang-sep';
  sep.setAttribute('aria-hidden', 'true');

  const enSpan = document.createElement('span');
  enSpan.textContent = 'EN';
  enSpan.className =
    currentLang === 'en' ? 'eyu-lang-pill is-active' : 'eyu-lang-pill';

  button.append(zhSpan, sep, enSpan);
  button.addEventListener('click', () => {
    changeLanguage(nextLang);
  });

  container.appendChild(button);
  return container;
};

export const injectLanguageSwitcher = (): void => {
  const topbarSlot = document.getElementById('eyu-lang-switcher');
  if (topbarSlot) {
    topbarSlot.textContent = '';
    topbarSlot.appendChild(createLanguageSwitcher());
    return;
  }

  const simpleModeContainer = document.getElementById(
    'simple-mode-language-switcher'
  );
  if (simpleModeContainer) {
    simpleModeContainer.textContent = '';
    simpleModeContainer.appendChild(createLanguageSwitcher());
    return;
  }

  const footer = document.querySelector('footer');
  if (!footer) return;
  const switcherContainer = document.createElement('div');
  switcherContainer.className = 'mt-4 inline-flex';
  switcherContainer.appendChild(createLanguageSwitcher());
  footer.appendChild(switcherContainer);
};
