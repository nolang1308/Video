import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.example.video',
  appName: 'DOTORY DOWNLOADER',
  webDir: 'dist',
  plugins: {
    // 네이티브에서 CORS 제약 없이 HTTP 요청 (트위터 API 호출에 필요)
    CapacitorHttp: {
      enabled: true,
    },
    // 시작 스플래시 — 앱(JS) 준비되면 main.tsx에서 직접 숨긴다
    SplashScreen: {
      launchAutoHide: false,
      backgroundColor: '#0d0f17',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
      splashFullScreen: true,
      splashImmersive: true,
    },
  },
};

export default config;
