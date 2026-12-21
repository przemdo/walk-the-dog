import { type Auth, getAuth } from "./auth";

/**
 * Whether a password-reset link can still be used: the token exists, has
 * not been used and is less than 1 hour old. The reset page checks this when
 * it opens, so an old link says so before anyone types a new password.
 */
export async function isResetTokenValid(
  token: string | undefined,
  auth: Auth = getAuth(),
): Promise<boolean> {
  if (!token) return false;
  const context = await auth.$context;
  const verification = await context.internalAdapter.findVerificationValue(
    `reset-password:${token}`,
  );
  return !!verification && verification.expiresAt > new Date();
}
