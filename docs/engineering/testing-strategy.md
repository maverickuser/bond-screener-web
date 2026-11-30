# Testing strategy and required test cases

Date: 2026-11-28. The catalogue of test cases the implementation must contain. Each case has a stable ID; a PR lists the IDs it adds. LLD references are to [bond-screener-web-lld.md](../specs/bond-screener-web-lld.md); AC-n are the acceptance criteria of the approved requirement in data-processing-service.

## Test sizes

| Size | Prefix | Runs with | May use | Gate |
|---|---|---|---|---|
| Unit | `U-` | `make test-unit` (Vitest, jsdom) | Pure functions, components with Testing Library, a fake `ScreenerClient`, fake timers, a fixed clock. No network, browser, or real timers. Exception: U-WEB-19 is a Python self-test of `scripts/check_docs.py`, run by `make check-docs`, not by Vitest | Line coverage strictly greater than 95% of authored code under `src/` (generated types excluded) |
| Contract | `C-` | `make check-contracts` | The OpenAPI copy and the mock fixtures | Must pass |
| Integration | `I-WEB-`, `I-INF-` | `make test-integration` (Playwright against the built site, API mocked by route interception), `make check-infra` (mocked `terraform test`) | Local static server, fixtures, mocked providers. Never the real API or AWS | Not counted in the unit gate |
| Smoke | `S-` | `deploy.yml` only, after a deploy | The deployed site | Never on a pull request; inactive until deploys are active |

Rules: one behaviour per test, names are sentences, prefer the hand-written fake client over mocks, no test disabled without a linked reason. A mock can never produce a passing smoke.

## Unit

| ID | Case | LLD |
|---|---|---|
| U-WEB-01 | The URL codec round-trips every filter and the sort with the API's parameter names; unknown and invalid parameters are dropped on read and never sent; search text over 64 characters, issuer values outside 1 to 256 characters and issuers past 20 distinct are dropped; an invalid or repeated `sort` drops `order`; malformed percent-encoding (`q=%&issuer=%E0%A4&couponMin=%ZZ`) does not throw and writes well-formed output; a shared link reproduces the query; with an injected history and fake timers, a change once settled pushes an entry and changes within the 250 ms window replace it; a non-canonical landing query is replaced on the first write without a new entry; a current query equal in canonical form (an apostrophe the browser encoded, on jsdom; a non-canonical equivalent on a fake history) writes nothing; the hash is kept (AC-18) | 3.3 |
| U-WEB-02 | Bonds and facets queries are relative same-origin paths with canonical query strings; facets never carries `sort`, `order`, `volumePeriod`, `groupBy`, `group` or `pageToken`; coupon and maturity bounds are sent as grid strings; whole ranges and defaults are not sent; with a fake fetch and fake timers, calls are GETs with `credentials: 'omit'` and nothing else configured, `429` is throttled, `503` unavailable, other `4xx` client, other `5xx` server, a `TypeError` network, a call unanswered in 10 s (also while its body arrives) a timeout, and a superseded `AbortError` is rethrown untouched; a body that is not JSON or lacks a required property, or has the wrong JSON type, is server; `withRetries` with a fixed random sequence retries throttled and unavailable 3 times under 1 s, 2 s and 4 s full-jitter caps, network once under 1 s from its own budget, and never `client`, `server`, `timeout` or an `AbortError` (AC-3) | 3.1, 3.2 |
| U-WEB-03 | Changes within 250 ms send one bonds and one facets call; a sort, volume-period or grouping change sends only bonds; issuer-search typing sends only facets; a new change aborts in-flight calls and a superseded response is discarded | 4.1 |
| U-WEB-04 | Retries with an injected random source and fake timers: `429` and `503` are retried 3 times after full-jitter waits bounded by 1 s, 2 s and 4 s while showing "Busy, retrying", then error; a network error is retried once within 1 s; `400`, `403`, `500` and timeouts are not retried; a call unanswered in 10 s is a timeout | 3.2, 4.1 |
| U-WEB-05 | Paging: `nextToken` fetches the next page and appends; only one page call is in flight; `null` stops paging; a filter change resets paging and drops a late page of the old query; a page failure keeps the rows and offers Retry | 4.1 |
| U-WEB-06 | Preferences: columns, compact, grouped and volume period are saved and restored; a throwing `localStorage` (or one that cannot be reached), corrupt JSON and unknown columns give defaults; Bond is always shown (AC-18) | 3.3 |
| U-WEB-07 | Presets: "Pays monthly" and "Matures within 1 year" set their filters on empty filters; selecting the active preset again clears it; any other change deactivates it; the active preset is derived from the filters, so filters read from a link or a reload that equal a preset show it active, and adding then removing a filter shows it active again (AC-6) | 3.1 |
| U-WEB-08 | Active tags: one per selected value and active range with its label; removing a tag removes only that filter; Clear all empties every filter (AC-9) | 3.1 |
| U-WEB-09 | Header: match count, "% rated A or better" from `ratedAOrBetter / matching`, issuer count; no percentage when nothing matches (AC-9) | 3.1, 4.2 |
| U-WEB-10 | Stale rule in `Asia/Kolkata`: 8 days old shows the banner with date and age, 7 days does not, across the IST midnight boundary; a `null` latest trade date shows no banner (AC-14) | 3.1 |
| U-WEB-11 | Empty-state suggestions use facet counts only: in a single-valued group (`ratingGrade`, `issuerType`, `security`, `seniority`, `interestFrequency`, `structure`) a group's only selection gives the group's sum; an active coupon range gives its bins plus `unknownCount`; an active maturity range gives its bins plus `unknownCount` plus `maturedCount`, and with `includeMatured=true` and a non-zero `maturedCount` the suggestion includes the matured rows; a selected agency gives no suggestion even when facets count a multi-agency bond under several agencies (so the agency counts sum to more than the total); `issuer`, `q` and other tags give none; at most four, highest first (AC-15) | 3.1 |
| U-WEB-12 | Formatting: `en-IN` grouping and `₹`, dates, months and years left ("1 month left" in the singular), "Matured", "Not on record" for null; values are shown with the fraction digits sent; no yield label exists anywhere in the UI (AC-8, AC-13): `scripts/no_yield_labels.test.mjs` fails on "yield" or "XIRR", also inside longer words, in any file under `src/` and in `index.html` | 3.1 |
| U-WEB-13 | Column sets Essentials, Income and Risk contain exactly the LLD's columns; mobile card labels exist for each shown column (AC-12) | 3.1 |
| U-WEB-14 | Row detail lists every field of AC-13: the lead rating and every agency's current rating from `ratings`; with `defaultOnRecord` it shows "Default on record" naming each agency rated D, also when the lead rating is not D (CRISIL AAA with ICRA D); income per ₹1 lakh face value with "Not on record" when null (part-repayment); and "Not on record" for each other null and for NSE symbol, BSE security name and outstanding principal (AC-7, AC-13) | 4.2 |
| U-WEB-15 | Every info button's topic has a title, text and example; no topic mentions yield or XIRR; the LLD's copy edits hold (face value, never outstanding principal; income per ₹1 lakh face value a year, not shown for part-repayment bonds; the rating's agency preference and the detail listing every agency; Government/PSU and Non-PSU; the volume period ending at the latest trade date). The popover is non-modal and shows the title, text and example; Esc on the button or in the popover, an outside click or the button closes it and returns focus to the button; a handled Esc does not propagate, Esc in another control leaves the popover and focus alone, an outside click that focused another control leaves focus there, and no listener remains once it closes (`src/domain/explanations.test.ts`, `src/components/InfoButton.test.tsx`) (AC-17) | 3.1, 4.2 |
| U-WEB-16 | Module rules: planted files importing `api` from `components`, calling `fetch` outside `api/client.ts`, or touching `localStorage` outside `state/preferences.ts` are each reported with their fix-it message; so are the bypass forms `window.document.cookie`, `globalThis.document.location` and `window.Math.random()` (also in tests), and in domain `Date()` without `new`, `globalThis.Date.now()` and `new globalThis.Date()`; domain tests may use `Date.now()` and `new Date()` | 2.1 |
| U-WEB-17 | `canonicalQuery` sorts keys and repeated values, removes duplicates and defaults, and gives byte-identical strings for every input order of the same filters (AC-18) | 3.1 |
| U-WEB-18 | Filter rail: every chip is an `aria-pressed` toggle showing its facet count, dimmed at zero unless selected; the agency chips carry "A bond rated by several agencies is counted under each"; the coupon (0–16) and maturity (0–10) ranges move in 0.25 steps through paired range and number inputs, draw their histogram bins and unknown-count hint, and their top value means no upper bound; the issuer list allows at most 20 selections; industry, listing status, tax treatment and open for subscription are disabled and labelled "needs data" (AC-4, AC-5, AC-7) | 4.2 |
| U-WEB-19 | `scripts/check_docs.py` self-tests: a broken relative link, a backticked path that does not exist, a directory missing from the AGENTS.md map, a `make` target the Makefile lacks, a Makefile target AGENTS.md does not name, a decision record missing from the index and a decision number used twice are each reported with a fix-it message; a link leaving the repository, a wrongly cased link and a link to a tracked file deleted from the working tree are reported; fenced examples (any fence length or indentation), code spans (which stop at a blank or whitespace-only line and at a line starting a list item, numbered item, heading, blockquote or table row), footnotes, completed plans and git-ignored files are not checked; `<...>` destinations, escapes (ASCII punctuation only, undone before the query or fragment is removed), balanced parentheses and `/` for the repository root resolve; the decision index counts links only; a clean tree passes | 9.1 |
| U-WEB-20 | Layout: at ≤ 900 px the rail opens as a modal bottom drawer that traps focus and closes by Esc, its close button and "Show N bonds" (N from `totals.matching`); the footer says "Not investment advice."; `data-theme` forces the light or dark palette and `prefers-reduced-motion` turns transitions off (AC-19, AC-20) | 4.2 |

## Contract

| ID | Case | LLD |
|---|---|---|
| C-WEB-01 | The OpenAPI copy equals the file at the commit recorded in `data-processing-service-copies.md`; regenerated types equal the committed ones | 5 |
| C-WEB-02 | Every mock fixture validates against the copy's response schema for its operation and status | 5 |

## Integration (Playwright, mocked API)

| ID | Case | LLD |
|---|---|---|
| I-WEB-01 | Default load shows the fixture's first 50 rows in API order and the facets' counts; exactly one bonds and one facets request are sent (AC-1, AC-4) | 4.1, 4.2 |
| I-WEB-02 | Scrolling to the end requests the next page with its token and appends it; rows always equal the API's, never filtered or sorted locally (AC-3) | 4.2 |
| I-WEB-03 | Each filter control sends its parameter, updates the URL and chip counts; the agency chips show their "counted under each" note, and their counts are the facets' even when they add up to more than the total; reload and a copied link restore the same view; Back returns to the previous filters (AC-5, AC-18) | 3.3, 4.2 |
| I-WEB-04 | The sort select and column headers send `sort` and `order`; the volume-period select re-requests only bonds and relabels the column (AC-10, AC-12) | 4.2 |
| I-WEB-05 | Group by issuer shows group rows; expanding requests `group` and shows its bonds; a single-bond group is a plain row (AC-11) | 4.2 |
| I-WEB-06 | A row opens and closes its detail by click, Enter and Space; a row with `defaultOnRecord` shows the "Default on record" tag in the list and the D-rating agency in the detail; a group row shows its default count (AC-13) | 4.2 |
| I-WEB-07 | A `500` shows the error with Retry and no earlier rows; Retry recovers; `429` twice then `200`, and `503` then `200`, show "Busy, retrying" then rows; four `429`s end in the error; one network failure is retried once (AC-16) | 4.1 |
| I-WEB-08 | An old `latestTradeDate` shows the stale banner; no matches show the empty state with suggestions and Clear all (AC-14, AC-15) | 4.2 |
| I-WEB-09 | Info popovers open from the keyboard, Esc closes them and focus returns (AC-17) | 4.2 |
| I-WEB-10 | At 700 px rows are cards; at 900 px filters open as a drawer whose "Show N bonds" uses the facets total; at 360 px the page has no horizontal scroll; on Chromium, WebKit (iPhone emulation) and Firefox (AC-19) | 4.2 |
| I-WEB-11 | axe-core finds no violation, colour contrast included, in light and dark themes; every control is reachable and operable by keyboard; the footer says "Not investment advice." (AC-20) | 4.2 |
| I-WEB-12 | Column choice, compact rows, grouping and volume period survive a reload (AC-18) | 3.3 |
| I-WEB-13 | Served with the production headers, the page reports no CSP violation and every request goes to its own origin, the API calls included (`connect-src 'self'`) | 6 |
| I-WEB-14 | The built JS is at most 200 KB gzipped; First Contentful Paint under the LLD's network throttling is below 2 s on Chromium | 7 |

## Infrastructure (mocked `terraform test`) and workflows

I-INF-01 to I-INF-05 are runs in `infra/application/tests/`, named after their ID, under `make check-infra`. W14 covered I-INF-01, I-INF-04 and the site parts of I-INF-02 and I-INF-03; W15 added the `/v1/screener/*` parts, error caching and I-INF-05. The SSM data source is mocked with a test string, never a real secret; one run overrides it to show the header follows the parameter, and another checks that no output is sensitive, so none carries the secret. The "no hosted-zone resource" part of I-INF-04 is not a `terraform test` run: the zone guard in the Makefile's `check-infra` enforces it, rejecting an `aws_route53_zone` resource block in `*.tf` or any `aws_route53_zone` key in `*.tf.json` under `infra` and any `module` block in `infra/application` (LLD 8).

| ID | Case | LLD |
|---|---|---|
| I-INF-01 | The site bucket blocks all public access, enforces bucket-owner ownership and SSE-S3; its policy grants only `s3:GetObject` and `s3:ListBucket` to CloudFront for this distribution's ARN | 8 |
| I-INF-02 | The distribution has the alias, the us-east-1 certificate, `TLSv1.2_2021`, HTTPS redirect, `PriceClass_All` and no web ACL; the default behaviour uses OAC and the site cache policy (min TTL 0, no query strings); the `/v1/screener/*` behaviour goes to `processing.kagent.app` over HTTPS with the `X-Screener-Origin-Secret` header from the SSM data source, the screener cache policy (60 s, all query strings in the key), `GET`/`HEAD` only, and no origin request policy; error caching TTL is 0 for `403` and every cacheable `5xx` (`500`, `501`, `502`, `503`, `504`), with no replacement page | 8 |
| I-INF-03 | The site response-headers policy sets exactly the CSP and headers of LLD section 6, with `connect-src 'self'`; the screener policy adds only HSTS and `nosniff` without overriding origin headers | 6, 8 |
| I-INF-04 | A and AAAA alias records for `bonds.kagent.app` in the given zone without overwrite; validation records only for the certificate; no hosted-zone resource | 8 |
| I-INF-05 | The CloudFront 5xx alarm is in us-east-1 on `5xxErrorRate` (Average, 60 s, 5 of 5, above 1); the email subscription exists only when `alert_email` is set | 8, 9.4 |
| I-INF-06 | `deploy.yml`: with either secret empty, the gate reports inactive and no later job runs; checks, deploy and smoke depend on the gate; `index.html` is uploaded after the assets; actions are pinned by SHA; `ci.yml` has no credentials or `id-token` permission | 9.2, 9.3 |

## Smoke (release only, after a deploy)

| ID | Case |
|---|---|
| S-WEB-01 | `GET https://bonds.kagent.app/` returns `200` with the production CSP and `Cache-Control: no-cache`; one hashed asset returns `200` with `immutable`; `GET /no-such-page` returns `404`; a `GET /v1/screener/facets` with a unique valid canonical query (for example a rare `q` generated per run) returns `200` JSON (proving CloudFront sends an accepted origin secret and the API reaches its database); the same URL repeated immediately is a CloudFront hit (`X-Cache` is `Hit from cloudfront` or `RefreshHit from cloudfront`), and the pair is retried once with a new query before the smoke fails. It asserts nothing about bond data |
