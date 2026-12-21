import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { FamilyView } from "@/server/families";

const actions = vi.hoisted(() => ({
  inviteAction: vi.fn(),
  resendAction: vi.fn(),
  cancelAction: vi.fn(),
  removeMemberAction: vi.fn(),
  leaveFamilyAction: vi.fn(),
}));
vi.mock("@/app/actions", () => actions);

import { ConfirmButton } from "./confirm-button";
import { FamilyScreen } from "./family-screen";

const family: FamilyView = {
  id: "f1",
  name: "The Smiths",
  myRole: "child",
  members: [
    { memberId: "m1", userId: "u1", name: "Pat", role: "parent", isMe: false },
    { memberId: "m2", userId: "u2", name: "Kid", role: "child", isMe: true },
  ],
  invitations: null,
};

const asParent: FamilyView = {
  ...family,
  myRole: "parent",
  members: [
    { memberId: "m1", userId: "u1", name: "Pat", role: "parent", isMe: true },
    { memberId: "m2", userId: "u2", name: "Kid", role: "child", isMe: false },
  ],
  invitations: [],
};

beforeEach(() => {
  for (const fn of Object.values(actions)) fn.mockReset();
});

describe("FamilyScreen", () => {
  it("shows the family name and every member with their role", () => {
    render(<FamilyScreen family={family} />);

    expect(
      screen.getByRole("heading", { name: "The Smiths" }),
    ).toBeInTheDocument();
    const items = within(
      screen.getByRole("list", { name: "Members" }),
    ).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "PatParent",
      "Kid (you)Child",
    ]);
  });

  it("gives a child Leave but no Remove", () => {
    render(<FamilyScreen family={family} />);

    expect(
      screen.getByRole("button", { name: "Leave family" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Remove/ })).toBeNull();
  });

  it("gives a parent Remove on other members only", () => {
    render(<FamilyScreen family={asParent} />);

    expect(
      screen.getByRole("button", { name: "Remove Kid" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove Pat" })).toBeNull();
  });

  it("removes a member after confirming", async () => {
    actions.removeMemberAction.mockResolvedValue({});
    render(<FamilyScreen family={asParent} />);
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Remove Kid" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Remove Kid?");
    expect(dialog).toHaveTextContent(
      "Kid keeps their account but loses access to The Smiths.",
    );
    await user.click(within(dialog).getByRole("button", { name: "Remove" }));

    expect(actions.removeMemberAction).toHaveBeenCalledWith("m2");
  });

  it("asks before leaving", async () => {
    actions.leaveFamilyAction.mockResolvedValue({});
    render(<FamilyScreen family={family} />);
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Leave family" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Leave The Smiths?");
    await user.click(within(dialog).getByRole("button", { name: "Leave" }));

    expect(actions.leaveFamilyAction).toHaveBeenCalled();
  });
});

describe("ConfirmButton", () => {
  function setup(onConfirm: () => Promise<{ error?: string }>) {
    render(
      <ConfirmButton
        label="Leave family"
        title="Leave The Smiths?"
        description="You will lose access."
        confirmLabel="Leave"
        onConfirm={onConfirm}
      />,
    );
    return userEvent.setup();
  }

  it("does nothing when kept", async () => {
    const onConfirm = vi.fn();
    const user = setup(onConfirm);

    await user.click(screen.getByRole("button", { name: "Leave family" }));
    await user.click(await screen.findByRole("button", { name: "Keep" }));

    expect(onConfirm).not.toHaveBeenCalled();
    await vi.waitFor(() =>
      expect(screen.queryByRole("alertdialog")).toBeNull(),
    );
  });

  it("closes after the action succeeds", async () => {
    const user = setup(async () => ({}));

    await user.click(screen.getByRole("button", { name: "Leave family" }));
    await user.click(await screen.findByRole("button", { name: "Leave" }));

    await vi.waitFor(() =>
      expect(screen.queryByRole("alertdialog")).toBeNull(),
    );
  });

  it("stays open with the reason when the action is refused, and clears it on reopening", async () => {
    const user = setup(async () => ({
      error: "A family needs at least one parent.",
    }));

    await user.click(screen.getByRole("button", { name: "Leave family" }));
    await user.click(await screen.findByRole("button", { name: "Leave" }));

    const dialog = screen.getByRole("alertdialog");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "A family needs at least one parent.",
    );

    await user.click(within(dialog).getByRole("button", { name: "Keep" }));
    await vi.waitFor(() =>
      expect(screen.queryByRole("alertdialog")).toBeNull(),
    );
    await user.click(screen.getByRole("button", { name: "Leave family" }));
    expect(await screen.findByRole("alertdialog")).not.toHaveTextContent(
      "at least one parent",
    );
  });
});
