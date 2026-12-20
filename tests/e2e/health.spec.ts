import { expect, test } from "@playwright/test";

test.describe("Health check reports database status", () => {
  test("database reachable", async ({ request }) => {
    const response = await request.get("/api/health");

    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: "ok", database: "ok" });
  });
});
