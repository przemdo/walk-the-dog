import { expect, test } from "@playwright/test";

import { logIn, signUp } from "./support/accounts";
import { expectSchedule } from "./support/navigation";
import { seedFamily } from "./support/seed";

test.describe("Home page is served", () => {
  test("visitor opens the root URL", async ({ page }) => {
    const response = await page.goto("/");

    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { level: 1, name: "Walk the Dog" }),
    ).toBeVisible();
  });

  test("signed-out visitor sees how to get in", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      "/login",
    );
    await expect(page.getByRole("link", { name: "Sign up" })).toHaveAttribute(
      "href",
      "/signup",
    );
    await expect(page.getByRole("link", { name: "Profile" })).toHaveCount(0);
  });

  test("signed-out visitor sees the Sign up link's outline", async ({
    page,
  }) => {
    await page.goto("/");

    const borderColor = await page
      .getByRole("link", { name: "Sign up" })
      .evaluate((link) => getComputedStyle(link).borderTopColor);
    expect(borderColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(borderColor).not.toBe("transparent");
  });

  test("signed-in user opens the root URL", async ({ page }) => {
    const family = await seedFamily();
    await logIn(page, family.parent);
    await expectSchedule(page);
    await page.goto("/");

    await expect(
      page.getByRole("heading", { level: 1, name: "Walk the Dog" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Log in" })).toHaveCount(0);
    await expectSchedule(page);
    await expect(page.getByText(family.familyName)).toBeVisible();
    // An outline button, like "Log out" next to it.
    const profileBorder = await page
      .getByRole("link", { name: "Profile" })
      .evaluate((link) => getComputedStyle(link).borderTopColor);
    expect(profileBorder).not.toBe("rgba(0, 0, 0, 0)");
    expect(profileBorder).not.toBe("transparent");
    await expect(page.getByRole("link", { name: "Family" })).toHaveAttribute(
      "href",
      "/family",
    );
    await expect(page.getByRole("link", { name: "Profile" })).toHaveAttribute(
      "href",
      "/profile",
    );
  });

  test("signed-in user without a family opens the root URL", async ({
    page,
  }) => {
    await signUp(page);
    await page.goto("/");

    await expect(
      page.getByRole("heading", { level: 1, name: "Walk the Dog" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Create your family" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Family" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Profile" })).toHaveAttribute(
      "href",
      "/profile",
    );
  });
});

test.describe("Layout is usable on phones", () => {
  test.describe("on a small phone", () => {
    test.use({ viewport: { width: 360, height: 740 } });

    test("page content is no wider than the viewport", async ({ page }) => {
      await page.goto("/");

      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });

  test.describe("on a desktop browser", () => {
    test.use({
      viewport: { width: 1280, height: 800 },
      isMobile: false,
      hasTouch: false,
    });

    test("content is shown in a centered column", async ({ page }) => {
      await page.goto("/");

      const box = await page.getByRole("main").boundingBox();
      expect(box).not.toBeNull();
      const { x, width } = box!;
      expect(width).toBeLessThan(640);
      // Equal space on both sides, within a pixel of rounding.
      expect(Math.abs(x - (1280 - (x + width)))).toBeLessThanOrEqual(1);
    });
  });
});
