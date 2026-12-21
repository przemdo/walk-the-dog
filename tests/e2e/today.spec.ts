import { expect, type Page, test } from "@playwright/test";

import { logIn } from "./support/accounts";
import { expectSchedule } from "./support/navigation";
import { seedFamily } from "./support/seed";

// "Today" is the viewer's device's day in its own time zone. These tests
// pin the browser's clock and time zone, so they pass on any day.

function day(page: Page, name: string) {
  return page.getByRole("region", { name: new RegExp(`^${name}`) });
}

/** The names of the days whose "Today" badge is showing. */
async function markedDays(page: Page): Promise<string[]> {
  const marked: string[] = [];
  for (const name of [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ]) {
    if (await day(page, name).locator(".today-badge").isVisible()) {
      marked.push(name);
    }
  }
  return marked;
}

async function openSchedule(page: Page) {
  const family = await seedFamily({ members: [] });
  await logIn(page, family.parent);
  await expectSchedule(page);
}

test.describe("Today is marked on the schedule", () => {
  test.use({ timezoneId: "Europe/Warsaw" });

  test("on a Wednesday, only Wednesday is marked", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-23T10:00:00+01:00"));
    await openSchedule(page);

    await expect.poll(() => markedDays(page)).toEqual(["Wednesday"]);
    await expect(
      page.getByRole("heading", { level: 3, name: /^Wednesday/ }),
    ).toHaveAttribute("aria-current", "date");
    await expect(page.locator('h3[aria-current="date"]')).toHaveCount(1);
  });

  test("today is marked from the server's HTML, before any app script runs", async ({
    page,
    context,
  }) => {
    await page.clock.setFixedTime(new Date("2026-12-23T10:00:00+01:00"));
    await openSchedule(page);

    // A full load with the app's JavaScript blocked, so React never runs:
    // only the inline script can have marked the day.
    const bare = await context.newPage();
    await bare.route("**/_next/static/**/*.js", (route) => route.abort());
    await bare.goto("/");

    await expect(
      bare.locator('[data-schedule][data-today="3"]'),
    ).toBeAttached();
    await expect.poll(() => markedDays(bare)).toEqual(["Wednesday"]);
    await bare.close();
  });

  test("on a Sunday, Sunday's card is in view after the page loads", async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date("2026-12-27T18:00:00+01:00"));
    await openSchedule(page);

    await expect.poll(() => markedDays(page)).toEqual(["Sunday"]);
    await expect(day(page, "Sunday")).toBeInViewport();
  });

  test("the mark moves to the next day at midnight and when the page is shown again", async ({
    page,
  }) => {
    await page.clock.install({ time: new Date("2026-12-21T23:58:00+01:00") });
    await openSchedule(page);
    await expect.poll(() => markedDays(page)).toEqual(["Monday"]);

    // The midnight timer fires.
    await page.clock.fastForward("05:00");
    await expect.poll(() => markedDays(page)).toEqual(["Tuesday"]);

    // The phone slept; the clock jumped to Thursday without any timer.
    await page.clock.setSystemTime(new Date("2026-12-24T08:00:00+01:00"));
    await page.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    await expect.poll(() => markedDays(page)).toEqual(["Thursday"]);
  });
});

// One instant: Sunday 23:30 in London is Monday 00:30 in Warsaw.
const SUNDAY_NIGHT_IN_LONDON = new Date("2026-12-27T23:30:00Z");

test.describe("Devices in different time zones", () => {
  test.describe("in London", () => {
    test.use({ timezoneId: "Europe/London" });

    test("Sunday is marked", async ({ page }) => {
      await page.clock.setFixedTime(SUNDAY_NIGHT_IN_LONDON);
      await openSchedule(page);
      await expect.poll(() => markedDays(page)).toEqual(["Sunday"]);
    });
  });

  test.describe("in Warsaw", () => {
    test.use({ timezoneId: "Europe/Warsaw" });

    test("Monday is marked", async ({ page }) => {
      await page.clock.setFixedTime(SUNDAY_NIGHT_IN_LONDON);
      await openSchedule(page);
      await expect.poll(() => markedDays(page)).toEqual(["Monday"]);
    });
  });
});
