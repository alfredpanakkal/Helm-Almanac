import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.helmology.almanac',
  appName: 'Helm Almanac',
  webDir: 'dist',
  plugins: {
    App: { disableBackButtonHandler: true },
    SplashScreen: {
      launchAutoHide: false,
      backgroundColor: '#0E1210',
      showSpinner: false,
    },
    SystemBars: {
      insetsHandling: 'native',
      style: 'LIGHT',
    },
  },
};

export default config;
