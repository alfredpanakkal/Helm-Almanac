# Performance notes

This file records a previous production-build measurement. It is a comparison point, not a current performance guarantee. Re-run the build before using these numbers in a release report.

## Previous bundle measurement

| Asset | Raw size | Gzip size |
| --- | ---: | ---: |
| Main JavaScript chunk | 318.2 kB | 104.0 kB |
| My Helm lazy chunk | 34.9 kB | 7.5 kB |
| Compass lazy chunk | 32.8 kB | 5.5 kB |
| Accuracy lazy chunk | 20.2 kB | 5.8 kB |
| Star Chart lazy chunk | 9.9 kB | 3.1 kB |
| About lazy chunk | 8.7 kB | 2.5 kB |
| CSS | 34.3 kB | 7.5 kB |
| Total JavaScript | About 425 kB | About 129 kB |

The measurement predates later repository changes and should not be quoted as the current build size.

## Current implementation notes

- The Star Chart, Compass, About, Accuracy and My Helm tabs are lazy-loaded.
- The Celestial Almanac tab is imported by the application shell.
- Vite writes hashed assets and a build manifest.
- The service worker uses the manifest to find same-origin assets to cache.
- Geist and Geist Mono are requested from Google Fonts with `display=swap`.

## Field measurements

No current PageSpeed Insights or field Core Web Vitals values are recorded here. Add dated results only after testing the deployed production URL. Do not infer LCP, INP or CLS from bundle size alone.

## Regression checks

Run `bun run build` and compare the generated output when changing dependencies, route loading or shared components. Investigate large bundle changes before merging; record the build date, commit and measurement method if updating the table.
