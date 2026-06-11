import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// Two build inputs: the side panel page (Vue app) and the MV3 service worker.
// The service worker must land at dist/background.js because manifest.json
// references it by that exact path; shared chunks go to assets/ and are
// imported by the worker as ES modules ("type": "module" in the manifest).
export default defineConfig({
  plugins: [vue()],
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        sidepanel: 'sidepanel.html',
        background: 'src/background.ts',
      },
      output: {
        entryFileNames: (chunk) =>
          chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js',
      },
    },
  },
});
