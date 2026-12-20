import { sql } from "drizzle-orm";

import { type Database, getDb } from "@/db/client";

/** The cheapest query that proves the database is answering. */
export async function pingDatabase(db: Database = getDb()): Promise<void> {
  await db.execute(sql`select 1`);
}

export type HealthBody =
  | { status: "ok"; database: "ok" }
  | { status: "error"; database: "unreachable" };

export type HealthResult = { httpStatus: 200 | 503; body: HealthBody };

/** Allows for a Neon cold start, which can take a few seconds. */
export const DEFAULT_TIMEOUT_MS = 5_000;

type Options = {
  /** Runs a trivial query against the database. */
  ping: () => Promise<unknown>;
  timeoutMs?: number;
  /** Where failures are reported. They never reach the response body. */
  log?: (message: string) => void;
};

export async function checkHealth({
  ping,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  log = console.error,
}: Options): Promise<HealthResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`database ping timed out after ${timeoutMs} ms`)),
      timeoutMs,
    );
  });

  try {
    await Promise.race([ping(), timeout]);
    return { httpStatus: 200, body: { status: "ok", database: "ok" } };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    log(`Health check failed: ${reason}`);
    return {
      httpStatus: 503,
      body: { status: "error", database: "unreachable" },
    };
  } finally {
    clearTimeout(timer);
  }
}
