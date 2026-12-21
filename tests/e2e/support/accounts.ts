import { randomUUID } from "node:crypto";

import { expect, type Page } from "@playwright/test";

export const PASSWORD = "correct-horse-battery";

/** How long to wait for a sign-up, log-in or password change to finish. */
export const SLOW_AUTH_TIMEOUT = 20_000;

/** A fresh address, so parallel tests and repeated runs never collide. */
export function uniqueEmail(prefix = "user"): string {
  return `${prefix}-${randomUUID().slice(0, 8)}@example.com`;
}

/** Signs up through the sign-up page and waits for the signed-in home page. */
export async function signUp(
  page: Page,
  {
    name = "Alex",
    email = uniqueEmail(),
    password = PASSWORD,
  }: { name?: string; email?: string; password?: string } = {},
): Promise<{ name: string; email: string; password: string }> {
  await page.goto("/signup");
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign up" }).click();
  // Password hashing is deliberately slow; under parallel load it can take
  // several seconds.
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible({
    timeout: SLOW_AUTH_TIMEOUT,
  });
  return { name, email, password };
}

/** Logs in through the log-in page. */
export async function logIn(
  page: Page,
  { email, password = PASSWORD }: { email: string; password?: string },
): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

export async function logOut(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
}
