import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { type Database, getDb } from "@/db/client";
import { chore, chore_assignment, family_member, user } from "@/db/schema";

import { authorize, type Deps, resolveActor } from "./families";
import { can } from "./permissions";
import { fail, forbidden, type Result } from "./results";
import {
  TIME_OF_DAY_KEYS,
  type TimeOfDay,
  TIMES_OF_DAY,
  type Weekday,
  WEEKDAYS,
} from "./week";

/** The chores the app knows. The dog walk is the only one for now. */
export const CHORE_KINDS = { dog_walk: "Dog walk" } as const;

export type ChoreKind = keyof typeof CHORE_KINDS;

export type ScheduleMember = { memberId: string; name: string };

export type SlotView = {
  timeOfDay: TimeOfDay;
  label: string;
  member: ScheduleMember | null;
};

export type DayView = { weekday: Weekday; label: string; slots: SlotView[] };

export type ScheduleView = {
  familyName: string;
  choreId: string;
  choreName: string;
  /** Whether the viewer may assign and clear slots (parents only). */
  canEdit: boolean;
  /** Every current family member, for the parent's picker. */
  members: ScheduleMember[];
  /** Always 7 days from Monday, each with morning, afternoon and evening. */
  days: DayView[];
};

/**
 * The family's chore of a kind, created on first use. Safe to call at the
 * same time from two requests: the unique (family_id, kind) keeps one row.
 */
export async function ensureChore(
  db: Database,
  familyId: string,
  kind: ChoreKind,
): Promise<{ id: string; name: string }> {
  await db
    .insert(chore)
    .values({ familyId, kind, name: CHORE_KINDS[kind] })
    .onConflictDoNothing({ target: [chore.familyId, chore.kind] });
  const [row] = await db
    .select({ id: chore.id, name: chore.name })
    .from(chore)
    .where(and(eq(chore.familyId, familyId), eq(chore.kind, kind)))
    .limit(1);
  return row;
}

function isTimeOfDay(value: string): value is TimeOfDay {
  return (TIME_OF_DAY_KEYS as readonly string[]).includes(value);
}

/**
 * The caller's family's dog-walk schedule. `schedule` is null for a
 * signed-in user without a family.
 */
export async function getSchedule(
  headers: Headers,
  deps: Deps = {},
): Promise<Result<{ schedule: ScheduleView | null }>> {
  const db = deps.db ?? getDb();
  const actor = await resolveActor(headers, { ...deps, db });
  if ("ok" in actor) return actor;
  const { membership } = actor;
  if (!membership) return { ok: true, schedule: null };
  if (!can(membership.role, "viewSchedule")) return forbidden();

  const dogWalk = await ensureChore(db, membership.familyId, "dog_walk");

  const members = await db
    .select({ memberId: family_member.id, name: user.name })
    .from(family_member)
    .innerJoin(user, eq(user.id, family_member.userId))
    .where(eq(family_member.organizationId, membership.familyId))
    .orderBy(asc(family_member.createdAt));
  const byId = new Map(members.map((m) => [m.memberId, m]));

  const assignments = await db
    .select({
      weekday: chore_assignment.weekday,
      timeOfDay: chore_assignment.timeOfDay,
      memberId: chore_assignment.memberId,
    })
    .from(chore_assignment)
    .where(eq(chore_assignment.choreId, dogWalk.id));
  const assigned = new Map<string, ScheduleMember>();
  for (const a of assignments) {
    const member = byId.get(a.memberId);
    if (member && isTimeOfDay(a.timeOfDay)) {
      assigned.set(`${a.weekday}:${a.timeOfDay}`, member);
    }
  }

  return {
    ok: true,
    schedule: {
      familyName: membership.familyName,
      choreId: dogWalk.id,
      choreName: dogWalk.name,
      canEdit: can(membership.role, "editSchedule"),
      members,
      days: WEEKDAYS.map(({ weekday, label }) => ({
        weekday,
        label,
        slots: TIMES_OF_DAY.map(({ timeOfDay, label: slotName }) => ({
          timeOfDay,
          label: slotName,
          member: assigned.get(`${weekday}:${timeOfDay}`) ?? null,
        })),
      })),
    },
  };
}

const slotInput = z.object({
  choreId: z.string().min(1),
  weekday: z.number().int().min(1).max(7),
  timeOfDay: z.enum(TIME_OF_DAY_KEYS),
  /** The member to assign, or null to clear the slot. */
  memberId: z.string().min(1).nullable(),
});

export type SlotInput = z.input<typeof slotInput>;

export const MEMBER_NOT_FOUND_MESSAGE = "That person is not in your family.";

/** Postgres error code of a failed query (Drizzle wraps the pg error). */
function pgErrorCode(error: unknown): string | undefined {
  const e = error as { code?: unknown; cause?: { code?: unknown } };
  const code = e?.cause?.code ?? e?.code;
  return typeof code === "string" ? code : undefined;
}

/**
 * A parent assigns a member of their family to one slot of one of the
 * family's chores, replacing whoever held it, or clears the slot.
 */
export async function setSlot(
  headers: Headers,
  input: SlotInput,
  deps: Deps = {},
): Promise<Result> {
  const db = deps.db ?? getDb();
  const actor = await authorize(headers, "editSchedule", { ...deps, db });
  if ("ok" in actor) return actor;
  const familyId = actor.membership.familyId;

  const parsed = slotInput.safeParse(input);
  if (!parsed.success) {
    return fail(400, "INVALID_SLOT", "That slot doesn't exist.");
  }
  const { choreId, weekday, timeOfDay, memberId } = parsed.data;

  const [owned] = await db
    .select({ id: chore.id })
    .from(chore)
    .where(and(eq(chore.id, choreId), eq(chore.familyId, familyId)))
    .limit(1);
  if (!owned) {
    return fail(404, "CHORE_NOT_FOUND", "That chore is not your family's.");
  }

  if (memberId === null) {
    await db
      .delete(chore_assignment)
      .where(
        and(
          eq(chore_assignment.choreId, choreId),
          eq(chore_assignment.weekday, weekday),
          eq(chore_assignment.timeOfDay, timeOfDay),
        ),
      );
    return { ok: true };
  }

  // One statement: the member is read from the caller's own family, so a
  // member of another family inserts nothing. If the member is removed at
  // the same moment, the foreign key fails instead.
  try {
    const result = await db.execute(sql`
      insert into chore_assignment (chore_id, weekday, time_of_day, member_id, updated_at)
      select ${choreId}::text, ${weekday}::smallint, ${timeOfDay}::text, m.id, now()
      from family_member m
      where m.id = ${memberId} and m.organization_id = ${familyId}
      on conflict (chore_id, weekday, time_of_day)
      do update set member_id = excluded.member_id, updated_at = excluded.updated_at
    `);
    if (result.rowCount === 0) {
      return fail(404, "MEMBER_NOT_FOUND", MEMBER_NOT_FOUND_MESSAGE);
    }
  } catch (error) {
    if (pgErrorCode(error) === "23503") {
      return fail(404, "MEMBER_NOT_FOUND", MEMBER_NOT_FOUND_MESSAGE);
    }
    throw error;
  }
  return { ok: true };
}
