# Mobile Navigation Shell Design

## Intent
Give Helm Almanac a focused, app-like mobile layout inspired by the supplied reference while preserving the current desktop interface and local-first behaviour.

## Goals
- On mobile, show the Helm symbol at the top-left, a tappable observation date/time and observer position in the top centre, and My Helm access at the top-right.
- Tapping the observation summary reveals the existing observer editor for date, time, coordinates, GPS and saved waypoints.
- Keep a persistent three-item bottom navigation: Almanac, Navigation and Help.
- Keep My Helm out of the bottom navigation; open it from the top-right profile control.
- Preserve existing workspace routing, saved-tab compatibility, calculations, local storage, lazy loading, keyboard access and reduced-motion behaviour.

## Non-goals
- No calculation or astronomy-engine changes.
- No new dependencies, authentication, cloud services, telemetry, location lookup or storage migrations.
- No redesign of the desktop navigation or feature content.
- No invented live star-chart data or replacement for the existing star view.

## Approaches
1. **Responsive shell around existing workspaces (selected):** retain current feature components and state; change only the app shell and responsive CSS. This minimizes regression risk and preserves lazy-loaded tabs.
2. Separate mobile application shell: duplicates navigation/state and risks inconsistent observer/workspace behaviour.
3. Replace the observer editor: unnecessary because HeaderControls already owns GPS, waypoint, coordinate and time editing.

## Design decisions
- Mobile-only changes at widths below the existing small-screen breakpoint; desktop keeps the current four-workspace navigation.
- My Helm remains an existing workspace but is launched from the profile control on mobile.
- The top-centre summary is a button that opens/closes the existing HeaderControls panel; the selected observer date/time and coordinates remain the source of truth.
- Bottom navigation uses three accessible icon buttons with text labels and safe-area padding.
- Keep current Moss theme tokens and adapt the reference's dark appearance through the user's existing theme preference rather than forcing dark mode.

## Constraints
- Browser-only, offline-capable and local-first.
- Preserve all existing storage keys and legacy tab mappings.
- Respect minimum 44px touch targets, safe areas, reduced motion and keyboard focus.
