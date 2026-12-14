import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' lets you host the built files in any folder (cPanel, Netlify, S3, etc.)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1500 },
});
