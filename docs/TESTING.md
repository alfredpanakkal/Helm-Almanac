# Testing

The project uses Node's built-in test runner through `tsx`. Tests live in `tests/` and run against the calculation and local-data modules.

## Commands

```bash
bun install --frozen-lockfile
bun run test
bun run lint
bun run build
```

| Command | What it checks |
| --- | --- |
| `bun run test` | Executes `tests/*.test.ts` |
| `bun run lint` | Runs `tsc --noEmit` |
| `bun run build` | Runs TypeScript checking, then the Vite production build |

The `lint` script is a type check; there is no ESLint script in `package.json`.

GitHub Actions runs these commands for pull requests, pushes to `main` and manual workflow dispatch. The workflow uses Bun 1.4.4.

## Existing test coverage

`tests/astronomy.test.ts` covers angle and coordinate conversion, Julian Date handling, selected Sun/Moon/planet reference cases, altitude and azimuth at several locations, pole handling, rise/set ordering and polar night.

`tests/local-first.test.ts` covers input validation, backup version and shape checks, restore behaviour, rollback after a failed write, invalid backup rejection and legacy waypoint migration.\n\n`tests/serviceWorker.test.ts` covers shell precaching, dynamic workspace downloads, progress broadcasts, cache status, pause/resume, failed shell installation, cache version cleanup and static-only runtime caching. Playwright offline tests verify the workspaces remain usable after a fresh offline reload.

## Adding tests

For calculation changes, cover the relevant formula with known values and edge cases. Include both hemispheres when signs affect the result, angle wrap-around near 0°/360°, and invalid geometry where a calculation can become undefined.

For storage changes, test both the current record shape and any legacy shape that remains supported. Test invalid imports and failed writes without losing the original values.

For UI changes, manually check the relevant view at a narrow mobile width and desktop width, in both themes. Check keyboard access, focus visibility and reduced-motion behaviour.

## Reporting results

Run the commands on the branch being reviewed. Record failures as failures; do not infer a pass from an earlier build or another branch. If a browser-only behaviour was not exercised, state that separately.
