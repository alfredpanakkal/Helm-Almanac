# Mobile Navigation Shell Implementation Plan

Spec: [Mobile Navigation Shell Design](../specs/2026-12-15-mobile-navigation-shell-design.md)

## Global constraints
- Work on `feat/mobile-navigation-shell`, based on `refactor/navigation-workspaces` (PR #89), so this change stacks cleanly on the pending workspace consolidation.
- Keep changes limited to `src/App.tsx`, `src/index.css`, and focused responsive E2E coverage.
- Do not alter calculation components, formulas, local storage keys, service worker or hosting.
- Use existing Lucide icons and existing HeaderControls / MyHelmTab components; add no dependencies.

## Task 1 — Responsive mobile shell
1. Add a mobile observer-summary control to the app header. It displays the current observer date/time and coordinates using existing formatters, and toggles the existing HeaderControls panel.
2. Keep the existing desktop header and observer controls unchanged.
3. On mobile, replace the four-item tab strip with a fixed bottom navigation containing Almanac, Navigation and Help only. Keep labels visible and include safe-area inset spacing.
4. Provide a top-right My Helm profile button on mobile. It opens the existing MyHelmTab workspace; My Helm must not appear in the bottom navigation.
5. Preserve the desktop four-workspace navigation and all current workspace state/persistence behaviour.

Expected: Mobile has three bottom destinations and My Helm only at top-right; tapping the observer summary opens the existing editor; desktop retains the existing four-workspace tabs.

## Task 2 — Regression coverage
1. Extend responsive E2E coverage for mobile navigation labels, My Helm top-right access, observer summary/editor toggle, and bottom-bar visibility.
2. Assert desktop navigation still includes all four workspaces and bottom navigation is hidden.
3. Keep existing overflow, touch-target, table-scroll and reduced-motion assertions.

Expected: Focused E2E checks cover the mobile and desktop shell without changing calculation assertions.

## Final verification
Run `bun install --frozen-lockfile`, `bun run test`, `bun run lint`, `bun run build`, and the relevant Playwright E2E tests. Review the final diff for scope, accessibility, and local-first constraints.
