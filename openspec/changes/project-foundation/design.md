# Design

## Context

The repository is empty apart from the OpenSpec setup. See proposal.md (Why) for the motivation. The constraints that shape this design are:

- The app is used mainly on phones, by one family: a handful of users and very little traffic.
- Hosting must be simple, with no servers to run. Supabase is ruled out.
- Most code must be covered by unit tests and by Playwright end-to-end tests.
- The UI is English only, and should be clean and simple.
- Later changes add authentication with families and roles (`family-and-access`) and the weekly schedule (`weekly-schedule`). This design picks tools with those in mind.

## Goals / Non-Goals

**Goals:**
- One codebase that runs the same way locally, in CI and in production, against the same database engine.
- A project layout where business logic lives in plain TypeScript modules that unit and integration tests can reach, with UI and route files kept thin.
- A pipeline that blocks merging when any check in `specs/quality-gates` fails.
- A production deployment and per-branch previews running from the first merge to `main`.

**Non-Goals:**
- Authentication, users, families or any database tables beyond what the health check needs.
- Translations (English only, text written in components).
- Offline support or a service worker. The manifest only makes the app installable.
- Native mobile apps, a separate API service, or a monorepo.
- Git hooks, release automation, error monitoring and analytics. Each can be its own change later.

## Decisions

### 1. Next.js App Router with TypeScript, single app
One Next.js app (App Router, `strict` TypeScript) serves the UI and server logic. Mutations in later changes use Server Actions, so we don't need a separate REST API. Route handlers are used only where an HTTP endpoint is needed, such as `/api/health`.
- *Alternatives:* Remix/React Router or SvelteKit (both fine, no real advantage here); a separate Node API (Express/Fastify) plus a SPA (two deployables and an API contract to maintain, unnecessary for this app's size).

### 2. Project layout
```
src/
  app/                 routes only: pages, layouts, route handlers (thin)
    api/health/route.ts
  components/
    ui/                shadcn/ui components (copied into the repo)
  server/              business logic, plain TS, unit/integration tested
    health.ts
  db/
    schema.ts          Drizzle schema
    client.ts          database connection
    migrations/        generated SQL, committed
  lib/
    env.ts             validated environment variables
tests/
  e2e/                 Playwright specs
  integration/         helpers for tests against real Postgres
public/                manifest icons
```
Route files call into `src/server`. That keeps logic testable without rendering Next.js internals, and lets coverage exclude route entry files (see `specs/quality-gates`).

### 3. PostgreSQL, hosted on Neon
- *Why Postgres over MySQL:* free managed MySQL hosting is scarce, while Neon offers a free Postgres tier that integrates with Vercel, including a separate database branch for each preview deployment. Drizzle and Better Auth both support Postgres well.
- *Why Neon:* plain managed Postgres, with no extra platform features that our logic would depend on.
- *Alternatives:* MySQL on a paid host, SQLite/libSQL (awkward on serverless hosting), Supabase (ruled out by the user).

### 4. Drizzle ORM, with node-postgres everywhere
Drizzle defines the schema in TypeScript, and `drizzle-kit` generates SQL migrations that are committed and reviewed. The same driver (`pg`) is used locally, in CI and in production. Production connects through Neon's pooled connection string from the Node.js runtime.
- *Alternatives:* Prisma (heavier generated client, slower cold starts on serverless, separate schema language). Using Neon's serverless driver in production and `pg` locally would mean two code paths for no benefit at this traffic level.

### 5. Validated environment
`src/lib/env.ts` validates environment variables with Zod at startup, so a missing `DATABASE_URL` fails loudly instead of at first query. `.env.example` documents every variable. Real `.env` files are git-ignored.

### 6. Tailwind CSS and shadcn/ui
Tailwind handles mobile-first styling. shadcn/ui provides accessible components as source files in `src/components/ui`, so there's no runtime UI library and we can make the look as plain as we want. The layout is a single centered column with a max width, so it reads well on phones and stays tidy on desktops.
- *Alternatives:* MUI or Chakra (heavier and more opinionated looks), hand-written CSS (slower to build accessible components).

### 7. Installable without a service worker
A web app manifest (`src/app/manifest.ts`) and icons are enough for "Add to Home Screen" on iOS and Android. A service worker would add caching complexity and stale-data bugs, and the schedule should always be live.

### 8. Testing
- **Vitest** runs two test projects:
  - `unit`: jsdom environment, React Testing Library, for components and pure logic.
  - `integration`: Node environment against a real Postgres test database (`walkthedog_test`), migrated once in global setup, with tables truncated between tests and files run one at a time for isolation.
- **Coverage:** V8 provider, 80% thresholds for lines, statements, functions and branches, measured over `src/` excluding `src/app/**/{page,layout,not-found}.tsx`, `src/components/ui/**`, `src/db/migrations/**` and config files.
- **Playwright** runs against `next build && next start` (a production build), with projects for a Pixel phone (Chromium) and an iPhone (WebKit). Traces and screenshots are kept on failure.
- *Alternatives:* Jest (slower and needs more configuration for ESM and TypeScript); Cypress (no WebKit, weaker parallelism); SQLite or mocked repositories for integration tests (wouldn't catch Postgres-specific behaviour).

### 9. Local services via Docker Compose
`docker-compose.yml` runs Postgres (with `walkthedog` and `walkthedog_test` databases) and Mailpit. Mailpit isn't used until `family-and-access`, but having it from day one means the first invitation test needs no new setup.

### 10. CI on GitHub Actions
One workflow with jobs for lint + typecheck, Vitest with coverage (Postgres as a service container) and Playwright (Postgres service, Playwright browsers cached, report uploaded on failure). npm is the package manager, with a committed lockfile and `npm ci` in CI. The Node.js version is pinned in `.nvmrc` and `package.json` `engines` (Node 24 LTS) and matched on Vercel.
- *Alternatives:* pnpm (faster installs, but one more tool to install; npm is enough for a single app).

### 11. Deployment on Vercel
Vercel builds from GitHub: `main` deploys to production, other branches to preview URLs. The Vercel and Neon integration gives each preview its own Neon database branch. The build command runs migrations before `next build`, so every environment migrates its own database.
- *Alternatives:* Railway, Render or Fly.io (all workable, but Vercel is the most direct host for Next.js and has per-branch previews built in).

### 12. Authentication library (chosen now, installed later)
Better Auth (open source, MIT) will provide email/password login and its organization plugin will model families, parent/child roles and email invitations, with all data stored in our Postgres database. It's installed in `family-and-access`, and its current documentation is checked there before that change's design is finalised.
- *Alternatives:* Auth.js (its credentials login is limited and it has no organizations or invitations), hosted providers such as Clerk or Auth0 (user data held by a third party, per-user pricing beyond the free tier), writing auth ourselves (security-sensitive code with no benefit).

### 13. Code style
ESLint (Next.js config, TypeScript rules) and Prettier, run in CI and through `npm run lint` / `npm run format`.

## Risks / Trade-offs

- [Neon free tier suspends idle databases, so the first request can take an extra second or so] → Acceptable for a family app. The health check uses a timeout that allows for a cold start.
- [WebKit end-to-end tests are flakier than Chromium] → Use Playwright's auto-waiting locators only (no fixed sleeps), allow one retry in CI only, and keep traces so failures can be diagnosed.
- [Coverage thresholds can be met with low-value tests] → Thresholds are a floor, and reviews check that specs' scenarios are tested. Route files stay thin, so the code that matters sits in measured modules.
- [Migrations in the build command fail if the database is unreachable] → The deployment fails and the previous version keeps serving. That's safer than deploying code against an old schema.
- [Preview deployments could touch production data] → Prevented by the per-preview Neon branches. CI never receives production credentials.
- [Vercel, Neon and GitHub accounts and their connection are manual steps] → Listed as owner tasks in tasks.md, with the exact settings to use.

## Migration Plan

This is a new project, so there's no data or users to migrate. Rollback is Vercel's "instant rollback" to the previous deployment. No migration in this change creates tables used by real data.
