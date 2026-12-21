import { and, eq } from "drizzle-orm";

import { getDb } from "@/db/client";
import { family, family_invitation, user } from "@/db/schema";
import { getEnv, resolveAppUrl } from "@/lib/env";

import { emailError } from "./accounts";
import { getAuth } from "./auth";
import { invitationEmail } from "./emails";
import {
  INVITATION_MESSAGES,
  type InvitationPage,
  type InvitationStatus,
  type InvitationViewer,
} from "./invitation-page";
import {
  authorize,
  type Deps,
  getMembership,
  type Membership,
} from "./families";
import { getMailer, type Mailer } from "./mail";
import { fail, fromAuthError, type Result, unauthenticated } from "./results";
import { type FamilyRole, isFamilyRole } from "./roles";
import { type CurrentUser, getCurrentUser } from "./session";

export type InvitationDeps = Deps & { mailer?: Mailer; appUrl?: string };

/** Whether the invitation email went out; the invitation exists either way. */
export type Sent = { invitationId: string; emailSent: boolean };

export const EMAIL_NOT_SENT =
  "Invitation saved, but the email couldn't be sent. Try Resend.";

type InvitationRow = typeof family_invitation.$inferSelect;

function isExpired(invitation: Pick<InvitationRow, "expiresAt">): boolean {
  return invitation.expiresAt.getTime() <= Date.now();
}

async function findPending(
  deps: InvitationDeps,
  where: ReturnType<typeof and>,
): Promise<InvitationRow[]> {
  const db = deps.db ?? getDb();
  return db
    .select()
    .from(family_invitation)
    .where(and(where, eq(family_invitation.status, "pending")));
}

/** A pending (possibly expired) invitation of the caller's family, by id. */
async function findFamilyInvitation(
  deps: InvitationDeps,
  membership: Membership,
  invitationId: string,
): Promise<InvitationRow | undefined> {
  const [row] = await findPending(
    deps,
    and(
      eq(family_invitation.id, invitationId),
      eq(family_invitation.organizationId, membership.familyId),
    ),
  );
  return row;
}

async function sendInvitationEmail(
  deps: InvitationDeps,
  {
    invitationId,
    email,
    role,
    membership,
    inviter,
  }: {
    invitationId: string;
    email: string;
    role: FamilyRole;
    membership: Membership;
    inviter: CurrentUser;
  },
): Promise<boolean> {
  const mailer = deps.mailer ?? getMailer();
  const appUrl = deps.appUrl ?? resolveAppUrl(getEnv());
  try {
    await mailer.send(
      invitationEmail({
        appUrl,
        to: email,
        invitationId,
        familyName: membership.familyName,
        inviterName: inviter.name,
        role,
      }),
    );
    return true;
  } catch (error) {
    console.error("Sending an invitation email failed:", error);
    return false;
  }
}

/** Creates a fresh invitation through the plugin and emails its link. */
async function createAndSend(
  headers: Headers,
  deps: InvitationDeps,
  {
    email,
    role,
    membership,
    inviter,
  }: {
    email: string;
    role: FamilyRole;
    membership: Membership;
    inviter: CurrentUser;
  },
): Promise<Result<Sent>> {
  const auth = deps.auth ?? getAuth();
  try {
    const invitation = await auth.api.createInvitation({
      headers,
      body: { email, role, organizationId: membership.familyId },
    });
    const emailSent = await sendInvitationEmail(deps, {
      invitationId: invitation.id,
      email,
      role,
      membership,
      inviter,
    });
    return { ok: true, invitationId: invitation.id, emailSent };
  } catch (error) {
    return fromAuthError(error);
  }
}

/**
 * A parent invites an email address to their family with a role. An
 * expired invitation to the same address is replaced; a pending one is not.
 */
export async function invite(
  headers: Headers,
  input: { email: string; role: string },
  deps: InvitationDeps = {},
): Promise<Result<Sent>> {
  const actor = await authorize(headers, "invite", deps);
  if ("ok" in actor) return actor;
  const invalidEmail = emailError(input.email);
  if (invalidEmail) return fail(400, "INVALID_EMAIL", invalidEmail);
  if (!isFamilyRole(input.role)) {
    return fail(400, "INVALID_ROLE", "Choose parent or child.");
  }
  const email = input.email.trim().toLowerCase();

  // The plugin doesn't count an expired invitation as pending and would
  // create a second one, so cancel the old one first.
  const existing = await findPending(
    deps,
    and(
      eq(family_invitation.organizationId, actor.membership.familyId),
      eq(family_invitation.email, email),
    ),
  );
  const auth = deps.auth ?? getAuth();
  for (const old of existing.filter(isExpired)) {
    await auth.api.cancelInvitation({
      headers,
      body: { invitationId: old.id },
    });
  }

  return createAndSend(headers, deps, {
    email,
    role: input.role,
    membership: actor.membership,
    inviter: actor.user,
  });
}

/**
 * A parent sends an invitation again, valid for 7 days from now. A pending
 * invitation keeps its link; an expired one is replaced by a new one.
 */
export async function resend(
  headers: Headers,
  invitationId: string,
  deps: InvitationDeps = {},
): Promise<Result<Sent>> {
  const actor = await authorize(headers, "resendInvitation", deps);
  if ("ok" in actor) return actor;
  const invitation = await findFamilyInvitation(
    deps,
    actor.membership,
    invitationId,
  );
  if (!invitation)
    return fail(404, "INVITATION_NOT_FOUND", "Invitation not found.");
  const role: FamilyRole = isFamilyRole(invitation.role)
    ? invitation.role
    : "child";
  const auth = deps.auth ?? getAuth();

  if (isExpired(invitation)) {
    try {
      await auth.api.cancelInvitation({ headers, body: { invitationId } });
    } catch (error) {
      return fromAuthError(error);
    }
    return createAndSend(headers, deps, {
      email: invitation.email,
      role,
      membership: actor.membership,
      inviter: actor.user,
    });
  }

  try {
    // With resend: true the plugin renews the expiry of the pending invitation.
    await auth.api.createInvitation({
      headers,
      body: {
        email: invitation.email,
        role,
        organizationId: actor.membership.familyId,
        resend: true,
      },
    });
  } catch (error) {
    return fromAuthError(error);
  }
  const emailSent = await sendInvitationEmail(deps, {
    invitationId,
    email: invitation.email,
    role,
    membership: actor.membership,
    inviter: actor.user,
  });
  return { ok: true, invitationId, emailSent };
}

/** A parent cancels a pending or expired invitation of their family. */
export async function cancel(
  headers: Headers,
  invitationId: string,
  deps: InvitationDeps = {},
): Promise<Result> {
  const actor = await authorize(headers, "cancelInvitation", deps);
  if ("ok" in actor) return actor;
  const invitation = await findFamilyInvitation(
    deps,
    actor.membership,
    invitationId,
  );
  if (!invitation)
    return fail(404, "INVITATION_NOT_FOUND", "Invitation not found.");
  try {
    await (deps.auth ?? getAuth()).api.cancelInvitation({
      headers,
      body: { invitationId },
    });
  } catch (error) {
    return fromAuthError(error);
  }
  return { ok: true };
}

function statusOf(
  row: Pick<InvitationRow, "status" | "expiresAt">,
): InvitationStatus {
  if (row.status === "accepted") return "used";
  if (row.status !== "pending") return "cancelled";
  return isExpired(row) ? "expired" : "valid";
}

/**
 * Looks an invitation up by its id, without a session: the invitation page
 * is opened from an email link, often before the person has an account.
 * The id is the plugin's random identifier, so it can't be guessed.
 */
export async function getInvitationPage(
  invitationId: string,
  deps: Pick<Deps, "db"> = {},
): Promise<InvitationPage | null> {
  const db = deps.db ?? getDb();
  const [row] = await db
    .select({
      id: family_invitation.id,
      email: family_invitation.email,
      role: family_invitation.role,
      status: family_invitation.status,
      expiresAt: family_invitation.expiresAt,
      familyName: family.name,
      inviterName: user.name,
    })
    .from(family_invitation)
    .innerJoin(family, eq(family.id, family_invitation.organizationId))
    .innerJoin(user, eq(user.id, family_invitation.inviterId))
    .where(eq(family_invitation.id, invitationId))
    .limit(1);
  if (!row) return null;
  return {
    id: row.id,
    familyName: row.familyName,
    inviterName: row.inviterName,
    role: isFamilyRole(row.role) ? row.role : "child",
    email: row.email,
    status: statusOf(row),
  };
}

/**
 * The signed-in user accepts an invitation addressed to their email and
 * joins the family with its role. Used both by "Join" and right after
 * signing up through the invitation.
 */
export async function accept(
  headers: Headers,
  invitationId: string,
  deps: Deps = {},
): Promise<Result<{ familyId: string }>> {
  const auth = deps.auth ?? getAuth();
  const me = await getCurrentUser(headers, auth);
  if (!me) return unauthenticated();
  const db = deps.db ?? getDb();

  const page = await getInvitationPage(invitationId, { db });
  if (!page || page.status === "cancelled" || page.status === "used") {
    return fail(404, "INVITATION_NOT_FOUND", INVITATION_MESSAGES.noLongerValid);
  }
  if (page.status === "expired") {
    return fail(400, "INVITATION_EXPIRED", INVITATION_MESSAGES.expired);
  }
  if (page.email !== me.email.toLowerCase()) {
    return fail(
      403,
      "YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION",
      INVITATION_MESSAGES.otherEmail,
    );
  }
  if (await getMembership(db, me.id)) {
    return fail(400, "ALREADY_IN_FAMILY", INVITATION_MESSAGES.alreadyInFamily);
  }

  // The plugin checks all of the above again, and its hook refuses a user
  // who already has a family, so a race can't slip through.
  try {
    const accepted = await auth.api.acceptInvitation({
      headers,
      body: { invitationId },
    });
    return { ok: true, familyId: accepted!.member.organizationId };
  } catch (error) {
    const failure = fromAuthError(error);
    return failure.code === "ALREADY_IN_FAMILY"
      ? { ...failure, message: INVITATION_MESSAGES.alreadyInFamily }
      : failure;
  }
}

/** Everything the invitation page shows, for whoever opened the link. */
export async function openInvitation(
  headers: Headers,
  invitationId: string,
  deps: Deps = {},
): Promise<{ invitation: InvitationPage | null; viewer: InvitationViewer }> {
  const db = deps.db ?? getDb();
  const invitation = await getInvitationPage(invitationId, { db });
  const me = await getCurrentUser(headers, deps.auth ?? getAuth());
  if (!me || !invitation) return { invitation, viewer: { kind: "signedOut" } };
  if (me.email.toLowerCase() !== invitation.email) {
    return { invitation, viewer: { kind: "otherEmail", email: me.email } };
  }
  const inFamily = await getMembership(db, me.id);
  return { invitation, viewer: { kind: inFamily ? "inFamily" : "canJoin" } };
}

/**
 * For `/login?invitation=` and `/signup?invitation=`: the invitation to
 * return to or complete, if the id names a valid one.
 */
export async function invitationForAccountPage(
  invitationId: string | undefined,
  deps: Pick<Deps, "db"> = {},
): Promise<{ id: string; email: string; returnPath: string } | null> {
  if (!invitationId) return null;
  const invitation = await getInvitationPage(invitationId, deps);
  if (invitation?.status !== "valid") return null;
  return {
    id: invitation.id,
    email: invitation.email,
    returnPath: `/invite/${encodeURIComponent(invitation.id)}`,
  };
}
