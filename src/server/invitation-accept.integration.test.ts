import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { getDb } from "@/db/client";
import { family_invitation, family_member } from "@/db/schema";

import {
  createTestAuth,
  signUpUser,
  TEST_APP_URL,
  uniqueEmail,
} from "../../tests/integration/auth";
import { createFamilyWithParent } from "../../tests/integration/families";
import { callAuth } from "../../tests/integration/http";

import { getMyFamily } from "./families";
import {
  accept,
  cancel,
  getInvitationPage,
  invitationForAccountPage,
  invite,
  openInvitation,
} from "./invitations";

async function setup() {
  const { auth, mailer } = createTestAuth();
  const family = await createFamilyWithParent(auth, { parentName: "Pat" });
  return { auth, deps: { auth, mailer, appUrl: TEST_APP_URL }, ...family };
}

async function invited(role: "parent" | "child" = "child") {
  const ctx = await setup();
  const email = uniqueEmail("sam");
  const sent = await invite(ctx.parent.headers, { email, role }, ctx.deps);
  if (!sent.ok) throw new Error(sent.message);
  return { ...ctx, email, invitationId: sent.invitationId };
}

async function expireAll() {
  await getDb()
    .update(family_invitation)
    .set({ expiresAt: new Date(Date.now() - 1000) });
}

async function memberRows(userId: string) {
  return getDb()
    .select()
    .from(family_member)
    .where(eq(family_member.userId, userId));
}

describe("getInvitationPage", () => {
  it("shows a valid invitation's family, inviter, role and email", async () => {
    const { invitationId, email } = await invited("parent");

    expect(await getInvitationPage(invitationId)).toEqual({
      id: invitationId,
      familyName: "The Smiths",
      inviterName: "Pat",
      role: "parent",
      email,
      status: "valid",
    });
  });

  it("reports expired, cancelled and used invitations", async () => {
    const { auth, parent, deps, invitationId, email } = await invited();

    await expireAll();
    expect((await getInvitationPage(invitationId))?.status).toBe("expired");

    await cancel(parent.headers, invitationId, deps);
    expect((await getInvitationPage(invitationId))?.status).toBe("cancelled");

    const second = await invite(parent.headers, { email, role: "child" }, deps);
    const secondId = second.ok ? second.invitationId : "";
    const sam = await signUpUser(auth, { email });
    expect((await accept(sam.headers, secondId, { auth })).ok).toBe(true);
    expect((await getInvitationPage(secondId))?.status).toBe("used");
  });

  it("returns null for an unknown id", async () => {
    expect(await getInvitationPage("no-such-invitation")).toBeNull();
  });
});

describe("accept", () => {
  it("lets a new user sign up with the invited email and join with its role", async () => {
    const { auth, familyId, invitationId, email } = await invited("child");

    const sam = await signUpUser(auth, { name: "Sam", email });
    const result = await accept(sam.headers, invitationId, { auth });

    expect(result).toEqual({ ok: true, familyId });
    expect(await memberRows(sam.id)).toMatchObject([
      { organizationId: familyId, role: "child" },
    ]);
    const view = await getMyFamily(sam.headers, { auth });
    expect(view.ok && view.family?.myRole).toBe("child");
    expect((await getInvitationPage(invitationId))?.status).toBe("used");
  });

  it("lets an existing user accept as a parent", async () => {
    const ctx = await setup();
    const existing = await signUpUser(ctx.auth, { name: "Jo" });
    const sent = await invite(
      ctx.parent.headers,
      { email: existing.email, role: "parent" },
      ctx.deps,
    );

    const result = await accept(
      existing.headers,
      sent.ok ? sent.invitationId : "",
      { auth: ctx.auth },
    );

    expect(result.ok).toBe(true);
    expect(await memberRows(existing.id)).toMatchObject([
      { organizationId: ctx.familyId, role: "parent" },
    ]);
  });

  it("matches the invited address regardless of case", async () => {
    const ctx = await setup();
    const email = uniqueEmail("mixed");
    const sent = await invite(
      ctx.parent.headers,
      { email: email.toUpperCase(), role: "child" },
      ctx.deps,
    );
    const invitee = await signUpUser(ctx.auth, { email });

    const result = await accept(
      invitee.headers,
      sent.ok ? sent.invitationId : "",
      { auth: ctx.auth },
    );

    expect(result.ok).toBe(true);
  });

  it("refuses a user signed in with another email, also through the plugin route", async () => {
    const { auth, invitationId } = await invited();
    const other = await signUpUser(auth);

    const viaModule = await accept(other.headers, invitationId, { auth });
    const viaRoute = await callAuth(auth, "/organization/accept-invitation", {
      headers: other.headers,
      body: { invitationId },
    });

    expect(viaModule).toMatchObject({
      ok: false,
      status: 403,
      message: "This invitation is for another email address.",
    });
    expect(viaRoute.status).toBeGreaterThanOrEqual(400);
    expect(await memberRows(other.id)).toHaveLength(0);
    expect((await getInvitationPage(invitationId))?.status).toBe("valid");
  });

  it("refuses a user who already has a family, also through the plugin route", async () => {
    const { auth, parent, deps } = await setup();
    const other = await createFamilyWithParent(auth, {
      name: "Others",
      parentName: "Jo",
    });
    const sent = await invite(
      parent.headers,
      { email: other.parent.email, role: "child" },
      deps,
    );
    const invitationId = sent.ok ? sent.invitationId : "";

    const viaModule = await accept(other.parent.headers, invitationId, {
      auth,
    });
    const viaRoute = await callAuth(auth, "/organization/accept-invitation", {
      headers: other.parent.headers,
      body: { invitationId },
    });

    expect(viaModule).toMatchObject({
      ok: false,
      code: "ALREADY_IN_FAMILY",
      message:
        "You already belong to a family. Leave it first to join another one.",
    });
    expect(viaRoute.status).toBe(400);
    expect(viaRoute.json).toMatchObject({ code: "ALREADY_IN_FAMILY" });
    expect(await memberRows(other.parent.id)).toMatchObject([
      { organizationId: other.familyId, role: "parent" },
    ]);
  });

  it("refuses an expired invitation, also through the plugin route", async () => {
    const { auth, invitationId, email } = await invited();
    await expireAll();
    const sam = await signUpUser(auth, { email });

    const viaModule = await accept(sam.headers, invitationId, { auth });
    const viaRoute = await callAuth(auth, "/organization/accept-invitation", {
      headers: sam.headers,
      body: { invitationId },
    });

    expect(viaModule).toMatchObject({
      ok: false,
      code: "INVITATION_EXPIRED",
      message: "This invitation has expired. Ask a parent to send it again.",
    });
    expect(viaRoute.status).toBeGreaterThanOrEqual(400);
    expect(await memberRows(sam.id)).toHaveLength(0);
  });

  it("refuses a cancelled or unknown invitation and a signed-out caller", async () => {
    const { auth, parent, deps, invitationId, email } = await invited();
    await cancel(parent.headers, invitationId, deps);
    const sam = await signUpUser(auth, { email });

    expect(await accept(sam.headers, invitationId, { auth })).toMatchObject({
      status: 404,
      message: "This invitation is no longer valid.",
    });
    expect(await accept(sam.headers, "nope", { auth })).toMatchObject({
      status: 404,
    });
    expect(await accept(new Headers(), invitationId, { auth })).toMatchObject({
      status: 401,
    });
    expect(await memberRows(sam.id)).toHaveLength(0);
  });
});

describe("openInvitation", () => {
  it("tells the page who is looking", async () => {
    const { auth, parent, invitationId, email } = await invited();
    const deps = { auth };

    const signedOut = await openInvitation(new Headers(), invitationId, deps);
    expect(signedOut.invitation?.status).toBe("valid");
    expect(signedOut.viewer).toEqual({ kind: "signedOut" });

    expect(
      (await openInvitation(parent.headers, invitationId, deps)).viewer,
    ).toEqual({ kind: "otherEmail", email: parent.email });

    const sam = await signUpUser(auth, { email });
    expect(
      (await openInvitation(sam.headers, invitationId, deps)).viewer,
    ).toEqual({ kind: "canJoin" });
  });

  it("says when the invited user already has a family", async () => {
    const { auth, parent, deps } = await setup();
    const other = await createFamilyWithParent(auth, { name: "Others" });
    const sent = await invite(
      parent.headers,
      { email: other.parent.email, role: "child" },
      deps,
    );

    const opened = await openInvitation(
      other.parent.headers,
      sent.ok ? sent.invitationId : "",
      { auth },
    );

    expect(opened.viewer).toEqual({ kind: "inFamily" });
  });

  it("returns no invitation for an unknown id", async () => {
    const { auth, parent } = await setup();
    expect(await openInvitation(parent.headers, "nope", { auth })).toEqual({
      invitation: null,
      viewer: { kind: "signedOut" },
    });
  });
});

describe("invitationForAccountPage", () => {
  it("returns a valid invitation's email and the path back to it", async () => {
    const { invitationId, email } = await invited();

    expect(await invitationForAccountPage(invitationId)).toEqual({
      id: invitationId,
      email,
      returnPath: `/invite/${invitationId}`,
    });
  });

  it("ignores a missing, unknown or expired invitation", async () => {
    const { invitationId } = await invited();
    expect(await invitationForAccountPage(undefined)).toBeNull();
    expect(await invitationForAccountPage("nope")).toBeNull();
    await expireAll();
    expect(await invitationForAccountPage(invitationId)).toBeNull();
  });
});
