# family-invitations Specification

## Purpose

Lets parents bring people into their family by email with a chosen role, and lets the invited person join through the emailed link, whether or not they already have an account.

## Requirements

### Requirement: Parent can invite by email with a role
The system SHALL let a parent invite an email address to their family with the role parent or child. The invitation SHALL be valid for 7 days. The server SHALL reject the invitation if the address already belongs to a member of the family or already has a pending invitation to it.

#### Scenario: Parent invites a child
- **WHEN** a parent invites "sam@example.com" with the role child
- **THEN** a pending invitation for that address and role is created, valid for 7 days
- **AND** an invitation email is sent to "sam@example.com"

#### Scenario: Child cannot invite
- **WHEN** a child sends a request to invite an email address, bypassing the UI
- **THEN** the request is rejected as forbidden
- **AND** no invitation is created and no email is sent

#### Scenario: Address is already a member
- **WHEN** a parent invites the email address of a current member of their family
- **THEN** no invitation is created and the form says this person is already in the family

#### Scenario: Address already has a pending invitation
- **WHEN** a parent invites an address that already has a pending invitation to the family
- **THEN** no new invitation is created and the form suggests resending the existing one

### Requirement: Invitation email contains a link to join
The system SHALL send an invitation email that names the family, the inviting parent and the role, and contains a link to the app that opens the invitation. The link SHALL contain an unguessable identifier.

#### Scenario: Email content
- **WHEN** an invitation is created or resent
- **THEN** the email sent to the invited address contains the family name, the inviter's name, the role and a link to the invitation page

### Requirement: Invitation page shows the invitation
The system SHALL show the invitation's family name, inviter and role on the page the link opens, without requiring the visitor to be signed in, and SHALL say plainly when the invitation has expired, been cancelled or already been used.

#### Scenario: Valid invitation opened while signed out
- **WHEN** a signed-out visitor opens a valid invitation link
- **THEN** the page shows the family name, the inviter and the role
- **AND** offers to sign up, or to log in if they already have an account

#### Scenario: Expired invitation
- **WHEN** someone opens an invitation link more than 7 days after it was sent or last resent
- **THEN** the page says the invitation has expired and to ask a parent to resend it
- **AND** offers no way to join

#### Scenario: Cancelled or used invitation
- **WHEN** someone opens a link to an invitation that was cancelled or already accepted
- **THEN** the page says the invitation is no longer valid and offers no way to join

### Requirement: New user joins by signing up through the invitation
The system SHALL let a visitor without an account sign up from a valid invitation using the invited email address, which they cannot change there, and SHALL add them to the family with the invitation's role as part of signing up.

#### Scenario: Sign up through an invitation
- **WHEN** a visitor opens a valid invitation for "sam@example.com" with the role child and signs up with a name and password
- **THEN** an account for "sam@example.com" is created and signed in
- **AND** they are a member of the family with the role child and see the family's schedule on the home page
- **AND** the invitation is no longer pending

### Requirement: Existing user joins by accepting the invitation
The system SHALL let a signed-in user whose email matches a valid invitation accept it, adding them to the family with the invitation's role. A user with an account who is signed out SHALL be able to log in from the invitation page and return to it.

#### Scenario: Signed-in user accepts
- **WHEN** a signed-in user without a family opens a valid invitation for their email address with the role parent and chooses "Join"
- **THEN** they become a member of the family with the role parent
- **AND** the invitation is no longer pending

#### Scenario: Log in from the invitation page
- **WHEN** a signed-out user with an account opens a valid invitation for their email and logs in from the invitation page
- **THEN** they return to the invitation page and can choose "Join"

#### Scenario: Invitation for a different email
- **WHEN** a signed-in user opens a valid invitation addressed to a different email address
- **THEN** the page says the invitation is for another email address and offers to log out
- **AND** a request to accept it on their behalf is rejected

#### Scenario: User already in a family
- **WHEN** a signed-in user who already belongs to a family tries to accept an invitation to another family
- **THEN** the request is refused with a message that they must leave their current family first
- **AND** their membership doesn't change

### Requirement: Parents see and manage pending invitations
The system SHALL show parents their family's invitations that have not been accepted or cancelled, with the email address, role and whether each has expired. Children SHALL NOT see invitations.

#### Scenario: Parent sees pending invitations
- **WHEN** a parent opens the family page and the family has a pending and an expired invitation
- **THEN** both are listed with email address and role, and the expired one is marked "Expired"

#### Scenario: Child doesn't see invitations
- **WHEN** a child opens the family page or requests the family's invitations directly
- **THEN** no invitation is shown or returned

### Requirement: Parent can resend an invitation
The system SHALL let a parent resend a pending or expired invitation. Resending SHALL send the email again with a working link and make the invitation valid for 7 days from the resend.

#### Scenario: Parent resends an expired invitation
- **WHEN** a parent resends an invitation that expired yesterday
- **THEN** a new invitation email is sent to the address
- **AND** the link in it works for 7 days from now

#### Scenario: Child cannot resend
- **WHEN** a child sends a request to resend an invitation
- **THEN** the request is rejected as forbidden and no email is sent

### Requirement: Parent can cancel an invitation
The system SHALL let a parent cancel a pending or expired invitation, after which its link no longer lets anyone join.

#### Scenario: Parent cancels an invitation
- **WHEN** a parent cancels the invitation for "sam@example.com"
- **THEN** it disappears from the list
- **AND** opening its link shows that the invitation is no longer valid

#### Scenario: Child cannot cancel
- **WHEN** a child sends a request to cancel an invitation
- **THEN** the request is rejected as forbidden and the invitation stays pending
