import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "fs";

const BASE_URL = process.env.E2E_BASE_URL || "http://localhost:80";

// Allow an env override for the Chromium binary; otherwise let Playwright
// use its own managed browser (no hardcoded Nix store path).
const NIX_CHROMIUM = process.env.PLAYWRIGHT_NIX_CHROMIUM || "";
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
  (NIX_CHROMIUM && existsSync(NIX_CHROMIUM) ? NIX_CHROMIUM : undefined);

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: "list",

  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "off",
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },

  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        launchOptions: { executablePath },
      },
    },
  ],

  timeout: 60_000,
});
