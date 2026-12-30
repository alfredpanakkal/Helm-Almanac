export interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
export interface DeviceTimeSnapshot {
  dateStr: string;
  timeStr: string;
  offsetHours: number;
  timeZoneName: string;
  now: Date;
}
export interface DeviceTimePort {
  getDeviceTimeAndOffset(): DeviceTimeSnapshot;
}
export interface GeolocationOptions {
  timeout?: number;
  enableHighAccuracy?: boolean;
  maximumAge?: number;
}
export interface DeviceCoordinates {
  latitude: number;
  longitude: number;
}
export interface GeolocationPort {
  getCurrentPosition(options?: GeolocationOptions): Promise<DeviceCoordinates>;
}
export interface BackupFilePort {
  readBackupFile(file: Pick<File, 'size' | 'text'>): Promise<string>;
  exportBackup(fileName: string, serialized: string): Promise<void>;
}
export interface SharePayload {
  title: string;
  text?: string;
  url?: string;
}
export interface SharePort {
  share(payload: SharePayload): Promise<void>;
}
export type SystemBarsTheme = 'light' | 'dark';
export interface SystemBarsPort {
  setStyle(theme: SystemBarsTheme): Promise<void>;
}
export interface SplashScreenPort {
  hide(): Promise<void>;
}
export interface AppLifecyclePort {
  onBackButton(handler: (canGoBack: boolean) => boolean): Promise<() => void>;
  onAppStateChange(handler: (active: boolean) => void): () => void;
}
export interface PlatformServices {
  storage: StoragePort;
  deviceTime: DeviceTimePort;
  geolocation: GeolocationPort;
  backupFiles: BackupFilePort;
  share: SharePort;
  lifecycle: AppLifecyclePort;
  systemBars: SystemBarsPort;
  splashScreen: SplashScreenPort;
}
