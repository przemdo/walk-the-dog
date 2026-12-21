import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient, resetMocks } from "../../../tests/unit/auth-mocks";

vi.mock("@/lib/auth-client", async () => {
  const { authClient } = await import("../../../tests/unit/auth-mocks");
  return { authClient };
});

import { ForgotPasswordForm } from "./forgot-password-form";
import { ResetPasswordForm } from "./reset-password-form";

describe("ForgotPasswordForm", () => {
  beforeEach(() => resetMocks());

  async function submit(email: string) {
    const user = userEvent.setup();
    if (email) await user.type(screen.getByLabelText("Email"), email);
    await user.click(screen.getByRole("button", { name: "Send reset link" }));
  }

  it("requests a reset and shows the same message whatever the address", async () => {
    authClient.requestPasswordReset.mockResolvedValue({
      data: { status: true },
      error: null,
    });
    render(<ForgotPasswordForm />);

    await submit("alex@example.com");

    expect(authClient.requestPasswordReset).toHaveBeenCalledWith({
      email: "alex@example.com",
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      "If an account exists for this email, we've sent a link to reset the password.",
    );
  });

  it("asks for a valid email first", async () => {
    render(<ForgotPasswordForm />);

    await submit("nope");

    expect(
      screen.getByText("Enter a valid email address."),
    ).toBeInTheDocument();
    expect(authClient.requestPasswordReset).not.toHaveBeenCalled();
  });

  it("says to try later when rate-limited", async () => {
    authClient.requestPasswordReset.mockResolvedValue({
      data: null,
      error: { status: 429 },
    });
    render(<ForgotPasswordForm />);

    await submit("alex@example.com");

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Too many attempts, try again later.",
    );
  });
});

describe("ResetPasswordForm", () => {
  beforeEach(() => resetMocks());

  async function submit(password: string) {
    const user = userEvent.setup();
    if (password)
      await user.type(screen.getByLabelText("New password"), password);
    await user.click(screen.getByRole("button", { name: "Set new password" }));
  }

  it("sets the new password and links to log in", async () => {
    authClient.resetPassword.mockResolvedValue({
      data: { status: true },
      error: null,
    });
    render(<ResetPasswordForm token="tok" />);

    await submit("a-new-password");

    expect(authClient.resetPassword).toHaveBeenCalledWith({
      newPassword: "a-new-password",
      token: "tok",
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Your password has been changed.",
    );
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      "/login",
    );
  });

  it("checks the password length first", async () => {
    render(<ResetPasswordForm token="tok" />);

    await submit("short");

    expect(
      screen.getByText("The password must be at least 8 characters."),
    ).toBeInTheDocument();
    expect(authClient.resetPassword).not.toHaveBeenCalled();
  });

  it("offers a new link when the token is no longer valid", async () => {
    authClient.resetPassword.mockResolvedValue({
      data: null,
      error: { code: "INVALID_TOKEN", status: 400 },
    });
    render(<ResetPasswordForm token="tok" />);

    await submit("a-new-password");

    expect(screen.getByRole("alert")).toHaveTextContent(
      "This link is no longer valid.",
    );
    expect(
      screen.getByRole("link", { name: "Send a new link" }),
    ).toHaveAttribute("href", "/forgot-password");
  });

  it("shows other errors in the form", async () => {
    authClient.resetPassword.mockResolvedValue({
      data: null,
      error: { status: 500 },
    });
    render(<ResetPasswordForm token="tok" />);

    await submit("a-new-password");

    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong");
    expect(screen.getByLabelText("New password")).toBeInTheDocument();
  });
});
