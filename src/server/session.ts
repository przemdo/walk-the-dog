import { type Auth, getAuth } from "./auth";

export type CurrentUser = { id: string; name: string; email: string };

/**
 * The signed-in user for a request, or null when there is no valid session.
 * Pages pass `await headers()`; Server Actions go through src/server modules,
 * which call this themselves.
 */
export async function getCurrentUser(
  headers: Headers,
  auth: Auth = getAuth(),
): Promise<CurrentUser | null> {
  const session = await auth.api.getSession({ headers });
  if (!session) return null;
  const { id, name, email } = session.user;
  return { id, name, email };
}
