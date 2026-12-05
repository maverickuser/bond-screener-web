import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/**
 * SITE_HEADERS are the production response headers of LLD 6, from the file the CloudFront
 * response-headers policy reads (infra/application/site-headers.json). `vite preview` serves the
 * build with them, so the Playwright suite runs under the production CSP (I-WEB-13).
 */
export const SITE_HEADERS: Readonly<Record<string, string>> = JSON.parse(
  readFileSync(new URL('./infra/application/site-headers.json', import.meta.url), 'utf8'),
) as Record<string, string>;

// One file configures the production build (Vite) and the unit tests (Vitest).
// Unit tests never use the network, real timers or a browser; `make test-unit` runs them.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  // As CloudFront serves the site: the headers of LLD 6 and no CORS header (the API is same-origin).
  preview: {
    headers: { ...SITE_HEADERS },
    cors: false,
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
