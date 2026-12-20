import { afterEach, describe, expect, it, vi } from "vitest";

import { getEnv, parseEnv } from "./env";

const VALID_URL = "postgres://user:secret@localhost:5432/walkthedog";

describe("parseEnv", () => {
  it("accepts a postgres:// URL", () => {
    expect(parseEnv({ DATABASE_URL: VALID_URL })).toEqual({
      DATABASE_URL: VALID_URL,
    });
  });

  it("accepts a postgresql:// URL", () => {
    const url = "postgresql://user@db.example.com/app?sslmode=require";
    expect(parseEnv({ DATABASE_URL: url }).DATABASE_URL).toBe(url);
  });

  it("rejects a missing DATABASE_URL", () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
  });

  it("rejects a value that is not a URL", () => {
    expect(() => parseEnv({ DATABASE_URL: "not a url" })).toThrow(
      /DATABASE_URL/,
    );
  });

  it("rejects a URL for another database", () => {
    expect(() =>
      parseEnv({ DATABASE_URL: "mysql://user:pw@localhost/app" }),
    ).toThrow(/postgres/);
  });

  it("does not echo the value in the error", () => {
    let message = "";
    try {
      parseEnv({ DATABASE_URL: "mysql://user:hunter2@localhost/app" });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/DATABASE_URL/);
    expect(message).not.toContain("hunter2");
  });
});

describe("getEnv", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("reads DATABASE_URL from process.env", () => {
    vi.stubEnv("DATABASE_URL", VALID_URL);
    expect(getEnv().DATABASE_URL).toBe(VALID_URL);
  });
});
