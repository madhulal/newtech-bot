import { expect, test } from "@playwright/test";
import { BROKER_CREDENTIALS, MANAGER_CREDENTIALS } from "./credentials";
import { login, logout } from "./helpers";

test.describe("Authentication", () => {
  test("logging in with correct broker credentials redirects to the dashboard", async ({
    page,
  }) => {
    await login(page, BROKER_CREDENTIALS.email, BROKER_CREDENTIALS.password);
    await expect(page).toHaveURL("/");
    await expect(page.getByText("Demo Broker")).toBeVisible();
    await expect(page.getByText("(broker)")).toBeVisible();
  });

  test("logging in with correct manager credentials redirects to the dashboard", async ({
    page,
  }) => {
    await login(page, MANAGER_CREDENTIALS.email, MANAGER_CREDENTIALS.password);
    await expect(page).toHaveURL("/");
    await expect(page.getByText("Demo Manager")).toBeVisible();
    await expect(page.getByText("(manager)")).toBeVisible();
  });

  test("logging in with an incorrect password shows an error and stays on /login", async ({
    page,
  }) => {
    await login(page, BROKER_CREDENTIALS.email, "wrong-password");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText(/invalid email or password/i)).toBeVisible();
  });

  test("logging in with an unknown email shows an error", async ({ page }) => {
    await login(page, "nobody@example.com", "whatever-password");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText(/invalid email or password/i)).toBeVisible();
  });

  test("the OAuth button row is not shown when no OAuth provider is configured", async ({
    page,
  }) => {
    await page.goto("/login");
    await expect(page.getByText("Or sign in with:")).not.toBeVisible();
  });

  test("signing out returns to the login page and blocks the dashboard again", async ({ page }) => {
    await login(page, BROKER_CREDENTIALS.email, BROKER_CREDENTIALS.password);
    await expect(page).toHaveURL("/");
    await logout(page);
    await expect(page).toHaveURL(/\/login/);

    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe("Route protection (logged out)", () => {
  const protectedPaths = ["/", "/history", "/admin/audit", "/quotes/some-id"];

  for (const path of protectedPaths) {
    test(`unauthenticated request to ${path} redirects to /login`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login/);
    });
  }

  test("the login page itself is reachable while logged out", async ({ page }) => {
    const response = await page.goto("/login");
    expect(response?.status()).toBe(200);
  });

  test("unauthenticated API requests are redirected to /login by proxy.ts", async ({ request }) => {
    // proxy.ts (Next.js 16's renamed "middleware" convention) intercepts
    // every route except /login and /api/auth/** before the route handler's
    // own auth()/401 check ever runs, so an unauthenticated request is
    // redirected (307), not given a bare 401.
    const res = await request.get("/api/quotes", { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(res.headers().location).toContain("/login");
  });
});
