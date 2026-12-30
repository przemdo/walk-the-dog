# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
