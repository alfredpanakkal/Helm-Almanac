# Contributing

Keep changes small and verify the behaviour they touch. The application handles navigation calculations and locally saved records, so changes to formulas or storage need tests.

## Set up

Use Bun 1.4.4, as pinned in `package.json`.

```bash
bun install --frozen-lockfile
bun run dev
```

## Before opening a pull request

Run the project checks:

```bash
bun run test
bun run lint
bun run build
```

The CI workflow runs those commands for pull requests. `lint` currently means TypeScript checking; the repository does not define an ESLint script.

## What to include

- A short description of the user-visible change.
- Tests for changed calculation, validation or storage behaviour.
- A note about any storage migration or backup-format change.
- Updated documentation when the current instructions no longer match the code.
- Screenshots for material interface changes, including dark mode where relevant.

Do not include generated `dist/` output or unrelated formatting changes.

## Calculation changes

Keep the formula, units, sign convention and valid input range clear in the code. Add a test against an independent reference or a known geometric case. Check angle wrap-around and both hemispheres where the formula depends on latitude.

Do not describe a test tolerance as a guarantee of real-world navigational accuracy. The app remains a reference tool and does not replace approved publications or bridge procedures.

## Storage changes

Read [Data and storage](docs/DATA-AND-STORAGE.md) first. Preserve existing keys unless a migration is part of the change. Backup import and export are versioned; changes to their shape need validation and tests.

## Writing

Use direct language and specific examples. Follow the editorial checklist linked from [AGENTS.md](AGENTS.md), and do not add claims that the code or tests cannot support.
