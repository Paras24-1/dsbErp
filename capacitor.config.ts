import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.jobwork.erp',
  appName: 'JOBWORK ERP',
  webDir: 'mobile-web',
  server: {
    url: 'https://jobwork-erp-henna.vercel.app',
    cleartext: false,
    allowNavigation: ['jobwork-erp-henna.vercel.app'],
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#0a0e1a',
  },
};

export default config;
