import { getDb } from "@/db/client";
import { type Auth, createAuth } from "@/server/auth";
import type { MailMessage, Mailer } from "@/server/mail";

import { TEST_ENV } from "../test-env";

export const TEST_APP_URL = "http://localhost:3000";
export const TEST_PASSWORD = "correct-horse-battery";

/** A mailer that keeps every message in memory instead of sending it. */
export function recordingMailer(): Mailer & { sent: MailMessage[] } {
  const sent: MailMessage[] = [];
  return {
    sent,
    async send(message) {
      sent.push(message);
    },
  };
}

/** An auth instance on the test database, with a recording mailer. */
export function createTestAuth(
  options: {
    rateLimit?: boolean;
    mailer?: Mailer;
    baseURL?: string;
    trustedOrigins?: string[];
  } = {},
): { auth: Auth; mailer: Mailer & { sent: MailMessage[] } } {
  const mailer =
    (options.mailer as Mailer & { sent: MailMessage[] }) ?? recordingMailer();
  const auth = createAuth({
    db: getDb(),
    mailer,
    baseURL: options.baseURL ?? TEST_APP_URL,
    trustedOrigins: options.trustedOrigins,
    secret: TEST_ENV.BETTER_AUTH_SECRET,
    rateLimit: options.rateLimit ?? false,
  });
  return { auth, mailer };
}

/** Turns a response's Set-Cookie headers into request headers with a Cookie. */
export function cookieHeaders(responseHeaders: Headers): Headers {
  const cookie = responseHeaders
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  return new Headers({ cookie, origin: TEST_APP_URL });
}

let counter = 0;

/** A unique email address for one test user. */
export function uniqueEmail(prefix = "user"): string {
  counter += 1;
  return `${prefix}-${Date.now()}-${counter}@example.com`;
}

export type TestUser = {
  id: string;
  email: string;
  name: string;
  /** Request headers carrying the user's session cookie. */
  headers: Headers;
};

/** Signs up a user through Better Auth and returns its session headers. */
export async function signUpUser(
  auth: Auth,
  { name = "Test User", email = uniqueEmail(), password = TEST_PASSWORD } = {},
): Promise<TestUser> {
  const { headers, response } = await auth.api.signUpEmail({
    body: { name, email, password },
    returnHeaders: true,
  });
  return {
    id: response.user.id,
    email: response.user.email,
    name: response.user.name,
    headers: cookieHeaders(headers),
  };
}
