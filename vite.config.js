import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/',
  build: {
    rollupOptions: {
      output: {
        // libraries in their own files: they change rarely, so browsers keep them cached between updates
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/.test(id)) return 'vendor-react';
          if (id.includes('@supabase')) return 'vendor-supabase';
          if (/framer-motion|motion-dom|motion-utils/.test(id)) return 'vendor-motion';
          if (/i18next/.test(id)) return 'vendor-i18n';
          return undefined;
        },
      },
    },
  },
})
