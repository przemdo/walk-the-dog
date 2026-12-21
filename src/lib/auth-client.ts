import { createAuthClient } from "better-auth/react";

/**
 * Better Auth's browser client. It calls the app's own `/api/auth` routes,
 * where rate limiting applies, and the responses set the session cookie.
 */
export const authClient = createAuthClient();
