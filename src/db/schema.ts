// Drizzle table definitions. Run `npm run db:generate` after editing.
// Accounts, sessions and families are Better Auth's tables (auth-schema.ts).
import { sql } from "drizzle-orm";
import {
  check,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

import { family, family_member } from "./auth-schema";

export * from "./auth-schema";

/**
 * A chore a family shares. Chores are records so more can be added later;
 * for now every family has exactly one, the dog walk (kind "dog_walk").
 */
export const chore = pgTable(
  "chore",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    familyId: text()
      .notNull()
      .references(() => family.id, { onDelete: "cascade" }),
    /** Stable key the code looks chores up by. */
    kind: text().notNull(),
    /** What the UI shows. */
    name: text().notNull(),
    createdAt: timestamp().defaultNow().notNull(),
  },
  (table) => [
    unique("chore_family_kind_unique").on(table.familyId, table.kind),
  ],
);

/**
 * Who does a chore in one slot of the repeating weekly template. A slot with
 * no row is empty. Deleting a membership deletes its assignments, so the
 * slots of a member who is removed or leaves become empty.
 */
export const chore_assignment = pgTable(
  "chore_assignment",
  {
    choreId: text()
      .notNull()
      .references(() => chore.id, { onDelete: "cascade" }),
    /** ISO weekday: 1 = Monday … 7 = Sunday. */
    weekday: smallint().notNull(),
    /** "morning", "afternoon" or "evening". */
    timeOfDay: text().notNull(),
    memberId: text()
      .notNull()
      .references(() => family_member.id, { onDelete: "cascade" }),
    updatedAt: timestamp().defaultNow().notNull(),
  },
  (table) => [
    primaryKey({
      name: "chore_assignment_pk",
      columns: [table.choreId, table.weekday, table.timeOfDay],
    }),
    check(
      "chore_assignment_weekday_check",
      sql`${table.weekday} between 1 and 7`,
    ),
    check(
      "chore_assignment_time_of_day_check",
      sql`${table.timeOfDay} in ('morning', 'afternoon', 'evening')`,
    ),
  ],
);
