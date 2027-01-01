import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Two builds of the same app:
//  - default: the real phone app (Capacitor wraps ./dist into the APK)
//  - TARGET=web: a viewing copy served by the website at /m/ (phone frame on computers)
const web = process.env.TARGET === 'web';

export default defineConfig({
  plugins: [react()],
  resolve: { dedupe: ['react', 'react-dom', 'react-router'] }, // the pieces shared with ../src must use this package's React
  envDir: '..', // the public Supabase keys live in ../.env.production
  base: web ? '/m/' : './',
  define: { __WEB__: JSON.stringify(web) },
  build: {
    outDir: web ? '../public/m' : 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 900,
  },
  server: { port: 5190 },
});
