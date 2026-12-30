# families Specification

## Purpose

Groups users into a family with parent and child roles, decides what each role may do with the family's data, and shows members their family.

## Requirements

### Requirement: Signed-in user without a family can create one
The system SHALL let a signed-in user who belongs to no family create one by giving it a name of 1 to 50 characters. The creator SHALL become the family's first member, with the role parent.

#### Scenario: Create a family
- **WHEN** a signed-in user without a family submits the name "The Smiths"
- **THEN** a family named "The Smiths" is created
- **AND** the user is its only member, with the role parent
- **AND** the home page shows the family's schedule

#### Scenario: Empty or too long name
- **WHEN** a signed-in user without a family submits an empty name or one longer than 50 characters
- **THEN** no family is created and the form says what is wrong

### Requirement: A user belongs to at most one family
The system SHALL NOT let a user belong to more than one family at a time. This SHALL hold for creating a family and for joining one through an invitation.

#### Scenario: Member tries to create a second family
- **WHEN** a user who already belongs to a family sends a request to create another, bypassing the UI
- **THEN** the request is rejected and no family is created

### Requirement: Members have the role parent or child
The system SHALL give every family member exactly one role, `parent` or `child`. A family SHALL always have at least one parent.

#### Scenario: Roles shown with members
- **WHEN** a member views their family
- **THEN** every member is listed with the role "Parent" or "Child"

### Requirement: Only parents can change family data
The system SHALL allow only members with the role parent to change their family's data: renaming the family, inviting, resending and cancelling invitations, and removing members. The server SHALL check the role on every such request, whatever page or endpoint it comes through.

#### Scenario: Parent changes family data
- **WHEN** a parent removes a member of their own family
- **THEN** the change is made

#### Scenario: Child attempts to change family data
- **WHEN** a child sends a request to rename the family, invite someone, cancel or resend an invitation, or remove a member, bypassing the UI
- **THEN** the request is rejected as forbidden
- **AND** no data changes

#### Scenario: Parent of another family
- **WHEN** a parent sends a request to change data of a family they don't belong to
- **THEN** the request is rejected and no data changes

### Requirement: Members can view their own family only
The system SHALL let every member, parent or child, view their family's name and its members with their roles, and SHALL NOT show any family's data to people who aren't its members.

#### Scenario: Parent views the family
- **WHEN** a parent opens the family page
- **THEN** they see the family name and every member's name and role
- **AND** they see the controls to invite people and remove members

#### Scenario: Child views the family
- **WHEN** a child opens the family page
- **THEN** they see the family name and every member's name and role
- **AND** they see no controls for inviting, managing invitations or removing members

#### Scenario: Non-member asks for a family's data
- **WHEN** a signed-in user requests the members of a family they don't belong to
- **THEN** the request is rejected and no family data is returned

### Requirement: Signed-in user without a family is offered to create one
The system SHALL show a signed-in user who belongs to no family a form to create a family on the home page, and nothing else about families.

#### Scenario: Home page without a family
- **WHEN** a signed-in user without a family opens the home page
- **THEN** they see a form to create a family
- **AND** a note that they can instead join a family through an invitation email

### Requirement: Parent can remove other members
The system SHALL let a parent remove any other member of their family after confirming. A removed user SHALL lose access to the family's data immediately but keep their account.

#### Scenario: Parent removes a child
- **WHEN** a parent removes a child and confirms
- **THEN** the child is no longer listed as a member
- **AND** the child's next request for the family's data is rejected and they see the home page for a user without a family

#### Scenario: Parent removes another parent
- **WHEN** a family has two parents and one removes the other
- **THEN** the removed parent is no longer a member

#### Scenario: Child cannot remove members
- **WHEN** a child sends a request to remove any member
- **THEN** the request is rejected as forbidden and the member stays

### Requirement: Members can leave their family
The system SHALL let any member leave their family after confirming. After leaving, the user SHALL have no family and can create or join one.

#### Scenario: Parent leaves while another parent remains
- **WHEN** one of two parents leaves the family
- **THEN** they are no longer a member and see the home page for a user without a family

#### Scenario: Child leaves
- **WHEN** a child leaves the family
- **THEN** they are no longer a member and see the home page for a user without a family

### Requirement: The last parent cannot leave or be removed
The system SHALL refuse to let a family's only parent leave, and SHALL refuse any request that would remove it, so that every family keeps at least one parent.

#### Scenario: Only parent tries to leave
- **WHEN** the only parent of a family tries to leave
- **THEN** the request is refused with a message that a family needs at least one parent
- **AND** they remain a parent of the family

#### Scenario: Request to remove the only parent
- **WHEN** a request to remove a family's only parent reaches the server
- **THEN** it is refused and the parent remains a member

### Requirement: The family screen has its own page
The system SHALL show the family screen (family name, members with roles, and the controls the viewer's role allows) at `/family`, reached through a "Family" link from the schedule, with a way back to the schedule. A signed-out visitor or a user without a family who opens `/family` SHALL be sent to the home page.

#### Scenario: Member opens the family page from the schedule
- **WHEN** a member chooses "Family" on the schedule
- **THEN** `/family` opens and shows the family name and its members with their roles
- **AND** offers a link back to the schedule

#### Scenario: User without a family opens the family page
- **WHEN** a signed-in user who belongs to no family opens `/family`
- **THEN** they are sent to the home page and see the form to create a family

#### Scenario: Signed-out visitor opens the family page
- **WHEN** a signed-out visitor opens `/family`
- **THEN** they are sent to the home page and see the "Log in" and "Sign up" links

### Requirement: Parent can rename the family
The system SHALL let a parent change their family's name to one of 1 to 50 characters, ignoring spaces at either end. The server SHALL enforce these limits. Every member SHALL see the new name, and so SHALL anyone who opens a pending invitation to the family.

#### Scenario: Parent renames the family
- **WHEN** a parent changes the family name to "The Joneses" on the family page
- **THEN** the family page shows "The Joneses" to every member
- **AND** a pending invitation, when opened, names the family "The Joneses"

#### Scenario: Child views the family name
- **WHEN** a child opens the family page
- **THEN** they see the family name and no control to change it

#### Scenario: Child attempts to rename the family
- **WHEN** a child sends a request to rename their family, bypassing the UI
- **THEN** the request is rejected as forbidden and the name stays

#### Scenario: Empty or too long family name
- **WHEN** a parent submits a family name that is empty, only spaces or longer than 50 characters, through the form or bypassing it
- **THEN** the name is not changed
- **AND** the form says what is wrong
