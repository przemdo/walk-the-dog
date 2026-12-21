import { expect, test } from "@playwright/test";

import {
  logIn,
  logOut,
  PASSWORD,
  signUp,
  uniqueEmail,
} from "./support/accounts";

test.describe("Visitor can sign up with email and password", () => {
  test("successful sign-up lands on the home page", async ({ page }) => {
    await signUp(page, { name: "Alex" });

    await expect(page).toHaveURL("/");
    await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
  });

  test("email already registered", async ({ page }) => {
    const { email } = await signUp(page);
    await logOut(page);

    await page.goto("/signup");
    await page.getByLabel("Your name").fill("Someone");
    await page.getByLabel("Email").fill(email.toUpperCase());
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign up" }).click();

    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      /An account with this email already exists\./,
    );
    await expect(
      page.getByRole("link", { name: "Log in instead" }),
    ).toBeVisible();
  });

  test("password too short", async ({ page }) => {
    await page.goto("/signup");
    await page.getByLabel("Your name").fill("Alex");
    await page.getByLabel("Email").fill(uniqueEmail());
    await page.getByLabel("Password").fill("1234567");
    await page.getByRole("button", { name: "Sign up" }).click();

    await expect(
      page.getByText("The password must be at least 8 characters."),
    ).toBeVisible();
    await expect(page).toHaveURL("/signup");
  });

  test("missing name or invalid email", async ({ page }) => {
    await page.goto("/signup");
    await page.getByLabel("Email").fill("not-an-email");
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign up" }).click();

    await expect(page.getByLabel("Your name")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(page.getByLabel("Email")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(page).toHaveURL("/signup");
  });
});

test.describe("User can log in", () => {
  test("correct credentials after logging out", async ({ page }) => {
    const { email } = await signUp(page);
    await logOut(page);

    await logIn(page, { email });

    await expect(page).toHaveURL("/");
    await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
  });

  test("wrong password and unknown email show the same message", async ({
    page,
  }) => {
    const { email } = await signUp(page);
    await logOut(page);

    await logIn(page, { email, password: "wrong-password" });
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "Email or password is incorrect",
    );

    await logIn(page, { email: uniqueEmail("nobody") });
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "Email or password is incorrect",
    );
    await expect(page).toHaveURL("/login");
  });
});

test.describe("Session persists until log-out", () => {
  test("reload while signed in", async ({ page }) => {
    await signUp(page);

    await page.reload();

    await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
  });
});

test.describe("User can log out", () => {
  test("log out, then reload stays signed out", async ({ page }) => {
    await signUp(page);

    await logOut(page);
    await page.reload();

    await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Log out" })).toHaveCount(0);
  });
});
