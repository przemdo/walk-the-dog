import { describe, expect, it } from "vitest";

import { createTestAuth, TEST_APP_URL } from "../../tests/integration/auth";
import {
  addMember,
  createFamilyWithParent,
} from "../../tests/integration/families";
import { callAuth } from "../../tests/integration/http";

import { leave, removeMember } from "./families";
import { accept, invite } from "./invitations";
import { getSchedule, type ScheduleView, setSlot } from "./schedule";
import type { TimeOfDay, Weekday } from "./week";

// Removing a membership, by any route, empties that member's slots: the
// assignments reference the membership and are deleted with it.

type Auth = ReturnType<typeof createTestAuth>["auth"];

async function scheduleFor(headers: Headers, auth: Auth) {
  const result = await getSchedule(headers, { auth });
  if (!result.ok || !result.schedule) throw new Error("no schedule");
  return result.schedule;
}

function holderOf(
  schedule: ScheduleView,
  weekday: Weekday,
  timeOfDay: TimeOfDay,
): string | null {
  const slot = schedule.days[weekday - 1].slots.find(
    (s) => s.timeOfDay === timeOfDay,
  );
  return slot?.member?.name ?? null;
}

async function setup() {
  const { auth, mailer } = createTestAuth();
  const family = await createFamilyWithParent(auth, { parentName: "Pat" });
  const { choreId } = await scheduleFor(family.parent.headers, auth);
  const assign = async (
    memberId: string,
    weekday: Weekday,
    timeOfDay: TimeOfDay,
  ) => {
    const result = await setSlot(
      family.parent.headers,
      { choreId, weekday, timeOfDay, memberId },
      { auth },
    );
    expect(result.ok).toBe(true);
  };
  return { auth, mailer, ...family, choreId, assign };
}

describe("slots of a member who leaves the family", () => {
  it("become empty when a parent removes them", async () => {
    const { auth, parent, familyId, assign } = await setup();
    const sam = await addMember(auth, familyId, "child", "Sam");
    await assign(sam.memberId, 1, "morning");
    await assign(sam.memberId, 4, "evening");

    expect(
      (await removeMember(parent.headers, sam.memberId, { auth })).ok,
    ).toBe(true);

    const schedule = await scheduleFor(parent.headers, auth);
    expect(holderOf(schedule, 1, "morning")).toBeNull();
    expect(holderOf(schedule, 4, "evening")).toBeNull();
  });

  it("become empty when they are removed through the plugin's route", async () => {
    const { auth, parent, familyId, assign } = await setup();
    const sam = await addMember(auth, familyId, "child", "Sam");
    const kim = await addMember(auth, familyId, "child", "Kim");
    await assign(sam.memberId, 2, "afternoon");
    await assign(kim.memberId, 2, "evening");

    const viaRoute = await callAuth(auth, "/organization/remove-member", {
      headers: parent.headers,
      body: { memberIdOrEmail: sam.memberId, organizationId: familyId },
    });

    expect(viaRoute.status).toBe(200);
    const schedule = await scheduleFor(parent.headers, auth);
    expect(holderOf(schedule, 2, "afternoon")).toBeNull();
    // Other members' slots are untouched.
    expect(holderOf(schedule, 2, "evening")).toBe("Kim");
  });

  it("become empty when a child leaves", async () => {
    const { auth, parent, familyId, assign } = await setup();
    const sam = await addMember(auth, familyId, "child", "Sam");
    await assign(sam.memberId, 6, "morning");

    expect((await leave(sam.headers, { auth })).ok).toBe(true);

    const schedule = await scheduleFor(parent.headers, auth);
    expect(holderOf(schedule, 6, "morning")).toBeNull();
  });

  it("become empty when one of two parents leaves", async () => {
    const { auth, parent, familyId, assign } = await setup();
    const alex = await addMember(auth, familyId, "parent", "Alex");
    await assign(alex.memberId, 7, "evening");

    expect((await leave(alex.headers, { auth })).ok).toBe(true);

    const schedule = await scheduleFor(parent.headers, auth);
    expect(holderOf(schedule, 7, "evening")).toBeNull();
  });

  it("are not given back when the member joins again", async () => {
    const { auth, mailer, parent, familyId, assign } = await setup();
    const sam = await addMember(auth, familyId, "child", "Sam");
    await assign(sam.memberId, 1, "morning");
    await assign(sam.memberId, 3, "afternoon");
    await removeMember(parent.headers, sam.memberId, { auth });

    const sent = await invite(
      parent.headers,
      { email: sam.email, role: "child" },
      { auth, mailer, appUrl: TEST_APP_URL },
    );
    if (!sent.ok) throw new Error(sent.message);
    expect((await accept(sam.headers, sent.invitationId, { auth })).ok).toBe(
      true,
    );

    const schedule = await scheduleFor(sam.headers, auth);
    expect(schedule.members.map((m) => m.name)).toContain("Sam");
    for (const day of schedule.days) {
      for (const slot of day.slots) expect(slot.member).toBeNull();
    }
  });
});
