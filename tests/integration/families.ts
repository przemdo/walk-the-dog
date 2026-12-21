import type { Auth } from "@/server/auth";
import type { FamilyRole } from "@/server/roles";

import { signUpUser, type TestUser } from "./auth";

export type TestFamily = { familyId: string; parent: TestUser };

/** Signs up a parent and creates their family through Better Auth. */
export async function createFamilyWithParent(
  auth: Auth,
  { name = "The Smiths", parentName = "Pat" } = {},
): Promise<TestFamily> {
  const parent = await signUpUser(auth, { name: parentName });
  const created = await auth.api.createOrganization({
    headers: parent.headers,
    body: { name, slug: `family-${crypto.randomUUID()}` },
  });
  return { familyId: created.id, parent };
}

/** Signs up a user and adds them to a family directly (server-only call). */
export async function addMember(
  auth: Auth,
  familyId: string,
  role: FamilyRole,
  name = role === "child" ? "Kid" : "Second Parent",
): Promise<TestUser & { memberId: string }> {
  const member = await signUpUser(auth, { name });
  const added = await auth.api.addMember({
    body: { userId: member.id, role, organizationId: familyId },
  });
  return { ...member, memberId: added!.id };
}
