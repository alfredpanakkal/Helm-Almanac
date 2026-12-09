# Helm Almanac

A public, local-first nautical almanac and celestial navigation toolkit for mariners. Calculations and saved data run in your browser; no account or cloud database is required.

## Requirements

- [Bun](https://bun.sh/) 1.4.4 or compatible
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

The app caches its application shell and static assets after the first successful load. Geolocation requires browser permission; if unavailable, enter coordinates manually.

## Hosting on Cloudflare Workers

Helm Almanac is a Vite single-page application. Cloudflare Workers serves the generated static assets. The application has no authentication, database, or application backend.

The repository includes `wrangler.jsonc` with:

- Worker name: `helm-almanac`
- Static asset directory: `./dist`
- SPA fallback: `single-page-application`

### Connect GitHub to Workers Builds

1. Open **Cloudflare Dashboard → Workers & Pages**.
2. Select **Create application → GitHub**, or open the existing Worker and select **Settings → Builds → Connect**.
3. Authorize Cloudflare's GitHub app for `alfredpanakkal/Helm-Almanac`.
4. Set the production branch to `main`.
5. Set the repository root directory to `/`.
6. Set the build command to `bun run build`.
7. Keep the deploy command as `npx wrangler deploy`.
8. Save and deploy. Verify the generated `workers.dev` URL before connecting a custom domain.

Workers Builds uses the Wrangler configuration in this repository for the Worker name and static asset routing. Git connection, branch triggers, build commands, and build environment variables are configured in the Cloudflare dashboard, not in `wrangler.jsonc`.

### Custom domain cutover

Keep the existing Vercel deployment available while validating Cloudflare. After the `workers.dev` deployment has been tested:

1. Add the intended custom domain in the Cloudflare Worker settings.
2. Verify HTTPS and DNS.
3. Test direct route refresh, local storage, and offline behaviour.
4. Update canonical URLs, sitemap, and robots.txt to the final domain as a separate, domain-specific change.
5. Retire the old hosting target only after the production domain is confirmed.

## Notes

- The Vite build runs `tsc --noEmit` before `vite build`.
- Client-side routing falls back to `index.html` for paths without a matching static asset.
- Saved data stays in the browser that created it. Export a backup before clearing browser data or changing devices.

## Portfolio

[Alfred Panakkal Jose](https://alfred.helmology.com)
