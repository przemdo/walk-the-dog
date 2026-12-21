import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { FamilyView, InvitationView } from "@/server/families";

const actions = vi.hoisted(() => ({
  createFamilyAction: vi.fn(),
  inviteAction: vi.fn(),
  resendAction: vi.fn(),
  cancelAction: vi.fn(),
  removeMemberAction: vi.fn(),
  leaveFamilyAction: vi.fn(),
}));
vi.mock("@/app/actions", () => actions);

import { FamilyScreen } from "./family-screen";
import { InvitationActions } from "./invitation-actions";
import { InvitationsSection } from "./invitations-section";
import { InviteForm } from "./invite-form";

const pending: InvitationView = {
  id: "i1",
  email: "sam@example.com",
  role: "child",
  expiresAt: new Date(Date.now() + 86_400_000),
  expired: false,
};
const expired: InvitationView = {
  id: "i2",
  email: "jo@example.com",
  role: "parent",
  expiresAt: new Date(Date.now() - 86_400_000),
  expired: true,
};

beforeEach(() => {
  for (const fn of Object.values(actions)) fn.mockReset();
});

describe("InviteForm", () => {
  it("sends the email and the chosen role, child by default", async () => {
    actions.inviteAction.mockResolvedValue({
      done: true,
      message: "Invitation sent to sam@example.com.",
    });
    render(<InviteForm />);

    const user = userEvent.setup();
    expect(screen.getByRole("radio", { name: /Child/ })).toBeChecked();
    await user.type(
      screen.getByLabelText("Email of the person to invite"),
      "sam@example.com",
    );
    await user.click(screen.getByRole("radio", { name: /Parent/ }));
    await user.click(screen.getByRole("button", { name: "Send invitation" }));

    const data = actions.inviteAction.mock.calls[0][1] as FormData;
    expect(data.get("email")).toBe("sam@example.com");
    expect(data.get("role")).toBe("parent");
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Invitation sent to sam@example.com.",
    );
  });

  it("shows errors", async () => {
    actions.inviteAction.mockResolvedValue({
      error: "This person is already in the family.",
    });
    render(<InviteForm />);

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Send invitation" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This person is already in the family.",
    );
  });
});

describe("InvitationActions", () => {
  it("resends and confirms", async () => {
    actions.resendAction.mockResolvedValue({
      done: true,
      message: "Invitation sent again.",
    });
    render(<InvitationActions invitationId="i1" />);

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Resend" }));

    const data = actions.resendAction.mock.calls[0][1] as FormData;
    expect(data.get("invitationId")).toBe("i1");
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Invitation sent again.",
    );
  });

  it("cancels, and shows an error if there is one", async () => {
    actions.cancelAction.mockResolvedValue({ error: "Invitation not found." });
    render(<InvitationActions invitationId="i1" />);

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Cancel" }));

    expect(
      (actions.cancelAction.mock.calls[0][1] as FormData).get("invitationId"),
    ).toBe("i1");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invitation not found.",
    );
  });
});

describe("InvitationsSection", () => {
  it("lists pending invitations and marks expired ones", () => {
    render(<InvitationsSection invitations={[pending, expired]} />);

    const items = within(
      screen.getByRole("list", { name: "Pending invitations" }),
    ).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("sam@example.com");
    expect(items[0]).toHaveTextContent("Child");
    expect(items[0]).not.toHaveTextContent("Expired");
    expect(items[1]).toHaveTextContent("jo@example.com");
    expect(items[1]).toHaveTextContent("Parent");
    expect(items[1]).toHaveTextContent("Expired");
  });

  it("says when there are none", () => {
    render(<InvitationsSection invitations={[]} />);
    expect(screen.getByText("No pending invitations.")).toBeInTheDocument();
  });
});

describe("FamilyScreen invitations", () => {
  const base: FamilyView = {
    id: "f1",
    name: "The Smiths",
    myRole: "parent",
    members: [],
    invitations: [pending],
  };

  it("shows the invitations section to a parent", () => {
    render(<FamilyScreen family={base} />);
    expect(
      screen.getByRole("heading", { name: "Invitations" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Send invitation" }),
    ).toBeInTheDocument();
  });

  it("shows no invitations or invite controls to a child", () => {
    render(
      <FamilyScreen family={{ ...base, myRole: "child", invitations: null }} />,
    );
    expect(
      screen.queryByRole("heading", { name: "Invitations" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Send invitation" }),
    ).not.toBeInTheDocument();
  });
});
