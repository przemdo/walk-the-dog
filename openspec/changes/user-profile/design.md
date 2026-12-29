# Design

## Context

See proposal.md for motivation. What shapes the approach:

- Accounts are handled by self-hosted Better Auth (`~1.7`, 1.7.31 installed). The account forms call it from the browser through `authClient`, and share checks and messages in `src/server/accounts.ts`.
- `user.name` is the only copy of a person's name. The family page and the schedule join to it, and sessions are read from the database (no cookie cache), so a changed name needs no syncing.
- Families are Better Auth organizations. The parent role already has its `organization: ["update"]` permission and the child role doesn't, so `/api/auth/organization/update` already lets a parent, and only a parent, rename their family.
- `/api/auth/update-user` and `/api/auth/change-password` are already served, though no UI uses them.

The library facts below come from the Better Auth docs (User & Accounts, Email & Password, Database hooks; unversioned pages read 2026-12-29), checked against the installed 1.7.31 source, which is the reference where the docs are silent.

## Goals / Non-Goals

**Goals:**

- Put every rule on the server, so calling the endpoints directly gives no more than the page does.
- Reuse the existing form, message and test patterns.

**Non-Goals:**

- A general settings area or a new shared header.

## Decisions

### 1. Call Better Auth from the browser, not through Server Actions

The forms use `authClient.updateUser({ name })` and `authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true })`, like the sign-up and reset forms.

Better Auth's rate limiting applies to HTTP requests, not to `auth.api` calls. In 1.7.31 a built-in rule limits `/change-password` to 3 attempts per 10 seconds, so the browser call is what stops someone at an unlocked phone from guessing the current password quickly. No rate-limit configuration is needed.

*Alternative:* Server Actions, as on the family screens. They would skip that limit and need one of our own.

### 2. Check the name in a database hook

A name must never be empty. Better Auth doesn't enforce this itself: its `update-user` endpoint would save an empty string. So we add our own check, `databaseHooks.user.update.before` in `src/server/auth.ts`, which refuses it:

- `name` is `undefined`: leave the update alone, because the hook runs for every user update.
- `name` is not a string, or `nameError` rejects it: throw `BAD_REQUEST` with `NAME_REQUIRED` or the new code `NAME_TOO_LONG`.
- Otherwise: save the trimmed name.

This mirrors the existing `create.before` hook. The sign-up hook stays as it is.

*Alternative:* checking only in the form, which a direct request would bypass.

### 3. Rely on Better Auth to refuse email changes, and pin it with tests

`update-user` rejects a body that contains an email before it writes anything, and `/change-email` is refused unless `user.changeEmail.enabled` is set, which it isn't. No code is needed, but integration tests cover both so that an upgrade or a config change can't silently open them.

### 4. Changing the password ends the other sessions

With `revokeOtherSessions: true`, Better Auth deletes all the user's sessions, creates a new one and sets its cookie in the same response, so this device stays signed in. This matches password reset, which already ends every session. It is always on rather than a checkbox, to keep the page simple.

A direct request can omit the flag. That only affects the caller's own sessions and still needs the current password, so the server doesn't force it.

### 5. Messages for the password form

`authErrorMessage` turns `INVALID_PASSWORD` into "Email or password is incorrect", which is wrong here. The password form handles these cases itself and passes the rest to `authErrorMessage`:

| Server answer | Shown |
| --- | --- |
| `INVALID_PASSWORD` | "Current password is incorrect." on the current-password field |
| `PASSWORD_TOO_LONG` | The same. The form has already checked the new password's length, so the current one must be too long |
| 401 | "You've been signed out. Log in again." with a link to log in. The name form shows this too |

The 401 case is real: a password change on one device leaves the profile page open on another.

### 6. One page, two forms

`src/app/profile/page.tsx` stays thin: it calls `getCurrentUser`, redirects to `/` without a user (as `/family` does), and renders inside `Suspense` as the other pages do. From top to bottom it shows:

1. The app title and "Log out", then a "Back to home" link.
2. **Your profile**: the email in a read-only field with the hint "You log in with this email. It can't be changed.", then "Your name" and "Save name".
3. **Change password**: "Current password", "New password" with the "At least 8 characters." hint, "Repeat new password", and "Change password".

Name and password are separate forms, so changing a name never asks for a password. After saving a name the form calls `router.refresh()`, so pages already visited don't show the old one. After a password change both password fields are cleared.

The new password is entered twice, because it is hidden while typing and a typo would lock the user out. Only the form compares the two; the server receives one. Sign-up and reset still ask once.

### 7. The "Profile" link sits in the home page header

It goes beside "Log out", because users without a family see no schedule and no "Family" link. Only the home page has it, which keeps the family page's header as it is. The title, "Profile" and "Log out" must fit at 360 px, which an end-to-end test checks.

### 8. Renaming the family follows the other family actions

- **Permission:** add `renameFamily` to `FAMILY_ACTIONS`. `can` then allows it for parents only.
- **Server function:** `renameFamily(headers, name)` in `src/server/families.ts` calls `authorize`, checks `familyNameError`, then calls `auth.api.updateOrganization` with the caller's own family id. It never takes a family id from the client.
- **Action:** `renameFamilyAction` in `src/app/actions.ts`, which refreshes on success.
- **Direct requests:** Better Auth's endpoint refuses an empty string but accepts only spaces or more than 50 characters. Add `organizationHooks.beforeUpdateOrganization`, which rejects what `familyNameError` rejects and saves the name trimmed. An update without a name passes through.

`families.ts` imports `auth.ts`, so the hook can't import `familyNameError` from it without a cycle. Move `familyNameError` and `MAX_FAMILY_NAME_LENGTH` to a small plain module, `src/server/family-name.ts`, that both use.

The family's `slug` keeps its original value. It is never shown and nothing links to it.

*Alternative:* updating the `family` table directly. That would leave the endpoint's looser check in place.

### 9. Rename in place on the family page

Parents see a "Rename" button beside the family name. It swaps the name for a "Family name" field, filled with the current name, with "Save" and "Cancel". An error shows under the field and keeps it open. This needs no extra screen, and the profile page stays about the user alone.

### 10. The family's name on the home page

It is a small line above "Dog walk", next to the "Family" button, so it adds little height on a phone. `getSchedule` already loads the family, so it returns the name in `ScheduleView` without another query.

## Risks / Trade-offs

- [A member can take another member's name, or change it often] → Accepted: names aren't unique today, and only the family sees them.
- [Emails already sent keep the old names] → Accepted: an invitation page shows the current family and inviter names when it is opened.
- [Two parents rename the family at the same time] → Accepted: the last save wins.
- [An attacker with an open session could change the password] → They need the current password, and attempts are rate-limited.
- [A Better Auth upgrade could change the built-in limit or the email refusal] → Integration tests cover both.

## Migration Plan

There is no schema or environment change. Deploy by merging; roll back by reverting the merge. Names, family names and passwords changed in the meantime stay valid.
