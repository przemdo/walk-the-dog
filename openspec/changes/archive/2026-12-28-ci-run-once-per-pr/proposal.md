# Proposal

## Why

Every push to a branch with an open pull request starts CI twice: once for the `push` event and once for `pull_request` (issue #8). Each run takes about 3.5 minutes across three jobs, so every PR update uses twice the Actions minutes, and the PR's checks list shows each job twice.

## What Changes

- CI runs on `pull_request` for feature branches and on `push` only for `main`. A push to a PR branch now starts exactly one run, which tests the PR merged into `main`.
- **BREAKING (workflow):** a branch pushed without an open pull request no longer gets CI automatically. A manual run (`workflow_dispatch`) is added so such a branch can still be checked on demand.
- The README's "Continuous integration" section describes the new triggers.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `quality-gates`: "Every push and pull request is checked" becomes "Pull requests and main are checked": checks run once for each pull request update and each push to `main`, rather than on every push to any branch, and can be started by hand for any branch.

## Out of scope

- The jobs themselves (lint, tests, coverage, end-to-end) and their speed.
- Branch protection on `main`: the required check stays `CI passed`, and "require branches to be up to date" stays off.
- Vercel preview deployments, which Vercel triggers separately from GitHub Actions.
- Issue #10 or any app behaviour.

## Impact

- `.github/workflows/ci.yml`: the `on:` triggers, and the concurrency group, which must give the same group to every run of one PR.
- `README.md`: the "Continuous integration" section.
- `openspec/specs/quality-gates/spec.md`, through the delta spec.
- No application code, dependencies or database changes.
