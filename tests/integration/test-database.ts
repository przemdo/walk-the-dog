import { sql } from "drizzle-orm";

import type { Database } from "@/db/client";

/** The local docker-compose test database; CI overrides it. */
const LOCAL_TEST_DATABASE_URL =
  "postgres://walkthedog:walkthedog@localhost:5433/walkthedog_test";

/**
 * The database integration tests run against. Refuses anything whose name
 * doesn't end in `_test`, so tests can never wipe a real database.
 */
export function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL ?? LOCAL_TEST_DATABASE_URL;
  const name = new URL(url).pathname.replace(/^\//, "");
  if (!name.endsWith("_test")) {
    throw new Error(
      `Refusing to run integration tests against database "${name}": its name must end in "_test".`,
    );
  }
  return url;
}

/** Empties every application table, keeping the migration history. */
export async function truncateAllTables(db: Database): Promise<void> {
  const result = await db.execute<{ tablename: string }>(
    sql`select tablename from pg_tables where schemaname = 'public'`,
  );
  if (result.rows.length === 0) return;

  const tables = result.rows
    .map(({ tablename }) => `"public"."${tablename}"`)
    .join(", ");
  await db.execute(
    sql.raw(`truncate table ${tables} restart identity cascade`),
  );
}
