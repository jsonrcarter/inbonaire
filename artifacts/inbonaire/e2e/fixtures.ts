import { test as base, expect } from "@playwright/test";

/**
 * Extended Playwright test that automatically bypasses the DevAccessGate
 * PIN prompt on every page navigation.
 *
 * The DevAccessGate (dev-access-gate.tsx) checks `sessionStorage` for
 * "inbonaire_dev_access" === "true" before rendering the rest of the app.
 * We inject this flag via addInitScript so it is set before any React
 * scripts run, regardless of which page the test navigates to.
 */
export const test = base.extend<object>({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      sessionStorage.setItem("inbonaire_dev_access", "true");
    });
    await use(page);
  },
});

export { expect };
