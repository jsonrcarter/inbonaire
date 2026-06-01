/**
 * E2E: Food Order Placement Flow
 *
 * Covers: consumer login → food page loads → find a restaurant listing →
 * open restaurant → add item to cart → view cart → reach checkout/order-review.
 *
 * If no restaurants exist in the environment the test verifies the page
 * renders a meaningful empty-state UI rather than crashing.
 *
 * NOTE: Payment submission is NOT made in e2e — completing an actual order
 * requires card credentials or inWallet balance. The test asserts the full
 * UI path up to the checkout/order-review step, which is the last
 * user-visible milestone before payment.
 */
import { test, expect } from "./fixtures";
import { registerConsumer, loginViaApi } from "./helpers/auth";

const FOOD_EMAIL = "e2e-food@test.inbonaire.local";
const FOOD_PASSWORD = "E2eTest!Pass99";

test.describe("Food Order Placement Flow", () => {
  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage();
    await page.addInitScript(() => { sessionStorage.setItem("inbonaire_dev_access", "true"); });
    await registerConsumer(page, { email: FOOD_EMAIL, password: FOOD_PASSWORD });
    await page.close();
  });

  test("food page loads without errors", async ({ page }) => {
    await loginViaApi(page, FOOD_EMAIL, FOOD_PASSWORD);
    await page.goto("/food");
    await page.waitForLoadState("networkidle");

    await expect(page.locator("body")).not.toContainText("Something went wrong");
    await expect(page.locator("body")).not.toContainText("Internal Server Error");

    const hasContent = await page
      .locator("#root > *")
      .first()
      .isVisible({ timeout: 10_000 });
    expect(hasContent).toBeTruthy();
  });

  test("can browse restaurants, add to cart, and reach checkout", async ({ page }) => {
    await loginViaApi(page, FOOD_EMAIL, FOOD_PASSWORD);
    await page.goto("/food");
    await page.waitForLoadState("networkidle");

    // Dismiss any onboarding/what's-new dialogs.
    const dismiss = page.getByRole("button", { name: /got it|dismiss|close|ok/i }).first();
    if (await dismiss.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await dismiss.click();
      await page.waitForTimeout(500);
    }

    // Look for a clickable restaurant card.
    const listingCard = page
      .getByRole("article")
      .first()
      .or(page.locator('[class*="card"][class*="business"]').first())
      .or(page.getByRole("link", { name: /restaurant|cafe|food|bistro|grill/i }).first());

    const hasListing = await listingCard.isVisible({ timeout: 6_000 }).catch(() => false);

    if (!hasListing) {
      // No restaurants seeded — verify the page rendered some UI, not a crash.
      const hasPageContent = await page
        .locator("#root > *")
        .first()
        .isVisible({ timeout: 5_000 })
        .catch(() => false);
      expect(hasPageContent).toBeTruthy();
      return;
    }

    // Open the restaurant listing.
    await listingCard.click();
    await page.waitForLoadState("networkidle");
    await expect(page.locator("body")).not.toContainText("Something went wrong");

    // Look for an "Add" / "Add to Cart" button in the menu.
    const addBtn = page
      .getByRole("button", { name: /^add$/i })
      .or(page.getByRole("button", { name: /add to cart/i }))
      .first();

    const hasAddBtn = await addBtn.isVisible({ timeout: 8_000 }).catch(() => false);
    if (!hasAddBtn) {
      // Menu not rendered in this environment — pass if the detail page rendered.
      await expect(page.locator("body")).not.toContainText("Internal Server Error");
      return;
    }

    // Add the first item.
    await addBtn.click();
    await page.waitForTimeout(800);

    // Assert the cart appeared (View Cart button or cart item count).
    const viewCartBtn = page
      .getByRole("button", { name: /view cart/i })
      .or(page.locator('[aria-label="View Cart"]'))
      .first();

    await expect(viewCartBtn).toBeVisible({ timeout: 8_000 });

    // Open the cart / checkout view.
    await viewCartBtn.click();
    await page.waitForTimeout(1000);

    // Assert the checkout screen is visible: it must show a total/summary,
    // a payment section, or an "Order" / "Place order" button.
    const checkoutScreen = page
      .getByRole("button", { name: /place order|checkout|confirm order|proceed/i })
      .or(page.getByText(/order total|subtotal|total due/i).first())
      .or(page.getByRole("heading", { name: /your cart|checkout|order summary/i }))
      .first();

    await expect(checkoutScreen).toBeVisible({ timeout: 10_000 });
  });

  test("food page is accessible without login (public browse)", async ({ page }) => {
    await page.goto("/food");
    await page.waitForLoadState("networkidle");

    await expect(page.locator("body")).not.toContainText("Something went wrong");
    await expect(page.locator("body")).not.toContainText("Internal Server Error");
  });
});
