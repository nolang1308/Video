import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // 웹 개발 모드(npm run dev)에서 CORS 우회용 프록시.
    // 네이티브 빌드에서는 CapacitorHttp가 직접 호출하므로 프록시 불필요.
    proxy: {
      '/syndication': {
        target: 'https://cdn.syndication.twimg.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/syndication/, ''),
      },
    },
  },
})
