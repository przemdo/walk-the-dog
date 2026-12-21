# Design

## Context

The foundation is in place, as described in the archived `project-foundation` design:
- **App and database:** Next.js 16.5 (App Router) and Drizzle 0.45 on `pg`, with `casing: "snake_case"` in `src/db/client.ts` and an empty `src/db/schema.ts`.
- **Configuration and tests:** environment variables validated by Zod in `src/lib/env.ts`. Vitest has `unit` and `integration` projects; integration tests run against `walkthedog_test`, truncate every `public` table after each test and run one file at a time. Playwright runs against a production build on Pixel 8 and iPhone 16 profiles.
- **Local services:** Docker Compose runs Postgres and Mailpit (SMTP on 1025, API on 8025). CI has Postgres service containers.
- **Hosting:** Vercel, with a Neon database branch per preview and migrations run in the build command.

Neon Managed Auth is enabled on the Neon project but unused.

What this change must deliver is in proposal.md and the specs: `accounts`, `families`, `family-invitations` and the modified `app-shell` home page.

**Docs checked on 2026-12-20:**
- **Better Auth** (better-auth.com): organization plugin, Drizzle adapter, Next.js integration and rate limiting. The docs carry no version number. npm's `latest` is **1.7.31**, so this design targets `better-auth@~1.7`. Context7 was unavailable, so the pages were read directly.
- **Next.js 16.5.3:** the docs bundled in `node_modules/next/dist/docs` on Server Functions, `proxy` and `forbidden`.
- **Neon Auth:** the docs and the `neon-auth` skill, for the comparison in decision 1.

## Goals / Non-Goals

**Goals:**
- One place (`src/server`) that decides every permission. The HTTP endpoints that Better Auth exposes must not offer a way around it.
- Auth, families and invitations fully testable offline against Docker Postgres and Mailpit, and equally in CI.
- Family invariants (one family per user, at least one parent) enforced in the data layer, not just in the UI.

**Non-Goals:**
- A route-level `proxy.ts` auth gate. Pages and Server Actions check the session themselves (decision 9).
- Account settings pages, email change, account deletion, and admin tooling.
- Using Better Auth's teams, its active-organization concept or its client-side organization API.

## Decisions

### 1. Better Auth inside the app rather than Neon Managed Auth
Better Auth runs inside our Next.js app, with its tables in our Postgres through the Drizzle adapter. This was confirmed with the user after comparing it with Neon's Managed Better Auth. Managed Auth was rejected for these reasons:
- **Local work and CI:** it needs a live Neon branch for every developer machine and CI run, and it can't reach Mailpit (custom SMTP and webhooks must be publicly reachable).
- **Roles and invariants:** its organization plugin is in beta, limited to `owner`/`admin`/`member` with fixed permissions, and has no server hooks. That leaves no way to enforce the last-parent rule or one family per user inside auth.
- **Invitation control:** invitation expiry isn't configurable, and the accept link is a fixed path.
- **Lock-in:** users live in a Neon-managed schema with no documented export to self-hosted Better Auth.

Its one advantage, managed email delivery, doesn't fit our Mailpit-based tests.
- *Alternatives:* Auth.js or a hosted IdP, rejected in the foundation design for the same reasons as before.

### 2. Families are Better Auth organizations, renamed in the database
The organization plugin provides the tables and the invitation lifecycle. Via the plugin's `schema` option, its models get the domain names `family`, `family_member` and `family_invitation`. Better Auth's core tables `user`, `session`, `account`, `verification` and `rate_limit` keep their names. Application code and UI say "family" throughout. Only `src/server/auth.ts` knows the plugin calls it an organization.
- Every family gets the `slug` the plugin requires, generated from the name plus a random suffix. It is never shown.
- `weekly-schedule` will reference `family.id` from its chore tables.
- *Alternative:* our own `families`/`members`/`invitations` tables with hand-written invitation logic. That gives full control, but it means writing token handling, expiry and acceptance ourselves, and the user asked for the plugin.

### 3. Roles `parent` and `child` with Better Auth access control
`createAccessControl` defines only the statements we use, and `ac.newRole` creates two roles:
- `parent`: `member: ["delete"]`, `invitation: ["create", "cancel"]` and `organization: ["update"]`. A family rename is harmless even though no UI offers it.
- `child`: no permissions.
- No role gets `organization: ["delete"]` or `member: ["update"]`, so deleting a family and changing roles (both out of scope) are impossible through the plugin's endpoints too.

The plugin is configured with `creatorRole: "parent"` and `invitationExpiresIn: 7 days`. Neither `owner` nor `admin` is ever assigned.

### 4. Permissions are decided in `src/server`, and enforced again at the plugin
- `src/server/permissions.ts` holds one pure function, `can(role, action)`, covering every family action (`viewFamily`, `invite`, `resendInvitation`, `cancelInvitation`, `removeMember`, `leave`, `viewInvitations`). It is unit-tested for both roles.
- Every module function in `src/server/families.ts` and `src/server/invitations.ts` does the same things in order: resolve the session from the request headers, load the caller's membership, call `can(...)`, then act. Acting means Drizzle reads for queries, and `auth.api.*` organization endpoints for mutations, so the plugin's lifecycle and hooks still run.
- The plugin's own HTTP routes under `/api/auth/organization/*` stay reachable, so they are locked down independently. The access control from decision 3 covers them, and so do the hooks in decision 5.
- Integration tests send requests as a child, as a parent of another family and without a session to those HTTP routes, through `auth.handler(new Request(...))`. They prove each one is rejected.
- *Alternative:* switch the plugin routes off with Better Auth's `disabledPaths`. In 1.7.31 that only affects the HTTP router, not `auth.api` (checked in the source). It isn't needed, because access control, the plugin's own checks and the tests already close those routes.

### 5. Family invariants in hooks and in the schema
- **One family per user:**
  - a unique index on `family_member.user_id`, added to the generated schema;
  - `organizationLimit: 1`;
  - `beforeCreateOrganization`, `beforeAddMember` and `beforeAcceptInvitation` hooks that reject with a clear error when the user already has a membership.

  The index is the final guarantee if two requests race.
- **At least one parent:** in 1.7.31 the plugin itself refuses to remove the last member holding `creatorRole`, and refuses to let that member leave or lose the role. The `remove-member`, `leave` and `update-member-role` routes all count the creator-role members (checked in the source). With `creatorRole: "parent"`, that is exactly the last-parent rule, so no hook is needed. Integration tests pin the behaviour through both the module functions and the HTTP routes.
- **Only parent and child roles:** a `beforeCreateInvitation` hook rejects any other role, because the plugin also accepts its default `owner`/`admin`/`member` names.
- Errors carry stable codes (`ALREADY_IN_FAMILY`, the plugin's `YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER`, and so on), which the UI maps to the messages in the specs.

### 6. Auth instance built by a factory
`src/server/auth.ts` exports `createAuth({ db, mailer, baseURL, rateLimit })` and a lazily created app instance `getAuth()`, mirroring `getDb()`. Integration tests build their own instance with a mailer that records messages in memory. The configuration includes:
- the Drizzle adapter (`provider: "pg"`, generated schema passed in);
- `emailAndPassword` with `minPasswordLength: 8`, `maxPasswordLength: 128`, `autoSignIn: true`, `sendResetPassword`, `resetPasswordTokenExpiresIn: 3600` and `revokeSessionsOnPasswordReset: true`;
- `session.expiresIn: 7 days` with `updateAge: 1 day`, and the cookie cache left off, so that a removed member is shut out immediately;
- `nextCookies()` as the last plugin, so `auth.api` calls in Server Actions set cookies;
- a `databaseHooks.user.create.before` hook that trims the name and rejects an empty one, so a sign-up that bypasses the form still needs a name.

Its schema is generated with `npx auth@1.7.31 generate --config auth.config.ts` into `src/db/auth-schema.ts`, re-exported from `src/db/schema.ts`, and migrated with the existing `db:generate`/`db:migrate` scripts. The first task checks that the generated column names agree with the client's `snake_case` casing.

### 7. Email through SMTP everywhere
`src/server/mail.ts` wraps `nodemailer` with one `sendMail({ to, subject, text, html })`, configured from `SMTP_URL` and `MAIL_FROM`.
- **Where it sends:** Mailpit (`smtp://localhost:1025`) locally, in tests and in CI (a Mailpit service container in the e2e job). In production it uses the provider's SMTP endpoint (for example Resend's `smtps://…@smtp.resend.com:465`), so there is a single code path.
- **Templates:** `src/server/emails.ts` builds the invitation and password-reset messages as plain functions, unit-tested for content and links.
- **Sending is awaited** before the action returns, because Vercel functions may stop after responding.
- **Invitation emails are sent by `src/server/invitations.ts`**, after the plugin has created or renewed the invitation. The plugin's `sendInvitationEmail` option is not used. In 1.7.31 the plugin swallows errors from it (`runInBackgroundOrAwait` logs and carries on), so a failed send couldn't be reported. Password-reset emails go through `sendResetPassword`. A silent failure is acceptable there, because the response must not reveal anything anyway.
- **Failures:** if sending an invitation fails, the invitation still exists. The parent sees "Invitation saved, but the email couldn't be sent. Try Resend."
- *Alternative:* the Resend SDK in production and SMTP locally. That means two code paths, and the production one is untested.

### 8. Public URL for links and for Better Auth's `baseURL`
`src/lib/env.ts` gains these variables:
- `BETTER_AUTH_SECRET`: required, at least 32 characters.
- `SMTP_URL` and `MAIL_FROM`: required.
- `APP_URL`: optional, with a fallback when it is missing:
  - `https://$VERCEL_PROJECT_PRODUCTION_URL` when `VERCEL_ENV=production`;
  - `https://$VERCEL_BRANCH_URL` on previews;
  - `http://localhost:3000` otherwise.

Playwright sets `APP_URL=http://localhost:3100`. The resolved URL is Better Auth's `baseURL` and the base of every link in emails.

### 9. Session checks in pages and Server Actions, no proxy
Pages call a `getCurrentUser()` helper that wraps `auth.api.getSession({ headers: await headers() })` and render the right state:
- the signed-out home;
- the create-family form;
- the family screen.

Every Server Action calls a `src/server` function that resolves the session itself. The Next.js 16 docs warn that Server Functions are reachable by direct POST and that proxy coverage can silently lapse, so a proxy would only duplicate these checks.
- *Alternative:* `proxy.ts` with `getSessionCookie` for redirects. Better Auth itself calls that check insecure, and we have only one protected page.

### 10. Rate limiting stored in Postgres
Better Auth's rate limiter keeps counts in memory by default, which doesn't hold across Vercel's serverless instances. We use `rateLimit.storage: "database"` and keep the built-in stricter rules for sign-in, sign-up and password reset.
- **IP address:** read from `x-vercel-forwarded-for`, then `x-forwarded-for`. Vercel sets these, and clients can't override them there.
- **When it applies:** in production builds. Setting `AUTH_RATE_LIMIT=off` turns it off, and the e2e web server does that, because its parallel workers all come from 127.0.0.1.
- **Safeguard:** `env.ts` refuses `AUTH_RATE_LIMIT=off` when `VERCEL_ENV=production`.
- An integration test enables the limiter and checks the "Too many log-in attempts" scenario through `auth.handler`.

### 11. Screens and routes
These keep the app to as few screens as possible:
- `/`: the signed-out landing, the create-family form, or the family screen. The family screen has members, plus, for parents, the invite form, pending invitations with Resend/Cancel, and Remove on other members. It also has Leave and Log out.
- `/login` and `/signup`: both accept `?invitation=<id>` to return to or complete an invitation.
- `/forgot-password` and `/reset-password?token=…`.
- `/invite/[id]`: the invitation page.

The invitation page shows public invitation details (family name, inviter's name, role, invited email, status), read by id with Drizzle, because the plugin's `getInvitation` requires the recipient's session. The id is the plugin's random identifier, so it can't be guessed.

**Account forms** (sign up, log in, log out, forgot and reset password) call Better Auth's HTTP API through its React client (`better-auth/react`). In 1.7.31 the rate limiter runs only in the HTTP router, so `auth.api` calls from Server Actions would never be limited (checked in the source). Field checks and error messages live in `src/server/accounts.ts` as plain functions the client forms use, and Better Auth enforces the same limits on the server.

Sign-up through an invitation goes through the client with the invited email. A Server Action then accepts the invitation. If accepting fails after the account was created, the user stays on the invitation page, signed in, and can press Join.

**Family forms** are Server Actions with `useActionState` and shadcn/ui inputs. Removing and leaving use a confirm dialog.

### 12. Testing approach
- **Unit tests** (`*.test.ts`) cover `can()`, the email templates, the URL resolution and the env parsing. Thin Server Action files are tested with `next/headers` mocked, so their delegation and redirects are covered.
- **Integration tests** (`*.integration.test.ts`) use a `createAuth` test instance against `walkthedog_test`. Helpers create users and get their session headers through `auth.api.signUpEmail({ returnHeaders: true })`. Each spec scenario that differs by role is tested once as a parent and once as a child, and the bypass scenarios go through `auth.handler`.
- **Playwright** specs in `tests/e2e` cover the user flows on both phone profiles. A `tests/e2e/support/mailpit.ts` helper polls Mailpit's API for the newest message to a unique per-test address and extracts the link. Users are created through the UI, so the tests exercise the real flow. Addresses use a random suffix so parallel workers never collide.

## Risks / Trade-offs

- [The free tier of Resend only delivers to the account owner's own address until a domain is verified, and `*.vercel.app` can't be verified] → SMTP is provider-neutral (decision 7). The owner picks Resend with a domain they own, or another free SMTP provider that allows a single verified sender. See the open question.
- [Two parents removing each other at the same moment could leave a family without a parent, since the plugin counts parents without locking] → Very unlikely for one family, and accepted. If it ever matters, removal moves into `src/server/families.ts` with a transaction that locks the family's parent rows (`SELECT … FOR UPDATE`).
- [The organization plugin's HTTP routes are reachable directly] → They are covered by access control and hooks, and integration tests call every route we rely on as a child, as an outsider and without a session.
- [Better Auth 1.7 behaviour that the docs don't spell out] → Checked in the 1.7.31 source:
  - resending renews the expiry of a pending invitation, but creates a new invitation when the old one has expired (our module cancels the expired one);
  - `creatorRole` accepts a custom role;
  - the last creator-role member can't be removed, demoted or leave.

  Each behaviour has an integration test, so an upgrade that changes it fails the tests.
- [Preview deployments copy production data, including real email addresses] → Emails are only sent when someone acts in a preview. Previews share the production SMTP settings and the owner's daily sending limit.
- [Turning rate limiting off for e2e could leak into production] → `env.ts` refuses `AUTH_RATE_LIMIT=off` when `VERCEL_ENV=production`.

## Migration Plan

1. The migrations only add tables. Production has no users yet, so there is no data to move.
2. Before merging, the owner sets `BETTER_AUTH_SECRET`, `SMTP_URL` and `MAIL_FROM` for Production and Preview in Vercel. `APP_URL` is optional.
3. Deploying runs the migrations in the build, as today.
4. After the production check, the owner turns off Neon Managed Auth on the Neon project. That removes the unused `neon_auth` schema's service, and our tables in `public` are unaffected.
5. **Rollback:** Vercel's instant rollback to the previous deployment. The new tables stay but are unused by the old code.

## Open Questions

- Which production SMTP provider: Resend (needs a domain the owner controls), or another free provider such as Brevo that sends from a single verified address? It is configuration only (`SMTP_URL`, `MAIL_FROM`) and is decided in the owner deployment task.
