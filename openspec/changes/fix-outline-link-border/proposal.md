# Proposal

## Why

On the signed-out home page the "Sign up" link has no visible border. It is styled as an outline button, but its computed border colour is `rgba(0, 0, 0, 0)`, so it reads as loose text next to the filled "Log in" button. `buttonVariants` comes from `cva`, which joins class strings without merging Tailwind conflicts. As a result the base `border-transparent` beats the outline variant's `border-border`. `cva` also passes a `className` argument straight through, so overrides such as `h-10` are not merged either.

## What Changes

- Wrap every direct `buttonVariants(...)` className outside `src/components/ui` in `cn()` from `@/lib/utils`, putting overrides in `cn()` instead of `cva`'s `className` option. This already works in `invitation-view.tsx` and on the Family link. The affected links:
  - `src/app/page.tsx`: "Log in" (`h-10`) and "Sign up" (outline, `h-10`).
  - `src/app/not-found.tsx`: "Go to the home page" (`self-start`).
- Add a Playwright check that the signed-out home page's "Sign up" link has a border colour that isn't transparent.
- Add a scenario to the app-shell spec: the "Sign up" link shows a visible outline.

Out of scope:

- Changing the vendored shadcn file `src/components/ui/button.tsx`, including making `buttonVariants` return merged classes.
- Restyling buttons or changing any variant's colours, sizes or wording.
- Other pages and components that already use `cn()` or the `Button` component.
- A lint rule that forbids bare `buttonVariants(...)` classNames.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `app-shell`: "Home page is served" gains a scenario saying the signed-out "Sign up" link shows a visible outline.

## Impact

- Code: `src/app/page.tsx`, `src/app/not-found.tsx`.
- Tests: `tests/e2e/home.spec.ts`.
- No API, data, dependency or hosting changes.
