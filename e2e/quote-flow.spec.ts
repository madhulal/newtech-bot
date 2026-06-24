import { expect, test } from "@playwright/test";
import {
  BROKER_STORAGE_STATE,
  EXISTING_CUSTOMER_NAME,
  EXISTING_CUSTOMER_PHONE,
} from "./credentials";

test.use({ storageState: BROKER_STORAGE_STATE });

test.describe("New quote request + comparison + recommend", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL("/");
  });

  test("looking up an existing phone number autofills the customer", async ({ page }) => {
    await page.getByLabel("Phone").fill(EXISTING_CUSTOMER_PHONE);
    await page.getByRole("button", { name: "Look up" }).click();

    await expect(page.getByText("Existing customer found.")).toBeVisible();
    await expect(page.getByLabel("Full name")).toHaveValue(EXISTING_CUSTOMER_NAME);
    await expect(page.getByLabel("Date of birth")).toHaveValue("1988-03-14");
  });

  test("looking up an unknown phone number reports no match", async ({ page }) => {
    await page.getByLabel("Phone").fill("0500000000");
    await page.getByRole("button", { name: "Look up" }).click();

    await expect(page.getByText("No existing customer")).toBeVisible();
  });

  test("submitting a new request returns results from both connectors", async ({ page }) => {
    await page.getByLabel("Phone").fill(EXISTING_CUSTOMER_PHONE);
    await page.getByRole("button", { name: "Look up" }).click();
    await expect(page.getByText("Existing customer found.")).toBeVisible();

    await page.getByLabel("Tier").selectOption("standard");
    await page.getByLabel("Sum insured (AED)").fill("100000");
    await page.getByLabel("Dependents").fill("1");

    await page.getByRole("button", { name: "Get quotes" }).click();

    // Takaful Emarat's simulated latency is the slow path (3-6s); give the
    // comparison page room to land before asserting on its contents.
    await expect(page).toHaveURL(/\/quotes\/.+/, { timeout: 15_000 });
    await expect(page.getByText("Qatar Insurance (simulated)")).toBeVisible();
    await expect(page.getByText("Takaful Emarat (simulated)")).toBeVisible();
    await expect(page.getByText(EXISTING_CUSTOMER_NAME)).toBeVisible();
    await expect(page.getByText("v1")).toBeVisible();
  });

  test("a needs_review result is visually distinct and has no recommend button", async ({
    page,
  }) => {
    // Takaful Emarat flags ~1 in 5 calls for review and is itself slow
    // (3-6s simulated latency); retrying several submissions to observe one
    // deterministically needs more than the default 30s test budget.
    test.setTimeout(120_000);

    let sawNeedsReview = false;

    for (let attempt = 0; attempt < 8 && !sawNeedsReview; attempt++) {
      await page.goto("/");
      await page.getByLabel("Phone").fill(EXISTING_CUSTOMER_PHONE);
      await page.getByRole("button", { name: "Look up" }).click();
      await expect(page.getByText("Existing customer found.")).toBeVisible();
      await page.getByLabel("Sum insured (AED)").fill("100000");
      await page.getByRole("button", { name: "Get quotes" }).click();
      await expect(page).toHaveURL(/\/quotes\/.+/, { timeout: 15_000 });

      if (await page.getByText("Needs manual review").isVisible()) {
        sawNeedsReview = true;
        const row = page.locator("tr", { hasText: "Needs manual review" });
        await expect(row).toBeVisible();
        // needs_review rows don't offer a recommend action
        await expect(row.getByRole("button", { name: "Mark as recommended" })).toHaveCount(0);
      }
    }

    expect(sawNeedsReview).toBe(true);
  });

  test("marking a result as recommended updates the row", async ({ page }) => {
    await page.getByLabel("Phone").fill(EXISTING_CUSTOMER_PHONE);
    await page.getByRole("button", { name: "Look up" }).click();
    await expect(page.getByText("Existing customer found.")).toBeVisible();
    await page.getByLabel("Sum insured (AED)").fill("150000");
    await page.getByRole("button", { name: "Get quotes" }).click();
    await expect(page).toHaveURL(/\/quotes\/.+/, { timeout: 15_000 });

    const qicRow = page.locator("tr", { hasText: "Qatar Insurance (simulated)" });
    await qicRow.getByRole("button", { name: "Mark as recommended" }).click();

    // The button posts, then calls router.refresh() to re-fetch the server
    // component — allow more than the default 5s for that round trip.
    await expect(qicRow.getByText("✓ Recommended")).toBeVisible({ timeout: 10_000 });
  });

  test("a brand-new phone number creates a new customer on submit", async ({ page }) => {
    const newPhone = `05${Math.floor(10_000_000 + Math.random() * 89_999_999)}`;

    await page.getByLabel("Phone").fill(newPhone);
    await page.getByRole("button", { name: "Look up" }).click();
    await expect(page.getByText("No existing customer")).toBeVisible();

    await page.getByLabel("Full name").fill("New Walkthrough Customer");
    await page.getByLabel("Date of birth").fill("1995-06-20");
    await page.getByLabel("Sum insured (AED)").fill("80000");

    await page.getByRole("button", { name: "Get quotes" }).click();
    await expect(page).toHaveURL(/\/quotes\/.+/, { timeout: 15_000 });
    await expect(page.getByText("New Walkthrough Customer")).toBeVisible();
  });
});
