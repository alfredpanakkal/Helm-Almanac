import { getDeviceTimeAndOffset } from '../utils/deviceTime';
import type {
  AppLifecyclePort, BackupFilePort, DeviceTimePort, GeolocationPort,
  PlatformServices, SharePort, SplashScreenPort, StoragePort, SystemBarsPort,
} from './types';

const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
function getBrowserStorage(): StoragePort {
  const storage = globalThis.localStorage;
  if (!storage) throw new Error('Local storage is unavailable on this device.');
  return storage;
}
const storage: StoragePort = {
  getItem: key => getBrowserStorage().getItem(key),
  setItem: (key, value) => getBrowserStorage().setItem(key, value),
  removeItem: key => getBrowserStorage().removeItem(key),
};
const deviceTime: DeviceTimePort = { getDeviceTimeAndOffset };
const geolocation: GeolocationPort = {
  getCurrentPosition(options = {}) {
    return new Promise((resolve, reject) => {
      const api = globalThis.navigator?.geolocation;
      if (!api) {
        reject(new Error('Geolocation is not supported by this browser.'));
        return;
      }
      api.getCurrentPosition(
        position => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
        () => reject(new Error('GPS location is unavailable or permission was denied. Enter coordinates manually.')),
        options,
      );
    });
  },
};
const backupFiles: BackupFilePort = {
  async readBackupFile(file) {
    if (file.size > MAX_BACKUP_BYTES) throw new Error('Backup files must be 5 MB or smaller.');
    return file.text();
  },
  async exportBackup(fileName, serialized) {
    const blob = new Blob([serialized], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    try {
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  },
};
const share: SharePort = {
  async share(payload) {
    if (typeof navigator.share !== 'function') throw new Error('Sharing is not supported by this browser.');
    await navigator.share(payload);
  },
};
const lifecycle: AppLifecyclePort = {
  async onBackButton() { return () => {}; },
  onAppStateChange(handler) {
    const update = () => handler(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  },
};
const systemBars: SystemBarsPort = { async setStyle() {} };
const splashScreen: SplashScreenPort = { async hide() {} };
export function createWebPlatformServices(): PlatformServices {
  return { storage, deviceTime, geolocation, backupFiles, share, lifecycle, systemBars, splashScreen };
}
