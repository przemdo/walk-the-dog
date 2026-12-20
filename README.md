# Walk the Dog

A mobile-first web app that helps a family organise its chores, starting with dog walks.

Built with Next.js (App Router, TypeScript), Tailwind CSS and shadcn/ui, PostgreSQL through Drizzle ORM, Vitest and Playwright. It is hosted on Vercel, with Neon Postgres as the production database.

## Prerequisites

- **Node.js 24** (the exact major version is in `.nvmrc`)
- **npm 11.21 or newer.** Older npm versions drop platform-specific packages from `package-lock.json`, which breaks CI. Upgrade with `npm install -g npm@11`.
- **Docker** (Docker Desktop on Windows and macOS), for the local Postgres and Mailpit

## First-time setup

```bash
npm ci                                  # install exact dependency versions
cp .env.example .env.local              # local settings; never committed
docker compose up -d --wait             # Postgres on port 5433, Mailpit on 1025/8025
npm run db:migrate                      # apply migrations to the dev database
npx playwright install chromium webkit  # browsers for end-to-end tests
npm run dev                             # http://localhost:3000
```

Postgres is published on host port **5433**, not 5432, so it never clashes with a Postgres already installed on your machine. Docker creates two databases: `walkthedog` for development and `walkthedog_test` for tests. Mailpit's inbox is at http://localhost:8025.

## Checks

CI runs the same commands. Each one works on its own.

| Check                            | Command                                            |
| -------------------------------- | -------------------------------------------------- |
| Lint                             | `npm run lint`                                     |
| Formatting                       | `npm run format:check` (fix with `npm run format`) |
| Types                            | `npm run typecheck`                                |
| Unit tests                       | `npm run test:unit`                                |
| Integration tests (needs Docker) | `npm run test:integration`                         |
| Unit + integration with coverage | `npm run test:coverage`                            |
| End-to-end tests (needs Docker)  | `npm run test:e2e`                                 |

- **Coverage** must stay at **80% or more** of lines, statements, functions and branches across `src/`, or `test:coverage` fails. Pages and layouts are left out because the end-to-end tests cover them. The HTML report is in `coverage/index.html`.
- **Integration tests** are `*.integration.test.ts` files. They run one file at a time against `walkthedog_test`, every table is emptied after each test, and they refuse to run against a database whose name doesn't end in `_test`. Set `TEST_DATABASE_URL` to use a different test database.
- **End-to-end tests** live in `tests/e2e/`. They run against a production build (`next build && next start`) on a Pixel 8 (Chromium) and an iPhone 16 (WebKit) profile, using the test database. Run one profile with `npx playwright test --project=iphone`.

## Database changes

1. Edit the tables in `src/db/schema.ts`.
2. Run `npm run db:generate` to write a SQL migration into `src/db/migrations/`, and review it.
3. Run `npm run db:migrate` to apply it locally.

Commit the generated migration with the code that needs it.

## Project layout

```
src/
  app/            routes only: pages, layouts, route handlers (kept thin)
  components/     React components; ui/ holds shadcn/ui components
  server/         business logic, plain TypeScript, unit and integration tested
  db/             Drizzle schema, database client, migrations
  lib/            shared helpers such as validated environment variables
tests/
  e2e/            Playwright tests
  integration/    setup for tests that use the database
openspec/         specs and planned changes (see "How changes are made")
```

## Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request:

- **Lint, format and types**
- **Unit and integration tests (coverage)**, against a Postgres service container
- **End-to-end tests (Android and iPhone)**. If they fail, the Playwright report and traces are uploaded as an artifact.
- **CI passed**, which succeeds only if all the jobs above did. Make this the required check for `main`.

## Deployment

Vercel builds the app from GitHub. `main` deploys to production, and every other branch gets a preview URL. The Neon integration on Vercel provides `DATABASE_URL`, with a separate database branch for each preview, so previews never touch production data. `vercel.json` makes the build run `npm run db:migrate` before `next build`, so each environment migrates its own database. If a migration fails, the deployment fails and the previous version keeps serving.

## How changes are made

Work is planned with [OpenSpec](https://github.com/Fission-AI/OpenSpec). `openspec/specs/` describes how the app behaves today, and `openspec/changes/` holds planned changes, each with a proposal, spec changes, a design and tasks. Project-wide rules for those documents are in `openspec/config.yaml`.
