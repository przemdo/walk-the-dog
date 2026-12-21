# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
