import { expect, test } from "@playwright/test";
import {
  BROKER_STORAGE_STATE,
  EXISTING_CUSTOMER_NAME,
  EXISTING_CUSTOMER_PHONE,
} from "./credentials";

test.use({ storageState: BROKER_STORAGE_STATE });

test.describe("History", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("submitting a request makes it appear in history", async ({ page }) => {
    await page.getByLabel("Phone").fill(EXISTING_CUSTOMER_PHONE);
    await page.getByRole("button", { name: "Look up" }).click();
    await expect(page.getByText("Existing customer found.")).toBeVisible();
    await page.getByLabel("Sum insured (AED)").fill("90000");
    await page.getByRole("button", { name: "Get quotes" }).click();
    await expect(page).toHaveURL(/\/quotes\/.+/, { timeout: 15_000 });

    await page.goto("/history");
    await expect(page.getByText(EXISTING_CUSTOMER_NAME).first()).toBeVisible();
  });

  test("filtering history by phone narrows the list", async ({ page }) => {
    await page.goto(`/history?phone=${EXISTING_CUSTOMER_PHONE}`);
    const rows = page.locator("li");
    const count = await rows.count();
    for (let i = 0; i < count; i++) {
      await expect(rows.nth(i)).toContainText(EXISTING_CUSTOMER_NAME);
    }
  });

  test("filtering history by an unmatched phone returns an empty list", async ({ page }) => {
    await page.goto("/history?phone=0599999999999");
    await expect(page.locator("li")).toHaveCount(0);
  });

  test("filtering history by customer name works", async ({ page }) => {
    await page.goto(`/history?customerName=${encodeURIComponent(EXISTING_CUSTOMER_NAME)}`);
    await expect(page.getByText(EXISTING_CUSTOMER_NAME).first()).toBeVisible();
  });
});
