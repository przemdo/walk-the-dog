# Spec Delta

## MODIFIED Requirements

### Requirement: Home page is served
The system SHALL serve a home page at the root URL that shows the application name, "Walk the Dog". Signed-out visitors SHALL see links to log in and to sign up. Signed-in users SHALL see their family screen as described in the `families` spec.

#### Scenario: Visitor opens the root URL
- **WHEN** a visitor requests `/`
- **THEN** the system responds with HTTP 200
- **AND** the page shows the heading "Walk the Dog"

#### Scenario: Signed-out visitor sees how to get in
- **WHEN** a signed-out visitor opens `/`
- **THEN** the page offers a "Log in" link and a "Sign up" link

#### Scenario: Signed-in user opens the root URL
- **WHEN** a signed-in user opens `/`
- **THEN** the page shows the heading "Walk the Dog" and a "Log out" control
- **AND** shows their family, or the form to create one if they have none
