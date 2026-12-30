import { expect, type Page, test } from "@playwright/test";

import { logIn, logOut, SLOW_AUTH_TIMEOUT } from "./support/accounts";
import { expectSchedule, openFamilyPage } from "./support/navigation";
import { seedFamily, seedSlot, seedUser } from "./support/seed";

const NEW_PASSWORD = "a-brand-new-password";

/** From the home page, opens the profile through the "Profile" link. */
async function openProfile(page: Page) {
  await page.getByRole("link", { name: "Profile" }).click();
  await expect(page).toHaveURL("/profile");
  await expect(
    page.getByRole("heading", { name: "Your profile" }),
  ).toBeVisible();
}

function status(page: Page) {
  return page.getByRole("main").getByRole("status");
}

async function changePassword(
  page: Page,
  current: string,
  next: string,
  repeated = next,
) {
  await page.getByLabel("Current password").fill(current);
  await page.getByLabel("New password", { exact: true }).fill(next);
  await page.getByLabel("Repeat new password").fill(repeated);
  await page.getByRole("button", { name: "Change password" }).click();
}

function overflow(page: Page) {
  return page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
}

test.describe("Signed-in user has a profile page", () => {
  for (const who of ["parent", "child", "user without a family"] as const) {
    test(`a ${who} sees their own name and read-only email`, async ({
      page,
    }) => {
      let user;
      if (who === "user without a family") {
        user = await seedUser("Nobody");
      } else {
        const family = await seedFamily();
        user = who === "parent" ? family.parent : family.members[0];
      }
      await logIn(page, user);
      await openProfile(page);

      await expect(page.getByLabel("Email")).toHaveValue(user.email);
      await expect(page.getByLabel("Email")).not.toBeEditable();
      await expect(page.getByLabel("Your name")).toHaveValue(user.name);
      await expect(page.getByLabel("Your name")).toBeEditable();
      await expect(page.getByLabel("Current password")).toBeEditable();

      await page.getByRole("link", { name: "Back to home" }).click();
      await expect(page).toHaveURL("/");
      if (who === "user without a family") {
        await expect(
          page.getByRole("heading", { name: "Create your family" }),
        ).toBeVisible();
      } else {
        await expectSchedule(page);
      }
    });
  }

  test("a signed-out visitor is sent to the home page", async ({ page }) => {
    await page.goto("/profile");

    await expect(page).toHaveURL("/");
    await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign up" })).toBeVisible();
  });
});

test.describe("User can change their name", () => {
  test("a child's new name shows on the schedule and the family page", async ({
    page,
  }) => {
    const family = await seedFamily();
    await seedSlot(family, family.members[0], 5, "morning");
    await logIn(page, family.members[0]);
    await expectSchedule(page);
    const friday = page.getByRole("region", { name: /^Friday/ });
    await expect(friday).toContainText("Kid");

    await openProfile(page);
    await page.getByLabel("Your name").fill("Sam");
    await page.getByRole("button", { name: "Save name" }).click();
    await expect(status(page)).toHaveText("Your name has been saved.");

    await page.getByRole("link", { name: "Back to home" }).click();
    await expect(friday).toContainText("Sam");
    await expect(friday).not.toContainText("Kid");
    await openFamilyPage(page);
    const members = page.getByRole("list", { name: "Members" });
    await expect(members).toContainText("Sam (you)");
    await expect(members).not.toContainText("Kid");
  });

  test("an empty name is refused", async ({ page }) => {
    const user = await seedUser("Alex");
    await logIn(page, user);
    await openProfile(page);

    await page.getByLabel("Your name").fill("   ");
    await page.getByRole("button", { name: "Save name" }).click();
    await expect(page.getByText("Enter your name.")).toBeVisible();

    await page.reload();
    await expect(page.getByLabel("Your name")).toHaveValue("Alex");
  });
});

test.describe("User can change their password", () => {
  test("a wrong current password is refused", async ({ page }) => {
    await logIn(page, await seedUser("Alex"));
    await openProfile(page);

    await changePassword(page, "wrong-password", NEW_PASSWORD);

    await expect(page.getByText("Current password is incorrect.")).toBeVisible({
      timeout: SLOW_AUTH_TIMEOUT,
    });
  });

  test("a new password repeated differently is refused", async ({ page }) => {
    const user = await seedUser("Alex");
    await logIn(page, user);
    await openProfile(page);

    await changePassword(page, user.password, NEW_PASSWORD, "something-else");

    await expect(
      page.getByText("The new passwords don't match."),
    ).toBeVisible();
    await expect(status(page)).toHaveCount(0);
  });

  test("a change signs out other devices and replaces the old password", async ({
    page,
    browser,
  }, testInfo) => {
    // Several password hashes in a row, each deliberately slow.
    test.slow();
    const { email, password } = await seedUser("Alex");
    await logIn(page, { email });
    await expect(page.getByRole("button", { name: "Log out" })).toBeVisible({
      timeout: SLOW_AUTH_TIMEOUT,
    });

    // The same user is signed in on another device.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { defaultBrowserType, ...device } = testInfo.project.use;
    const otherContext = await browser.newContext({
      ...device,
      baseURL: device.baseURL ?? "http://localhost:3100",
    });
    const otherPage = await otherContext.newPage();
    await logIn(otherPage, { email });
    await expect(
      otherPage.getByRole("button", { name: "Log out" }),
    ).toBeVisible({ timeout: SLOW_AUTH_TIMEOUT });

    await openProfile(page);
    await changePassword(page, password, NEW_PASSWORD);
    await expect(status(page)).toContainText(
      "Your password has been changed.",
      { timeout: SLOW_AUTH_TIMEOUT },
    );

    await page.reload();
    await expect(page.getByLabel("Email")).toHaveValue(email);
    await otherPage.reload();
    await expect(otherPage.getByRole("link", { name: "Log in" })).toBeVisible();
    await otherContext.close();

    await logOut(page);
    await logIn(page, { email, password });
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "Email or password is incorrect",
      { timeout: SLOW_AUTH_TIMEOUT },
    );
    await logIn(page, { email, password: NEW_PASSWORD });
    await expect(page.getByRole("button", { name: "Log out" })).toBeVisible({
      timeout: SLOW_AUTH_TIMEOUT,
    });
  });
});

test.describe("on a small phone", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test("the home and profile pages are no wider than the viewport", async ({
    page,
  }) => {
    const family = await seedFamily();
    await logIn(page, family.parent);
    await expectSchedule(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);

    await openProfile(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
});
