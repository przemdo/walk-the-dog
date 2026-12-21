/** The two roles a family member can have. */
export const FAMILY_ROLES = ["parent", "child"] as const;

export type FamilyRole = (typeof FAMILY_ROLES)[number];

export function isFamilyRole(value: unknown): value is FamilyRole {
  return FAMILY_ROLES.includes(value as FamilyRole);
}

/** How a role is shown to people: "Parent" or "Child". */
export function roleLabel(role: FamilyRole): string {
  return role === "parent" ? "Parent" : "Child";
}
