import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient, resetMocks, router } from "../../../tests/unit/auth-mocks";

vi.mock("next/navigation", async () => {
  const { router } = await import("../../../tests/unit/auth-mocks");
  return { useRouter: () => router };
});
vi.mock("@/lib/auth-client", async () => {
  const { authClient } = await import("../../../tests/unit/auth-mocks");
  return { authClient };
});

import { NameForm } from "./name-form";
import { PasswordForm } from "./password-form";

const ok = { data: { status: true }, error: null };
const failed = (error: { code?: string; status: number }) => ({
  data: null,
  error,
});

function expectSignedOutMessage() {
  expect(screen.getByRole("alert")).toHaveTextContent(
    "You've been signed out. Log in again",
  );
  expect(screen.getByRole("link", { name: "Log in again" })).toHaveAttribute(
    "href",
    "/login?next=/profile",
  );
}

beforeEach(() => resetMocks());

describe("NameForm", () => {
  async function save(name: string) {
    render(<NameForm name="Alex" email="alex@example.com" />);
    const user = userEvent.setup();
    const input = screen.getByLabelText("Your name");
    await user.clear(input);
    if (name) {
      await user.click(input);
      await user.paste(name);
    }
    await user.click(screen.getByRole("button", { name: "Save name" }));
  }

  it("shows the email read-only and starts with the current name", () => {
    render(<NameForm name="Alex" email="alex@example.com" />);

    const email = screen.getByLabelText("Email");
    expect(email).toHaveValue("alex@example.com");
    expect(email).toHaveAttribute("readonly");
    expect(email).toHaveAccessibleDescription(/can't be changed/);
    expect(screen.getByLabelText("Your name")).toHaveValue("Alex");
  });

  it("saves the trimmed name, confirms and refreshes", async () => {
    authClient.updateUser.mockResolvedValue(ok);

    await save("  Sam ");

    expect(authClient.updateUser).toHaveBeenCalledWith({ name: "Sam" });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Your name has been saved.",
    );
    expect(router.refresh).toHaveBeenCalled();
  });

  it.each([
    ["", "Enter your name."],
    ["   ", "Enter your name."],
    ["x".repeat(101), "The name must be at most 100 characters."],
  ])("refuses %j without sending it", async (name, message) => {
    await save(name);

    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText("Your name")).toBeInvalid();
    expect(authClient.updateUser).not.toHaveBeenCalled();
  });

  it("marks the field when the server refuses the name", async () => {
    authClient.updateUser.mockResolvedValue(
      failed({ code: "NAME_REQUIRED", status: 400 }),
    );

    await save("Sam");

    expect(screen.getByText("Enter your name.")).toBeInTheDocument();
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it("offers to log in again when the session has ended", async () => {
    authClient.updateUser.mockResolvedValue(
      failed({ code: "UNAUTHORIZED", status: 401 }),
    );

    await save("Sam");

    expectSignedOutMessage();
  });

  it("shows other errors in the form", async () => {
    authClient.updateUser.mockResolvedValue(failed({ status: 500 }));

    await save("Sam");

    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong");
  });
});

describe("PasswordForm", () => {
  async function change(current: string, next: string, repeated = next) {
    render(<PasswordForm />);
    const user = userEvent.setup();
    if (current)
      await user.type(screen.getByLabelText("Current password"), current);
    if (next) await user.type(screen.getByLabelText("New password"), next);
    if (repeated)
      await user.type(screen.getByLabelText("Repeat new password"), repeated);
    await user.click(screen.getByRole("button", { name: "Change password" }));
  }

  it("changes the password, signs out other devices and clears the fields", async () => {
    authClient.changePassword.mockResolvedValue(ok);

    await change("old-password", "a-new-password");

    expect(authClient.changePassword).toHaveBeenCalledWith({
      currentPassword: "old-password",
      newPassword: "a-new-password",
      revokeOtherSessions: true,
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Your password has been changed.",
    );
    expect(screen.getByLabelText("Current password")).toHaveValue("");
    expect(screen.getByLabelText("New password")).toHaveValue("");
    expect(screen.getByLabelText("Repeat new password")).toHaveValue("");
  });

  it.each(["a-new-pasword", ""])(
    "refuses when the new password is repeated as %j",
    async (repeated) => {
      await change("old-password", "a-new-password", repeated);

      expect(
        screen.getByLabelText("Repeat new password"),
      ).toHaveAccessibleDescription("The new passwords don't match.");
      expect(authClient.changePassword).not.toHaveBeenCalled();
    },
  );

  it("asks for the current password first", async () => {
    await change("", "a-new-password");

    expect(screen.getByLabelText("Current password")).toBeInvalid();
    expect(screen.getByLabelText("New password")).toBeValid();
    expect(authClient.changePassword).not.toHaveBeenCalled();
  });

  it("refuses a 7-character new password", async () => {
    await change("old-password", "1234567");

    expect(screen.getByLabelText("New password")).toBeInvalid();
    expect(
      screen.getByText("The password must be at least 8 characters."),
    ).toBeInTheDocument();
    expect(authClient.changePassword).not.toHaveBeenCalled();
  });

  it.each(["INVALID_PASSWORD", "PASSWORD_TOO_LONG"])(
    "blames the current password for %s",
    async (code) => {
      authClient.changePassword.mockResolvedValue(
        failed({ code, status: 400 }),
      );

      await change("wrong", "a-new-password");

      expect(
        screen.getByLabelText("Current password"),
      ).toHaveAccessibleDescription("Current password is incorrect.");
    },
  );

  it("says to try later when rate-limited", async () => {
    authClient.changePassword.mockResolvedValue(failed({ status: 429 }));

    await change("old-password", "a-new-password");

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Too many attempts, try again later.",
    );
  });

  it("offers to log in again when the session has ended", async () => {
    authClient.changePassword.mockResolvedValue(
      failed({ code: "UNAUTHORIZED", status: 401 }),
    );

    await change("old-password", "a-new-password");

    expectSignedOutMessage();
  });
});
