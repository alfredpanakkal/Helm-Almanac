import { createWebPlatformServices } from './web';
import type { GeolocationOptions, PlatformServices, SharePayload, SystemBarsTheme } from './types';

interface ListenerHandle { remove(): Promise<void>; }
export interface CapacitorPlatformDependencies {
  app: {
    addListener(eventName: 'appStateChange', listener: (event: { isActive: boolean }) => void): Promise<ListenerHandle>;
    addListener(eventName: 'backButton', listener: (event: { canGoBack: boolean }) => void): Promise<ListenerHandle>;
    minimizeApp(): Promise<void>;
  };
  geolocation: {
    checkPermissions(): Promise<{ location?: string; coarseLocation?: string }>;
    requestPermissions(): Promise<{ location?: string; coarseLocation?: string }>;
    getCurrentPosition(options: GeolocationOptions): Promise<{ coords: { latitude: number; longitude: number } }>;
  };
  filesystem: {
    writeFile(options: { path: string; data: string; directory: unknown; encoding: unknown }): Promise<{ uri: string }>;
  };
  share: { share(options: SharePayload & { dialogTitle?: string }): Promise<unknown> };
  systemBars: { setStyle(options: { style: unknown }): Promise<void> };
  splashScreen: { hide(): Promise<void> };
  Directory: { Cache: unknown };
  Encoding: { UTF8: unknown };
  SystemBarsStyle: { Dark: unknown; Light: unknown };
}
export function createCapacitorPlatformServices(dependencies: CapacitorPlatformDependencies): PlatformServices {
  const web = createWebPlatformServices();
  const lifecycle = {
    onBackButton(handler: (canGoBack: boolean) => boolean) {
      return dependencies.app.addListener('backButton', ({ canGoBack }) => {
        if (!handler(canGoBack)) void dependencies.app.minimizeApp();
      }).then(listener => () => { void listener.remove(); });
    },
    onAppStateChange(handler: (active: boolean) => void) {
      let disposed = false;
      let unsubscribe: (() => void) | undefined;
      void dependencies.app.addListener('appStateChange', ({ isActive }) => handler(isActive)).then(listener => {
        if (disposed) void listener.remove();
        else unsubscribe = () => { void listener.remove(); };
      });
      return () => { disposed = true; unsubscribe?.(); };
    },
  };
  return {
    ...web,
    geolocation: {
      async getCurrentPosition(options = {}) {
        const current = await dependencies.geolocation.checkPermissions();
        const allowed = current.location === 'granted' || current.coarseLocation === 'granted';
        if (!allowed) {
          const requested = await dependencies.geolocation.requestPermissions();
          if (requested.location !== 'granted' && requested.coarseLocation !== 'granted') {
            throw new Error('Location permission was denied. Enter coordinates manually.');
          }
        }
        const position = await dependencies.geolocation.getCurrentPosition({
          timeout: options.timeout ?? 10000,
          enableHighAccuracy: options.enableHighAccuracy ?? false,
          maximumAge: options.maximumAge ?? 0,
        });
        return { latitude: position.coords.latitude, longitude: position.coords.longitude };
      },
    },
    backupFiles: {
      ...web.backupFiles,
      async exportBackup(fileName, serialized) {
        const { uri } = await dependencies.filesystem.writeFile({
          path: fileName, data: serialized,
          directory: dependencies.Directory.Cache, encoding: dependencies.Encoding.UTF8,
        });
        await dependencies.share.share({
          title: 'Helm Almanac backup',
          text: 'Export your Helm Almanac backup file.',
          url: uri,
          dialogTitle: 'Share backup',
        });
      },
    },
    share: { async share(payload) { await dependencies.share.share(payload); } },
    lifecycle,
    systemBars: {
      async setStyle(theme: SystemBarsTheme) {
        await dependencies.systemBars.setStyle({
          style: theme === 'dark' ? dependencies.SystemBarsStyle.Light : dependencies.SystemBarsStyle.Dark,
        });
      },
    },
    splashScreen: { async hide() { await dependencies.splashScreen.hide(); } },
  };
}
