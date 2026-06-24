import { expect, test } from "@playwright/test";
import { BROKER_STORAGE_STATE, EXISTING_CUSTOMER_PHONE } from "./credentials";

test.use({ storageState: BROKER_STORAGE_STATE });

test.describe("Resubmit with changes", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("resubmitting with a changed sum insured creates a linked v2 with a different premium", async ({
    page,
  }) => {
    await page.getByLabel("Phone").fill(EXISTING_CUSTOMER_PHONE);
    await page.getByRole("button", { name: "Look up" }).click();
    await expect(page.getByText("Existing customer found.")).toBeVisible();
    await page.getByLabel("Tier").selectOption("standard");
    await page.getByLabel("Sum insured (AED)").fill("100000");
    await page.getByRole("button", { name: "Get quotes" }).click();
    await expect(page).toHaveURL(/\/quotes\/(?<id>.+)/, { timeout: 15_000 });

    const v1Url = page.url();
    const v1Id = new URL(v1Url).pathname.split("/").pop();
    const v1Premium = await page
      .locator("tr", { hasText: "Qatar Insurance (simulated)" })
      .locator("td")
      .nth(3)
      .textContent();

    await page.getByRole("link", { name: "Resubmit with changes" }).click();
    await expect(page.getByRole("heading", { name: "Resubmit with changes" })).toBeVisible();

    // Form should be pre-filled from the original request.
    await expect(page.getByLabel("Sum insured (AED)")).toHaveValue("100000");

    await page.getByLabel("Sum insured (AED)").fill("500000");
    await page.getByRole("button", { name: "Get quotes" }).click();
    await expect(page).toHaveURL(/\/quotes\/.+/, { timeout: 15_000 });

    const v2Id = new URL(page.url()).pathname.split("/").pop();
    expect(v2Id).not.toBe(v1Id);

    await expect(page.getByText("v2")).toBeVisible();
    await expect(page.getByRole("link", { name: `request #${v1Id}` })).toBeVisible();

    const v2Premium = await page
      .locator("tr", { hasText: "Qatar Insurance (simulated)" })
      .locator("td")
      .nth(3)
      .textContent();
    expect(v2Premium).not.toBe(v1Premium);
  });

  test("a resubmit chain shows up correctly in history", async ({ page }) => {
    await page.getByLabel("Phone").fill(EXISTING_CUSTOMER_PHONE);
    await page.getByRole("button", { name: "Look up" }).click();
    await expect(page.getByText("Existing customer found.")).toBeVisible();
    await page.getByLabel("Sum insured (AED)").fill("120000");
    await page.getByRole("button", { name: "Get quotes" }).click();
    await expect(page).toHaveURL(/\/quotes\/.+/, { timeout: 15_000 });
    const v1Id = new URL(page.url()).pathname.split("/").pop();

    await page.getByRole("link", { name: "Resubmit with changes" }).click();
    await page.getByLabel("Sum insured (AED)").fill("220000");
    await page.getByRole("button", { name: "Get quotes" }).click();
    await expect(page).toHaveURL(/\/quotes\/.+/, { timeout: 15_000 });

    await page.goto("/history");
    // A specific link back to the v1 request proves the chain is correctly
    // cross-linked — scoped to v1Id rather than the generic "resubmit of"
    // text, since other tests in the suite create their own resubmit chains
    // against the same shared customer/DB.
    await expect(page.getByRole("link", { name: `request #${v1Id}` })).toBeVisible();
  });
});
