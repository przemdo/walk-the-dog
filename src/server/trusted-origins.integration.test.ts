import { describe, expect, it } from "vitest";

import { type Env, parseEnv, resolveTrustedOrigins } from "@/lib/env";

import {
  createTestAuth,
  signUpUser,
  TEST_PASSWORD,
} from "../../tests/integration/auth";
import { callAuth } from "../../tests/integration/http";
import { TEST_ENV } from "../../tests/test-env";

const BRANCH_URL =
  "https://walk-the-dog-git-feature-przemdos-projects.vercel.app";
const DEPLOYMENT_HOST = "walk-the-dog-abc123-przemdos-projects.vercel.app";
const DEPLOYMENT_URL = `https://${DEPLOYMENT_HOST}`;
const UNKNOWN_URL = "https://walk-the-dog-evil-przemdos-projects.vercel.app";

function vercelEnv(extra: Partial<Env>): Env {
  return parseEnv({
    ...TEST_ENV,
    DATABASE_URL: process.env.DATABASE_URL,
    ...extra,
  });
}

/** An auth instance configured as `getAuth()` would be on a Vercel preview. */
function previewAuth() {
  return createTestAuth({
    baseURL: BRANCH_URL,
    trustedOrigins: resolveTrustedOrigins(
      vercelEnv({
        VERCEL_ENV: "preview",
        VERCEL_BRANCH_URL: new URL(BRANCH_URL).host,
        VERCEL_URL: DEPLOYMENT_HOST,
      }),
    ),
  });
}

async function signIn(
  auth: ReturnType<typeof createTestAuth>["auth"],
  email: string,
  origin: string,
) {
  const result = await callAuth(auth, "/sign-in/email", {
    origin,
    body: { email, password: TEST_PASSWORD },
  });
  const sessionCookie = result.response.headers
    .getSetCookie()
    .some((cookie) => cookie.includes("session_token="));
  return { ...result, sessionCookie };
}

describe("trusted origins on a Vercel preview", () => {
  it("accepts a log-in from the deployment URL", async () => {
    const { auth } = previewAuth();
    const alex = await signUpUser(auth);

    const { status, sessionCookie } = await signIn(
      auth,
      alex.email,
      DEPLOYMENT_URL,
    );

    expect(status).toBe(200);
    expect(sessionCookie).toBe(true);
  });

  it("accepts a log-in from the branch URL", async () => {
    const { auth } = previewAuth();
    const alex = await signUpUser(auth);

    const { status, sessionCookie } = await signIn(
      auth,
      alex.email,
      BRANCH_URL,
    );

    expect(status).toBe(200);
    expect(sessionCookie).toBe(true);
  });

  it("rejects a log-in from any other origin", async () => {
    const { auth } = previewAuth();
    const alex = await signUpUser(auth);

    const { status, json, sessionCookie } = await signIn(
      auth,
      alex.email,
      UNKNOWN_URL,
    );

    expect(status).toBe(403);
    expect(json?.code).toBe("INVALID_ORIGIN");
    expect(sessionCookie).toBe(false);
  });

  it("links a reset requested at the deployment URL to the branch URL", async () => {
    const { auth, mailer } = previewAuth();
    const alex = await signUpUser(auth);

    const { status } = await callAuth(auth, "/request-password-reset", {
      origin: DEPLOYMENT_URL,
      body: { email: alex.email },
    });

    expect(status).toBe(200);
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0].text).toContain(
      `${BRANCH_URL}/reset-password?token=`,
    );
    expect(mailer.sent[0].text).not.toContain(DEPLOYMENT_HOST);
  });
});

describe("trusted origins in production", () => {
  it("rejects a log-in from the production deployment URL", async () => {
    const productionUrl = "https://www.walk-the-dog.app";
    const { auth } = createTestAuth({
      baseURL: productionUrl,
      trustedOrigins: resolveTrustedOrigins(
        vercelEnv({
          VERCEL_ENV: "production",
          VERCEL_PROJECT_PRODUCTION_URL: "www.walk-the-dog.app",
          VERCEL_URL: DEPLOYMENT_HOST,
        }),
      ),
    });
    const alex = await signUpUser(auth);

    const rejected = await signIn(auth, alex.email, DEPLOYMENT_URL);
    expect(rejected.status).toBe(403);
    expect(rejected.json?.code).toBe("INVALID_ORIGIN");
    expect(rejected.sessionCookie).toBe(false);

    const accepted = await signIn(auth, alex.email, productionUrl);
    expect(accepted.status).toBe(200);
  });
});
