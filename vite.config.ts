import { defineConfig } from 'vite';

// Three pages: the research demo (index.html), the example playground and the anytime VM demo.
// Relative asset paths, so the build works under the /gfl/ GitHub Pages subpath.
export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        playground: 'playground.html',
        vm: 'vm.html',
      },
    },
  },
});
