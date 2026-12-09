# Dependency Audit — Helm Almanac

## Runtime dependencies

- `@tailwindcss/vite` (^4.1.14).
- `@vitejs/plugin-react` (^5.0.4).
- `astronomy-engine` (^2.1.19).
- `lucide-react` (^0.546.0).
- `motion` (^12.23.24).
- `react` (^19.0.1).
- `react-dom` (^19.0.1).

## Development dependencies

- `@types/node` (^22.14.0).
- `autoprefixer` (^10.4.21).
- `esbuild` (^0.25.0).
- `tailwindcss` (^4.1.14).
- `tsx` (^4.21.0).
- `typescript` (~5.8.2).
- `vite` (^6.2.3).

## Architecture notes

- No Firebase SDK, Firestore rules plugin, Gemini SDK, Express server or dotenv runtime is required by the application.
- Astronomy calculations run in the browser using `astronomy-engine`.
- React and Vite produce the static application bundle.
- `tsx` runs the Node.js regression tests.
- Bun's lockfile is the source of truth for dependency installation.
