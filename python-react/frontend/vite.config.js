import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The backend for this stack. The React app calls it through /api.
const BACKEND = 'http://localhost:8000';

export default defineConfig({
  plugins: [react()],
  // One .env at the repository root holds the keys for every app.
  // Only variables that start with VITE_ reach the browser, so LD_SDK_KEY never does.
  envDir: '../..',
  server: {
    port: 5174,
    strictPort: true,
    proxy: { '/api': BACKEND },
    fs: { allow: ['../..'] },
  },
});
