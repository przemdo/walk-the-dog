import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { InvitationPage } from "@/server/invitation-page";

const actions = vi.hoisted(() => ({ joinAction: vi.fn() }));
vi.mock("@/app/actions", () => actions);
vi.mock("next/navigation", async () => {
  const { router } = await import("../../../tests/unit/auth-mocks");
  return { useRouter: () => router };
});
vi.mock("@/lib/auth-client", async () => {
  const { authClient } = await import("../../../tests/unit/auth-mocks");
  return { authClient };
});

import { InvitationView } from "./invitation-view";
import { JoinButton } from "./join-button";

const valid: InvitationPage = {
  id: "inv-1",
  familyName: "The Smiths",
  inviterName: "Pat",
  role: "child",
  email: "sam@example.com",
  status: "valid",
};

beforeEach(() => actions.joinAction.mockReset());

describe("InvitationView", () => {
  it("shows a valid invitation and offers sign-up or log-in when signed out", () => {
    render(
      <InvitationView invitation={valid} viewer={{ kind: "signedOut" }} />,
    );

    expect(
      screen.getByText(/invited you to join/).textContent?.replace(/\s+/g, " "),
    ).toBe("Pat invited you to join The Smiths as a child.");
    expect(screen.getByText("Sent to sam@example.com")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Sign up to join" }),
    ).toHaveAttribute("href", "/signup?invitation=inv-1");
    expect(
      screen.getByRole("link", { name: "I already have an account" }),
    ).toHaveAttribute("href", "/login?invitation=inv-1");
    expect(screen.queryByRole("button", { name: "Join" })).toBeNull();
  });

  it("offers Join to the invited user", () => {
    render(
      <InvitationView
        invitation={{ ...valid, role: "parent" }}
        viewer={{ kind: "canJoin" }}
      />,
    );

    expect(screen.getByText(/as a parent\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Join" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sign up to join" })).toBeNull();
  });

  it("tells a user with another email and offers to log out", () => {
    render(
      <InvitationView
        invitation={valid}
        viewer={{ kind: "otherEmail", email: "jo@example.com" }}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "This invitation is for another email address. You are logged in as jo@example.com.",
    );
    expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Join" })).toBeNull();
  });

  it("tells a user who already has a family to leave it first", () => {
    render(<InvitationView invitation={valid} viewer={{ kind: "inFamily" }} />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Leave it first to join another one.",
    );
    expect(screen.queryByRole("button", { name: "Join" })).toBeNull();
  });

  it.each([
    ["expired", "This invitation has expired. Ask a parent to send it again."],
    ["cancelled", "This invitation is no longer valid."],
    ["used", "This invitation is no longer valid."],
  ] as const)("offers no way to join a %s invitation", (status, message) => {
    render(
      <InvitationView
        invitation={{ ...valid, status }}
        viewer={{ kind: "canJoin" }}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByText(/invited you/)).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(
      screen.getByRole("link", { name: "Go to the home page" }),
    ).toHaveAttribute("href", "/");
  });

  it("says an unknown invitation is no longer valid", () => {
    render(<InvitationView invitation={null} viewer={{ kind: "signedOut" }} />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "This invitation is no longer valid.",
    );
  });
});

describe("JoinButton", () => {
  it("joins with the invitation id and shows a failure", async () => {
    actions.joinAction.mockResolvedValue({
      error: "This invitation is no longer valid.",
    });
    render(<JoinButton invitationId="inv-1" />);

    await userEvent.setup().click(screen.getByRole("button", { name: "Join" }));

    const data = actions.joinAction.mock.calls[0][1] as FormData;
    expect(data.get("invitationId")).toBe("inv-1");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This invitation is no longer valid.",
    );
  });
});
