import { defineConfig } from '@playwright/test';

/**
 * The suite drives the built app in a real browser, because nothing else can:
 * no test on the build machine ever runs the editor, the preview or an export.
 * One worker, because every test shares the browser's localStorage.
 */
export default defineConfig({
  testDir: './tests',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 402, height: 874 },
    trace: 'retain-on-failure'
  },
  /* One literal address on both sides, never "localhost": Vite's preview would
     listen on localhost, which a runner resolves to ::1 first, while the poll
     below asks for the IPv4 address — the suite then waits out its whole timeout
     for a server that is already running. */
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
    timeout: 240_000
  }
});
