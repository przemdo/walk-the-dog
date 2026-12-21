import { afterAll, afterEach } from "vitest";

import { closeDb, getDb } from "@/db/client";

import { TEST_ENV } from "../test-env";

import { testDatabaseUrl, truncateAllTables } from "./test-database";

// App code reads its environment lazily, so setting it here, before any test
// runs, points every query at the test database.
process.env.DATABASE_URL = testDatabaseUrl();
Object.assign(process.env, TEST_ENV);

// Every test starts from empty tables.
afterEach(async () => {
  await truncateAllTables(getDb());
});

afterAll(async () => {
  await closeDb();
});
