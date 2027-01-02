# Agent instructions — bond-screener-web

This file follows the open [AGENTS.md](https://github.com/agentsmd/agents.md) convention. It is the entry point for any coding agent or new contributor and links to detailed documents rather than repeating them.

Only the toolchain, the quality gates, CI, a placeholder app shell, the domain (`src/domain`: filters, canonical query, sort, volume period, formatting, view types, presets, active tags, enum labels, columns, cell text, explanations, histogram bars, the stale banner and price-age text, the outstanding face value text, the liquidity statistics text, the trading chart's text, the purchase rows and "In plain words", empty-state suggestions), the info button and the info mark (InfoMark.tsx) with its popover and its placement (popoverPosition.ts), the schedule repair marks and row labels (ScheduleRepair.tsx), the filter rail with its industry filter, the search box, the results header, the toolbar with its columns menu, the results table with its cards, row detail and paging states, the stale banner, empty state and list states, and the page layout with its filter drawer and footer (`src/components`), the app wiring that joins them to the state and API modules (`src/app`: the screener page, its hooks and injected browser dependencies), the site stylesheet with its light and dark palettes, component styles and self-hosted Inter (`src/app/styles.css`, `public/fonts`), the state module's URL codec, preferences storage, random source and query lifecycle (`src/state`), the API client (`src/api`: `HttpScreenerClient` and `withRetries`), the Playwright suite on a mocked API under the production headers (`tests/e2e`: I-WEB-01 to I-WEB-40: behaviour, responsive layout, accessibility with axe-core, CSP and first paint), the JS budget in `make build` (`scripts/check_bundle.mjs`), the contract checks (`make check-contracts`: the read OpenAPI copy of data-processing-service with its provenance, the types generated from it in `src/api/generated`, and Ajv validation of the Playwright fixtures), the Terraform root (never applied from a workstation) and the gated deploy workflow (`.github/workflows/deploy.yml`, active since the owner set its secrets; decision 0002) with the S-WEB-01 smoke script are built, and the site is deployed at `https://bonds.kagent.app`. `docs/plans/implementation-status.md` records what is built, verified and deployed. Only claim a module, command or feature exists after inspecting the checkout.

## Purpose

A public, read-only single-page app at `https://bonds.kagent.app` that renders the bond screener for Indian corporate bonds and NCDs:

- It is a thin client of data-processing-service's `GET /v1/screener/bonds`, `GET /v1/screener/facets` and, for a bond's own page at `/?bond=<ISIN>` (decision 0006), `GET /v1/screener/bonds/{isin}` with its volume series `GET /v1/screener/bonds/{isin}/volumes` (decision 0007) and its place in the reader's list with `GET /v1/screener/bonds/{isin}/position` (decision 0018), called same-origin through this repository's CloudFront distribution.
- Every filter, search, sort, page, group and count comes from the API; the client formats what it returns.
- It is static: React and Vite build output on S3 behind CloudFront.

It does not filter, sort or count rows itself, compute any money or rate value, collect personal data, or load third-party scripts, fonts or analytics.

## Reading order

1. `docs/README.md`: documentation map and authority labels.
2. `docs/specs/bond-screener-web-lld.md`: the design and source of truth for behaviour. Its sections agree; a contradiction is a defect to fix. `docs/decisions/` explains decisions; each record also updates the LLD.
3. `docs/plans/implementation-status.md`: verified progress. `docs/plans/active/` holds multi-PR plans in progress (now `docs/plans/active/bond-trading-chart.md`, `docs/plans/active/yield-price-basis.md` and `docs/plans/active/yield-near-maturity.md`; the completed plans are `docs/plans/completed/bond-page-data.md`, `docs/plans/completed/bond-screener-webapp.md`, `docs/plans/completed/screener-derived-values.md`, `docs/plans/completed/bond-yield.md`, `docs/plans/completed/schedule-repair.md` and `docs/plans/completed/yield-reasons.md`); `docs/plans/tech-debt.md` lists known gaps.
4. `docs/engineering/testing-strategy.md`: test sizes and the required test-case IDs.

Do not resolve a contradiction between documents by inventing behaviour. Name the conflict and ask one focused question.

## Repository map

```text
AGENTS.md, CLAUDE.md      agent entry point; CLAUDE.md only imports this file
README.md                 human overview
Makefile                  the command contract below
package.json, package-lock.json, .nvmrc, .npmrc   exact toolchain pins; npm ci only
eslint.config.js          ESLint, including the module and global-owner rules of LLD 2.1
vite.config.ts            Vite build, the preview server's production headers, and Vitest unit tests
                          with V8 coverage
playwright.config.ts      Playwright on the built site (vite preview, with the production headers) in
                          Chromium, WebKit and Firefox, and the responsive, bond page, trading chart and schedule repair specs on a WebKit iPhone
tsconfig.json             strict TypeScript for src/; tsconfig.node.json for config files, scripts and tests/
                          (Node only); tsconfig.e2e.json for tests/e2e (Node and the DOM library)
index.html                Vite entry page; links src/app/styles.css
docs/                     specs/ (LLD; data-processing-service-read-openapi.yaml, a byte-for-byte copy,
                          and data-processing-service-copies.md, its provenance), decisions/, plans/,
                          engineering/; map in docs/README.md
scripts/                  check_coverage.mjs (coverage gate) and tests, check_bundle.mjs (the 200 KB
                          gzipped JS budget, LLD 7) and tests, module_rules.test.mjs (U-WEB-16),
                          check_docs.py (documentation check) and test_check_docs.py (U-WEB-19),
                          styles.test.mjs (U-WEB-20: palettes, contrast, components, motion, fonts),
                          sync_dps_openapi.sh (copy and --check of the OpenAPI copy) and
                          check_fixtures.mjs (Ajv over tests/e2e/fixtures), each with tests (C-WEB-01, C-WEB-02),
                          check_infra_outputs.sh (the output guard of make check-infra) and tests,
                          smoke.sh (S-WEB-01, run only by deploy.yml) and tests, deploy_workflow.test.mjs
                          (I-INF-06: deploy.yml and ci.yml structure, the gate script)
src/
  domain/                 pure TypeScript: API enums, filters, canonicalQuery, sort, volume period,
                          format, the view types of rows, groups and facets, presets, active tags,
                          enum labels, column definitions, the cell text of rows, groups and
                          detail, the info buttons' explanations, the histogram bars, the stale
                          banner and the How to buy card's price-age, matured and thin-trading lines
                          (priceAge.ts), the outstanding face value text (faceValue.ts), the liquidity
                          statistics text (liquidity.ts), the trading chart's text (tradingChart.ts, decision 0045), what a chart asks for (chartQuery.ts), the purchase rows and "In plain words"
                          (plainWords.ts), the empty-state suggestions (suggestions.ts), the
                          glossary terms (glossary.ts), the rating pill's tone (ratingTone.ts),
                          the How to buy note rule (howToBuy.ts) and the bond page's links, list position text,
                          labels and number check (bondPage.ts), the bond page's data fields and option flag (bondFields.ts),
                          the schedule repair words (scheduleRepair.ts), the readable issuer names (issuerNames.ts), and the yield texts (yield.ts: "Not applicable" and its mark, the detail rows' reasons,
                          compounding labels, the YTM key figure and the yield rows)
  api/                    client.ts (ScreenerClient and HttpScreenerClient, the only fetch caller), queries.ts
                          (canonical bonds, facets, bond details, volume series and position paths), shape.ts (response shape checks), errors.ts
                          (ApiError kinds), retries.ts (withRetries), contract.test.ts (C-WEB-01: view
                          types equal the generated types)
  api/generated/          readApi.ts, generated from the OpenAPI copy by openapi-typescript; never edit it
                          (re-sync instead); excluded from Prettier, coverage and the line count
  state/                  url.ts (URL codec and history writer), preferences.ts (bs-prefs storage),
                          random.ts (the random source), queryLifecycle.ts (debounce, abort, paging,
                          retry states)
  components/             presentational React components: the info mark (InfoMark.tsx) and its popover (popoverPosition.ts), the info button, the schedule repair marks (ScheduleRepair.tsx), the
                          filter rail (chip groups, ranges, issuer and industry filters), the search box, the
                          results header (presets, summary, active tags), the toolbar with its
                          columns menu, the results table (sortable headers, group rows,
                          cards, row detail, infinite-scroll sentinel, paging states), the
                          result states (ResultStates.tsx: stale banner, empty state, list states),
                          the page layout (ScreenerLayout.tsx: rail or Filters button, start note,
                          footer; FilterDrawer.tsx: the modal bottom drawer), the glossary button
                          and dialog (Glossary.tsx), the rating pill (RatingPill.tsx), the
                          modal focus trap (focusTrap.ts), the dismissible notices (Notice.tsx), the bond page (BondPage.tsx), its
                          old liquidity chart (LiquidityChart.tsx, no page uses it), the trading chart (TradingChart.tsx: choices, day
                          readout and states) with its tiles (TradingChartTiles.tsx), price-basis line, table
                          (TradingChartTable.tsx), price, yield and volume panes (LinePane.tsx, VolumePane.tsx)
                          and day selection (DayStrips.tsx), on the bond page and in the chart dialog, the row detail's Cash flow
                          section (RowCashFlow.tsx), its number-of-bonds box (QuantityBox.tsx), the list's chart dialog
                          (ChartDialog.tsx) and the purchase rows with "In plain words"
                          that the row's Cash flow section shows; the bond page shows the two apart (PurchaseSummary.tsx)
  app/                    App.tsx (the screener page joining URL, preferences, query lifecycle and
                          components, or the bond page for ?bond=), BondScreen.tsx (the bond
                          page's details, issuer, volume series and position calls), RowCashFlowLoader.tsx (the
                          row Cash flow's details calls), VolumeDialog.tsx and useVolumeChart.ts (the chart's calls), hooks.ts (lifecycle state, media queries), deps.ts (injected
                          browser dependencies), mountApp.tsx and the main.tsx entry; styles.css (the
                          site stylesheet: Inter, light and dark palettes, reduced motion, layout,
                          component styles)
tests/
  e2e/                    Playwright specs (I-WEB-*, one file per behaviour), mockApi.ts (the mocked
                          /v1/screener/* routes, held and replaced answers, the clock), helpers.ts
                          (the `test` every spec uses, which fails on any request to another
                          origin, and shared queries of the page and its traffic) and fixtures/
                          (mock API responses)
public/
  fonts/                  self-hosted Inter 4.1 (regular, medium, semibold) copied from the pinned inter-ui
                          devDependency, with its licence OFL.txt (LLD 6)
infra/
  application/            Terraform root (LLD 8): site bucket, OAC, ACM in us-east-1, distribution with the /v1/screener/*
                          behaviour, Route 53 aliases, 5xx alarm; site-headers.json (the site's response
                          headers of LLD 6, also served by vite preview); tests/ holds the mocked terraform test
.github/
  workflows/ci.yml        CI on every pull request and on push to main; no credentials; callable by deploy.yml
  workflows/deploy.yml    gated deploy on push to main and manual dispatch (LLD 9.3); deploys only from main,
                          active since the owner set both secrets (decision 0002)
  pull_request_template.md
```

Later PRs add their directories here, each with its row (W12b added `src/api/generated`). `make check-docs` fails while a directory is missing from this map or the map names one that is gone, so this file names only paths that exist.

## Local command contract

Needs Node.js 26.13.1 (`.nvmrc`) and `npm ci`; `make test-integration` also needs the Playwright browsers (`npx playwright install chromium webkit firefox`); `make check-docs` also needs Python 3.9 or later (standard library only; CI pins 3.9); `make fmt` and `make check-infra` also need Terraform 1.16.4. No `make` target needs cloud credentials; the network is needed only by `npm ci`, the Playwright browser install and `terraform init`, which downloads the AWS provider pinned in `infra/application/.terraform.lock.hcl`.

| Command | Purpose |
|---|---|
| `make fmt` | Prettier write on authored code; `terraform fmt` on `infra/` |
| `make lint` | Prettier check, ESLint with the module rules of LLD 2.1 (zero warnings), `tsc --noEmit` for `src/`, for config files and scripts, and for the Playwright specs (`tsconfig.e2e.json`) |
| `make test-unit` | Vitest unit tests (jsdom for `src/`, Node for `scripts/`) with a unit-only V8 coverage report in `coverage/` |
| `make coverage-check` | Runs `make test-unit`, then fails unless line coverage of authored code under `src/` (generated types excluded) is strictly greater than 95% |
| `make build` | Vite production build into `dist/`, then `scripts/check_bundle.mjs`, which fails above 200 KB (200,000 bytes) of gzipped JS |
| `make test-integration` | Runs `make build`, then Playwright against the built site served by `vite preview` on one local origin with the production headers of `infra/application/site-headers.json`, with `/v1/screener/*` mocked on that origin by route interception, on Chromium, WebKit and Firefox (and the responsive, bond page, trading chart and schedule repair specs on a WebKit iPhone profile) |
| `make check-docs` | Runs the U-WEB-19 self-test (`scripts/test_check_docs.py`), then `scripts/check_docs.py`: relative links, backticked paths and the repository map in this file, `make` targets named in documents (and every Makefile target named here), and the decision-record index; each finding says how to fix it |
| `make check-infra` | `terraform fmt -check`, a guard that no hosted zone or module is declared in `infra/application` (I-INF-04), a guard that no output references the origin secret (`scripts/check_infra_outputs.sh`), `init -backend=false`, `validate` and the mocked `terraform test` of `infra/application`; no AWS credentials |
| `make check-contracts` | `scripts/sync_dps_openapi.sh --check`: the OpenAPI copy against the SHA-256 recorded in `docs/specs/data-processing-service-copies.md` (offline; with `DPS_DIR=<data-processing-service checkout>` also byte for byte against the recorded commit's file) and `src/api/generated` against the copy; then `scripts/check_fixtures.mjs`: every Playwright fixture against the copy's response schema (C-WEB-01, C-WEB-02) |
| `make check` | Every real gate: `lint`, `test-unit`, `coverage-check`, `check-contracts`, `check-docs`, `build`, `test-integration`, `check-infra` |

Stub targets. No target is a placeholder that succeeds, and none is a stub now (`make check-contracts`, the last, became real in W12b). Rule for any future stub: its recipe prints "arrives in <PR>" and exits 1, it stays out of `make check` and has no CI stage, and the PR that makes it real moves it into `make check` and adds its CI stage.

## Implementation invariants

Breaking any of these is a blocking review finding.

- **Thin client.** Never filter, sort, page or count rows in the browser, and never compute a price, income or other money or rate value; format what the API sends (LLD 1, 3.1). The owner's rule since decision 0012: the browser does no arithmetic of any kind, so new code computes no date difference, day count, sum, product, ratio or comparison of API values (two older computations are tech debt). Choosing a word form for one number the API sent ("1 bond" or "N bonds", "it" or "them", "today" or "N days ago") is formatting and allowed, as is choosing a template by a `null`, a boolean or an enum the API sent, or whether a list the API sent is empty. So are two choices of digits in `format` only (decision 0045): a price scale from ₹1 lakh leaves out the paise, and a change in basis points is shown in percentage points by moving its decimal point.
- **Dependencies point inward.** The module table of LLD 2.1 is enforced by ESLint; its messages say what to do instead. Change a rule only together with the LLD.
- **Single owners of global APIs.** Only the API client calls `fetch`, only the preferences module touches browser storage (`localStorage`, `sessionStorage`, `document.cookie`), only the URL module reads `location` or changes `history`, and only the random-source module calls `Math.random`. LLD 2.1 names the owner files (`src/api/client.ts`, `src/state/url.ts`, `src/state/preferences.ts` and `src/state/random.ts`) and ESLint enforces it.
- **Same origin.** The API is called by relative paths with `credentials: 'omit'`; `connect-src 'self'`. No inline script or `<style>` element in the build (LLD 6).
- **Exact pins.** Every npm package at an exact version with the committed lockfile; GitHub Actions by commit SHA. Runtime dependencies are React and React DOM only.
- **No secrets.** The origin secret, role ARNs and account IDs are never written into the repository, the build, logs or PRs.

## Tests and review

Unit line coverage strictly greater than 95% of authored code under `src/`, unit tests only, with no new coverage exclusion. Unit tests use no network, real timers or browser; Playwright tests (`tests/e2e`) never reach a real API. Each PR lists the test-case IDs it adds from `docs/engineering/testing-strategy.md`. Implementer and reviewer are separate agent passes; never claim a human approved something an agent reviewed.

## PR and release workflow

Branch `feat/`, `fix/` or `docs/<slug>`; about 400 production lines per PR, larger changes as a stack with a plan in `docs/plans/active/` (the bond screener stack: `docs/plans/completed/bond-screener-webapp.md`). The PR description follows `.github/pull_request_template.md`. `ci.yml` runs on every pull request, whatever its base, and on push to `main`; `ci passed` is the single check to require. **A merge to `main` deploys.** The owner has set `AWS_ROLE_TO_ASSUME` and `HOSTED_ZONE_ID` (decision 0002; first deploy with #27, recorded in the status file), so every push to `main` and a manual run on `main` reruns CI, applies `infra/application`, uploads the site and runs S-WEB-01. Only `main` deploys: a manual run on any other ref writes a notice and runs nothing else. Never run a deploy, set its secrets or apply Terraform as an agent.

## Context management

The repository holds durable state. Before compacting or clearing, write down the branch, its base, the PR, the plan step, failing checks with their exact errors and open findings. Afterwards re-read this file and the status file, and check the branch and `git status`.

## Keeping guidance current

When behaviour changes, update the LLD, the test catalogue and the status file in the same PR. Record decisions in `docs/decisions/` and list them in its README. Add unfixed gaps to `docs/plans/tech-debt.md`. Update this file when a directory, module or `make` target changes. `CLAUDE.md` only imports this file.
