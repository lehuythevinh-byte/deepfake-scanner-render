import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import PwaInstallManager from './components/PwaInstallManager';
import './index.css';

createRoot(document.getElementById('root')!).render(<><App /><PwaInstallManager /></>);

// Cache only public hashed frontend assets. The service worker explicitly ignores
// /api/*, authenticated requests and all private reports/uploads.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  const register = () => {
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      reloading = true;
      location.reload();
    });
    void navigator.serviceWorker.register('/sw.js', { scope: '/' }).then(registration => {
      const announce = () => window.dispatchEvent(new Event('dfs-pwa-update'));
      if (registration.waiting && navigator.serviceWorker.controller) announce();
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) announce();
        });
      });
      window.addEventListener('dfs-pwa-apply-update', () => {
        registration.waiting?.postMessage({ type: 'SKIP_WAITING' });
      });
      window.setInterval(() => { void registration.update().catch(() => undefined); }, 60 * 60 * 1000);
    }).catch(error => console.warn('[PWA] Service worker registration failed:', error));
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
