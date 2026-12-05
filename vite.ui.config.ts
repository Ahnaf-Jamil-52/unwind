import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));

// Standalone UI preview: runs the client in a normal browser with the mock API,
// without the Devvit runtime. Use `npm run dev:ui`.
export default defineConfig({
  root: resolve(here, 'src/client'),
  plugins: [react()],
  define: { 'import.meta.env.VITE_UNWIND_MOCK': JSON.stringify('1') },
  server: { port: 5173, open: false },
  build: {
    outDir: resolve(here, 'dist/ui-preview'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        splash: resolve(here, 'src/client/splash.html'),
        game: resolve(here, 'src/client/game.html'),
      },
    },
  },
});
