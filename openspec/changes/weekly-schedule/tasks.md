# Tasks

## 1. Data model and week helpers

- [x] 1.1 Add `chore` and `chore_assignment` to `src/db/schema.ts` as in design.md decision 1: foreign keys with `on delete cascade`, the unique `(family_id, kind)`, the primary key `(chore_id, weekday, time_of_day)` and check constraints for `weekday` 1–7 and the three times of day. Run `npm run db:generate` to create `0002_chores`. Verify:
  - `npm run db:migrate` applies cleanly to the local database;
  - an integration test shows that inserting a second assignment for the same slot, a `weekday` of 8 or an unknown `time_of_day` is rejected by the database;
  - `truncateAllTables` clears the new tables.
- [x] 1.2 Add `src/server/week.ts` with `WEEKDAYS`, `TIMES_OF_DAY` and `isoWeekday(date)` (design.md decision 6), with no database or server-only imports. Verify with unit tests: every day of a known week maps to 1–7 from Monday, and a fixed instant gives different weekdays under two `TZ` values.

## 2. Schedule permissions and module

- [x] 2.1 Add `viewSchedule` (every member) and `editSchedule` (parents only) to `FAMILY_ACTIONS` in `src/server/permissions.ts`. Verify with unit tests of `can()` for both actions and both roles. The existing permission tests must still pass.
- [x] 2.2 Add `src/server/schedule.ts` with `ensureChore` and `getSchedule` (design.md decisions 4 and 6). Verify with integration tests:
  - a new family's first read creates one "Dog walk" chore and returns 7 days from Monday, each with morning, afternoon and evening, all empty;
  - two concurrent first reads create one chore;
  - a parent and a child each get the full schedule with assigned names, with `canEdit` true for the parent and false for the child;
  - a user without a family gets `schedule: null`;
  - a request without a session is rejected as unauthenticated;
  - a chore of another family is never returned.
- [x] 2.3 Add `setSlot` to `src/server/schedule.ts` (design.md decision 3), with Zod input checks and stable error codes (`FORBIDDEN`, `CHORE_NOT_FOUND`, `MEMBER_NOT_FOUND`, `INVALID_SLOT`). Verify with integration tests:
  - a parent assigns a child and a parent, reassigns a slot and clears it, and one member holds several slots;
  - a child's assign, change and clear are rejected as forbidden with the schedule unchanged;
  - a parent of another family is rejected for that family's chore;
  - a member of another family can't be assigned;
  - invalid weekday and time of day are rejected;
  - no session is rejected;
  - an assignment set in one read is returned unchanged in a later read.
- [x] 2.4 Verify the cascade from design.md decision 2 with integration tests:
  - a parent removes a child holding two slots through `removeMember`, and both slots come back empty;
  - the same happens through the plugin's `/api/auth/organization/remove-member` route via `auth.handler`;
  - a child leaves through `leave`, and a second parent leaves, and their slots are empty;
  - a removed member who accepts a new invitation holds none of their former slots.

## 3. Schedule screen and home page

- [x] 3.1 Add `setSlotAction` to `src/app/actions.ts` (design.md decision 9). Verify with a unit test, with `next/headers` mocked, that it delegates to `setSlot`, calls `refresh()` on success and returns the failure message otherwise.
- [x] 3.2 Build `ScheduleScreen` in `src/components/schedule/` (design.md decision 7):
  - day cards Monday to Sunday with Morning, Afternoon and Evening rows;
  - "Needs someone" in the empty style;
  - for parents, a labelled native `<select>` per slot with "Needs someone" and every member, submitting through `useOptimistic`, reverting with an inline error on failure;
  - for children, plain text only.

  Verify with unit tests: the 7×3 order and labels, "Needs someone" for empty slots, a select on every slot for a parent and no form elements for a child, the optimistic value shown while pending, and the revert and message on failure.
- [x] 3.3 Add today's marking (design.md decision 8): the `InlineScript` helper, the script that sets `data-today` before paint, the CSS rules and "Today" badge, `useIsoWeekday` with `visibilitychange` and the midnight timer, `aria-current="date"`, and the first-mount scroll. Verify with unit tests of the hook (fake timers across midnight, a visibility change) and that only the matching card gets `aria-current`.
- [x] 3.4 Update `src/app/page.tsx` so a member sees the header with "Family" and Log out, then `ScheduleScreen` from `getSchedule`. Signed-out and no-family states stay as they are. Update `tests/e2e/home.spec.ts` for the modified app-shell scenarios. Add `tests/e2e/schedule.spec.ts` on both phone profiles:
  - a new family sees the "Dog walk" week with every slot "Needs someone";
  - a parent assigns a seeded child to Monday morning, reloads and still sees it, then clears it;
  - a seeded child sees the parent's assignments and no slot controls;
  - at 360 px the schedule has no horizontal overflow.

  Add a slot-assignment helper to `tests/e2e/support/seed.ts` for these tests.
- [x] 3.5 Add Playwright tests on both profiles for today's marking:
  - with `page.clock.setFixedTime` on a Wednesday, Wednesday alone shows "Today", from the first paint (checked before any interaction, on a full load);
  - one fixed instant, with `timezoneId` set to two different zones, marks Sunday in one and Monday in the other;
  - on a Sunday, Sunday's card is in the viewport after load;
  - after advancing the clock past midnight and firing a visibility change, the next day is marked.

## 4. Family page

- [x] 4.1 Add `/family` (design.md decision 7). It renders `FamilyScreen` with a "Back to schedule" link and redirects to `/` without a user or a family. Change `leaveFamilyAction` to `redirect("/")` and update its unit test. Move `tests/e2e/family.spec.ts` and `tests/e2e/invitations.spec.ts` to start from `/family` (or the Family link) where they view or manage the family. Verify on both phone profiles:
  - the existing family and invitation tests pass against `/family`;
  - "Family" opens the page and "Back to schedule" returns;
  - a user without a family and a signed-out visitor opening `/family` land on `/` with the create-family form and the log-in links;
  - after leaving, a child lands on the create-family form;
  - after signing up through an invitation, a new child sees the schedule.
- [x] 4.2 Add a Playwright test on both profiles: a seeded child holds two slots, a parent removes the child on `/family`, and back on the schedule both slots read "Needs someone".

## 5. Integration check

- [x] 5.1 Run `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test:coverage` (every metric at 80% or more) and `npm run test:e2e` locally. Push the branch and verify every CI job passes. Then run `openspec validate weekly-schedule --strict`.

## 6. Deployment

- [x] 6.1 Verify a preview deployment of the branch builds and applies `0002_chores`. On a phone, check that an existing family opens on the schedule with every slot empty and today marked. Then, as a parent, assign a child to a slot, and check as the child that the slot shows them with no controls.
- [ ] 6.2 Merge to `main`. Verify on production that the schedule loads for an existing family, that a parent can assign and clear a slot, and that `GET /api/health` returns `{"status":"ok","database":"ok"}`.

## Workflow follow-up

- Archive the change with `/openspec-archive-change` once production is verified, so `chore-schedule` becomes a main spec and the `app-shell`, `families` and `family-invitations` requirements are updated.
