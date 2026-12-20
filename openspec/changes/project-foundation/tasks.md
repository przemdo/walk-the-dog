# Tasks

## 1. Scaffold the application

- [x] 1.1 Create the Next.js app (App Router, TypeScript strict, Tailwind, ESLint, `src/` directory, npm) in the repository root and verify `npm run dev` serves the default page
- [x] 1.2 Pin Node.js 24 LTS in `.nvmrc` and `package.json` `engines`, add a Node/Next.js `.gitignore` (including `.env*` except `.env.example`, coverage and Playwright output) and verify `git status` shows no build or dependency folders
- [x] 1.3 Add Prettier with a Tailwind class-sorting plugin and `lint`, `format`, `format:check` and `typecheck` scripts, and verify all four commands exit 0 on the scaffold
- [x] 1.4 Arrange folders per design.md (Project layout) and remove the scaffold's sample content, then verify `npm run build` succeeds

## 2. Test tooling

- [x] 2.1 Install Vitest, React Testing Library and jsdom, and configure the `unit` project; verify with a sample component test that `npm run test:unit` passes
- [x] 2.2 Configure V8 coverage with 80% thresholds and the exclusions from design.md (Testing); verify `npm run test:coverage` fails when the sample test is skipped and passes when it runs
- [x] 2.3 Install Playwright with Pixel (Chromium) and iPhone (WebKit) projects, running against `next build && next start`, with traces and screenshots kept on failure; verify a sample spec passes on both projects with `npm run test:e2e`

## 3. Database

- [x] 3.1 Add `docker-compose.yml` with Postgres (databases `walkthedog` and `walkthedog_test`) and Mailpit, and verify `docker compose up -d` makes both reachable
- [x] 3.2 Add `src/lib/env.ts` validating `DATABASE_URL` with Zod plus `.env.example`, with unit tests for a valid value, a missing value and an invalid value
- [x] 3.3 Install Drizzle ORM, `pg` and `drizzle-kit`, add `src/db/client.ts`, `src/db/schema.ts` and `db:generate` / `db:migrate` scripts, and verify `npm run db:migrate` runs cleanly against local Postgres
- [x] 3.4 Configure the Vitest `integration` project (Node environment, migrate `walkthedog_test` in global setup, truncate between tests, files run one at a time) and verify a sample query test passes with `npm run test:integration`

## 4. App shell

- [x] 4.1 Build the root layout (responsive viewport, centered column with max width, app font) and the home page with the "Walk the Dog" heading, using shadcn/ui; add Playwright tests for the "Home page is served" and "Layout is usable on phones" scenarios (no horizontal overflow at 360 px, centered column at 1280 px)
- [x] 4.2 Add `src/app/manifest.ts` and 192/512 px icons in `public/`, and add a Playwright test that the manifest matches the "App can be installed to the home screen" scenario
- [x] 4.3 Add a not-found page in the app layout with a link to `/`, and a Playwright test for the "Visitor opens a missing page" scenario (HTTP 404 and the link)

## 5. Health check

- [x] 5.1 Implement `src/server/health.ts` (a test query with a timeout, mapping the result to the response body) and cover the ok and unreachable cases with unit tests, including that error details never reach the body
- [x] 5.2 Add `src/app/api/health/route.ts` calling the health module, an integration test against the test database for the "Database reachable" scenario and a Playwright API test that `GET /api/health` returns HTTP 200 with `{"status":"ok","database":"ok"}`

## 6. Continuous integration

- [x] 6.1 Add a GitHub Actions workflow for pushes and pull requests with jobs for lint + format check + typecheck, Vitest with coverage (Postgres service container) and Playwright (Postgres service, cached browsers, report uploaded on failure); verify every job passes on a pushed branch
- [x] 6.2 Verify the gates fail as specified: on a throwaway branch, push a type error, then a lint error, then a change that drops coverage below 80%, confirm each makes the workflow fail, and delete the branch
- [x] 6.3 Write `README.md` covering prerequisites (Node.js 24, Docker), first-time setup, the one command for each check and how CI and deployment work, and verify a fresh clone can be set up and tested by following it

## 7. Deployment (needs the repository owner's accounts)

- [x] 7.1 Owner: create the GitHub repository and push `main`, then enable branch protection requiring the CI workflow to pass; verify a pull request can't be merged with failing checks
- [x] 7.2 Owner: import the repository into Vercel, add Neon through the Vercel integration with database branches for previews, and set the build command to run migrations before `next build`; verify a preview URL opens on a phone
- [x] 7.3 Verify production: merge to `main`, then check that the production URL shows the home page, `GET /api/health` returns `{"status":"ok","database":"ok"}` and the app can be added to an iPhone and an Android home screen
  - Verified 2026-12-20 at https://walk-the-dog.vercel.app. The home-screen install was tested by hand on an iPhone only; Android is covered by the Pixel 8 end-to-end profile but has not been installed on a real Android device.

## Workflow follow-up

- Archive the change with `/openspec-archive-change` once production is verified, so `app-shell` and `quality-gates` become main specs.
- Start the next change, `family-and-access`.
