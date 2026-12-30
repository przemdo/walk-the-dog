# Spec Delta

## ADDED Requirements

### Requirement: Signed-in user has a profile page
The system SHALL show every signed-in user, whatever their role and whether or not they have a family, a page at `/profile` with their own name and email address, and a way back to the home page. A signed-out visitor who opens `/profile` SHALL be sent to the home page.

#### Scenario: Parent opens their profile
- **WHEN** a parent opens `/profile`
- **THEN** they see their own name and email address, and can change their name and password

#### Scenario: Child opens their profile
- **WHEN** a child opens `/profile`
- **THEN** they see their own name and email address, and can change their name and password

#### Scenario: User without a family opens their profile
- **WHEN** a signed-in user who belongs to no family opens `/profile`
- **THEN** they see their own name and email address, and can change their name and password

#### Scenario: Signed-out visitor opens the profile page
- **WHEN** a signed-out visitor opens `/profile`
- **THEN** they are sent to the home page and see the "Log in" and "Sign up" links

### Requirement: Email address cannot be changed
The system SHALL show the email address on the profile page as read-only, and SHALL reject any request to change it, whatever page or endpoint it comes through.

#### Scenario: Email shown on the profile page
- **WHEN** a user opens their profile
- **THEN** their email address is visible and cannot be edited

#### Scenario: Request to change the email bypassing the UI
- **WHEN** a signed-in user sends a request to change their email address, alone or together with a new name
- **THEN** the request is rejected
- **AND** neither the email address nor the name changes

### Requirement: User can change their name
The system SHALL let a signed-in user, parent or child, change their own name to one of 1 to 100 characters, ignoring spaces at either end. The server SHALL enforce these limits. The new name SHALL appear wherever the app shows that user.

#### Scenario: Child changes their name
- **GIVEN** a child assigned to a slot of the schedule
- **WHEN** the child changes their name to "Sam" on the profile page
- **THEN** the page confirms that the name was saved
- **AND** the family page and the schedule show "Sam" to every member

#### Scenario: Parent changes their name
- **WHEN** a parent changes their name to "Pat" on the profile page
- **THEN** the page confirms that the name was saved
- **AND** the family page shows "Pat"

#### Scenario: Empty or too long name
- **WHEN** a user submits a name that is empty, only spaces or longer than 100 characters, through the form or bypassing it
- **THEN** the name is not changed
- **AND** the form says what is wrong

#### Scenario: Name change without a session
- **WHEN** a client without a session sends a request to change a name
- **THEN** the request is rejected as unauthenticated and nothing changes

### Requirement: User can change their password
The system SHALL let a signed-in user, parent or child, change their own password by submitting their current password and a new one of 8 to 128 characters. The form SHALL ask for the new password twice. A wrong current password SHALL be rejected with a message that says so.

#### Scenario: Password changed
- **WHEN** a user submits their correct current password and a valid new one
- **THEN** the page confirms that the password was changed
- **AND** the new password works for logging in and the old one no longer does

#### Scenario: Wrong current password
- **WHEN** a user submits a wrong current password and a valid new one
- **THEN** the password is not changed
- **AND** the form says the current password is incorrect

#### Scenario: Missing current password or invalid new password
- **WHEN** a user leaves the current password empty, or submits a new password of 7 characters
- **THEN** the password is not changed
- **AND** the form marks the field that needs correcting

#### Scenario: New password repeated differently
- **WHEN** a user enters a valid new password but repeats it differently, or doesn't repeat it
- **THEN** the password is not changed
- **AND** the form says the new passwords don't match

#### Scenario: Password change without a session
- **WHEN** a client without a session sends a request to change a password
- **THEN** the request is rejected as unauthenticated and nothing changes

### Requirement: Changing the password signs out other devices
When a user changes their password on the profile page, the system SHALL end all their other sessions and SHALL keep them signed in on the device they used.

#### Scenario: Signed in on two devices
- **GIVEN** a user signed in on two devices
- **WHEN** they change their password on one of them
- **THEN** they are still signed in on that device after a reload
- **AND** the other device's next request is treated as signed out

## MODIFIED Requirements

### Requirement: Sign-in and reset attempts are rate-limited
The system SHALL limit how often the same client can attempt to log in, sign up, request a password reset or change a password in a short period, and SHALL reject attempts over the limit with a message to try again later.

#### Scenario: Too many log-in attempts
- **WHEN** a client makes more log-in attempts within 10 seconds than the limit allows
- **THEN** further attempts in that window are rejected without checking the password
- **AND** the client is told to try again later

#### Scenario: Too many password-change attempts
- **WHEN** a client makes more password-change attempts within 10 seconds than the limit allows
- **THEN** further attempts in that window are rejected without checking the current password
- **AND** the client is told to try again later
