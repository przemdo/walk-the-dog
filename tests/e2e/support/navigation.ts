import { expect, type Page } from "@playwright/test";

import { SLOW_AUTH_TIMEOUT } from "./accounts";

/** Waits for the schedule, the home page of every member. */
export async function expectSchedule(page: Page): Promise<void> {
  await expect(
    page.getByRole("heading", { level: 2, name: "Dog walk" }),
  ).toBeVisible({ timeout: SLOW_AUTH_TIMEOUT });
}

/** From the schedule, opens the family page through the "Family" link. */
export async function openFamilyPage(page: Page): Promise<void> {
  await expectSchedule(page);
  await page.getByRole("link", { name: "Family" }).click();
  await expect(page).toHaveURL("/family");
  await expect(page.getByRole("heading", { name: "Members" })).toBeVisible();
}
