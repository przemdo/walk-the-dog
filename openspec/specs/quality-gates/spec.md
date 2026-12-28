# quality-gates Specification

## Purpose

Defines the automated checks that every change to Walk the Dog must pass before it is merged, so that the code stays covered by unit and end-to-end tests as the app grows.

## Requirements

### Requirement: Pull requests and main are checked
The project SHALL run the full set of quality checks automatically, exactly once, for every update to a pull request and for every push to `main`, and SHALL report the result on the commit. Checks SHALL also be startable by hand for any branch.

#### Scenario: Developer pushes to a branch with an open pull request
- **WHEN** a commit is pushed to a branch that has an open pull request
- **THEN** linting, type checking, unit/integration tests with coverage and end-to-end tests all run once, against the pull request merged into `main`
- **AND** the pull request shows a single pass or fail status for each check

#### Scenario: Pull request is merged
- **WHEN** a commit lands on `main`
- **THEN** the full set of checks runs on `main`
- **AND** the commit shows a single pass or fail status

#### Scenario: Developer pushes a branch
- **WHEN** a commit is pushed to a branch other than `main` that has no open pull request
- **THEN** no checks start automatically
- **AND** the developer can start the full set of checks on that branch by hand

### Requirement: Lint and type errors fail the checks
The checks SHALL fail when the code contains lint errors or type errors.

#### Scenario: Code has a type error
- **WHEN** a pushed commit contains a type error
- **THEN** the checks report failure and name the file with the error

#### Scenario: Code has a lint error
- **WHEN** a pushed commit contains a lint error
- **THEN** the checks report failure

### Requirement: Minimum test coverage is enforced
The checks SHALL fail when unit and integration tests cover less than 80% of lines, statements, functions or branches of the application source. Generated code, configuration, test files and route entry files (pages and layouts, which end-to-end tests cover) are excluded.

#### Scenario: Coverage below the minimum
- **WHEN** a commit lowers any of line, statement, function or branch coverage below 80%
- **THEN** the checks report failure and show the coverage summary

#### Scenario: Coverage at or above the minimum
- **WHEN** every coverage metric is 80% or higher and all tests pass
- **THEN** the coverage check passes

### Requirement: Integration tests use a real database
Tests that touch the database SHALL run against a real, isolated PostgreSQL instance with the current migrations applied, never against the production database.

#### Scenario: Integration tests run in CI
- **WHEN** the checks run
- **THEN** database tests run against a freshly migrated, disposable database

### Requirement: End-to-end tests run on mobile profiles
End-to-end tests SHALL run against a production build of the app on at least one iOS phone profile and one Android phone profile, and any failure SHALL fail the checks.

#### Scenario: End-to-end test fails on one profile
- **WHEN** an end-to-end test passes on the Android profile but fails on the iOS profile
- **THEN** the checks report failure
- **AND** a trace or screenshot of the failure is kept as a downloadable artifact

### Requirement: Checks can be run locally
Developers SHALL be able to run every check locally with one documented command per check, using only Node.js and Docker.

#### Scenario: Developer runs checks before pushing
- **WHEN** a developer runs the documented test command on a machine with Node.js and Docker
- **THEN** the same checks that CI runs execute locally and report the same results
