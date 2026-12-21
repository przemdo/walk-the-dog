## ADDED Requirements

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
