import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: './',
  // navegadores de Smart TV costumam ser versões antigas do Chrome
  build: { target: ['chrome69', 'safari12'], cssTarget: ['chrome69', 'safari12'] },
})
