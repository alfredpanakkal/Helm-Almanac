import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import App from './App.tsx';
import { registerPlatformServices } from './platform';
import { shouldPrefetchFeatureAssets } from './utils/networkPolicy';
import './index.css';

async function startApp() {
  const isNative = Capacitor.isNativePlatform();
  if (isNative) {
    try {
      const { createNativePlatformServices } = await import('./platform/native');
      registerPlatformServices(createNativePlatformServices());
    } catch (error) {
      console.error('[Platform] Native services could not initialize; using browser fallbacks.', error);
    }
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode><App /></StrictMode>,
  );
  // Native installs ship the complete local bundle and do not register a service worker.
  if (!isNative && 'serviceWorker' in navigator && window.location.hostname !== 'localhost') {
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
        if (idleWindow.requestIdleCallback) idleWindow.requestIdleCallback(prefetch, { timeout: 10000 });
        else window.setTimeout(prefetch, 3000);
        window.addEventListener('online', prefetch);
      }).catch(error => console.warn('[Offline] Service worker registration failed:', error));
    });
  }
}
void startApp();
