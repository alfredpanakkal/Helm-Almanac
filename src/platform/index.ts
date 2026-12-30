import { createWebPlatformServices } from './web';
import type { PlatformServices } from './types';
let activeServices = createWebPlatformServices();
export function getPlatformServices(): PlatformServices { return activeServices; }
/** Install platform-specific services before the React application starts. */
export function registerPlatformServices(services: PlatformServices): void { activeServices = services; }
export type {
  AppLifecyclePort, BackupFilePort, DeviceCoordinates, DeviceTimePort, DeviceTimeSnapshot,
  GeolocationOptions, GeolocationPort, PlatformServices, SharePayload, SharePort,
  SplashScreenPort, StoragePort, SystemBarsPort, SystemBarsTheme,
} from './types';
export { createWebPlatformServices } from './web';
