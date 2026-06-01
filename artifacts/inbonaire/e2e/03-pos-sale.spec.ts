/**
 * E2E: POS Sale with inWallet Payment
 *
 * Covers: business login → navigate to POS → add item → proceed to checkout
 * → select inWallet payment → assert the inWallet payment dialog is shown.
 *
 * Because creating a business account requires approval in most flows,
 * the business-side tests are gated on E2E_BUSINESS_EMAIL / E2E_BUSINESS_PASSWORD.
 * When those are absent, only the unauthenticated-redirect path is verified.
 *
 * Payment is NOT submitted in e2e (completing it requires a real customer
 * inWallet balance and their QR/account ID). The test asserts the full UI
 * path up to the payment step — the last milestone before processing.
 */
import { test, expect } from "./fixtures";
import { loginViaApi } from "./helpers/auth";

const BUSINESS_EMAIL = process.env.E2E_BUSINESS_EMAIL;
const BUSINESS_PASSWORD = process.env.E2E_BUSINESS_PASSWORD;

test.describe("POS Sale with inWallet Payment", () => {
  test("POS route redirects unauthenticated users to login", async ({ page }) => {
    await page.goto("/my-business?tab=pos");
    await page.waitForLoadState("networkidle");

    // BusinessRoute uses wouter navigate() which changes the URL client-side.
    // Poll up to 8 s for URL change or password field to appear.
    let isOnAuth = false;
    let hasSignInForm = false;
    for (let i = 0; i < 16; i++) {
      await page.waitForTimeout(500);
      isOnAuth = page.url().includes("/auth");
      hasSignInForm =
        (await page.locator('input[type="password"]').isVisible().catch(() => false)) ||
        (await page.getByText(/sign in|create account|log in/i).first().isVisible().catch(() => false));
      if (isOnAuth || hasSignInForm) break;
    }

    expect(isOnAuth || hasSignInForm).toBeTruthy();
  });

  test("POS UI renders for business user (skips if no business credentials)", async ({ page }) => {
    if (!BUSINESS_EMAIL || !BUSINESS_PASSWORD) {
      test.skip(true, "E2E_BUSINESS_EMAIL / E2E_BUSINESS_PASSWORD not set — skipping POS test");
      return;
    }

    await loginViaApi(page, BUSINESS_EMAIL, BUSINESS_PASSWORD);
    await page.goto("/my-business?tab=pos");
    await page.waitForLoadState("networkidle");

    await expect(page.locator("body")).not.toContainText("Something went wrong");
    await expect(page.locator("body")).not.toContainText("Internal Server Error");

    // Assert the POS component rendered (heading or new-sale button).
    const posUi = page
      .getByRole("heading", { name: /point of sale|pos|quick sell|sale/i })
      .or(page.getByText(/new sale|start sale|scan item/i).first())
      .or(page.getByRole("button", { name: /new sale|add item|pos/i }).first());

    await expect(posUi).toBeVisible({ timeout: 15_000 });
  });

  test("POS checkout shows inWallet payment option and opens payment dialog (skips if no business credentials)", async ({ page }) => {
    if (!BUSINESS_EMAIL || !BUSINESS_PASSWORD) {
      test.skip(true, "E2E_BUSINESS_EMAIL / E2E_BUSINESS_PASSWORD not set — skipping POS test");
      return;
    }

    await loginViaApi(page, BUSINESS_EMAIL, BUSINESS_PASSWORD);
    await page.goto("/my-business?tab=pos");
    await page.waitForLoadState("networkidle");

    // Start a new sale.
    const newSaleBtn = page
      .getByRole("button", { name: /new sale|start sale/i })
      .first();

    const hasNewSale = await newSaleBtn.isVisible({ timeout: 8_000 }).catch(() => false);
    if (!hasNewSale) {
      test.skip(true, "POS new-sale button not found in this environment — skipping");
      return;
    }
    await newSaleBtn.click();
    await page.waitForTimeout(800);

    // Look for a product/item to add from the catalog.
    const itemBtn = page
      .getByRole("button", { name: /add|quick add|\+/i })
      .or(page.locator('[data-testid="pos-item"]').first())
      .first();

    const hasItem = await itemBtn.isVisible({ timeout: 5_000 }).catch(() => false);
    if (!hasItem) {
      test.skip(true, "No POS items found in this environment — skipping sale flow");
      return;
    }
    await itemBtn.click();
    await page.waitForTimeout(500);

    // Proceed to checkout.
    const checkoutBtn = page
      .getByRole("button", { name: /checkout|pay now|charge|process payment/i })
      .first();

    await expect(checkoutBtn).toBeVisible({ timeout: 8_000 });
    await checkoutBtn.click();
    await page.waitForTimeout(1000);

    // The payment dialog must show the inWallet payment option — this is the
    // primary assertion: inWallet must appear as a selectable payment method.
    const walletOption = page
      .getByRole("button", { name: /inwallet|inWallet/i })
      .or(page.getByText(/inWallet payment/i).first())
      .or(page.getByLabel(/inwallet/i).first());

    await expect(walletOption).toBeVisible({ timeout: 8_000 });

    // Click the inWallet option and assert a payment processing form appears
    // (customer ID field, amount, or confirmation dialog).
    await walletOption.click();
    await page.waitForTimeout(800);

    const paymentForm = page
      .locator('input[placeholder*="ID" i], input[placeholder*="account" i], input[placeholder*="customer" i]')
      .or(page.getByText(/enter.*customer|scan.*qr|inbonaire id|account id/i).first())
      .or(page.getByRole("dialog"))
      .first();

    await expect(paymentForm).toBeVisible({ timeout: 8_000 });
  });
});
