import { expect, test } from "@playwright/test";

import { logIn, logOut, signUp, uniqueEmail } from "./support/accounts";
import { linkIn, waitForEmail } from "./support/mailpit";

test.describe("User can reset a forgotten password", () => {
  test("new password set through the emailed link", async ({ page }) => {
    const { email, password: oldPassword } = await signUp(page);
    await logOut(page);

    await page.goto("/login");
    await page.getByRole("link", { name: "Forgot your password?" }).click();
    await expect(
      page.getByRole("heading", { name: "Reset your password" }),
    ).toBeVisible();
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText(
      /If an account exists for this email/,
    );

    const resetEmail = await waitForEmail(email);
    expect(resetEmail.Subject).toBe("Reset your Walk the Dog password");
    const link = linkIn(resetEmail, "/reset-password");

    await page.goto(link);
    await page.getByLabel("New password").fill("a-brand-new-password");
    await page.getByRole("button", { name: "Set new password" }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText(
      /Your password has been changed/,
    );

    await logIn(page, { email, password: oldPassword });
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "Email or password is incorrect",
    );
    await logIn(page, { email, password: "a-brand-new-password" });
    await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();

    await logOut(page);
    await page.goto(link);
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      /This link is no longer valid/,
    );
    await expect(
      page.getByRole("link", { name: "Send a new link" }),
    ).toBeVisible();
  });

  test("reset requested for an unknown email shows the same message", async ({
    page,
  }) => {
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill(uniqueEmail("nobody"));
    await page.getByRole("button", { name: "Send reset link" }).click();

    await expect(page.getByRole("main").getByRole("status")).toHaveText(
      /If an account exists for this email/,
    );
  });
});
