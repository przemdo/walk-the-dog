import { expect, type Page, test } from "@playwright/test";

import { logIn } from "./support/accounts";
import { expectSchedule, openFamilyPage } from "./support/navigation";
import { seedFamily, seedSlot } from "./support/seed";

/** One day's card on the schedule. */
function day(page: Page, name: string) {
  return page.getByRole("region", { name: new RegExp(`^${name}`) });
}

/** One slot's row within a day's card, e.g. Monday / Morning. */
function slotRow(page: Page, dayName: string, slot: string) {
  return day(page, dayName).getByRole("listitem").filter({ hasText: slot });
}

test.describe("The weekly dog-walk schedule", () => {
  test("a new family sees the Dog walk week with every slot needing someone", async ({
    page,
  }) => {
    const family = await seedFamily({ members: [] });
    await logIn(page, family.parent);
    await expectSchedule(page);

    const headings = page.getByRole("heading", { level: 3 });
    await expect(headings).toHaveText([
      /^Monday/,
      /^Tuesday/,
      /^Wednesday/,
      /^Thursday/,
      /^Friday/,
      /^Saturday/,
      /^Sunday/,
    ]);
    const pickers = page.getByRole("combobox");
    await expect(pickers).toHaveCount(21);
    for (const picker of await pickers.all()) {
      await expect(picker).toHaveValue("");
      await expect(picker).toHaveAttribute("data-empty", "true");
    }
    await expect(
      day(page, "Monday").getByRole("listitem").locator("> span:first-child"),
    ).toHaveText(["Morning", "Afternoon", "Evening"]);
  });

  test("a parent assigns a child to a slot, which stays after a reload, then clears it", async ({
    page,
  }) => {
    const family = await seedFamily({
      members: [{ name: "Sam", role: "child" }],
    });
    await logIn(page, family.parent);
    await expectSchedule(page);

    const monday = page.getByRole("combobox", { name: "Monday morning" });
    await monday.selectOption({ label: "Sam" });
    await expect(monday).not.toHaveAttribute("aria-busy");

    await page.reload();
    await expect(monday).toHaveValue(/.+/);
    await expect(monday.locator("option:checked")).toHaveText("Sam");

    await monday.selectOption({ label: "Needs someone" });
    await expect(monday).not.toHaveAttribute("aria-busy");
    await page.reload();
    await expect(monday).toHaveValue("");
    await expect(monday).toHaveAttribute("data-empty", "true");
  });

  test("a child sees the parent's assignments and no slot controls", async ({
    page,
  }) => {
    const family = await seedFamily({
      members: [{ name: "Sam", role: "child" }],
    });
    const sam = family.members[0];
    await seedSlot(family, family.parent, 2, "evening");
    await seedSlot(family, sam, 5, "morning");
    await logIn(page, sam);
    await expectSchedule(page);

    await expect(slotRow(page, "Tuesday", "Evening")).toContainText("Pat");
    await expect(slotRow(page, "Friday", "Morning")).toContainText("Sam");
    await expect(slotRow(page, "Friday", "Afternoon")).toContainText(
      "Needs someone",
    );
    await expect(page.getByRole("combobox")).toHaveCount(0);
    await expect(page.getByRole("main").getByRole("textbox")).toHaveCount(0);
  });

  test.describe("on a small phone", () => {
    test.use({ viewport: { width: 360, height: 740 } });

    test("the schedule is no wider than the viewport", async ({ page }) => {
      const family = await seedFamily({
        members: [{ name: "Alexandra-Josephine", role: "child" }],
      });
      await seedSlot(family, family.members[0], 3, "afternoon");
      await logIn(page, family.parent);
      await expectSchedule(page);

      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      for (const name of ["Monday", "Sunday"]) {
        await expect(day(page, name).getByRole("listitem")).toHaveCount(3);
      }
    });
  });
});

test.describe("Slots of a member who leaves the family become empty", () => {
  test("a parent removes a child holding two slots, which then need someone", async ({
    page,
  }) => {
    const family = await seedFamily({
      members: [{ name: "Sam", role: "child" }],
    });
    const sam = family.members[0];
    await seedSlot(family, sam, 1, "morning");
    await seedSlot(family, sam, 4, "evening");
    await logIn(page, family.parent);
    await expectSchedule(page);
    const mondayMorning = page.getByRole("combobox", {
      name: "Monday morning",
    });
    const thursdayEvening = page.getByRole("combobox", {
      name: "Thursday evening",
    });
    await expect(mondayMorning.locator("option:checked")).toHaveText("Sam");
    await expect(thursdayEvening.locator("option:checked")).toHaveText("Sam");

    await openFamilyPage(page);
    await page.getByRole("button", { name: "Remove Sam" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Remove" })
      .click();
    await expect(page.getByRole("button", { name: "Remove Sam" })).toHaveCount(
      0,
    );
    await page.getByRole("link", { name: "Back to schedule" }).click();

    await expectSchedule(page);
    for (const slot of [mondayMorning, thursdayEvening]) {
      await expect(slot).toHaveValue("");
      await expect(slot).toHaveAttribute("data-empty", "true");
    }
    // Sam is no longer offered.
    await expect(mondayMorning.locator("option")).toHaveText([
      "Needs someone",
      "Pat",
    ]);
  });
});
