import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.helmology.almanac',
  appName: 'Helm Almanac',
  webDir: 'dist',
  plugins: {
    SystemBars: {
      insetsHandling: 'native',
    },
  },
};

export default config;
