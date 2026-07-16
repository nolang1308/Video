import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import { SplashScreen } from '@capacitor/splash-screen'
import App from './App.tsx'
import './index.scss'

// 네이티브: 어두운 배경에 맞춰 상태바 아이콘을 밝은색으로
if (Capacitor.isNativePlatform()) {
  StatusBar.setStyle({ style: Style.Dark }).catch(() => {})
  // Android: 상태바가 화면을 덮지 않도록 (safe-area로 여백 확보)
  if (Capacitor.getPlatform() === 'android') {
    StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {})
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// 앱이 그려진 뒤 스플래시를 부드럽게 숨긴다 (흰 화면 깜빡임 방지)
if (Capacitor.isNativePlatform()) {
  requestAnimationFrame(() => {
    SplashScreen.hide({ fadeOutDuration: 300 }).catch(() => {})
  })
}
