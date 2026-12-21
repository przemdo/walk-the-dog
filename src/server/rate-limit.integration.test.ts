import { describe, expect, it } from "vitest";

import { getDb } from "@/db/client";
import { rate_limit } from "@/db/schema";

import {
  createTestAuth,
  signUpUser,
  TEST_PASSWORD,
} from "../../tests/integration/auth";
import { callAuth } from "../../tests/integration/http";

import { authErrorMessage } from "./accounts";

describe("sign-in rate limiting", () => {
  it("rejects log-in attempts over the limit without checking the password", async () => {
    const { auth } = createTestAuth({ rateLimit: true });
    const alex = await signUpUser(auth);
    const attempt = (password: string) =>
      callAuth(auth, "/sign-in/email", {
        body: { email: alex.email, password },
        ip: "198.51.100.20",
      });

    // The built-in rule for sign-in allows 3 attempts per 10 seconds.
    const statuses = [];
    for (let i = 0; i < 3; i++) statuses.push((await attempt("wrong")).status);
    expect(statuses).toEqual([401, 401, 401]);

    // Even the right password is refused now: it is never checked.
    const limited = await attempt(TEST_PASSWORD);
    expect(limited.status).toBe(429);
    expect(limited.response.headers.getSetCookie()).toEqual([]);
    expect(authErrorMessage({ status: limited.status })).toBe(
      "Too many attempts, try again later.",
    );
  });

  it("counts each client separately", async () => {
    const { auth } = createTestAuth({ rateLimit: true });
    const alex = await signUpUser(auth);
    for (let i = 0; i < 4; i++) {
      await callAuth(auth, "/sign-in/email", {
        body: { email: alex.email, password: "wrong" },
        ip: "198.51.100.21",
      });
    }

    const other = await callAuth(auth, "/sign-in/email", {
      body: { email: alex.email, password: TEST_PASSWORD },
      ip: "198.51.100.22",
    });
    expect(other.status).toBe(200);
  });

  it("keeps the counts in the database, shared by every server instance", async () => {
    const { auth } = createTestAuth({ rateLimit: true });
    await callAuth(auth, "/sign-in/email", {
      body: { email: "x@example.com", password: "wrong" },
      ip: "198.51.100.23",
    });

    const rows = await getDb().select().from(rate_limit);
    expect(rows.length).toBeGreaterThan(0);

    // A second instance (another serverless function) sees the same counts.
    const { auth: other } = createTestAuth({ rateLimit: true });
    for (let i = 0; i < 2; i++) {
      await callAuth(other, "/sign-in/email", {
        body: { email: "x@example.com", password: "wrong" },
        ip: "198.51.100.23",
      });
    }
    const fourth = await callAuth(other, "/sign-in/email", {
      body: { email: "x@example.com", password: "wrong" },
      ip: "198.51.100.23",
    });
    expect(fourth.status).toBe(429);
  });

  it("also limits sign-up and password-reset requests", async () => {
    const { auth } = createTestAuth({ rateLimit: true });
    let signUp = 0;
    for (let i = 0; i < 4; i++) {
      signUp = (
        await callAuth(auth, "/sign-up/email", {
          body: { name: "A", email: `a${i}@example.com`, password: "1234567" },
          ip: "198.51.100.24",
        })
      ).status;
    }
    expect(signUp).toBe(429);

    let reset = 0;
    for (let i = 0; i < 4; i++) {
      reset = (
        await callAuth(auth, "/request-password-reset", {
          body: { email: "nobody@example.com" },
          ip: "198.51.100.25",
        })
      ).status;
    }
    expect(reset).toBe(429);
  });
});
