# Instructions for coding agents

Read this file before changing the repository. Check the relevant document under `docs/` before editing a feature.

## Project boundaries

Helm Almanac is a public, browser-only application. Keep it local-first.

- Do not add login, account management, Firebase, Firestore, cloud sync, a user database or an application backend.
- Do not send observer coordinates, saved positions, vessel details or calculation records to a remote service.
- Do not add analytics, telemetry or IP-based location lookup.
- Keep calculations in the browser unless the owner explicitly changes the product architecture.
- Keep Cloudflare Workers as the documented hosting target. The Worker serves static build assets; it is not an application API.

## Before editing

1. Read `README.md`, this file and the relevant technical document.
2. Inspect the implementation and tests that cover the requested behaviour.
3. Check the current branch and working tree. Do not overwrite unrelated work.
4. State the smallest change that meets the request, then make that change.

## Code rules

- Use the existing React, TypeScript, Vite, Tailwind CSS and Bun setup.
- Keep dependencies out unless the task needs one and the existing stack cannot do the job.
- Preserve lazy loading for the feature tabs that already use it.
- Keep observer input validation at the boundaries where values enter calculations or storage.
- Preserve existing local-storage keys and migration paths. A key change needs a migration and tests.
- Treat backup import as a replacement operation. Do not silently change its semantics.
- Do not delete or rewrite user data as a cleanup step.
- Keep calculation units, sign conventions and angle normalisation explicit.
- Do not change astronomical formulas to make a benchmark pass without checking the reference and adding a regression test.
- Keep accessible labels, keyboard interaction, focus visibility and reduced-motion behaviour.

## Documentation rules

Write for a watchkeeper or developer who needs to use the information, not for a product brochure.

Use the writing checklist from [anti-ai-slop-writing](https://github.com/jalaalrd/anti-ai-slop-writing/tree/main). In practice:

- Prefer concrete names, actions and examples over claims about quality.
- Avoid stock introductions, repeated conclusions and inflated adjectives.
- Vary sentence structure; connect related ideas instead of stacking short statements.
- Use active voice where it reads naturally.
- Do not invent measurements, test results, sources or user stories.
- Keep necessary technical terms and explain them once.
- Update the relevant documentation when behaviour, storage, design or deployment changes.
- Keep links relative for files in this repository.

## Verification

Run:

```bash
bun install --frozen-lockfile
bun run test
bun run lint
bun run build
```

For documentation-only changes, check every relative Markdown link and confirm commands and file paths against the repository. Do not claim a check passed unless you ran it and saw its result.

The GitHub Actions workflow runs tests, the TypeScript check and the production build on pull requests and pushes to `main`.

## Change scope

Make the requested change and its tests. Avoid unrelated refactors, formatting sweeps or design changes. Do not modify generated build output or dependency lockfiles unless the task requires it.
