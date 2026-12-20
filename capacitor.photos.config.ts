import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.eduai.photos',
  appName: 'EduAI Photo Studio',
  webDir: 'dist',
  server: {
    url: 'https://portal.eduai.co.ke/?view=photos',
    allowNavigation: [
      'portal.eduai.co.ke',
      'portal.edual.co.ke',
      'files.eduai.co.ke',
      '*.eduai.co.ke',
      '*.edual.co.ke',
      'eduai.co.ke',
      'edual.co.ke'
    ]
  }
};

export default config;
