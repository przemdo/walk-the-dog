import { expect, type Page, test } from "@playwright/test";

import { logIn, logOut, signUp } from "./support/accounts";
import { expectSchedule, openFamilyPage } from "./support/navigation";
import { seedFamily } from "./support/seed";

function member(page: Page, name: string) {
  return page
    .getByRole("list", { name: "Members" })
    .getByRole("listitem")
    .filter({
      hasText: name,
    });
}

test.describe("Signed-in user without a family can create one", () => {
  test("home page offers to create a family, then shows its schedule", async ({
    page,
  }) => {
    await signUp(page, { name: "Alex" });

    await expect(
      page.getByRole("heading", { name: "Create your family" }),
    ).toBeVisible();
    await expect(page.getByText(/invitation email/)).toBeVisible();

    await page.getByLabel("Family name").fill("The Smiths");
    await page.getByRole("button", { name: "Create family" }).click();

    await expectSchedule(page);
    await openFamilyPage(page);
    await expect(
      page.getByRole("heading", { name: "The Smiths" }),
    ).toBeVisible();
    await expect(member(page, "Alex")).toContainText("(you)");
    await expect(member(page, "Alex")).toContainText("Parent");
  });

  test("empty name is refused", async ({ page }) => {
    await signUp(page);

    await page.getByRole("button", { name: "Create family" }).click();

    await expect(page.getByText("Enter a name for your family.")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Create your family" }),
    ).toBeVisible();
  });
});

test.describe("Members can view their own family only", () => {
  test("parent views the family", async ({ page }) => {
    const family = await seedFamily();
    await logIn(page, family.parent);
    await openFamilyPage(page);

    await expect(
      page.getByRole("heading", { name: "The Smiths" }),
    ).toBeVisible();
    await expect(member(page, "Pat")).toContainText("Parent");
    await expect(member(page, "Kid")).toContainText("Child");
  });

  test("child views the family without any controls", async ({ page }) => {
    const family = await seedFamily();
    await logIn(page, family.members[0]);
    await openFamilyPage(page);

    await expect(
      page.getByRole("heading", { name: "The Smiths" }),
    ).toBeVisible();
    await expect(member(page, "Pat")).toContainText("Parent");
    await expect(member(page, "Kid")).toContainText("(you)");
    await expect(member(page, "Kid")).toContainText("Child");

    // Parents' controls are not rendered for a child.
    await expect(page.getByRole("button", { name: /Invite/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Remove/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Rename" })).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Leave family" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Invitations" }),
    ).toHaveCount(0);
  });
});

test.describe("Parent can rename the family", () => {
  async function rename(page: Page, name: string) {
    await page.getByRole("button", { name: "Rename" }).click();
    await page.getByLabel("Family name").fill(name);
    await page.getByRole("button", { name: "Save" }).click();
  }

  test("every member sees the new name", async ({ page }) => {
    const family = await seedFamily();
    await logIn(page, family.parent);
    await openFamilyPage(page);

    await rename(page, "The Joneses");
    const heading = page.getByRole("heading", { name: "The Joneses" });
    // By role, because Next.js keeps the page just left hidden in the DOM.
    const onHome = page
      .getByRole("paragraph")
      .filter({ hasText: "The Joneses" });
    await expect(heading).toBeVisible();
    await expect(page.getByLabel("Family name")).toHaveCount(0);
    await page.getByRole("link", { name: "Back to schedule" }).click();
    await expectSchedule(page);
    await expect(onHome).toBeVisible();
    await page.goto("/family");
    await expect(heading).toBeVisible();

    await logOut(page);
    await logIn(page, family.members[0]);
    await expectSchedule(page);
    await expect(onHome).toBeVisible();
    await openFamilyPage(page);
    await expect(heading).toBeVisible();
  });

  test("an empty name is refused", async ({ page }) => {
    const family = await seedFamily();
    await logIn(page, family.parent);
    await openFamilyPage(page);

    await rename(page, "   ");
    await expect(page.getByText("Enter a name for your family.")).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole("heading", { name: "The Smiths" }),
    ).toBeVisible();
  });

  test.describe("on a small phone", () => {
    test.use({ viewport: { width: 360, height: 740 } });

    test("a long name is no wider than the viewport", async ({ page }) => {
      const longName = "W".repeat(50);
      const family = await seedFamily({ familyName: longName });
      await logIn(page, family.parent);
      const overflow = () =>
        page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );

      await expectSchedule(page);
      await expect(page.getByText(longName)).toBeVisible();
      expect(await overflow()).toBeLessThanOrEqual(0);
      await openFamilyPage(page);

      await expect(page.getByRole("heading", { name: longName })).toBeVisible();
      expect(await overflow()).toBeLessThanOrEqual(0);

      await page.getByRole("button", { name: "Rename" }).click();
      await expect(page.getByLabel("Family name")).toHaveValue(longName);
      expect(await overflow()).toBeLessThanOrEqual(0);
    });
  });
});

test.describe("Removing and leaving", () => {
  test("a parent removes a child, who then sees the create-family form", async ({
    page,
    browser,
  }, testInfo) => {
    const family = await seedFamily();
    const kid = family.members[0];

    // The child is signed in on another device.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { defaultBrowserType, ...device } = testInfo.project.use;
    const childContext = await browser.newContext({
      ...device,
      baseURL: device.baseURL ?? "http://localhost:3100",
    });
    const childPage = await childContext.newPage();
    await logIn(childPage, kid);
    await expectSchedule(childPage);

    await logIn(page, family.parent);
    await openFamilyPage(page);
    await page.getByRole("button", { name: "Remove Kid" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText("Remove Kid?");
    await dialog.getByRole("button", { name: "Remove" }).click();

    await expect(member(page, "Kid")).toHaveCount(0);
    await expect(member(page, "Pat")).toBeVisible();

    await childPage.reload();
    await expect(
      childPage.getByRole("heading", { name: "Create your family" }),
    ).toBeVisible();
    await childContext.close();
  });

  test("a child leaves the family", async ({ page }) => {
    const family = await seedFamily();
    await logIn(page, family.members[0]);
    await openFamilyPage(page);

    await page.getByRole("button", { name: "Leave family" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Leave" })
      .click();

    await expect(
      page.getByRole("heading", { name: "Create your family" }),
    ).toBeVisible();
  });

  test("the only parent can't leave", async ({ page }) => {
    const family = await seedFamily();
    await logIn(page, family.parent);
    await openFamilyPage(page);

    await page.getByRole("button", { name: "Leave family" }).click();
    const dialog = page.getByRole("alertdialog");
    await dialog.getByRole("button", { name: "Leave" }).click();

    await expect(dialog.getByRole("alert")).toHaveText(
      "A family needs at least one parent.",
    );
    await dialog.getByRole("button", { name: "Keep" }).click();
    await expect(member(page, "Pat")).toContainText("Parent");
  });
});

test.describe("The family screen has its own page", () => {
  test("Family opens the family page and Back to schedule returns", async ({
    page,
  }) => {
    const family = await seedFamily();
    await logIn(page, family.members[0]);

    await openFamilyPage(page);
    await expect(
      page.getByRole("heading", { name: "The Smiths" }),
    ).toBeVisible();
    await expect(member(page, "Pat")).toContainText("Parent");

    await page.getByRole("link", { name: "Back to schedule" }).click();
    await expect(page).toHaveURL("/");
    await expectSchedule(page);
  });

  test("a user without a family is sent to the create-family form", async ({
    page,
  }) => {
    await signUp(page);

    await page.goto("/family");

    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("heading", { name: "Create your family" }),
    ).toBeVisible();
  });

  test("a signed-out visitor is sent to the home page", async ({ page }) => {
    await page.goto("/family");

    await expect(page).toHaveURL("/");
    await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign up" })).toBeVisible();
  });
});
