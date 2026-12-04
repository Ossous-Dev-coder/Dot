import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const { DOT_API_PROXY_TARGET } = loadEnv(mode, process.cwd(), 'DOT_API_')

  const target = new URL(DOT_API_PROXY_TARGET || 'https://localhost:7165')
  // ASP.NET Core uses a self-signed certificate for loopback HTTPS in development.
  const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(target.hostname)

  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        '/api': {
          target: target.href,
          changeOrigin: true,
          secure: target.protocol !== 'https:' || !isLoopback,
        },
      },
    },
  }
})