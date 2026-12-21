import { describe, expect, it } from "vitest";

import { getDb } from "@/db/client";
import { verification } from "@/db/schema";

import {
  createTestAuth,
  signUpUser,
  TEST_PASSWORD,
  uniqueEmail,
} from "../../tests/integration/auth";
import { callAuth } from "../../tests/integration/http";

import { isResetTokenValid } from "./password-reset";

function tokenFrom(text: string): string {
  const match = text.match(/reset-password\?token=([^\s"&]+)/);
  if (!match) throw new Error("no reset link in the email");
  return decodeURIComponent(match[1]);
}

describe("password reset over HTTP", () => {
  it("sends one email with a reset link to a registered address", async () => {
    const { auth, mailer } = createTestAuth();
    const alex = await signUpUser(auth, { name: "Alex" });

    const { status, json } = await callAuth(auth, "/request-password-reset", {
      body: { email: alex.email },
    });

    expect(status).toBe(200);
    expect(json?.status).toBe(true);
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0].to).toBe(alex.email);
    expect(mailer.sent[0].text).toContain(
      "http://localhost:3000/reset-password?token=",
    );
    expect(await isResetTokenValid(tokenFrom(mailer.sent[0].text), auth)).toBe(
      true,
    );
  });

  it("sends nothing for an unknown address, with the same response", async () => {
    const { auth, mailer } = createTestAuth();
    const alex = await signUpUser(auth);

    const known = await callAuth(auth, "/request-password-reset", {
      body: { email: alex.email },
    });
    const unknown = await callAuth(auth, "/request-password-reset", {
      body: { email: uniqueEmail("nobody") },
    });

    expect(unknown.status).toBe(known.status);
    expect(unknown.json).toEqual(known.json);
    expect(mailer.sent).toHaveLength(1);
  });

  it("changes the password and ends every existing session", async () => {
    const { auth, mailer } = createTestAuth();
    const alex = await signUpUser(auth);
    await callAuth(auth, "/request-password-reset", {
      body: { email: alex.email },
    });
    const token = tokenFrom(mailer.sent[0].text);

    const reset = await callAuth(auth, "/reset-password", {
      body: { token, newPassword: "a-brand-new-password" },
    });

    expect(reset.status).toBe(200);
    expect(await auth.api.getSession({ headers: alex.headers })).toBeNull();
    const withNew = await callAuth(auth, "/sign-in/email", {
      body: { email: alex.email, password: "a-brand-new-password" },
    });
    const withOld = await callAuth(auth, "/sign-in/email", {
      body: { email: alex.email, password: TEST_PASSWORD },
    });
    expect(withNew.status).toBe(200);
    expect(withOld.status).toBe(401);
  });

  it("rejects a link that has already been used", async () => {
    const { auth, mailer } = createTestAuth();
    const alex = await signUpUser(auth);
    await callAuth(auth, "/request-password-reset", {
      body: { email: alex.email },
    });
    const token = tokenFrom(mailer.sent[0].text);
    await callAuth(auth, "/reset-password", {
      body: { token, newPassword: "first-new-password" },
    });

    const again = await callAuth(auth, "/reset-password", {
      body: { token, newPassword: "second-new-password" },
    });

    expect(again.status).toBe(400);
    expect(again.json?.code).toBe("INVALID_TOKEN");
    expect(await isResetTokenValid(token, auth)).toBe(false);
  });

  it("rejects a link older than 1 hour", async () => {
    const { auth, mailer } = createTestAuth();
    const alex = await signUpUser(auth);
    await callAuth(auth, "/request-password-reset", {
      body: { email: alex.email },
    });
    const token = tokenFrom(mailer.sent[0].text);
    // Age the token: it was created now with a 1-hour expiry.
    await getDb()
      .update(verification)
      .set({ expiresAt: new Date(Date.now() - 1000) });

    const reset = await callAuth(auth, "/reset-password", {
      body: { token, newPassword: "a-brand-new-password" },
    });

    expect(reset.status).toBe(400);
    expect(await isResetTokenValid(token, auth)).toBe(false);
    const withOld = await callAuth(auth, "/sign-in/email", {
      body: { email: alex.email, password: TEST_PASSWORD },
    });
    expect(withOld.status).toBe(200);
  });

  it("sets tokens to expire 1 hour after the request", async () => {
    const { auth } = createTestAuth();
    const alex = await signUpUser(auth);
    const before = Date.now();
    await callAuth(auth, "/request-password-reset", {
      body: { email: alex.email },
    });

    const [row] = await getDb().select().from(verification);
    const ms = row.expiresAt.getTime() - before;
    expect(ms).toBeGreaterThan(59 * 60 * 1000);
    expect(ms).toBeLessThanOrEqual(60 * 60 * 1000 + 5000);
  });

  it("treats a missing or unknown token as invalid", async () => {
    const { auth } = createTestAuth();
    expect(await isResetTokenValid(undefined, auth)).toBe(false);
    expect(await isResetTokenValid("no-such-token", auth)).toBe(false);
    // The app instance is used by default.
    expect(await isResetTokenValid("no-such-token")).toBe(false);
  });
});
