# Tasks

## 1. Configuration and email

- [x] 1.1 Install `better-auth@~1.7` (with the Drizzle adapter package its docs name for 1.7) and `nodemailer` (+ `@types/nodemailer`). Note the installed versions in design.md if they differ from 1.7.31, and verify `npm run typecheck` and `npm run build` pass.
- [x] 1.2 Extend `src/lib/env.ts`:
  - require `BETTER_AUTH_SECRET` (at least 32 characters), `SMTP_URL` and `MAIL_FROM`;
  - add optional `APP_URL` and `AUTH_RATE_LIMIT`;
  - add the app URL resolution from design.md decision 8;
  - refuse `AUTH_RATE_LIMIT=off` when `VERCEL_ENV=production`.

  Update `.env.example`. Verify with unit tests for each variable's valid and invalid values, every URL fallback, and the production refusal.
- [x] 1.3 Add `src/server/mail.ts` (a nodemailer SMTP transport from `SMTP_URL`, with `sendMail` awaiting delivery) and `src/server/emails.ts` (invitation and password-reset templates with absolute links). Verify with unit tests for the transport configuration (mocked), template content and links.
- [x] 1.4 Add a Mailpit service container to the CI e2e job and set `SMTP_URL`, `MAIL_FROM`, `BETTER_AUTH_SECRET` and `APP_URL` for both test jobs. Add the same values to Playwright's `webServer.env` and the integration setup, and add `AUTH_RATE_LIMIT=off` to the e2e server only. Verify by pushing the branch: the existing tests stay green.
- [x] 1.5 Update `README.md` with the new environment variables, how to open Mailpit (http://localhost:8025) and how test emails are read. Verify a fresh `.env.local` copied from `.env.example` starts `npm run dev` without env errors.

## 2. Auth core and schema

- [x] 2.1 Create `src/server/auth.ts` with `createAuth({ db, mailer, baseURL, rateLimit })` and `getAuth()`, as in design.md decisions 6 and 10:
  - email/password settings;
  - 7-day sessions with the cookie cache off;
  - the organization plugin with the `family`/`family_member`/`family_invitation` model names, `parent`/`child` access control, `creatorRole: "parent"`, `invitationExpiresIn` of 7 days and `organizationLimit: 1`;
  - database rate limiting;
  - `nextCookies()` last.

  Verify `npm run typecheck` passes.
- [x] 2.2 Generate the Better Auth schema into `src/db/auth-schema.ts` and re-export it from `src/db/schema.ts`. Add the unique index on `family_member.user_id`, then run `npm run db:generate`. Verify `npm run db:migrate` applies cleanly to an empty local database, and that an integration test can insert and read a user through `createAuth`. That test also confirms the column naming matches the client's `snake_case` casing.
- [x] 2.3 Add the auth route handler at `src/app/api/auth/[...all]/route.ts` (`toNextJsHandler`) and a `getCurrentUser()` helper in `src/server/session.ts`. Verify with integration tests that `getCurrentUser` returns the user for valid session headers and `null` for missing or invalid ones.
- [x] 2.4 Add integration test helpers in `tests/integration`: create a user and return its session headers, and a recording mailer. Verify they're used by at least the 2.3 tests and that `truncateAllTables` clears the auth tables between tests.

## 3. Sign up, log in, log out and the home page

- [x] 3.1 Build `/signup` and `/login`, and a Log out control. The forms call Better Auth's HTTP API through its React client, so rate limiting applies (design.md decision 11). They use field checks and messages from `src/server/accounts.ts`, with "Email or password is incorrect" for any credential failure.
  - Integration tests through `auth.handler` (the HTTP API the forms use): a successful sign-up, a duplicate email in another letter case, a short password, a missing name, an invalid email, the right password, a wrong password and an unknown email.
  - Unit tests for `accounts.ts` and for the form components.
- [x] 3.2 Update `/` for the modified `app-shell` requirement: signed-out landing with "Log in" and "Sign up" links, signed-in header with "Log out". Update `tests/e2e/home.spec.ts`. Verify the app-shell scenarios on both phone profiles.
- [x] 3.3 Add Playwright tests on both profiles for the accounts scenarios:
  - sign up and land on home;
  - duplicate email;
  - short password;
  - log in after log out;
  - wrong password and unknown email show the same message;
  - the session survives a reload;
  - after log out, a reload stays signed out.
- [x] 3.4 Add an integration test that a request without a session to change family data (one Server Action module function and one `/api/auth/organization/*` route) is rejected and changes nothing. Verify the session expiry setting with a test that a session older than 7 days is not accepted.

## 4. Password reset

- [x] 4.1 Wire `sendResetPassword` to the reset email and build `/forgot-password` (the same message whether or not an account exists) and `/reset-password` (new password form, and an invalid or expired link message with a way to request a new one). Verify with integration tests:
  - a registered email sends one email;
  - an unknown email sends none, with an identical response;
  - the reset changes the password and ends other sessions;
  - a used token and a token older than 1 hour are rejected.
- [x] 4.2 Add Playwright tests on both profiles: request a reset, read the email from Mailpit, set a new password, log in with it, and fail with the old one. Also check that reopening the used link shows the "no longer valid" message.

## 5. Rate limiting

- [x] 5.1 Verify database-backed rate limiting with an integration test that enables it on a test auth instance and sends log-in requests through `auth.handler` beyond the limit within 10 seconds. Over the limit, they must be rejected with HTTP 429 and the password not checked. The log-in page must show "Too many attempts, try again later" for a 429, checked by a unit test of the form's error mapping.

## 6. Families and roles

- [x] 6.1 Add `src/server/permissions.ts` with `can(role, action)` for every family action in design.md decision 4. Verify with unit tests covering each action for a parent and for a child.
- [x] 6.2 Add `src/server/families.ts`:
  - `createFamily`, for a name of 1–50 characters;
  - `getMyFamily`, returning the family, its members with roles, and pending invitations for parents only;
  - the `ALREADY_IN_FAMILY` hooks from design.md decision 5.

  Verify with integration tests:
  - creating a family makes the creator a parent;
  - empty and 51-character names are rejected;
  - a member's request to create a second family is rejected, both through the module and through the plugin route;
  - a non-member gets nothing from `getMyFamily` for another family;
  - a child's result has no invitations.
- [x] 6.3 Build the home page states: the create-family form for a user without a family (with the note about invitation emails), and the family screen listing members with "Parent"/"Child". Parent-only controls are rendered only for parents. Add Playwright tests on both profiles: create a family and see yourself as Parent, see the create form when signed in without a family, and check that a child sees members and roles but no invite, invitation or remove controls. The child is seeded by inviting and joining once group 8 exists; until then, use an integration-level helper.

## 7. Invitations: create, list, resend, cancel

- [x] 7.1 Add `src/server/invitations.ts` with `invite` (an email and a role), `resend` and `cancel`. Each checks `can()` before calling the plugin, maps "already a member" and "already pending" to form errors, and reports a failed email send as in design.md decision 7. Verify with integration tests:
  - a parent invites a child and a parent;
  - the recording mailer gets one email with the family, inviter, role and link;
  - a child's invite, resend and cancel are forbidden through the module and through the plugin routes, with no email sent;
  - inviting a current member and a pending address are rejected;
  - an expired invitation can be resent and is valid for 7 days from the resend (extend the expiry in the module if the plugin doesn't);
  - a cancelled invitation can no longer be accepted.
- [x] 7.2 Add the invite form and pending invitation list ("Expired" marker, Resend and Cancel) to the parent's family screen. Add Playwright tests on both profiles: a parent invites an address and the email arrives in Mailpit with a working link, Resend sends a second email, and Cancel removes the invitation and its link shows "no longer valid".

## 8. Joining through an invitation

- [x] 8.1 Add the public invitation lookup and the accept flow to `src/server/invitations.ts`:
  - `getInvitationPage(id)`, which returns the family, inviter, role, email and status (valid, expired, cancelled, used);
  - `signUpAndJoin`, which signs up with the fixed invited email and then accepts;
  - `accept`.

  Verify with integration tests:
  - each status;
  - a new user joins with the invited role;
  - an existing user accepts;
  - another signed-in email is rejected;
  - a user already in a family is refused with `ALREADY_IN_FAMILY`;
  - an expired invitation can't be accepted.
- [x] 8.2 Build `/invite/[id]` covering every invitation-page scenario, and let `/login?invitation=` and `/signup?invitation=` return to or complete the invitation. Add Playwright tests on both profiles, each starting from the link read in Mailpit:
  - a new user signs up through the link and sees the family with the child role;
  - an existing user logs in through the link and joins as a parent;
  - a signed-in user with a different email sees the "another email address" message;
  - an expired invitation shows the expired message. Make it expire through a test-database update in a fixture.

## 9. Removing and leaving

- [x] 9.1 Add `removeMember` and `leave` to `src/server/families.ts`, with the last-parent hooks (`LAST_PARENT`) from design.md decision 5. Verify with integration tests:
  - a parent removes a child and another parent;
  - a child's removal request is forbidden through the module and through the plugin route;
  - removing the only parent is refused through the plugin route;
  - the only parent can't leave through the module or through the plugin's leave route (if the plugin route bypasses the hook, implement the fallback from decision 5 and test that);
  - a parent with another parent present can leave;
  - a child can leave;
  - a removed member's next `getMyFamily` returns no family.
- [x] 9.2 Add Remove (on other members, parents only) and Leave to the family screen, both with a confirm dialog, and show the last-parent message. Add Playwright tests on both profiles:
  - a parent removes a child, and the child's next page load shows the create-family form;
  - a child leaves;
  - the only parent's Leave is refused with the message.

## 10. Integration check

- [x] 10.1 Run `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test:coverage` (every metric at 80% or more) and `npm run test:e2e` locally. Push the branch and verify every CI job passes. Then run `openspec validate family-and-access --strict`.

## 11. Deployment (needs the repository owner's accounts)

- [x] 11.1 Owner: choose the production SMTP provider (Resend with a domain you control, or another free SMTP provider with a verified sender; see design.md Open Questions). Set `BETTER_AUTH_SECRET` (generated with `openssl rand -base64 32`), `SMTP_URL` and `MAIL_FROM` in Vercel for Production and Preview. Verify a preview deployment of the branch builds, migrates and lets you sign up.
- [x] 11.2 Verify on the preview from a phone: create a family, invite a second email address as a child, and open the email's link on the phone. Sign up through it and check the child sees the family but no controls. Then remove the child as the parent.
- [x] 11.3 Merge to `main`. Verify on production that sign-up, log in, log out, an invitation email with a working link and a password reset all work.
- [x] 11.4 Owner: turn off Neon Managed Auth on the Neon project (Console → Auth). Verify production still works and `GET /api/health` returns `{"status":"ok","database":"ok"}`.

## Workflow follow-up

- Archive the change with `/openspec-archive-change` once production is verified, so `accounts`, `families` and `family-invitations` become main specs and the `app-shell` home page requirement is updated.
- Start the next change, `weekly-schedule`.
