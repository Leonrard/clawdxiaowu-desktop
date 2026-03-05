import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 8080,
    host: '0.0.0.0',
    allowedHosts: ['crawdxiaowu.com'],
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true
      }
    },
    fs: {
      allow: ['..']
    }
  },
  resolve: {
    alias: {
      '/downloads': path.resolve(__dirname, '../downloads')
    }
  }
});
