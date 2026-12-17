import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.gymvision.app',
  appName: 'GymVision',
  webDir: 'out',
  server: {
    androidScheme: 'https',
  },
};

export default config;
