import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { getDb } from "@/db/client";
import { family_invitation } from "@/db/schema";

import {
  createTestAuth,
  signUpUser,
  TEST_APP_URL,
  uniqueEmail,
} from "../../tests/integration/auth";
import {
  addMember,
  createFamilyWithParent,
} from "../../tests/integration/families";
import { callAuth } from "../../tests/integration/http";

import { cancel, invite, resend } from "./invitations";

const DAY_MS = 24 * 60 * 60 * 1000;

async function setup() {
  const { auth, mailer } = createTestAuth();
  const family = await createFamilyWithParent(auth, { parentName: "Pat" });
  const deps = { auth, mailer, appUrl: TEST_APP_URL };
  return { auth, mailer, deps, ...family };
}

async function invitations() {
  return getDb().select().from(family_invitation);
}

describe("invite", () => {
  it("lets a parent invite a child and email the link", async () => {
    const { parent, deps, mailer } = await setup();
    const email = uniqueEmail("sam");

    const result = await invite(parent.headers, { email, role: "child" }, deps);

    expect(result).toMatchObject({ ok: true, emailSent: true });
    const [row] = await invitations();
    expect(row).toMatchObject({ email, role: "child", status: "pending" });
    const days = (row.expiresAt.getTime() - Date.now()) / DAY_MS;
    expect(days).toBeGreaterThan(6.99);
    expect(days).toBeLessThanOrEqual(7);

    expect(mailer.sent).toHaveLength(1);
    const sent = mailer.sent[0];
    expect(sent.to).toBe(email);
    expect(sent.text).toContain("The Smiths");
    expect(sent.text).toContain("Pat");
    expect(sent.text).toContain("as a child");
    expect(sent.text).toContain(`${TEST_APP_URL}/invite/${row.id}`);
  });

  it("lets a parent invite another parent", async () => {
    const { parent, deps, mailer } = await setup();

    const result = await invite(
      parent.headers,
      { email: uniqueEmail(), role: "parent" },
      deps,
    );

    expect(result.ok).toBe(true);
    expect((await invitations())[0].role).toBe("parent");
    expect(mailer.sent[0].text).toContain("as a parent");
  });

  it("stores the address in lower case", async () => {
    const { parent, deps } = await setup();

    await invite(
      parent.headers,
      { email: "Sam@Example.COM", role: "child" },
      deps,
    );

    expect((await invitations())[0].email).toBe("sam@example.com");
  });

  it("forbids a child, through the module and the plugin route, and sends nothing", async () => {
    const { auth, familyId, deps, mailer } = await setup();
    const child = await addMember(auth, familyId, "child");

    const viaModule = await invite(
      child.headers,
      { email: uniqueEmail(), role: "child" },
      deps,
    );
    const viaRoute = await callAuth(auth, "/organization/invite-member", {
      headers: child.headers,
      body: { email: uniqueEmail(), role: "child", organizationId: familyId },
    });

    expect(viaModule).toMatchObject({ ok: false, status: 403 });
    expect(viaRoute.status).toBe(403);
    expect(await invitations()).toHaveLength(0);
    expect(mailer.sent).toHaveLength(0);
  });

  it("rejects the address of a current member", async () => {
    const { auth, familyId, parent, deps } = await setup();
    const child = await addMember(auth, familyId, "child");

    const result = await invite(
      parent.headers,
      { email: child.email, role: "child" },
      deps,
    );

    expect(result).toMatchObject({
      ok: false,
      message: "This person is already in the family.",
    });
    expect(await invitations()).toHaveLength(0);
  });

  it("rejects an address that already has a pending invitation", async () => {
    const { parent, deps } = await setup();
    const email = uniqueEmail();
    await invite(parent.headers, { email, role: "child" }, deps);

    const again = await invite(parent.headers, { email, role: "parent" }, deps);

    expect(again).toMatchObject({
      ok: false,
      message:
        "This address already has a pending invitation. Resend it instead.",
    });
    expect(await invitations()).toHaveLength(1);
  });

  it("replaces an expired invitation to the same address", async () => {
    const { parent, deps } = await setup();
    const email = uniqueEmail();
    await invite(parent.headers, { email, role: "child" }, deps);
    await getDb()
      .update(family_invitation)
      .set({ expiresAt: new Date(Date.now() - DAY_MS) });

    const again = await invite(parent.headers, { email, role: "child" }, deps);

    expect(again.ok).toBe(true);
    const rows = await invitations();
    expect(rows.map((r) => r.status).sort()).toEqual(["canceled", "pending"]);
  });

  it("rejects an invalid email or role, including the plugin's own roles", async () => {
    const { auth, familyId, parent, deps } = await setup();

    expect(
      await invite(parent.headers, { email: "nope", role: "child" }, deps),
    ).toMatchObject({ ok: false, code: "INVALID_EMAIL" });
    expect(
      await invite(
        parent.headers,
        { email: uniqueEmail(), role: "owner" },
        deps,
      ),
    ).toMatchObject({ ok: false, code: "INVALID_ROLE" });
    for (const role of ["owner", "admin", "member"]) {
      const viaRoute = await callAuth(auth, "/organization/invite-member", {
        headers: parent.headers,
        body: { email: uniqueEmail(), role, organizationId: familyId },
      });
      expect(viaRoute.status, role).toBe(400);
    }
    expect(await invitations()).toHaveLength(0);
  });

  it("keeps the invitation and reports it when the email can't be sent", async () => {
    const { auth, parent } = await setup();
    const failing = {
      send: async () => {
        throw new Error("SMTP down");
      },
    };

    const result = await invite(
      parent.headers,
      { email: uniqueEmail(), role: "child" },
      { auth, mailer: failing, appUrl: TEST_APP_URL },
    );

    expect(result).toMatchObject({ ok: true, emailSent: false });
    expect(await invitations()).toHaveLength(1);
  });

  it("refuses a user without a family or a session", async () => {
    const { auth, deps } = await setup();
    const outsider = await signUpUser(auth);
    const input = { email: uniqueEmail(), role: "child" };

    expect(await invite(outsider.headers, input, deps)).toMatchObject({
      status: 404,
    });
    expect(await invite(new Headers(), input, deps)).toMatchObject({
      status: 401,
    });
  });
});

describe("resend", () => {
  it("renews a pending invitation for 7 days and emails the same link", async () => {
    const { parent, deps, mailer } = await setup();
    const email = uniqueEmail();
    const first = await invite(parent.headers, { email, role: "child" }, deps);
    const id = first.ok ? first.invitationId : "";
    await getDb()
      .update(family_invitation)
      .set({ expiresAt: new Date(Date.now() + DAY_MS) });

    const result = await resend(parent.headers, id, deps);

    expect(result).toMatchObject({
      ok: true,
      invitationId: id,
      emailSent: true,
    });
    const [row] = await invitations();
    expect((row.expiresAt.getTime() - Date.now()) / DAY_MS).toBeGreaterThan(
      6.99,
    );
    expect(mailer.sent).toHaveLength(2);
    expect(mailer.sent[1].text).toContain(`/invite/${id}`);
  });

  it("replaces an expired invitation with a new one valid for 7 days", async () => {
    const { parent, deps, mailer } = await setup();
    const email = uniqueEmail();
    const first = await invite(parent.headers, { email, role: "parent" }, deps);
    const oldId = first.ok ? first.invitationId : "";
    await getDb()
      .update(family_invitation)
      .set({ expiresAt: new Date(Date.now() - DAY_MS) });

    const result = await resend(parent.headers, oldId, deps);

    expect(result.ok).toBe(true);
    const newId = result.ok ? result.invitationId : "";
    expect(newId).not.toBe(oldId);
    const [fresh] = await getDb()
      .select()
      .from(family_invitation)
      .where(eq(family_invitation.id, newId));
    expect(fresh).toMatchObject({ email, role: "parent", status: "pending" });
    expect((fresh.expiresAt.getTime() - Date.now()) / DAY_MS).toBeGreaterThan(
      6.99,
    );
    const [old] = await getDb()
      .select()
      .from(family_invitation)
      .where(eq(family_invitation.id, oldId));
    expect(old.status).toBe("canceled");
    expect(mailer.sent.at(-1)?.text).toContain(`/invite/${newId}`);
  });

  it("forbids a child, through the module and the plugin route", async () => {
    const { auth, familyId, parent, deps, mailer } = await setup();
    const child = await addMember(auth, familyId, "child");
    const email = uniqueEmail();
    const first = await invite(parent.headers, { email, role: "child" }, deps);
    const id = first.ok ? first.invitationId : "";

    const viaModule = await resend(child.headers, id, deps);
    const viaRoute = await callAuth(auth, "/organization/invite-member", {
      headers: child.headers,
      body: { email, role: "child", organizationId: familyId, resend: true },
    });

    expect(viaModule).toMatchObject({ ok: false, status: 403 });
    expect(viaRoute.status).toBe(403);
    expect(mailer.sent).toHaveLength(1);
  });

  it("doesn't find another family's invitation", async () => {
    const { parent, deps, auth } = await setup();
    const first = await invite(
      parent.headers,
      { email: uniqueEmail(), role: "child" },
      deps,
    );
    const other = await createFamilyWithParent(auth, { name: "Others" });

    const result = await resend(
      other.parent.headers,
      first.ok ? first.invitationId : "",
      deps,
    );

    expect(result).toMatchObject({ ok: false, status: 404 });
  });
});

describe("cancel", () => {
  it("lets a parent cancel, after which the invitation can't be accepted", async () => {
    const { auth, parent, deps } = await setup();
    const email = uniqueEmail("sam");
    const first = await invite(parent.headers, { email, role: "child" }, deps);
    const id = first.ok ? first.invitationId : "";

    expect(await cancel(parent.headers, id, deps)).toEqual({ ok: true });

    const sam = await signUpUser(auth, { email });
    await expect(
      auth.api.acceptInvitation({
        headers: sam.headers,
        body: { invitationId: id },
      }),
    ).rejects.toMatchObject({ body: { code: "INVITATION_NOT_FOUND" } });
  });

  it("can cancel an expired invitation", async () => {
    const { parent, deps } = await setup();
    const first = await invite(
      parent.headers,
      { email: uniqueEmail(), role: "child" },
      deps,
    );
    await getDb()
      .update(family_invitation)
      .set({ expiresAt: new Date(Date.now() - DAY_MS) });

    const result = await cancel(
      parent.headers,
      first.ok ? first.invitationId : "",
      deps,
    );

    expect(result.ok).toBe(true);
    expect((await invitations())[0].status).toBe("canceled");
  });

  it("forbids a child, through the module and the plugin route", async () => {
    const { auth, familyId, parent, deps } = await setup();
    const child = await addMember(auth, familyId, "child");
    const first = await invite(
      parent.headers,
      { email: uniqueEmail(), role: "child" },
      deps,
    );
    const id = first.ok ? first.invitationId : "";

    const viaModule = await cancel(child.headers, id, deps);
    const viaRoute = await callAuth(auth, "/organization/cancel-invitation", {
      headers: child.headers,
      body: { invitationId: id },
    });

    expect(viaModule).toMatchObject({ ok: false, status: 403 });
    expect(viaRoute.status).toBe(403);
    expect((await invitations())[0].status).toBe("pending");
  });

  it("refuses a parent of another family through the plugin route", async () => {
    const { auth, parent, deps } = await setup();
    const first = await invite(
      parent.headers,
      { email: uniqueEmail(), role: "child" },
      deps,
    );
    const other = await createFamilyWithParent(auth, { name: "Others" });

    const viaModule = await cancel(
      other.parent.headers,
      first.ok ? first.invitationId : "",
      deps,
    );
    const viaRoute = await callAuth(auth, "/organization/cancel-invitation", {
      headers: other.parent.headers,
      body: { invitationId: first.ok ? first.invitationId : "" },
    });

    expect(viaModule).toMatchObject({ ok: false, status: 404 });
    expect(viaRoute.status).toBeGreaterThanOrEqual(400);
    expect((await invitations())[0].status).toBe("pending");
  });
});

describe("defaults", () => {
  it("uses the app's auth, database, mailer and URL", async () => {
    expect(
      await invite(new Headers(), { email: "a@b.co", role: "child" }),
    ).toMatchObject({ status: 401 });
    expect(await resend(new Headers(), "x")).toMatchObject({ status: 401 });
    expect(await cancel(new Headers(), "x")).toMatchObject({ status: 401 });
  });

  it("sends through the configured mailer when none is given", async () => {
    const { auth, parent } = await setup();
    // No mailer in deps: getMailer() is used. It points at Mailpit, which
    // may not run during integration tests, so either outcome is fine here;
    // what matters is that the invitation is created.
    const result = await invite(
      parent.headers,
      { email: uniqueEmail(), role: "child" },
      { auth },
    );
    expect(result.ok).toBe(true);
  });
});
