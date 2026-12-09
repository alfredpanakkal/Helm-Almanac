# Helm Almanac

A public, local-first nautical almanac and celestial navigation toolkit for mariners. Calculations and saved data run in your browser; no account or cloud database is required.

## Requirements

- [Bun](https://bun.sh/) 1.4.4
- Node.js 22 or newer

## Local development

Install the exact dependencies recorded in the Bun lockfile:

```bash
bun install --frozen-lockfile
```

Start the Vite development server:

```bash
bun run dev
```

Run tests, the TypeScript check and production build:

```bash
bun run test
bun run lint
bun run build
```

The production build is written to `dist/`.

## Local data and backups

Saved positions, calculations, history, vessels, observer settings and preferences are stored in the browser. Use **My Helm → Preferences → Export backup** before changing devices or clearing site data. Import accepts versioned Helm Almanac JSON backups and validates them before restoring.

The app caches its application shell and same-origin build assets after the first successful load. Geolocation requires browser permission; if unavailable, enter coordinates manually.

## Cloudflare Workers hosting

Helm Almanac is a Vite single-page application. Cloudflare Workers serves the generated static assets. The application has no authentication, database, or application backend.

The repository includes `wrangler.jsonc` with:

- Worker name: `helm-almanac`
- Static asset directory: `./dist`
- SPA fallback: `single-page-application`

### Connect GitHub to Workers Builds

1. Open **Cloudflare Dashboard → Workers & Pages**.
2. Create a Worker connected to GitHub, or open the existing Worker and connect its repository under **Settings → Builds**.
3. Select `alfredpanakkal/Helm-Almanac`.
4. Set the production branch to `main`.
5. Set the root directory to `/`.
6. Set the build command to `bun run build`.
7. Keep the deploy command as `npx wrangler deploy`.
8. Save and deploy. Workers Builds reads the pinned Bun version from `package.json`.

No Cloudflare API token or application secret is required in the repository when using the dashboard-managed Workers Builds connection.

### Production domain

1. Verify the generated `workers.dev` URL after the first successful deployment.
2. Add the intended custom domain under the Worker settings.
3. Verify HTTPS, DNS, redirects and direct page refreshes.
4. Test browser storage, backup/restore and offline behaviour on the deployed hostname.
5. Set the final canonical URL, Open Graph URLs, sitemap and robots.txt to the chosen production domain before announcing the site.

Cloudflare Workers is the production hosting target. The application does not depend on Vercel or another hosting provider.

## Notes

- The Vite build runs `tsc --noEmit` before `vite build`.
- Client-side routing falls back to `index.html` for paths without a matching static asset.
- Saved data stays in the browser that created it. Export a backup before clearing browser data or changing devices.

## Portfolio

[Alfred Panakkal Jose](https://alfred.helmology.com)
