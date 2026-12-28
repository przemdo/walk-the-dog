# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Every push and pull request is checked`
- TO: `### Requirement: Pull requests and main are checked`

## MODIFIED Requirements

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
