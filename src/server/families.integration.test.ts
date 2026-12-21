import { describe, expect, it } from "vitest";

import { getDb } from "@/db/client";
import { family, family_member } from "@/db/schema";

import {
  createTestAuth,
  signUpUser,
  uniqueEmail,
} from "../../tests/integration/auth";
import {
  addMember,
  createFamilyWithParent,
} from "../../tests/integration/families";
import { callAuth } from "../../tests/integration/http";

import { authorize, createFamily, getMyFamily } from "./families";

describe("createFamily", () => {
  it("creates a family whose only member is the creator, as parent", async () => {
    const { auth } = createTestAuth();
    const alex = await signUpUser(auth, { name: "Alex" });

    const result = await createFamily(alex.headers, "  The Smiths ", { auth });

    expect(result.ok).toBe(true);
    const mine = await getMyFamily(alex.headers, { auth });
    expect(mine.ok && mine.family).toMatchObject({
      name: "The Smiths",
      myRole: "parent",
      members: [{ name: "Alex", role: "parent", isMe: true }],
    });
  });

  it("rejects an empty name and one longer than 50 characters", async () => {
    const { auth } = createTestAuth();
    const alex = await signUpUser(auth);

    const empty = await createFamily(alex.headers, "   ", { auth });
    const long = await createFamily(alex.headers, "x".repeat(51), { auth });
    const fifty = await createFamily(alex.headers, "x".repeat(50), { auth });

    expect(empty).toMatchObject({
      ok: false,
      message: "Enter a name for your family.",
    });
    expect(long).toMatchObject({
      ok: false,
      message: "The name must be at most 50 characters.",
    });
    expect(fifty.ok).toBe(true);
  });

  it("refuses a second family for a member, through the module", async () => {
    const { auth } = createTestAuth();
    const { parent } = await createFamilyWithParent(auth);

    const second = await createFamily(parent.headers, "Another", { auth });

    expect(second).toMatchObject({ ok: false, code: "ALREADY_IN_FAMILY" });
    expect(await getDb().select().from(family)).toHaveLength(1);
  });

  it("refuses a second family through the plugin route too", async () => {
    const { auth } = createTestAuth();
    const { parent } = await createFamilyWithParent(auth);

    const { status } = await callAuth(auth, "/organization/create", {
      headers: parent.headers,
      body: { name: "Another", slug: "another-family" },
    });

    expect(status).toBeGreaterThanOrEqual(400);
    expect(await getDb().select().from(family)).toHaveLength(1);
  });

  it("refuses a child joining a second family by being added", async () => {
    const { auth } = createTestAuth();
    const first = await createFamilyWithParent(auth);
    const child = await addMember(auth, first.familyId, "child");
    const second = await createFamilyWithParent(auth, { name: "Others" });

    await expect(
      auth.api.addMember({
        body: {
          userId: child.id,
          role: "child",
          organizationId: second.familyId,
        },
      }),
    ).rejects.toMatchObject({ body: { code: "ALREADY_IN_FAMILY" } });
  });

  it("keeps one membership per user even if the hooks were bypassed", async () => {
    const { auth } = createTestAuth();
    const first = await createFamilyWithParent(auth);
    const second = await createFamilyWithParent(auth, { name: "Others" });

    await expect(
      getDb().insert(family_member).values({
        id: "dup",
        organizationId: second.familyId,
        userId: first.parent.id,
        role: "parent",
        createdAt: new Date(),
      }),
    ).rejects.toThrow();
  });

  it("rejects a request without a session and creates nothing", async () => {
    const { auth } = createTestAuth();

    const result = await createFamily(new Headers(), "The Smiths", { auth });

    expect(result).toMatchObject({ ok: false, status: 401 });
    expect(await getDb().select().from(family)).toHaveLength(0);
  });
});

describe("getMyFamily", () => {
  it("gives a parent the members and the pending invitations", async () => {
    const { auth } = createTestAuth();
    const { familyId, parent } = await createFamilyWithParent(auth);
    await addMember(auth, familyId, "child", "Kid");
    await auth.api.createInvitation({
      headers: parent.headers,
      body: {
        email: uniqueEmail("sam"),
        role: "child",
        organizationId: familyId,
      },
    });

    const result = await getMyFamily(parent.headers, { auth });

    expect(result.ok).toBe(true);
    const view = result.ok ? result.family : null;
    expect(view?.members.map((m) => [m.name, m.role])).toEqual([
      ["Pat", "parent"],
      ["Kid", "child"],
    ]);
    expect(view?.invitations).toHaveLength(1);
    expect(view?.invitations?.[0]).toMatchObject({
      role: "child",
      expired: false,
    });
  });

  it("gives a child the members but no invitations", async () => {
    const { auth } = createTestAuth();
    const { familyId, parent } = await createFamilyWithParent(auth);
    const child = await addMember(auth, familyId, "child", "Kid");
    await auth.api.createInvitation({
      headers: parent.headers,
      body: { email: uniqueEmail(), role: "child", organizationId: familyId },
    });

    const result = await getMyFamily(child.headers, { auth });

    const view = result.ok ? result.family : null;
    expect(view?.myRole).toBe("child");
    expect(view?.members).toHaveLength(2);
    expect(view?.invitations).toBeNull();
  });

  it("returns no family for a signed-in user without one", async () => {
    const { auth } = createTestAuth();
    await createFamilyWithParent(auth);
    const outsider = await signUpUser(auth);

    expect(await getMyFamily(outsider.headers, { auth })).toEqual({
      ok: true,
      family: null,
    });
  });

  it("rejects a request without a session", async () => {
    const { auth } = createTestAuth();
    expect(await getMyFamily(new Headers(), { auth })).toMatchObject({
      ok: false,
      status: 401,
    });
  });

  it("uses the app's auth and database by default", async () => {
    expect(await getMyFamily(new Headers())).toMatchObject({ status: 401 });
  });
});

describe("another family's data through the plugin routes", () => {
  it("is refused to a signed-in user who isn't a member", async () => {
    const { auth } = createTestAuth();
    const { familyId } = await createFamilyWithParent(auth);
    const other = await createFamilyWithParent(auth, { name: "Others" });

    for (const path of [
      `/organization/list-members?organizationId=${familyId}`,
      `/organization/get-full-organization?organizationId=${familyId}`,
      `/organization/list-invitations?organizationId=${familyId}`,
    ]) {
      const { status, json } = await callAuth(auth, path, {
        method: "GET",
        headers: other.parent.headers,
      });
      expect(status, path).toBeGreaterThanOrEqual(400);
      expect(JSON.stringify(json), path).not.toContain("Pat");
    }
  });

  it("refuses a child the invitation list", async () => {
    const { auth } = createTestAuth();
    const { familyId } = await createFamilyWithParent(auth);
    const child = await addMember(auth, familyId, "child");

    const { status } = await callAuth(
      auth,
      `/organization/list-invitations?organizationId=${familyId}`,
      { method: "GET", headers: child.headers },
    );

    expect(status).toBe(403);
  });
});

describe("authorize", () => {
  it("refuses a user without a family and a child taking a parent action", async () => {
    const { auth } = createTestAuth();
    const { familyId, parent } = await createFamilyWithParent(auth);
    const child = await addMember(auth, familyId, "child");
    const outsider = await signUpUser(auth);

    expect(
      await authorize(outsider.headers, "viewFamily", { auth }),
    ).toMatchObject({
      status: 404,
    });
    expect(
      await authorize(child.headers, "removeMember", { auth }),
    ).toMatchObject({
      status: 403,
    });
    expect(
      await authorize(child.headers, "viewFamily", { auth }),
    ).toMatchObject({
      membership: { role: "child" },
    });
    expect(
      await authorize(parent.headers, "removeMember", { auth }),
    ).toMatchObject({
      membership: { role: "parent", familyId },
    });
  });
});
