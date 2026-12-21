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

import { SignUpForm } from "./sign-up-form";

async function fill({
  name = "Alex",
  email = "alex@example.com",
  password = "12345678",
} = {}) {
  const user = userEvent.setup();
  if (name) await user.type(screen.getByLabelText("Your name"), name);
  if (email) await user.type(screen.getByLabelText("Email"), email);
  if (password) await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Sign up" }));
}

describe("SignUpForm", () => {
  beforeEach(() => resetMocks());

  it("signs up and goes to the next page", async () => {
    authClient.signUp.email.mockResolvedValue({ data: {}, error: null });
    render(<SignUpForm next="/invite/abc" />);

    await fill();

    expect(authClient.signUp.email).toHaveBeenCalledWith({
      name: "Alex",
      email: "alex@example.com",
      password: "12345678",
    });
    expect(router.replace).toHaveBeenCalledWith("/invite/abc");
    expect(router.refresh).toHaveBeenCalled();
  });

  it("marks fields without calling the server when they're invalid", async () => {
    render(<SignUpForm />);

    await fill({ name: "", email: "not-an-email", password: "1234567" });

    expect(screen.getByText("Enter your name.")).toBeInTheDocument();
    expect(
      screen.getByText("Enter a valid email address."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("The password must be at least 8 characters."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Your name")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(authClient.signUp.email).not.toHaveBeenCalled();
  });

  it("says the email is taken and links to log in", async () => {
    authClient.signUp.email.mockResolvedValue({
      data: null,
      error: { code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", status: 422 },
    });
    render(<SignUpForm logInHref="/login?next=%2Fx" />);

    await fill();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "An account with this email already exists.",
    );
    expect(
      screen.getByRole("link", { name: "Log in instead" }),
    ).toHaveAttribute("href", "/login?next=%2Fx");
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("shows server field errors next to the field", async () => {
    render(<SignUpForm />);
    for (const [code, label, message] of [
      ["PASSWORD_TOO_SHORT", "Password", /at least 8/],
      ["NAME_REQUIRED", "Your name", /Enter your name/],
      ["INVALID_EMAIL", "Email", /valid email/],
    ] as const) {
      authClient.signUp.email.mockResolvedValueOnce({
        data: null,
        error: { code, status: 400 },
      });
      await userEvent.setup().clear(screen.getByLabelText("Password"));
      await userEvent.setup().clear(screen.getByLabelText("Your name"));
      await userEvent.setup().clear(screen.getByLabelText("Email"));
      await fill();
      expect(screen.getByLabelText(label)).toHaveAccessibleDescription(message);
    }
  });

  it("shows a generic error for anything else", async () => {
    authClient.signUp.email.mockResolvedValue({
      data: null,
      error: { status: 500 },
    });
    render(<SignUpForm />);

    await fill();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Something went wrong. Please try again.",
    );
    expect(
      screen.queryByRole("link", { name: "Log in instead" }),
    ).not.toBeInTheDocument();
  });

  it("uses a fixed email and runs afterSignUp", async () => {
    authClient.signUp.email.mockResolvedValue({ data: {}, error: null });
    const afterSignUp = vi.fn().mockResolvedValue(undefined);
    render(
      <SignUpForm fixedEmail="sam@example.com" afterSignUp={afterSignUp} />,
    );

    expect(screen.getByLabelText("Email")).toHaveValue("sam@example.com");
    expect(screen.getByLabelText("Email")).toHaveAttribute("readonly");
    await fill({ email: "" });

    expect(authClient.signUp.email).toHaveBeenCalledWith(
      expect.objectContaining({ email: "sam@example.com" }),
    );
    expect(afterSignUp).toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith("/");
  });

  it("stays on the page when afterSignUp fails", async () => {
    authClient.signUp.email.mockResolvedValue({ data: {}, error: null });
    render(
      <SignUpForm
        fixedEmail="sam@example.com"
        afterSignUp={async () => ({ error: "Couldn't join the family." })}
      />,
    );

    await fill({ email: "" });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Couldn't join the family.",
    );
    expect(router.replace).not.toHaveBeenCalled();
    expect(router.refresh).toHaveBeenCalled();
  });
});
