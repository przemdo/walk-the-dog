# app-shell Specification

## Purpose

Provides the installable, mobile-first frame every Walk the Dog screen lives in, plus a health check that shows whether the deployed app can reach its database.

## Requirements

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

### Requirement: Layout is usable on phones
The system SHALL render every page without horizontal scrolling on viewports 360 CSS pixels wide and larger, and SHALL declare a responsive viewport.

#### Scenario: Page on a small phone
- **WHEN** the home page is displayed on a 360 px wide viewport
- **THEN** the page content is no wider than the viewport

#### Scenario: Page on a desktop browser
- **WHEN** the home page is displayed on a 1280 px wide viewport
- **THEN** the content is shown in a centered column and stays readable

### Requirement: App can be installed to the home screen
The system SHALL publish a web app manifest that names the app "Walk the Dog", sets the start URL to `/`, uses standalone display mode and provides icons of at least 192 px and 512 px.

#### Scenario: Browser reads the manifest
- **WHEN** a browser requests the manifest linked from the home page
- **THEN** the system responds with a valid manifest containing the name "Walk the Dog", start URL `/`, display `standalone` and icons sized 192x192 and 512x512

### Requirement: Health check reports database status
The system SHALL expose `GET /api/health`, which reports whether the application can reach its database, without requiring authentication and without revealing connection details.

#### Scenario: Database reachable
- **WHEN** a client requests `GET /api/health` and the database answers a test query
- **THEN** the system responds with HTTP 200 and a JSON body `{"status":"ok","database":"ok"}`

#### Scenario: Database unreachable
- **WHEN** a client requests `GET /api/health` and the database cannot be reached
- **THEN** the system responds with HTTP 503 and a JSON body `{"status":"error","database":"unreachable"}`
- **AND** the response contains no connection strings, hostnames or stack traces

### Requirement: Unknown pages show a not-found page
The system SHALL respond to unknown URLs with HTTP 404 and a page in the app's layout that links back to the home page.

#### Scenario: Visitor opens a missing page
- **WHEN** a visitor requests a URL that does not exist
- **THEN** the system responds with HTTP 404
- **AND** the page offers a link to `/`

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
