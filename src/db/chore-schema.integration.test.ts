import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { createTestAuth } from "../../tests/integration/auth";
import {
  addMember,
  createFamilyWithParent,
} from "../../tests/integration/families";

import { getDb } from "./client";
import { chore, chore_assignment } from "./schema";

// The database itself keeps the weekly template well-formed: one member per
// slot, real weekdays and times of day only.

async function setup() {
  const { auth } = createTestAuth();
  const { familyId } = await createFamilyWithParent(auth);
  const child = await addMember(auth, familyId, "child");
  const [created] = await getDb()
    .insert(chore)
    .values({ familyId, kind: "dog_walk", name: "Dog walk" })
    .returning();
  return { familyId, choreId: created.id, memberId: child.memberId };
}

/** Postgres error code of a failed query (Drizzle wraps the pg error). */
async function errorCode(query: Promise<unknown>): Promise<string | undefined> {
  try {
    await query;
  } catch (error) {
    const e = error as { code?: string; cause?: { code?: string } };
    return e.cause?.code ?? e.code;
  }
  return undefined;
}

describe("chore tables", () => {
  it("keep at most one assignment per slot", async () => {
    const { choreId, memberId } = await setup();
    const slot = { choreId, weekday: 1, timeOfDay: "morning", memberId };
    await getDb().insert(chore_assignment).values(slot);

    expect(await errorCode(getDb().insert(chore_assignment).values(slot))).toBe(
      "23505", // unique_violation
    );
  });

  it("reject a weekday outside 1–7", async () => {
    const { choreId, memberId } = await setup();
    for (const weekday of [0, 8]) {
      expect(
        await errorCode(
          getDb()
            .insert(chore_assignment)
            .values({ choreId, weekday, timeOfDay: "morning", memberId }),
        ),
      ).toBe("23514"); // check_violation
    }
  });

  it("reject an unknown time of day", async () => {
    const { choreId, memberId } = await setup();
    expect(
      await errorCode(
        getDb()
          .insert(chore_assignment)
          .values({ choreId, weekday: 2, timeOfDay: "night", memberId }),
      ),
    ).toBe("23514");
  });

  it("keep one chore of a kind per family", async () => {
    const { familyId } = await setup();
    expect(
      await errorCode(
        getDb()
          .insert(chore)
          .values({ familyId, kind: "dog_walk", name: "Dog walk" }),
      ),
    ).toBe("23505");
  });

  it("are emptied between tests", async () => {
    const result = await getDb().execute<{ chores: number; slots: number }>(
      sql`select (select count(*)::int from chore) as chores,
                 (select count(*)::int from chore_assignment) as slots`,
    );
    expect(result.rows[0]).toEqual({ chores: 0, slots: 0 });
  });
});
