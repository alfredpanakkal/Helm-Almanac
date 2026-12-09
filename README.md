# Helm Almanac

A browser-based nautical almanac and celestial navigation toolkit for mariners.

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

Run the TypeScript check and production build:

```bash
bun run lint
bun run build
```

The production build is written to `dist/`.

## Hosting on Cloudflare Workers

Helm Almanac is a Vite single-page application. Cloudflare Workers serves the generated static assets; Firebase remains responsible for authentication and Firestore. No Express server or database migration is required for this hosting change.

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

### Firebase configuration

Firebase Authentication and Firestore remain external services. Add the deployed hostname to Firebase Authentication's authorized domains before testing sign-in on the new host.

The Firebase web configuration is client-side configuration and is not a substitute for Firestore Security Rules. Keep database access protected by the existing Firebase rules and custom claims.

Do not put private API keys in `VITE_*` variables: Vite embeds those values in browser assets. If a feature requires a private Gemini API key, it needs a server-side endpoint; this static hosting configuration does not create one.

### Custom domain cutover

Keep the existing Vercel deployment available while validating Cloudflare. After the `workers.dev` deployment and Firebase sign-in have been tested:

1. Add the intended custom domain in the Cloudflare Worker settings.
2. Verify HTTPS and DNS.
3. Add the hostname to Firebase Authentication's authorized domains.
4. Test sign-in, Firestore reads/writes, direct route refresh, and offline behavior.
5. Update canonical URLs, sitemap, and robots.txt to the final domain as a separate, domain-specific change.
6. Retire the old hosting target only after the production domain is confirmed.

## Notes

- The Vite build runs `tsc --noEmit` before `vite build`.
- Client-side routing falls back to `index.html` for paths without a matching static asset.
- The current Firebase project and data are not migrated by this hosting change.

## Portfolio

[Alfred Panakkal Jose](https://alfred.helmology.com)
