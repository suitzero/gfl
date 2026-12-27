import { defineConfig } from 'vite';

// Four pages: the research demo (index.html), the example playground, the anytime VM demo and the GFL-Spatial benchmark.
// Relative asset paths, so the build works under the /gfl/ GitHub Pages subpath.
export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        playground: 'playground.html',
        vm: 'vm.html',
        bench: 'bench.html',
      },
    },
  },
});
