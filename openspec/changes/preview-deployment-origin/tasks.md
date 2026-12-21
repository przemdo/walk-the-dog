# Tasks

## 1. Environment

- [x] 1.1 Add `VERCEL_URL` to the env schema in `src/lib/env.ts` as an optional bare host name (design.md decision 3), and add `resolveTrustedOrigins(env)` (decision 1), which returns `["https://<VERCEL_URL>"]` only when `VERCEL_ENV === "preview"`. Verify with unit tests in `src/lib/env.test.ts`:
  - a preview with `VERCEL_URL` set returns exactly its `https://` origin, lower-cased and without a trailing slash, also when `APP_URL` is set;
  - a preview without `VERCEL_URL` returns `[]`;
  - production with `VERCEL_URL` and `VERCEL_PROJECT_PRODUCTION_URL` set returns `[]`;
  - `VERCEL_ENV=development` and a local env (no `VERCEL_ENV`) return `[]`;
  - a `VERCEL_URL` with a scheme or a path fails validation with the "VERCEL_URL must be a host name" message, and a plain host passes;
  - `resolveAppUrl()` still returns the branch URL on a preview with `VERCEL_URL` set.

## 2. Auth wiring

- [x] 2.1 Add `trustedOrigins?: string[]` to `AuthDeps` in `src/server/auth.ts`, pass it to `betterAuth({ trustedOrigins })`, and pass `resolveTrustedOrigins(env)` from `getAuth()`. Let `createTestAuth()` in `tests/integration/auth.ts` take `baseURL` and `trustedOrigins`, and let `callAuth()` in `tests/integration/http.ts` take an `origin` (defaulting to `TEST_APP_URL`). Verify that the existing integration tests still pass unchanged.
- [x] 2.2 Add `src/server/trusted-origins.integration.test.ts` (design.md decision 4), driving `POST /api/auth/sign-in/email` through `auth.handler` on an instance built from a fake preview env. Verify:
  - from the deployment-URL origin: 200 with a session cookie;
  - from the branch-URL origin: 200;
  - from an unknown origin: 403 with code `INVALID_ORIGIN` and no session cookie;
  - on an instance built from a production env with `VERCEL_URL` set, the deployment-URL origin gets 403 `INVALID_ORIGIN`;
  - a password reset requested from the deployment-URL origin sends an email whose link starts with the branch URL.

## 3. Integration check

- [ ] 3.1 Run `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test:coverage` (every metric at 80% or more) and the affected Playwright tests (`tests/e2e/accounts.spec.ts` and `tests/e2e/password-reset.spec.ts`) on both phone profiles. Push the branch, verify every CI job passes, then run `openspec validate preview-deployment-origin --strict`.

## 4. Deployment

- [ ] 4.1 On the branch's preview, open its unique deployment URL (`walk-the-dog-<hash>-przemdos-projects.vercel.app`) on a phone and log in with an existing account. Verify that you land on the home page signed in. Then log in at the branch URL, and check that a password reset requested at the deployment URL emails a link to the branch URL.
- [ ] 4.2 Merge to `main`. Verify that log-in works on production (www.walk-the-dog.app) and that `GET /api/health` returns `{"status":"ok","database":"ok"}`.

## Workflow follow-up

- Archive the change with `/openspec-archive-change` once production is verified, so the new `accounts` requirement joins the main spec.
