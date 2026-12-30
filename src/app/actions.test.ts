// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  headers: vi.fn(),
  refresh: vi.fn(),
  createFamily: vi.fn(),
  invite: vi.fn(),
  resend: vi.fn(),
  cancel: vi.fn(),
  accept: vi.fn(),
  removeMember: vi.fn(),
  renameFamily: vi.fn(),
  leave: vi.fn(),
  setSlot: vi.fn(),
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));

vi.mock("next/headers", () => ({ headers: mocks.headers }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/server/families", () => ({
  createFamily: mocks.createFamily,
  removeMember: mocks.removeMember,
  renameFamily: mocks.renameFamily,
  leave: mocks.leave,
}));
vi.mock("@/server/invitations", () => ({
  invite: mocks.invite,
  resend: mocks.resend,
  cancel: mocks.cancel,
  accept: mocks.accept,
  EMAIL_NOT_SENT: "email not sent",
}));
vi.mock("@/server/schedule", () => ({ setSlot: mocks.setSlot }));

import {
  acceptInvitationAction,
  cancelAction,
  createFamilyAction,
  inviteAction,
  joinAction,
  leaveFamilyAction,
  removeMemberAction,
  renameFamilyAction,
  resendAction,
  setSlotAction,
} from "./actions";

const requestHeaders = new Headers({ cookie: "session=abc" });
const failure = {
  ok: false,
  status: 403,
  code: "FORBIDDEN",
  message: "Only a parent can do that.",
};

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.headers.mockResolvedValue(requestHeaders);
});

describe("createFamilyAction", () => {
  it("passes the request headers and the name to createFamily", async () => {
    mocks.createFamily.mockResolvedValue({ ok: true, familyId: "f1" });

    const state = await createFamilyAction({}, form({ name: "The Smiths" }));

    expect(mocks.createFamily).toHaveBeenCalledWith(
      requestHeaders,
      "The Smiths",
    );
    expect(mocks.refresh).toHaveBeenCalled();
    expect(state).toEqual({ done: true });
  });

  it("returns the failure message and doesn't refresh", async () => {
    mocks.createFamily.mockResolvedValue({
      ...failure,
      message: "Enter a name for your family.",
    });

    const state = await createFamilyAction({}, form({}));

    expect(mocks.createFamily).toHaveBeenCalledWith(requestHeaders, "");
    expect(mocks.refresh).not.toHaveBeenCalled();
    expect(state).toEqual({ error: "Enter a name for your family." });
  });
});

describe("renameFamilyAction", () => {
  it("passes the request headers and the name on, then refreshes", async () => {
    mocks.renameFamily.mockResolvedValue({ ok: true });

    expect(await renameFamilyAction("The Joneses")).toEqual({});
    expect(mocks.renameFamily).toHaveBeenCalledWith(
      requestHeaders,
      "The Joneses",
    );
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("returns the failure message and doesn't refresh", async () => {
    mocks.renameFamily.mockResolvedValue(failure);

    expect(await renameFamilyAction("Kids Rule")).toEqual({
      error: failure.message,
    });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});

describe("inviteAction", () => {
  it("invites with the email and role and confirms", async () => {
    mocks.invite.mockResolvedValue({
      ok: true,
      invitationId: "i1",
      emailSent: true,
    });

    const state = await inviteAction(
      {},
      form({ email: " sam@example.com ", role: "child" }),
    );

    expect(mocks.invite).toHaveBeenCalledWith(requestHeaders, {
      email: "sam@example.com",
      role: "child",
    });
    expect(mocks.refresh).toHaveBeenCalled();
    expect(state).toEqual({
      done: true,
      message: "Invitation sent to sam@example.com.",
    });
  });

  it("warns when the email couldn't be sent", async () => {
    mocks.invite.mockResolvedValue({
      ok: true,
      invitationId: "i1",
      emailSent: false,
    });

    const state = await inviteAction(
      {},
      form({ email: "a@b.co", role: "child" }),
    );

    expect(state).toEqual({ done: true, error: "email not sent" });
  });

  it("returns the failure", async () => {
    mocks.invite.mockResolvedValue(failure);

    const state = await inviteAction({}, form({}));

    expect(state).toEqual({ error: failure.message });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});

describe("resendAction", () => {
  it("resends the invitation by id", async () => {
    mocks.resend.mockResolvedValue({
      ok: true,
      invitationId: "i1",
      emailSent: true,
    });

    const state = await resendAction({}, form({ invitationId: "i1" }));

    expect(mocks.resend).toHaveBeenCalledWith(requestHeaders, "i1");
    expect(state).toEqual({ done: true, message: "Invitation sent again." });
  });

  it("warns when the email couldn't be sent, and returns failures", async () => {
    mocks.resend.mockResolvedValueOnce({
      ok: true,
      invitationId: "i1",
      emailSent: false,
    });
    expect(await resendAction({}, form({ invitationId: "i1" }))).toEqual({
      done: true,
      error: "email not sent",
    });

    mocks.resend.mockResolvedValueOnce(failure);
    expect(await resendAction({}, form({ invitationId: "i1" }))).toEqual({
      error: failure.message,
    });
  });
});

describe("cancelAction", () => {
  it("cancels the invitation by id", async () => {
    mocks.cancel.mockResolvedValue({ ok: true });

    const state = await cancelAction({}, form({ invitationId: "i1" }));

    expect(mocks.cancel).toHaveBeenCalledWith(requestHeaders, "i1");
    expect(mocks.refresh).toHaveBeenCalled();
    expect(state).toEqual({ done: true });
  });

  it("returns the failure", async () => {
    mocks.cancel.mockResolvedValue(failure);

    expect(await cancelAction({}, form({ invitationId: "i1" }))).toEqual({
      error: failure.message,
    });
  });
});

describe("acceptInvitationAction", () => {
  it("accepts the invitation for the signed-in user", async () => {
    mocks.accept.mockResolvedValue({ ok: true, familyId: "f1" });

    expect(await acceptInvitationAction("inv-1")).toEqual({});
    expect(mocks.accept).toHaveBeenCalledWith(requestHeaders, "inv-1");
  });

  it("returns the failure message", async () => {
    mocks.accept.mockResolvedValue(failure);

    expect(await acceptInvitationAction("inv-1")).toEqual({
      error: failure.message,
    });
  });
});

describe("joinAction", () => {
  it("accepts and then goes to the home page", async () => {
    mocks.accept.mockResolvedValue({ ok: true, familyId: "f1" });

    await expect(
      joinAction({}, form({ invitationId: "inv-1" })),
    ).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.accept).toHaveBeenCalledWith(requestHeaders, "inv-1");
    expect(mocks.redirect).toHaveBeenCalledWith("/");
  });

  it("stays and shows the failure", async () => {
    mocks.accept.mockResolvedValue(failure);

    expect(await joinAction({}, form({ invitationId: "inv-1" }))).toEqual({
      error: failure.message,
    });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});

describe("removeMemberAction", () => {
  it("removes the member and refreshes", async () => {
    mocks.removeMember.mockResolvedValue({ ok: true });

    expect(await removeMemberAction("m2")).toEqual({});
    expect(mocks.removeMember).toHaveBeenCalledWith(requestHeaders, "m2");
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("returns the failure message", async () => {
    mocks.removeMember.mockResolvedValue(failure);

    expect(await removeMemberAction("m2")).toEqual({ error: failure.message });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});

describe("leaveFamilyAction", () => {
  it("leaves and goes to the home page", async () => {
    mocks.leave.mockResolvedValue({ ok: true });

    await expect(leaveFamilyAction()).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.leave).toHaveBeenCalledWith(requestHeaders);
    expect(mocks.redirect).toHaveBeenCalledWith("/");
  });

  it("returns the last-parent message", async () => {
    mocks.leave.mockResolvedValue({
      ...failure,
      code: "LAST_PARENT",
      message: "A family needs at least one parent.",
    });

    expect(await leaveFamilyAction()).toEqual({
      error: "A family needs at least one parent.",
    });
  });
});

describe("setSlotAction", () => {
  const input = {
    choreId: "c1",
    weekday: 1,
    timeOfDay: "morning",
    memberId: "m1",
  } as const;

  it("passes the request headers and the slot to setSlot, then refreshes", async () => {
    mocks.setSlot.mockResolvedValue({ ok: true });

    expect(await setSlotAction(input)).toEqual({});
    expect(mocks.setSlot).toHaveBeenCalledWith(requestHeaders, input);
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("returns the failure message and doesn't refresh", async () => {
    mocks.setSlot.mockResolvedValue(failure);

    expect(await setSlotAction({ ...input, memberId: null })).toEqual({
      error: "Only a parent can do that.",
    });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});
