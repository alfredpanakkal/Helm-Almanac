# Helm Almanac — Build Progress

Last updated: 2026-12-28 (UTC+8)
Repository: https://github.com/alfredpanakkal/Helm-Almanac
Integration branch: `build/integration` (mirrored to the existing Android PR branch)

## Plan source and constraints

No `PLAN.md` exists on `main`. This ledger reconstructs the already-approved mobile-first/offline roadmap from the project conversation and existing open PR chain. The product boundaries in `AGENTS.md`, `README.md`, `docs/ARCHITECTURE.md`, `docs/DATA-AND-STORAGE.md`, `docs/DEPLOYMENT.md` and `docs/TESTING.md` remain authoritative.

- Preserve browser-only, local-first architecture; no accounts, sync, remote DB, analytics or app API.
- Preserve astronomy/navigation calculations, local-storage keys, migration paths and backup replacement semantics.
- Keep Cloudflare Workers hosting and existing Helm design tokens; no hosting/environment changes.
- Support mobile 320–430px, landscape, desktop and light/dark themes; target 44px touch areas where practical.
- Essential workspaces should be usable offline after initial successful load; report download progress truthfully.
- Do not discard or rewrite existing unmerged work.

## Step 0 — takeover audit

### Repository baseline

- Default branch: `main`.
- Baseline commit: `9d7079f8a587d56c84ee27d349e7432c5e33d51f` (PR #92 daylight warning).
- `PLAN.md`: absent.
- `PROGRESS.md`: absent before this file.
- `AGENTS.md`: read. `CLAUDE.md`: absent.
- `README.md`, package scripts, architecture, storage, testing, deployment and service worker were inspected.
- Package manager: Bun 1.4.4; Node 22 in CI. Scripts: `bun run test`, `bun run lint` (TypeScript check, not ESLint), `bun run build`, `bun run test:e2e`, `bun run perf:lighthouse`.
- CI workflow already triggers on all pull requests, pushes to `main`, and manual dispatch. No extra trigger is required for PRs targeting `build/integration`.
- A local clone/dependency installation could not be performed in this runtime because outbound DNS/network access to GitHub is unavailable. No local test/lint/build command is claimed as run.

### Baseline verification evidence (GitHub Actions)

- Main CI run #757 at baseline commit: unit tests, type-check and production build succeeded; Playwright browser suite failed one Sight Calculation test because the daylight confirmation introduced in PR #92 was not handled in that test; Lighthouse was skipped. This is the baseline failure, not a new regression.
- Most recent main CI run before takeover: #757. Earlier main run #754 passed all configured CI steps.
- Existing PR #97 CI run #802: unit tests, type-check and production build passed; browser suite failed 5 tests; Lighthouse skipped. Failing areas include offline mobile navigation timeout, observer editor visibility, desktop star catalogue count, selected-filter contrast, and UTC-offset text assertion. Must diagnose from artifacts/traces and current source before any fix.
- No separate ESLint script exists.

### Existing unmerged PR chain (do not duplicate)

| PR | Scope | Branch | Current base | Takeover status |
|---|---|---|---|---|
| #93 | Mobile navigation selector touch targets and browser regression coverage | `fix/mobile-navigation-touch-targets` | `main` | Partial; browser CI previously failed/stale test investigation |
| #94 | Mobile star catalogue flow | `fix/mobile-star-catalogue-flow` | #93 branch | Partial; needs integration retarget and full verification |
| #95 | Offline workspace downloads/status and service-worker progress | `feat/offline-download-progress` | #94 branch | Partial; needs full service-worker/offline review and verification |
| #96 | My Helm mobile controls and backup compatibility coverage | `fix/mobile-my-helm-controls` | #95 branch | Partial; prior report claims CI #793/#794 green, but not merged or independently re-run |
| #97 | Accessibility, layout stability and Lighthouse budgets | `fix/release-accessibility-performance` | #96 branch | Partial; CI #802 fails 5 browser tests; Lighthouse skipped |

All five PRs are open, unmerged, with no review comments or formal reviews at takeover. Preserve their work. Integration process will reuse these branches/PRs and retarget them to `build/integration` sequentially after each preceding phase is integrated and verified.

### Phase status at takeover

| Phase | Scope | Status | Evidence / remaining work |
|---|---|---|---|
| 0 | Repository/PR/offline baseline audit | Done | Audit recorded above; no code changes |
| 1 | Mobile usability audit | Done (audit only) | Prior mobile inspection identified selector touch target, sight form density and Almanac table scroll cue; viewport/landscape coverage remains limited |
| 2 | Navigation and calculation usability | Done | Existing Sight Reduction already groups body/time, correction convention, reduction method, sextant observation, optional overrides and advanced corrections; reverse mode shows only required inputs. Compass inputs are bounded/validated and restore paths are implemented. PR #93 raises the two navigation selectors to 44px. CI #762 passed unit tests, type-check, build, Playwright and Lighthouse. No calculation/storage behavior changed. |
| 3 | Almanac and star-chart mobile experience | Done | Existing main already unifies Almanac and star chart; PR #94 removes nested scroll on mobile while retaining bounded desktop catalogue scrolling. Responsive Playwright regression passed in CI #765; unit tests, type-check, production build and Lighthouse also passed. |
| 4 | Offline reliability and download progress | Done | PR #95 adds file-count progress, cache status, pause/resume/retry, current cache version and explicit activation of a waiting update. Service-worker unit tests and offline restart E2E pass. CI #811 passed unit tests, type-check, build, full Playwright suite and Lighthouse. The first-load shell/Almanac cache remains required; other lazy workspaces are downloaded in the background or manually on constrained connections. |
| 5 | My Helm and data management | Done | PR #96 brings My Helm backup/export/import, section controls, primary actions, restore and deviation-card controls to 44px touch targets. Backup v3 includes Sight Reduction defaults; v1/v2 remain compatible and preserve fields introduced later. CI #814 passed unit tests, type-check, build, full Playwright suite and Lighthouse. |
| 6 | Performance, accessibility and release | Done | PR #97 merged as `f3c9cc1e860e9810d7c1d97323c9d30ee3a96bd3`; CI #817 passed unit tests, type-check, build, offline/constrained-network Playwright and Lighthouse; Cloudflare preview deployed. Manual preview browser smoke test remains unverified because browser access was unavailable and Firecrawl credits were exhausted. |
| Final | Whole-codebase review and fixes | Partial | Phase PRs are integrated. Open integration-to-main PR after recording review findings; no independent reviewer/subagent or `/code-review`/`/security-review` command is available in this runtime. Local checkout/build and manual preview browser verification are also unavailable. |

## Approved phase plan and verification

### Phase 2 — Navigation and calculation usability
1. Audit Compass Error and Sight Reduction inputs and existing shared observer state.
2. Improve field grouping/visibility, validation, numeric entry and result hierarchy only where a demonstrated issue exists.
3. Verify restore-input behavior and existing saved-calculation behavior.
4. Preserve calculation algorithms, units, sign conventions and stored record shape.
5. Run unit tests, TypeScript check, production build and relevant Playwright flows.

### Phase 3 — Almanac and star chart
1. Audit narrow mobile, landscape and desktop layouts.
2. Improve star catalogue filtering/search, chart readability and accessible controls only where tests or inspection show a problem.
3. Keep existing astronomical calculations and single-source observer state.
4. Run unit tests, type-check, build and Playwright responsive/theme flows.

### Phase 4 — Offline reliability and download progress
1. Verify app shell + Almanac are required first-load cache; lazy workspaces remain optional until explicitly requested/downloaded.
2. Add reliable progress/status communication from service worker to UI; distinguish cached/ready/current-version/newer-version/failed/retry states.
3. Avoid invented byte totals when Content-Length is unavailable; no false 100% completion.
4. Verify interrupted/retried downloads, cache version updates, old-worker retention, offline reload and no remote runtime dependency.
5. Run service-worker unit tests, offline/constrained-network Playwright, type-check and build.

### Phase 5 — My Helm and data management
1. Verify saved calculations/history, positions, vessels, deviation cards, preferences and local backup/restore.
2. Test current and legacy backup versions, invalid imports, failed writes/rollback, and replacement (not merge) semantics.
3. Keep existing storage keys and limits; no data deletion.
4. Verify My Helm mobile controls and desktop behavior.
5. Run storage/backup tests, Playwright, type-check and build.

### Phase 6 — Performance, accessibility and release
1. Establish repeatable Lighthouse mobile baseline and thresholds grounded in real CI output.
2. Fix accessibility, focus, keyboard, reduced-motion, contrast, layout shift and responsive overflow.
3. Verify performance under constrained network without blocking core Almanac usage.
4. Verify SEO/build checks, service-worker update behavior and Cloudflare preview deployment (read-only; do not change hosting settings).
5. Run full unit, type-check, build, Playwright and Lighthouse suite.

### Final whole-codebase review
Review architecture, readability, naming, race conditions, storage safety, backup validation, security/privacy boundaries, dependencies, performance, error handling, accessibility and cross-phase interactions. Record all findings in `REVIEW_FINDINGS.md`, fix Critical/Major findings with regression tests, re-run the full suite, then merge the integration PR only after checks and preview pass. Verify merged commit and production deployment.

## Takeover rulings

- Ruling: Because the plan file was not committed, use the previously approved six-phase roadmap preserved in conversation context and this file as the execution source — this avoids inventing new scope; cost if wrong: an omitted requirement may need to be added before final review.
- Ruling: Use GitHub Actions as baseline evidence because local network access prevents cloning/installing dependencies — this avoids claiming local verification; cost if wrong: environment-specific failures may remain undetected until CI.
- Ruling: Reuse the open PR chain rather than create duplicates; retarget each PR to the integration branch only when it becomes the current phase — preserves all unmerged work; cost if wrong: stacked PR diffs may need careful conflict resolution.

## Phase 2 completion record

- PR: https://github.com/alfredpanakkal/Helm-Almanac/pull/93
- Merge commit on integration: `b3e13eee1af3662372701a06204fcc210657bd21`
- Verification: CI run #762 succeeded for unit tests, TypeScript check, production build, Playwright browser suite and Lighthouse. A prior CI #760 failure was diagnosed and corrected: the Sight test needed to accept the daylight confirmation; responsive target diagnostics were added. The latest successful run is the acceptance evidence.
- Files in PR: `src/components/NavigationWorkspace.tsx`, `e2e/ui-ux-refinements.spec.ts`, `e2e/offline.spec.ts`.
- Review: no GitHub review comments or formal review submissions were present. The diff was inspected. No formula, storage or backup changes.
- Risk: the full repository test suite was not run locally because network access prevented cloning/installing dependencies; CI is the verification source.

## Phase 3 completion record

- PR: https://github.com/alfredpanakkal/Helm-Almanac/pull/94
- Merge commit on integration: `1363c5c9a3c350871a8b23895ebad0fa36c11c5b`
- Files: `src/components/StarChartTab.tsx`, `e2e/ui-ux-refinements.spec.ts`.
- Verification: CI #765 passed unit tests, TypeScript check, production build, full browser suite and Lighthouse.
- Review: PR diff contains only the responsive catalogue panel classes and the regression test; no calculations, data or state changed. No GitHub review comments/formal reviews.
- Risk: test viewport coverage for the full app remains incomplete; Phase 6 will broaden responsive/theme coverage.

## Phase 4 completion record

- PR: https://github.com/alfredpanakkal/Helm-Almanac/pull/95
- Merge commit on integration: `bea9b66b22f6b37960d0bc47492112e40f919afd`
- Files: `public/sw.js`, `src/hooks/useOfflineStatus.ts`, `src/components/MyHelmTab.tsx`, `src/main.tsx`, `src/utils/networkPolicy.ts`, `tests/serviceWorker.test.ts`, `tests/networkPolicy.test.ts`, `e2e/offline.spec.ts`, `e2e/ui-ux-refinements.spec.ts`, docs.
- TDD: explicit update-activation test failed in CI #805 before worker support was added; it then passed in CI #811.
- Verification: CI #811 passed unit tests, TypeScript check, production build, all 34 browser tests and Lighthouse mobile audit. The browser suite exercised offline workspace download and offline reload.
- Review: no review comments/formal review submissions. Manual source review found no API/JSON runtime caching; update activation is explicit; existing shell installation rollback retained.
- Risk: offline progress is file-count based, not byte based, because reliable byte totals are unavailable. Optional workspaces are not downloaded automatically on 2G/data-saving connections; the user can start the download manually.

## Phase 5 completion record

- PR: https://github.com/alfredpanakkal/Helm-Almanac/pull/96
- Merge commit on integration: `f89283e1d245a793bc6a5afe9ac5e20e1d769542`
- Files: `src/components/MyHelmTab.tsx`, `src/utils/backup.ts`, `tests/backup.test.ts`, `tests/local-first.test.ts`, `e2e/ui-ux-refinements.spec.ts`, `docs/DATA-AND-STORAGE.md`, `docs/STORAGE-MAP.md`.
- Verification: CI #814 passed unit tests, TypeScript check, production build, all Playwright browser tests and Lighthouse mobile audit.
- TDD: regression tests cover v3 export/restore, v2 compatibility, invalid defaults and 44px mobile targets. Existing v1 compatibility test remains in `tests/local-first.test.ts`.
- Review: preserved all Phase 4 service-worker update detection/activation code. A stacked-branch sync initially dropped the latest Phase 4 update UI; the PR was corrected using a true integration-parent merge and the diff was verified to contain only Phase 5 files before merge. The import label's touch-target class was corrected after the browser test exposed the missing min-height. Documentation tables now have real line breaks.
- Risk: storage rollback remains best-effort if the browser refuses rollback writes due quota; this is documented and existing behavior is retained.

## Phase 6 completion record

- PR: https://github.com/alfredpanakkal/Helm-Almanac/pull/97
- Merge commit on integration: `f3c9cc1e860e9810d7c1d97323c9d30ee3a96bd3`
- Files: `src/App.tsx`, `src/components/StarChartTab.tsx`, `e2e/offline.spec.ts`, `e2e/ui-ux-refinements.spec.ts`, `lighthouserc.json`.
- Changes: observer summary now exposes current date/time/position in its accessible name; initial footer visibility is held until the active lazy workspace resolves; selected star-filter text uses the existing high-contrast `--on-primary` token; release budgets cover Lighthouse performance/accessibility/best-practices/SEO and Core Web Vitals.
- Verification: CI run #817 succeeded. Unit tests, type-check, production build and SEO check passed; all 38 Playwright browser tests passed; Lighthouse mobile audit completed and all configured assertions passed; Cloudflare preview build and Vercel preview check succeeded.
- Debugging: the first #816 run exposed a stale E2E accessible-name locator. The UI has a dynamic accessible name by design, so the test was corrected to target the stable `.mobile-observer-summary` class; #817 then passed. No production accessibility behavior was weakened.
- Review: PR diff inspected; no GitHub review comments or formal reviews were present. No calculations, local-storage keys, backup formats or hosting settings changed.
- Risk: Lighthouse runs once per CI job; scores can vary with runner conditions. Budgets are guardrails rather than a guarantee of identical field performance.
- Verification limitation: manual preview interaction could not be run because the connected browser required its originating context and Firecrawl credits were exhausted. Local clone/dependency install/test/lint/build were also unavailable because outbound DNS/network access is unavailable; CI is the verification evidence.

## Final review status

- Integration head after Phase 6: `f3c9cc1e860e9810d7c1d97323c9d30ee3a96bd3`.
- Scope reviewed so far: repository instructions and architecture, README, build scripts/CI, data/storage documentation, backup validation/restore, service-worker cache boundaries/progress, offline status hook, Phase 6 application shell/star chart changes, and the Phase 6 E2E/Lighthouse changes.
- No Critical or Major code finding identified in the inspected surfaces. See `REVIEW_FINDINGS.md` for verification limitations.
- Independent fresh-context review and complete local codebase/test review remain unavailable in this runtime. Manual preview browser smoke testing is also pending. Do not merge PR #98 to `main` until those gaps are resolved and its CI/preview checks pass.

## Current execution pointer

Phases 0–6 are integrated on `build/integration`; PR #97 was squash-merged as `f3c9cc1e860e9810d7c1d97323c9d30ee3a96bd3`. The integration-to-main review PR already exists: https://github.com/alfredpanakkal/Helm-Almanac/pull/98. Its latest CI run must pass. Keep `main` unchanged until an independent whole-codebase review and manual preview verification are complete.


## Final whole-codebase review update

- Final review PR: https://github.com/alfredpanakkal/Helm-Almanac/pull/98
- Target: `main`; current integration commit includes all six completed phases and the review-fix commits.
- Review findings: see `REVIEW_FINDINGS.md`. RV-004 identified a real service-worker lifecycle bug: the hook did not update its captured controller state after first install, so a later activated update could fail to reload the current page. A stateful controller-change handler and two focused regression tests were added. RV-002 and RV-003 were closed using owner preview feedback and full CI evidence. RV-001 remains open because no independent reviewer/subagent command is available in this runtime.
- TDD evidence: the new regression test was first pushed without its implementation and failed in CI #822 because the named helper did not exist; the implementation was then added in commit `50008c9457957e9d4628b42152842c2de06fe879`. CI #825 passed unit tests, TypeScript, production build, SEO check, all 38 Playwright tests and Lighthouse. Cloudflare preview build passed.
- No database, production security policy, hosting setting, domain, environment variable or user data was changed.
- Final merge gate: PR #98 remains open. All code findings are closed and CI #825 passed. RV-001 remains open because this runtime has no independent subagent/reviewer capability; do not merge to `main` until an independent reviewer completes review or the owner explicitly accepts that limitation.


## 2026-12-22 revalidation — Phase 1 integration alignment

This entry supersedes stale branch/PR status statements above where they conflict with the current GitHub state.

### Current repository state
- `main`: `fe58fd2de8cb252d110ec81df2b85e3f0a7ab848`.
- `build/integration`: `a7e72c34da60d4c8987cd12778cc08c667c67b21`.
- Both commits resolve to the exact same Git tree: `a9b6f47a52e89e7c5ece834339fa30119b1b4347`.
- Commit histories differ because the integration-to-main PR was squash-merged; the tree comparison proves there are no current tracked-file differences.
- PR #98 is closed and merged into `main` at `fe58fd2de8cb252d110ec81df2b85e3f0a7ab848`.
- There are no currently open pull requests.
- Existing historical branches and closed PRs were left untouched.

### Current verification baseline
- GitHub Actions CI run #831 on `main` / `fe58fd2`: completed successfully. Its `verify` job concluded `success`.
- GitHub Actions CI run #830 on `build/integration` / `a7e72c3`: completed successfully.
- The CI workflow `.github/workflows/ci.yml` triggers on pull requests of all target branches, pushes to `main`, and manual dispatch. No additional PR trigger is required for `build/integration`.
- Repository scripts are `bun run test`, `bun run lint` (TypeScript check), `bun run build`, `bun run test:e2e`, and `bun run perf:lighthouse`. There is no separate ESLint script.
- Local dependency installation and local test/lint/build execution were not possible in this runtime because outbound network/DNS access to GitHub is unavailable. No local command is claimed as run.

### Phase 1 status — safe integration alignment
| Phase | Status | Evidence |
|---|---|---|
| 1.1 Inspect latest branch references | Done | Current commit SHAs fetched from GitHub. |
| 1.2 Compare branch histories | Done | Histories are divergent due to squash merge. |
| 1.3 Compare actual repository contents | Done | Both commits have identical tree SHA `a9b6f47a52e89e7c5ece834339fa30119b1b4347`. |
| 1.4 Inspect PR state | Done | PR #98 merged; zero open PRs. Historical closed/unmerged PRs were not deleted or rewritten. |
| 1.5 Verify CI trigger | Done | Workflow uses an unqualified `pull_request` trigger. |
| 1.6 Verify automated baseline | Done | CI #830 and #831 succeeded. |
| 1.7 Synchronize branches | Not required | Identical trees mean no synchronization commit or PR is warranted. |
| 1.8 Local baseline commands | Blocked | Runtime cannot install dependencies or run local checks due unavailable outbound network. CI is the available verification evidence. |

**Phase 1 outcome:** Complete without changing application code or Git history. Keep the existing `build/integration` branch; it already has the exact production tree. Do not create a no-op synchronization PR.

### Remaining review limitation
The independent fresh-context review limitation recorded in `REVIEW_FINDINGS.md` remains unresolved. PR #98 was subsequently merged by the repository owner; this historical merge does not constitute an independent review. A separate independent review is still recommended before the next production release.


## 2026-12-22 Phase 2 — maritime content inventory audit

- Added `docs/MARITIME-CONTENT-AUDIT.md` on branch `docs/phase-2-maritime-content-audit`.
- Inspected the seven `/guides/` article pages, six `/knowledge/` article pages, Guides index, public About page, in-app About tab, and `public/sitemap.xml`.
- Confirmed all 13 article pages have self-referencing canonical URLs.
- Confirmed the Guides index and sitemap currently surface the seven guide pages; the six knowledge pages are omitted from both.
- Identified six overlapping topic groups. Heading-level review indicates distinct emphasis (worked examples vs concise explainers/FAQs); this is not proof of exact text duplication. No article or URL should be removed or redirected on this evidence.
- Next implementation priority: surface the six knowledge pages from the Guides index, add their existing canonical URLs to the sitemap, and add a single Guides link in the in-app About tab. Keep all content local/static and preserve offline behaviour.
- No application code or existing article content was changed in this audit phase.
- Verification: source inventory and metadata inspected via GitHub repository files. CI for the audit documentation PR is pending; no local commands are claimed.


## 2026-12-22 takeover revalidation — Step 0

### Repository and plan discovery
- Read `README.md`, `AGENTS.md`, `PROGRESS.md`, `REVIEW_FINDINGS.md`, `docs/ARCHITECTURE.md`, `docs/DEPLOYMENT.md`, `docs/TESTING.md`, package scripts and the CI workflow.
- No committed `PLAN.md` or `CLAUDE.md` exists. The approved execution source for the current work is the maritime content/discovery scope recorded in the preceding Phase 2 audit and this conversation; the historical six-phase app-quality roadmap in this file is already integrated and is not being reopened.
- `build/integration` exists at `a8bc04e975853f77d7d6e6c5c04a0e5480f83fdc`; `main` remains at `fe58fd2de8cb252d110ec81df2b85e3f0a7ab848`. PR #100 brought only documentation updates into integration.
- Open PR inventory: PR #101 only. Existing branch `docs/phase-2-maritime-content-audit` is reused; no duplicate branch or PR created.
- CI workflow already runs on `pull_request` for all base branches, including `build/integration`; no trigger change is needed.
- Hosting is Cloudflare Workers per repository documentation. Vercel is not used for this project and no hosting settings were touched.

### Baseline verification
- Local `bun install --frozen-lockfile`, `bun run test`, `bun run lint`, and `bun run build` were not run in this runtime. Prior baseline CI #830/#831 passed on the matching integration/production tree; current PR CI #833 has independently passed dependency installation, unit tests, TypeScript type-check and production build. Browser tests and Lighthouse were still running at the time of this update.
- No local failure is recorded because local commands were not executed. Do not treat this as a local clean baseline.

### Phase status at takeover
| Phase | Status | Evidence / next action |
|---|---|---|
| Phase 1 — safe integration alignment | Done | PR #100 merged; integration and production trees were identical before documentation-only update. |
| Phase 2 — maritime article inventory audit | Partial | Audit report and progress entry are in PR #101; wait for full CI #833 and merge. |
| Phase 3 — article discovery | Not started | Add six knowledge entries to Guides index, sitemap coverage and one in-app About link; add focused regression tests. |
| Phase 4 — SEO and internal-link validation | Not started | Validate canonical URLs, sitemap URLs and reciprocal related-reading links; retain all 13 article URLs. |
| Phase 5 — offline/mobile regression | Not started | Confirm static content and links do not affect app shell, offline use or mobile layout. |
| Phase 6 — final documentation and whole-codebase review | Not started | Update review findings, run full CI, inspect preview if available, and prepare integration-to-main PR. |

**Step 0 outcome:** complete to the extent supported by repository and CI evidence. Continue from the first incomplete phase. No application source has been changed in this takeover.


## 2026-12-22 Phase 2 and Phase 3 status update

- Phase 2 audit PR #101 merged into `build/integration` after CI #834 completed successfully, including unit tests, TypeScript check, production build, offline/constrained-network browser tests, Lighthouse and report upload.
- Phase 2 merge commit: `44bb62b7dc03a7ddfc5a678415f8849e358d4f73`.
- Phase 3 implementation is in progress on `feat/phase-3-knowledge-discovery`.
- The six knowledge articles are now listed in a dedicated section on `/guides/`; all six existing canonical URLs were added to `public/sitemap.xml`; the in-app About tab links to the existing Guides library.
- `scripts/seo-check.mjs` now enforces all 13 article URLs in both sitemap and Guides index, plus the in-app About link.
- Phase 3 CI is pending. Local commands are not claimed in this runtime.
- No article body, URL, canonical metadata, calculation, local storage, service worker, hosting setting or production data changed.


## 2026-12-22 Phase 3 completion

- PR #102 merged into `build/integration` as `71787e8e3dc77a5423c97341369f52e84c33b335` after CI #835 passed all steps: dependency install, unit tests, TypeScript check, production build, offline/constrained-network browser tests, Lighthouse and report upload.
- Six knowledge articles are linked from the Guides index and listed in the sitemap; the in-app About tab links to the library.
- SEO check enforces discovery of all 13 existing article URLs and the in-app library link.
- No review threads or formal review submissions were present on PR #102.

## 2026-12-22 Phase 4 — reciprocal article cross-links

- Branch: `feat/phase-4-article-crosslinks`.
- Audited all 13 article pages and their existing Related guides / Related reading sections.
- Existing guide pages already link among themselves; knowledge pages link to some knowledge peers but do not consistently point to their longer practical guide counterparts.
- TDD: added seven reciprocal-link assertions to `scripts/seo-check.mjs` before changing article HTML. The first Phase 4 CI run is expected to fail because the reciprocal links are not yet present; this is the intentional RED check.
- Pairings cover compass corrections, GHA/SHA/declination, latitude/longitude, sight reduction, Sun/star sights, and twilight planning. No article body, title, canonical URL, schema, sitemap URL or existing related link will be removed.
- Next: add the missing related-reading links to the existing related sections, then require the SEO check and full CI to pass.


### Phase 4 implementation update

- RED evidence: CI #836 ran 573 unit tests successfully and passed TypeScript, then the production build failed exactly on the 14 new reciprocal-link assertions (seven links in each direction). This confirmed the guard catches missing contextual links before content changes.
- Added the missing counterpart links in all six knowledge articles and the relevant guide pages (seven pairings, including both Sun-sight and star-planning guide relationships).
- Existing Related reading / Related guides sections were extended; existing links and article copy were retained.
- SEO check now verifies each pair in both directions. Full CI on the updated branch is pending; no local commands are claimed.


## 2026-12-22 Phase 4 completion — reciprocal article links

- PR #103 merged into `build/integration` as `25a903ac83aa4807a2d1904eb130e4d6cb69571e`.
- CI #839 completed successfully: dependencies, 573 unit tests, TypeScript, production build/SEO check, Chromium install, offline/constrained-network browser tests, Lighthouse mobile audit and report upload all passed.
- Seven reciprocal relationships are enforced by the SEO check and present in the related-reading sections.
- PR #103 had no review threads or submitted reviews at merge time.
- No article URLs, canonical metadata, calculations, browser storage, service-worker logic or hosting settings changed in this phase.

## 2026-12-22 Phase 5 — offline/mobile regression review

- Inspected `public/sw.js`, `index.html`, `public/guides/index.html`, `scripts/seo-check.mjs`, the existing offline Playwright suite and the latest Phase 4 CI evidence.
- Service-worker navigation handling is deliberately restricted to `/` and `/index.html`; static guide and knowledge routes are not intercepted as SPA navigation and are not cached as stale app-shell HTML.
- The service worker caches only same-origin static app resources and explicitly avoids API responses, JSON, HTML and arbitrary dynamic GETs. The app shell and Almanac feature remain required first-load cache assets; optional lazy workspaces retain their existing download path.
- The new discovery/cross-link work changes static article HTML and the SEO validation script only; it does not modify the service worker, app shell, local storage, calculations or responsive app components.
- The Guides index already uses a responsive grid (`auto-fit/minmax`) and switches tables to horizontal scrolling at narrow widths. The reciprocal links are ordinary text links inside existing related-reading sections.
- Verification evidence: CI #839 passed all 13 steps, including the offline/constrained-network browser suite and Lighthouse mobile audit. The run also passed 573 unit tests, TypeScript and production build/SEO checks.
- Outcome: no demonstrated offline or mobile regression; no runtime code change is warranted. Phase 5 is complete on this evidence. A separate direct manual mobile browser walkthrough was not available in this runtime.
- Local tests/build were not run; GitHub Actions is the verification source.

## 2026-12-22 Phase 6 — final documentation and whole-codebase review

- Remaining: refresh the full repository review against the final integration diff, reconcile the known `main` / `build/integration` divergence (integration is reported 28 commits ahead and 1 behind), update `REVIEW_FINDINGS.md`, run full CI on the final integration-to-main PR, and inspect a Cloudflare preview if available.
- Do not merge to `main` until the final diff and checks are reviewed. The historical independent-review limitation RV-001 remains open unless a separate reviewer becomes available or the owner explicitly accepts it.
- No hosting, environment, domain, production data or security settings are to be changed.


## 2026-12-22 Phase 6 final release reconciliation

- PR #104 merged after CI #840 passed all 13 steps, including 573 unit tests, TypeScript, production build, offline/constrained-network browser tests, Lighthouse mobile audit and report upload. Merge commit: `5eeb61c7aa2c2434d660b30eabd1988fc116cd28`.
- Compared the complete file trees at `main` and `build/integration`. The only differing leaf files are `PROGRESS.md`, `REVIEW_FINDINGS.md`, the new maritime content audit, the 13 article pages, the sitemap, SEO check and the in-app About tab. No other application source, calculation, storage, backup, service-worker or dependency files differ.
- Reconciled branch history with a non-force merge commit `5757eda3c11d6f6ed1767c8947c6c2be3db09ea3`, retaining both `main` and integration as parents and keeping the verified integration tree. `main` is now an ancestor of `build/integration`; no history was rewritten.
- Final PR #105 targets `main`; final changed-file scope is 20 files: progress/review records, maritime audit, article discovery and reciprocal links, sitemap/SEO check and one in-app Guides link.
- Prior phase CI evidence: #834, #835, #839 and #840 passed. A fresh full CI run on PR #105 is still required; no CI result is claimed for the reconciled merge commit yet.
- RV-001 independent-review limitation was explicitly accepted by the owner for this release. This is not an independent review. Local commands and a direct manual preview walkthrough remain unavailable in this runtime.
- No hosting, domain, environment, production data, security settings, user data or calculation logic changed.


## 2026-12-22 — About section usability execution

### Step 0 baseline

- Approved scope: restructure the existing About section and improve mobile/desktop usability; no redesign.
- `main` baseline: `7c5bf711646ecf471c3100c65cbade813145af21`.
- `build/integration` was one fast-forwardable merge commit behind main; advanced it to the main baseline without force or history rewrite.
- No open PRs existed before this work. Existing stale About-related branches were inspected; prior versions were not reused because they contain outdated layouts or Firebase integration.
- Read `README.md`, `AGENTS.md`, `design.md`, `PROGRESS.md`, `package.json`, and the current About/Accuracy/Feedback components. `PLAN.md` and `CLAUDE.md` are absent.
- Package manager: Bun 1.4.4. Scripts: `bun run test`, `bun run lint` (TypeScript only), `bun run build`, `bun run test:e2e`, and `bun run perf:lighthouse`.
- CI workflow already runs for pull requests, pushes to main and manual dispatch; no trigger change was required.
- Baseline CI: GitHub Actions run #843 on main commit `7c5bf711646ecf471c3100c65cbade813145af21` completed successfully. Local dependency installation, test, type-check and build commands were not run because this runtime has no repository checkout/local Git workspace.

### About phase plan and status

| Phase | Scope | Status | Evidence / next action |
|---|---|---|---|
| 1 | Group related content and reduce repeated vertical card flow | Partial | Added responsive wrappers for Getting started + Maritime library, and Offline + Use at sea. Preserve all content and destinations. |
| 2 | Mobile usability and desktop responsive layout | Partial | Single-column default and two-column `lg` layout; cards use `min-w-0`, tighter spacing and consistent padding. Validate browser widths and no overflow in CI/browser preview. |
| 3 | Accuracy disclosure and safety hierarchy | Partial | Safety remains visible; Accuracy stays collapsed, summary receives 44px minimum height and visible focus style. Verify semantic disclosure behaviour. |
| 4 | Credits and feedback grouping | Partial | Credits and existing FeedbackSection are grouped in a responsive two-column row; validate layout and links. |
| 5 | Component audit, regression tests and release verification | Partial | Added server-rendered About component tests. CI #844 intentionally failed two new assertions before implementation (missing content-group wrappers and summary touch/focus target); 575 existing/new tests passed, 2 new tests failed. Implementation is now present; wait for fresh CI and fix any genuine failures. |

### Implementation decisions

- Keep existing Helm typography, colour tokens, instrument panels, icon language and content. No new dependencies.
- Desktop uses two-column groups only for related content; mobile remains one column. The safety disclaimer spans the full desktop row and is never hidden in a disclosure.
- Accuracy remains a native `details/summary` disclosure, closed by default, with a 44px minimum summary target and visible keyboard focus.
- Credits and FeedbackSection share a responsive row; their text and external destinations remain unchanged.
- No calculations, observer state, local storage, offline/service-worker logic, navigation state, hosting or deployment configuration changed.
- Branch: `feat/about-section-usability`; PR #106 targets `build/integration`: https://github.com/alfredpanakkal/Helm-Almanac/pull/106.
- Test-first commit: `4f265552f73a19c659707abd3f2eba8b2b2642b3`. RED evidence: CI #844, unit suite 577 total / 575 passed / 2 failed, both expected new About layout assertions.
- Initial implementation commit: `22504530e0c42dd1e59f5278b01f4dd19e7615e6`. Current CI must be checked before phase completion.
- Preview automation unexpectedly posted a Vercel preview URL even though this repository's documented hosting target is Cloudflare. No Vercel settings were changed and no Vercel deployment is treated as a release/production check.



### Final verification and merge (2026-12-22)

- Final PR-head CI #853 passed all 13 steps: 577 unit tests, TypeScript, production build, Chromium browser verification, offline/constrained-network tests, Lighthouse mobile audit and report upload.
- PR #106 was marked ready for review and merged into `build/integration` at merge commit `5a5f94e42376cfab8acc937f0c24a87bb44a12f6`.
- GitHub confirms PR #106 is closed and merged. No changes were made to `main` or production.
- Owner explicitly instructed “Check and merge”; merge was performed after the final PR-head CI passed. The earlier independent-review and Cloudflare-preview limitations remain recorded as process exceptions: no independent reviewer was available, and this Cloudflare Worker project has no branch preview configured. No production deployment was triggered.
- About usability phase status: implementation Done; tests Done; PR merged to integration Done; production release not performed.


## 2026-12-23 — Main integration and release handoff

- Owner confirmed the Chromium/offline browser tests passed and instructed to proceed with the remaining plan.
- PR #107 was marked ready and merged into `main`: https://github.com/alfredpanakkal/Helm-Almanac/pull/107.
- Merge commit: `1f8eaf5093b60a0cfbb5c840ea346d86b1df660d`. GitHub branch lookup confirms `main` points to this exact commit.
- PR-head CI #855 completed successfully on source SHA `bb38a80f1dd417c46c388ac000e7b172e069673d`: all 13 verification steps passed, including 577 unit tests, TypeScript, production build, Chromium/offline browser tests, Lighthouse mobile audit and report upload.
- No separate push-to-main CI run was surfaced after the merge; PR-head CI tested the exact source tree before the merge commit.
- Production deployment is **not verified and was not triggered**. Cloudflare Worker `helm-almanac` deployment inventory still shows the latest deployment at `2026-12-22T09:43:00Z`, predating this merge. Repository deployment docs specify `bun install --frozen-lockfile`, `bun run build`, then `bunx wrangler deploy`; this runtime has no repository checkout/build artifact and no user-provided deployment credential, so no deploy was attempted. No Cloudflare settings, domains, secrets or production environment were changed.
- Independent third-party review remains unavailable; author review is not represented as independent. The owner directed the merge after CI passed. This exception is recorded; it does not convert the self-review into an independent review.
- Final status: implementation, PR integration, main merge and PR-head CI complete. Production deployment and post-deployment smoke tests remain outstanding.


### Production deployment (2026-12-23)

- Cloudflare Git-connected Workers Build automatically triggered from `main` after the PR #107 merge and release-record commits.
- Build ID: `6611eef5-d553-4ce8-b609-6e349daa8345`; source commit: `10ef6f3d95b518cc2de25d827a557bf7529d3562`.
- Build and deploy commands completed successfully: `bun run build` and `npx wrangler deploy`.
- SEO build check passed: 20 sitemap URLs, unique metadata, social tags, schema, assets, dates and internal links.
- Wrangler deployed Worker `helm-almanac`, version `9811225a-ab9a-4ac6-857e-365ac90f60c6`, at `2026-12-22T18:38:39Z`. Cloudflare confirms 100% traffic assigned to this version.
- Live HTTP smoke tests against the custom domain could not be completed from this runtime: the Firecrawl connected app had exhausted its credits, the web fetcher could not access the host, and container DNS resolution failed. Deployment success is confirmed by Cloudflare, but do not claim independent HTTP/browser production smoke verification.
- Owner-authorized release proceeded despite the previously disclosed absence of an independent reviewer. This remains a process exception, not a completed independent review.
- Final state: implementation, CI, main merge and Cloudflare Worker deployment complete; independent review and live custom-domain smoke verification remain outstanding.


## 2026-12-23 — About section refinement (PR #108)

### Step 0 baseline
- Plan: updated About-section implementation plan supplied in the project conversation. No repository `PLAN.md` exists.
- Read `README.md`, `AGENTS.md`, `design.md`, `PROGRESS.md`, `REVIEW_FINDINGS.md`, package scripts, CI workflow, `AboutTab.tsx`, `FeedbackSection.tsx`, About tests and existing E2E tests. `CLAUDE.md` is absent.
- Main baseline: `209856aa3730be1b25bcb3a9d48d3cc01fc5a0f0`. `build/integration` was five commits behind and was safely fast-forwarded to main; no force push or history rewrite.
- No open PRs existed before this task. PR #106 was already merged; this is a follow-up to the updated brief, not a duplicate.
- Latest baseline main CI #861 passed all 13 workflow steps. Local dependency installation/test/lint/type-check/build commands could not run because this runtime has no mounted repository checkout. CI is the verification source.
- CI triggers already covered pull requests; no new trigger was required.
- Taste Skill upstream instructions were read. Its full repo is approximately 117 MB / 3,531 files; the checker scripts were not installed locally because this runtime has no checkout or browser shell. Used the planned Playwright + axe-core fallback instead. `@axe-core/playwright` is installed only with `npm install --no-save` in CI and is not a shipped runtime dependency.

### Phase status
| Phase | Status | Evidence |
|---|---|---|
| 1. Content order and markup | Done | `AboutTab.tsx` now follows Intro → Getting started → Use at sea → Offline use and saved data → Accuracy & verification → Maritime reading library → Feedback → Credits and licence. Removed the pill, watermark, repeated decorative icons and unrelated card grids. |
| 2. Responsive/type refinement | Done | One aligned 70ch reading column; explanatory copy uses 16px; 44px minimum action targets; Feedback and Browse guides share the same Inter/sans action style. |
| 3. Accordion/accessibility | Done | Accuracy starts closed; native button, chevron, `aria-expanded`, `aria-controls`, labelled region, keyboard operation, visible focus and reduced-motion handling. Content remains mounted while collapsed. |
| 4. Tests/screenshots/progress | Done | Unit assertions and Playwright + axe fallback. CI #876 passed; before/after screenshots captured at 390px and 1440px. |
| Final review/release | Blocked | Independent reviewer unavailable; Cloudflare PR preview is not configured for this branch. See release gates below. |

### Implementation and verification
- PR: https://github.com/alfredpanakkal/Helm-Almanac/pull/108
- Branch: `feat/about-section-refinement-2026-12` → `build/integration`.
- Latest PR head: `7cfdbf4b0e0a085d20362581190d1d5cc0909e06`.
- CI run #876: https://github.com/alfredpanakkal/Helm-Almanac/actions/runs/51148337812 — passed all workflow steps.
- Unit tests passed; TypeScript passed; production build passed; 40 Playwright E2E tests passed; Lighthouse mobile audit passed.
- Browser widths verified: 1440, 1024, 768, 390 and 320px. Disclosure keyboard state, focus-visible, reduced motion, 44px target and no horizontal overflow passed.
- Axe scan of the default About view passed in light and dark themes.
- Before/after screenshots at 390px and 1440px are in the CI artifact attached to run #876 (artifact: `sight-calculation-validation-reports`).
- SEO check in CI passed for 20 sitemap URLs.
- No calculations, observer state, local storage, offline/service-worker behaviour, routing, global theme tokens, hosting settings or production data were changed.
- Footer intentionally unchanged; its cramped links and self-link remain a separate follow-up.
- Credits sentence and PolyForm Noncommercial License 1.0.0 wording preserved exactly.
- No photographs or third-party visual assets used.

### Scope limitation discovered
- When the pre-existing Accuracy comparison component is expanded, axe reports low-contrast text inside `AccuracyTab`. The component was outside the approved file scope, so its styles were not changed. The About-page axe scan is for the default collapsed view; the disclosure itself is keyboard-tested. A separate `AccuracyTab` contrast audit is recommended.

### Release gates / remaining work
- Cloudflare Worker Build configuration currently includes only `main` in `branch_includes`; the Cloudflare PR bot reports “Preview URL unavailable”. The Vercel bot posts a preview, but Vercel is not the approved hosting target and is not used as evidence. No Cloudflare build settings were changed.
- The approved workflow requires a preview deployment before merging PR #108. Enabling Cloudflare preview builds for `build/integration` or feature branches would change hosting/build configuration and therefore requires owner approval.
- No independent fresh-context reviewer or separate code-review agent is available in this runtime. No independent review is claimed.
- PR #108 remains open and targets `build/integration`. `main` and production have not been changed.
- After preview/review gates are satisfied: merge PR #108 into `build/integration`, open the final integration-to-main PR, complete independent review, then merge and verify production.


## 2026-12-24 — Independent audit of PR #108

### Baseline (verified via GitHub API)
- `main`: `209856aa3730be1b25bcb3a9d48d3cc01fc5a0f0` (pre-#108; production branch unchanged).
- `build/integration`: `a1a3851d819878c67b291f0c03fc28c3a0f36c43`, the PR #108 merge commit; head tree `65f1e125c302fc6cd9b55e4054fc5165e56d5777`.
- PR #108 is fully contained in `build/integration`; no commits after the merge; no open PRs; no unmerged work overwritten.
- Corrects the stale record above: the merged PR head is `65f1e125`, not `7cfdbf4b`, and the covering CI run is 51149717614, not #876 / 51148337812.

### Audit method and limitations
- Full diff review of all 7 changed files against the pre-change implementation; design.md and AGENTS.md conformance; CI and check runs verified via API (verify: success on the merged head tree).
- Local test/lint/build/browser execution was not possible in this runtime (no repository checkout, no browser). CI run 51149717614 is the execution evidence; no test is claimed as locally run.
- Findings: six Minor items recorded in `REVIEW_FINDINGS.md` (IND-108-001 to IND-108-006). No Critical or Major application-code findings.
- Release: PR #108 assessed safe for `build/integration`. The `main` merge remains owner-gated (Cloudflare preview confirmation, then the integration-to-main PR with fresh CI).


## 2026-12-24 — PR #108 audit remediation takeover

### Approved plan source
- The approved six-phase remediation plan and amendments were supplied in the project conversation; no separate remediation plan file was supplied or found.
- Scope: IND-108-002 through IND-108-006. IND-108-001 is already fixed and must remain closed.
- Constraints: preserve calculation logic, storage/local-data semantics, service worker, routing, dependencies unless strictly required, and hosting configuration. Do not touch `main` until final review. Keep Phase 2 contrast correction and Phase 3 axe expansion in the same PR.

### Step 0 — verified baseline
- Default branch: `main` at `209856aa3730be1b25bcb3a9d48d3cc01fc5a0f0`.
- Integration branch: `build/integration` at `6f85e0446aa85caacf502303f807badb85662f40`; parent is `2ffe985530b829ec383a00472c5de9367b015d0b`.
- The two post-audit commits are expected, not drift: `2ffe9855` records the independent audit; `6f85e044` records the audit baseline in this ledger.
- PR #108 is closed and merged into `build/integration` at `a1a3851d819878c67b291f0c03fc28c3a0f36c43`. The merged tree is `65f1e125c302fc6cd9b55e4054fc5165e56d5777`.
- No open PRs exist at takeover. No existing branch named `fix/about-audit-findings` exists. Existing unrelated branches are retained.
- Read `README.md`, `AGENTS.md`, `design.md`, `docs/TESTING.md`, `PROGRESS.md`, `REVIEW_FINDINGS.md`, `package.json`, `.github/workflows/ci.yml`, `src/components/AccuracyTab.tsx`, and `e2e/ui-ux-refinements.spec.ts`. `CLAUDE.md` is absent (also recorded by the earlier takeover audit).
- The CI workflow triggers on all pull requests, pushes to `main`, and manual dispatch. It does not trigger on pushes to `build/integration`; no trigger change is required for PR verification.
- Current integration HEAD has no GitHub Actions CI run. Its checks are Cloudflare Workers Build success and Vercel feedback status only. This is a documentation-only head and is not represented as application-tested.
- PR #108's exact merged tree has successful GitHub Actions `verify` check run 157966719126 (workflow run 51149717614), plus successful Cloudflare Workers Build check run 157966883910. This verifies the application tree before the two documentation-only commits.
- Cloudflare's existing PR #108 preview was deployed from commit `65f1e125` at `https://7b6e4ec3-helm-almanac.alfredpanakkal.workers.dev`. This is eligible for baseline visual verification only; it does not verify subsequent remediation code.
- Local checkout/dependency installation and local test, lint, type-check and build commands were attempted but could not run: the runtime cannot resolve `github.com` (git clone failed with DNS resolution error). Do not claim local commands passed. GitHub Actions on each remediation PR will provide executable verification.
- The package scripts are `bun run test`, `bun run lint` (TypeScript check; no ESLint script), `bun run build`, `bun run test:e2e`, and `bun run perf:lighthouse`. CI uses Bun 1.4.4 and Node 22.
- Baseline source inspection identifies the likely contrast failures: `AccuracyTab.tsx` uses fixed `text-slate-700` on theme-dependent card surfaces and `text-[var(--accent-green)]` on fixed `bg-emerald-50`. Calculated example ratios: slate-700 on dark card 1.70:1; accent-green light token on emerald-50 1.14:1. These values fail WCAG AA for normal text. Confirm all affected rendered pairs in browser tests before changing styles.

### Phase status at takeover
| Phase | Status | Evidence / remaining work |
|---|---|---|
| 0. Repository takeover and baseline | Done | Repository, branch, PR, docs, scripts, CI triggers and current checks inspected. Local clone and commands blocked by DNS; exact limitation recorded above. |
| 1. Baseline/progress record | Partial | This record is committed on a dedicated docs branch; phase closes after PR CI passes and the docs PR merges into `build/integration`. |
| 2. Accuracy contrast correction | Not started | Add failing computed-contrast regression assertions first; fix theme-aware text/surface pairs; record measured ratios in both themes. |
| 3. Expanded accessibility coverage | Not started | Same PR as Phase 2. Reuse `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`; scan About collapsed/expanded and standalone Accuracy. Preserve keyboard/reduced-motion assertions; do not duplicate existing reopen coverage. |
| 4. Cloudflare visual verification | Partial | Existing PR #108 preview is available for baseline. New feature-branch preview availability must be checked; if unavailable, owner performs manual mobile/desktop QA. No Cloudflare build configuration changes without owner approval. |
| 5. CI shell hardening | Not started | Preserve PR event guard, shallow `git fetch --depth=1`, and `FETCH_HEAD`; pass base ref through a quoted environment variable. |
| 6. Playwright selector hardening | Not started | Use role/name locators for Help and `getByRole('button', { name: /comparison tools/ }).locator('svg')` for chevron before adding any test ID. |
| Final whole-codebase review and main release | Not started | Requires final integration PR, fresh-context independent review if a reviewer tool becomes available, full checks, findings ledger, merge approval per execution brief, and production verification. |

### Execution decisions
- Ruling: Use the supplied conversation plan as the authoritative remediation spec because no standalone plan file was provided — this avoids inventing a new scope; cost if wrong: a later-discovered plan file may add requirements.
- Ruling: Treat `2ffe9855` and `6f85e044` as expected post-audit documentation commits — they are the exact audit and progress-record commits; cost if wrong: unrecorded code drift would be missed, so every implementation PR will be diffed from this exact head.
- Ruling: No local tests can be run until a repository checkout is available; use PR CI as execution evidence and state this limitation — no success is inferred from the earlier PR #108 CI; cost if wrong: environment-specific failures are only discovered in CI.
- Ruling: Keep contrast and expanded axe coverage in one PR, despite the per-phase PR preference, because the approved amendments explicitly make Phase 3 dependent on Phase 2 and forbid independent merge.
- Ruling: Do not change Cloudflare Workers branch configuration. Use an existing matching preview when exact commit identity is proven; otherwise record preview unavailability and require owner manual QA.


## 2026-12-24 — Phase 5 CI shell hardening

- Started independent Phase 5 on `fix/ci-base-ref-shell`, based on the post-Phase-1 integration head `161a431b`.
- Preserved the existing `if: github.event_name == 'pull_request'` guard, `git fetch origin` with `--depth=1`, and subsequent `FETCH_HEAD` worktree behaviour.
- Changed only the source of the base ref: GitHub context is passed through the step's `BASE_REF` environment variable and quoted as `"$BASE_REF"` in the shell.
- Phase 5 status: Partial pending PR CI, Cloudflare preview build, review and merge.


## 2026-12-24 — Phase 5 complete; Phase 6 selector hardening

- Phase 5 complete: PR #111 merged into `build/integration` at `9ee7bd374209db6c92e6c711ec268db19ab0fe89`. Fresh PR CI run #884 passed; Cloudflare Workers Build deployed the exact PR head successfully. The PR-base fetch step executed with the new quoted `BASE_REF` environment variable while preserving the pull-request guard and `FETCH_HEAD` flow.
- Phase 6 started on `fix/stable-about-e2e-selectors`, based on the updated integration head.
- Replaced both positional/text-filtered Help selectors with the named `Mobile workspaces` navigation and exact Help button role/name.
- Replaced the positional chevron SVG selector with the role-based `Open comparison tools` button and its child SVG, as approved.
- No test IDs were added because semantic locators are sufficient.
- Phase 6 status: Partial pending PR CI, Cloudflare Workers Build, review and merge.


## 2026-12-24 — PR #108 audit remediation status

### Phase 2–3 — Implementation complete; integration merge owner-gated
- Branch: `fix/about-audit-findings`; PR #110 current head and integration-sync merge commit: `902ab49441f2ddc05bab63db9dab3495b2517fda`. The code changes originated in `e13ed578`; the merge commit brings in completed Phase 5–6 integration changes without expanding the PR diff.
- Fresh CI run #885 passed on the exact current PR head: 580/580 unit tests, TypeScript, production build, 41/41 Playwright E2E tests, SEO validation and Lighthouse mobile audit.
- Cloudflare Workers Build succeeded for the exact current PR head. Preview: `https://94934ee3-helm-almanac.alfredpanakkal.workers.dev`.
- Phase 2 fixes: theme-aware semantic text colours, primary-button foreground from `--on-primary`, removed low-opacity placeholder text, and a named keyboard-focusable Accuracy comparison region with visible focus outline.
- Phase 3 coverage: collapsed About, expanded About and Accuracy component root scanned with `wcag2a`, `wcag2aa`, `wcag21a`, and `wcag21aa`; zero axe violations in light and dark themes. The contrast test covers empty and evaluated manual-result states.
- Measured ratios: ink/card 16.30:1 light / 14.89:1 dark; ink-soft/paper-dim 5.28:1 / 6.57:1; brass/paper-dim 5.59:1 / 8.79:1; on-primary/brass 6.29:1 / 10.13:1; accent-red/paper-dim 5.84:1 / 6.50:1. Minimum measured normal-text ratio: 5.28:1. Large-text threshold of 3:1 is asserted separately.
- Additional accessibility defect discovered by the expanded scan: the horizontal comparison table was not keyboard-focusable. Fixed and covered by E2E.

### Phase 4 — Visual verification
- Cloudflare preview deployment exists for the exact PR head and the Workers Build succeeded.
- Status: Partial — owner must manually inspect desktop/mobile and light/dark rendering. This runtime cannot claim visual inspection of the preview.

### Phase 5–6 — Complete
- Phase 5: PR #111 merged into `build/integration` at `9ee7bd374209db6c92e6c711ec268db19ab0fe89`; CI #882 and Cloudflare Workers Build passed.
- Phase 6: PR #112 merged into `build/integration` at `c6b1a9584c81aa8ef554a171a2134ca05136a5e1`; CI #884 and Cloudflare Workers Build passed.
- Phase 6 selectors use the named `Mobile workspaces` navigation, exact Help button role/name, and the role-based `Open comparison tools` button's child SVG.

### Final review and limitations
- Read-only author review covered repository instructions, README/architecture, package/dependency metadata, app shell, routing, local storage and backup restore, service worker/offline caching, Accuracy/About UI, CI workflow, Cloudflare config and SEO checks.
- No Critical or Major application-code issue was identified in the reviewed surfaces. No production calculation, storage, service-worker, routing, dependency or hosting changes were made.
- Local install/tests could not run because this runtime cannot resolve GitHub; GitHub Actions is the execution evidence.
- No connected browser, subagent, `/code-review`, or `/security-review` command is available. Parallel's independent attempt could not retrieve the PR diff/repository, so it is not counted as a clean independent review. GitHub security-alert endpoints were not exposed by the connected GitHub tool; no claim is made that Dependabot/secret-scanning alerts are clear.
- `main` remains untouched. PR #110 is not merged pending owner visual QA.


## 2026-12-24 — Phase 2–3 merge and final release handoff

- PR #110 merged into `build/integration` at `b9190da5eaf1136cc7aa029845f1d279a1f5a7f9`. This supersedes earlier entries that described PR #110 as open.
- Exact PR head `9a122c5cb274aff750b2edccb0969cd1f6324c3d` passed GitHub Actions run #886 (workflow run ID `51581198498`): dependency installation, 580 unit tests, TypeScript check, production build, Playwright offline/constrained-network suite, Lighthouse mobile audit and report upload all succeeded.
- Cloudflare Workers Build deployed the exact PR head. Preview URL: `https://588793d7-helm-almanac.alfredpanakkal.workers.dev`. This proves a successful preview deployment, not manual visual acceptance.
- Phase 2 (Accuracy contrast remediation) and Phase 3 (expanded axe/contrast coverage and keyboard-scroll accessibility) are complete and merged. IND-108-002, IND-108-003 and IND-108-007 are fixed.
- Phase 5 (CI shell hardening) remains complete via PR #111; Phase 6 (stable semantic Playwright selectors) remains complete via PR #112.
- Phase 4 is **Partial**: exact Cloudflare preview deployment is confirmed, but desktop/mobile and light/dark manual visual inspection is not verified. The connected browser requires its originating browser context; Firecrawl screenshot verification was unavailable because the connected account had insufficient credits. No manual visual QA is claimed.
- Step 0 current branch comparison: `build/integration` is 25 commits ahead of `main`, 0 behind; the merge base is `209856aa3730be1b25bcb3a9d48d3cc01fc5a0f0`. The main branch remains untouched.
- Local dependency installation and local test/lint/build commands remain unavailable because this runtime cannot resolve GitHub DNS. CI run #886 is the fresh executable verification evidence.
- No independent subagent/reviewer, `/code-review`, or `/security-review` command is exposed. The available reviewer attempt could not retrieve repository source; it is not counted as independent review. GitHub security-alert endpoints are unavailable, so Dependabot and secret-scanning status remains unverified.
- Next: complete the final whole-codebase review as a documented author self-review, open the integration-to-main PR, collect its CI and Cloudflare preview results, and keep the final PR open while the manual visual and independent-review gates remain unresolved. Do not claim production has these changes.


## 2026-12-24 — Final PR tracking

- Documentation status PR #113: https://github.com/alfredpanakkal/Helm-Almanac/pull/113. Cloudflare preview deployed for head `4099dbd` at `https://81820aa4-helm-almanac.alfredpanakkal.workers.dev` (build `9f1ba03d-cb47-49f3-86e8-b50c99e5de80`, success). CI run #887 passed unit tests, TypeScript, production build and Playwright; Lighthouse was still running at this update.
- Final integration-to-main PR #114 opened: https://github.com/alfredpanakkal/Helm-Almanac/pull/114. Initial exact head `b9190da5` has CI run #888 in progress and a deployed Cloudflare preview at `https://e75a824a-helm-almanac.alfredpanakkal.workers.dev`.
- Final PR is intentionally not merged until a fresh independent whole-codebase review and manual preview visual QA can be completed. `main` remains untouched.


## 2026-12-24 — Phase 4 visual artifact stabilization

- Finding `VIS-001` (Minor) discovered during author review of CI screenshot artifacts: the desktop About screenshot was captured during the 220 ms `animate-fadeIn` transition, producing a transient low-opacity image. The test waited for visibility but not the end of the animation.
- Fix added to the Phase 4 PR: wait for the About root's computed opacity to reach `1` before before/after captures and before theme-specific checks; capture expanded Accuracy states in both light and dark themes at 390 px.
- About screenshot capture was found to occur before the 220 ms fade-in completed. The 1440 px CI screenshot artifacts showed transiently reduced opacity even though the live layout and contrast checks passed.
- Phase 4 follow-up: stabilize screenshot capture by waiting for the About root opacity to reach 1, and add expanded Accuracy screenshots in light and dark themes. This is a test-artifact reliability change; no app runtime behavior changes.
- Verification pending on the updated PR head. Do not mark Phase 4 Done until the new screenshots are reviewed and CI/Lighthouse/Cloudflare preview pass.


## 2026-12-24 — Autonomous takeover revalidation

### Plan authority
- The request's INPUTS retained the placeholder `[PUT PLAN FILE PATH HERE]`; no plan path or pasted plan was supplied.
- Repository search found one implementation plan: `docs/superpowers/plans/2026-12-15-mobile-navigation-shell.md`, with its matching design spec. That plan's two tasks (responsive mobile shell and regression coverage) were delivered in PR #90, merged to `main` on 2026-12-15 at `acb777927a8e4c435dd0ff138844f2afe1f74ab0`. The plan's final verification was completed in that PR's CI. No remaining task is defined by that plan.
- Ruling: use that sole repository plan as the plan authority and mark its tasks Done; do not reconstruct additional phases from older progress history because the request explicitly says not to use earlier plans unless written in the selected plan. The current PR #114 is an already-open release integration effort, not an additional phase in that plan. Its existing release gates are still being resolved.

### Step 0 — current repository state
- Repository: `alfredpanakkal/Helm-Almanac`; default branch: `main`.
- `build/integration` is 34 commits ahead of `main`, 0 behind. `main` remains at `209856aa3730be1b25bcb3a9d48d3cc01fc5a0f0`.
- PR #113 merged into `build/integration` at `3259af0978a409da01b206cc05bebd2f704896a0`.
- PR #114 remains open, base `main`, head `3259af0978a409da01b206cc05bebd2f704896a0`.
- Only open PR at this revalidation: #114.
- `README.md`, `AGENTS.md`, architecture, testing, deployment, feature inventory, regression checklist, `PROGRESS.md`, `REVIEW_FINDINGS.md`, CI workflow and the existing plan/spec were read. `CLAUDE.md` and root `PLAN.md` are absent.
- CI triggers on all pull requests, pushes to `main`, and manual dispatch; PR verification is configured.
- Local baseline: `git clone --depth 1 --branch build/integration https://github.com/alfredpanakkal/Helm-Almanac.git /tmp/helm-almanac` failed with `Could not resolve host: github.com`. Therefore local install, test, lint, type-check and build could not be run. Do not claim local verification.
- Latest PR #114 workflow run #51620250148 failed after dependency install, unit tests, TypeScript and production build passed. Playwright: 40 passed, 1 failed. Failure: `capture base-branch About baseline screenshots before the change` expected `[data-about-root]` on the base branch, but that marker exists only in the integration change and not in the base-branch About component. Lighthouse was skipped because Playwright failed. Full job log and uploaded artifact are available from run #51620250148 (artifact ID 17782940853).

### Plan phase status
| Plan phase/task | Status | Evidence |
|---|---|---|
| Task 1 — Responsive mobile shell | Done | PR #90 merged to main; responsive mobile shell is present in the current source. |
| Task 2 — Regression coverage | Done | PR #90 merged to main with responsive E2E coverage. |
| Final verification | Done for the plan | PR #90 CI passed its verification gates. |

### Active release work (existing PR #114; outside the selected plan)
- Root cause of the current CI failure is a baseline-test selector coupled to a marker introduced by the change under test. The base branch's About component uses the shared `.animate-fadeIn` wrapper but does not have `data-about-root`.
- Created `fix/about-baseline-screenshot-selector` from `build/integration`.
- Applied a test-only correction in `e2e/ui-ux-refinements.spec.ts`: wait for the About heading, then locate its shared `.animate-fadeIn` ancestor and wait for opacity 1. This preserves the intended screenshot timing check while remaining compatible with the base branch.
- The existing failing CI run is the RED evidence. GREEN evidence is pending a new PR CI run.
- Next: open a focused PR to `build/integration`, wait for full CI and Cloudflare preview, merge only if gates pass, then allow PR #114 to update and rerun.
- Independent whole-codebase review, manual desktop/mobile light/dark visual acceptance, and security-alert status remain unverified. No independent reviewer or `/code-review`/`/security-review` command is exposed in this runtime; GitHub security-alert endpoints are not exposed either. Do not claim these gates passed.


## 2026-12-24 — PR #115 merged; final integration verification refreshed

- PR #115 (test: make About baseline screenshot wait compatible) merged into build/integration at cbe037552d5198a5fb90c948127f407b4b1dbf91.
- Exact PR #115 head: f531209b63a238a7c71cb7729283f3fce74d5f9d.
- CI run #893 / run ID 51625922562 passed: 580 unit tests, TypeScript check, production build, all 41 Playwright tests, Lighthouse mobile audit and report upload.
- Lighthouse scores from the uploaded report: Performance 99, Accessibility 100, Best Practices 100, SEO 100; LCP 2.08 s, TBT 60 ms, CLS 0.
- Cloudflare Workers preview deployed the exact PR #115 head at https://35224dd5-helm-almanac.alfredpanakkal.workers.dev.
- Screenshot artifacts from run #893 were inspected: About at 390 px and 1440 px, plus expanded Accuracy at 390 px in light and dark themes. The screenshots show the intended reading hierarchy, single-column mobile layout, visible safety copy, and readable light/dark comparison surfaces. This is CI screenshot inspection, not a real-device browser walkthrough.
- Finding REL-001 is fixed and verified: the base-branch screenshot test now waits for the About heading and its shared .animate-fadeIn wrapper rather than a marker absent from the base branch.
- The final integration PR #114 automatically advanced to head cbe037552d5198a5fb90c948127f407b4b1dbf91. Its new CI run must complete before release.
- build/integration is now 38 commits ahead of main, 0 behind. main remains unchanged at 209856aa3730be1b25bcb3a9d48d3cc01fc5a0f0.

### Remaining final release gates
1. Fresh PR #114 CI and Cloudflare preview for the exact updated integration head.
2. Independent whole-codebase review by a reviewer who did not author the changes. No subagent, independent reviewer, /code-review or /security-review capability is exposed in this runtime; author self-review is not a substitute.
3. Real-device/manual browser walkthrough remains unverified. CI screenshot artifacts were reviewed, but no interactive browser context is available; the connected Browser tool requires its originating browser context.
4. GitHub Dependabot and secret-scanning alert status remains unverified because the connected GitHub tools do not expose those endpoints.
5. Merge PR #114 into main, then verify the exact production Cloudflare deployment and main user flows only after the independent-review gate is resolved.

No plan implementation task remains in the sole repository plan. The remaining work is the existing release integration and its final gates, not a newly inferred feature phase.


## 2026-12-24 — PR #114 exact-head verification and visual artifact review

- PR #114 exact integration head cbe037552d5198a5fb90c948127f407b4b1dbf91 passed CI run #894 / run ID 51626860104: 580 unit tests, TypeScript, production build, all 41 Playwright tests, Lighthouse and report upload.
- Lighthouse scores: Performance 99, Accessibility 100, Best Practices 100, SEO 100; LCP 2.04 s, TBT 22 ms, CLS 0.
- Cloudflare Workers preview deployed the exact PR #114 head at https://596920ea-helm-almanac.alfredpanakkal.workers.dev.
- Reviewed PR #114 CI screenshots comparing the main baseline and integration result at 390 px; also reviewed the 1440 px About result and expanded Accuracy light/dark captures at 390 px. The new About page has the intended one-column reading order, visible safety copy and clear action hierarchy; the baseline comparison confirms removal of the prior card-heavy layout. No obvious clipped text or horizontal overflow appears in the captures.
- This is screenshot artifact inspection, not a real-device or interactive browser walkthrough. The connected Browser tool still requires the originating browser context.
- PR #116 CI run #895 passed on its current docs head; its Cloudflare preview deployed at https://fd702e59-helm-almanac.alfredpanakkal.workers.dev.
- After PR #116 merges, PR #114 must run once more against the final updated integration head. Do not merge to main until the independent reviewer gate is resolved.


## 2026-12-26 — Unified monogram branding implementation

- User uploaded the approved asset package directly to `main` in commit `aa43e34b4c045a6548b6c247f11fd126f125b3b3`. Black/white master PNG/SVG variants are present in `public/branding/`; browser/install icons are in `public/icons/`.
- Confirmed no existing PWA manifest. Added distinct `public/site.webmanifest`; left Vite `/manifest.json` and service-worker caching untouched.
- Integrated the current main branch into the existing single PR branch with a two-parent merge commit, preserving both histories.
- Header selects supplied black/white SVG based on existing `data-theme`; `HELM.ALMANAC` remains unchanged.
- Browser favicon, Apple touch icon and PWA references use the actual uploaded asset paths.
- Tests now validate the real `/branding/` and `/icons/` paths, manifest, theme selector and asset existence.
- Two 2-byte placeholders (`public/branding/a.txt`, `public/icons/A`) were found and left untouched; neither is referenced.
- No calculation, saved-data, storage, backup/restore, service-worker, hosting or environment behavior was changed.
- CI, visual theme inspection, offline verification and exact-head Cloudflare preview checks remain pending.


## 2026-12-27 — Android migration takeover (authoritative plan)

### Plan authority and document reconciliation
- Execution source: `docs/ANDROID-MIGRATION-PLAN.md`. It is the sole source of implementation scope for this programme.
- Older sections in this file record earlier mobile-web, offline, content-discovery and branding work. They are retained as historical evidence; they are not additional Android phases.
- `AGENTS.md`, `README.md`, `docs/ARCHITECTURE.md` and `docs/DATA-AND-STORAGE.md` describe the current product as browser-only. This conflicts with the approved Android target in the Android plan. Per plan authority, the Android plan governs this work. Preserve the existing local-first/no-backend constraints and keep Cloudflare web deployment independent.
- `docs/DATA-AND-STORAGE.md` and `docs/STORAGE-MAP.md` document backup v3 as current, with v1 and v2 import support. The Android plan requires v1 compatibility; preserve all three existing formats and their documented semantics. No backup-version change is in scope.
- `CLAUDE.md` is absent. `AGENTS.md` is present and was read.

### Repository and PR baseline
- Repository: `alfredpanakkal/Helm-Almanac`; production baseline: `main` at `0f26e9d40f1eb3425fec20a2767f611c0641994a`.
- Existing `build/integration` was at `396bdb3311b8c2a8a167b98073deb0fc71551cf9`, 111 commits behind `main`, with zero commits ahead and no unique changed files. It was fast-forwarded to `main` without force or history rewriting.
- The existing Android plan branch was merged into integration with a two-parent merge commit: `f3e56b2309346995b7758b0780bb4b368474e3c9`.
- PR #120 remains the only open PR. Its head branch is mirrored to the integration head after integration commits so all implementation commits are authored on `build/integration` while the existing PR is reused. No duplicate PR or implementation branch was created.
- The CI workflow already triggers on all pull requests, pushes to `main`, and manual dispatch. No workflow trigger change is needed.
- Recent main history and branch refs were inspected; no unmerged unique commits on the old integration branch were discarded.

### Baseline commands and evidence
- Package manager: Bun 1.4.4; CI uses Node 22.
- Existing scripts: `bun install --frozen-lockfile`, `bun run test`, `bun run lint` (TypeScript `tsc --noEmit`), `bun run build` (SEO check, TypeScript, Vite), `bun run test:e2e`, and `bun run perf:lighthouse`. There is no separate ESLint script.
- GitHub Actions run #52060926683 on the initial plan commit completed successfully, including frozen dependency installation, unit tests, type-check, production build, Chromium setup, offline/constrained-network Playwright tests, Lighthouse and report upload.
- After the integration fast-forward/merge, CI run #52061528799 completed successfully on exact commit `f3e56b2309346995b7758b0780bb4b368474e3c9`; all workflow steps passed.
- Vercel preview for the exact integration commit was reported Ready. Cloudflare Workers preview was reported Deployed at `https://f07894d9-helm-almanac.alfredpanakkal.workers.dev`.
- Local `bun install` and local test/lint/build commands were not run: this runtime has no repository checkout/local shell. CI is the available reproducible execution evidence; no local pass is claimed.
- Interactive browser preview verification was not run. The connected Browser tool reports that the originating browser context is required. CI Playwright browser tests did run and pass.

### Architecture inventory
- Repository is React 19 + TypeScript + Vite, with static `dist/` output served by Cloudflare Workers Static Assets.
- No Capacitor dependency, Capacitor configuration, or `android/` project exists at baseline.
- Calculation surfaces include `src/utils/astronomy.ts`, `src/utils/sightCalculations/`, `src/utils/compassError.ts`, `src/utils/celestialNavigation.ts`, and `src/utils/inputValidation.ts`. Existing tests cover astronomy, sight calculations and corrections, compass calculations, celestial navigation, and related restoration paths.
- `src/utils/astronomy.ts` re-exports helpers from `deviceTime.ts`; that module uses JavaScript `Date` and `Intl` only, not `window`, `navigator`, DOM or storage APIs. Keep the compatibility export unless a later phase demonstrates a real platform dependency.
- Browser-only integration is concentrated in UI/bootstrap and storage boundaries: `src/main.tsx` (DOM mount and service-worker registration), `src/App.tsx` (theme/media query and local persistence), `src/components/HeaderControls.tsx` (browser geolocation and online/offline events), `src/utils/storage.ts`, `src/utils/localStore.ts`, `src/utils/backup.ts`, `public/sw.js`, and `src/hooks/useOfflineStatus.ts`.
- Existing storage keys, legacy waypoint migration, backup v1/v2/v3 semantics, and service-worker shell/lazy-feature caching were inspected. Preserve them as specified in the Android plan.

### Phase status at takeover
| Phase | Status | Evidence / remaining work |
|---|---|---|
| Phase 0 — Baseline and repository reconnaissance | Done | Repository instructions/docs, package scripts, Vite/Wrangler, app entry, storage/backup, service worker, branch history, open PRs and CI baseline inspected. CI #52061528799 passed on exact integration commit. |
| Phase 1 — Calculation-core boundary and regression lock | Not started | Add an import-boundary regression test and verify existing known-answer coverage; only isolate actual browser coupling if found. |
| Phase 2 — Platform services and data compatibility | Not started | Define minimal web/native adapters; preserve synchronous web storage and backup v1/v2/v3. |
| Phase 3 — Mobile web and accessibility | Not started | Audit and fix only reproducible issues. |
| Phase 4 — Offline and lifecycle reliability | Not started | Add lifecycle/update/recovery coverage without regressing existing service-worker behaviour. |
| Phase 5 — Capacitor and Android project | Not started | Add compatible Capacitor toolchain and local bundled Android project; keep Wrangler independent. |
| Phase 6 — Native Android integration | Not started | Add only necessary official plugins and native backup/share/back/system UI support. |
| Phase 7 — Device verification | Not started | Physical device/emulator evidence remains required; availability not yet established. |
| Phase 8 — Release engineering | Not started | Signed AAB requires a release signing key/credentials; none have been supplied. Follow the plan and do not invent or expose signing secrets. |

### Phase 0 outcome
- Phase 0 is complete based on repository inspection and exact-head CI evidence.
- Resume at Phase 1.
- No application source, user data, production deployment, domain, hosting setting, environment variable, or secret was changed during Phase 0.


## Phase 1 — Calculation-core boundary and regression lock (complete)

### Steps and verification
1. Map calculation modules and imports; verify they do not depend on UI, storage, DOM, browser navigation, or Capacitor.
2. Review existing known-answer coverage before changing any import:
   - Astronomy: `tests/astronomy.test.ts` (J2000 and USNO reference values, coordinate conversions, invalid dates, polar cases).
   - Sight reduction: `tests/sight-intercept-method.test.ts`, correction/meridian/reverse/round-trip test files (worked values, signs, edge cases and inverse consistency).
   - Compass: `tests/compass-error.test.ts` (bridge example, signed variation, wrap-around and validation).
   - Celestial geometry: `tests/celestial-navigation.test.ts` (independent spherical geometry cross-checks and singularities).
3. Add a Node subprocess regression guard that imports the pure calculation modules with `window`, `document`, `localStorage` and `navigator` unavailable.
4. Run the complete CI verification: frozen Bun install, unit tests, TypeScript, production build/SEO, Playwright offline/constrained-network tests and Lighthouse.
5. Remove a platform dependency only if the import audit demonstrates a real dependency; preserve public compatibility exports.

### Initial findings
- The calculation modules are already separated from UI and browser storage. The `deviceTime.ts` helpers re-exported from `astronomy.ts` use only JavaScript `Date` and `Intl`; they do not access browser globals and are safe to retain as compatibility exports.
- No formula, result contract or import has been changed.
- The architecture guard is a regression assertion for an already-satisfied boundary, not a fix for an existing failure. Its first CI result will confirm whether the modules load in the browser-free Node process.


### Phase 1 completion — calculation-core boundary

- Added `tests/calculation-core-boundary.test.ts`. It starts a fresh Node/tsx process, removes browser globals (`window`, `document`, `localStorage`, `navigator`), then imports the astronomy, all calculation modules under `sightCalculations/`, compass, celestial-navigation geometry and input-validation modules.
- RED/GREEN decision: no production-code defect was found, so no formula or import change was justified. The new test is a boundary guard for behaviour already satisfied by the current code; it passed on its first CI execution.
- Existing numerical reference coverage was reviewed and retained: J2000/USNO astronomy references, sight worked examples and reverse/round-trip tests, compass sign/wrap-around tests, and independent celestial-geometry comparisons.
- `deviceTime.ts` uses only JavaScript `Date` and `Intl`; its compatibility re-export from `astronomy.ts` is not browser coupling and remains unchanged.
- Exact-head CI #52062652703 passed: 599 unit tests (599 passed, 0 failed), TypeScript, SEO/production build, 41 Playwright tests, Lighthouse assertions and artifact upload.
- Vercel preview reported Ready. Cloudflare deployed the exact commit at `https://3efa636c-helm-almanac.alfredpanakkal.workers.dev`.
- Interactive manual browser preview was not possible because the connected Browser tool requires the originating browser context. The direct web fetch also could not access the Cloudflare preview URL. Do not report manual browser verification as passed.
- No formulas, result contracts, storage, backup, service worker, web deployment or runtime behaviour changed.
- **Phase 1 complete.** Next: Phase 2 — platform services and data compatibility.


## Phase 2 — Platform services and data compatibility (complete)

### Steps and verification
1. Define typed, narrow platform ports for synchronous key/value storage, device time, geolocation, backup file selection/export, sharing, and app lifecycle.
2. Implement a browser adapter as the default. Keep `localStorage` synchronous and use it unchanged inside Capacitor WebView; do not add Preferences or migrate stored data.
3. Route existing storage, backup, device-time and geolocation call sites through the adapter while preserving current UI behaviour.
4. Preserve backup v1/v2/v3 validation, replacement rules, rollback behaviour, the 5 MB import limit, and every storage key/record shape.
5. Add tests for storage sync semantics, geolocation success/unavailable cases, backup selection/size/export, share delegation and lifecycle events.
6. Run the full CI suite and inspect the phase diff for unintended changes.

### Initial decisions
- Native adapters will be registered during Android bootstrap in a later phase; this phase supplies the contracts and working web defaults.
- Browser `localStorage` remains the canonical synchronous store on both platforms. No native storage plugin is required.
- The existing device-time helper uses standard `Date`/`Intl`; expose it through the platform port without introducing a clock dependency.
- No new dependency is planned for Phase 2.
- The RED test commit below intentionally defines the platform-service contract before implementation.


### Phase 2 verification note — initial UI regression

- The first implementation CI run (#52064012726) passed unit tests, TypeScript and production build but failed one existing Playwright test: `My Helm backup and section controls meet 44px mobile touch targets`. The test locates the Import Backup control as a `label`; replacing the original file-input label with a button changed that expected markup.
- This was a compatibility regression in the UI adaptation, not a platform-service failure. The implementation is being corrected to preserve the original label and hidden file input, while routing the selected `File` through the new `readBackupFile` adapter. No test will be weakened or changed to accept the altered markup.


### Phase 2 completion — platform services and data compatibility

- Added platform contracts and a default web service adapter:
  - `src/platform/types.ts`: synchronous storage, device time, geolocation, backup files, sharing and app lifecycle interfaces.
  - `src/platform/web.ts`: browser implementations.
  - `src/platform/index.ts`: default web registry and native adapter registration point.
- Routed existing local storage access through the synchronous `StoragePort` in `localStore.ts`, `storage.ts` and `backup.ts`. No async storage conversion or native Preferences dependency was introduced.
- Routed device time and geolocation through the platform service in `HeaderControls.tsx`. The web adapter still uses the existing `Date`/`Intl` helper and browser Geolocation API.
- Routed My Helm backup read/export through the adapter while retaining the existing label + hidden file input UI. File size remains capped at 5 MB; backup restore still uses the existing validation/rollback path.
- Backup compatibility remains unchanged: v1, v2 and v3 are accepted; v1 restore retains later-version local data according to the existing restore-key rules. No storage key or record shape changed.
- Added `tests/platform-services.test.ts` covering synchronous storage, geolocation success/unavailable, backup file read/size/export, Web Share delegation and app visibility events.
- No dependencies added. Native adapters are registered in the later Android bootstrap phase; this phase introduces no Capacitor imports into the web bundle.
- CI #52064012726 first failed one existing E2E test because the import control markup had changed from a label to a button. Restored the original markup and kept the test unchanged.
- Exact-head CI #52064353258 passed: 606 unit tests, TypeScript, SEO and Vite production build, all 41 Playwright tests, Lighthouse configured assertions and report upload.
- Phase diff reviewed: no formula, service-worker, backup schema, storage key, Cloudflare or Vite build-contract changes.
- **Phase 2 complete.** Next: Phase 3 — mobile web and accessibility.


## Phase 3 — Mobile web and accessibility (complete)

### Steps and verification
1. Reviewed the existing mobile shell, observer summary/editor, navigation, My Helm actions, calculator controls, tables, viewport metadata, safe-area handling, reduced motion and theme behaviour.
2. Used existing Playwright checks at 320, 390, 768, 1024 and 1440 px. They assert no document horizontal overflow, correct mobile/desktop navigation visibility, 44 px minimum form/touch targets, narrow-screen almanac table scrolling, and reduced-motion behaviour.
3. Reviewed focused E2E checks for My Helm controls, navigation selectors, focus trapping, Escape handling, observer editor accessibility, and light/dark contrast.
4. Ran the complete CI suite and Lighthouse mobile assertions.

### Result
- No reproducible mobile or accessibility defect was found; no CSS or component changes were warranted.
- Exact-head CI #52064933380 passed: 606 unit tests, TypeScript, SEO/production build, 41 Playwright tests, Lighthouse assertions and report upload.
- Vercel preview reported Ready. Cloudflare preview deployed the exact verified code at `https://5ec8d2da-helm-almanac.alfredpanakkal.workers.dev`.
- Manual interactive preview was not available in the current runtime. Automated browser verification passed.
- **Phase 3 complete.** Next: Phase 4 — offline and lifecycle reliability.


## 2026-12-28 — Android migration Phase 4: offline relaunch verification

- Continued the existing single PR #120; no new PR or production/main change.
- Added an end-to-end regression check in `e2e/offline.spec.ts`: save a deviation card, switch the browser context offline, reload the application, confirm the app navigation returns, and verify the saved card remains available and usable by Compass Error.
- First exact-head CI run #52320605904 passed unit tests, TypeScript and production build; Playwright reported 40 passed and 1 failed. The failure was the new test expecting the Almanac tab heading after reload even though My Helm was the active/persisted workspace. The assertion was too specific; the evidence did not establish an application-shell or storage defect.
- Corrected the test to assert that either the mobile or desktop workspace navigation returns after offline reload, then verify the saved deviation card. No production application or service-worker code was changed.
- Correction commit: `dce961ff2709200f72ae235768c0b666fb7343f4`. The existing PR branch was advanced to this commit without force-push.
- Exact-head CI run #52350674111 is queued/running. At the latest check, unit tests, TypeScript and production build had passed; browser-tool installation/Chromium setup was still in progress. Do not mark Phase 4 complete until offline/constrained-network browser tests and Lighthouse complete successfully.
- Next: finish exact-head CI; then add/verify remaining lifecycle and service-worker recovery cases only where coverage gaps are demonstrated. Proceed to Phase 5 only after Phase 4 acceptance passes.
- Constraints remain: local shell/checkout unavailable; no native Android project or installable APK/AAB exists yet. Physical device verification and signed release still require the relevant environment/device and owner-controlled signing credentials.

## 2026-12-30 — Android migration takeover: Step 0 refresh

### Plan authority
- Execution plan: `docs/ANDROID-MIGRATION-PLAN.md` on `build/integration`.
- This is the Android migration programme already tracked by draft PR #120 and is consistent with the existing single-PR delivery workflow.
- `plan.md` on PR #121 is a separate sight-calculation plan. It is not part of this Android migration scope and is not being combined into this PR.
- Preserve the plan's constraints: no calculation formula changes, no storage-key/schema changes, no backend or cloud sync, and no production/hosting changes.

### Repository, branch and PR baseline
- Repository: `alfredpanakkal/Helm-Almanac`; default branch: `main`.
- `main`: `0f26e9d40f1eb3425fec20a2767f611c0641994a`.
- `build/integration`: `7f1a797f308a60d417bc2691f62eecf925ac8453`, 14 commits ahead of `main`, 0 behind.
- Existing PR #120 is the Android implementation PR, open and draft. Its head branch `build/android-capacitor-plan` is identical to `build/integration` at the baseline SHA. Reuse PR #120; do not create another implementation PR.
- PR #121 is a separate documentation-only sight-calculation planning PR. Leave it untouched.
- The CI workflow `.github/workflows/ci.yml` already runs on `pull_request`; no trigger change is needed.
- Repository guidance: `AGENTS.md` and `README.md` read; `CLAUDE.md` is absent. Architecture, storage, Android plan, package scripts and CI workflow inspected.

### Baseline checks
- Package manager: Bun 1.4.4; CI Node.js 22.
- Scripts: `bun run test`, `bun run lint` (TypeScript `tsc --noEmit`), `bun run build` (SEO check, TypeScript and Vite), `bun run test:e2e`, and `bun run perf:lighthouse`. There is no separate ESLint script.
- Main CI run #946 on `0f26e9d`: dependency installation, unit tests, type-check, production build, offline/constrained-network Playwright and Lighthouse all passed.
- Latest PR #120 CI run #959 on `7f1a797f`: dependency installation, unit tests, type-check and production build passed; Playwright failed 1 test (40 passed, 1 failed); Lighthouse was skipped because Playwright failed.
- Failure: `e2e/offline.spec.ts`, “My Helm saves a deviation card and Compass Error uses it as the reference”. After switching offline and reloading, the test timed out waiting for the Compass Error button.
- Initial diagnosis: the test loads My Helm, but does not visit the lazy-loaded Compass workspace before going offline. The service worker precaches the app shell and Almanac on first visit; other lazy features are deferred until visited or explicitly downloaded. This appears to be a test setup/coverage mismatch, not yet a confirmed production defect. Phase 4 must verify the feature is cached before asserting it works offline.
- Local clone, dependency installation and local test/lint/build commands were not run because this runtime has no repository checkout/local shell. CI is the executable verification source; no local pass is claimed.
- PR #121 CI #961 was still running during this audit; it is unrelated to the Android implementation baseline.

### Phase status at refreshed takeover
| Phase | Status | Evidence / remaining work |
|---|---|---|
| 0 — Baseline and repository reconnaissance | Done | This refreshed audit records the exact current branches, PRs, plan, scripts, CI workflow and baseline results. |
| 1 — Calculation-core boundary and regression lock | Done | `tests/calculation-core-boundary.test.ts`; exact-head CI #52062652703 passed. No formulas changed. |
| 2 — Platform services and data compatibility | Done | Web platform ports/adapters and backup/storage compatibility tests; exact-head CI #52064353258 passed. |
| 3 — Mobile web and accessibility | Done | Responsive/theme/accessibility audit; exact-head CI #52064933380 passed. |
| 4 — Offline and lifecycle reliability | Partial | CI #959 has one E2E failure described above. Verify cached lazy-feature offline behaviour, update activation, failed installation/recovery and saved-data preservation; Android packaged-bundle checks remain dependent on Phase 5. |
| 5 — Capacitor and Android project | Not started | No Capacitor packages/configuration or `android/` project exists at baseline. |
| 6 — Native Android integration | Not started | Native adapters/plugins and app lifecycle/back/file/share integration remain. |
| 7 — Device verification | Not started | Emulator/physical-device evidence remains required. |
| 8 — Release engineering | Not started | Release AAB/signature verification remains; no signing credentials are available in this runtime. |

### Step 0 outcome
- Step 0 is complete. Resume at Phase 4, the first phase not marked Done.
- No application source, user data, production deployment, hosting setting, domain, environment variable or secret was changed during this refreshed audit.
- Next action: make the existing offline regression test establish that Compass Error has been loaded/cached while online before testing its use after offline relaunch. Keep the test's offline persistence assertions intact.

## 2026-12-30 — Phase 4 browser offline/lifecycle verification

- Phase 4 browser-side implementation checkpoint: complete; overall Phase 4 remains **Partial** until Android packaged-bundle and native lifecycle checks become possible in Phases 5 and 6.
- Changed `e2e/offline.spec.ts` so the deviation-card persistence test opens Compass Error while online before switching offline. This makes the test's precondition explicit: it verifies an already-cached lazy feature offline, rather than assuming an unvisited lazy chunk is available.
- This is a test setup correction supported by the service-worker design: first visit precaches the app shell and Almanac; other lazy chunks are cached when visited or explicitly downloaded.
- The test continues to reload offline, reopen My Helm, verify the saved deviation card, and verify Compass Error uses the persisted card.
- Existing service-worker unit tests cover shell/Almanac precache, deferred lazy assets, explicit full-feature prefetch, pause/resume, failed-download retry, failed shell/required-asset installation retaining the prior cache, explicit update activation, first-request runtime caching, and exclusion of JSON/API/navigation documents.
- Existing offline-status tests cover service-worker controller changes and reload after an update.
- Commit: `fdd1c5bade54ff2ddc2e5d8c2adb2019dcd2a7ca` (`Phase 4: cache Compass before offline persistence check`).
- Exact-head CI run #963: passed. Unit tests passed; TypeScript type-check passed; production build passed; Playwright passed **41/41**; Lighthouse mobile audit and configured assertions passed; reports uploaded as artifact `sight-calculation-validation-reports`.
- Vercel preview for the exact commit was `READY`: `helmalmanac-git-build-android-capacitor-plan-helm-alpha.vercel.app`. Interactive Firecrawl browser session timed out before page interaction; this is not counted as manual preview verification. CI Playwright remains the browser evidence.
- Cloudflare preview status comment still referenced the prior commit `7f1a797`; no current Cloudflare preview for `fdd1c5b` was confirmed at this checkpoint.
- No service-worker source, calculation formula, storage key, backup schema, or production setting changed.
- Next: proceed to Phase 5 (Capacitor/Android project). Revisit the Android-specific Phase 4 checks after the packaged project and native lifecycle integration exist.

## 2026-12-30 — Phase 5 start: Capacitor and Android project

### Phase plan and verification
1. Add the Capacitor core, CLI and Android platform at one pinned major/version.
2. Configure the native shell to use only the existing Vite `dist/` output; add a regression test that forbids a remote `server.url`.
3. Add the Android project from the official Capacitor template, with the app's existing monogram, stable package namespace, no OS cloud backup, and no unnecessary permissions.
4. Add a local-bundle verification script and Android build/sync commands.
5. Add a separate Android debug-build CI job; retain the existing web CI and Cloudflare build unchanged.
6. Verify clean-checkout sync, local packaged assets, debug APK compilation, and exact-head CI.

### Toolchain decision
- Selected Capacitor **9.2.1**, matching the official `ionic-team/capacitor` tag `9.2.1`.
- Capacitor 9 requires Node.js 24+; Android template uses JDK 21, Gradle 9.8.2, Android Gradle Plugin 9.4.1, compile/target SDK 36, and min SDK 26.
- Android CI uses Node 24 and Java 21. Existing web verification remains on Node 22 to isolate the toolchain change.
- References: https://capacitorjs.com/docs/updating/9-0 and https://capacitorjs.com/docs/android.
- Provisional Android application ID: `com.helmology.almanac`, derived from the project's owned `helmology.com` domain. This must be confirmed before a public release; no Play Store release will be performed in this PR.
- Android `allowBackup` is set to false so Android OS cloud backup does not bypass the app's local-only data policy. User-controlled backup remains through the app's existing export/import workflow.
- No new platform permissions beyond INTERNET are added in this phase. Native permissions/plugins are considered in Phase 6 only when required.

### Implementation status
- Phase 5 is **Partial / in progress**.
- The first scaffold commit adds Capacitor 9.2.1, local `dist/` configuration, an Android project based on the official 9.2.1 template, local-bundle tests, Android debug CI, and build documentation.
- The current `bun.lock` must be regenerated by Bun 1.4.4 after adding the three Capacitor packages. A temporary push-only bootstrap workflow will generate it and export the two Capacitor-generated Gradle integration files. That temporary workflow will be removed immediately after the artifacts are imported; final PR CI continues to use `bun install --frozen-lockfile`.
- No release signing material, secrets, production environment settings, hosting configuration, domain settings, database schema, or user data are changed.
- Preview verification at commit `559613c`: Vercel deployment Ready; mobile 390×844 screenshot loaded the Almanac screen; desktop browser interaction opened My Helm and Compass Error with no reported errors. The separate mobile interaction session timed out, so mobile interactions are not claimed.

### Phase 5 bootstrap attempt 1
- Commit `2ac81e72b7d39a6752c3e0b3944925a0b7353015` added the initial Capacitor scaffold and Android build workflows.
- Android Bootstrap run #1 failed before dependency installation or project build. The `android-actions/setup-android@v3` action attempted to install the retired SDK package `tools`, which the current SDK repository no longer provides (exit code 1).
- The failure is in runner setup, not the application or Gradle project. No unit tests, web build, Android sync or APK build ran in this attempt.
- Corrective action: remove that action and use the Android SDK already preinstalled on GitHub's `ubuntu-24.04` runner; locate `sdkmanager`, accept licences and install API 37/build-tools 37.0.0 directly. The workflow remains read-only and uses no secrets.

### Phase 5 bootstrap attempt 2
- The Android SDK setup action was removed, but the replacement licence-acceptance pipeline failed: the runner uses `set -o pipefail`, and `yes` receives SIGPIPE after `sdkmanager --licenses` has accepted the available licences and closes stdin. The shell treated that expected broken pipe as a failure; SDK package installation and Android compilation did not run.
- The same commit's Cloudflare Workers build also failed at `bun install --frozen-lockfile`, exactly because `package.json` now includes Capacitor packages while `bun.lock` is intentionally awaiting regeneration. Cloudflare logs confirm the lock mismatch; no Worker deployment was created.
- Corrective action: disable `pipefail` only around the licence-acceptance pipeline, restore it immediately afterward, and upgrade the Android workflow actions to their Node 24-compatible v5 releases. Keep the frozen lockfile check in the final CI unchanged.

### Phase 5 bootstrap attempt 3
- The Android SDK manager and licence step now ran correctly, but the SDK repository reported `platforms;android-37` as unavailable. The Android 17/API 37 platform is not available in the runner's stable SDK repository.
- Use Android 16/API 36 (stable) for this project: `compileSdkVersion=36`, `targetSdkVersion=36`, platform 36 and Build Tools 36.0.0. This avoids depending on an unavailable preview platform while retaining the Capacitor 9.2.1 toolchain. Revisit API 37 only when it is published as a stable SDK and required by the release policy.

### Phase 5 launcher resource correction
- Review of the generated adaptive-icon XML found it still referenced the template's omitted `@mipmap/ic_launcher_foreground` PNG. Repointed both adaptive and round icons to the project-owned vector `@drawable/ic_launcher_foreground`; the foreground now uses the existing Helm monogram SVG path and the background uses the local dark brand colour.
- The Android debug build is the verification for resource resolution and AAPT compilation.

### Phase 5 bootstrap attempt 4 — local bundle verified; dependency metadata issue isolated
- The API 36 bootstrap reached dependency installation, Vite production build, `cap sync android`, the local-bundle verification script, Android resource processing and Gradle dependency metadata checks.
- The build failed because the Capacitor 9.2.1 template pins `androidx.core:core:1.19.1`, whose AAR metadata requires compile SDK 37. The available stable runner SDK is API 36.
- The official AndroidX Core release notes identify Core 1.17.0 as compatible with compile SDK 36. Pin `androidxCoreVersion` to 1.17.0 while retaining the rest of the Capacitor 9.2.1 toolchain. This is a compatibility pin, not a test or validation reduction.
- Bun 1.4.4 successfully generated the updated `bun.lock`. Capacitor sync also generated `android/capacitor.settings.gradle` and `android/app/capacitor.build.gradle`; these are being committed so a clean checkout has the native Gradle integration files.

### Phase 5 Android icon verification and correction
- The Android debug build succeeded on API 36, but AAPT2 emitted `string too large to encode using UTF-8` while compiling the 60 KB SVG path embedded as a VectorDrawable. The APK build alone therefore did not prove that the launcher foreground was preserved.
- Replaced the oversized VectorDrawable with the repository-owned transparent `public/branding/monogram-white.png` (512×512 RGBA) in `mipmap-xxxhdpi`. Adaptive and round launcher icons and the splash layer now reference this bitmap resource.
- Removed the oversized vector resource to eliminate the AAPT2 warning. Rebuild and inspect the final Android package after this change.
