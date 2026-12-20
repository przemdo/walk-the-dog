import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { getDb } from "./client";

// Checks the integration-test harness itself: rows written by one test must
// be gone before the next test starts. The tests run in order within a file.
describe("integration test isolation", () => {
  beforeAll(async () => {
    await getDb().execute(
      sql`create table if not exists isolation_check (id serial primary key, note text)`,
    );
  });

  afterAll(async () => {
    await getDb().execute(sql`drop table if exists isolation_check`);
  });

  it("writes a row", async () => {
    await getDb().execute(
      sql`insert into isolation_check (note) values ('left behind')`,
    );
    const result = await getDb().execute<{ count: number }>(
      sql`select count(*)::int as count from isolation_check`,
    );
    expect(result.rows[0]?.count).toBe(1);
  });

  it("starts the next test with empty tables", async () => {
    const result = await getDb().execute<{ count: number }>(
      sql`select count(*)::int as count from isolation_check`,
    );
    expect(result.rows[0]?.count).toBe(0);
  });
});
