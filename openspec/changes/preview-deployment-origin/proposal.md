# Proposal

## Why

Every Vercel preview is reachable at two addresses: its branch URL (`walk-the-dog-git-<branch>-przemdos-projects.vercel.app`) and its unique deployment URL (`walk-the-dog-<hash>-przemdos-projects.vercel.app`, which Vercel links from each deployment and PR comment). Auth trusts only the branch URL, so logging in at the deployment URL fails with "Something went wrong. Please try again." Reviewers who open a preview from its deployment link can't sign in, which blocks preview checks of every change.

## What Changes

- On a Vercel preview (`VERCEL_ENV=preview`), auth also accepts requests from the deployment's own URL (`https://$VERCEL_URL`), alongside the branch URL it already trusts. Sign-up, log-in, log-out, password reset and invitations then work at both addresses.
- The app's public URL doesn't change. Links in emails (password reset, invitations) still point to the branch URL on previews, and to the production URL in production.
- Production trusts exactly what it trusts today. The deployment URL is never added in production, in local development or anywhere `VERCEL_ENV` is not `preview`.
- Requests from any other origin are still rejected on previews.
- `VERCEL_URL` joins the validated environment variables.

**Out of scope:**
- Trusting every preview of the project, for example with a `*.vercel.app` or `walk-the-dog-*` wildcard. Each preview trusts only its own two addresses.
- Changing which URL emails link to, or making it follow the address the request came from.
- Vercel custom domains for previews, and any change to production domains or redirects.
- Changes to the log-in UI or its error messages.

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `accounts`: adds a requirement that, on a preview deployment, account actions work at both the branch URL and the deployment URL, while other origins stay rejected and production trusts only its own URL.

## Impact

- **Code:** `src/lib/env.ts` validates `VERCEL_URL` and gains a helper that lists the extra trusted origins. `src/server/auth.ts` passes them to Better Auth's `trustedOrigins`.
- **Tests:** unit tests in `src/lib/env.test.ts` for preview, production and local; a new integration test through `auth.handler`; the integration test helpers learn to send a chosen `Origin`.
- **Hosting:** no new services. `VERCEL_URL` is a system variable Vercel sets on every deployment, so no project settings change.
- **Dependencies:** none new. Uses Better Auth 1.7's existing `trustedOrigins` option.
- **Security:** the trusted set grows by exactly one origin, the deployment's own URL, and only on previews.
