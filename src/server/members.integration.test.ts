import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { getDb } from "@/db/client";
import { family_member } from "@/db/schema";

import { createTestAuth } from "../../tests/integration/auth";
import {
  addMember,
  createFamilyWithParent,
} from "../../tests/integration/families";
import { callAuth } from "../../tests/integration/http";

import { getMyFamily, leave, removeMember } from "./families";

async function setup() {
  const { auth } = createTestAuth();
  const family = await createFamilyWithParent(auth, { parentName: "Pat" });
  const [parentMember] = await getDb()
    .select()
    .from(family_member)
    .where(eq(family_member.userId, family.parent.id));
  return { auth, ...family, parentMemberId: parentMember.id };
}

async function isMember(userId: string): Promise<boolean> {
  const rows = await getDb()
    .select()
    .from(family_member)
    .where(eq(family_member.userId, userId));
  return rows.length > 0;
}

describe("removeMember", () => {
  it("lets a parent remove a child, who keeps their account but loses the family", async () => {
    const { auth, familyId, parent } = await setup();
    const child = await addMember(auth, familyId, "child");

    expect(
      await removeMember(parent.headers, child.memberId, { auth }),
    ).toEqual({ ok: true });

    expect(await isMember(child.id)).toBe(false);
    expect(await getMyFamily(child.headers, { auth })).toEqual({
      ok: true,
      family: null,
    });
    const view = await getMyFamily(parent.headers, { auth });
    expect(view.ok && view.family?.members.map((m) => m.name)).toEqual(["Pat"]);
  });

  it("lets a parent remove another parent", async () => {
    const { auth, familyId, parent } = await setup();
    const other = await addMember(auth, familyId, "parent");

    const result = await removeMember(parent.headers, other.memberId, { auth });

    expect(result.ok).toBe(true);
    expect(await isMember(other.id)).toBe(false);
  });

  it("forbids a child, through the module and the plugin route", async () => {
    const { auth, familyId, parentMemberId, parent } = await setup();
    const child = await addMember(auth, familyId, "child");
    const sibling = await addMember(auth, familyId, "child", "Sibling");

    const viaModule = await removeMember(child.headers, sibling.memberId, {
      auth,
    });
    const viaRoute = await callAuth(auth, "/organization/remove-member", {
      headers: child.headers,
      body: { memberIdOrEmail: sibling.memberId, organizationId: familyId },
    });
    // Aimed at the only parent, the plugin's last-parent check answers first.
    const atParent = await callAuth(auth, "/organization/remove-member", {
      headers: child.headers,
      body: { memberIdOrEmail: parentMemberId, organizationId: familyId },
    });

    expect(viaModule).toMatchObject({ ok: false, status: 403 });
    // Better Auth 1.7.31 answers this with 401 rather than 403.
    expect(viaRoute.status).toBe(401);
    expect(viaRoute.json).toMatchObject({
      code: "YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER",
    });
    expect(atParent.status).toBeGreaterThanOrEqual(400);
    expect(await isMember(sibling.id)).toBe(true);
    expect(await isMember(parent.id)).toBe(true);
  });

  it("refuses to remove the only parent through the plugin route", async () => {
    const { auth, familyId, parentMemberId, parent } = await setup();

    const viaRoute = await callAuth(auth, "/organization/remove-member", {
      headers: parent.headers,
      body: { memberIdOrEmail: parentMemberId, organizationId: familyId },
    });

    expect(viaRoute.status).toBe(400);
    expect(viaRoute.json).toMatchObject({
      code: "YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER",
    });
    expect(await isMember(parent.id)).toBe(true);
  });

  it("refuses removing yourself through the module", async () => {
    const { auth, parentMemberId, parent } = await setup();

    expect(
      await removeMember(parent.headers, parentMemberId, { auth }),
    ).toMatchObject({ ok: false, code: "CANNOT_REMOVE_SELF" });
    expect(await isMember(parent.id)).toBe(true);
  });

  it("can't reach another family's members, through the module or the route", async () => {
    const { auth, familyId } = await setup();
    const child = await addMember(auth, familyId, "child");
    const other = await createFamilyWithParent(auth, { name: "Others" });

    const viaModule = await removeMember(other.parent.headers, child.memberId, {
      auth,
    });
    const viaRoute = await callAuth(auth, "/organization/remove-member", {
      headers: other.parent.headers,
      body: { memberIdOrEmail: child.memberId, organizationId: familyId },
    });

    expect(viaModule).toMatchObject({ ok: false, status: 404 });
    expect(viaRoute.status).toBeGreaterThanOrEqual(400);
    expect(await isMember(child.id)).toBe(true);
  });

  it("refuses a signed-out caller or one without a family", async () => {
    const { auth, familyId } = await setup();
    const child = await addMember(auth, familyId, "child");

    expect(
      await removeMember(new Headers(), child.memberId, { auth }),
    ).toMatchObject({ status: 401 });
    const gone = await addMember(auth, familyId, "child", "Gone");
    await leave(gone.headers, { auth });
    expect(
      await removeMember(gone.headers, child.memberId, { auth }),
    ).toMatchObject({ status: 404, code: "NO_FAMILY" });
    expect(await isMember(child.id)).toBe(true);
  });
});

describe("leave", () => {
  it("refuses the only parent, through the module and the plugin route", async () => {
    const { auth, familyId, parent } = await setup();
    await addMember(auth, familyId, "child");

    const viaModule = await leave(parent.headers, { auth });
    const viaRoute = await callAuth(auth, "/organization/leave", {
      headers: parent.headers,
      body: { organizationId: familyId },
    });

    expect(viaModule).toMatchObject({
      ok: false,
      code: "LAST_PARENT",
      message: "A family needs at least one parent.",
    });
    expect(viaRoute.status).toBe(400);
    expect(viaRoute.json).toMatchObject({
      code: "YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER",
    });
    expect(await isMember(parent.id)).toBe(true);
  });

  it("lets a parent leave while another parent remains", async () => {
    const { auth, familyId, parent } = await setup();
    const other = await addMember(auth, familyId, "parent");

    expect(await leave(parent.headers, { auth })).toEqual({ ok: true });

    expect(await isMember(parent.id)).toBe(false);
    expect(await isMember(other.id)).toBe(true);
    expect(await getMyFamily(parent.headers, { auth })).toEqual({
      ok: true,
      family: null,
    });
  });

  it("lets a child leave", async () => {
    const { auth, familyId } = await setup();
    const child = await addMember(auth, familyId, "child");

    expect(await leave(child.headers, { auth })).toEqual({ ok: true });

    expect(await isMember(child.id)).toBe(false);
  });

  it("refuses a user without a family or a session", async () => {
    const { auth, familyId } = await setup();
    const child = await addMember(auth, familyId, "child");
    await leave(child.headers, { auth });

    expect(await leave(child.headers, { auth })).toMatchObject({
      status: 404,
    });
    expect(await leave(new Headers(), { auth })).toMatchObject({
      status: 401,
    });
  });
});
