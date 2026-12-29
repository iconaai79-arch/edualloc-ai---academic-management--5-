import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.eduai.tv',
  appName: 'EduAI Smart TV',
  webDir: 'dist-tv',
  android: {
    allowMixedContent: false,
    backgroundColor: '#020617',
  },
  server: {
    allowNavigation: [
      'portal.eduai.co.ke',
      '*.eduai.co.ke',
      'eduai.co.ke',
      'api.qrserver.com',
    ],
  },
};

export default config;
