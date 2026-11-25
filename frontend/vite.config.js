import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { fileURLToPath } from 'url'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  const rawBase = String(env.VITE_BASE || '/').trim() || '/'
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`

  return {
    base,
    plugins: [react()],
    server: {
      proxy: {
        '/auth': {
          target: String(env.VITE_DEV_PROXY_TARGET || 'https://panel.mylink-tech-website.ru'),
          changeOrigin: true,
          secure: true,
        },
        '/api': {
          target: String(env.VITE_DEV_PROXY_TARGET || 'https://panel.mylink-tech-website.ru'),
          changeOrigin: true,
          secure: true,
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(path.dirname(fileURLToPath(import.meta.url)), './src'),
      },
    },
  }
})
