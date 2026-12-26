import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/app/',
  build: {
    outDir: '../public/app',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:3456',
      '/icons': 'http://127.0.0.1:3456',
      '/overlay': 'http://127.0.0.1:3456',
      '/login': 'http://127.0.0.1:3456',
    },
  },
});
