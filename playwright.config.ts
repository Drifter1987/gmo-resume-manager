import { defineConfig, devices } from '@playwright/test';

const PHONE = { width: 402, height: 874 };

/**
 * The suite drives the built app in a real browser, because nothing else can:
 * no test on the build machine ever runs the editor, the preview or an export.
 * One worker, because every test shares the browser's localStorage.
 *
 * Two engines, because the app behaves differently in each and one of them is the
 * one that matters here: Chromium hands a blob over as a download and offers its own
 * install dialog, while WebKit is Safari's engine — the share sheet instead of a
 * download, no install prompt at all, and no File System Access picker.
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
    viewport: PHONE,
    trace: 'retain-on-failure'
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: PHONE } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport: PHONE } }
  ],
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

