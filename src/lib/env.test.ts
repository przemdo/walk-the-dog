import { afterEach, describe, expect, it, vi } from "vitest";

import {
  type Env,
  getDatabaseEnv,
  getEnv,
  isRateLimitEnabled,
  parseDatabaseEnv,
  parseEnv,
  resolveAppUrl,
} from "./env";

const VALID_URL = "postgres://user:secret@localhost:5432/walkthedog";

const VALID = {
  DATABASE_URL: VALID_URL,
  BETTER_AUTH_SECRET: "x".repeat(32),
  SMTP_URL: "smtp://localhost:1025",
  MAIL_FROM: "Walk the Dog <no-reply@example.com>",
};

function messageOf(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    return (error as Error).message;
  }
  return "";
}

describe("parseDatabaseEnv", () => {
  it("accepts a postgres:// URL", () => {
    expect(parseDatabaseEnv({ DATABASE_URL: VALID_URL })).toEqual({
      DATABASE_URL: VALID_URL,
    });
  });

  it("accepts a postgresql:// URL", () => {
    const url = "postgresql://user@db.example.com/app?sslmode=require";
    expect(parseDatabaseEnv({ DATABASE_URL: url }).DATABASE_URL).toBe(url);
  });

  it("rejects a missing DATABASE_URL", () => {
    expect(() => parseDatabaseEnv({})).toThrow(/DATABASE_URL/);
  });

  it("rejects a value that is not a URL", () => {
    expect(() => parseDatabaseEnv({ DATABASE_URL: "not a url" })).toThrow(
      /DATABASE_URL/,
    );
  });

  it("rejects a URL for another database", () => {
    expect(() =>
      parseDatabaseEnv({ DATABASE_URL: "mysql://user:pw@localhost/app" }),
    ).toThrow(/postgres/);
  });

  it("does not need the auth or mail variables", () => {
    expect(() => parseDatabaseEnv({ DATABASE_URL: VALID_URL })).not.toThrow();
  });
});

describe("parseEnv", () => {
  it("accepts a complete configuration", () => {
    expect(parseEnv(VALID)).toMatchObject(VALID);
  });

  it("rejects a missing DATABASE_URL", () => {
    expect(() => parseEnv({ ...VALID, DATABASE_URL: undefined })).toThrow(
      /DATABASE_URL/,
    );
  });

  it("rejects a missing BETTER_AUTH_SECRET", () => {
    expect(() => parseEnv({ ...VALID, BETTER_AUTH_SECRET: undefined })).toThrow(
      /BETTER_AUTH_SECRET/,
    );
  });

  it("rejects a BETTER_AUTH_SECRET shorter than 32 characters", () => {
    expect(() =>
      parseEnv({ ...VALID, BETTER_AUTH_SECRET: "x".repeat(31) }),
    ).toThrow(/BETTER_AUTH_SECRET must be at least 32/);
  });

  it("accepts smtp:// and smtps:// SMTP URLs", () => {
    expect(
      parseEnv({ ...VALID, SMTP_URL: "smtps://user:pw@smtp.example.com:465" })
        .SMTP_URL,
    ).toBe("smtps://user:pw@smtp.example.com:465");
  });

  it("rejects a missing or non-SMTP SMTP_URL", () => {
    expect(() => parseEnv({ ...VALID, SMTP_URL: undefined })).toThrow(
      /SMTP_URL/,
    );
    expect(() =>
      parseEnv({ ...VALID, SMTP_URL: "https://smtp.example.com" }),
    ).toThrow(/SMTP_URL/);
  });

  it("rejects a missing MAIL_FROM", () => {
    expect(() => parseEnv({ ...VALID, MAIL_FROM: undefined })).toThrow(
      /MAIL_FROM/,
    );
  });

  it("accepts an http(s) APP_URL and rejects anything else", () => {
    expect(
      parseEnv({ ...VALID, APP_URL: "https://dog.example.com" }).APP_URL,
    ).toBe("https://dog.example.com");
    expect(() => parseEnv({ ...VALID, APP_URL: "ftp://example.com" })).toThrow(
      /APP_URL/,
    );
  });

  it("accepts AUTH_RATE_LIMIT on or off and rejects other values", () => {
    expect(parseEnv({ ...VALID, AUTH_RATE_LIMIT: "off" }).AUTH_RATE_LIMIT).toBe(
      "off",
    );
    expect(() => parseEnv({ ...VALID, AUTH_RATE_LIMIT: "maybe" })).toThrow(
      /AUTH_RATE_LIMIT/,
    );
  });

  it("refuses AUTH_RATE_LIMIT=off in Vercel production", () => {
    expect(() =>
      parseEnv({ ...VALID, AUTH_RATE_LIMIT: "off", VERCEL_ENV: "production" }),
    ).toThrow(/AUTH_RATE_LIMIT=off is not allowed in production/);
  });

  it("allows AUTH_RATE_LIMIT=off on Vercel previews", () => {
    expect(() =>
      parseEnv({ ...VALID, AUTH_RATE_LIMIT: "off", VERCEL_ENV: "preview" }),
    ).not.toThrow();
  });

  it("does not echo secret values in the error", () => {
    const message = messageOf(() =>
      parseEnv({
        ...VALID,
        DATABASE_URL: "mysql://user:hunter2@localhost/app",
        BETTER_AUTH_SECRET: "tooshort-sekrit",
      }),
    );
    expect(message).toMatch(/DATABASE_URL/);
    expect(message).toMatch(/BETTER_AUTH_SECRET/);
    expect(message).not.toContain("hunter2");
    expect(message).not.toContain("tooshort-sekrit");
  });
});

describe("resolveAppUrl", () => {
  const base = parseEnv(VALID);
  const env = (extra: Partial<Env>): Env => ({ ...base, ...extra });

  it("uses APP_URL when set, without a trailing slash", () => {
    expect(
      resolveAppUrl(
        env({ APP_URL: "https://dog.example.com/", VERCEL_ENV: "production" }),
      ),
    ).toBe("https://dog.example.com");
  });

  it("uses the production URL on Vercel production", () => {
    expect(
      resolveAppUrl(
        env({
          VERCEL_ENV: "production",
          VERCEL_PROJECT_PRODUCTION_URL: "walk-the-dog.vercel.app",
          VERCEL_BRANCH_URL: "walk-the-dog-git-main.vercel.app",
        }),
      ),
    ).toBe("https://walk-the-dog.vercel.app");
  });

  it("uses the branch URL on Vercel previews", () => {
    expect(
      resolveAppUrl(
        env({
          VERCEL_ENV: "preview",
          VERCEL_PROJECT_PRODUCTION_URL: "walk-the-dog.vercel.app",
          VERCEL_BRANCH_URL: "walk-the-dog-git-feature.vercel.app",
        }),
      ),
    ).toBe("https://walk-the-dog-git-feature.vercel.app");
  });

  it("falls back to localhost:3000", () => {
    expect(resolveAppUrl(base)).toBe("http://localhost:3000");
  });
});

describe("isRateLimitEnabled", () => {
  const base = parseEnv(VALID);

  it("is on in production builds by default", () => {
    expect(isRateLimitEnabled(base, "production")).toBe(true);
  });

  it("is off in development and tests by default", () => {
    expect(isRateLimitEnabled(base, "development")).toBe(false);
    expect(isRateLimitEnabled(base, "test")).toBe(false);
  });

  it("follows AUTH_RATE_LIMIT when set", () => {
    expect(
      isRateLimitEnabled({ ...base, AUTH_RATE_LIMIT: "off" }, "production"),
    ).toBe(false);
    expect(isRateLimitEnabled({ ...base, AUTH_RATE_LIMIT: "on" }, "test")).toBe(
      true,
    );
  });
});

describe("getEnv and getDatabaseEnv", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("getEnv reads every variable from process.env", async () => {
    for (const [key, value] of Object.entries(VALID)) vi.stubEnv(key, value);
    const { getEnv: fresh } = await import("./env");
    expect(fresh().SMTP_URL).toBe(VALID.SMTP_URL);
    expect(getEnv).toBeTypeOf("function");
  });

  it("getDatabaseEnv reads DATABASE_URL from process.env", async () => {
    vi.stubEnv("DATABASE_URL", VALID_URL);
    const { getDatabaseEnv: fresh } = await import("./env");
    expect(fresh().DATABASE_URL).toBe(VALID_URL);
    expect(getDatabaseEnv).toBeTypeOf("function");
  });
});
