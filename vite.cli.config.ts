import { defineConfig } from 'vite';

// Bundles the command-line tool for plain Node. The web app uses Vite's defaults.
export default defineConfig({
  publicDir: false,
  build: {
    ssr: 'src/cli/main.ts',
    outDir: 'dist-cli',
    target: 'node20',
    rollupOptions: { output: { entryFileNames: 'gfl.js', banner: '#!/usr/bin/env node', inlineDynamicImports: true } },
  },
});
