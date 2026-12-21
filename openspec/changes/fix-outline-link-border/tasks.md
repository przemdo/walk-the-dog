# Tasks

## 1. Merge link button classes with cn()

- [x] 1.1 Add a Playwright test "signed-out visitor sees the Sign up link's outline" to `tests/e2e/home.spec.ts`. It opens `/` signed out and asserts that the "Sign up" link's computed `border-top-color` is neither `rgba(0, 0, 0, 0)` nor `transparent`. Verify it fails on both the `android` and `iphone` projects before the fix. Rebuild first, or stop any server on port 3100, so Playwright doesn't reuse a stale build.
- [x] 1.2 In `src/app/page.tsx`, change the "Log in" link to `cn(buttonVariants(), "h-10")` and the "Sign up" link to `cn(buttonVariants({ variant: "outline" }), "h-10")`, with `cn` from `@/lib/utils`. Leave `src/components/ui/button.tsx` unchanged. Verify the 1.1 test and the rest of `tests/e2e/home.spec.ts` pass on both phone projects.
- [x] 1.3 In `src/app/not-found.tsx`, change the home link to `cn(buttonVariants(), "self-start")` and import `cn` from `@/lib/utils`. Verify `tests/e2e/not-found.spec.ts` passes on both phone projects.
- [x] 1.4 Confirm that no `buttonVariants(...)` call outside `src/components/ui` is used as a className without `cn()`. Search `src` for `buttonVariants(` and check every hit is wrapped. Only `src/app/family/page.tsx`, `src/app/page.tsx`, `src/app/not-found.tsx` and `src/components/family/invitation-view.tsx` should remain.

## 2. Quality gates

- [x] 2.1 Run `npm run lint`, `npm run typecheck` and `npm run test:coverage`, and verify all three pass with coverage at or above the quality-gates thresholds.
- [x] 2.2 Run `npx playwright test tests/e2e/home.spec.ts tests/e2e/not-found.spec.ts` against a fresh build, and verify every test passes on both the `android` and `iphone` projects.

## Workflow follow-up

- Archive the change after review, and check that the app-shell spec gains the "Sign up" outline scenario.
