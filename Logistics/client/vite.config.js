/* global process */
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// The app calls /api/logistics, /api/pickup and /api/delivery.
// Vite forwards each one to the real server and removes the prefix,
// so the browser only talks to one address and CORS is never a problem.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  const forward = (prefix, target) => ({
    target,
    changeOrigin: true,
    rewrite: (path) => path.replace(new RegExp(`^${prefix}`), ''),
  })

  const proxy = {
    '/api/logistics': forward('/api/logistics', env.LOGISTICS_TARGET || 'http://localhost:3001'),
    '/api/pickup': forward('/api/pickup', env.PICKUP_TARGET || 'http://localhost:3003'),
    '/api/delivery': forward('/api/delivery', env.DELIVERY_TARGET || 'http://localhost:3002'),
  }

  return {
    devtools: {
      // Remove this `apply` property to enable devtools for build as well
      apply: 'serve',
    },
    plugins: [react()],
    server: { proxy },
    preview: { proxy },
  }
})
