## MODIFIED Requirements

### Requirement: Home page is served
The system SHALL serve a home page at the root URL that shows the application name, "Walk the Dog". Signed-out visitors SHALL see links to log in and to sign up, the latter with a visible outline. Signed-in members of a family SHALL see their family's schedule as described in the `chore-schedule` spec, with a link to the family page described in the `families` spec. Signed-in users without a family SHALL see the form to create one.

#### Scenario: Visitor opens the root URL
- **WHEN** a visitor requests `/`
- **THEN** the system responds with HTTP 200
- **AND** the page shows the heading "Walk the Dog"

#### Scenario: Signed-out visitor sees how to get in
- **WHEN** a signed-out visitor opens `/`
- **THEN** the page offers a "Log in" link and a "Sign up" link

#### Scenario: Signed-out visitor sees the Sign up link's outline
- **WHEN** a signed-out visitor opens `/`
- **THEN** the "Sign up" link has a border whose colour is not transparent

#### Scenario: Signed-in user opens the root URL
- **WHEN** a signed-in member of a family opens `/`
- **THEN** the page shows the heading "Walk the Dog" and a "Log out" control
- **AND** shows their family's schedule and a "Family" link to `/family`

#### Scenario: Signed-in user without a family opens the root URL
- **WHEN** a signed-in user who belongs to no family opens `/`
- **THEN** the page shows the heading "Walk the Dog" and a "Log out" control
- **AND** shows the form to create a family
