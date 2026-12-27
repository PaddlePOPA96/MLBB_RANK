import { createRequire } from 'node:module';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const require = createRequire(import.meta.url);
const { verifyKey } = require('./scripts/verify-build.js');
verifyKey();

export default defineConfig({
  plugins: [react()],
  base: '/',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:3456',
      '/icons': 'http://127.0.0.1:3456',
      '/bg': 'http://127.0.0.1:3456',
    },
  },
});
