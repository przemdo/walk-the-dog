import { describe, expect, it } from "vitest";

import { can, FAMILY_ACTIONS } from "./permissions";

describe("can", () => {
  it("lets a parent take every family action", () => {
    for (const action of FAMILY_ACTIONS) {
      expect(can("parent", action)).toBe(true);
    }
  });

  it("lets a child only view the family and leave it", () => {
    const allowed = FAMILY_ACTIONS.filter((action) => can("child", action));
    expect(allowed).toEqual(["viewFamily", "leave"]);
  });

  it.each([
    "viewInvitations",
    "invite",
    "resendInvitation",
    "cancelInvitation",
    "removeMember",
  ] as const)("refuses a child %s", (action) => {
    expect(can("child", action)).toBe(false);
  });
});
