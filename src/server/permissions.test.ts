import { describe, expect, it } from "vitest";

import { can, FAMILY_ACTIONS } from "./permissions";

describe("can", () => {
  it("lets a parent take every family action", () => {
    for (const action of FAMILY_ACTIONS) {
      expect(can("parent", action)).toBe(true);
    }
  });

  it("lets a child only view the family and its schedule, and leave", () => {
    const allowed = FAMILY_ACTIONS.filter((action) => can("child", action));
    expect(allowed).toEqual(["viewFamily", "leave", "viewSchedule"]);
  });

  it("lets a parent view and edit the schedule", () => {
    expect(can("parent", "viewSchedule")).toBe(true);
    expect(can("parent", "editSchedule")).toBe(true);
  });

  it("lets a child view the schedule but not edit it", () => {
    expect(can("child", "viewSchedule")).toBe(true);
    expect(can("child", "editSchedule")).toBe(false);
  });

  it.each([
    "renameFamily",
    "viewInvitations",
    "invite",
    "resendInvitation",
    "cancelInvitation",
    "removeMember",
    "editSchedule",
  ] as const)("refuses a child %s", (action) => {
    expect(can("child", action)).toBe(false);
  });
});
