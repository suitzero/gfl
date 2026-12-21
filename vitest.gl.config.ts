import { defineConfig } from 'vitest/config';

// Tests that need a real browser with WebGL 2. Run with `npm run test:gl`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.gltest.ts'],
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
