import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { getDb } from "@/db/client";
import { chore, chore_assignment, family_member } from "@/db/schema";

import { createTestAuth, signUpUser } from "../../tests/integration/auth";
import {
  addMember,
  createFamilyWithParent,
} from "../../tests/integration/families";

import {
  ensureChore,
  getSchedule,
  type ScheduleView,
  setSlot,
  type SlotInput,
} from "./schedule";

async function memberIdOf(userId: string): Promise<string> {
  const [row] = await getDb()
    .select({ id: family_member.id })
    .from(family_member)
    .where(eq(family_member.userId, userId));
  return row.id;
}

/** A family with a parent Pat and a child Sam. */
async function setup() {
  const { auth } = createTestAuth();
  const family = await createFamilyWithParent(auth, { parentName: "Pat" });
  const child = await addMember(auth, family.familyId, "child", "Sam");
  return {
    auth,
    ...family,
    parentMemberId: await memberIdOf(family.parent.id),
    child,
  };
}

async function scheduleFor(
  headers: Headers,
  auth: ReturnType<typeof createTestAuth>["auth"],
): Promise<ScheduleView> {
  const result = await getSchedule(headers, { auth });
  if (!result.ok || !result.schedule) throw new Error("no schedule");
  return result.schedule;
}

function slot(schedule: ScheduleView, weekday: number, timeOfDay: string) {
  return schedule.days[weekday - 1].slots.find(
    (s) => s.timeOfDay === timeOfDay,
  );
}

describe("getSchedule", () => {
  it("gives a new family one Dog walk chore with 7 empty days from Monday", async () => {
    const { auth, parent, familyId } = await setup();

    const schedule = await scheduleFor(parent.headers, auth);

    expect(schedule.familyName).toBe("The Smiths");
    expect(schedule.choreName).toBe("Dog walk");
    expect(schedule.days.map((d) => d.label)).toEqual([
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ]);
    for (const day of schedule.days) {
      expect(day.slots.map((s) => s.label)).toEqual([
        "Morning",
        "Afternoon",
        "Evening",
      ]);
      expect(day.slots.every((s) => s.member === null)).toBe(true);
    }
    const chores = await getDb()
      .select()
      .from(chore)
      .where(eq(chore.familyId, familyId));
    expect(chores).toHaveLength(1);
    expect(chores[0]).toMatchObject({ kind: "dog_walk", name: "Dog walk" });
  });

  it("creates one chore when two first reads happen at once", async () => {
    const { auth, parent, child, familyId } = await setup();

    const [a, b, c] = await Promise.all([
      getSchedule(parent.headers, { auth }),
      getSchedule(child.headers, { auth }),
      ensureChore(getDb(), familyId, "dog_walk"),
    ]);

    const chores = await getDb()
      .select()
      .from(chore)
      .where(eq(chore.familyId, familyId));
    expect(chores).toHaveLength(1);
    expect(a.ok && a.schedule?.choreId).toBe(chores[0].id);
    expect(b.ok && b.schedule?.choreId).toBe(chores[0].id);
    expect(c.id).toBe(chores[0].id);
  });

  it("shows a parent the whole week with names, and lets them edit", async () => {
    const { auth, parent, child, familyId } = await setup();
    const { id: choreId } = await ensureChore(getDb(), familyId, "dog_walk");
    await getDb().insert(chore_assignment).values({
      choreId,
      weekday: 2,
      timeOfDay: "evening",
      memberId: child.memberId,
    });

    const schedule = await scheduleFor(parent.headers, auth);

    expect(schedule.canEdit).toBe(true);
    expect(slot(schedule, 2, "evening")?.member).toEqual({
      memberId: child.memberId,
      name: "Sam",
    });
    expect(slot(schedule, 2, "morning")?.member).toBeNull();
    expect(schedule.members.map((m) => m.name)).toEqual(["Pat", "Sam"]);
  });

  it("shows a child the whole week with names, without editing", async () => {
    const { auth, child, parentMemberId, familyId } = await setup();
    const { id: choreId } = await ensureChore(getDb(), familyId, "dog_walk");
    await getDb().insert(chore_assignment).values({
      choreId,
      weekday: 5,
      timeOfDay: "morning",
      memberId: parentMemberId,
    });

    const schedule = await scheduleFor(child.headers, auth);

    expect(schedule.canEdit).toBe(false);
    expect(slot(schedule, 5, "morning")?.member?.name).toBe("Pat");
    expect(slot(schedule, 5, "afternoon")?.member).toBeNull();
  });

  it("returns no schedule for a signed-in user without a family", async () => {
    const { auth } = createTestAuth();
    const loner = await signUpUser(auth);

    expect(await getSchedule(loner.headers, { auth })).toEqual({
      ok: true,
      schedule: null,
    });
  });

  it("rejects a request without a session", async () => {
    const { auth } = createTestAuth();

    expect(await getSchedule(new Headers(), { auth })).toMatchObject({
      ok: false,
      status: 401,
      code: "UNAUTHENTICATED",
    });
  });

  it("never returns another family's chore or assignments", async () => {
    const smiths = await setup();
    const { id: smithChore } = await ensureChore(
      getDb(),
      smiths.familyId,
      "dog_walk",
    );
    await getDb().insert(chore_assignment).values({
      choreId: smithChore,
      weekday: 1,
      timeOfDay: "morning",
      memberId: smiths.child.memberId,
    });
    const jones = await createFamilyWithParent(smiths.auth, {
      name: "The Joneses",
      parentName: "Jo",
    });

    const schedule = await scheduleFor(jones.parent.headers, smiths.auth);

    expect(schedule.choreId).not.toBe(smithChore);
    expect(slot(schedule, 1, "morning")?.member).toBeNull();
    expect(schedule.members.map((m) => m.name)).toEqual(["Jo"]);
  });
});

describe("setSlot", () => {
  async function withChore() {
    const s = await setup();
    const { id: choreId } = await ensureChore(getDb(), s.familyId, "dog_walk");
    return { ...s, choreId };
  }

  async function rows(choreId: string) {
    return getDb()
      .select()
      .from(chore_assignment)
      .where(eq(chore_assignment.choreId, choreId));
  }

  it("lets a parent assign a child and a parent, reassign and clear", async () => {
    const { auth, parent, child, parentMemberId, choreId } = await withChore();

    expect(
      await setSlot(
        parent.headers,
        { choreId, weekday: 1, timeOfDay: "morning", memberId: child.memberId },
        { auth },
      ),
    ).toEqual({ ok: true });
    let schedule = await scheduleFor(parent.headers, auth);
    expect(slot(schedule, 1, "morning")?.member?.name).toBe("Sam");

    await setSlot(
      parent.headers,
      { choreId, weekday: 1, timeOfDay: "morning", memberId: parentMemberId },
      { auth },
    );
    schedule = await scheduleFor(parent.headers, auth);
    expect(slot(schedule, 1, "morning")?.member?.name).toBe("Pat");
    expect(await rows(choreId)).toHaveLength(1);

    await setSlot(
      parent.headers,
      { choreId, weekday: 1, timeOfDay: "morning", memberId: null },
      { auth },
    );
    schedule = await scheduleFor(parent.headers, auth);
    expect(slot(schedule, 1, "morning")?.member).toBeNull();
    expect(await rows(choreId)).toHaveLength(0);
  });

  it("lets one member hold several slots, kept for later reads", async () => {
    const { auth, parent, child, choreId } = await withChore();
    const slots = [
      [3, "morning"],
      [3, "evening"],
      [6, "afternoon"],
    ] as const;
    for (const [weekday, timeOfDay] of slots) {
      await setSlot(
        parent.headers,
        { choreId, weekday, timeOfDay, memberId: child.memberId },
        { auth },
      );
    }

    // A later read, as the child, sees the same template.
    const schedule = await scheduleFor(child.headers, auth);
    for (const [weekday, timeOfDay] of slots) {
      expect(slot(schedule, weekday, timeOfDay)?.member?.name).toBe("Sam");
    }
    expect(slot(schedule, 3, "afternoon")?.member).toBeNull();
  });

  it("forbids a child to assign, change or clear any slot", async () => {
    const { auth, parent, child, parentMemberId, choreId } = await withChore();
    await setSlot(
      parent.headers,
      { choreId, weekday: 2, timeOfDay: "evening", memberId: parentMemberId },
      { auth },
    );
    const before = await rows(choreId);

    for (const input of [
      { weekday: 4, timeOfDay: "morning", memberId: child.memberId },
      { weekday: 2, timeOfDay: "evening", memberId: child.memberId },
      { weekday: 2, timeOfDay: "evening", memberId: null },
    ] as const) {
      expect(
        await setSlot(child.headers, { choreId, ...input }, { auth }),
      ).toMatchObject({ ok: false, status: 403, code: "FORBIDDEN" });
    }
    expect(await rows(choreId)).toEqual(before);
  });

  it("rejects a parent changing another family's schedule", async () => {
    const smiths = await withChore();
    const jones = await createFamilyWithParent(smiths.auth, {
      name: "The Joneses",
      parentName: "Jo",
    });

    expect(
      await setSlot(
        jones.parent.headers,
        {
          choreId: smiths.choreId,
          weekday: 1,
          timeOfDay: "morning",
          memberId: smiths.child.memberId,
        },
        { auth: smiths.auth },
      ),
    ).toMatchObject({ ok: false, code: "CHORE_NOT_FOUND" });
    expect(
      await setSlot(
        jones.parent.headers,
        {
          choreId: smiths.choreId,
          weekday: 1,
          timeOfDay: "morning",
          memberId: null,
        },
        { auth: smiths.auth },
      ),
    ).toMatchObject({ ok: false, code: "CHORE_NOT_FOUND" });
    expect(await rows(smiths.choreId)).toHaveLength(0);
  });

  it("refuses to assign someone who isn't in the family", async () => {
    const smiths = await withChore();
    const jones = await createFamilyWithParent(smiths.auth, {
      name: "The Joneses",
      parentName: "Jo",
    });
    const joMemberId = await memberIdOf(jones.parent.id);

    for (const memberId of [joMemberId, "no-such-member"]) {
      expect(
        await setSlot(
          smiths.parent.headers,
          {
            choreId: smiths.choreId,
            weekday: 1,
            timeOfDay: "morning",
            memberId,
          },
          { auth: smiths.auth },
        ),
      ).toMatchObject({ ok: false, code: "MEMBER_NOT_FOUND" });
    }
    expect(await rows(smiths.choreId)).toHaveLength(0);
  });

  it("rejects a weekday or time of day that doesn't exist", async () => {
    const { auth, parent, child, choreId } = await withChore();

    for (const bad of [
      { weekday: 0, timeOfDay: "morning" },
      { weekday: 8, timeOfDay: "morning" },
      { weekday: 1.5, timeOfDay: "morning" },
      { weekday: 1, timeOfDay: "night" },
    ]) {
      expect(
        await setSlot(
          parent.headers,
          { choreId, memberId: child.memberId, ...bad } as SlotInput,
          { auth },
        ),
      ).toMatchObject({ ok: false, status: 400, code: "INVALID_SLOT" });
    }
    expect(await rows(choreId)).toHaveLength(0);
  });

  it("rejects a request without a session, or from someone without a family", async () => {
    const { auth, child, choreId } = await withChore();
    const loner = await signUpUser(auth);
    const input = {
      choreId,
      weekday: 1,
      timeOfDay: "morning",
      memberId: child.memberId,
    } as const;

    expect(await setSlot(new Headers(), input, { auth })).toMatchObject({
      ok: false,
      status: 401,
    });
    expect(await setSlot(loner.headers, input, { auth })).toMatchObject({
      ok: false,
      code: "NO_FAMILY",
    });
    expect(await rows(choreId)).toHaveLength(0);
  });
});

describe("setSlot when the member is removed at the same moment", () => {
  /** The test database, except that raw statements fail with `error`. */
  function failingExecute(error: unknown) {
    const db = getDb();
    return new Proxy(db, {
      get(target, prop, receiver) {
        if (prop === "execute") {
          return async () => {
            throw error;
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    });
  }

  it("reports the member as gone when the foreign key fails", async () => {
    const { auth, parent, child, familyId } = await setup();
    const { id: choreId } = await ensureChore(getDb(), familyId, "dog_walk");
    const fkError = Object.assign(new Error("Failed query"), {
      cause: { code: "23503" },
    });

    expect(
      await setSlot(
        parent.headers,
        { choreId, weekday: 1, timeOfDay: "morning", memberId: child.memberId },
        { auth, db: failingExecute(fkError) },
      ),
    ).toMatchObject({ ok: false, code: "MEMBER_NOT_FOUND" });
  });

  it("lets any other database error through", async () => {
    const { auth, parent, child, familyId } = await setup();
    const { id: choreId } = await ensureChore(getDb(), familyId, "dog_walk");

    await expect(
      setSlot(
        parent.headers,
        { choreId, weekday: 1, timeOfDay: "morning", memberId: child.memberId },
        { auth, db: failingExecute(new Error("connection lost")) },
      ),
    ).rejects.toThrow("connection lost");
  });
});
