# Tasks

## 1. Workflow triggers

- [x] 1.1 Check the current GitHub Actions docs for `on.push.branches`, `on.pull_request` default activity types and `on.workflow_dispatch`, and note in design.md which docs version was checked. Verify: design.md names the source and the planned syntax matches it.
- [x] 1.2 In `.github/workflows/ci.yml`, replace the bare `push:` with `push: branches: [main]`, keep `pull_request:`, add `workflow_dispatch:`, and update the concurrency comment to match. Keep the job names, so the required check stays `CI passed`. Verify: `npm run format:check` passes and `git diff` shows only the `on:` block and the comment changed.

## 2. Documentation

- [x] 2.1 Update the "Continuous integration" section of `README.md` to say CI runs on pull requests and on pushes to `main`, and how to start it by hand for a branch without a PR (Actions tab â†’ CI â†’ Run workflow). Verify: `npm run format:check` passes.

## 3. Integration check

- [ ] 3.1 Push the branch and open the PR. Verify: `gh run list --branch <branch>` shows only `pull_request` runs (no `push` runs) for the branch, and `gh pr checks` lists each job once, with `CI passed` passing.
- [ ] 3.2 After a second push to the PR, verify that exactly one new run starts and that any run still in progress for the previous commit is cancelled.

## Workflow follow-up

- After merge, confirm that a `push` run on `main` started for the merge commit, and close issue #8.
- Archive the change in a separate PR, which merges once CI passes.
