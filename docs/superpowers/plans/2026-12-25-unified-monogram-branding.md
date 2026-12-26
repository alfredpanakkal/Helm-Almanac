# Helm Almanac — Unified Monogram Branding Plan

**Status:** Approved scope; implementation not started  
**Repository:** `alfredpanakkal/Helm-Almanac`  
**Execution branch:** `build/integration`  
**Delivery:** One pull request from `build/integration` to `main`  
**Production host:** Cloudflare Workers at `https://almanac.helmology.com/`

## 1. Objective

Adopt the supplied Helm Almanac monogram as the single application identity across the product's visible and installable brand touchpoints, while retaining the existing `HELM.ALMANAC` wordmark and all current product behaviour.

## 2. Authority and scope

This plan is the implementation authority for this branding task. The approved scope is **everywhere the Helm Almanac application identity is presented**:

- Application header mark.
- Browser favicon and browser metadata.
- Installed-app / PWA icon assets and manifest metadata, where the current app supports or requires them.
- Any existing in-app or public brand asset references that are part of the same identity path.

Do not extend the work into a general visual redesign.

### Brand requirements

1. Use the user's supplied monogram artwork as the master mark. Do not substitute a generated or generic logo.
2. Preserve its geometry, proportions and distinctive details. Do not redraw, embellish, distort or crop it.
3. Keep the existing `HELM.ALMANAC` wordmark.
4. Use black artwork on light surfaces and white artwork on dark surfaces.
5. Center the artwork on square icon canvases with balanced safe padding.
6. Create a simplified small-size derivative only if the exact master mark is not legible at small sizes; it must remain faithful to the master.
7. Retain existing typography, theme tokens, palette, header layout and spacing except for the minimum adjustments needed to fit the mark.

## 3. Global constraints

- Preserve all calculations, astronomy logic, sight reduction, navigation workflows and application state.
- Preserve local-first behaviour, localStorage keys/data, backup and restore formats, and offline operation.
- Preserve the existing service-worker caching and prefetch behaviour; only adjust icon/manifest asset handling if required.
- Do not add a runtime dependency unless there is a demonstrated need.
- Do not change Cloudflare hosting, domains, build settings, secrets or environment configuration.
- Do not change unrelated Helm products or shared brand assets outside this repository.
- Do not delete old branches, PRs, user data or unmerged work.
- Keep changes surgical and consistent with the current design system.

## 4. Phased implementation

### Phase 0 — Repository baseline and source-asset verification

1. Read `README.md`, `AGENTS.md` / `CLAUDE.md`, `PROGRESS.md`, `REVIEW_FINDINGS.md`, package scripts, CI workflow, app entry/header, HTML metadata, public assets, service worker and relevant tests.
2. Verify the current `main` and `build/integration` heads and all open PRs/related branding branches.
3. Locate and inspect the exact user-supplied monogram source asset before generating derivatives. Record its format, dimensions, transparency/background and whether vector artwork is available.
4. Record baseline test, lint/type-check, production build and CI status. If local execution is unavailable, state that and use exact-head CI as evidence.

**Verification:** Repository state and source asset are identified; baseline results and limitations are recorded in `PROGRESS.md`. No production or unrelated files changed.

### Phase 1 — Master brand asset set

1. Add a canonical master mark under `public/branding/` using the best lossless/vector representation supported by the supplied source.
2. Produce light-surface (black mark) and dark-surface (white mark) variants without changing the mark's geometry.
3. Create required square icon sizes for browser and installed-app contexts, using centered artwork and consistent safe padding.
4. If needed, create a small-size optical derivative only after checking legibility at actual target sizes.
5. Document source-to-derivative relationships so the assets can be maintained consistently.

**Verification:** Inspect every generated asset at native dimensions and at 16, 32, 48, 180, 192 and 512 px where applicable. Confirm transparency/background, centering, aspect ratio and fidelity to the master.

### Phase 2 — Application header identity

1. Replace only the existing inline header mark with the canonical theme-appropriate monogram asset.
2. Keep `HELM.ALMANAC` unchanged.
3. Preserve current header structure, responsive behaviour, alignment, spacing and theme handling; make only necessary sizing adjustments.
4. Ensure the correct black/white mark is selected in light and dark themes without flash or broken asset loading.

**Verification:** Header tests cover mark presence, wordmark retention and theme variant selection. Inspect desktop and mobile in both themes.

### Phase 3 — Browser and installable identity

1. Update `index.html` favicon and relevant metadata to reference the new assets.
2. Replace the existing favicon artwork with the approved monogram variants.
3. Inspect current PWA/installability support before adding or changing a web manifest. If a manifest is appropriate and absent, add a distinct filename such as `site.webmanifest`; do not collide with `/manifest.json`, which the service worker currently uses as Vite's build manifest.
4. Add correct icon sizes and purpose declarations (including maskable only when safe padding is verified).
5. Update service-worker asset discovery/cache inputs only if required for the new assets. Preserve the current cache lifecycle, offline core, lazy feature prefetch and user data.

**Verification:** Validate favicon links, metadata, manifest JSON/schema, all referenced asset paths, theme behaviour and installed-app icon declarations. Regression-test service-worker installation, update and offline shell behaviour.

### Phase 4 — Focused automated and visual verification

1. Add regression tests for brand asset references, header wordmark preservation, theme variants, manifest declarations and asset existence.
2. Run the repository's unit tests, lint/type-check, production build and Playwright suite.
3. Review rendered screenshots at mobile and desktop widths in light and dark themes.
4. Verify offline startup and that existing saved data remains available.
5. Check browser console/network errors and inspect generated build output for missing assets.

**Verification:** All available checks pass on the exact candidate commit. Any unavailable check is explicitly marked unverified, never assumed passed.

### Phase 5 — Whole-codebase review and one-PR delivery

1. Review the complete diff against the plan and current repository conventions.
2. Inspect changed assets and all call sites; scan for accidental calculation, storage, service-worker or unrelated UI changes.
3. Run security, accessibility, performance and maintainability checks appropriate to this asset-only change.
4. Record findings and fixes in `REVIEW_FINDINGS.md`.
5. Update `PROGRESS.md` with phase status, decisions, files, commit range, test evidence, CI and preview status, and remaining manual checks.
6. Push all work on `build/integration` and maintain exactly one PR to `main`. Reuse an existing integration PR if one exists; otherwise create one draft PR after the first implementation commit.
7. Mark the PR ready only when the required checks and review gates pass. Do not merge until the final release conditions are met.

**Verification:** Every phase is Done with evidence; all Critical/Major findings are closed; CI and Cloudflare preview correspond to the exact PR head; no unrelated changes are included.

## 5. Release gates

Merge only when:

- Every phase is Done.
- Unit tests, lint/type-check, production build, Playwright and CI pass.
- Header, browser and installable icon states have been inspected on desktop/mobile and light/dark themes.
- Offline startup and existing saved data are verified.
- No Critical or Major review finding remains open.
- The Cloudflare preview is verified for the exact PR head.
- The final PR diff contains only this approved branding scope and its tests/documentation.

Use a merge commit. After merge, verify the production Cloudflare deployment and repeat the primary application smoke checks.

If a required review tool, local checkout, browser or preview is unavailable, record the exact limitation and leave the PR open rather than claiming verification.

## 6. Explicitly out of scope

- Calculation algorithms, astronomical data, sight reduction and navigation results.
- Storage schemas/keys, saved user data, backup/restore formats or migrations.
- General header redesign, typography/palette changes or unrelated layout work.
- Service-worker redesign or changes to offline/prefetch policy.
- Hosting, DNS, Cloudflare settings, secrets or environment changes.
- Branding changes to other Helm applications.

## 7. Completion definition

The same approved monogram is consistently and correctly presented throughout Helm Almanac's header, browser and installable identity surfaces; the wordmark and existing product experience remain intact; all checks and review gates are evidenced; and the complete work is delivered through one PR from `build/integration` to `main`.
