# Spec Delta

## MODIFIED Requirements

### Requirement: New user joins by signing up through the invitation
The system SHALL let a visitor without an account sign up from a valid invitation using the invited email address, which they cannot change there, and SHALL add them to the family with the invitation's role as part of signing up.

#### Scenario: Sign up through an invitation
- **WHEN** a visitor opens a valid invitation for "sam@example.com" with the role child and signs up with a name and password
- **THEN** an account for "sam@example.com" is created and signed in
- **AND** they are a member of the family with the role child and see the family's schedule on the home page
- **AND** the invitation is no longer pending

### Requirement: Parents see and manage pending invitations
The system SHALL show parents their family's invitations that have not been accepted or cancelled, with the email address, role and whether each has expired. Children SHALL NOT see invitations.

#### Scenario: Parent sees pending invitations
- **WHEN** a parent opens the family page and the family has a pending and an expired invitation
- **THEN** both are listed with email address and role, and the expired one is marked "Expired"

#### Scenario: Child doesn't see invitations
- **WHEN** a child opens the family page or requests the family's invitations directly
- **THEN** no invitation is shown or returned
