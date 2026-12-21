import { afterEach, describe, expect, it } from "vitest";

import { isoWeekday, slotLabel, TIMES_OF_DAY, WEEKDAYS } from "./week";

const originalTz = process.env.TZ;

afterEach(() => {
  process.env.TZ = originalTz;
});

describe("WEEKDAYS and TIMES_OF_DAY", () => {
  it("list the week from Monday and the day from morning", () => {
    expect(WEEKDAYS.map((d) => d.label)).toEqual([
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ]);
    expect(WEEKDAYS.map((d) => d.weekday)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(TIMES_OF_DAY.map((t) => t.label)).toEqual([
      "Morning",
      "Afternoon",
      "Evening",
    ]);
  });
});

describe("isoWeekday", () => {
  it("numbers a known week from Monday 1 to Sunday 7", () => {
    process.env.TZ = "UTC";
    // 2026-12-21 is a Monday.
    for (let i = 0; i < 7; i += 1) {
      const date = new Date(Date.UTC(2026, 11, 21 + i, 12));
      expect(isoWeekday(date)).toBe(i + 1);
    }
  });

  it("uses the local time zone, so one instant can be two days", () => {
    // Sunday 2026-12-27 23:30 in London is already Monday in Warsaw.
    const instant = new Date("2026-12-27T23:30:00Z");
    process.env.TZ = "Europe/London";
    expect(isoWeekday(instant)).toBe(7);
    process.env.TZ = "Europe/Warsaw";
    expect(isoWeekday(instant)).toBe(1);
  });
});

describe("slotLabel", () => {
  it("names a slot for people", () => {
    expect(slotLabel(1, "morning")).toBe("Monday morning");
    expect(slotLabel(7, "evening")).toBe("Sunday evening");
  });
});
