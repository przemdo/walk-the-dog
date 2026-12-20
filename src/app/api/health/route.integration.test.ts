import { describe, expect, it, vi } from "vitest";

// Outside a Next.js request there is no request to wait for, so connection()
// is replaced with a no-op. Everything else runs for real.
vi.mock("next/server", () => ({ connection: async () => {} }));

const { GET } = await import("./route");

describe("GET /api/health", () => {
  it("reports ok when the database is reachable", async () => {
    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ status: "ok", database: "ok" });
  });
});
