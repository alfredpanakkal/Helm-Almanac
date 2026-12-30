# Helm Almanac

Helm Almanac is a browser-based nautical almanac and celestial-navigation calculator. It gives mariners daily celestial data, sight-planning tools and a place to keep local navigation notes.

Open the application at [almanac.helmology.com](https://almanac.helmology.com/).

## What it does

The application has six views:

- **Celestial Almanac:** GHA and declination for the Sun, Moon, planets and selected navigational stars, with rise, set, twilight and meridian-passage times.
- **Interactive Star Chart:** A polar sky view with calculated altitude and azimuth for the bundled star list and visible solar-system bodies.
- **Compass Error:** A quick bridge calculator for gyro error, true heading, compass error and deviation, alongside academic Amplitude and Azimuth methods.
- **My Helm:** Saved positions, calculation records, recent history, vessel details, preferences and JSON backup/restore.
- **Accuracy:** Reference cases and live comparisons for selected astronomical values.
- **About:** Project information, limits and a link to the issue tracker.

The calculations run in the browser. The app does not require an account, application server or cloud database.

## Development setup

The repository pins Bun 1.4.4 in `package.json`. Install the locked dependencies with:

```bash
bun install --frozen-lockfile
```

Start the Vite development server:

```bash
bun run dev
```

The development server listens on port 3000.

## Checks

Run the same checks used by GitHub Actions:

```bash
bun run test
bun run lint
bun run build
```

- `bun run test` runs the Node test files through `tsx`.
- `bun run lint` runs TypeScript with `tsc --noEmit`; it is not an ESLint command.
- `bun run build` type-checks the project, then creates the Vite production build in `dist/`.

To preview a production build locally, run `bun run start`.

## Local data

The current browser profile stores observer settings, positions, saved calculations, history, vessel profiles and preferences. Data does not sync to another browser or device.

Before clearing site data or changing devices, open **My Helm → Preferences → Export backup** and keep the JSON file somewhere safe. Import replaces the supported local data in the current browser; it does not merge records. Read [Data and storage](docs/DATA-AND-STORAGE.md) before changing storage code.

The application can cache its shell and same-origin build assets for return visits without a connection. A first visit still needs a network connection. Browser geolocation also needs permission; manual coordinates remain available.

## Hosting

Cloudflare Workers serves the static Vite build. The deployment configuration is in `wrangler.jsonc`; it points to `dist/` and uses the single-page application fallback.

The repository's Cloudflare setup is described in [Deployment](docs/DEPLOYMENT.md). Do not add application secrets, a database or a server API for features that can run locally.

## Project documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Design system](design.md)
- [Calculation methods and limits](docs/CALCULATIONS.md)
- [Data and storage](docs/DATA-AND-STORAGE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md)
- [AI agent instructions](AGENTS.md)

## Safety note

Helm Almanac is a calculation aid and learning reference. It is not a certified replacement for an approved nautical almanac, official publications, bridge procedures or independent checks. Verify results before using them for navigation.

## Portfolio

[Alfred Panakkal Jose](https://alfred.helmology.com)

## Android development

The Android project uses Capacitor and embeds the local Vite build. See [the Android build guide](docs/android/README.md) for the required toolchain and debug APK commands.
