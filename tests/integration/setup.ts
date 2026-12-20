import { afterAll, afterEach } from "vitest";

import { closeDb, getDb } from "@/db/client";

import { testDatabaseUrl, truncateAllTables } from "./test-database";

// App code reads DATABASE_URL lazily, so setting it here, before any test
// runs, points every query at the test database.
process.env.DATABASE_URL = testDatabaseUrl();

// Every test starts from empty tables.
afterEach(async () => {
  await truncateAllTables(getDb());
});

afterAll(async () => {
  await closeDb();
});
