import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { getDb } from "@/db/client";
import { user } from "@/db/schema";

import {
  createTestAuth,
  signUpUser,
  TEST_PASSWORD,
  uniqueEmail,
} from "../../tests/integration/auth";
import { truncateAllTables } from "../../tests/integration/test-database";

describe("auth instance on the test database", () => {
  it("stores a signed-up user in the user table and reads it back", async () => {
    const { auth } = createTestAuth();
    const email = uniqueEmail("alex");

    const created = await signUpUser(auth, { name: "Alex", email });

    const [row] = await getDb()
      .select()
      .from(user)
      .where(eq(user.id, created.id));
    expect(row).toMatchObject({ name: "Alex", email, emailVerified: false });

    const session = await auth.api.getSession({ headers: created.headers });
    expect(session?.user.id).toBe(created.id);
  });

  it("writes snake_case columns, matching the Drizzle client's casing", async () => {
    const { auth } = createTestAuth();
    await signUpUser(auth);

    const result = await getDb().execute<{ column_name: string }>(
      sql`select column_name from information_schema.columns where table_name = 'session'`,
    );
    const columns = result.rows.map((r) => r.column_name);
    expect(columns).toEqual(
      expect.arrayContaining([
        "user_id",
        "expires_at",
        "active_organization_id",
      ]),
    );
  });

  it("logs in with the stored password", async () => {
    const { auth } = createTestAuth();
    const email = uniqueEmail();
    await signUpUser(auth, { email });

    const result = await auth.api.signInEmail({
      body: { email, password: TEST_PASSWORD },
    });
    expect(result.user.email).toBe(email);
  });

  it("is emptied between tests along with the other tables", async () => {
    const { auth } = createTestAuth();
    await signUpUser(auth);
    await truncateAllTables(getDb());

    const rows = await getDb().select().from(user);
    expect(rows).toHaveLength(0);
  });
});
