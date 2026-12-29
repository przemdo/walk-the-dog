# Proposal

## Why

Once someone has signed up, they can't correct their name or change their password from inside the app; the only way to change a password is the "forgot password" email. Issue [#10](https://github.com/przemdo/walk-the-dog/issues/10) asks for a profile page where users can do both and see their login. A family's name can't be corrected either once the family exists.

## What Changes

- Add a profile page at `/profile`, reached through a "Profile" link in the home page header, for every signed-in user: parents, children and users without a family.
- Show the user's email address, which is their login, as read-only.
- Let the user change their name. The family page and the schedule show the new name.
- Let the user change their password by entering their current one and the new one twice. This signs them out on their other devices and keeps them signed in on this one.
- Rate-limit password changes like the other account actions.
- Let parents rename their family on the family page. Children see the name but can't change it.
- Show the family's name on the home page, above the schedule.
- Never accept an empty name, for a person or a family, even in a request that bypasses the forms.

### How the issue's words are read

The app has no separate username or login: people sign in with their email, and one name is shown to their family. So "username" means that **name** and "login" means the **email address**. A family's "admins" are its **parents**; there is no separate admin role.

### Out of scope

- A unique username, or signing in with anything other than an email address.
- Changing the email address.
- Profile pictures, deleting an account, and listing or ending individual sessions.
- Editing anyone else's profile, including a parent editing a child's.
- An email telling the user their password was changed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `accounts`: adds the profile page, changing the name and changing the password; the rate-limit requirement now also covers password changes.
- `families`: parents can rename their family.
- `app-shell`: the home page shows signed-in users a "Profile" link, and members their family's name.

## Impact

- **Code**: new `src/app/profile/page.tsx` and two forms in `src/components/profile/`; changes to `src/app/page.tsx`, `src/server/auth.ts` (name checks on update) and `src/server/accounts.ts` (messages). For the family name, changes to `src/server/families.ts`, `src/server/permissions.ts`, `src/app/actions.ts` and the family screen.
- **APIs**: the UI starts using two endpoints Better Auth already serves, `/api/auth/update-user` and `/api/auth/change-password`. Its `/api/auth/organization/update` endpoint, already open to parents, gets stricter about names.
- **Database, dependencies, environment variables**: no changes.
