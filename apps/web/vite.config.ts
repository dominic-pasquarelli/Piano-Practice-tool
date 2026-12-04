import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Relative base so the same build loads from a web server and from Electron's file:// URL.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5173, strictPort: true },
});
