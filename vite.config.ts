import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  build: {
    rollupOptions: {
      output: {
        // Bibliotecas em pacotes próprios: mudam pouco e ficam em cache no navegador.
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (/[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/.test(id)) return 'react'
          if (id.includes('radix-ui') || id.includes('@radix-ui')) return 'radix'
          if (id.includes('@tanstack')) return 'tanstack'
          if (id.includes('date-fns')) return 'date-fns'
        },
      },
    },
  },
})
