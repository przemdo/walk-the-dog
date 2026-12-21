import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { getDb } from "@/db/client";
import { user } from "@/db/schema";

import {
  createTestAuth,
  signUpUser,
  TEST_PASSWORD,
  uniqueEmail,
} from "../../tests/integration/auth";
import { callAuth } from "../../tests/integration/http";

import { authErrorMessage } from "./accounts";

// The account forms call these endpoints through Better Auth's client.

async function userCount() {
  return (await getDb().select().from(user)).length;
}

describe("sign-up over HTTP", () => {
  it("creates an account and signs the visitor in", async () => {
    const { auth } = createTestAuth();
    const email = uniqueEmail("alex");

    const { status, json, response } = await callAuth(auth, "/sign-up/email", {
      body: { name: "Alex", email, password: "12345678" },
    });

    expect(status).toBe(200);
    expect((json?.user as { email: string }).email).toBe(email);
    expect(response.headers.getSetCookie().join(";")).toMatch(/session_token=/);
  });

  it("rejects an email that exists in another letter case", async () => {
    const { auth } = createTestAuth();
    const email = uniqueEmail("sam");
    await signUpUser(auth, { email });

    const { status, json } = await callAuth(auth, "/sign-up/email", {
      body: { name: "Sam", email: email.toUpperCase(), password: "12345678" },
    });

    expect(status).toBe(422);
    expect(authErrorMessage(json ?? {})).toBe(
      "An account with this email already exists.",
    );
    expect(await userCount()).toBe(1);
  });

  it("rejects a 7-character password", async () => {
    const { auth } = createTestAuth();

    const { status, json } = await callAuth(auth, "/sign-up/email", {
      body: { name: "Alex", email: uniqueEmail(), password: "1234567" },
    });

    expect(status).toBe(400);
    expect(authErrorMessage(json ?? {})).toBe(
      "The password must be at least 8 characters.",
    );
    expect(await userCount()).toBe(0);
  });

  it("rejects an empty name", async () => {
    const { auth } = createTestAuth();

    const { status, json } = await callAuth(auth, "/sign-up/email", {
      body: { name: "   ", email: uniqueEmail(), password: "12345678" },
    });

    expect(status).toBe(400);
    expect(authErrorMessage(json ?? {})).toBe("Enter your name.");
    expect(await userCount()).toBe(0);
  });

  it("rejects a malformed email", async () => {
    const { auth } = createTestAuth();

    const { status } = await callAuth(auth, "/sign-up/email", {
      body: { name: "Alex", email: "not-an-email", password: "12345678" },
    });

    expect(status).toBe(400);
    expect(await userCount()).toBe(0);
  });

  it("stores the trimmed name", async () => {
    const { auth } = createTestAuth();
    const email = uniqueEmail();

    await callAuth(auth, "/sign-up/email", {
      body: { name: "  Alex  ", email, password: "12345678" },
    });

    const [row] = await getDb()
      .select()
      .from(user)
      .where(eq(user.email, email));
    expect(row.name).toBe("Alex");
  });
});

describe("log-in over HTTP", () => {
  it("signs in with the right password", async () => {
    const { auth } = createTestAuth();
    const email = uniqueEmail();
    await signUpUser(auth, { email });

    const { status, response } = await callAuth(auth, "/sign-in/email", {
      body: { email, password: TEST_PASSWORD },
    });

    expect(status).toBe(200);
    expect(response.headers.getSetCookie().join(";")).toMatch(/session_token=/);
  });

  it("signs in whatever the letter case of the email", async () => {
    const { auth } = createTestAuth();
    const email = uniqueEmail();
    await signUpUser(auth, { email });

    const { status } = await callAuth(auth, "/sign-in/email", {
      body: { email: email.toUpperCase(), password: TEST_PASSWORD },
    });

    expect(status).toBe(200);
  });

  it("gives a wrong password and an unknown email the same message", async () => {
    const { auth } = createTestAuth();
    const email = uniqueEmail();
    await signUpUser(auth, { email });

    const wrong = await callAuth(auth, "/sign-in/email", {
      body: { email, password: "wrong-password" },
    });
    const unknown = await callAuth(auth, "/sign-in/email", {
      body: { email: uniqueEmail("nobody"), password: TEST_PASSWORD },
    });

    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(authErrorMessage(wrong.json ?? {})).toBe(
      "Email or password is incorrect",
    );
    expect(authErrorMessage(unknown.json ?? {})).toBe(
      "Email or password is incorrect",
    );
    expect(wrong.response.headers.getSetCookie()).toEqual([]);
  });
});

describe("log-out over HTTP", () => {
  it("ends the session", async () => {
    const { auth } = createTestAuth();
    const alex = await signUpUser(auth);

    const { status } = await callAuth(auth, "/sign-out", {
      headers: alex.headers,
      body: {},
    });

    expect(status).toBe(200);
    expect(await auth.api.getSession({ headers: alex.headers })).toBeNull();
  });
});
