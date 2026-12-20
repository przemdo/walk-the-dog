import { migrate } from "drizzle-orm/node-postgres/migrator";

import { createDb } from "@/db/client";

import { testDatabaseUrl } from "./test-database";

/** Brings the test database up to the latest migration once per run. */
export default async function setup() {
  const db = createDb(testDatabaseUrl());
  try {
    await migrate(db, { migrationsFolder: "src/db/migrations" });
  } finally {
    await db.$client.end();
  }
}
