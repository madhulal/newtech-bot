import { expect, request, test } from "@playwright/test";
import {
  BASE_URL,
  BROKER_STORAGE_STATE,
  EXISTING_CUSTOMER_PHONE,
  MANAGER_STORAGE_STATE,
} from "./credentials";

test.describe("Audit log RBAC — manager", () => {
  test.use({ storageState: MANAGER_STORAGE_STATE });

  test("manager sees the Audit Log nav link and can view entries", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Audit Log" })).toBeVisible();

    await page.getByRole("link", { name: "Audit Log" }).click();
    await expect(page).toHaveURL("/admin/audit");
    await expect(page.getByRole("heading", { name: "Audit log" })).toBeVisible();
    await expect(page.getByText("login").first()).toBeVisible();
  });
});

test.describe("Audit log RBAC — broker", () => {
  test.use({ storageState: BROKER_STORAGE_STATE });

  test("broker does not see the Audit Log nav link", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Audit Log" })).not.toBeVisible();
  });

  test("broker hitting /admin/audit directly sees a forbidden message, not the log", async ({
    page,
  }) => {
    await page.goto("/admin/audit");
    await expect(page.getByText(/forbidden/i)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Audit log" })).not.toBeVisible();
  });

  test("broker hitting the audit API directly gets 403", async ({ page }) => {
    const res = await page.request.get("/api/admin/audit");
    expect(res.status()).toBe(403);
  });

  test("audit entries never contain raw PII", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Phone").fill(EXISTING_CUSTOMER_PHONE);
    await page.getByRole("button", { name: "Look up" }).click();
    await expect(page.getByText("Existing customer found.")).toBeVisible();
    await page.getByLabel("Sum insured (AED)").fill("100000");
    await page.getByRole("button", { name: "Get quotes" }).click();
    await expect(page).toHaveURL(/\/quotes\/.+/, { timeout: 15_000 });

    // Read the audit log as the manager — a separate identity from the
    // broker who just submitted the quote — via an independent API context.
    const managerApi = await request.newContext({
      baseURL: BASE_URL,
      storageState: MANAGER_STORAGE_STATE,
    });
    const res = await managerApi.get("/api/admin/audit");
    const body = (await res.json()) as { entries: { details: string | null }[] };
    const allDetails = body.entries.map((e) => e.details ?? "").join(" ");
    await managerApi.dispose();

    expect(allDetails).not.toContain(EXISTING_CUSTOMER_PHONE);
    expect(allDetails).not.toContain("1988-03-14");
    expect(allDetails).not.toMatch(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  });
});
