"use server";

// Server Actions for the family screens. Each one only hands the request to
// a src/server function, which checks the session and the role itself.

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import {
  createFamily,
  leave,
  removeMember,
  renameFamily,
} from "@/server/families";
import {
  accept,
  cancel,
  EMAIL_NOT_SENT,
  invite,
  resend,
} from "@/server/invitations";
import { setSlot, type SlotInput } from "@/server/schedule";

export type ActionState = {
  /** Something went wrong; nothing (or not everything) was done. */
  error?: string;
  /** What was done, to show the user. */
  message?: string;
  done?: boolean;
};

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "");
}

export async function createFamilyAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const result = await createFamily(await headers(), field(formData, "name"));
  if (!result.ok) return { error: result.message };
  refresh();
  return { done: true };
}

/** A parent renames their family. */
export async function renameFamilyAction(
  name: string,
): Promise<{ error?: string }> {
  const result = await renameFamily(await headers(), name);
  if (!result.ok) return { error: result.message };
  refresh();
  return {};
}

export async function inviteAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const email = field(formData, "email").trim();
  const result = await invite(await headers(), {
    email,
    role: field(formData, "role"),
  });
  if (!result.ok) return { error: result.message };
  refresh();
  return result.emailSent
    ? { done: true, message: `Invitation sent to ${email}.` }
    : { done: true, error: EMAIL_NOT_SENT };
}

export async function resendAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const result = await resend(await headers(), field(formData, "invitationId"));
  if (!result.ok) return { error: result.message };
  refresh();
  return result.emailSent
    ? { done: true, message: "Invitation sent again." }
    : { done: true, error: EMAIL_NOT_SENT };
}

export async function cancelAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const result = await cancel(await headers(), field(formData, "invitationId"));
  if (!result.ok) return { error: result.message };
  refresh();
  return { done: true };
}

/** Accepts an invitation for the signed-in user, e.g. right after sign-up. */
export async function acceptInvitationAction(
  invitationId: string,
): Promise<{ error?: string }> {
  const result = await accept(await headers(), invitationId);
  return result.ok ? {} : { error: result.message };
}

/** "Join" on the invitation page: accept, then show the family. */
export async function joinAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const result = await accept(await headers(), field(formData, "invitationId"));
  if (!result.ok) return { error: result.message };
  redirect("/");
}

/** A parent removes another member of the family. */
export async function removeMemberAction(
  memberId: string,
): Promise<{ error?: string }> {
  const result = await removeMember(await headers(), memberId);
  if (!result.ok) return { error: result.message };
  refresh();
  return {};
}

/** The signed-in member leaves their family, then sees the home page. */
export async function leaveFamilyAction(): Promise<{ error?: string }> {
  const result = await leave(await headers());
  if (!result.ok) return { error: result.message };
  redirect("/");
}

/** A parent assigns a member to a slot of the schedule, or clears it. */
export async function setSlotAction(
  input: SlotInput,
): Promise<{ error?: string }> {
  const result = await setSlot(await headers(), input);
  if (!result.ok) return { error: result.message };
  refresh();
  return {};
}
