# Deployment

Helm Almanac builds to static files and runs on Cloudflare Workers Static Assets. The repository configuration is in `wrangler.jsonc`.

## Configuration

The current Worker configuration sets:

- Worker name: `helm-almanac`.
- Static asset directory: `./dist`.
- Missing-path handling: `single-page-application`.
- Compatibility date: `2026-12-09`.

The Worker serves the Vite output. The app does not need a Worker API, database binding or secret to calculate or store data.

## Build locally

Install dependencies and create the production output:

```bash
bun install --frozen-lockfile
bun run build
```

The build runs TypeScript checking before Vite writes `dist/`.

## Deploy with Wrangler

Use an authenticated Cloudflare account with access to the target Worker. From the repository root:

```bash
bun install --frozen-lockfile
bun run build
bunx wrangler deploy
```

The Wrangler CLI reads `wrangler.jsonc` and uploads the static assets from `dist/`. Check the deployment output for the Worker URL and asset upload result.

## Git-connected Workers Builds

The repository README records the expected Git-connected build settings:

| Setting | Value |
| --- | --- |
| Repository | `alfredpanakkal/Helm-Almanac` |
| Production branch | `main` |
| Root directory | `/` |
| Build command | `bun run build` |
| Deploy command | `npx wrangler deploy` |

Workers Builds must use Bun 1.4.4 to match `package.json`. Confirm the dashboard's current build configuration before changing it; account-side settings are not stored in this repository.

## Domain and post-deploy checks

The application metadata currently uses `https://almanac.helmology.com/` as its canonical origin. Confirm that the Worker is attached to that hostname before treating the deployment as production.

After deployment, check:

- The root page loads over HTTPS.
- A direct refresh on each public route returns the expected page.
- The service worker registers and updates.
- The browser can export and restore a backup.
- A previously loaded app opens offline and can still calculate from local data.
- Canonical, Open Graph, sitemap and robots URLs match the live domain.

DNS, custom-domain attachment and account-side build settings must be checked in the Cloudflare dashboard. They cannot be confirmed from `wrangler.jsonc` alone.

## Hosting boundary

Do not add Vercel deployment instructions or introduce an application backend without an explicit architecture decision. The current Worker is a static asset host.
