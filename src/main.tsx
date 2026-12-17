import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { shouldPrefetchFeatureAssets } from './utils/networkPolicy';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Install the shell first. Optional feature chunks are prefetched only on
// connections that are known to be faster than 2G and do not request data saving.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && window.location.hostname !== 'localhost') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(() => {
      const connection = (navigator as Navigator & {
        connection?: { effectiveType?: string; saveData?: boolean };
      }).connection;
      const prefetch = () => {
        if (!shouldPrefetchFeatureAssets(connection, navigator.onLine)) return;
        navigator.serviceWorker.ready
          .then(registration => registration.active?.postMessage({ type: 'PREFETCH_FEATURES' }))
          .catch(error => console.warn('[Offline] Feature download could not start:', error));
      };

      const idleWindow = window as Window & {
        requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
      };
      if (idleWindow.requestIdleCallback) {
        idleWindow.requestIdleCallback(prefetch, { timeout: 10000 });
      } else {
        window.setTimeout(prefetch, 3000);
      }
      window.addEventListener('online', prefetch);
    }).catch(error => {
      console.warn('[Offline] Service worker registration failed:', error);
    });
  });
}
