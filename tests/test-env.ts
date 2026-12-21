/**
 * Environment for integration and end-to-end tests. Email goes to the local
 * (or CI) Mailpit, whose API the end-to-end tests read.
 */
export const TEST_ENV = {
  BETTER_AUTH_SECRET: "test-secret-0123456789-0123456789-0123456789",
  SMTP_URL: process.env.TEST_SMTP_URL ?? "smtp://localhost:1025",
  MAIL_FROM: "Walk the Dog <no-reply@walkthedog.test>",
} as const;

/** Mailpit's HTTP API, used by end-to-end tests to read sent emails. */
export const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://localhost:8025";
