import { APIError } from "better-auth/api";

/** Why a module function refused or failed, with a message for the UI. */
export type Failure = {
  ok: false;
  status: 400 | 401 | 403 | 404 | 500;
  code: string;
  message: string;
};

export type Result<T extends object = object> = ({ ok: true } & T) | Failure;

export function fail(
  status: Failure["status"],
  code: string,
  message: string,
): Failure {
  return { ok: false, status, code, message };
}

export const unauthenticated = (): Failure =>
  fail(401, "UNAUTHENTICATED", "Please log in first.");

export const forbidden = (): Failure =>
  fail(403, "FORBIDDEN", "Only a parent can do that.");

export const noFamily = (): Failure =>
  fail(404, "NO_FAMILY", "You don't belong to a family.");

/**
 * Messages for the error codes Better Auth's organization plugin and our
 * hooks return. Anything else gets a generic message.
 */
const PLUGIN_MESSAGES: Record<string, string> = {
  ALREADY_IN_FAMILY: "You already belong to a family.",
  YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
    "You already belong to a family.",
  INVALID_ROLE: "The role must be parent or child.",
  YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
    "A family needs at least one parent.",
  USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
    "This person is already in the family.",
  USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
    "This address already has a pending invitation. Resend it instead.",
  INVITATION_NOT_FOUND: "This invitation is no longer valid.",
  YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
    "This invitation is for another email address.",
  MEMBER_NOT_FOUND: "That person is not in your family.",
};

/** Turns an error thrown by `auth.api` into a Failure; rethrows the rest. */
export function fromAuthError(error: unknown): Failure {
  if (!(error instanceof APIError)) throw error;
  const code = String(error.body?.code ?? "AUTH_ERROR");
  const status = ([400, 401, 403, 404] as const).find(
    (s) => s === error.statusCode,
  );
  return fail(
    status ?? 400,
    code,
    PLUGIN_MESSAGES[code] ?? "Something went wrong. Please try again.",
  );
}
