# Design

## Context

`family-and-access` is in production, as described in its archived design. What this change builds on:
- **Families:** Better Auth's organization plugin, stored as `family`, `family_member` and `family_invitation`. The plugin deletes the `family_member` row when a member is removed or leaves, whether through our module functions or its own `/api/auth/organization/*` routes. A unique index keeps each user in one family.
- **Permissions:** `src/server/permissions.ts` has `can(role, action)` over a `FAMILY_ACTIONS` list. Parents may do everything and children only what is in `EVERY_MEMBER`. `authorize(headers, action, deps)` in `src/server/families.ts` resolves the session and membership, then calls `can()`. Module functions return a `Result` (`src/server/results.ts`) with `forbidden()`, `noFamily()` and `unauthenticated()`.
- **UI:** `/` (`src/app/page.tsx`) renders the signed-out landing, `CreateFamilyForm` or `FamilyScreen`. Server Actions in `src/app/actions.ts` only delegate to `src/server` and call `refresh()`.
- **Tests:** Vitest `unit` and `integration` projects (real Postgres `walkthedog_test`, every `public` table truncated between tests), and Playwright on Pixel 8 and iPhone 16 against a production build. `tests/e2e/support/seed.ts` seeds users and families directly.

The requirements are in `specs/chore-schedule` and the modified `app-shell`, `families` and `family-invitations` specs.

**Docs checked on 2026-12-21:**
- **Next.js 16.5.3:** the bundled docs in `node_modules/next/dist/docs`: `app/guides/forms.md` (Server Functions and `useOptimistic`) and `app/guides/preventing-flash-before-hydration.md` (client-only state such as time zone, inline scripts, `suppressHydrationWarning`).
- **Drizzle ORM 0.45.4:** the installed type declarations in `node_modules/drizzle-orm/pg-core` for `primaryKey`, `check`, `insert().select()`, `onConflictDoUpdate`/`onConflictDoNothing` and `transaction`. Context7 was out of quota, so its hosted docs weren't read.
- **Better Auth 1.7.31:** no new API is used. The existing removal and leave behaviour (row deletion) is pinned by integration tests.

## Goals / Non-Goals

**Goals:**
- A data model where "a removed member's slots become empty" holds by construction, whatever route removed them.
- The schedule permissions are decided by the existing `can()` and `authorize()`, with no second permission mechanism.
- "Today" is correct for the viewer's device on the first paint, with no hydration error.

**Non-Goals:**
- A chore management API or UI. Chores exist as records, but the only one is created by the app.
- Database-level enforcement that an assignment's member belongs to the chore's family (decision 3 explains why the module's single statement is enough).
- Any caching layer. The schedule is read on every request, like the family screen.

## Decisions

### 1. Two tables: `chore` and `chore_assignment`, with sparse assignments
Both tables are defined in `src/db/schema.ts` (next to the re-exported auth schema), with migration `0002_chores`.

- **`chore`:**
  - `id` (text, random UUID) and `family_id` (FK to `family.id`, `on delete cascade`);
  - `kind` (text, `'dog_walk'`) and `name` (text, `'Dog walk'`);
  - `created_at`;
  - unique on `(family_id, kind)`, so a family has one dog walk.

  `kind` is the stable key the code looks up. `name` is what the UI shows, so a future rename needs no code change.
- **`chore_assignment`:**
  - `chore_id` (FK to `chore.id`, `on delete cascade`);
  - `weekday` (smallint, ISO numbering: 1 = Monday … 7 = Sunday, with a check constraint 1–7);
  - `time_of_day` (text, with a check constraint for `morning`, `afternoon`, `evening`);
  - `member_id` (FK to `family_member.id`, `on delete cascade`, not null);
  - `updated_at`;
  - primary key `(chore_id, weekday, time_of_day)`.

  The primary key makes "at most one member per slot" a database guarantee.

A slot with no row is empty. Assigning upserts the row and clearing deletes it.
- *Alternative:* 21 rows per chore with a nullable `member_id` and `on delete set null`. That needs seeding for every chore, including existing families, and it would store 21 rows to say "nobody" for each.
- *Alternative:* reference `user.id` instead of `family_member.id`. A user who left and rejoined would get their old slots back, which the spec forbids, and a user removed from the family would still be referenced.

### 2. Removed and leaving members are cleared by the foreign key
The plugin deletes the `family_member` row on remove and on leave, through any route. `on delete cascade` from `chore_assignment.member_id` then deletes their assignments in the same statement. Deleting a user cascades to their membership, and from there to the assignments. A member who rejoins gets a new `family_member.id`, so nothing comes back.
- *Alternative:* clear slots in `removeMember`/`leave` in `src/server/families.ts`. That misses the plugin's own HTTP routes, which stay reachable.
- Integration tests pin the behaviour through `removeMember`, `leave`, the plugin's `remove-member` route and rejoining.

### 3. Assigning is one statement scoped to the caller's family
`setSlot` checks, in order:
- `authorize(headers, "editSchedule")`;
- that the chore belongs to the caller's family;
- that the input is valid.

Then, for an assignment, it runs a single `insert … select` with `on conflict (chore_id, weekday, time_of_day) do update set member_id, updated_at`. The select reads from `family_member` where `id = memberId and organization_id = <caller's family>`. If no row is inserted, the member isn't in the family, and the result is `MEMBER_NOT_FOUND` with nothing changed. If the member is removed at the same moment, the foreign key fails and is mapped to the same error. Clearing is a `delete` on the slot's key after the same checks.
- Input is checked with Zod (already a dependency): `weekday` an integer 1–7, `timeOfDay` one of the three values, `memberId` a non-empty string or `null`.
- *Alternative:* composite foreign keys `(family_id, member_id)` to `family_member(organization_id, id)`. That needs another unique index on the plugin's table and a `family_id` copy on every assignment, for a guarantee the single statement already gives.
- Concurrent edits by two parents: last write wins. There's no version check, because the template is small and a lost edit shows immediately.

### 4. The dog walk chore is created on first use
`ensureChore(db, familyId, "dog_walk")` runs `insert … on conflict (family_id, kind) do nothing`, then selects the row. `getSchedule` calls it, so families from before this change, and families created through the plugin's HTTP route, get their chore the first time anyone opens the schedule. The unique index makes two simultaneous first loads safe.
- *Alternative:* create the chore in a Better Auth `afterCreateOrganization` hook, plus a data migration for existing families. That's two code paths and a dependency on plugin hook behaviour, for the same result.
- A read that may insert is acceptable here. It is idempotent and happens once per family.

### 5. Permissions: two new actions in the existing `can()`
`FAMILY_ACTIONS` gains `viewSchedule` (added to `EVERY_MEMBER`) and `editSchedule` (parent only, through `can()`'s existing parent rule). `src/server/schedule.ts` uses `authorize()` from `families.ts` for both, so the session, the membership and the role are resolved exactly as for family actions. The UI uses `can(myRole, "editSchedule")` only to decide which controls to render.

### 6. Module API in `src/server/schedule.ts`
- `getSchedule(headers, deps) → Result<{ schedule: ScheduleView | null }>`. `null` means a signed-in user without a family, the same as `getMyFamily`. A `ScheduleView` holds:
  - `choreId`, `choreName` and `canEdit`;
  - `members` (`memberId` and `name` of every current member), for the parent's picker;
  - `days`, always 7 in order from Monday, each with 3 `slots` in order from morning, each slot with `member: { memberId, name } | null`.
- `setSlot(headers, { choreId, weekday, timeOfDay, memberId }) → Result`, with `memberId: null` to clear the slot.
- `src/server/week.ts` is pure, with no database imports, so client components can import it. It holds `WEEKDAYS` (ISO number and label), `TIMES_OF_DAY` (key and label) and `isoWeekday(date)`, which is `((date.getDay() + 6) % 7) + 1`, in the runtime's local time zone.

### 7. Screens: the schedule at `/`, the family screen at `/family`
- `/` renders, for a member, a header with "Walk the Dog", a "Family" link and Log out, then `ScheduleScreen`. Signed-out and no-family states are unchanged.
- `/family` is a new page. It renders the existing `FamilyScreen` with a "Back to schedule" link, and calls `redirect("/")` when there's no user or no family.
- `leaveFamilyAction` changes from `refresh()` to `redirect("/")`, because the page it runs on is now `/family`. `removeMemberAction` keeps `refresh()`.

**Schedule layout (phone-first):**
- One column of 7 day cards, Monday first. Each card has a day heading and three rows (Morning, Afternoon, Evening), with the label on the left and the person on the right.
- An empty slot shows "Needs someone" in a muted warning style (amber text and a dashed border), so it stands out without colour alone.
- Rows are at least 44 px tall for touch, and the layout fits 360 px.

**Editing (parents only):** each slot's right side is a native `<select>`, labelled for example "Monday morning". Its options are "Needs someone" and every member's name. Choosing an option submits `setSlotAction` through `useOptimistic`, so the choice shows at once. On failure, the slot reverts and an inline message appears under it.
- *Why native select:* the phone's own picker on iOS and Android, one control per slot, accessible by default, and simple to drive in Playwright (`selectOption`).
- *Alternative:* a tap-to-open sheet listing members. More components and more taps, for no gain with a handful of members.

Children get the same cards with plain text and no form elements.

### 8. "Today" from the device, painted before hydration
The server can't know the viewer's day, so it renders no day marked. Following the Next.js guide on client-only state:
- **Before the first paint:** an inline script, placed right after the schedule's root element, sets `data-today="<isoWeekday>"` on it. CSS in `globals.css` highlights `[data-today="N"] [data-weekday="N"]` (seven short rules) with a ring and accent background, and shows that card's hidden "Today" badge. The root carries `suppressHydrationWarning`, so React keeps the attribute the script set. The script goes through the guide's `InlineScript` helper, which avoids React's development warning about script tags.
- **After hydration and on client navigations:** a client hook, `useIsoWeekday()`, built on `useSyncExternalStore` (server snapshot `null`), keeps the attribute current and sets `aria-current="date"` on today's heading. It recomputes on `visibilitychange` and on a timer set for the next local midnight, which covers a phone left open overnight.
- **Scrolling:** on first mount, if today's card isn't in view, it is scrolled to the top of the viewport (`scrollIntoView({ block: "start" })`), so on a Saturday the phone opens on Saturday.
- *Alternative:* a family time zone stored on the family. That needs a setting or a guess at creation, and a backfill, only to highlight a day. It would also be wrong for a member who is travelling, and no data depends on "today" yet.
- *Alternative:* mark today in a `useEffect` only. That gives a visible flash on every load.

### 9. Server Action
`setSlotAction(input)` goes into `src/app/actions.ts`, delegates to `setSlot`, then calls `refresh()`, and returns `{ error?: string }`. Like the other actions, it holds no logic.

### 10. Testing approach
- **Unit:**
  - `week.ts`: `isoWeekday` for each day, run with `TZ` set so the local conversion is exercised;
  - `can()` for the new actions, for both roles;
  - `ScheduleScreen`: parent controls versus child plain text, "Needs someone", 7×3 order, today marking through the hook with a fake date;
  - `setSlotAction` delegation, with `next/headers` mocked.
- **Integration** (`src/server/schedule.integration.test.ts`): every `chore-schedule` scenario that the server decides, each role-dependent one run as a parent and as a child, using the existing `tests/integration` helpers:
  - the lazy chore, including two concurrent first reads creating one chore;
  - assign, reassign and clear;
  - a member of another family;
  - a parent of another family;
  - no session;
  - cascades through `removeMember`, `leave`, the plugin's remove route and rejoining.
- **Playwright** on both phone profiles:
  - a parent assigns and clears a slot, and a seeded child sees the change with no controls;
  - today's marking, with `test.use({ timezoneId })` and `page.clock.setFixedTime` set to a Wednesday, and a second case where the same instant is a different day in another time zone;
  - Sunday is scrolled into view;
  - the schedule at 360 px has no horizontal overflow;
  - removing a child with slots empties them;
  - the Family link and `/family` redirects;
  - existing family and invitation e2e tests now start on `/family`.

  `tests/e2e/support/seed.ts` gains a helper that assigns slots directly, for tests whose subject is something else.

## Risks / Trade-offs

- [Members in different time zones see different days marked near midnight] → Accepted and stated in the proposal. Only the highlight differs; the schedule is the same.
- [The inline script runs only on full page loads] → The `useIsoWeekday` hook covers client navigations, as the Next.js guide describes. A unit test covers the hook, and an e2e test covers a full load.
- [A cascade delete is invisible in application code, so a future refactor might replace member deletion with a soft delete and silently keep slots] → Integration tests pin "removed member's slots are empty" through every removal path, so such a change fails the tests.
- [Two parents editing the same slot at once: the last write wins without warning] → Accepted for one family. Each parent sees the result after their own change refreshes the page.
- [`getSchedule` writes on the first read] → It is idempotent, guarded by a unique index, and runs once per family.
- [Moving the family screen to `/family` breaks existing e2e tests] → They are updated in the same task group that adds the page.

## Migration Plan

1. Migration `0002_chores` only adds two tables. No existing data changes, and chores are created lazily (decision 4).
2. Deploying runs the migration in the build, as today. No new environment variables are needed.
3. **Rollback:** Vercel's instant rollback. The old code ignores the new tables, and the family screen returns to `/`.
