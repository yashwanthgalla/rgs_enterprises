import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { visualizer } from 'rollup-plugin-visualizer'

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  plugins: [
    react(),
    process.env.ANALYZE === 'true' && visualizer({ filename: 'dist/stats.html', open: false }),
  ],
  build: { chunkSizeWarningLimit: 600 },
})
