import { act, render, renderHook, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ScheduleView } from "@/server/schedule";
import { TIMES_OF_DAY, WEEKDAYS } from "@/server/week";

vi.mock("@/app/actions", () => ({ setSlotAction: vi.fn() }));

import { ScheduleScreen } from "./schedule-screen";
import { TODAY_SCRIPT, useIsoWeekday } from "./today";

// Local times: the unit tests run in the machine's time zone, and "today"
// is always the local day, so these dates are built from local parts.
const MONDAY_LATE = new Date(2026, 11, 21, 23, 59, 0);
const WEDNESDAY = new Date(2026, 11, 23, 9, 0, 0);
const SUNDAY = new Date(2026, 11, 27, 18, 0, 0);

const schedule: ScheduleView = {
  choreId: "c1",
  choreName: "Dog walk",
  familyName: "The Smiths",
  canEdit: false,
  members: [],
  days: WEEKDAYS.map(({ weekday, label }) => ({
    weekday,
    label,
    slots: TIMES_OF_DAY.map(({ timeOfDay, label: slotName }) => ({
      timeOfDay,
      label: slotName,
      member: null,
    })),
  })),
};

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useIsoWeekday", () => {
  it("moves to the next day at midnight", () => {
    vi.useFakeTimers({ now: MONDAY_LATE });
    const { result } = renderHook(() => useIsoWeekday());
    expect(result.current).toBe(1);

    act(() => {
      vi.advanceTimersByTime(2 * 60 * 1000);
    });

    expect(result.current).toBe(2);
  });

  it("rechecks the day when the page is shown again", () => {
    vi.useFakeTimers({ now: MONDAY_LATE });
    const { result } = renderHook(() => useIsoWeekday());
    expect(result.current).toBe(1);

    // The phone slept through the timer; the clock jumped to Wednesday.
    vi.setSystemTime(WEDNESDAY);
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(result.current).toBe(3);
  });

  it("is null on the server, so no day is marked there", () => {
    function Probe() {
      return <span>{String(useIsoWeekday())}</span>;
    }
    expect(renderToString(<Probe />)).toContain("null");
  });
});

describe("today on the schedule", () => {
  it("marks only today's card and heading", () => {
    vi.useFakeTimers({ now: WEDNESDAY });
    const { container } = render(<ScheduleScreen schedule={schedule} />);

    expect(container.querySelector("[data-schedule]")).toHaveAttribute(
      "data-today",
      "3",
    );
    const current = screen
      .getAllByRole("heading", { level: 3 })
      .filter((h) => h.getAttribute("aria-current") === "date");
    expect(current.map((h) => h.id)).toEqual(["day-3"]);
  });

  it("scrolls today's card into view when it is below the fold", () => {
    vi.useFakeTimers({ now: SUNDAY });
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      function (this: Element) {
        const below = this.getAttribute("data-weekday") === "7";
        return { top: below ? 2000 : 0, bottom: below ? 2200 : 0 } as DOMRect;
      },
    );

    render(<ScheduleScreen schedule={schedule} />);

    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "start" });
  });

  it("doesn't scroll when today's card is already in view", () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 21, 9) });
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;

    render(<ScheduleScreen schedule={schedule} />);

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("is painted by the inline script before React runs", () => {
    vi.useFakeTimers({ now: SUNDAY });
    const root = document.createElement("section");
    root.id = "schedule-root";
    document.body.append(root);

    new Function(TODAY_SCRIPT("schedule-root"))();

    expect(root).toHaveAttribute("data-today", "7");
    root.remove();
  });

  it("puts the inline script in the server's HTML", () => {
    const html = renderToString(<ScheduleScreen schedule={schedule} />);
    // The script type differs by environment; jsdom counts as a browser.
    expect(html).toMatch(/<script type="[^"]+">.*data-today/);
    expect(html).not.toMatch(/data-today="/);
  });
});
