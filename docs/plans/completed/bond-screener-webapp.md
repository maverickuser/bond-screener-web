# Bond Screener webapp

Status: completed in W19 (the last task); moved from `docs/plans/active/` to `docs/plans/completed/`. Deploys stay inactive until the owner acts (below).

Goal: the public, read-only bond screener at `https://bonds.kagent.app`, as a static thin client of data-processing-service's screener API. Decision records: [0001](../../decisions/0001-static-thin-client-on-s3-cloudfront.md), [0002](../../decisions/0002-deploy-inactive-until-oidc-role.md).

- Lead HLD (authoritative across repositories): <https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/bond-screener-webapp-hld.md>
- Requirement (authoritative for scope): <https://github.com/maverickuser/data-processing-service/blob/main/docs/plans/completed/bond-screener-webapp/requirement.md>
- Lead plan, with the gates and the task DAG: <https://github.com/maverickuser/data-processing-service/blob/main/docs/plans/completed/bond-screener-webapp.md>
- This repository's design: [bond-screener-web-lld.md](../../specs/bond-screener-web-lld.md); tests: [testing-strategy.md](../../engineering/testing-strategy.md)

## Gates

| Gate | State |
|---|---|
| G1 requirement | approved 2026-11-28 |
| G2 design | approved 2026-11-28 |
| G3 task DAG and stack layout | approved 2026-11-28 |

## Scope in this repository

In merge order (lead HLD section 8). No merge deploys: CI only, and `deploy.yml` stays inactive until the owner sets `AWS_ROLE_TO_ASSUME` and `HOSTED_ZONE_ID`.

1. **Design documents** (W1, `docs/bond-screener-web-design`, this branch).
2. **Bootstrap** (W2, U-WEB-16): AGENTS.md, CLAUDE.md, Makefile, ESLint module rules, the coverage gate, `ci.yml`, PR template, status file, app shell.
   - `check-contracts`, `test-integration`, `check-infra` and `check-docs` start as failing stubs, outside `make check` and CI, until W12b, W16, W14 and W3 make them real.
   - Then the docs check (W3, U-WEB-19).
3. **Domain** (W4, W5): U-WEB-17, U-WEB-12, U-WEB-07, U-WEB-08, U-WEB-13.
4. **Components** (W6 to W10b): U-WEB-15, U-WEB-18, U-WEB-09, U-WEB-14, U-WEB-10, U-WEB-11, U-WEB-20.
5. **State, client and lifecycle** (W11, W12a, W13): U-WEB-01, U-WEB-06, U-WEB-02, U-WEB-03 to U-WEB-05. The client is typed against the domain view types and needs nothing from data-processing-service.
6. **Terraform** (W14, then W15 after data-processing-service's origin-secret PR D4): I-INF-01 to I-INF-05.
7. **App wiring and Playwright** (W16 to W18): I-WEB-01 to I-WEB-14.
8. **Contract copy** (W12b, after data-processing-service's routes PR D17): C-WEB-01, C-WEB-02.
9. **Gated `deploy.yml`** (W19): I-INF-06; S-WEB-01 runs once deploys are active. This plan then moves to `docs/plans/completed/`.

## Tasks

The task DAG for both repositories is in the lead plan and its `tasks.json` in data-processing-service (`docs/plans/completed/bond-screener-webapp/tasks.json`). These are this repository's tasks. A dependency on a task in another stack, or on a data-processing-service task (D4, D17), means that task is merged first.

| Task | Repository | Stack | Type | Title | Prod lines | Depends on | Test IDs | NFR | Branch | PR | State |
|---|---|---|---|---|---|---|---|---|---|---|---|
| W1 | bond-screener-web | SW1 | design | Design: webapp LLD, decisions 0001-0002, testing strategy (U-WEB-18 to U-WEB-20 added), tech debt, plan | 0 | - | - | - | `docs/bond-screener-web-design` | [#1](https://github.com/maverickuser/bond-screener-web/pull/1) | merged (672aadb) |
| W2 | bond-screener-web | SW1 | code | Bootstrap: toolchain pins, Makefile with failing stubs for later targets, ESLint module rules, coverage gate, ci.yml, PR template, AGENTS.md, status file, app shell | 385 | W1 | U-WEB-16 | security, config | `feat/bond-screener-webapp-bootstrap` | [#2](https://github.com/maverickuser/bond-screener-web/pull/2) | merged (4a28a86) |
| W3 | bond-screener-web | SW1 | code | Documentation check: scripts/check_docs.py with tests, make check-docs, CI stage | 170 | W2 | U-WEB-19 | - | `feat/bond-screener-webapp-docs-check` | [#3](https://github.com/maverickuser/bond-screener-web/pull/3) | merged (2cec02d) |
| W4 | bond-screener-web | SW1 | code | Domain core: ScreenerFilters, canonicalQuery, ScreenerSort/toggleOrder, VolumePeriod, format, view types for rows, groups and facets | 330 | W3 | U-WEB-17, U-WEB-12 | compatibility | `feat/bond-screener-webapp-domain-core` | [#5](https://github.com/maverickuser/bond-screener-web/pull/5) | merged (a7753b7) |
| W5 | bond-screener-web | SW1 | code | Domain: presets, active tags and Clear all, column definitions and sets | 200 | W4 | U-WEB-07, U-WEB-08, U-WEB-13 | - | `feat/bond-screener-webapp-domain-presets-tags` | [#7](https://github.com/maverickuser/bond-screener-web/pull/7) | merged (b7f55e5) |
| W6 | bond-screener-web | SW2 | code | Info buttons, popovers and the explanations content | 230 | W5 | U-WEB-15 | - | `feat/bond-screener-webapp-info-popovers` | [#9](https://github.com/maverickuser/bond-screener-web/pull/9) | merged (8e9469e) |
| W7a | bond-screener-web | SW2 | code | Filter rail building blocks: chip groups with facet counts, coupon and maturity ranges with histograms and the unknown-count hint, histogram bars, toggleValue, chip labels, API limits in domain | 345 | W6 | U-WEB-18 | - | `feat/bond-screener-webapp-filter-rail` | [#11](https://github.com/maverickuser/bond-screener-web/pull/11) | merged (9feba18) |
| W7b | bond-screener-web | SW2 | code | Filter rail assembly: the rail's sections, issuer search and multi-select (at most 20), the search box, flags and needs-data entries | 380 | W7a | U-WEB-18 | - | `feat/bond-screener-webapp-filter-rail-assembly` | [#12](https://github.com/maverickuser/bond-screener-web/pull/12) | merged (625decb) |
| W8 | bond-screener-web | SW2 | code | Results header, presets bar, active tags, toolbar (sort, group, compact, hide filters) and the columns menu | 330 | W7b | U-WEB-09 | - | `feat/bond-screener-webapp-header-toolbar` | [#14](https://github.com/maverickuser/bond-screener-web/pull/14) | merged (c268f37) |
| W9a | bond-screener-web | SW2 | code | Cell text and row detail (split from W9) | 230 | W8 | U-WEB-14 | - | `feat/bond-screener-webapp-cells-detail` | [#15](https://github.com/maverickuser/bond-screener-web/pull/15) | merged (b70ec7c) |
| W9 | bond-screener-web | SW2 | code | Table, sortable headers, group rows and mobile cards (row detail in W9a) | 380 | W9a | U-WEB-14 | - | `feat/bond-screener-webapp-table-detail` | [#16](https://github.com/maverickuser/bond-screener-web/pull/16) | merged (59724ed) |
| W10a | bond-screener-web | SW2 | code | States: stale banner, empty state with suggestions, error and retry states | 230 | W9 | U-WEB-10, U-WEB-11 | - | `feat/bond-screener-webapp-states` | [#17](https://github.com/maverickuser/bond-screener-web/pull/17) | merged (b6756d2) |
| W10b | bond-screener-web | SW2 | code | Layout and themes: filter drawer, responsive layout, footer, light/dark palettes, reduced motion, self-hosted Inter | 250 | W10a | U-WEB-20 | - | `feat/bond-screener-webapp-layout-themes` | [#18](https://github.com/maverickuser/bond-screener-web/pull/18) | merged (9c422a5) |
| W11 | bond-screener-web | SW3 | code | State: URL codec (replaceState/pushState), preferences storage, injected random source | 170 | W4 | U-WEB-01, U-WEB-06 | reliability | `feat/bond-screener-webapp-url-preferences` | [#8](https://github.com/maverickuser/bond-screener-web/pull/8) | merged (b341b4b) |
| W12a | bond-screener-web | SW3 | code | API client: HttpScreenerClient and withRetries against the domain view types | 200 | W11 | U-WEB-02 | reliability | `feat/bond-screener-webapp-api-client` | [#10](https://github.com/maverickuser/bond-screener-web/pull/10) | merged (1780872) |
| W13 | bond-screener-web | SW3 | code | Query lifecycle: 250 ms debounce, abort and discard, parallel bonds+facets, paging, retry states | 240 | W12a | U-WEB-03, U-WEB-04, U-WEB-05 | reliability | `feat/bond-screener-webapp-query-lifecycle` | [#13](https://github.com/maverickuser/bond-screener-web/pull/13) | merged (6a01b8a) |
| W14 | bond-screener-web | SW4 | infra | Terraform part 1: providers, site bucket with OAC and policy, ACM (us-east-1), distribution with the site behaviour and headers policy, Route 53 alias; make check-infra | 260 | W2 | I-INF-01, I-INF-04, I-INF-02, I-INF-03 | security, config | `feat/bond-screener-webapp-infra-site` | [#4](https://github.com/maverickuser/bond-screener-web/pull/4) | merged (0464c0b) |
| W15 | bond-screener-web | SW4 | infra | Terraform part 2: /v1/screener/* behaviour to processing.kagent.app with the origin header from DPS's SSM parameter, screener cache and headers policies, error caching, CloudFront 5xx alarm | 170 | W14, D4 | I-INF-02, I-INF-03, I-INF-05 | security, alarms, runbook, performance | `feat/bond-screener-webapp-infra-screener` | [#6](https://github.com/maverickuser/bond-screener-web/pull/6) | merged (7c0782d) |
| W16 | bond-screener-web | SW5 | code | App wiring: hooks joining state, api and components, main.tsx, mock API server and fixtures, make test-integration, first Playwright cases | 250 | W10b, W13 | I-WEB-01, I-WEB-02 | reliability | `feat/bond-screener-webapp-app-wiring` | [#19](https://github.com/maverickuser/bond-screener-web/pull/19) | merged (d35a1a9) |
| W16b | bond-screener-web | SW5 | code | Component styling (chips, histogram bars via --bar-height, table, cards, detail, result states) and one 'Filters' landmark | 250 | W16 | U-WEB-20 | - | `feat/bond-screener-webapp-component-styles` | [#20](https://github.com/maverickuser/bond-screener-web/pull/20) | merged (d013d3f) |
| W16c | bond-screener-web | SW5 | code | Paging inside an expanded issuer group: 'Show N more in <issuer>' button | 100 | W16 | U-WEB-05, I-WEB-02 | reliability | `feat/bond-screener-webapp-group-paging` | [#21](https://github.com/maverickuser/bond-screener-web/pull/21) | merged (7b56ebb) |
| W17 | bond-screener-web | SW5 | test | Playwright suite: filters and URL, sort and period, groups, row detail, errors and retries, stale and empty states, popovers, preferences | 0 | W16 | I-WEB-03, I-WEB-04, I-WEB-05, I-WEB-06, I-WEB-07, I-WEB-08, I-WEB-09, I-WEB-12 | reliability | `feat/bond-screener-webapp-e2e-behaviour` | [#22](https://github.com/maverickuser/bond-screener-web/pull/22) | merged (c3d87cd) |
| W18 | bond-screener-web | SW5 | test | Playwright: responsive, accessibility, CSP and performance; JS bundle budget in make build | 40 | W17 | I-WEB-10, I-WEB-11, I-WEB-13, I-WEB-14 | performance, security | `feat/bond-screener-webapp-e2e-quality` | [#23](https://github.com/maverickuser/bond-screener-web/pull/23) | merged (a171e65) |
| W12b | bond-screener-web | SW6 | contract | Contract: OpenAPI 1.1.0 copy from DPS main with provenance, generated types, sync script, make check-contracts, fixture validation | 120 | W16, D17 | C-WEB-01, C-WEB-02 | compatibility | `feat/bond-screener-webapp-contract-copy` | [#24](https://github.com/maverickuser/bond-screener-web/pull/24) | merged (0e1f1c1) |
| W19 | bond-screener-web | SW6 | code | Gated deploy.yml (inactive until AWS_ROLE_TO_ASSUME and HOSTED_ZONE_ID exist), S-WEB-01 smoke script; close the webapp plan | 170 | W12b, W18, W15 | I-INF-06, S-WEB-01 | config, security, runbook | `feat/bond-screener-webapp-deploy-workflow` | [#25](https://github.com/maverickuser/bond-screener-web/pull/25) | in review |

Stacks:

| Stack | Order (bottom to top) | Starts from `main` after |
|---|---|---|
| SW1 | W1, W2, W3, W4, W5 | – |
| SW2 | W6, W7a, W7b, W8, W9a, W9, W10a, W10b | W5 merged |
| SW3 | W11, W12a, W13 | W4 merged |
| SW4 | W14, W15 | W2 merged; W15 also waits for data-processing-service D4 |
| SW5 | W16, W16b, W16c, W17, W18 | W10b and W13 merged |
| SW6 | W12b, W19 | W16 and data-processing-service D17 merged; W19 also waits for W18 and W15 |

**Directories.** Each task adds its directories to the AGENTS.md map, which lists only what exists: W4 `src/domain`, W6 `src/components`, W11 `src/state`, W12a `src/api`, W12b `src/api/generated`, W14 `infra/application`, W16 `tests/e2e`.

**Test IDs.** U-WEB-18 to U-WEB-20 were added to the testing strategy at G3 review.

## Merge procedure

1. Before each merge, rebase the PR onto the current `origin/main` (`git rebase --onto` for a stacked child), push, and wait for green CI on that exact head. A rewritten head needs the reviewer's `git range-diff` check.
2. Merge with squash. A conflict in the status file or the PR table is resolved by keeping both rows.
3. Each task's `tasks.json` and PR-table updates (in the lead plan) are committed in that task's own PR, or in the next PR of its stack.

## Merge triggers

`main` has no workflow until W2. From W2, `ci.yml` runs checks only. From W19, `deploy.yml` also runs on push to `main`, but its gate job finds `AWS_ROLE_TO_ASSUME` and `HOSTED_ZONE_ID` absent and deploys nothing (decision 0002). No merge in this plan deploys.

## User actions outside the DAG

1. After W2 merges, make `ci passed` a required check on `main`.
2. After W19 merges, and after data-processing-service's single bundled deploy (origin secret and routes live):
   - create the OIDC deploy role (LLD 8.1, including `ssm:GetParameter` on the origin-secret parameter, and `kms:Decrypt` if needed);
   - set `AWS_ROLE_TO_ASSUME` and `HOSTED_ZONE_ID`.

   The next push to `main`, or a manual run, then deploys the site and runs S-WEB-01. No agent runs a deploy.

## Progress log

- 2026-11-28: G1 approved. Design written on `docs/bond-screener-webapp` (renamed `docs/bond-screener-web-design` at G3 review): LLD, decisions 0001 and 0002, testing strategy, tech debt.
- 2026-11-28: G2 review changes: same-origin `/v1/screener/*` behaviour with a 60 s shared cache and the origin secret header; CSP `connect-src 'self'`; canonical query strings; retries only on 429/503 (full jitter) and once on network errors; no WAF in v1 (tech debt); no alarm notifications (accepted risk); income label and all agencies' ratings in the detail. New test U-WEB-17.
- 2026-11-28: second G2 revision: data-processing-service now serves the screener from an in-memory copy (responses up to about 120 s behind the database with the edge cache); agency chips are "rated by" with a "counted under each" note; rating text explains agency preference; route throttles in data-processing-service are 10 per second, burst 20 (superseded by revision 3.1).
- 2026-11-28: revision 3.1: the copy lifetime in data-processing-service is one hour, so views are up to about 61 minutes behind the database; a bond with any agency rated D is a recorded default (`defaultOnRecord`): tag in the list, the agency named in the detail, hidden by `hideDefaults`.
- 2026-11-28: G2 approved. Task DAG set in the lead plan: W1 to W19, five stacks (six after revision 2).
- 2026-11-28: plan revision 2 after the G3 critique: W10 and W12 split, failing stub targets in the bootstrap, new U-WEB-18 to U-WEB-20, design branch renamed `docs/bond-screener-web-design`.
- 2026-11-28: G3 approved: task DAG (W1 to W19 with W10a/b and W12a/b, six stacks) and stack layout. W1 opened as PR #1.
- 2026-11-28: W1 merged (#1, 672aadb).
- 2026-11-28: W2 committed on `feat/bond-screener-webapp-bootstrap`: toolchain pins (Node 26.13.1, npm 11.20.0), Makefile, ESLint module rules (U-WEB-16), coverage gate, `ci.yml`, PR template, AGENTS.md, status file, app shell. `check-docs` is a fourth failing stub until W3 (W1 review amendment); the JS budget in `make build` arrives in W18.
- 2026-11-28: W2 opened as PR #2.
- 2026-11-28: W2 merged (#2, 4a28a86).
- 2026-11-29: W3 committed on `feat/bond-screener-webapp-docs-check`: `scripts/check_docs.py` and its U-WEB-19 self-test, a real `make check-docs` in `make check`, and CI stage 4 (documentation; contracts join it in W12b). Three stub targets remain. Folded in from the W2 review: domain tests may use both `Date.now()` and `new Date()`; ESLint closes `Date()`, `globalThis.Date.now()`, `new globalThis.Date()`, `window.document.cookie`, `globalThis.document.location` and `window.Math.random()` (U-WEB-16 cases added); the dead `globals.builtin` filter is removed.
- 2026-11-29: W3 opened as PR #3; CI run 46221323076 passed on 574834c. Review round 1: link, fence and decision-index parsing tightened, Python 3.9 pinned in CI stage 4.
- 2026-11-29: W3 review round 2: CI stage 4 moved to `ubuntu-24.04` to keep Python 3.9; link escapes, queries, protocol-relative links and wrapped code spans handled; four self-test cases added (34 in all).
- 2026-11-29: W14 committed on `feat/bond-screener-webapp-infra-site`: `infra/application` with the providers (`aws` in `var.aws_region`, `aws.us_east_1`), the S3 backend, the private site bucket with OAC and its policy, the us-east-1 certificate with DNS validation, the distribution with the site behaviour, cache and headers policies, the A and AAAA aliases; `make check-infra` is real, in `make check` and CI stage 7. I-INF-01 to I-INF-04, site parts; W15 adds the screener behaviour, error caching and the alarm.
- 2026-11-29: W3 merged (#3, 2cec02d).
- 2026-11-29: W14 opened as PR #4. Review round 1, rebased onto 2cec02d: I-INF-04 pins the certificate validation to the us-east-1 provider; the zone guard also rejects `aws_route53_zone` in JSON and any module, and fails on a `grep` error; LLD 8, 9.1 and 9.2 updated.
- 2026-11-29: W14 merged as 0464c0b.
- 2026-11-29: W15 committed on `feat/bond-screener-webapp-infra-screener`, on `main` after W14: the `/v1/screener/*` behaviour to `processing.kagent.app` with the origin header from data-processing-service's SSM parameter, the screener cache and headers policies, error caching for 403 and every cacheable 5xx, the alarm topic, the optional email subscription and the CloudFront 5xx alarm in us-east-1. Rest of I-INF-02 and I-INF-03, and I-INF-05.
- 2026-11-29: W4 committed on `feat/bond-screener-webapp-domain-core`: `src/domain` with the API enums, filters, `canonicalQuery`, sort and `toggleOrder`, volume period, formatting and view types (U-WEB-17, U-WEB-12, and a guard against yield and XIRR labels in `src/`). Folded in from the W3 review: code spans stop at new blocks, and only ASCII punctuation is unescaped, before the fragment is removed.
- 2026-11-29: W4 review round 1 (PR #5): null instead of "0%" when nothing matches, real calendar dates, well-formed query text, a stricter label guard over `src/` and `index.html`, and three code-span self-tests.
- 2026-11-29: W5 committed on `feat/bond-screener-webapp-domain-presets-tags`, stacked on W4: presets with `applyPreset` and `changeFilters`, `activeTags`, `removeTag` and `clearAll`, enum labels, and the column definitions and sets (U-WEB-07, U-WEB-08, U-WEB-13). LLD 3.1 corrected: `applyPreset(preset, activePreset)` has no `current` parameter, because a preset replaces the current filters.
- 2026-11-29: W5 review follow-ups (PR #7), rebased onto W4 f8be8ad: the active preset is derived from the filters by `activePresetOf` (canonical-query equality), never stored, so reload, a shared link and Back keep AC-6; `applyPreset(preset, filters)`; `changeFilters` removed; one `normaliseSearch` for `filterParams` and the search tag; a duplicate-value `removeTag` assertion. Lowercase label fragments (R4) deferred to W7.
- 2026-11-29: W15 merged as 7c0782d.
- 2026-11-29: W4 merged as a7753b7 (#5); W5 (PR #7) rebased onto `main` and now targets it. Folded in from the W4 review: a 31 November date is "Not on record" (R8).
- 2026-11-29: W5 merged as b7f55e5 (#7).
- 2026-11-29: W11 committed on `feat/bond-screener-webapp-url-preferences`: `src/state` with the URL codec (`readFilters`, `writeFilters`, `createUrlWriter` with push once settled and replace within the 250 ms window), `bs-prefs` preferences and the random source (U-WEB-01, U-WEB-06). Folded in from the W4 review (R10): LLD 3.3 names the 64-character and 20-issuer API limits, and the URL reader drops values past them. Rebased onto b7f55e5 (W5 merged); preferences use the domain column ids and `shownColumns`.
- 2026-11-29: W6 committed on `feat/bond-screener-webapp-info-popovers`, on `main` after W5: `domain/explanations.ts` (13 topics with the reference design's title, text and worked example, the LLD copy edits, no yield or XIRR; the design's industry topic dropped) and `components/InfoButton.tsx` (non-modal popover; Esc, an outside click or the button closes it and returns focus), U-WEB-15. `src/components` joins the AGENTS.md map; LLD 3.1 and 4.2 record the topic list and the focus rules.
- 2026-11-30: W11 review round 1 (PR #8): the URL writer compares canonical forms and normalises a non-canonical landing query with `replaceState` on the first write; issuer values are limited to 1 to 256 characters; an invalid or repeated `sort` drops `order`; malformed percent-encoding is tested; the hash is kept.
- 2026-11-30: W11 merged as b341b4b (#8).
- 2026-11-30: W6 (PR #9) rebased onto `main` b341b4b (W11 merged). Review round 1: Esc closes the popover only from the button or the popover and stops there, so another control keeps focus and an enclosing drawer stays open (LLD 4.2); a regression test for the outside-click listener cleanup; the component is built from spans and the dialog is described by its text and example; issuer-type copy (private NBFCs, type not known) and a worked payment-default example; LLD 3.1 lists every copy edit.
- 2026-11-30: W6 merged as 8e9469e (#9).
- 2026-11-30: W12a committed on `feat/bond-screener-webapp-api-client`: `src/api` with `HttpScreenerClient` (the only `fetch` caller: relative GETs with `credentials: 'omit'`, canonical queries through `toBondsQuery` and `toFacetsQuery`, the error kinds, a 10 s timeout, a superseded `AbortError` rethrown, shape-checked bodies) and `withRetries` (busy 3 times under 1, 2 and 4 s, network once under 1 s, injected random and sleep) (U-WEB-02). Typed by the W4 view types; nothing from data-processing-service. LLD 3.2 names the request objects and the separate retry budgets.
- 2026-11-30: W7 split into W7a (building blocks) and W7b (assembly), to stay inside the ~400-line budget; W8 now depends on W7b.
- 2026-11-30: W7a committed on `feat/bond-screener-webapp-filter-rail`, on `main` 1780872. It adds:
  - `ChipGroup` and `Chip`: `aria-pressed` chips with facet counts, dimmed at zero unless selected.
  - `RangeFilter`: paired slider and number inputs on the 0.25 grid, the top value as no upper bound, the histogram, and the unknown-count hint, which adds "hidden while this is set" while the range is active.
  - In `src/domain`: `histogram.ts`, `toggleValue` (refuses a 21st issuer) and standalone chip labels (W5 R4); the API limits now live in `domain/filters.ts` (W4 R10).
  - Tests: U-WEB-18.
- 2026-11-30: W7a review round 1 (reviewed fe1ca48). Fixes:
  - R1, blocking: number inputs no longer apply a value that crosses the other end while it is typed; it is held until blur or Enter, and only sliders cross at once.
  - R2: a bounded maturity range includes the bin its maximum ends on.
  - R3: the minimum slider's value text is tested.
  - R5: a bin with any bond gets at least 1% of the height.
- 2026-11-30: W7b committed on `feat/bond-screener-webapp-filter-rail-assembly`, stacked on W7a. It adds:
  - `FilterRail`: the design's sections, seven chip groups from one table, both ranges, Include matured, Hide recorded payment defaults and the disabled "needs data" entries;
  - `IssuerFilter`: issuer search and counts, at most 20;
  - `SearchBox`: at most 64 characters, up to six issuer suggestions.
  - Tests: U-WEB-18 and its catalogue text.
- 2026-11-30: W12a merged as 1780872 (#10). W7a opened as PR #11 and W7b as PR #12, stacked on it; W7b's estimate set to 380, matching `tasks.json`. W7b review: a test that "No issuer matches." is absent before facets load (R2).
- 2026-11-30: W13 committed on `feat/bond-screener-webapp-query-lifecycle`, on `main` 1780872: `src/state/queryLifecycle.ts` with the 250 ms debounce, parallel bonds and facets, abort and discard, paging, group expansion and the retry states (U-WEB-03 to U-WEB-05). Folded in from the W12a review: "Busy, retrying" is derived from the injected sleep and a wrapped call, so `withRetries` is unchanged, and the lifecycle's sleep rejects on abort; from the W11 review (R7): LLD 3.3 says "a writer's first write" and app creates one URL writer per page (W16). LLD 4.1 records when results are marked loading and what a failed call clears.
- 2026-11-30: W13 opened as PR #13. Review round 1: a failed call of a filter change no longer aborts or clears a newer change's call, sent or still debouncing (R1, R6); commands do nothing after `dispose()` (R7); tests for discarded superseded failures, linked failures, guarded paging and expansion (R2 to R5, R8); the group-paging tech debt targets W16 (R9).
- 2026-11-30: W7a merged as 9feba18 (#11) and W7b as 625decb (#12).
- 2026-11-30: W8 committed on `feat/bond-screener-webapp-header-toolbar`, on `main` 6a01b8a. It adds:
  - `ResultsHeader`: the search box, the preset buttons, the match summary ("% rated A or better" left out when nothing matches), removable tags and Clear all;
  - `Toolbar`: the six-option sort select (labels in `domain/sort.ts`), Group by issuer, Compact rows and Hide filters;
  - `ColumnsMenu`: the three column sets and per-column checkboxes in a modal popup that traps focus.
  - Tests: U-WEB-09. Folded in from the W7a round-2 review: U-WEB-18 catalogue text on typed range ends (R6), `onChange` asserted after Enter before blur (R7), a typed value equal to the other end applies at once (R8).
- 2026-11-30: W8 opened as PR #14. Review round 1: the focus-trap Tab and the handled Esc are asserted default-prevented (R1, R5); an outside click leaves focus where it was, recorded in LLD 4.2 and U-WEB-09, and the document listener is removed (R2, R5); the match summary's `aria-live` region is always rendered, empty before facets load (R6). The sort select showing the default direction (R3) is carried to W9.
- 2026-11-30: W9 split into W9a (cell text and row detail) and W9 (table, group rows, cards, sentinel), to stay near the ~400-line budget; W9 is stacked on W9a.
- 2026-11-30: W9a committed on `feat/bond-screener-webapp-cells-detail`, on `main` c268f37 (W8 merged). It adds:
  - `BondDetail`: every AC-13 field, every agency's rating, "Default on record" naming each agency rated D, and "Not on record" for NSE symbol, BSE security name and outstanding principal;
  - `domain/cells.ts`: cell, group and default-note text.
  - Tests: U-WEB-14 (detail and cell text). Folded in from the W8 round-2 review: the `ColumnsMenu` doc comment says an outside click does not move focus (R7); the outside-click test's document spies are always restored (R8).
- 2026-11-30: W8 review round 2 found nothing blocking; its notes R7 and R8 were folded into W9a. W8 merged as c268f37 (#14).
- 2026-11-30: W9a opened as PR #15. Review round 1: W8 recorded as merged (R1); default notes keyed by position, so two unnamed agencies rated D give two notes without a duplicate key (R2); a group with no issuer name reads "Not on record", as a bond row does, recorded in LLD 3.1 (R3); the cell-text header comments cite LLD 3.1 (R4).
- 2026-11-30: W9 committed on `feat/bond-screener-webapp-table-detail`, stacked on W9a. It adds:
  - `ResultsTable`: sortable headers (`aria-sort` on the sorted one; Bond sorts by issuer, recorded in LLD 3.1 as the W5 open question's answer), the period select in the Traded volume header, focusable bond rows with `aria-expanded` that open the detail by click, Enter or Space, issuer group rows with counts, ranges and "N with a default on record" that expand, cards with labelled fields, and the infinite-scroll sentinel;
  - `columnSortKey`, `REVERSED_SORT_LABELS` and `isReversed` in `src/domain`.
  - Tests: U-WEB-14 (list). Folded in from the W8 review (R3): the sort select shows a reversed order as an extra selected option, so re-choosing the default sends a change; LLD 4.2 updated.
- 2026-11-30: W9 opened as PR #16, stacked on W9a #15. W9 review round 1: the sentinel's observer is recreated whenever the rows or the token change, so infinite scroll continues after a new query with as many rows (R1, blocking; LLD 4.2 and U-WEB-14 updated); a test that another key chosen while the sort is reversed sends its default order (R2); a card's button carries `aria-controls` only while its detail is open (R3).
- 2026-11-30: W9a merged as b70ec7c (#15) and W9 merged as 59724ed (#16).
- 2026-11-30: W10a committed on `feat/bond-screener-webapp-states`, on `main` 59724ed. It adds:
  - `domain/staleness.ts` (the stale rule in Asia/Kolkata) and `domain/suggestions.ts` (empty-state suggestions from facet counts, at most four, highest first);
  - `StaleBanner`, `EmptyState` and `ListStatus` in `components/ResultStates.tsx`, and the inline paging states of `ResultsTable` ("Could not load more." with Retry, "Busy, retrying");
  - Tests: U-WEB-10, U-WEB-11, and the list and paging states under U-WEB-04 and U-WEB-05. Folded in from the W9 review (S1): tests that rerender new rows, and new groups, with the same token pin the observer effect's `page.items` and `page.groups` dependencies.
- 2026-12-01: W10a merged as b6756d2 (#17).
- 2026-12-01: W10b committed on `feat/bond-screener-webapp-layout-themes`, on `main` b6756d2. It adds:
  - `ScreenerLayout` (rail beside the results, or a Filters button at ≤ 900 px, the page inert while the drawer is open), `FilterDrawer` (modal bottom drawer with a focus trap, Esc, Close filters and "Show N bonds") and `Footer` ("Not investment advice." with a data note);
  - `src/app/styles.css` (light and dark palettes through `light-dark()`, `data-theme`, reduced motion, layout, drawer, footer), linked from `index.html`;
  - Inter 4.1 regular and semibold in `public/fonts`, copied from the exact-pinned `inter-ui` 4.1.1 devDependency, with its OFL licence.
  - Tests: U-WEB-20 (`src/components/ScreenerLayout.test.tsx`, `scripts/styles.test.mjs`). LLD 4.2 and 6 record the props, the media-query constants app uses in W16 and the font provenance.
- 2026-12-01: W10b opened as PR #18. Review round 1: the footer note no longer names a data source, because ratings come from the NSDL depository dataset (R1); the component-styling tech debt is owned by W16 (R2); focus tests for the first narrow render and a new match count (R3) and stylesheet tests for focus rings, pressed toggles, overflow, the backdrop and `light-dark()` tokens (R4); `overflow-wrap: break-word` (R5); widening the page with focus in the drawer moves focus to the rail (R6); `85dvh` (R7); LLD wording (R8).
- 2026-12-01: W10b merged as 9c422a5 (#18).
- 2026-12-02: W16 committed on `feat/bond-screener-webapp-app-wiring`, on `main` 9c422a5. It adds:
  - `src/app`: the screener page (`App.tsx`) joining the URL codec and writer, the preferences, the query lifecycle and the components; `hooks.ts` (lifecycle state and media queries through `useSyncExternalStore`); `deps.ts` (`AppDeps`, every browser global injected, and `browserDeps()`); `mountApp` takes the dependencies;
  - `make test-integration` (Playwright 1.65.1 on the built site served by `vite preview`, `/v1/screener/*` mocked on the same origin by route interception, Chromium, WebKit and Firefox) in `make check` and as CI stage 5; `tests/e2e` with the fixtures and the mocked routes;
  - Tests: I-WEB-01 and I-WEB-02 (`tests/e2e/screener.spec.ts`), the wiring's unit tests (`src/app/App.test.tsx`, `src/app/deps.test.ts`, `src/app/mountApp.test.tsx`), and the W13 review hand-offs R11 and R12 in `src/state/queryLifecycle.test.ts`.
  - Hand-offs done: W10a R2 (facets only while loaded), W10a R3 (`list.data` and a stable observer factory, with the paging-error test), W10b (`narrow` and `layout="cards"` from the media queries), W13 R11 and R12. Not done, for lack of room within about 400 production lines: group paging (task W16c) and component styling (task W16b), both tech debt until then.
- 2026-12-05: W16 opened as PR #19. Review round 1 (on 3063726):
  - R1 (blocking): CI failed I-WEB-02 on WebKit, because WebKit never again reported the zero-height sentinel inside the horizontally scrolling results column. The sentinel is now 1 px high, with a stylesheet test, and LLD 4.2 records why.
  - R2: the Playwright tests fix the page clock, and I-WEB-02 also runs with the stale banner shown.
  - R3: the verification is stated browser by browser.
  - R4: traces of a failed run are uploaded.
  - R5: the browsers are cached per Playwright version, and the job timeout is 30 minutes.
  - R6: requests to other origins are aborted and asserted absent; unknown endpoints are labelled 'other'.
  - R7: unit tests for the facets-date banner fallback, `matching`, `aria-busy`, the empty state while loading and `issuerSearch`.
  - R8: Back sets only the filters or sort that changed.
  - Group paging is task W16c and component styling is task W16b.
- 2026-12-05: W16 merged as d35a1a9 (#19). The plan owner added W16b (component styling and one "Filters" landmark) and W16c (paging inside an expanded issuer group) to SW5, before W17.
- 2026-12-05: W16b committed on `feat/bond-screener-webapp-component-styles`, on `main` d35a1a9. It adds:
  - `src/app/styles.css`: styles for the rail's sections, chips (pressed and zero-count), ranges, histogram bars (`height: var(--bar-height)`), the table (numeric cells never wrap; a wide table scrolls inside `.results-column`), group rows, cards, the row detail, the default tag, the stale banner, the empty state and the list and paging states; tokens `--danger`, `--danger-bg`, `--warn-text` and `--warn-bg` in both palettes. The 1 px sentinel is unchanged.
  - `FilterRail` renders a `div`, so the layout's aside is the page's only complementary landmark named "Filters"; table headers and cells carry `col-<id>` classes.
  - Tests: U-WEB-20 extended (`scripts/styles.test.mjs`, `src/app/App.test.tsx`, `src/components/FilterRail.test.tsx`, `src/components/ResultsTable.test.tsx`). Closes the component-styling and nested-landmark tech debt.
- 2026-12-05: W16b opened as PR #20. Review round 1 (on 5aca2d4):
  - R1: the results header, toolbar, search box and info buttons are styled; the summary's parts are separated by a space and an `aria-hidden` "·"; the cards' period select has a visible "Traded volume" label.
  - R2: chip-group and range legends float, so info buttons sit beside them.
  - R3: nowrap applies to numeric `td` cells only; rating and coupon wrap; the Essentials table fits the 936 px column at 1280 px (LLD 4.2).
  - R4: the contrast test lists every background with its text pair and checks every text colour.
  - R5: out-of-range histogram bars are hollow, in-range bars filled.
  - R6: documents corrected. R7: axe's `aria-conditional-attr` on table rows is tech debt owned by W18.
- 2026-12-05: W16b merged as d013d3f (#20).
- 2026-12-05: W16c committed on `feat/bond-screener-webapp-group-paging`, on `main` d013d3f. It adds:
  - `src/state/queryLifecycle.ts`: `loadMoreInGroup(groupKey)` sends one bonds call with `group` and the group's `nextToken` in the group's call slot (one call per group; collapse and a list change abort it), appends the rows and keeps busy, network and failure states on the group's own `paging`.
  - `src/components/ResultsTable.tsx`: "Show N more in <issuer>" after a loaded group's rows while it has a `nextToken`, in the table and the cards (a native button, `aria-disabled` while its page loads), "Busy, retrying" for a busy retry and "Could not load more bonds in <issuer>." with Retry after a failure; `src/domain/cells.ts`: `groupMoreText` (N is `bondCount` minus the rows shown, else "Show more bonds in <issuer>") and `groupMoreErrorText`; app passes `lifecycle.loadMoreInGroup`.
  - Tests: U-WEB-05 extended (lifecycle, component, cells, app) and an I-WEB-02 Playwright case in both layouts with a grouped fixture whose expansion has two pages. LLD 3.1, 3.3, 4.1 and 4.2 record the control; the group-paging tech debt is closed. About 230 production lines.
- 2026-12-05: W16c opened as PR #21. Review round 1 (on fb8d058):
  - R1 (plan owner): the button's label shows no number, "Show more bonds in <issuer>" ("this group" when unnamed); the `bondCount` arithmetic is gone from `domain/cells.ts`.
  - R2: one button in every state; after a failure it reads "Retry loading more bonds in <issuer>" with the alert beside it, so focus never leaves it.
  - R3: when the last page arrives and focus was lost with the button, focus moves to the first appended row (LLD 4.2).
  - R4: `button[aria-disabled='true']` is styled as `button:disabled`. R5: lifecycle test for a late page of a collapsed and re-expanded group. R6: Playwright case for a `500` on the group's second page, with Retry. R7: the `aria-conditional-attr` tech debt says the group's extra rows become treegrid rows too if treegrid is chosen.
- 2026-12-05: W16c merged as 7b56ebb (#21).
- 2026-12-05: W17 committed on `feat/bond-screener-webapp-e2e-behaviour`, on `main` 7b56ebb. It adds:
  - Playwright files per behaviour: I-WEB-03 filters and URL (`tests/e2e/filters.spec.ts`), I-WEB-04 sort and period (`tests/e2e/sort.spec.ts`), I-WEB-05 groups (`tests/e2e/groups.spec.ts`), I-WEB-06 row detail (`tests/e2e/detail.spec.ts`), I-WEB-07 errors and retries (`tests/e2e/errors.spec.ts`), I-WEB-08 stale and empty states (`tests/e2e/states.spec.ts`), I-WEB-09 popovers (`tests/e2e/popovers.spec.ts`) and I-WEB-12 preferences (`tests/e2e/preferences.spec.ts`), with `tests/e2e/helpers.ts`.
  - `tests/e2e/mockApi.ts`: replaced, sequenced and held answers, links and a paused clock, so the debounce, history entries and retry waits are driven by the test, with no fixed sleep. Synthetic fixtures for a filtered answer, a query nothing matches and a recorded default.
  - Request counts follow LLD 4.1 and W16 review R8: a filter change sends bonds and facets once, a sort, period or grouping change only bonds, the rail's issuer search only facets, and Back after a sort-only change only bonds.
  - No UI defect found, so no production code changed. 12 of 12 planted changes in `src/` are killed.
- 2026-12-05: W17 opened as PR #22. CI run 47502177786 on 23f6414 passed 66 of 66 tests on each of Chromium, WebKit and Firefox; the integration job took 2 min 55 s. W16c's CI run 47499561265 had passed 19 tests on each browser. Review round 1 (on 23f6414):
  - R1: an automatic fixture in `tests/e2e/helpers.ts` fails any test whose page sends a request to another origin; every spec imports its `test`, and the per-test checks are gone.
  - R2: status and plan rows updated.
  - R3: retry waits advance the paused clock in steps of at most 500 ms, and the answers' statuses show that no call ended in the client's timeout.
  - R4: Retry after a failed filter change resends bonds and facets once, asserted in full.
  - R5: `aria-busy` during the debounce window; a facets-only `500` of a filter change clears rows and counts; a failed sort-only call keeps the counts and Retry resends only bonds; a `403` is the generic error (LLD 4.1).
  - R6: two issuers, an issuer picked from the search suggestions, the coupon maximum and maturity minimum ends, the issuer search typed key by key (one facets call 250 ms after the last key), the Risk set and a column checkbox.
  - R7: each popover's title, text and example are compared with `src/domain/explanations.ts`.
  No UI defect found.
- 2026-12-05: W17 merged as c3d87cd (#22).
- 2026-12-05: W18 committed on `feat/bond-screener-webapp-e2e-quality`, on `main` c3d87cd. It adds:
  - I-WEB-10 responsive (`tests/e2e/responsive.spec.ts`, also on a WebKit iPhone 15 project), I-WEB-11 accessibility (`tests/e2e/accessibility.spec.ts`, axe-core in both themes, Tab reachability, the footer), I-WEB-13 CSP and same origin (`tests/e2e/security.spec.ts`) and I-WEB-14 performance (`tests/e2e/performance.spec.ts`, FCP about 0.6 s under the LLD's throttling).
  - `scripts/check_bundle.mjs` with its tests: `make build` fails above 200,000 bytes of gzipped JS (86,202 at W18).
  - `infra/application/site-headers.json`, read by the CloudFront policy and served by `vite preview`, so every Playwright test runs under the production headers.
  - The W16b carry-over: the results table is a treegrid with `aria-level` on its rows, so `aria-expanded` on a row is allowed (axe `aria-conditional-attr`); keyboard and focus rules unchanged. The treegrid's missing arrow-key model is tech debt.
- 2026-12-05: W18 opened as PR #23. CI run 47505935985 on 23cb2d0 failed: Firefox failed 2 tests (the I-WEB-11 axe scan of the filter drawer at 360 px, "Page crashed", in both themes); Chromium, WebKit and webkit-iphone passed. Review round 1 (on 23cb2d0):
  - R1: root cause, reproduced in the Playwright 1.65.1 Ubuntu container: in Playwright's Firefox 159, reading an element's `ariaLabelledByElements` from Playwright's isolated world (as `getByRole('dialog', { name: 'Filters' })` does) and then from the page (as axe does) crashes the page. A static page with a `div role="dialog" aria-labelledby` reproduces it; Chromium and WebKit do not. The app never reads the property. The spec locates the drawer without its name and checks the name by attribute and text reads (its `aria-labelledby` names a visible element whose text is "Filters"), and axe's `aria-dialog-name` checks it too; the drawer is still scanned on Firefox. Production markup is unchanged (plan owner).
  - R2 (plan owner's decision): no treegrid; a disclosure button with `aria-expanded` (and `aria-controls` for a bond's detail) in each bond and group row's first cell, the row's Tab stop; a click anywhere on the row still toggles once. The W16c focus rules point at the row's button. The treegrid tech-debt row is removed.
  - R3: the I-WEB-11 Tab walks run again with a group expanded, in the table and in the cards; the reviewer's surviving mutant (`tabIndex={-1}` on "Show more bonds") is killed.
  - R4: `tsconfig.e2e.json` (DOM library) checks `tests/e2e` in `make lint`; `tsconfig.node.json` has no DOM types.
  - R5: axe on a group's loading line (held group page) and its error line with Retry. R6: the CI step names webkit-iphone.
- 2026-12-06: W12b committed on `feat/bond-screener-webapp-contract-copy`, on `main` a171e65, after data-processing-service D17 merged (its `origin/main` 0621982, PR #113). It adds the byte-for-byte read OpenAPI 1.1.0 copy with its provenance (source commit and SHA-256), `scripts/sync_dps_openapi.sh` (sync from a checkout's `origin/main`; `--check` offline by SHA-256, or against a checkout), `src/api/generated/readApi.ts` (`openapi-typescript --immutable`), the type-level check of the view types and client return types (no drift found), Ajv validation of every fixture, and a real `make check-contracts` in `make check` and CI stage 4 (C-WEB-01, C-WEB-02). No stub target remains. Strict Ajv found a YAML defect in the provider's copy (unquoted commas in two flow-style descriptions parsed as stray keys such as `AA or A.`); data-processing-service fixed it in PR #114, and the copy was re-synced at 952e73b (still 1.1.0) with no workaround left. Tech debt: the generator's TypeScript peer override and the unvalidated inline problem bodies.
- 2026-12-06: W12b opened as PR #24; CI run 47614672413 passed on f326a00. Review round 1 (on f326a00): R1 status and plan rows set to in review with the PR and the CI run; R2 PR description updated (CI run, reviewer evidence); R3 the offline limit of `--check` stated in LLD 5 and `data-processing-service-copies.md`: a PR changing the copy or its record must show a `make check-contracts DPS_DIR=...` run; R4 any entry in `tests/e2e/fixtures` that is not a lowercase `*.json` file fails instead of being skipped; R5 a test for the "no schema" fail-safe (an unresolvable response `$ref`) and for a missing schema `$ref`.
- 2026-12-06: W18 merged as a171e65 (#23) and W12b as 0e1f1c1 (#24).
- 2026-12-06: W19 committed on `feat/bond-screener-webapp-deploy-workflow`, on `main` 0e1f1c1. It adds:
  - `.github/workflows/deploy.yml` (LLD 9.3): the gate (both repository secrets set, or the notice "Deploy inactive: AWS_ROLE_TO_ASSUME and HOSTED_ZONE_ID are not set" and success), then `checks` (`ci.yml` by `workflow_call` with `upload_dist`), `deploy` (`prod`, `id-token: write`: zone check, state bucket, Terraform with `-backend-config=region=` from `TF_VAR_aws_region`, assets immutable, fonts and `index.html` last with `no-cache`, invalidation) and `smoke`, all gated; concurrency `bond-screener-web-deploy`, never cancelled; actions pinned by SHA.
  - `ci.yml`: the `upload_dist` input and the `site-dist` upload in its build stage, only when called.
  - `scripts/smoke.sh` (S-WEB-01) with tests against a fake curl; `scripts/deploy_workflow.test.mjs` (I-INF-06).
  - From the W15 review: R1 `scripts/check_infra_outputs.sh` in `make check-infra` (no output references the origin secret), R2 the `var.aws_region` description names data-processing-service's region. From the W14 review: R7 the backend region at init equals `TF_VAR_aws_region`.
  - This plan moves to `docs/plans/completed/`. Merging W19 deploys nothing: the gate finds the secrets absent.
- 2026-12-06: W19 follow-up (owner's decisions): the 312 production lines are kept; the gate deploys only from `refs/heads/main` (as data-processing-service checks `github.ref`), so a manual run on another ref is inactive with a notice, like a run without the secrets. I-INF-06 runs the gate script on other refs with both secrets set. The tech-debt row about dispatch from another branch is removed; limiting the `prod` environment to `main` stays recommended as defence in depth.
- 2026-12-06: W19 opened as PR #25; CI run 47620394736 on 51e5b5c passed, every stage including Firefox. Review round 1 (on 51e5b5c), the workflow found safe:
  - R1: a blank line that cut the W19 row out of the status table removed.
  - R2: status and plan rows set to in review with the PR and the CI run.
  - R3: the state bucket's public access block, versioning and encryption are set on every deploy, not only after creating it, and the error branch prints S3's answer, so a `403` from a missing role permission is visible.
  - R4: concurrency group per ref, still never cancelled.
  - R5: I-INF-06 asserts no secrets are passed to the called `ci.yml` and `--expected-bucket-owner` on every state-bucket call.
  - R6: the Terraform outputs are assigned before they are echoed, so a failed read fails the step.
  I-INF-06 runs the state-bucket and Terraform steps against fake commands (34 tests). Size 318 production lines.
- 2026-12-06: W19 review round 2: approve (clean) at dc87f5f; R7 fail-closed test fakes applied in f9de481 (tests only): `aws` and `terraform` fail closed (exit 97) in every step test unless a test names its own fake, with no AWS configuration or credentials reachable. I-INF-06 has 35 tests.
