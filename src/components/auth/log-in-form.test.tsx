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

import { LogInForm } from "./log-in-form";

async function logIn(email = "alex@example.com", password = "secret-pw") {
  const user = userEvent.setup();
  if (email) await user.type(screen.getByLabelText("Email"), email);
  if (password) await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Log in" }));
}

describe("LogInForm", () => {
  beforeEach(() => resetMocks());

  it("logs in and goes to the next page", async () => {
    authClient.signIn.email.mockResolvedValue({ data: {}, error: null });
    render(<LogInForm next="/invite/abc" />);

    await logIn();

    expect(authClient.signIn.email).toHaveBeenCalledWith({
      email: "alex@example.com",
      password: "secret-pw",
    });
    expect(router.replace).toHaveBeenCalledWith("/invite/abc");
  });

  it("asks for missing fields without calling the server", async () => {
    render(<LogInForm />);

    await logIn("", "");

    expect(screen.getByText("Enter your email address.")).toBeInTheDocument();
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
    expect(authClient.signIn.email).not.toHaveBeenCalled();
  });

  it("shows one message for wrong credentials", async () => {
    authClient.signIn.email.mockResolvedValue({
      data: null,
      error: { code: "INVALID_EMAIL_OR_PASSWORD", status: 401 },
    });
    render(<LogInForm />);

    await logIn();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Email or password is incorrect",
    );
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("asks to try later when rate-limited", async () => {
    authClient.signIn.email.mockResolvedValue({
      data: null,
      error: { status: 429 },
    });
    render(<LogInForm />);

    await logIn();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Too many attempts, try again later.",
    );
  });

  it("prefills the email and links to sign-up and password reset", () => {
    render(
      <LogInForm defaultEmail="sam@example.com" signUpHref="/signup?next=x" />,
    );

    expect(screen.getByLabelText("Email")).toHaveValue("sam@example.com");
    expect(screen.getByRole("link", { name: "Sign up" })).toHaveAttribute(
      "href",
      "/signup?next=x",
    );
    expect(
      screen.getByRole("link", { name: "Forgot your password?" }),
    ).toHaveAttribute("href", "/forgot-password");
  });
});
