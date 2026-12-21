import { describe, expect, it } from "vitest";

import { getDb } from "@/db/client";
import { family, session } from "@/db/schema";

import { createTestAuth, signUpUser } from "../../tests/integration/auth";
import { createFamilyWithParent } from "../../tests/integration/families";
import { callAuth } from "../../tests/integration/http";

import { createFamily } from "./families";
import { getCurrentUser } from "./session";

const DAY_MS = 24 * 60 * 60 * 1000;

describe("signed-out requests", () => {
  it("are rejected by module functions without changing anything", async () => {
    const { auth } = createTestAuth();

    const result = await createFamily(new Headers(), "The Smiths", { auth });

    expect(result).toMatchObject({ ok: false, status: 401 });
    expect(await getDb().select().from(family)).toHaveLength(0);
  });

  it("are rejected by the plugin routes without changing anything", async () => {
    const { auth } = createTestAuth();
    const { familyId } = await createFamilyWithParent(auth);

    const invite = await callAuth(auth, "/organization/invite-member", {
      body: {
        email: "sam@example.com",
        role: "child",
        organizationId: familyId,
      },
    });
    const create = await callAuth(auth, "/organization/create", {
      body: { name: "Sneaky", slug: "sneaky" },
    });

    expect(invite.status).toBe(401);
    expect(create.status).toBe(401);
    expect(await getDb().select().from(family)).toHaveLength(1);
  });
});

describe("session lifetime", () => {
  it("lasts 7 days from its last use", async () => {
    const { auth } = createTestAuth();
    const before = Date.now();
    await signUpUser(auth);

    const [row] = await getDb().select().from(session);
    const lifetime = row.expiresAt.getTime() - before;
    expect(lifetime).toBeGreaterThan(7 * DAY_MS - 60_000);
    expect(lifetime).toBeLessThanOrEqual(7 * DAY_MS + 60_000);
  });

  it("is no longer accepted once more than 7 days have passed", async () => {
    const { auth } = createTestAuth();
    const alex = await signUpUser(auth);
    // A session last used 8 days ago expired a day ago.
    await getDb()
      .update(session)
      .set({ expiresAt: new Date(Date.now() - DAY_MS) });

    expect(await getCurrentUser(alex.headers, auth)).toBeNull();
  });
});

describe("getCurrentUser", () => {
  it("returns the user for valid session headers", async () => {
    const { auth } = createTestAuth();
    const user = await signUpUser(auth, { name: "Alex" });

    expect(await getCurrentUser(user.headers, auth)).toEqual({
      id: user.id,
      name: "Alex",
      email: user.email,
    });
  });

  it("returns null without a session cookie", async () => {
    const { auth } = createTestAuth();
    expect(await getCurrentUser(new Headers(), auth)).toBeNull();
  });

  it("returns null for an invalid session cookie", async () => {
    const { auth } = createTestAuth();
    const headers = new Headers({
      cookie: "better-auth.session_token=not-a-real-token.signature",
    });
    expect(await getCurrentUser(headers, auth)).toBeNull();
  });

  it("uses the app's auth instance by default", async () => {
    // getAuth() reads the test environment set in tests/integration/setup.ts.
    expect(await getCurrentUser(new Headers())).toBeNull();
  });
});
