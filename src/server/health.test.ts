import { afterEach, describe, expect, it, vi } from "vitest";

import { checkHealth } from "./health";

const OK = { status: "ok", database: "ok" };
const UNREACHABLE = { status: "error", database: "unreachable" };

describe("checkHealth", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("reports ok when the database answers", async () => {
    const result = await checkHealth({ ping: async () => [{ ok: 1 }] });

    expect(result).toEqual({ httpStatus: 200, body: OK });
  });

  it("reports unreachable when the query fails", async () => {
    const log = vi.fn();
    const result = await checkHealth({
      ping: async () => {
        throw new Error("connect ECONNREFUSED 10.0.0.5:5432");
      },
      log,
    });

    expect(result).toEqual({ httpStatus: 503, body: UNREACHABLE });
    expect(log).toHaveBeenCalledWith(expect.stringContaining("ECONNREFUSED"));
  });

  it("reports unreachable when a non-Error value is thrown", async () => {
    const log = vi.fn();
    const result = await checkHealth({
      ping: () => Promise.reject("socket hang up"),
      log,
    });

    expect(result.httpStatus).toBe(503);
    expect(log).toHaveBeenCalledWith(expect.stringContaining("socket hang up"));
  });

  it("reports unreachable when the database does not answer in time", async () => {
    vi.useFakeTimers();
    const log = vi.fn();
    const pending = checkHealth({
      ping: () => new Promise(() => {}),
      timeoutMs: 1_000,
      log,
    });

    await vi.advanceTimersByTimeAsync(1_000);

    expect(await pending).toEqual({ httpStatus: 503, body: UNREACHABLE });
    expect(log).toHaveBeenCalledWith(expect.stringContaining("timed out"));
  });

  it("logs to console.error by default", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    await checkHealth({ ping: () => Promise.reject(new Error("boom")) });

    expect(spy).toHaveBeenCalledWith(expect.stringContaining("boom"));
    spy.mockRestore();
  });

  it("never puts error details in the response body", async () => {
    const secret =
      "password authentication failed for postgres://admin:hunter2@db.internal:5432/prod";
    const result = await checkHealth({
      ping: async () => {
        throw new Error(secret);
      },
      log: () => {},
    });

    const body = JSON.stringify(result.body);
    expect(body).not.toContain("hunter2");
    expect(body).not.toContain("db.internal");
    expect(body).not.toContain("password");
  });
});
