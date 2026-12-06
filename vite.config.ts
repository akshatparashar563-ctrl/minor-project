import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiProxyTarget = (env.VITE_DEV_API_PROXY_TARGET || 'http://127.0.0.1:3002').replace(/\/+$/, '')

  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: '0.0.0.0',
      proxy: {
        '/api': { target: apiProxyTarget, changeOrigin: true },
        '/socket.io': { target: apiProxyTarget, ws: true, changeOrigin: true },
      },
    },
  }
})
