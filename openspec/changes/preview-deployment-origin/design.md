# Design

## Context

- **Public URL:** `resolveAppUrl(env)` in `src/lib/env.ts` picks `APP_URL`, then the production URL on `VERCEL_ENV=production`, then `https://$VERCEL_BRANCH_URL` on other Vercel environments, then `http://localhost:3000`. `getAuth()` in `src/server/auth.ts` passes it to `createAuth()` as `baseURL`, which also builds the links in password-reset and invitation emails.
- **Why log-in fails:** the browser client (`src/lib/auth-client.ts`) calls the same-origin `/api/auth/*`. At a preview's deployment URL the request's `Origin` is `https://walk-the-dog-<hash>-….vercel.app`. Better Auth trusts only the `baseURL` origin (the branch URL), so the sign-in is answered `403 INVALID_ORIGIN`, which the form shows as "Something went wrong. Please try again."
- **Vercel variables:** `VERCEL_URL` is the deployment's unique host, without a scheme, set on every deployment, production included. `VERCEL_ENV` is `production`, `preview` or `development`.
- **Tests:** `tests/integration/auth.ts` (`createTestAuth`) and `tests/integration/http.ts` (`callAuth`, which always sends `Origin: http://localhost:3000`) build an auth instance on the test database and drive `auth.handler`.

Requirements are in `specs/accounts/spec.md`.

**Docs checked on 2026-12-21, Better Auth 1.7.31.** Context7 was out of quota, so its hosted docs weren't read. I read the installed package instead:
- `@better-auth/core/dist/types/init-options.d.mts`: `trustedOrigins?: string[] | ((request?) => Awaitable<(string | null | undefined)[]>)`, documented as origins trusted in addition to `baseURL`, with optional wildcards.
- `better-auth/dist/context/helpers.mjs` (`getTrustedOrigins`): the trusted list is the `baseURL` origin, plus `trustedOrigins`, plus the `BETTER_AUTH_TRUSTED_ORIGINS` env var.
- `better-auth/dist/auth/trusted-origins.mjs` (`matchesOriginPattern`): a pattern without wildcards must equal the request origin exactly.
- `better-auth/dist/api/middlewares/origin-check.mjs`: a POST is checked when it carries cookies, or when it carries an `Origin`/`Referer` or Fetch Metadata headers (the "form CSRF" path used by first log-in). Callback URLs are checked against the same list, and relative paths are allowed. The app sends none for reset.

## Goals / Non-Goals

**Goals:**
- One place decides the extra origins, as a pure function of the validated env, so unit tests cover preview, production and local.
- `createAuth()` stays a pure factory: the extra origins arrive through `AuthDeps`, as `baseURL` does.

**Non-Goals:**
- A Playwright test of the second origin (see decision 5).
- Changing `resolveAppUrl()` or anything that reads it.

## Decisions

### 1. A static `trustedOrigins` list, computed from the environment
`src/lib/env.ts` gains `resolveTrustedOrigins(env): string[]`:
- `VERCEL_ENV === "preview"` and `VERCEL_URL` set: `["https://" + VERCEL_URL]`, with trailing slashes removed and the host lower-cased.
- Otherwise: `[]`.

`AuthDeps` gains `trustedOrigins?: string[]` (default `[]`), passed to `betterAuth({ trustedOrigins })`. `getAuth()` passes `resolveTrustedOrigins(env)`. A static array keeps Better Auth on its simple path: the list is fixed at start-up and needs no per-request work.

Alternatives considered:
- **Dynamic `baseURL` (`{ allowedHosts, fallback }`):** Better Auth 1.7 can derive `baseURL` from the request host. Then emails sent from the deployment URL would link to the deployment URL, which the spec rules out. It also changes more than trust. Rejected.
- **A wildcard such as `https://walk-the-dog-*-przemdos-projects.vercel.app`:** it would trust every preview of the project, and any project whose name happens to fit the pattern. Rejected: each preview trusts only its own two addresses.
- **`BETTER_AUTH_TRUSTED_ORIGINS` in the Vercel project settings:** a project variable can't hold a value that differs per deployment, and it is read outside our validated env. Rejected.
- **A request-based `trustedOrigins` function returning the request's host:** that trusts whatever host the request claims, which defeats the check. Rejected.

### 2. Gate on `VERCEL_ENV === "preview"` only
The deployment URL is trusted on previews whether or not `APP_URL` is set, since the deployment URL serves that preview either way. Production gets `[]` even though Vercel sets `VERCEL_URL` there, so production trusts exactly what it trusts today. So do `vercel dev` (`development`) and local runs (no `VERCEL_ENV`). The rule "never widen production" is pinned by a unit test with `VERCEL_ENV=production` and `VERCEL_URL` set.

### 3. Validate `VERCEL_URL` as a bare host name
`VERCEL_URL` joins the env schema as an optional string matching a host name (letters, digits, dots and hyphens, with an optional `:port`), with the error "VERCEL_URL must be a host name without a scheme". `VERCEL_BRANCH_URL` stays as it is. This variable widens trust, so a malformed value should fail validation loudly rather than produce an odd origin. Vercel always sets a plain host, so valid deployments are unaffected.

### 4. Integration test through `auth.handler`
`createTestAuth()` accepts `trustedOrigins` and `baseURL`, and `callAuth()` accepts an `origin`, still defaulting to `TEST_APP_URL`. A new `src/server/trusted-origins.integration.test.ts` builds a preview-like instance (`baseURL` = a fake branch URL; `trustedOrigins` from `resolveTrustedOrigins()` with a fake preview env) and checks, for `POST /sign-in/email`:
- the deployment-URL origin gets 200 and a session cookie;
- the branch-URL origin gets 200;
- an unknown origin gets 403 with code `INVALID_ORIGIN`, and no session cookie;
- a production-like instance (`trustedOrigins` from a production env with `VERCEL_URL` set) rejects the deployment-URL origin with 403.

It also checks that a reset requested from the deployment-URL origin sends an email whose link starts with the branch URL.

Found during implementation: Better Auth 1.7.31 skips the origin check by default when `NODE_ENV=test` (`create-context.mjs`: `skipOriginCheck` defaults to `isTest()`), so the integration suite never exercised it. `createAuth()` now sets `advanced.disableOriginCheck: false` explicitly. That changes nothing in production or in the Playwright build, which already ran the check, and makes integration tests check origins the way production does. Every existing integration test passes with it. The test drives the real HTTP handler, so it also pins decision 1's assumption that sign-in without cookies is origin-checked when an `Origin` header is present.

### 5. No new Playwright test; the preview itself is the end-to-end check
Playwright runs a production build on `http://localhost:<port>`, and the deployment origin is always `https://…`, so a local browser can't reach the app from a trusted second origin. The browser-level behaviour is verified on a real preview at its deployment URL instead (tasks, Deployment). The existing account and password-reset Playwright tests run on both phone profiles to show nothing regressed at the primary URL.

## Risks / Trade-offs

- [Vercel changes or stops setting `VERCEL_URL` on previews] → The list falls back to `[]`, which is today's behaviour: log-in at the deployment URL fails again, but nothing is widened. The preview check in tasks would catch it.
- [A wrong `VERCEL_URL` value] → Decision 3 refuses it at start-up, and the only effect of a valid but unexpected value is trusting the deployment's own host.
- [Sessions are per host] → A session made at the deployment URL doesn't carry over to the branch URL, and a reset link (branch URL) opens on the branch URL. Both are inherent to two hosts and accepted.

## Migration Plan

No data or settings migration. Deploy as usual. To roll back, revert the change: previews return to trusting only the branch URL.
