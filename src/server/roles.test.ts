import { describe, expect, it } from "vitest";

import { FAMILY_ROLES, isFamilyRole, roleLabel } from "./roles";

describe("roles", () => {
  it("has exactly parent and child", () => {
    expect(FAMILY_ROLES).toEqual(["parent", "child"]);
  });

  it("recognises only the family roles", () => {
    expect(isFamilyRole("parent")).toBe(true);
    expect(isFamilyRole("child")).toBe(true);
    expect(isFamilyRole("owner")).toBe(false);
    expect(isFamilyRole(undefined)).toBe(false);
  });

  it("labels roles for display", () => {
    expect(roleLabel("parent")).toBe("Parent");
    expect(roleLabel("child")).toBe("Child");
  });
});
