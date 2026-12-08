import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Vite config for the SmartRelief SL admin and teacher portals.
// - react(): JSX + Fast Refresh during development.
// - tailwindcss(): Tailwind v4 runs as a Vite plugin, so no postcss.config is needed.
// - server.proxy: during `npm run dev`, calls to /api are forwarded to the Express
//   server on :5000. This avoids CORS issues and means the client code can always
//   use relative URLs like /api/teachers.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    css: false,
    env: { VITE_USE_MOCKS: 'true' },
  },
});
