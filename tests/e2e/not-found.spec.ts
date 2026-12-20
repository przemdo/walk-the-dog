import { expect, test } from "@playwright/test";

test.describe("Unknown pages show a not-found page", () => {
  test("visitor opens a missing page", async ({ page }) => {
    const response = await page.goto("/this-page-does-not-exist");

    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: "Page not found" }),
    ).toBeVisible();

    const homeLink = page.getByRole("link", { name: "Go to the home page" });
    await expect(homeLink).toHaveAttribute("href", "/");

    await homeLink.click();
    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Walk the Dog" }),
    ).toBeVisible();
  });
});
