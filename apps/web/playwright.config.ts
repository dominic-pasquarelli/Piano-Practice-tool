import { defineConfig, devices } from '@playwright/test';

/**
 * Browser smoke tests for the web app. They drive the computer-keyboard and on-screen (pointer)
 * note sources, so no MIDI device or sound card is needed.
 * Runs its own dev server on 5174 so it does not clash with `pnpm dev` on 5173.
 */
const PORT = 5174;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    viewport: { width: 1360, height: 1000 },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1360, height: 1000 } } }],
  webServer: {
    // --bypass-lock: Vite allows one dev server per project by default; this lets tests run beside `pnpm dev`.
    command: `vite --port ${PORT} --strictPort --bypass-lock`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
