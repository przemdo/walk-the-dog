# Design

## Context

[.github/workflows/ci.yml](../../../.github/workflows/ci.yml) triggers on bare `push:` and `pull_request:`. A push to a PR branch fires both events. The concurrency group `ci-${{ github.workflow }}-${{ github.ref }}` doesn't merge the two runs, because `github.ref` is `refs/heads/<branch>` for the push run and `refs/pull/<n>/merge` for the PR run. The history for PR #9 shows the effect: runs 50882818008 (push) and 50882831042 (pull_request) for the same commit.

Branch protection on `main` requires the single check `CI passed`, with "require branches to be up to date" (`strict`) off. There are no rulesets.

Library docs: this design relies on GitHub Actions workflow syntax (`on.push.branches`, `on.pull_request`, `on.workflow_dispatch`, `concurrency`). It was checked against GitHub's "Events that trigger workflows" reference (docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows, the current online version; the page shows no version number or date), read on 2026-12-28. The reference confirms:

- `pull_request` runs by default on the `opened`, `synchronize` and `reopened` activity types.
- For `pull_request`, `GITHUB_REF` is `refs/pull/<n>/merge` and `GITHUB_SHA` is the PR's merge commit.
- A `branches` filter on `push` limits push runs to those branches.
- `workflow_dispatch` runs on the dispatched branch. Its "Run workflow" button appears only once the workflow file is on the default branch, so manual runs become available after this change merges.

## Goals / Non-Goals

**Goals:**

- One CI run for each PR update, one for each push to `main`, and a manual run for any branch.
- Keep the `CI passed` check name, so branch protection needs no change.

**Non-Goals:**

- Changing jobs, caching or run time.
- Changing cancel-in-progress behaviour on `main`.

## Decisions

**Triggers: `pull_request` + `push` on `main` + `workflow_dispatch`.** The user chose this over keeping `push` on every branch and dropping `pull_request`. The `pull_request` run tests the merge of the PR into `main`, which matters because protection doesn't require branches to be up to date. `push` on `main` keeps a status on every commit of `main`, which a `pull_request`-only setup wouldn't. `workflow_dispatch` covers the rare branch that is pushed without a PR.

- Alternative: keep both triggers and skip the push run when a PR exists. Rejected because a workflow can't cheaply tell at trigger time whether a PR is open, and the skipped jobs would still show in the checks list.
- Alternative: `push` with `branches-ignore` for PR branches. Not possible, because branch filters can't see PR state.

**Concurrency group unchanged.** With one event per context, `github.ref` already gives a stable group: `refs/pull/<n>/merge` for all runs of one PR, and `refs/heads/main` for `main`. A newer push to the PR still cancels the run it replaces. A manual run uses `refs/heads/<branch>`, so it never cancels a PR run.

**Job names unchanged**, so the required status context stays `CI passed`.

## Risks / Trade-offs

- [A branch pushed without a PR gets no CI] → The user opens a PR for all work, and the manual run covers the exceptions. The README says so.
- [A PR opened as a draft still runs CI] → This is the same as today. The default `pull_request` types (opened, synchronize, reopened) are kept.
- [The workflow edit can't be tested locally] → It is verified on this change's own PR: the run list for the branch must show only `pull_request` runs, and the checks list must show each job once.

## Migration Plan

Merge the workflow change. It takes effect for the PR that introduces it, since `pull_request` runs use the workflow from the PR's merge commit. Rollback: revert the commit.
