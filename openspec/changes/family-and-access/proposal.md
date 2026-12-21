# Proposal

## Why

Walk the Dog is meant for one family, with different powers for parents and children, but the app has no idea who is using it. Before the weekly schedule (the next change, `weekly-schedule`) can be shared and edited safely, people need accounts, a family to belong to, and roles that the server enforces.

## What Changes

- **Accounts:** sign up with name, email and password; log in; log out; reset a forgotten password through an emailed link. Sessions survive reloads and browser restarts until the user logs out.
- **Families:** a signed-in user with no family can create one and becomes its first parent. Each user belongs to at most one family.
- **Roles:** every member is a `parent` or a `child`. Parents can change the family's data (members and invitations now, the schedule later). Children can view the family but change nothing. Every permission is checked on the server.
- **Invitations:** a parent invites someone by email with the role parent or child. The email contains a link. Someone without an account signs up through it, and someone with an account logs in and accepts it. Either way they join with that role. Invitations expire after 7 days, and a parent can resend (renewing the 7 days) or cancel them.
- **Membership changes:** a parent can remove other members, and any member can leave. The family's last parent can neither leave nor be removed.
- **Home screen:** signed-out visitors see the app name with links to log in and sign up. A signed-in user without a family sees a form to create one. A member sees the family name and its members with their roles. A parent also sees pending invitations and the controls to manage invitations and members.
- **Email:** the app sends invitation and password-reset emails through SMTP. Locally and in tests that's Mailpit, where Playwright reads them. In production it's a free-tier provider.
- Repeated sign-in and password-reset requests are rate-limited.

Defaults confirmed with the user: one family per user; invitations last 7 days and can be resent or cancelled; parents remove members; the last parent can't leave or be removed; email verification is not required for ordinary sign-ups.

Authentication runs inside the app (Better Auth with its organization plugin, data in our own Postgres). Neon's Managed Auth was considered and rejected because it can't run offline or deliver email to Mailpit, and it offers no custom roles or hooks. See design.md.

**Out of scope:**
- The weekly schedule and chores (`weekly-schedule`).
- Social login, magic links, passkeys and two-factor authentication.
- Email verification for ordinary sign-ups.
- Changing a member's role. A parent removes the member and invites them again with the other role.
- Renaming or deleting a family, belonging to several families, and transferring members between families.
- Changing one's email address or password while signed in (only the forgot-password reset), and deleting an account.
- Declining an invitation explicitly. An unused invitation simply expires.
- Child accounts without an email address.

## Capabilities

### New Capabilities
- `accounts`: sign-up, log-in, log-out, sessions, password reset and rate limiting of sign-in attempts.
- `families`: creating a family, the parent and child roles and what each may do, the family home screen, and removing or leaving members, including the last-parent rule.
- `family-invitations`: inviting by email with a role, the invitation email and link, accepting as a new or existing user, and expiring, resending and cancelling invitations.

### Modified Capabilities
- `app-shell`: the home page requirement changes. Signed-out visitors also get links to log in and sign up, and signed-in users see their family screen instead of the placeholder text.

## Impact

- **New dependencies:** `better-auth` (with its organization plugin and Drizzle adapter) and an SMTP client (`nodemailer`).
- **Database:** new tables for users, sessions, accounts, verification tokens, rate limits, families (organizations), members and invitations, added through Drizzle migrations.
- **New routes:** the auth API under `/api/auth/*`; pages for log in, sign up, forgot password, reset password and the invitation link; Server Actions for family changes.
- **Environment:** new required variables for the auth secret and for SMTP sending, plus the app's public URL for links in emails. They are documented in `.env.example` and set in Vercel by the owner.
- **CI:** the end-to-end job gains a Mailpit service container.
- **Owner tasks:** choose and configure the production SMTP provider (sending to any address needs a verified domain on Resend), set the new Vercel environment variables, and turn off the Neon Managed Auth that is currently enabled but unused.
- **Existing tests:** the home page end-to-end test changes with the new signed-out home page.
