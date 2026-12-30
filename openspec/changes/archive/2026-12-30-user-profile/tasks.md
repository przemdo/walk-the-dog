# Tasks

## 1. Server rules

- [x] 1.1 Add the `user.update.before` hook to `src/server/auth.ts` (design.md decision 2), and `NAME_TOO_LONG` to `authErrorMessage` in `src/server/accounts.ts`. Verify with a unit test for the message and integration tests through `callAuth` on `/update-user`:
  - a parent and a child each change their own name, and it is stored trimmed;
  - `getMyFamily` and `getSchedule` return the new name to another member;
  - an empty name, only spaces, 101 characters, `null` and a number are each rejected with the name unchanged;
  - a request without a session gets 401.
- [x] 1.2 Add integration tests that the email can't be changed (design.md decision 3): `/update-user` with an email, alone and together with a name, and `/change-email` are all rejected, with email and name unchanged.
- [x] 1.3 Add integration tests for `/change-password` with `revokeOtherSessions: true` (design.md decisions 1 and 4):
  - the new password logs in and the old one doesn't;
  - the session cookie from the response is valid, and the user's other session is not;
  - a wrong current password, and a new one of 7 or 129 characters, are rejected and the old password still works;
  - a request without a session gets 401;
  - with rate limiting on, the fourth attempt within 10 seconds gets 429 even with the right current password.

## 2. Profile page

- [x] 2.1 Build the name form in `src/components/profile/` (design.md decisions 1, 5 and 6), and add `updateUser` and `changePassword` to `tests/unit/auth-mocks.ts`. Verify with unit tests:
  - the email is shown read-only, and the name starts filled in;
  - a valid name is sent trimmed, confirmed, and followed by `router.refresh()`;
  - an empty or 101-character name shows an error and sends nothing;
  - a 401 shows the signed-out message with a log-in link, and other errors show their message.
- [x] 2.2 Build the password form in `src/components/profile/` (design.md decisions 4 to 6). Verify with unit tests:
  - a valid submission sends `revokeOtherSessions: true`, shows the confirmation and clears both fields;
  - an empty current password or a 7-character new one marks that field and sends nothing;
  - `INVALID_PASSWORD` and `PASSWORD_TOO_LONG` show "Current password is incorrect." on the current-password field;
  - a 429 shows the try-again-later message, and a 401 the signed-out message with a log-in link.
- [x] 2.3 Add `src/app/profile/page.tsx` (design.md decision 6) and the "Profile" link in the home page header (decision 7). Update `tests/e2e/home.spec.ts` for the new app-shell scenarios, and add `tests/e2e/profile.spec.ts`. Verify on both phone profiles:
  - a parent, a child and a user without a family each open their profile from the home page, see their own name and a read-only email, and can go back;
  - a signed-out visitor opening `/profile` lands on `/` with the log-in and sign-up links;
  - a seeded child who holds a slot changes their name, and both the family page and the schedule show it;
  - a wrong current password shows its message, and a correct change is confirmed;
  - after a change, the user is still signed in after a reload, a second browser context is signed out, and only the new password logs in;
  - at 360 px, the profile page and the signed-in home page have no horizontal overflow.
- [x] 2.4 Ask for the new password twice (design.md decision 6). Verify with unit tests that a different or missing repeat marks that field and sends nothing, and with a Playwright test on both phone profiles.

## 3. Family name

- [x] 3.1 Move `familyNameError` and `MAX_FAMILY_NAME_LENGTH` to `src/server/family-name.ts`, add the `renameFamily` permission and server function, and add the `beforeUpdateOrganization` hook (design.md decision 8). Verify with unit tests of `can()` for both roles, and integration tests:
  - a parent renames the family, the name is stored trimmed, and a child's `getMyFamily` returns it;
  - an empty name, only spaces and 51 characters are each rejected with the name unchanged, through `renameFamily` and through `/organization/update`;
  - a child is rejected as forbidden through both, and a parent of another family is rejected through `/organization/update`, with the name unchanged;
  - a request without a session is rejected as unauthenticated through both;
  - an open invitation shows the new family name.
- [x] 3.2 Add `renameFamilyAction` and the rename control on the family screen (design.md decisions 8 and 9). Verify with unit tests:
  - the action passes the name on, refreshes on success and returns the message on failure;
  - a parent sees "Rename" and a child doesn't;
  - the field starts with the current name, "Cancel" restores the name without saving, and an error keeps the field open.
- [x] 3.3 Extend `tests/e2e/family.spec.ts`. Verify on both phone profiles:
  - a parent renames the family and still sees the new name after a reload, and a child of the family sees it too;
  - an empty name shows an error and the old name remains after a reload;
  - a child sees no "Rename" button;
  - at 360 px, a 50-character name with no spaces causes no horizontal overflow, both shown and being edited.
- [x] 3.4 Show the family's name on the home page (design.md decision 10). Verify with unit and integration tests that the schedule view carries and shows it, and on both phone profiles that a parent and a child see it, that a rename shows after "Back to schedule", and that a 50-character name causes no horizontal overflow at 360 px.

## 4. Integration check

- [x] 4.1 Run `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test:coverage` (every metric at 80% or more), `npm run test:e2e` and `openspec validate user-profile --strict` locally. Push the branch, open a PR and verify every CI job passes.
- [x] 4.2 On the PR's preview deployment, change a name and a password on a phone, and rename the family as a parent. Check that the family page shows both new names and that the new password logs in.

## Workflow follow-up

- After review and merge, check on production that `/profile` loads for a signed-in user.
- Then archive the change with `/openspec-archive-change`, so the `accounts`, `families` and `app-shell` main specs are updated.
