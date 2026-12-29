import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ScheduleView } from "@/server/schedule";
import { TIMES_OF_DAY, WEEKDAYS } from "@/server/week";

const actions = vi.hoisted(() => ({ setSlotAction: vi.fn() }));
vi.mock("@/app/actions", () => actions);

import { ScheduleScreen } from "./schedule-screen";

const members = [
  { memberId: "m1", name: "Pat" },
  { memberId: "m2", name: "Sam" },
];

function scheduleWith(
  canEdit: boolean,
  assigned: Record<string, (typeof members)[number]> = {},
): ScheduleView {
  return {
    familyName: "The Smiths",
    choreId: "c1",
    choreName: "Dog walk",
    canEdit,
    members,
    days: WEEKDAYS.map(({ weekday, label }) => ({
      weekday,
      label,
      slots: TIMES_OF_DAY.map(({ timeOfDay, label: slotName }) => ({
        timeOfDay,
        label: slotName,
        member: assigned[`${weekday}:${timeOfDay}`] ?? null,
      })),
    })),
  };
}

function day(name: string) {
  return screen.getByRole("region", { name: new RegExp(`^${name}`) });
}

beforeEach(() => {
  actions.setSlotAction.mockReset();
});

describe("ScheduleScreen", () => {
  it("lists the days from Monday, each with morning, afternoon and evening", () => {
    render(<ScheduleScreen schedule={scheduleWith(false)} />);

    expect(
      screen.getByRole("heading", { level: 2, name: "Dog walk" }),
    ).toBeInTheDocument();
    expect(screen.getByText("The Smiths")).toBeInTheDocument();
    expect(
      screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent),
    ).toEqual(WEEKDAYS.map((d) => `${d.label}Today`));
    for (const { label } of WEEKDAYS) {
      const rows = within(day(label)).getAllByRole("listitem");
      expect(rows.map((r) => r.firstChild?.textContent)).toEqual([
        "Morning",
        "Afternoon",
        "Evening",
      ]);
    }
  });

  it("shows a child names and 'Needs someone', with no form controls", () => {
    const { container } = render(
      <ScheduleScreen
        schedule={scheduleWith(false, { "2:evening": members[1] })}
      />,
    );

    const tuesday = within(day("Tuesday")).getAllByRole("listitem");
    expect(tuesday[2]).toHaveTextContent("EveningSam");
    expect(tuesday[0]).toHaveTextContent("MorningNeeds someone");
    expect(within(tuesday[0]).getByText("Needs someone")).toHaveAttribute(
      "data-empty",
      "true",
    );
    expect(within(tuesday[2]).getByText("Sam")).not.toHaveAttribute(
      "data-empty",
    );
    expect(screen.getAllByText("Needs someone")).toHaveLength(20);
    expect(container.querySelectorAll("select, button, input")).toHaveLength(0);
  });

  it("gives a parent a picker on every slot with each member and 'Needs someone'", () => {
    render(
      <ScheduleScreen
        schedule={scheduleWith(true, { "1:morning": members[1] })}
      />,
    );

    const pickers = screen.getAllByRole("combobox");
    expect(pickers).toHaveLength(21);
    const monday = screen.getByRole("combobox", { name: "Monday morning" });
    expect(monday).toHaveValue("m2");
    expect(monday).not.toHaveAttribute("data-empty");
    expect(
      within(monday)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Needs someone", "Pat", "Sam"]);
    expect(
      screen.getByRole("combobox", { name: "Sunday evening" }),
    ).toHaveAttribute("data-empty", "true");
  });

  it("shows the choice while the server is saving it", async () => {
    let finish: (value: { error?: string }) => void = () => {};
    actions.setSlotAction.mockReturnValue(
      new Promise((resolve) => (finish = resolve)),
    );
    render(<ScheduleScreen schedule={scheduleWith(true)} />);
    const picker = screen.getByRole("combobox", { name: "Wednesday morning" });

    await userEvent.selectOptions(picker, "m1");

    expect(picker).toHaveValue("m1");
    expect(picker).toHaveAttribute("aria-busy", "true");
    expect(actions.setSlotAction).toHaveBeenCalledWith({
      choreId: "c1",
      weekday: 3,
      timeOfDay: "morning",
      memberId: "m1",
    });
    await act(async () => finish({}));
  });

  it("clears a slot by choosing 'Needs someone'", async () => {
    actions.setSlotAction.mockResolvedValue({});
    render(
      <ScheduleScreen
        schedule={scheduleWith(true, { "3:morning": members[1] })}
      />,
    );

    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Wednesday morning" }),
      "",
    );

    expect(actions.setSlotAction).toHaveBeenCalledWith(
      expect.objectContaining({ weekday: 3, memberId: null }),
    );
  });

  it("reverts and explains when the server refuses", async () => {
    actions.setSlotAction.mockResolvedValue({
      error: "Only a parent can do that.",
    });
    render(<ScheduleScreen schedule={scheduleWith(true)} />);
    const picker = screen.getByRole("combobox", { name: "Friday afternoon" });

    await userEvent.selectOptions(picker, "m2");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Only a parent can do that.",
    );
    expect(picker).toHaveValue("");
  });
});
