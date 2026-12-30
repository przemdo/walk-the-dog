# Spec Delta

## ADDED Requirements

### Requirement: Home page links to the profile page
The system SHALL show every signed-in user, whether or not they have a family, a "Profile" link on the home page that opens the profile page described in the `accounts` spec. Signed-out visitors SHALL NOT see it.

#### Scenario: Parent or child opens the home page
- **WHEN** a signed-in parent or child of a family opens `/`
- **THEN** the page shows a "Profile" link to `/profile` as well as their family's schedule

#### Scenario: Signed-in user without a family opens the home page
- **WHEN** a signed-in user who belongs to no family opens `/`
- **THEN** the page shows a "Profile" link to `/profile` as well as the form to create a family

#### Scenario: Signed-out visitor opens the home page
- **WHEN** a signed-out visitor opens `/`
- **THEN** the page shows no "Profile" link

### Requirement: Home page shows the family's name
The system SHALL show every member, parent or child, the name of their family above the schedule on the home page.

#### Scenario: Parent or child opens the home page
- **WHEN** a signed-in parent or child of the family "The Smiths" opens `/`
- **THEN** the page shows "The Smiths" above the schedule

#### Scenario: Family is renamed
- **WHEN** a parent renames the family and goes back to the home page
- **THEN** the home page shows the new name
