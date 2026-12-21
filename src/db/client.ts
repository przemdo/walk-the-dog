import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { getDatabaseEnv } from "@/lib/env";

import * as schema from "./schema";

export type Database = NodePgDatabase<typeof schema> & { $client: Pool };

/** Creates a Drizzle database backed by its own connection pool. */
export function createDb(connectionString: string): Database {
  const pool = new Pool({ connectionString, max: 5 });
  return drizzle({ client: pool, schema, casing: "snake_case" });
}

// One pool per server process. Kept on globalThis so that hot reloads in
// development don't open a new pool on every edit.
const globalForDb = globalThis as typeof globalThis & { __db?: Database };

/** The app's shared database connection, created on first use. */
export function getDb(): Database {
  globalForDb.__db ??= createDb(getDatabaseEnv().DATABASE_URL);
  return globalForDb.__db;
}

/** Closes the shared connection, if one was opened. */
export async function closeDb(): Promise<void> {
  const db = globalForDb.__db;
  globalForDb.__db = undefined;
  await db?.$client.end();
}
