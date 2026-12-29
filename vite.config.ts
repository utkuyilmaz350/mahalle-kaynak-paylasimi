import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // Göreli yol: site GitHub Pages'te /<depo-adı>/ altında da çalışsın
  base: './',
  plugins: [react(), tailwindcss()],
  test: { environment: 'node' },
})
