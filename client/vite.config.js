import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const apiPort = process.env.API_PORT || 8787

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: { rollupOptions: { input: { main: 'index.html', world: 'world.html' } } },      // world.html: the game
  server: {
    proxy: {
      '/api': `http://localhost:${apiPort}`,
    },
  },
})
