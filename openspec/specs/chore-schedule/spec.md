# chore-schedule Specification

## Purpose

Lets a family keep one repeating weekly schedule per chore, starting with the dog walk, so every member can see who does it on each day and time of day, and parents can decide who that is.

## Requirements

### Requirement: Every family has a dog walk chore
The system SHALL give every family exactly one chore named "Dog walk", including families created before this capability existed. A chore SHALL belong to one family only. The dog walk SHALL be the only chore offered.

#### Scenario: New family gets the dog walk
- **WHEN** a user creates a family and opens the home page
- **THEN** the schedule shown is for the chore "Dog walk"

#### Scenario: Existing family gets the dog walk
- **WHEN** a member of a family that existed before the schedule was introduced opens the home page
- **THEN** they see the "Dog walk" schedule with every slot empty

### Requirement: A chore has a weekly schedule of 21 slots
The system SHALL keep one weekly schedule per chore with one slot for each day from Monday to Sunday and each time of day: morning, afternoon and evening. The schedule SHALL be a template that applies unchanged to every week.

#### Scenario: Slots of the schedule
- **WHEN** a member views the schedule
- **THEN** they see 7 days in the order Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday
- **AND** each day has the slots Morning, Afternoon and Evening, in that order

#### Scenario: Same assignment every week
- **WHEN** a parent assigns Sam to Tuesday evening and members view the schedule in a later week
- **THEN** Tuesday evening still shows Sam

### Requirement: A slot has at most one assigned member
The system SHALL let each slot hold either no one or exactly one current member of the chore's family, with the role parent or child. Assigning someone to a slot SHALL replace whoever held it. A member SHALL be able to hold any number of slots.

#### Scenario: Assign a child
- **WHEN** a parent assigns the child Sam to Monday morning
- **THEN** Monday morning shows Sam

#### Scenario: Reassign a slot
- **WHEN** Monday morning shows Sam and a parent assigns Alex to it
- **THEN** Monday morning shows only Alex

#### Scenario: Assign someone outside the family
- **WHEN** a request assigns a slot to a person who is not a member of the chore's family
- **THEN** the request is rejected and the slot doesn't change

### Requirement: Empty slots are shown as needing someone
The system SHALL show every slot without an assigned member as needing someone, so that it stands out from assigned slots.

#### Scenario: Empty slot
- **WHEN** a member views the schedule and Friday afternoon has no one assigned
- **THEN** Friday afternoon reads "Needs someone" and is styled differently from assigned slots

### Requirement: Members can view their own family's schedule only
The system SHALL show the schedule, with the name of the member assigned to each slot, to every member of the family, parent or child, and SHALL NOT return any family's schedule to people who aren't its members.

#### Scenario: Parent views the schedule
- **WHEN** a parent opens the home page
- **THEN** they see the whole week with every assigned member's name and every empty slot

#### Scenario: Child views the schedule
- **WHEN** a child opens the home page
- **THEN** they see the whole week with every assigned member's name and every empty slot

#### Scenario: Non-member asks for a schedule
- **WHEN** a signed-in user requests the schedule of a family they don't belong to
- **THEN** the request is rejected and no schedule data is returned

#### Scenario: Request without a session
- **WHEN** a client without a session requests a schedule or sends a change to one
- **THEN** the request is rejected as unauthenticated and no data changes

### Requirement: Only parents can change the schedule
The system SHALL allow only parents to assign, change or clear a slot of their own family's schedule. The server SHALL check the role on every such request, whatever page or endpoint it comes through.

#### Scenario: Parent assigns a slot
- **WHEN** a parent chooses a member for Wednesday morning
- **THEN** Wednesday morning shows that member for everyone in the family

#### Scenario: Parent clears a slot
- **WHEN** Wednesday morning shows Sam and a parent clears it
- **THEN** Wednesday morning reads "Needs someone"

#### Scenario: Child attempts to change a slot
- **WHEN** a child sends a request to assign, change or clear any slot, bypassing the UI
- **THEN** the request is rejected as forbidden
- **AND** the schedule doesn't change

#### Scenario: Parent of another family
- **WHEN** a parent sends a request to change a slot of a family they don't belong to
- **THEN** the request is rejected and no schedule changes

### Requirement: The schedule shows editing controls to parents only
The system SHALL give parents a control on each slot to choose a member or clear the slot, and SHALL show children the schedule without any controls for changing it.

#### Scenario: Parent sees slot controls
- **WHEN** a parent views the schedule
- **THEN** every slot offers a choice of each current family member and of "Needs someone"

#### Scenario: Child sees no slot controls
- **WHEN** a child views the schedule
- **THEN** no slot offers any control for changing it

### Requirement: Slots of a member who leaves the family become empty
The system SHALL clear every slot assigned to a member at the moment they are removed from the family or leave it. Joining the family again SHALL NOT restore their former slots.

#### Scenario: Parent removes a child with slots
- **WHEN** the child Sam holds Monday morning and Thursday evening and a parent removes Sam from the family
- **THEN** Monday morning and Thursday evening read "Needs someone"

#### Scenario: Child leaves with slots
- **WHEN** a child who holds Saturday morning leaves the family
- **THEN** Saturday morning reads "Needs someone"

#### Scenario: Parent leaves with slots
- **WHEN** one of two parents holds Sunday evening and leaves the family
- **THEN** Sunday evening reads "Needs someone"

#### Scenario: Former member joins again
- **WHEN** a removed member accepts a new invitation to the same family
- **THEN** none of the slots they held before are assigned to them

### Requirement: Today is marked on the schedule
The system SHALL mark the day of the week that it currently is on the viewer's device, in the device's time zone, so it stands out from the other days. The mark SHALL move to the next day when the date changes on the device while the schedule is open.

#### Scenario: Viewing on a Wednesday
- **WHEN** a member opens the schedule on a device where it is Wednesday
- **THEN** Wednesday is labelled "Today" and highlighted, and no other day is

#### Scenario: Devices in different time zones
- **WHEN** it is Sunday 23:30 on one member's device and Monday 00:30 on another's
- **THEN** the first sees Sunday marked as today and the second sees Monday

#### Scenario: Date changes while the schedule is open
- **WHEN** a member has the schedule open on Monday and returns to it after midnight
- **THEN** Tuesday is marked as today instead of Monday

### Requirement: The schedule is readable on a phone
The system SHALL show the whole weekly schedule on a 360 CSS pixel wide viewport without horizontal scrolling, with each day's three slots and their assigned names readable without zooming.

#### Scenario: Schedule on a small phone
- **WHEN** a member views the schedule on a 360 px wide viewport
- **THEN** the page content is no wider than the viewport
- **AND** every day shows its morning, afternoon and evening slot with the assigned name or "Needs someone"
