# Proposal

## Why

Walk the Dog is starting from an empty repository. Before building any family or schedule features, we need a working, deployable skeleton with testing and CI in place. That way every later change is built test-first, checked automatically and previewable on a phone from its first commit, which is what "most code covered by unit and end-to-end tests" requires in practice.

## What Changes

- Scaffold a Next.js (App Router) application in TypeScript, with Tailwind CSS and shadcn/ui as the component foundation.
- Add a minimal mobile-first app shell: a layout, a placeholder home page and a web app manifest so the app can be installed to a phone's home screen.
- Add PostgreSQL access through Drizzle ORM, with migrations, a local Postgres (and Mailpit for email) via Docker Compose, and Neon Postgres in production.
- Add a health check endpoint that reports whether the app can reach its database.
- Set up Vitest + React Testing Library for unit and integration tests, with enforced coverage thresholds.
- Set up Playwright for end-to-end tests on mobile device profiles.
- Add a GitHub Actions pipeline that runs lint, type checking, unit/integration tests with coverage and end-to-end tests on every push and pull request.
- Deploy to Vercel with Neon Postgres: production from `main`, a preview deployment for every branch.

Out of scope (later changes): authentication, families, invitations, roles (`family-and-access`) and the weekly schedule (`weekly-schedule`). Better Auth is chosen in this change's design but installed in `family-and-access`, where it is first used.

## Capabilities

### New Capabilities
- `app-shell`: the installable, mobile-first application frame (layout, home page, web app manifest) and the health check endpoint.
- `quality-gates`: the automated checks every change must pass: lint, type checking, unit/integration tests with minimum coverage, and end-to-end tests on mobile profiles, run in CI.

### Modified Capabilities
None (no existing specs).

## Impact

- New codebase: the entire application structure is created by this change.
- New dependencies: Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, Drizzle ORM, the Postgres driver, Zod, Vitest, React Testing Library, Playwright, ESLint, Prettier.
- New external services: GitHub Actions, Vercel and Neon (free tiers). Accounts and the connection between them have to be set up by the repository owner.
- Local development requires Node.js and Docker.
