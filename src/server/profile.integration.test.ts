import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { getDb } from "@/db/client";
import { user } from "@/db/schema";

import {
  cookieHeaders,
  createTestAuth,
  signUpUser,
  TEST_PASSWORD,
  uniqueEmail,
} from "../../tests/integration/auth";
import {
  addMember,
  createFamilyWithParent,
} from "../../tests/integration/families";
import { callAuth } from "../../tests/integration/http";

import type { Auth } from "./auth";
import { getMyFamily } from "./families";
import { getSchedule } from "./schedule";
import { getCurrentUser } from "./session";

// The profile forms call these endpoints through Better Auth's client.

const NEW_PASSWORD = "a-brand-new-password";

async function userRow(id: string) {
  const [row] = await getDb().select().from(user).where(eq(user.id, id));
  return { name: row.name, email: row.email };
}

async function logInStatus(auth: Auth, email: string, password: string) {
  return (await callAuth(auth, "/sign-in/email", { body: { email, password } }))
    .status;
}

describe("changing your name over HTTP", () => {
  it.each(["parent", "child"] as const)(
    "lets a %s change their name, which the family then sees",
    async (role) => {
      const { auth } = createTestAuth();
      const { familyId, parent } = await createFamilyWithParent(auth);
      const child = await addMember(auth, familyId, "child");
      const [me, other] = role === "parent" ? [parent, child] : [child, parent];

      const { status } = await callAuth(auth, "/update-user", {
        headers: me.headers,
        body: { name: "  Sam  " },
      });

      expect(status).toBe(200);
      expect((await userRow(me.id)).name).toBe("Sam");
      const family = await getMyFamily(other.headers, { auth });
      expect(
        family.ok &&
          family.family?.members.find((m) => m.userId === me.id)?.name,
      ).toBe("Sam");
      const schedule = await getSchedule(other.headers, { auth });
      expect(
        schedule.ok && schedule.schedule?.members.map((m) => m.name),
      ).toContain("Sam");
    },
  );

  it.each([
    ["an empty name", "", "NAME_REQUIRED"],
    ["only spaces", "   ", "NAME_REQUIRED"],
    ["101 characters", "x".repeat(101), "NAME_TOO_LONG"],
    ["null", null, "NAME_REQUIRED"],
    ["a number", 42, "NAME_REQUIRED"],
  ])("rejects %s", async (_label, name, code) => {
    const { auth } = createTestAuth();
    const alex = await signUpUser(auth, { name: "Alex" });

    const { status, json } = await callAuth(auth, "/update-user", {
      headers: alex.headers,
      body: { name },
    });

    expect(status).toBe(400);
    expect(json).toMatchObject({ code });
    expect((await userRow(alex.id)).name).toBe("Alex");
  });

  it("accepts 100 characters", async () => {
    const { auth } = createTestAuth();
    const alex = await signUpUser(auth);

    const { status } = await callAuth(auth, "/update-user", {
      headers: alex.headers,
      body: { name: "x".repeat(100) },
    });

    expect(status).toBe(200);
    expect((await userRow(alex.id)).name).toBe("x".repeat(100));
  });

  it("rejects a request without a session", async () => {
    const { auth } = createTestAuth();
    const alex = await signUpUser(auth, { name: "Alex" });

    const { status } = await callAuth(auth, "/update-user", {
      body: { name: "Sam" },
    });

    expect(status).toBe(401);
    expect((await userRow(alex.id)).name).toBe("Alex");
  });
});

describe("the email address can't be changed", () => {
  it.each([
    ["/update-user", (email: string) => ({ email })],
    ["/update-user", (email: string) => ({ name: "Sam", email })],
    ["/change-email", (email: string) => ({ newEmail: email })],
  ])("through %s (case %#)", async (path, body) => {
    const { auth } = createTestAuth();
    const alex = await signUpUser(auth, { name: "Alex" });

    const { status } = await callAuth(auth, path, {
      headers: alex.headers,
      body: body(uniqueEmail("new")),
    });

    expect(status).toBe(400);
    expect(await userRow(alex.id)).toEqual({ name: "Alex", email: alex.email });
  });
});

describe("changing your password over HTTP", () => {
  function change(
    auth: Auth,
    headers: Headers | undefined,
    currentPassword: string,
    newPassword: string,
  ) {
    return callAuth(auth, "/change-password", {
      headers,
      body: { currentPassword, newPassword, revokeOtherSessions: true },
    });
  }

  it("replaces the password and signs out other devices only", async () => {
    const { auth } = createTestAuth();
    const alex = await signUpUser(auth);
    const otherDevice = cookieHeaders(
      (
        await callAuth(auth, "/sign-in/email", {
          body: { email: alex.email, password: TEST_PASSWORD },
        })
      ).response.headers,
    );
    expect(await getCurrentUser(otherDevice, auth)).not.toBeNull();

    const { status, response } = await change(
      auth,
      alex.headers,
      TEST_PASSWORD,
      NEW_PASSWORD,
    );

    expect(status).toBe(200);
    const thisDevice = cookieHeaders(response.headers);
    expect((await getCurrentUser(thisDevice, auth))?.id).toBe(alex.id);
    expect(await getCurrentUser(otherDevice, auth)).toBeNull();
    expect(await logInStatus(auth, alex.email, NEW_PASSWORD)).toBe(200);
    expect(await logInStatus(auth, alex.email, TEST_PASSWORD)).toBe(401);
  });

  it.each([
    ["a wrong current password", "wrong", NEW_PASSWORD, "INVALID_PASSWORD"],
    ["7 characters", TEST_PASSWORD, "1234567", "PASSWORD_TOO_SHORT"],
    ["129 characters", TEST_PASSWORD, "x".repeat(129), "PASSWORD_TOO_LONG"],
  ])("rejects %s", async (_label, current, next, code) => {
    const { auth } = createTestAuth();
    const alex = await signUpUser(auth);

    const { status, json } = await change(auth, alex.headers, current, next);

    expect(status).toBe(400);
    expect(json).toMatchObject({ code });
    expect(await logInStatus(auth, alex.email, TEST_PASSWORD)).toBe(200);
    expect((await getCurrentUser(alex.headers, auth))?.id).toBe(alex.id);
  });

  it("rejects a request without a session", async () => {
    const { auth } = createTestAuth();
    const alex = await signUpUser(auth);

    const { status } = await change(
      auth,
      undefined,
      TEST_PASSWORD,
      NEW_PASSWORD,
    );

    expect(status).toBe(401);
    expect(await logInStatus(auth, alex.email, TEST_PASSWORD)).toBe(200);
  });

  it("limits attempts, even with the right current password", async () => {
    const { auth } = createTestAuth({ rateLimit: true });
    const alex = await signUpUser(auth);

    const statuses = [];
    for (let i = 0; i < 3; i++) {
      statuses.push(
        (await change(auth, alex.headers, "wrong", NEW_PASSWORD)).status,
      );
    }
    expect(statuses).toEqual([400, 400, 400]);

    const fourth = await change(
      auth,
      alex.headers,
      TEST_PASSWORD,
      NEW_PASSWORD,
    );
    expect(fourth.status).toBe(429);
  });
});
