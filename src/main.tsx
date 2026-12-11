import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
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
      const fastConnection = connection
        && !connection.saveData
        && ['3g', '4g', '5g'].includes(connection.effectiveType || '');
      if (!fastConnection || !navigator.onLine) return;

      const prefetch = () => {
        navigator.serviceWorker.ready
          .then(registration => registration.active?.postMessage({ type: 'PREFETCH_FEATURES' }))
          .catch(error => console.warn('[Offline] Feature prefetch could not start:', error));
      };

      const idleWindow = window as Window & {
        requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
      };
      if (idleWindow.requestIdleCallback) {
        idleWindow.requestIdleCallback(prefetch, { timeout: 10000 });
      } else {
        window.setTimeout(prefetch, 5000);
      }
    }).catch(error => {
      console.warn('[Offline] Service worker registration failed:', error);
    });
  });
}
