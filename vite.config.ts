import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Use relative base so assets, manifest, and service worker work both at / and /RHYTHM/ on GitHub Pages
export default defineConfig({
  base: './',
  plugins: [react()],
})
