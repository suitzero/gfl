import { defineConfig } from 'vite';

// Two pages: the research demo (index.html) and the example playground.
// Relative asset paths, so the build works under the /gfl/ GitHub Pages subpath.
export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        playground: 'playground.html',
      },
    },
  },
});
