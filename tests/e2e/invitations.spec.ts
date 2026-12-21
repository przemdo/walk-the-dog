import { expect, type Page, test } from "@playwright/test";

import {
  logIn,
  logOut,
  PASSWORD,
  SLOW_AUTH_TIMEOUT,
  uniqueEmail,
} from "./support/accounts";
import { linkIn, waitForEmail } from "./support/mailpit";
import { expectSchedule, openFamilyPage } from "./support/navigation";
import {
  expireInvitationsTo,
  seedFamily,
  seedInvitation,
  seedUser,
} from "./support/seed";

const NO_LONGER_VALID = "This invitation is no longer valid.";

function pendingInvitation(page: Page, email: string) {
  return page
    .getByRole("list", { name: "Pending invitations" })
    .getByRole("listitem")
    .filter({ hasText: email });
}

function member(page: Page, name: string) {
  return page
    .getByRole("list", { name: "Members" })
    .getByRole("listitem")
    .filter({ hasText: name });
}

/** The invitation link from the newest email to an address. */
async function invitationLink(email: string, count = 1): Promise<string> {
  return linkIn(await waitForEmail(email, { count }), "/invite/");
}

/** Opens a link from an email on the app's own origin. */
async function openLink(page: Page, link: string): Promise<void> {
  const url = new URL(link);
  await page.goto(url.pathname + url.search);
}

async function logInAsParent(page: Page) {
  const family = await seedFamily();
  await logIn(page, family.parent);
  await openFamilyPage(page);
  await expect(
    page.getByRole("heading", { name: "Invitations" }),
  ).toBeVisible();
  return family;
}

async function inviteThroughForm(
  page: Page,
  email: string,
  role: "Child" | "Parent" = "Child",
) {
  await page.getByLabel("Email of the person to invite").fill(email);
  await page.getByRole("radio", { name: new RegExp(role) }).check();
  await page.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByRole("main").getByRole("status")).toHaveText(
    `Invitation sent to ${email}.`,
  );
}

test.describe("Parents invite and manage invitations", () => {
  test("parent invites an address and the email has a working link", async ({
    page,
  }) => {
    await logInAsParent(page);
    const email = uniqueEmail("sam");

    await inviteThroughForm(page, email, "Child");

    await expect(pendingInvitation(page, email)).toContainText("Child");
    const message = await waitForEmail(email);
    expect(message.Subject).toBe("Join The Smiths on Walk the Dog");
    expect(message.Text).toContain("Pat");
    expect(message.Text).toContain("as a child");

    await logOut(page);
    await openLink(page, linkIn(message, "/invite/"));
    await expect(
      page.getByText("Pat invited you to join The Smiths as a child."),
    ).toBeVisible();
    await expect(page.getByText(`Sent to ${email}`)).toBeVisible();
  });

  test("an address already in the family is refused", async ({ page }) => {
    const family = await logInAsParent(page);

    await page
      .getByLabel("Email of the person to invite")
      .fill(family.members[0].email);
    await page.getByRole("button", { name: "Send invitation" }).click();

    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "This person is already in the family.",
    );
  });

  test("Resend sends a second email", async ({ page }) => {
    await logInAsParent(page);
    const email = uniqueEmail("sam");
    await inviteThroughForm(page, email);
    const first = await invitationLink(email);

    await pendingInvitation(page, email)
      .getByRole("button", { name: "Resend" })
      .click();

    await expect(pendingInvitation(page, email).getByRole("status")).toHaveText(
      "Invitation sent again.",
    );
    expect(await invitationLink(email, 2)).toBe(first);
  });

  test("an expired invitation is marked and Resend renews it", async ({
    page,
  }) => {
    await logInAsParent(page);
    const email = uniqueEmail("sam");
    await inviteThroughForm(page, email);
    await expireInvitationsTo(email);
    await page.reload();

    await expect(pendingInvitation(page, email)).toContainText("Expired");
    await pendingInvitation(page, email)
      .getByRole("button", { name: "Resend" })
      .click();

    await expect(pendingInvitation(page, email)).not.toContainText("Expired");
    const link = await invitationLink(email, 2);
    await logOut(page);
    await openLink(page, link);
    await expect(
      page.getByRole("link", { name: "Sign up to join" }),
    ).toBeVisible();
  });

  test("Cancel removes the invitation and its link is no longer valid", async ({
    page,
  }) => {
    await logInAsParent(page);
    const email = uniqueEmail("sam");
    await inviteThroughForm(page, email);
    const link = await invitationLink(email);

    await pendingInvitation(page, email)
      .getByRole("button", { name: "Cancel" })
      .click();

    await expect(pendingInvitation(page, email)).toHaveCount(0);
    await expect(page.getByText("No pending invitations.")).toBeVisible();
    await openLink(page, link);
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      NO_LONGER_VALID,
    );
    await expect(page.getByRole("button", { name: "Join" })).toHaveCount(0);
  });
});

test.describe("Joining through an invitation", () => {
  test("a new user signs up through the link and joins as a child", async ({
    page,
  }) => {
    const family = await seedFamily({ members: [] });
    const email = uniqueEmail("sam");
    await seedInvitation(family, { email, role: "child" });
    await openLink(page, await invitationLink(email));

    await expect(
      page.getByText("Pat invited you to join The Smiths as a child."),
    ).toBeVisible();
    await page.getByRole("link", { name: "Sign up to join" }).click();
    await expect(page.getByRole("heading", { name: "Sign up" })).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue(email);
    await page.getByLabel("Your name").fill("Sam");
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign up" }).click();

    // A new member lands on the schedule.
    await expectSchedule(page);
    await openFamilyPage(page);
    await expect(
      page.getByRole("heading", { name: "The Smiths" }),
    ).toBeVisible();
    await expect(member(page, "Sam")).toContainText("(you)");
    await expect(member(page, "Sam")).toContainText("Child");
    await expect(member(page, "Pat")).toContainText("Parent");
  });

  test("an existing user logs in through the link and joins as a parent", async ({
    page,
  }) => {
    const family = await seedFamily({ members: [] });
    const jo = await seedUser("Jo");
    await seedInvitation(family, { email: jo.email, role: "parent" });
    const link = await invitationLink(jo.email);
    await openLink(page, link);

    await page.getByRole("link", { name: "I already have an account" }).click();
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue(jo.email);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Log in" }).click();

    // Back on the invitation page, now able to join.
    await expect(page).toHaveURL(new URL(link).pathname, {
      timeout: SLOW_AUTH_TIMEOUT,
    });
    await page.getByRole("button", { name: "Join" }).click();

    await expectSchedule(page);
    await openFamilyPage(page);
    await expect(
      page.getByRole("heading", { name: "The Smiths" }),
    ).toBeVisible();
    await expect(member(page, "Jo")).toContainText("(you)");
    await expect(member(page, "Jo")).toContainText("Parent");
    // As a parent, Jo can now invite too.
    await expect(
      page.getByRole("heading", { name: "Invitations" }),
    ).toBeVisible();
  });

  test("a user signed in with another email is told so and can log out", async ({
    page,
  }) => {
    const family = await seedFamily({ members: [] });
    const email = uniqueEmail("sam");
    await seedInvitation(family, { email, role: "child" });
    const link = await invitationLink(email);
    const other = await seedUser("Other");
    await logIn(page, other);
    await expect(page.getByRole("button", { name: "Log out" })).toBeVisible({
      timeout: SLOW_AUTH_TIMEOUT,
    });

    await openLink(page, link);

    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "This invitation is for another email address.",
    );
    await expect(page.getByRole("button", { name: "Join" })).toHaveCount(0);
    await page
      .getByRole("main")
      .getByRole("button", { name: "Log out" })
      .click();
    await expect(
      page.getByRole("link", { name: "Sign up to join" }),
    ).toBeVisible();
  });

  test("an expired invitation shows the expired message", async ({ page }) => {
    const family = await seedFamily({ members: [] });
    const email = uniqueEmail("sam");
    await seedInvitation(family, { email, role: "child" });
    const link = await invitationLink(email);
    await expireInvitationsTo(email);

    await openLink(page, link);

    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "This invitation has expired. Ask a parent to send it again.",
    );
    await expect(
      page.getByRole("link", { name: "Sign up to join" }),
    ).toHaveCount(0);
  });
});
