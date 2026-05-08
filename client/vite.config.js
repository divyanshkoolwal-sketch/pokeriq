import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3001',
        ws: true,
        changeOrigin: true,
      },
    },
  },
  define: {
    // xrpl.js needs global defined in browser context
    global: 'globalThis',
  },
  resolve: {
    alias: {
      // Polyfill Node built-ins used by xrpl.js in browser
      events: 'events',
      stream: 'stream-browserify',
      crypto: 'crypto-browserify',
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'framer-motion'],
          xrpl: ['xrpl'],
          socket: ['socket.io-client'],
        },
      },
    },
  },
  optimizeDeps: {
    include: ['events', 'socket.io-client'],
  },
});
