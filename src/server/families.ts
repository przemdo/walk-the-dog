import { randomUUID } from "node:crypto";

import { and, asc, eq } from "drizzle-orm";

import { type Database, getDb } from "@/db/client";
import { family, family_invitation, family_member, user } from "@/db/schema";

import { type Auth, getAuth } from "./auth";
import { familyNameError } from "./family-name";
import { can, type FamilyAction } from "./permissions";
import {
  fail,
  type Failure,
  forbidden,
  fromAuthError,
  noFamily,
  type Result,
  unauthenticated,
} from "./results";
import { type FamilyRole, isFamilyRole } from "./roles";
import { type CurrentUser, getCurrentUser } from "./session";

export type Deps = { auth?: Auth; db?: Database };

export type Membership = {
  memberId: string;
  familyId: string;
  familyName: string;
  role: FamilyRole;
};

export type MemberView = {
  memberId: string;
  userId: string;
  name: string;
  role: FamilyRole;
  isMe: boolean;
};

export type InvitationView = {
  id: string;
  email: string;
  role: FamilyRole;
  expiresAt: Date;
  expired: boolean;
};

export type FamilyView = {
  id: string;
  name: string;
  myRole: FamilyRole;
  members: MemberView[];
  /** Pending invitations, for parents only; null for children. */
  invitations: InvitationView[] | null;
};

function asRole(value: string | null): FamilyRole {
  // Roles are only ever set to parent or child (see the hooks in auth.ts).
  // Anything else is treated as the least powerful role.
  return isFamilyRole(value) ? value : "child";
}

/** The user's family membership, or null if they have no family. */
export async function getMembership(
  db: Database,
  userId: string,
): Promise<Membership | null> {
  const [row] = await db
    .select({
      memberId: family_member.id,
      familyId: family.id,
      familyName: family.name,
      role: family_member.role,
    })
    .from(family_member)
    .innerJoin(family, eq(family.id, family_member.organizationId))
    .where(eq(family_member.userId, userId))
    .limit(1);
  return row ? { ...row, role: asRole(row.role) } : null;
}

export type Actor = { user: CurrentUser; membership: Membership | null };

/** Resolves who is making a request: their session and their family. */
export async function resolveActor(
  headers: Headers,
  { auth = getAuth(), db = getDb() }: Deps = {},
): Promise<Actor | Failure> {
  const current = await getCurrentUser(headers, auth);
  if (!current) return unauthenticated();
  return { user: current, membership: await getMembership(db, current.id) };
}

/**
 * Resolves the caller and checks they may take an action in their family.
 * Every family mutation and read starts here.
 */
export async function authorize(
  headers: Headers,
  action: FamilyAction,
  deps: Deps = {},
): Promise<(Actor & { membership: Membership }) | Failure> {
  const actor = await resolveActor(headers, deps);
  if ("ok" in actor) return actor;
  if (!actor.membership) return noFamily();
  if (!can(actor.membership.role, action)) return forbidden();
  return actor as Actor & { membership: Membership };
}

function slugFor(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${base || "family"}-${randomUUID().slice(0, 8)}`;
}

/** Creates a family; the signed-in creator becomes its first parent. */
export async function createFamily(
  headers: Headers,
  name: string,
  deps: Deps = {},
): Promise<Result<{ familyId: string }>> {
  const auth = deps.auth ?? getAuth();
  const actor = await resolveActor(headers, { ...deps, auth });
  if ("ok" in actor) return actor;
  if (actor.membership) {
    return fail(400, "ALREADY_IN_FAMILY", "You already belong to a family.");
  }
  const nameError = familyNameError(name);
  if (nameError) return fail(400, "INVALID_NAME", nameError);

  try {
    const created = await auth.api.createOrganization({
      headers,
      body: { name: name.trim(), slug: slugFor(name) },
    });
    return { ok: true, familyId: created.id };
  } catch (error) {
    return fromAuthError(error);
  }
}

/** A parent renames their own family. */
export async function renameFamily(
  headers: Headers,
  name: string,
  deps: Deps = {},
): Promise<Result> {
  const auth = deps.auth ?? getAuth();
  const actor = await authorize(headers, "renameFamily", { ...deps, auth });
  if ("ok" in actor) return actor;
  const nameError = familyNameError(name);
  if (nameError) return fail(400, "INVALID_NAME", nameError);

  try {
    await auth.api.updateOrganization({
      headers,
      body: {
        organizationId: actor.membership.familyId,
        data: { name: name.trim() },
      },
    });
  } catch (error) {
    return fromAuthError(error);
  }
  return { ok: true };
}

/**
 * The caller's family with its members and, for parents, its pending
 * invitations. `family` is null for a signed-in user without a family.
 */
export async function getMyFamily(
  headers: Headers,
  deps: Deps = {},
): Promise<Result<{ family: FamilyView | null }>> {
  const db = deps.db ?? getDb();
  const actor = await resolveActor(headers, { ...deps, db });
  if ("ok" in actor) return actor;
  const { membership } = actor;
  if (!membership) return { ok: true, family: null };

  const memberRows = await db
    .select({
      memberId: family_member.id,
      userId: family_member.userId,
      name: user.name,
      role: family_member.role,
    })
    .from(family_member)
    .innerJoin(user, eq(user.id, family_member.userId))
    .where(eq(family_member.organizationId, membership.familyId))
    .orderBy(asc(family_member.createdAt));

  let invitations: InvitationView[] | null = null;
  if (can(membership.role, "viewInvitations")) {
    const now = Date.now();
    const rows = await db
      .select({
        id: family_invitation.id,
        email: family_invitation.email,
        role: family_invitation.role,
        expiresAt: family_invitation.expiresAt,
      })
      .from(family_invitation)
      .where(
        and(
          eq(family_invitation.organizationId, membership.familyId),
          eq(family_invitation.status, "pending"),
        ),
      )
      .orderBy(asc(family_invitation.createdAt));
    invitations = rows.map((row) => ({
      ...row,
      role: asRole(row.role),
      expired: row.expiresAt.getTime() <= now,
    }));
  }

  return {
    ok: true,
    family: {
      id: membership.familyId,
      name: membership.familyName,
      myRole: membership.role,
      members: memberRows.map((row) => ({
        ...row,
        role: asRole(row.role),
        isMe: row.userId === actor.user.id,
      })),
      invitations,
    },
  };
}

export const LAST_PARENT_MESSAGE = "A family needs at least one parent.";

async function parentCount(db: Database, familyId: string): Promise<number> {
  const rows = await db
    .select({ id: family_member.id })
    .from(family_member)
    .where(
      and(
        eq(family_member.organizationId, familyId),
        eq(family_member.role, "parent"),
      ),
    );
  return rows.length;
}

/**
 * A parent removes another member of their family. The removed user keeps
 * their account. To remove yourself, leave instead.
 */
export async function removeMember(
  headers: Headers,
  memberId: string,
  deps: Deps = {},
): Promise<Result> {
  const auth = deps.auth ?? getAuth();
  const db = deps.db ?? getDb();
  const actor = await authorize(headers, "removeMember", { auth, db });
  if ("ok" in actor) return actor;
  const { membership } = actor;

  const [target] = await db
    .select({ id: family_member.id, role: family_member.role })
    .from(family_member)
    .where(
      and(
        eq(family_member.id, memberId),
        eq(family_member.organizationId, membership.familyId),
      ),
    )
    .limit(1);
  if (!target) {
    return fail(404, "MEMBER_NOT_FOUND", "That person is not in your family.");
  }
  if (target.id === membership.memberId) {
    return fail(400, "CANNOT_REMOVE_SELF", "Use Leave to leave the family.");
  }

  // The plugin also refuses to remove the last parent (creatorRole).
  try {
    await auth.api.removeMember({
      headers,
      body: { memberIdOrEmail: target.id, organizationId: membership.familyId },
    });
  } catch (error) {
    return fromAuthError(error);
  }
  return { ok: true };
}

/** The caller leaves their family, unless they are its only parent. */
export async function leave(
  headers: Headers,
  deps: Deps = {},
): Promise<Result> {
  const auth = deps.auth ?? getAuth();
  const db = deps.db ?? getDb();
  const actor = await authorize(headers, "leave", { auth, db });
  if ("ok" in actor) return actor;
  const { membership } = actor;

  if (
    membership.role === "parent" &&
    (await parentCount(db, membership.familyId)) <= 1
  ) {
    return fail(400, "LAST_PARENT", LAST_PARENT_MESSAGE);
  }
  // The plugin checks the last parent again, so a race can't slip through.
  try {
    await auth.api.leaveOrganization({
      headers,
      body: { organizationId: membership.familyId },
    });
  } catch (error) {
    return fromAuthError(error);
  }
  return { ok: true };
}
