# accounts Specification

## Purpose

Lets people create an account with email and password, sign in and out, and recover a forgotten password, so the app knows who is acting and can apply family roles.

## Requirements

### Requirement: Visitor can sign up with email and password
The system SHALL let a signed-out visitor create an account with a name, an email address and a password of 8 to 128 characters, and SHALL sign them in on success. Email addresses SHALL be treated case-insensitively.

#### Scenario: Successful sign-up
- **WHEN** a visitor submits the sign-up form with the name "Alex", a new email address and an 8-character password
- **THEN** an account is created
- **AND** the visitor is signed in and taken to the home page

#### Scenario: Email already registered
- **WHEN** a visitor signs up with an email address that already has an account, in any letter case
- **THEN** no account is created
- **AND** the form says an account with this email already exists and offers a link to log in

#### Scenario: Password too short
- **WHEN** a visitor signs up with a 7-character password
- **THEN** no account is created
- **AND** the form says the password must be at least 8 characters

#### Scenario: Missing name or invalid email
- **WHEN** a visitor submits the sign-up form with an empty name or a malformed email address
- **THEN** no account is created
- **AND** the form marks the field that needs correcting

### Requirement: User can log in
The system SHALL sign a user in when they submit the email and password of their account. A wrong email or password SHALL produce one message that doesn't reveal which of the two was wrong.

#### Scenario: Correct credentials
- **WHEN** a user submits their email and correct password on the log-in page
- **THEN** they are signed in and taken to the home page

#### Scenario: Wrong password
- **WHEN** a user submits a registered email with a wrong password
- **THEN** they are not signed in
- **AND** the page shows "Email or password is incorrect"

#### Scenario: Unknown email
- **WHEN** someone submits an email address that has no account
- **THEN** they are not signed in
- **AND** the page shows the same "Email or password is incorrect" message

### Requirement: Session persists until log-out
The system SHALL keep a user signed in across page reloads and browser restarts until they log out or their session expires after 7 days without use.

#### Scenario: Reload while signed in
- **WHEN** a signed-in user reloads the page
- **THEN** they are still signed in

#### Scenario: Session unused for longer than 7 days
- **WHEN** a user returns more than 7 days after their session was last used
- **THEN** they are signed out and must log in again

### Requirement: User can log out
The system SHALL let a signed-in user log out, which ends their session on that device.

#### Scenario: Log out
- **WHEN** a signed-in user chooses "Log out"
- **THEN** their session ends and they see the signed-out home page
- **AND** reloading the page does not sign them back in

### Requirement: Signed-out requests cannot read or change protected data
The system SHALL reject any request that reads or changes family data without a valid session, whatever page or endpoint it comes through, and SHALL change nothing.

#### Scenario: Direct request without a session
- **WHEN** a client without a session sends a request that would change family data, bypassing the UI
- **THEN** the request is rejected as unauthenticated
- **AND** no data changes

### Requirement: User can reset a forgotten password
The system SHALL let someone request a password-reset email by entering an email address. The email SHALL contain a single-use link that is valid for 1 hour and lets them choose a new password. The response SHALL be the same whether or not the address has an account.

#### Scenario: Reset requested for a registered email
- **WHEN** someone requests a reset for an email address that has an account
- **THEN** a reset email with a link is sent to that address
- **AND** the page says that if an account exists, an email has been sent

#### Scenario: Reset requested for an unknown email
- **WHEN** someone requests a reset for an email address that has no account
- **THEN** no email is sent
- **AND** the page shows the same message as for a registered email

#### Scenario: New password set through the link
- **WHEN** the user opens the reset link within 1 hour and submits a valid new password
- **THEN** the new password works for logging in and the old one no longer does
- **AND** every existing session of that user is ended

#### Scenario: Expired or used link
- **WHEN** someone opens a reset link that is older than 1 hour or has already been used
- **THEN** the password is not changed
- **AND** the page says the link is no longer valid and offers to send a new one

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

### Requirement: Account actions work at every address of a preview deployment
On a preview deployment, the system SHALL accept sign-up, log-in, log-out and password-reset requests from either of the preview's own addresses, its branch URL and its unique deployment URL, and SHALL reject them from any other origin. Links in emails sent from a preview SHALL point to the branch URL. Parents and children sign in the same way, and no family permission changes.

#### Scenario: Log in at the deployment URL of a preview
- **GIVEN** a preview deployment and a registered user
- **WHEN** the user opens the preview at its unique deployment URL and logs in with their email and correct password
- **THEN** they are signed in and taken to the home page

#### Scenario: Log in at the branch URL of a preview
- **GIVEN** a preview deployment and a registered user
- **WHEN** the user opens the preview at its branch URL and logs in with their email and correct password
- **THEN** they are signed in and taken to the home page

#### Scenario: Request from another origin on a preview
- **GIVEN** a preview deployment
- **WHEN** a log-in request reaches it from an origin that is neither its branch URL nor its deployment URL
- **THEN** the request is rejected and nobody is signed in

#### Scenario: Reset email sent from the deployment URL
- **GIVEN** a preview deployment
- **WHEN** someone requests a password reset at the preview's deployment URL for a registered email address
- **THEN** the link in the reset email points to the preview's branch URL

### Requirement: Production and local runs accept account requests only from the app's own URL
In production and in local development, the system SHALL accept sign-up, log-in, log-out and password-reset requests only from the app's own public URL.

#### Scenario: Production does not trust its deployment URL
- **GIVEN** the production deployment
- **WHEN** a log-in request reaches it from the production deployment's own unique deployment URL
- **THEN** the request is rejected and nobody is signed in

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
