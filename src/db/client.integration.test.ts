import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { closeDb, getDb } from "./client";

describe("database client", () => {
  it("runs a query against the test database", async () => {
    const result = await getDb().execute<{ database: string }>(
      sql`select current_database() as database`,
    );

    expect(result.rows[0]?.database).toMatch(/_test$/);
  });

  it("has the migrations applied", async () => {
    const result = await getDb().execute<{ count: number }>(
      sql`select count(*)::int as count from drizzle.__drizzle_migrations`,
    );

    expect(result.rows[0]?.count).toBeGreaterThan(0);
  });

  it("reuses one connection pool until it is closed", async () => {
    const first = getDb();
    expect(getDb()).toBe(first);

    await closeDb();
    const second = getDb();

    expect(second).not.toBe(first);
    await expect(second.execute(sql`select 1`)).resolves.toBeDefined();
  });

  it("closing twice is harmless", async () => {
    await closeDb();
    await expect(closeDb()).resolves.toBeUndefined();
  });
});
