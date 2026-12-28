import { defineConfig } from 'vite';

// Pages: the photo search (index.html), the example playground, the anytime VM demo, the GFL-Spatial benchmark
// the character-budget results and the tiny games (carts).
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
        budget: 'budget.html',
        games: 'games.html',
      },
    },
  },
});
