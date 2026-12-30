import { App } from '@capacitor/app';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Geolocation } from '@capacitor/geolocation';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import { createCapacitorPlatformServices, type CapacitorPlatformDependencies } from './capacitor';

const dependencies = {
  app: App, geolocation: Geolocation, filesystem: Filesystem, share: Share,
  systemBars: SystemBars, splashScreen: SplashScreen, Directory, Encoding, SystemBarsStyle,
} as unknown as CapacitorPlatformDependencies;

export function createNativePlatformServices() {
  return createCapacitorPlatformServices(dependencies);
}
