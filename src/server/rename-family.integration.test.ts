import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { getDb } from "@/db/client";
import { family } from "@/db/schema";

import {
  createTestAuth,
  TEST_APP_URL,
  uniqueEmail,
} from "../../tests/integration/auth";
import {
  addMember,
  createFamilyWithParent,
} from "../../tests/integration/families";
import { callAuth } from "../../tests/integration/http";

import type { Auth } from "./auth";
import { getMyFamily, renameFamily } from "./families";
import { getInvitationPage, invite } from "./invitations";

async function setup() {
  const { auth, mailer } = createTestAuth();
  const { familyId, parent } = await createFamilyWithParent(auth);
  const child = await addMember(auth, familyId, "child");
  return { auth, mailer, familyId, parent, child };
}

async function nameOf(familyId: string) {
  const [row] = await getDb()
    .select({ name: family.name })
    .from(family)
    .where(eq(family.id, familyId));
  return row.name;
}

/** Renames through the plugin's own route, bypassing our module. */
function viaRoute(
  auth: Auth,
  headers: Headers | undefined,
  familyId: string,
  name: string,
) {
  return callAuth(auth, "/organization/update", {
    headers,
    body: { organizationId: familyId, data: { name } },
  });
}

describe("renameFamily", () => {
  it("lets a parent rename the family, for every member and open invitation", async () => {
    const { auth, mailer, familyId, parent, child } = await setup();
    const sent = await invite(
      parent.headers,
      { email: uniqueEmail("sam"), role: "child" },
      { auth, mailer, appUrl: TEST_APP_URL },
    );
    if (!sent.ok) throw new Error(sent.message);

    expect(
      await renameFamily(parent.headers, "  The Joneses  ", { auth }),
    ).toEqual({ ok: true });

    expect(await nameOf(familyId)).toBe("The Joneses");
    const view = await getMyFamily(child.headers, { auth });
    expect(view.ok && view.family?.name).toBe("The Joneses");
    expect((await getInvitationPage(sent.invitationId))?.familyName).toBe(
      "The Joneses",
    );
  });

  it("stores the trimmed name through the plugin route too", async () => {
    const { auth, familyId, parent } = await setup();

    const { status } = await viaRoute(
      auth,
      parent.headers,
      familyId,
      "  The Joneses  ",
    );

    expect(status).toBe(200);
    expect(await nameOf(familyId)).toBe("The Joneses");
  });

  it.each([
    ["an empty name", "", "Enter a name for your family."],
    ["only spaces", "   ", "Enter a name for your family."],
    [
      "51 characters",
      "x".repeat(51),
      "The name must be at most 50 characters.",
    ],
  ])("rejects %s, through both", async (_label, name, message) => {
    const { auth, familyId, parent } = await setup();

    expect(await renameFamily(parent.headers, name, { auth })).toMatchObject({
      ok: false,
      status: 400,
      message,
    });
    expect((await viaRoute(auth, parent.headers, familyId, name)).status).toBe(
      400,
    );
    expect(await nameOf(familyId)).toBe("The Smiths");
  });

  it("forbids a child, through both", async () => {
    const { auth, familyId, child } = await setup();

    expect(
      await renameFamily(child.headers, "Kids Rule", { auth }),
    ).toMatchObject({ ok: false, status: 403, code: "FORBIDDEN" });
    expect(
      (await viaRoute(auth, child.headers, familyId, "Kids Rule")).status,
    ).toBe(403);
    expect(await nameOf(familyId)).toBe("The Smiths");
  });

  it("rejects a parent of another family", async () => {
    const { auth, familyId } = await setup();
    const other = await createFamilyWithParent(auth, { name: "Others" });

    const { status } = await viaRoute(
      auth,
      other.parent.headers,
      familyId,
      "Taken over",
    );

    expect(status).toBe(400);
    expect(await nameOf(familyId)).toBe("The Smiths");
  });

  it("rejects a request without a session, through both", async () => {
    const { auth, familyId } = await setup();

    expect(await renameFamily(new Headers(), "Nobody", { auth })).toMatchObject(
      { ok: false, status: 401 },
    );
    expect((await viaRoute(auth, undefined, familyId, "Nobody")).status).toBe(
      401,
    );
    expect(await nameOf(familyId)).toBe("The Smiths");
  });
});
