import { useCallback, useEffect, useState } from 'react';

export type OfflineDownloadState = 'checking' | 'idle' | 'partial' | 'downloading' | 'paused' | 'failed' | 'complete' | 'unsupported';

export interface OfflineDownloadStatus {
  state: OfflineDownloadState;
  completed: number;
  cached: number;
  total: number;
  failed: number;
  version: string;
}

const INITIAL_STATUS: OfflineDownloadStatus = {
  state: 'checking',
  completed: 0,
  cached: 0,
  total: 0,
  failed: 0,
  version: '',
};

export function createControllerChangeHandler(
  initiallyControlled: boolean,
  isControlled: () => boolean,
  reload: () => void,
  requestStatus: () => void,
): () => void {
  let hasControlledPage = initiallyControlled;
  return () => {
    if (hasControlledPage) {
      reload();
      return;
    }
    hasControlledPage = isControlled();
    requestStatus();
  };
}

export function useOfflineStatus() {
  const [status, setStatus] = useState<OfflineDownloadStatus>(INITIAL_STATUS);
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) {
      setStatus({ ...INITIAL_STATUS, state: 'unsupported' });
      return;
    }

    let disposed = false;
    let registration: ServiceWorkerRegistration | null = null;
    let installingWorker: ServiceWorker | null = null;
    const hadController = Boolean(navigator.serviceWorker.controller);

    const checkForUpdate = () => {
      if (!disposed && registration) setUpdateAvailable(Boolean(registration.waiting));
    };
    const handleUpdateFound = () => {
      installingWorker = registration?.installing ?? null;
      installingWorker?.addEventListener('statechange', checkForUpdate);
      checkForUpdate();
    };
    const handleMessage = (event: MessageEvent) => {
      const message = event.data;
      if (message?.type !== 'OFFLINE_PROGRESS' || disposed) return;
      setStatus({
        state: message.state,
        completed: Number(message.completed) || 0,
        cached: Number(message.cached) || 0,
        total: Number(message.total) || 0,
        failed: Number(message.failed) || 0,
        version: typeof message.version === 'string' ? message.version : '',
      });
    };
    const requestStatus = async () => {
      try {
        registration = await navigator.serviceWorker.ready;
        if (disposed) return;
        checkForUpdate();
        registration.addEventListener('updatefound', handleUpdateFound);
        (registration.active || navigator.serviceWorker.controller)?.postMessage({ type: 'GET_OFFLINE_STATUS' });
      } catch {
        if (!disposed) setStatus(current => ({ ...current, state: 'failed', failed: Math.max(1, current.failed) }));
      }
    };
    const handleControllerChange = createControllerChangeHandler(
      hadController,
      () => Boolean(navigator.serviceWorker.controller),
      () => window.location.reload(),
      () => { void requestStatus(); },
    );

    navigator.serviceWorker.addEventListener('message', handleMessage);
    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
    window.addEventListener('online', requestStatus);
    void requestStatus();

    return () => {
      disposed = true;
      registration?.removeEventListener('updatefound', handleUpdateFound);
      installingWorker?.removeEventListener('statechange', checkForUpdate);
      navigator.serviceWorker.removeEventListener('message', handleMessage);
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      window.removeEventListener('online', requestStatus);
    };
  }, []);

  const sendCommand = useCallback(async (type: 'PREFETCH_FEATURES' | 'PAUSE_FEATURE_PREFETCH' | 'RESUME_FEATURE_PREFETCH' | 'RETRY_FEATURE_PREFETCH') => {
    if (!('serviceWorker' in navigator)) return;
    try {
      const registration = await navigator.serviceWorker.ready;
      (registration.active || navigator.serviceWorker.controller)?.postMessage({ type });
    } catch {
      setStatus(current => ({ ...current, state: 'failed', failed: Math.max(1, current.failed) }));
    }
  }, []);

  const applyUpdate = useCallback(async () => {
    if (!('serviceWorker' in navigator)) return;
    try {
      const registration = await navigator.serviceWorker.ready;
      registration.waiting?.postMessage({ type: 'ACTIVATE_UPDATE' });
    } catch {
      setStatus(current => ({ ...current, state: 'failed', failed: Math.max(1, current.failed) }));
    }
  }, []);

  return {
    status,
    updateAvailable,
    applyUpdate,
    start: () => void sendCommand('PREFETCH_FEATURES'),
    pause: () => void sendCommand('PAUSE_FEATURE_PREFETCH'),
    resume: () => void sendCommand('RESUME_FEATURE_PREFETCH'),
    retry: () => void sendCommand('RETRY_FEATURE_PREFETCH'),
  };
}
