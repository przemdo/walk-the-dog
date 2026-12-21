import type { FamilyRole } from "./roles";

/** Everything a member can try to do with their family. */
export const FAMILY_ACTIONS = [
  "viewFamily",
  "leave",
  "viewInvitations",
  "invite",
  "resendInvitation",
  "cancelInvitation",
  "removeMember",
] as const;

export type FamilyAction = (typeof FAMILY_ACTIONS)[number];

/** Actions every member may take: seeing the family and leaving it. */
const EVERY_MEMBER: ReadonlySet<FamilyAction> = new Set([
  "viewFamily",
  "leave",
]);

/**
 * The one place that decides what a role may do. Parents may do everything;
 * children may only view the family and leave it. Every module function in
 * src/server checks this on the server before acting.
 */
export function can(role: FamilyRole, action: FamilyAction): boolean {
  if (role === "parent") return true;
  return EVERY_MEMBER.has(action);
}
