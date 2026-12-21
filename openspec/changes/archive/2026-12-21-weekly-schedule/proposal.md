# Proposal

## Why

Families can now sign in with parent and child roles, but there is nothing to share yet: nobody can see who walks the dog when. This change adds the family's weekly dog-walk schedule, which is the reason the app exists, and makes it the first thing a member sees after logging in.

## What Changes

- **Chores as records:** each family gets a chore record, "Dog walk". It is the only chore for now, but the schedule hangs off a chore, so more chores can be added later without reshaping the data.
- **One repeating weekly schedule per chore:** a template of 7 days (Monday to Sunday) by 3 times of day (morning, afternoon, evening), 21 slots in all. The same template applies to every week. There are no per-week changes.
- **Assignments:** each slot has no one or exactly one family member, parent or child. Empty slots are shown as needing someone.
- **Who may change it:** parents assign, change and clear any slot. Children only view. The server checks the role on every change, using the existing family permission check.
- **Schedule as the home screen:** a signed-in member opens `/` and sees the schedule, phone-first, with today's day clearly marked. The family screen (members, invitations, remove, leave) moves to its own page, `/family`, linked from the schedule.
- **Removed or leaving members:** when someone is removed from the family or leaves it, every slot assigned to them becomes empty at once. Inviting them back does not restore their slots.

Decisions settled in this proposal:
- **What happens to a removed member's slots:** they become empty. The same applies when a member leaves.
- **When the week starts:** on Monday. Days are always listed Monday to Sunday.
- **How "today" is decided:** by the viewer's device, in its own time zone. "Today" only highlights a day on screen and changes no data, so it needs no family-wide time zone or setting. Two members in different time zones near midnight may see different days marked; that is accepted.

**Out of scope:**
- Changes for a single week (swaps, skips, holidays), and any calendar of dated walks.
- Marking a walk as done, history and statistics.
- Reminders and notifications (email, push).
- Adding, renaming or removing chores in the UI, and any chore other than the dog walk.
- More than one person per slot, custom times of day, or exact times.
- A family time zone setting.
- Children changing anything on the schedule, including swapping their own slots.
- Live updates while the page is open. Changes appear on the next load or after one's own change.

## Capabilities

### New Capabilities
- `chore-schedule`: chores as family records, the repeating weekly template of 21 slots per chore, viewing it with today marked, assigning and clearing slots by role, and emptying the slots of members who are removed or leave.

### Modified Capabilities
- `app-shell`: the home page requirement changes. A signed-in member sees the schedule at `/` instead of the family screen.
- `families`: the family screen moves from the home page to `/family`, reached from the schedule. Viewing scenarios name the new page.
- `family-invitations`: parents see and manage pending invitations on `/family` instead of the home page, and someone who joins by signing up lands on the schedule.

## Impact

- **Database:** new tables for chores and for slot assignments, added through a Drizzle migration. Assignments reference family members, so deleting a membership deletes its assignments. Existing families get their "Dog walk" chore the first time the schedule is read.
- **Server modules:** new `src/server/schedule.ts`. `src/server/permissions.ts` gains the `viewSchedule` and `editSchedule` actions, decided by the existing `can()`.
- **Routes and UI:** `/` renders the schedule for members. A new `/family` page holds the existing family screen. A new Server Action assigns or clears a slot.
- **Dependencies:** none new.
- **Existing tests:** end-to-end tests that look for the family screen on `/` move to `/family`.
- **Hosting:** no new services or environment variables.
