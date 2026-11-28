import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// One file configures the production build (Vite) and the unit tests (Vitest).
// Unit tests never use the network, real timers or a browser; `make test-unit` runs them.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'src',
          environment: 'jsdom',
          include: ['src/**/*.test.{ts,tsx}'],
        },
      },
      {
        test: {
          name: 'scripts',
          environment: 'node',
          include: ['scripts/**/*.test.mjs'],
          testTimeout: 30000,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      // Unit-only coverage of authored code under src/; generated API types are not authored.
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/api/generated/**'],
      reporter: ['text', 'json-summary'],
      reportsDirectory: 'coverage',
    },
  },
});
