/**
 * Service Worker Registration
 * Registers the service worker to enable offline caching and controlled update activation.
 *
 * Note: Service Worker is disabled in development mode to prevent
 * conflicts with Vite's HMR (Hot Module Replacement).
 */

const isDevelopment =
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1' ||
  window.location.port !== '';

function collectTrustedWasmHosts(): string[] {
  const hosts = new Set<string>();
  const candidates = [
    import.meta.env.VITE_WASM_PYMUPDF_URL,
    import.meta.env.VITE_WASM_GS_URL,
    import.meta.env.VITE_WASM_CPDF_URL,
    import.meta.env.VITE_TESSERACT_WORKER_URL,
    import.meta.env.VITE_TESSERACT_CORE_URL,
    import.meta.env.VITE_TESSERACT_LANG_URL,
    import.meta.env.VITE_OCR_FONT_BASE_URL,
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    try {
      const parsed = new URL(raw, window.location.origin);
      if (parsed.origin !== window.location.origin) {
        hosts.add(parsed.origin);
      }
    } catch {
      console.warn(
        `[SW] Ignoring malformed VITE_* URL for SW trusted-hosts: ${raw}`
      );
    }
  }
  return Array.from(hosts);
}

function sendTrustedHostsToSw(target: ServiceWorker | null | undefined) {
  if (!target) return;
  const hosts = collectTrustedWasmHosts();
  if (hosts.length === 0) return;
  target.postMessage({ type: 'SET_TRUSTED_CDN_HOSTS', hosts });
}

function isChinesePage(): boolean {
  const lang = (document.documentElement.lang || '').toLowerCase();
  if (lang.startsWith('en')) return false;
  if (lang.startsWith('zh')) return true;
  return !window.location.pathname.includes('/en/');
}

let userRequestedUpdate = false;

function promptSwUpdate(waitingWorker: ServiceWorker): void {
  const zh = isChinesePage();
  let toast = document.getElementById('eyu-sw-update-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'eyu-sw-update-toast';
    toast.className = 'eyu-sw-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');

    const body = document.createElement('div');
    body.className = 'eyu-sw-toast__body';

    const title = document.createElement('strong');
    title.className = 'eyu-sw-toast__title';
    title.textContent = zh ? '发现新版本' : 'Update Available';

    const desc = document.createElement('span');
    desc.className = 'eyu-sw-toast__desc';
    desc.textContent = zh
      ? 'EyuPDF 已就绪，点击立即更新即可生效。'
      : 'A new version of EyuPDF is ready to apply.';

    body.append(title, desc);

    const actions = document.createElement('div');
    actions.className = 'eyu-sw-toast__actions';

    const laterBtn = document.createElement('button');
    laterBtn.type = 'button';
    laterBtn.className = 'eyu-sw-toast__btn eyu-sw-toast__btn--secondary';
    laterBtn.textContent = zh ? '稍后' : 'Later';
    laterBtn.addEventListener('click', () => {
      toast?.classList.add('hidden');
    });

    const updateBtn = document.createElement('button');
    updateBtn.type = 'button';
    updateBtn.id = 'eyu-sw-update-apply';
    updateBtn.className = 'eyu-sw-toast__btn eyu-sw-toast__btn--primary';
    updateBtn.textContent = zh ? '立即更新' : 'Update Now';

    actions.append(laterBtn, updateBtn);
    toast.append(body, actions);
    document.body.appendChild(toast);
  } else {
    toast.classList.remove('hidden');
  }

  const applyBtn = toast.querySelector<HTMLButtonElement>('#eyu-sw-update-apply');
  if (applyBtn) {
    applyBtn.disabled = false;
    applyBtn.onclick = () => {
      applyBtn.disabled = true;
      userRequestedUpdate = true;
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    };
  }
}

if (!isDevelopment && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const swPath = `${import.meta.env.BASE_URL}sw.js`;
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloading = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || !userRequestedUpdate || reloading) return;
      reloading = true;
      window.location.reload();
    });

    navigator.serviceWorker
      .register(swPath)
      .then((registration) => {
        sendTrustedHostsToSw(
          registration.active || registration.waiting || registration.installing
        );

        if (registration.waiting && navigator.serviceWorker.controller) {
          promptSwUpdate(registration.waiting);
        }

        setInterval(
          () => {
            void registration.update().catch(() => {});
          },
          24 * 60 * 60 * 1000
        );

        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (!newWorker) return;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'activated') {
              sendTrustedHostsToSw(newWorker);
            }
            if (
              newWorker.state === 'installed' &&
              navigator.serviceWorker.controller
            ) {
              promptSwUpdate(registration.waiting || newWorker);
            }
          });
        });
      })
      .catch((error) => {
        console.error('[SW] Service Worker registration failed:', error);
      });

    void navigator.serviceWorker.ready.then((registration) => {
      sendTrustedHostsToSw(registration.active);
    });
  });
}
