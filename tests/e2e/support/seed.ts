import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";

import { createDb, type Database } from "@/db/client";
import {
  chore_assignment,
  family_invitation,
  family_member,
} from "@/db/schema";
import { type Auth, createAuth } from "@/server/auth";
import { invite } from "@/server/invitations";
import { createSmtpMailer } from "@/server/mail";
import type { FamilyRole } from "@/server/roles";
import { ensureChore } from "@/server/schedule";
import type { TimeOfDay, Weekday } from "@/server/week";

import { testDatabaseUrl } from "../../integration/test-database";
import { TEST_ENV } from "../../test-env";

import { PASSWORD, uniqueEmail } from "./accounts";

// Creates users and families straight in the test database, for tests whose
// subject is something else (a child's view, removing a member, ...). The
// flows under test still go through the UI.

let db: Database | undefined;
let auth: Auth | undefined;

function seedAuth(): Auth {
  db ??= createDb(testDatabaseUrl());
  auth ??= createAuth({
    db,
    mailer: { send: async () => {} },
    baseURL: "http://localhost:3100",
    secret: TEST_ENV.BETTER_AUTH_SECRET,
    rateLimit: false,
  });
  return auth;
}

export type SeededUser = {
  id: string;
  name: string;
  email: string;
  password: string;
};

export async function seedUser(
  name: string,
): Promise<SeededUser & { headers: Headers }> {
  const email = uniqueEmail(name.toLowerCase().replace(/\W+/g, ""));
  const { headers, response } = await seedAuth().api.signUpEmail({
    body: { name, email, password: PASSWORD },
    returnHeaders: true,
  });
  const cookie = headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  return {
    id: response.user.id,
    name,
    email,
    password: PASSWORD,
    headers: new Headers({ cookie }),
  };
}

export type SeededFamily = {
  familyId: string;
  familyName: string;
  parent: SeededUser;
  members: (SeededUser & { role: FamilyRole })[];
};

/** A family with a first parent and the given extra members. */
export async function seedFamily({
  familyName = "The Smiths",
  parentName = "Pat",
  members = [{ name: "Kid", role: "child" as FamilyRole }],
}: {
  familyName?: string;
  parentName?: string;
  members?: { name: string; role: FamilyRole }[];
} = {}): Promise<SeededFamily> {
  const api = seedAuth().api;
  const parent = await seedUser(parentName);
  const created = await api.createOrganization({
    headers: parent.headers,
    body: { name: familyName, slug: `family-${randomUUID()}` },
  });
  const added = [];
  for (const member of members) {
    const seeded = await seedUser(member.name);
    await api.addMember({
      body: {
        userId: seeded.id,
        role: member.role,
        organizationId: created.id,
      },
    });
    added.push({ ...seeded, role: member.role });
  }
  return { familyId: created.id, familyName, parent, members: added };
}

/**
 * A parent of the family invites an address through the invitations module,
 * so the real invitation email lands in Mailpit for the test to open.
 */
export async function seedInvitation(
  family: SeededFamily,
  { email, role }: { email: string; role: FamilyRole },
): Promise<string> {
  const parentHeaders = (
    await seedAuth().api.signInEmail({
      body: { email: family.parent.email, password: family.parent.password },
      returnHeaders: true,
    })
  ).headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  const sent = await invite(
    new Headers({ cookie: parentHeaders }),
    { email, role },
    {
      auth: seedAuth(),
      db,
      mailer: createSmtpMailer({
        smtpUrl: TEST_ENV.SMTP_URL,
        from: TEST_ENV.MAIL_FROM,
      }),
      appUrl: "http://localhost:3100",
    },
  );
  if (!sent.ok || !sent.emailSent) {
    throw new Error(`seeding an invitation failed: ${JSON.stringify(sent)}`);
  }
  return sent.invitationId;
}

/** Makes every invitation to an address expired, as if 7 days had passed. */
export async function expireInvitationsTo(email: string): Promise<void> {
  seedAuth();
  await db!
    .update(family_invitation)
    .set({ expiresAt: new Date(Date.now() - 60_000) })
    .where(eq(family_invitation.email, email.toLowerCase()));
}

/** Assigns a member of a seeded family to a slot of its dog-walk schedule. */
export async function seedSlot(
  family: SeededFamily,
  who: SeededUser,
  weekday: Weekday,
  timeOfDay: TimeOfDay,
): Promise<void> {
  seedAuth();
  const { id: choreId } = await ensureChore(db!, family.familyId, "dog_walk");
  const [membership] = await db!
    .select({ id: family_member.id })
    .from(family_member)
    .where(eq(family_member.userId, who.id));
  await db!
    .insert(chore_assignment)
    .values({ choreId, weekday, timeOfDay, memberId: membership.id });
}
