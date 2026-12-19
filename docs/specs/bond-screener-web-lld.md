# Bond Screener web — low-level design

Status: approved at G2 (2026-11-28); built and deployed as [implementation-status.md](../plans/implementation-status.md) records. Decision 0012 (screener derived values) was approved at G2 on 2026-12-19 ([plan](../plans/active/screener-derived-values.md)); until that plan delivers it, the built site works as before it.

Authority: this LLD is authoritative for this repository's behaviour. The cross-repository design is the lead [HLD](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/bond-screener-webapp-hld.md) in data-processing-service. The API is defined by data-processing-service's [read OpenAPI](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/data-processing-service-read-openapi.yaml), copied here as `docs/specs/data-processing-service-read-openapi.yaml` at the version and commit that [data-processing-service-copies.md](data-processing-service-copies.md) records (1.5.0 since W-1, decision 0012's re-sync, copied at data-processing-service's D-2 merge commit `155ea8a`), and its [LLD sections 20.6–20.13](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/structured-file-processing-lld.md#206-screener-universe-and-derived-attributes). The derived values of decision 0012 are designed across both repositories in data-processing-service's [screener-derived-values HLD](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/screener-derived-values-hld.md). The approved requirement, with its G2 amendments, is data-processing-service's [requirement.md](https://github.com/maverickuser/data-processing-service/blob/main/docs/plans/completed/bond-screener-webapp/requirement.md); acceptance criteria are cited as AC-n. Decisions: [0001](../decisions/0001-static-thin-client-on-s3-cloudfront.md), [0002](../decisions/0002-deploy-inactive-until-oidc-role.md), and the later records in [decisions/](../decisions/README.md), up to [0012](../decisions/0012-render-derived-values.md).

## 1. Scope

A public, read-only single-page app at `https://bonds.kagent.app` that renders the bond screener of the reference design. It is a thin client. Every filter, search, sort, page, group and count comes from `GET /v1/screener/bonds` and `GET /v1/screener/facets` (AC-3), and a bond's own page from `GET /v1/screener/bonds/{isin}` (decision 0006). The browser calls them same-origin, as relative paths on `bonds.kagent.app`, and this repository's CloudFront distribution forwards them to `processing.kagent.app` (section 8). The client never filters, sorts or counts rows itself, and never computes a money or rate value; it formats what the API returns. Since decision 0012 the owner's rule is that the browser does no arithmetic of any kind: no new code computes a date difference or day count, or a sum, product, ratio or comparison of API values; the API sends every final value (three older computations remain as tech debt: time left to maturity, "% rated A or better" and the restricted-issue threshold). Choosing a word form for one number the API sent ("1 bond" or "N bonds", "it" or "them", "today", "1 day ago" or "N days ago", "market day" or "market days") is formatting, not a comparison, and is allowed (owner, G2 answer Q3, 2026-12-19); so is picking a template by an enum or a boolean the API sent, by whether a value is `null`, or whether a list the API sent is empty.

Not in v1 (AC-7, AC-8):

- Yield and its slider, column, sort, preset and median summary; XIRR.
- Industry, listing-company status, tax treatment and open for subscription: disabled rail entries labelled "needs data".
- NSE symbol and BSE security name: "Not on record" in row detail. The outstanding face value is shown on the bond page only (decision 0012), because only the details call carries it.
- Yield to maturity, accrued interest and clean or dirty prices (decision 0012 keeps "You pay" at the last close price, labelled "about").
- No authentication, analytics, third-party script or font, service worker, or AWS WAF (deferred, tech debt).

## 2. Repository layout and toolchain

Bootstrapped per the workspace harness guide §16–17 in the bootstrap PR (not in this design PR):

```text
AGENTS.md, CLAUDE.md (@AGENTS.md), README.md, Makefile
docs/                      README.md map, specs/ (this LLD, OpenAPI copy and its provenance), decisions/, plans/, engineering/
scripts/                   check_docs.py, check_coverage.mjs, check_bundle.mjs, sync_dps_openapi.sh, check_infra_outputs.sh, smoke.sh (S-WEB-01), each with tests
src/
  domain/                  pure TypeScript: filter model, canonical query, presets, tags, labels, formatting, stale banner text and the other derived-value text (decision 0012), explanations
  api/                     HTTP client for the two endpoints (W12a, typed by the domain view types); generated/ holds types generated from the OpenAPI copy (W12b)
  state/                   URL codec, preferences storage, query lifecycle (debounce, abort, paging, retries)
  components/              presentational React components (rail, chips, ranges, table, cards, drawer, popovers)
  app/                     wiring: hooks joining state, api and components; main.tsx entry
public/                    fonts/ (self-hosted Inter, OFL)
tests/e2e/                 Playwright specs, fixtures/ (mock API responses), mock server routes
infra/application/         Terraform root (section 8), tests/ with mocked terraform test
.github/workflows/         ci.yml, deploy.yml
.github/pull_request_template.md
```

Toolchain, every version pinned (exact versions; actions by commit SHA):

- Node.js LTS pinned in `.nvmrc` and `package.json` `engines` (exact version fixed by the bootstrap PR); npm with a committed lockfile and `npm ci`.
- TypeScript in strict mode; React 19 with React DOM; Vite.
- Vitest with jsdom and V8 coverage; Testing Library.
- Playwright (Chromium, WebKit, Firefox) with `@axe-core/playwright` (4.14.1, W18).
- ESLint with `eslint-plugin-import`; Prettier.
- `openapi-typescript` (7.13.0) for generated types; Ajv (8.20.0, with `ajv-formats` 3.0.1 and the `yaml` 2.9.1 parser) for fixture validation (W12b). `openapi-typescript` declares a peer range of TypeScript 5 only; a `package.json` `overrides` entry resolves it to the pinned TypeScript 6 (the generated file type-checks under it).
- Terraform 1.16.4 (the version data-processing-service pins).

Runtime dependencies are React and React DOM only.

### 2.1 Module rules

Dependencies point inward, enforced by ESLint `import/no-restricted-paths` in `make lint`, with messages that say what to do instead:

| Module | May import | Never |
|---|---|---|
| `domain` | nothing outside `domain` | React, browser globals (`window`, `document`, `navigator`, the DOM `URL`, `fetch`, `localStorage`, `location` and the like; ECMAScript built-ins only), `Math.random`, the clock (`Date.now()`, `new Date()` with no arguments, `Date()` called without `new`, also through `globalThis`, `window` or `self`; the current time is a parameter; since W-2 removed `staleness` (decision 0012), no domain function needs it, because the API sends every age) |
| `api` | `domain`; `api/generated` once it exists (W12b) | React, storage, URL state |
| `state` | `domain`, `api` (types and client interface) | React components |
| `components` | `domain`, React | `api`, `state`, `fetch`, storage |
| `app` | everything | — |

Single owners of global APIs, enforced by ESLint `no-restricted-globals`, `no-restricted-properties` and `no-restricted-syntax` with per-file overrides:

- Only `src/api/client.ts` calls `fetch`.
- Only `src/state/preferences.ts` touches browser storage (`localStorage`, `sessionStorage`) and `document.cookie`.
- Only `src/state/url.ts` reads `location` (also as `document.location`) or calls `history.replaceState`/`pushState`.
- Only `src/state/random.ts` calls `Math.random`, injected wherever jitter is needed.

Each owned global is also restricted when reached through `window`, `globalThis` or `self`, and so are `document.cookie`, `document.location` and `Math.random` (as in `window.document.cookie`, `globalThis.document.location`, `window.Math.random()`), by name or by string-literal computed access. Other indirection, such as aliasing a global to a variable, is not detected; review catches it. Unit tests (`src/**/*.test.ts(x)`) are exempt from the global-owner rules, because they set up and stub those globals, except `Math.random` in every form: tests use the injected random source too. Unit tests are also exempt from the domain clock rule: `Date.now()` and `new Date()` are both allowed in tests, which control time with fake timers. The import rules apply to tests as well.

A self-test lints planted bad files and asserts each message (U-WEB-16).

## 3. Types and functions

### 3.1 `domain`

- **`ScreenerFilters`.** `{ q, issuers[], ratingGrades[], ratingAgencies[], coupon: [min, max], maturityYears: [min, max], includeMatured, issuerTypes[], security[], seniority[], interestFrequencies[], structures[], hideDefaults, price: [min, max], creditEnhanced }` (`price` and `creditEnhanced` since decision 0004). Enum members and ranges are exactly the API's (DPS LLD 20.7). Coupon bounds are decimal strings on the 0.25 grid (`"0"` to `"16"`), maturity years likewise (`"0"` to `"10"`), so no floating-point value is ever sent. Also `emptyFilters()` and `isRangeActive(range, kind)`. A bound is read as a whole number of 0.25 steps (`"1.50"` and `"1.5"` are the same bound) and sent in its shortest form; a range is inactive when it is the whole range, or invalid (a bound off the grid, or min above max), and an inactive range sends neither bound. `filterParams(filters)` maps the filters to the API's parameter names, with the search text trimmed and inner whitespace collapsed by `normaliseSearch(q)` (the API matches whitespace-separated words; the search tag shows the same text). The API's enums are in `domain/enums.ts`, member for member and in the API's order (W4). The filter model does not enforce the API's size limits (search text at most 64 characters, at most 20 distinct issuers): the filter rail (W7b) refuses more input, and the URL reader (W11) drops a value past them, so no query that breaks them is sent. The limits are named once, as `MAX_SEARCH_LENGTH`, `MAX_ISSUERS` and `MAX_ISSUER_LENGTH` in `domain/filters.ts`; `state/url.ts` imports and re-exports them (W7a).
- **`canonicalQuery(params)`** (G2 review). Builds the query string with keys sorted, repeated values sorted and de-duplicated, and default-valued parameters omitted. Equal screens therefore produce byte-identical URLs and share one CloudFront cache entry. The output is deterministic for any order of input. Names and values sort in code-unit order (never locale order); empty values are omitted; the defaults are the API's (`includeMatured=false`, `hideDefaults=false`, `creditEnhanced=false`, `sort=rating`, `volumePeriod=1M`, and `order` equal to the sort's default order; another endpoint passes its own defaults as a second argument, so a name two endpoints share is only dropped at its own endpoint's default: `quantity=1` for the bond details, decision 0006, and `scope=BOND`, `period=3M`, `bucket=DAY` for the volume series, decision 0007); names and values are percent-encoded, and the result has no leading `?` (W4).
- **`ScreenerSort`.** `{ key: 'rating' | 'coupon' | 'maturity' | 'price' | 'issuer' | 'volume', order?: 'asc' | 'desc' }`, with the API defaults. `toggleOrder(sort, key)` implements the column-header toggle: the same key reverses, a new key takes its default.
- **`VolumePeriod`.** `'1D' | '1W' | '1M' | … | '12M'`, default `'1M'`, with labels "1 day", "1 week", "1 month" … "12 months".
- **`Preset`.** `paysMonthly` sets `interestFrequencies = ['MONTHLY']` on empty filters; `maturesWithinOneYear` sets `maturityYears = ['0', '1']` on empty filters. The active preset is derived from the filters, never stored: `activePresetOf(filters)` returns the preset whose `canonicalQuery(filterParams(presetFilters(p)))` equals that of the filters, or null. So a reload, a shared link and Back show it active, any other filter change deactivates it, and returning to the preset's exact filters shows it active again. `applyPreset(preset, filters)` returns empty filters when that preset is active for the filters (AC-6), otherwise the preset's filters, which replace the current ones (W5).
- **`activeTags(filters)`.** One removable tag per selected value and per active range, with labels such as "Rating AA", "Pays monthly", "Coupon ≥ 9%", "Maturity 0 to 1 yrs", "Including matured", "No default on record", "Search: …" and issuer names. Also `removeTag(filters, tag)` and `clearAll()` (AC-9). Tags are ordered by filter (issuers, rating grades, agencies, issuer types, security, seniority, interest payout, structure, then coupon, maturity, the two flags and the search text), values in selection order; a value selected twice gives one tag. A range whose top is the range's top reads "≥" (no upper bound), otherwise "from to", from its canonical bounds. The enum labels are in `domain/labels.ts` (W5). Rating grade and agency labels are fragments read after "Rating " and "Rated by " ("below BBB", "not rated", "other agencies"). A chip shows them on their own in the reference design's wording: `RATING_GRADE_CHIP_LABELS` ("Below BBB", "Default (D)", "Unrated") and `RATING_AGENCY_CHIP_LABELS` ("Others"); the other groups' chips use the tag labels. `toggleValue(filters, field, value)` removes a selected value or appends an unselected one, and refuses an issuer past `MAX_ISSUERS` by returning the filters unchanged (W7a).
- **`emptyStateSuggestions(filters, facets)`.** For each tag whose removal has a count derivable from the current facets response, the count of rows without it:
  - in a single-valued group (`ratingGrade`, `issuerType`, `security`, `seniority`, `interestFrequency`, `structure`), where each row is counted exactly once, a value that is its group's only selection gives the sum of that group's facet counts;
  - an active maturity range gives the sum of its histogram's bins plus `unknownCount` plus `maturedCount` (`maturedCount` is non-zero only with `includeMatured=true`);
  - an active coupon range gives the sum of its histogram's bins plus `unknownCount`;
  - `ratingAgency` (a row rated by several agencies is counted under each), `issuer` (the facets list only the top 40 and the selected issuers), `q` and every other tag give no suggestion.

  A suggestion whose count is 0 is left out (W10a review R1). At most four, highest first; equal counts keep the active tags' order (AC-15). Built in W10a in `domain/suggestions.ts`: each suggestion is `{ tag, count }` with the `activeTags` tag, so the empty state removes it with `removeTag`; a value selected twice is one selection.
- **`histogramBars(histograms, kind, range)`** (W7a). The bars of the coupon or maturity histogram of a facets response, in the API's bin order. Each bar has:
  - a label: "8% to 8.5%", or "9.5 yrs and above" for the open last bin; maturity bins are in years, from whole months;
  - the API's count;
  - a height as a whole percent of the tallest bin: 0 for an empty bin, and at least 1 for a bin with any bond, so it never looks empty (a display size, not a value);
  - whether it overlaps the selected range: every bin for the whole range or an invalid one; a top bound at the range's top has no upper bound.
- **Stale banner text** (decision 0012, replaces `staleness`). `staleBannerText(page)` (`domain/priceAge.ts`) takes the `latestTradeDate`, `latestTradeAgeDays` and `stale` of one bonds or facets response and returns decision 0010's sentence, "Prices as of {latestTradeDate}, the latest trade on record ({latestTradeAgeDays} days ago).", when `stale` is `true`, otherwise `null` (also when the API sent `null`). The API counts the whole calendar days in `Asia/Kolkata` to its as-of date and applies the more-than-7-days rule (DPS LLD 20.6); the site compares no date. `domain/staleness.ts` and its clock parameter are removed (screener-derived-values requirement AC-5); the dismissal of decision 0010 is unchanged.
- **Derived-value text** (decision 0012). Pure functions in `domain` that fill the templates of section 4.2, "Derived values: wording", with values exactly as the API sent them, through `format`; none adds, subtracts, multiplies, divides or compares two API values, and none reads the clock:
  - `plainWords.ts`: `purchaseRows(cashFlows)` gives the three rows You pay, Total you receive and You earn, and `plainWords(detail)` the "In plain words" sentences, from `cashFlows` (`quantity`, `payments`, `totalForQuantity`, `youPay`, `youReceive`, `youGetBack`), `bond.lastTrade`, `bond.redemptionDate`, `bond.matured` and `lastTradeAgeDays`;
  - `priceAge.ts`: `staleBannerText(page)`, `daysAgoText(days)` ("today", "1 day ago", "N days ago"), `priceAgeLine(detail)` (`{ text, emphasised }`, `emphasised` is the API's `priceStale`; `null` without `lastTradeAgeDays`), `maturedLine(bond)` (the matured sentence when `bond.matured`, else `null`; the How to buy card's matured line, and `plainWords` sentence 0) and `thinTradingLine(detail)` (text when `thinlyTraded`, else `null`);
  - `faceValue.ts`: `outstandingFaceValueText(detail)`, `{ main, sub }` per `outstandingFaceValue.basis`, or "Not on record";
  - `liquidity.ts`: `liquidityText(volumes)`, the statistics sentences for `BOND` or `ISSUER`, or `null` when the series has no bar.

  Word forms are formatting (section 1); the minus sign of a smaller return is template text chosen by `youGetBack.comparedWithYouPay`, never a negation.
- **`format`.** `en-IN` grouping via `Intl.NumberFormat`, `₹` prefix, dates as `8 Jun 2029`, "N months left" under a year, otherwise "Y.Y yrs left" from whole calendar months, "Matured", and "Not on record" for `null`. Numbers are shown with every fraction digit the API sent and are never used in arithmetic: the client computes no price, income or percentage of money. A number is formatted from its shortest decimal text as an exact decimal (`Intl.NumberFormat` with a string argument), so nothing is rounded or padded; trailing zeros the API serialised (`8940.00`) are already gone after `JSON.parse` and show as `8,940` (tech debt). Time left counts from the response's `asOfDate`, never the clock; a redemption date before it shows "Matured". Under a year the singular is "1 month left". With no matching bonds the ratio is `null`, so the header leaves the percentage out (U-WEB-09) (W4). The one ratio shown, "% rated A or better", is `ratedAOrBetter / matching` of the facets totals, rounded to a whole percent for display (AC-9).
- **`explanations`.** The plain-language text and worked example of each info button, taken from the reference design for coupon, face value, price and face value, income, rating, time to maturity, secured, senior, interest frequency, structure, issuer type, traded volume, and payment default. Edits to the design's copy:
  - "outstanding principal" becomes "face value";
  - income is "per ₹1 lakh face value a year" and notes it is not shown for part-repayment bonds, "whose face value falls during their life" (W6);
  - the rating text says the rating shown comes from the most-preferred agency that rates the bond (CRISIL, then ICRA, CARE, India Ratings, others), and that the detail lists every agency;
  - the rating text's agency list reads "(CRISIL, ICRA, CARE, India Ratings and others)" (W6);
  - the payment-default text says a default is recorded when any agency's current rating is D, whatever the lead rating, and its example is a bond CRISIL rates AAA and ICRA rates D (W6);
  - the issuer-type text describes Government/PSU and Non-PSU (other companies, such as private companies and private NBFCs) and says some issuers' type is not known (W6);
  - the traded-volume text says the period ends at the latest trade date in the data;
  - nothing mentions yield or XIRR (AC-17).
  - "principal", wherever it names the amount the issuer owes, also becomes "face value" (in the coupon, time to maturity, interest frequency and structure texts too); the payment-default text keeps "principal payment";
  - the design's yield and XIRR topics are dropped, and so is its industry topic, because industry is only a disabled "needs data" rail entry (section 1);
  - `TOPIC_IDS` lists the topics in this order, and `EXPLANATIONS` holds each as `{ id, title, text, example }`; examples quote fixed numbers and are never computed (W6).
- **`columns`.** Column definitions and sets (AC-12). Bond is always shown.
  - Essentials: Bond, Rating, Coupon · pays, Matures, Price · face value, Traded volume.
  - Income: Essentials plus "Income per ₹1 lakh face value / yr".
  - Risk: Essentials plus Security, Rated on · outlook, Issuer type.
  - Each column has a table header and a card label (AC-12, AC-19). `shownColumns(selected)` keeps known columns once, in table order, always with Bond; `toggleColumn(selected, id)` never hides Bond; `isColumnId` checks stored ids (W5).
  - `columnSortKey(id)` is the sort key a header toggles (W9): Bond sorts by `issuer`, because the Bond cell leads with the issuer name and "Issuer A to Z" is one of AC-10's sorts; Rating, Coupon · pays, Matures, Price · face value and Traded volume sort by `rating`, `coupon`, `maturity`, `price` and `volume`. Income, Security, Rated on · outlook and Issuer type have no API sort key, so their headers do not sort.
- **`cells`** (W9a). The text of table cells, card fields and row detail, from the API's values through `format` and `labels`; nothing is computed. `bondCellText(column, bond, asOfDate)`: Bond is the issuer name ("Not on record" when null, for a group row too); Rating "AA+ · CRISIL" (the lead rating's notch, else its grade; the agency's short group label, or for `OTHER` its name as sent, else "Others"; decision 0005) or "Unrated"; Coupon · pays "8.94% · Pays monthly"; Matures "8 Jun 2029 · 2.5 yrs left"; Price · face value "₹1,14,200.5 · ₹1,00,000"; a pair with both parts missing reads "Not on record" once. `bondCellParts(column, bond, asOfDate)` gives the same cell as `{ main, sub }`, which the table shows on two lines (decision 0005); `bondCellText` joins them with " · ". `groupCellText(column, group)`: best to worst rating ("AAA to A-"), coupon range ("8% to 9.5%"), maturity range ("15 Jan 2027 to 31 Mar 2030"), summed volume and issuer type, one value when both ends are equal; other columns are empty. `groupCounts(group)` gives "12 bonds" and, above 0, "2 with a default on record". `groupMoreText(group)` gives "Show more bonds in <issuer>", `groupMoreRetryText(group)` "Retry loading more bonds in <issuer>" and `groupMoreErrorText(group)` "Could not load more bonds in <issuer>." ("this group" for the unnamed group; W16c, section 4.2). `defaultNotes(bond)` gives "ICRA rates this bond D" for each entry of `ratings` with notch `D` when `defaultOnRecord` is true.

### 3.2 `api`

- **`ScreenerClient`.** Interface with `listBonds(request, signal)` and `getFacets(request, signal)` (W12a), and `getBondDetail({ isin, quantity }, signal)` (decision 0006), which calls `GET /v1/screener/bonds/{isin}` with the ISIN as one encoded path segment and `quantity` only when it is not 1 (`bondDetailUrl`); a `404` is `client` with status 404. `getVolumes({ isin, scope, period, bucket }, signal)` (decision 0007) calls `GET /v1/screener/bonds/{isin}/volumes` with the ISIN as one encoded path segment and only the choices that differ from `BOND`, `3M` and `DAY` (`volumesUrl`). A bonds request is `{ filters, sort, volumePeriod, mode, pageToken? }`, where `mode` is one row per bond (`bonds`), one row per issuer (`groups`, sent as `groupBy=issuer`) or one expanded group (`group` with its `groupKey`, sent as `group`); a facets request is `{ filters, issuerSearch? }`, so a facets call cannot carry a list parameter. Each returns the W4 domain view type of its body (rows, groups and facets), or throws `ApiError` `{ kind: 'throttled' | 'unavailable' | 'network' | 'client' | 'server' | 'timeout', status? }`; `status` is set when the server answered with an error status.
- **`HttpScreenerClient`.**
  - Calls `GET /v1/screener/bonds?…` and `GET /v1/screener/facets?…`, relative paths, same-origin, with `credentials: 'omit'`. No origin, CORS mode or extra header is configured.
  - Query strings come from `canonicalQuery`, through `toBondsQuery(filters, sort, volumePeriod, mode, pageToken)` and `toFacetsQuery(filters, issuerSearch)` in `api/queries.ts`. Facets never receives list parameters. `issuerSearch` is sent as typed; an empty one is omitted. With every value at its default the path has no `?`.
  - Errors: `429` is `throttled`, `503` is `unavailable`, a `TypeError` from `fetch` is `network`, other `4xx` are `client`, other `5xx` are `server`. A call not answered in 10 seconds, body included, is aborted as `timeout`. An `AbortError` from a superseded request (the caller's signal aborted) is rethrown untouched, and so is any other unexpected error from `fetch`. `fetch` and the timers are injected (the browser's by default), so tests use fakes. The problem+json body of an error status is not read: the kind comes from the status.
  - Response bodies are JSON-parsed and shape-checked against the required properties of the domain view types (`api/shape.ts`): every property present, with its JSON type and `null` only where the view type allows it; enum members are checked as strings, and properties the view types do not name are allowed. A body that is not JSON or fails the check is `server`; a `TypeError` while reading it is `network`.
  - The client (W12a) uses no generated type and needs nothing from data-processing-service. W12b checks the view types against the generated types (section 5).
- **`withRetries(call, random, sleep)`** (G2 review).
  - `throttled` and `unavailable` are retried up to 3 times, from one shared budget. Before retry `n` (1, 2, 3) it waits a full-jitter delay: uniformly random between 0 and 1 s, 2 s, then 4 s (`floor(random() × cap)` milliseconds).
  - `network` is retried once, after a full-jitter delay of up to 1 s, from its own budget, so a network error between busy answers does not use a busy retry.
  - When a budget is used up, the last error is thrown.
  - Nothing else is retried: `client`, `server`, `timeout`, an `AbortError` and any other error are thrown at once.
  - `random` and `sleep` are injected, so tests use a fixed sequence and fake timers.
  - It has no retry hook (W13). `withRetries` calls `sleep` exactly once before each retry and only for a retried kind, so the query lifecycle derives "retrying" from its own `sleep`, and the reason (busy for `throttled` and `unavailable`, network otherwise) from a wrapped `call` that records the last error's kind. The lifecycle's sleep (`abortableSleep(timers, signal)`) rejects with the signal's reason when the call's signal aborts, so a superseded call stops during its retry wait.

### 3.3 `state`

- **`url.ts`.** `readFilters(location.search)` returns `{ filters, sort }` and `writeFilters(filters, sort)` returns the query string; both use the API's parameter names in canonical order (`canonicalQuery`), so a shared link is the query the page sends. Unknown or invalid parameters are dropped on read and never sent (W11):
  - dropped: unknown names (`volumePeriod` and grouping are preferences, not URL state), unknown enum values, a single-valued parameter (`q`, a bound, a flag, `sort`, `order`) given more than once, a flag other than `true`/`false`, an unknown `order`, a `sort` that is present but unknown, empty or repeated (which drops `order` too, since it was meant for that sort; `order` alone applies to the default sort), and a range that is off the grid, above its top or crossed (the whole range is used);
  - **API limits:** search text at most 64 characters (UTF-16 code units, after trimming and collapsing whitespace, as sent); a longer text is dropped. Each issuer value 1 to 256 characters (UTF-16 code units; the OpenAPI `maxLength: 256`, DPS LLD 20.7); a value outside that is dropped before the next cap. At most 20 distinct issuers; the first 20 in URL order are kept and the rest dropped. Malformed percent-encoding never throws: `URLSearchParams` keeps a stray `%` as text and decodes broken UTF-8 to U+FFFD, and the written query is well-formed;
  - `writeFilters` passes its query through `readFilters`, so a value the reader would drop is never written; an order equal to the sort's default is omitted.

  `createUrlWriter(history, timers)` writes filter changes through an injected history port and timers, with a 250 ms debounce window (LLD 4.1): a change while the URL is settled calls `pushState`, so Back returns to the previous filter set; a change within 250 ms of the last write calls `replaceState` on that entry and restarts the window. The current query is compared in canonical form (`canonicalSearch`, which reads and rewrites it), so a query equal to it however the browser encoded it (an apostrophe as `%27`, unsorted values, `utm_*`, `sort=rating`) writes nothing, and a re-write after Back never pushes over forward history. Landing normalisation: on a writer's first write (app creates exactly one writer per page, W16), a landing query that is not canonical is replaced by its canonical form with `replaceState`, adding no history entry; a first change that differs from the landing filters is then pushed as usual. `settle()` closes the window (after Back or on unmount). `browserHistory()` adapts `location` and `history` for app wiring and keeps `location.hash` when it writes (AC-18).
- **`preferences.ts`.** `loadPreferences()` and `savePreferences(p)` for `{ columns, compact, grouped, volumePeriod, startNoteDismissed, staleDismissedFor }` under the key `bs-prefs` (the last two, decision 0010: `true` only when stored as `true`, and a `YYYY-MM-DD` date or null), each wrapped in `try/catch` around reaching the store, reading and writing; both take an injected store source, `localStorage` by default. A throwing or corrupt store gives defaults: Essentials columns, not compact, not grouped, `1M` (AC-18). Nothing stored, stored text over 4096 characters, corrupt JSON or a non-object give all defaults; any id that is not a domain column id (`isColumnId`) gives the default columns; another invalid field gives its own default. Columns are restored by `shownColumns`: once each, in table order, always with Bond. `savePreferences` stores only the four fields and returns whether the store accepted them (W11).
- **`random.ts`.** `systemRandom`, a `RandomSource` (`() => number` in [0, 1)) that app injects wherever jitter is needed (W11).
- **`queryLifecycle.ts`.** The state machine of 4.1 (W13). `createQueryLifecycle({ client, timers, random }, inputs)` takes the `ScreenerClient`, timers and random source injected, and the inputs `{ filters, sort, volumePeriod, grouped, issuerSearch }`. It is framework-free: `getState()` returns an immutable snapshot `{ inputs, list, paging, facets, groups }` and `subscribe(listener)` reports each change, so app (W16) can use `useSyncExternalStore`. `list`, `facets` and each expanded group are a slice `{ status: 'idle' | 'loading' | 'loaded' | 'error', retrying: 'busy' | 'network' | null, data, error }`; `error` is `{ kind, status? }` with the `ApiError` kind and status, or `unexpected`. `paging` is `{ status: 'idle' | 'loading' | 'error', retrying, error }`. An expanded group's slice (`GroupSlice`) also carries its own `paging`, the state of its next-page call (W16c). Commands: `start()` (the first load, not debounced), `setFilters`, `setSort`, `setVolumePeriod`, `setGrouped`, `setIssuerSearch`, `loadMore()` (also the page Retry), `retry()`, `expand(groupKey)` (again after an error, it retries), `loadMoreInGroup(groupKey)` (also the group page's Retry, W16c), `collapse(groupKey)` and `dispose()`, after which every command does nothing.

### 3.4 `app`

Built in W16 (`src/app`):

- **`deps.ts`.** `AppDeps` are every global the page uses, injected: the `ScreenerClient`, timers, the random source, the history port, the preferences store, `matchMedia`, a Back and Forward subscription (`onPopState`) and the sentinel's `createObserver`. `browserDeps()` returns the browser's (`HttpScreenerClient`, `browserHistory()`, `localStorage`, `window.matchMedia`, `popstate`, `IntersectionObserver`). Decision 0012 removes the clock (`now()`), whose only use was the stale banner's age. `mountApp(document, deps = browserDeps())` renders `App` with them, so unit tests pass fakes.
- **`hooks.ts`.** `useLifecycleState(lifecycle)` and `useMediaQuery(matchMedia, query)`, both through `useSyncExternalStore`.
- **`BondScreen.tsx`** (decision 0006). When the landing URL names a bond (`readBond`: one `bond` value of 12 letters or digits, upper-cased), `App` renders `BondScreen` instead of the screener, and no query lifecycle or URL writer is created. It sends one details call per number of bonds (300 ms after the last valid change, the call it replaces aborted; Try again repeats it) and, once the answer names an issuer, one list call with that issuer, matured bonds included, by maturity (its own Try again asks again). Both handlers ignore a call whose signal is aborted. Once the details have answered, it also sends one volume series call per chart choice (decision 0007), the call it replaces aborted and its handlers guarded the same way. The amounts shown are the API's.
- **`App.tsx`.** On mount, `App` reads the landing URL (`readFilters`) and the preferences once, creates the page's one URL writer, then creates and starts one query lifecycle in an effect and disposes it on unmount. The page:
  - sends a filter change to `setFilters` and writes it with the current sort; a sort change to `setSort` and writes it with the current filters; Back and Forward settle the writer, then set the entry's filters only when they differ from the current ones in canonical form, and its sort likewise (W16 review R8), so a sort-only step sends only a bonds call and a filter step bonds and facets once;
  - keeps the four preferences in React state and saves each change; grouping and the volume period also go to the lifecycle; Hide filters is not stored;
  - sets `ScreenerLayout`'s `narrow` from `DRAWER_MEDIA_QUERY` and `ResultsTable`'s `layout="cards"` from `CARDS_MEDIA_QUERY`;
  - passes `list.data` itself as `page` and `deps.createObserver` (one reference per page) as `createObserver` (section 4.2, Infinite scroll);
  - shows `EmptyState` when the loaded list has no rows, with `facets` only while the facets slice is `loaded`; `ListStatus` shows the list slice, or the facets slice once the list is loaded, so a failed issuer search offers Retry;
  - shows an `h1` "Bond Screener", the stale banner from the bonds response's `latestTradeDate`, `latestTradeAgeDays` and `stale` (else the facets response's; decision 0012) with the preference `staleDismissedFor` (decision 0010), the header, the toolbar, the rail and the results.

## 4. Behaviour

### 4.1 Query lifecycle

```text
idle --filter change--> debouncing (250 ms; further changes restart it)
debouncing --elapsed--> loading: abort in-flight calls; send bonds page 1 and facets in parallel
loading --both 2xx--> loaded (rows replace the list; counts replace the rail and header)
loading --429 or 503--> retrying: show "Busy, retrying"; full-jitter wait (≤ 1 s, ≤ 2 s, ≤ 4 s); resend that call
loading --network error--> retrying once (≤ 1 s)
retrying --retries used--> error
loading --other 4xx, 5xx, timeout--> error: list area shows the error and Retry; rows and counts are cleared
error --Retry--> loading
loaded --sentinel visible and nextToken--> paging: one bonds call with pageToken; rows appended
paging --failure after retries--> loaded with an inline "Could not load more" and Retry below the rows (rows on screen are still current)
group loaded --"Show more bonds" and the group's nextToken--> group paging: one bonds call with group and pageToken; the group's rows appended
group paging --failure after retries--> group loaded with "Could not load more bonds in <issuer>." and the button as Retry (its rows are still current)
```

- Each change is debounced: the changes within 250 ms of the last one send their calls together, once. A filter change sends at most two calls (bonds and facets). A sort change, a volume-period change, or a grouping toggle sends only a bonds call. Typing in the rail's issuer search sends only a facets call with `issuerSearch`, debounced the same way. Expanding an issuer group sends one bonds call with `group` (AC-11).
- A response for a superseded query is discarded even if it arrives. Earlier results are never presented as current: from the moment a new query starts loading, the list is marked as loading, and on error it is emptied (AC-16).
- Refinements (W13):
  - A change marks the results it affects loading and aborts their in-flight calls at once, at the start of the debounce window, so nothing that arrives during the window is shown as current. Rows stay on screen marked loading until replaced or emptied.
  - Bonds and facets apply each as it answers: rows replace the list when the bonds call answers, counts when facets answers. A failure of either call of a filter change (and of the first load or a Retry of both) aborts the other and clears rows and counts, unless a newer change has superseded the other call (sent or still debouncing): that call is left alone and only the failed call's result is cleared. A failed bonds-only call (sort, period, grouping) clears the rows and keeps the counts, which are still current; a failed issuer search clears the counts and keeps the rows.
  - The facets call always carries the current `issuerSearch`, so a filter change keeps the rail's issuer list narrowed.
  - Retry resends the failed calls only. "Busy, retrying" is `retrying: 'busy'` on the slice (list, facets, page or group) whose call waits or is resent; a network retry is `retrying: 'network'`.
  - A list change (filters, sort, period, grouping) aborts the page call and every group call (a group's page calls included) and collapses expanded groups.
  - Paging inside an expanded group (W16c): `loadMoreInGroup(groupKey)` sends one bonds call with `group` and the group's `nextToken` as `pageToken`, only while the group is loaded, has a `nextToken` and its own next-page call is not running, so at most one call per group is in flight. It runs in the group's call slot, so collapsing the group or a list change aborts it and a late answer is discarded. The answer's rows are appended to the group's rows in the API's order and its `nextToken` replaces the group's. A busy or network answer is retried as for the page call, shown on the group's `paging` (`retrying: 'busy'` or `'network'`); a failure after retries sets the group's `paging` to `error` and keeps its rows; calling `loadMoreInGroup` again is the Retry. The group's own expansion state is unchanged by its page calls.
  - After `dispose()` every command does nothing: no call is sent and no listener is called.
- A `400` means the URL held a combination the server refuses: the error offers "Clear filters" instead of Retry. A `403` (the origin check failed, a deployment fault) is shown as the generic error with Retry.
- The page never shows a mix of two queries: a late page of an old query is dropped.

### 4.2 Screens

- **Header.** Match count (`totals.matching`), "% rated A or better", issuer count, active tags with remove buttons, and "Clear all" (AC-9). Presets "Pays monthly" and "Matures within 1 year" (AC-6).

  Built in W8 as `ResultsHeader` (`components/ResultsHeader.tsx`), presentational, with props `filters`, `facets` (null before the first facets response) and `onChange(filters)`, which receives the whole new filter set:
  - the search box (`SearchBox`) with the facets' issuers;
  - the presets as `aria-pressed` buttons in a group labelled "Presets", pressed while `activePresetOf(filters)` is theirs; a click sends `applyPreset`, so a click on the active preset clears it;
  - once facets have loaded, a summary: "12,345 bonds match", "70% rated A or better" (left out when nothing matches, from `formatRatedAOrBetter`) and "412 issuers", singular for one; before that, no summary. The summary sits in an `aria-live="polite"` paragraph that is always rendered, empty before facets load, so the first summary is announced (W8 review). The parts are separated by a space and an `aria-hidden` "·" ("12,345 bonds match · 70% rated A or better · 412 issuers"), so the announced text is not run together (W16b review R1);
  - while any filter is set, a list labelled "Active filters" with one item per `activeTags` tag and a button named "Remove <label>" (`removeTag`), then "Clear all" (`clearAll`).
- **Filter rail.** Sections as in the design (AC-4, AC-5):
  - Credit rating: grade chips (the lead rating's grade) and agency chips ("rated by": a bond matches when any selected agency rates it). A note under the agency chips says "A bond rated by several agencies is counted under each", because those counts can add up to more than the match count.
  - Coupon: dual slider 0–16 in 0.25 steps, with the 32-bin histogram and the unknown-count hint.
  - Price (decision 0004): the price of one bond in rupees, `priceMin` and `priceMax`, either end open.
  - Time to maturity: 0–10 years in 0.25 steps, the 20-bin histogram, and "Include matured".
  - Issuer: search box, the facets' issuers with counts, multi-select up to 20, and issuer-type chips.
  - Security and seniority.
  - Interest payout and structure.
  - More filters: "Hide bonds with a recorded payment default" (`hideDefaults`: any agency rating D, not only the lead rating), "Only bonds with credit enhancement (CE or SO rating)" (`creditEnhanced`, decision 0004) with the facets' `creditEnhancedCount` in brackets, and the disabled "needs data" entries.

  Every chip shows its facet count and is dimmed at zero unless selected. A range's top value means "no upper bound", as the API defines.

  Building blocks (W7a, presentational, in `components`):
  - **Chips.** `ChipGroup` is a `fieldset` with a `legend`, an optional info button beside the legend (never inside a `label`, W6 review), the chips and an optional note. Each `Chip` is an `aria-pressed` button with the count after the label. A value missing from the facets group counts as 0, and a dimmed chip has the class `chip-zero`. Before the first facets response (`counts` null), chips show no count and nothing is dimmed.
  - **Ranges.** `RangeFilter` is a `fieldset` with an info button beside its legend.
    - Each end has a native slider and a number input with the same name ("Coupon rate minimum"), `min` 0, `max` the top and `step` 0.25.
    - A slider applies on every change; moving one end past the other moves both.
    - A number input applies, on change, an on-grid value that does not cross the other end. A value that would cross it is shown as typed and emits nothing until blur or Enter; then it is applied and both ends move. So typing "12" into the maximum of 9 to 16 passes through "1" without moving the minimum. A value off the grid or out of range is shown as typed, emits nothing, and is discarded on blur or Enter (W7a review R1).
    - At the top, the maximum slider's `aria-valuetext` reads "16% or more, no upper bound", and an `output` summarises the range ("9% and above", "0 yrs to 1 yrs").
    - The histogram is an `ol` labelled "Bonds by coupon rate", with one item per bin and the text "15% to 15.5%: 30". Its height is in the CSS custom property `--bar-height`, set through React's `style` property (section 6).
    - The hint reads "N bonds have no coupon on record." ("maturity date" for maturity) when the unknown count is above 0. While the range is active it adds "and are hidden while this is set", because unknown coupons, and undated or unknown maturities, drop out only while the range is active (DPS LLD 20.7).

  - **Price (decision 0004).** `PriceFilter` (`components/PriceFilter.tsx`) is a `fieldset` "Price of one bond".
    - Each end has a text box ("Price minimum in rupees", placeholder "No minimum" or "No maximum") and, once facets have loaded, a native slider ("Price minimum") with `step` 1 over the indices of the facets' `priceHistogram` bins: index `i` is that bin's lower edge as the API sends it, the minimum's index 0 is an open end, and the maximum's last index (one past the last edge) is "No upper bound". The sliders therefore step on the API's 1–2–5 scale, and the site holds no scale of its own. Each text box is 6.25 rem wide (decision 0011), enough for "No maximum" at 12 px, so the slider beside it keeps its room (a text box otherwise takes its default 20 characters).
    - A slider applies at once; moving one end past the other moves both. A thumb sits at the highest edge at or below a typed minimum, and the lowest edge at or above a typed maximum.
    - A text box applies on blur or Enter: a price the API accepts (`priceText`: at most 10 whole digits and 2 decimals, sent without trailing decimal zeros), or an empty box for an open end. A crossed pair is applied swapped; any other text is discarded. Nothing is computed: the site compares and rewrites texts, and formats what it shows.
    - An `output` summarises the range ("Any price", "₹1,000 and above", "Up to ₹200", "₹1,000 to ₹5,000"), and the hint reads "N bonds have no price on record.", adding "and are hidden while this is set" while the range is active.
    - The price histogram's bars are not drawn: their heights would have to be scaled in the browser.
    - The active tag reads "Price ₹1,000 to ₹5,000", "Price ≥ ₹1,000" or "Price ≤ ₹200"; the flag's tag reads "Credit enhanced only". Neither gives an empty-state suggestion.

  The rail (W7b) is `FilterRail` (`components/FilterRail.tsx`), presentational. Its props are `filters`, `facets` (null before the first facets response), `issuerSearch`, `onIssuerSearchChange(text)` and `onChange(filters)`, which receives the whole new filter set. It renders a plain `div` (`filter-rail`), not a landmark: the layout's aside labelled "Filters", or the drawer's dialog, names its region, so the page has exactly one complementary landmark named "Filters" (W16b).
  - Each section is a `section` labelled by its `h2`, with info buttons beside headings, legends and checkbox labels.
  - The seven chip groups are driven by one table keyed by the facets group.
  - Issuer (`IssuerFilter`), a `fieldset`:
    - a search box of at most 64 characters (the API's `issuerSearch` limit; the input refuses more);
    - the facets' issuers as chips with counts, in the facets' order, then any selected issuer the facets do not list, without a count, so it can be cleared;
    - with 20 selected, the other issuers are disabled and "At most 20 issuers can be selected." is shown; "No issuer matches." is shown when the list is empty.
  - The flags are checkboxes: "Include bonds that have already matured", "Hide bonds with a recorded payment default" and, since decision 0004, "Only bonds with credit enhancement (CE or SO rating)" with an info button (topic `creditEnhancement`).
  - The "needs data" entries are disabled buttons named "Industry needs data", "Listing status needs data", "Tax treatment needs data" and "Open for subscription needs data" (AC-7).
- **Search box.** Free text, at most 64 characters (the input refuses more), labelled and placeholdered "Search issuer, ISIN or BSE code", the fields the API's `q` matches (decision 0003). While typing, suggestions list up to six of the facets response's `issuers` that contain the text. Picking one adds it to the issuer filter and clears the text. Built in W7b as `SearchBox` (`components/SearchBox.tsx`; the header places it in W8), with props `filters`, the facets' `issuers` and `onChange(filters)`:
  - suggestions match the normalised text, ignoring case;
  - they leave out selected issuers and keep the facets' order;
  - each is a button named like "HDFC Bank Limited 1 bond", disabled while 20 issuers are selected;
  - there is no arrow-key navigation of the suggestions (tech debt).

  Known limit (W7b review R3, W13): suggestions come from the one facets response the rail also uses, whose `issuers` hold only the top 40 issuers and are narrowed by the rail's `issuerSearch` (data-processing-service LLD 20.8). So while the rail's issuer search holds text, the header suggests only issuers matching both texts, often nothing. Independent suggestions would need a second facets call without `issuerSearch` on every filter change, past AC-3's two calls, so v1 keeps this behaviour.
- **Toolbar** (AC-10, AC-12):
  - Sort select: Rating best first, Coupon high to low, Maturity soonest, Price in ₹ low to high, Issuer A to Z, Traded volume high to low.
  - Group by issuer, Compact rows, Hide filters.
  - Columns menu with the three presets and per-column checkboxes.

  Built in W8 as `Toolbar` (`components/Toolbar.tsx`) and `ColumnsMenu` (`components/ColumnsMenu.tsx`), presentational. `Toolbar` takes `sort`, `grouped`, `compact`, `filtersHidden` and `columns`, each with its change callback (`onSortChange`, `onGroupedChange`, `onCompactChange`, `onFiltersHiddenChange`, `onColumnsChange`):
  - the sort select, labelled "Sort by", has one option per key; its option labels are `SORT_LABELS` in `domain/sort.ts`, each naming its key's default order, and choosing one sends `{ key }` with that default order. While a column header has reversed the order (`isReversed(sort)`), the select also shows an extra option right after its key's option, named by `REVERSED_SORT_LABELS` ("Coupon low to high", "Rating worst first") and selected, so the select never claims the default order and re-choosing the default option sends a change. Choosing the extra option itself sends nothing (W9, W8 review R3);
  - "Group by issuer", "Compact rows" and "Hide filters" are `aria-pressed` buttons with fixed labels; a click reports the opposite state;
  - the columns menu is a "Columns" button (`aria-haspopup="dialog"`, `aria-expanded`) that opens a modal popup (`role="dialog"`, `aria-modal="true"`, labelled "Columns"): the three sets as `aria-pressed` buttons, pressed while `shownColumns(columns)` is exactly the set's, a checkbox per column with Bond checked and disabled (`toggleColumn`), and "Done". Opening focuses its first control; Tab and Shift+Tab wrap inside the popup. Esc (ignored when `defaultPrevented`, as for info buttons; a handled Esc is marked with `preventDefault()`), "Done" or the button closes it and returns focus to the button; a click outside closes it without moving focus, so a control it focused keeps focus, and the document click listener is removed once it closes (W8 review).
- **Table.**
  - Sortable headers toggle direction. The Traded volume header holds the period select.
  - The Rating cell shows the lead rating (chosen by agency preference) and its agency. The Bond cell shows a "Default on record" tag when `defaultOnRecord` is true, whatever the lead rating; group rows show "N with a default on record" from `defaultOnRecordCount` when it is above 0.
  - Group rows show bond count, best-to-worst rating, coupon range, maturity range and summed volume. They expand on click or Enter (AC-11).
  - Clicking a row, or Enter/Space on it, opens the detail (AC-13):
    - ISIN, BSE scrip code;
    - the lead rating with agency, rating date and outlook, then every agency's current rating (agency, rating, date, outlook) from `ratings`;
    - backing, repayment priority, issuer type;
    - credit enhancement ("Yes: a current rating is marked CE or SO" or "None on record", decision 0004);
    - last-day volume, last price date, price of one bond in ₹, face value;
    - income per ₹1 lakh face value ("Not on record" for part-repayment bonds);
    - when `defaultOnRecord` is true, "Default on record" with each agency whose current rating in `ratings` has notch `D`, for example "ICRA rates this bond D", even when the lead rating shown is not D;
    - "Not on record" for NSE symbol and BSE security name. A row has no outstanding face value: the list sends none, and the bond page shows it (decision 0012).

  Since decision 0008 the row detail follows the reference design's row expansion: the fields, then the **Cash flow** section (`RowCashFlow`, wired by `app/RowCashFlowLoader.tsx` through `ResultsTable`'s `renderCashFlow`: closed until opened, then one details call per number of bonds, stepped by − and + with the input's own `stepDown`/`stepUp`, showing the API's payments, "Total of these payments", and since decision 0012 the purchase rows and "In plain words" of the Cash flows section below), then every agency's current rating, ending with a "View full details →" link to the bond's page (`bondHref`). The How to buy card is on the bond page only. Since decision 0003 the bond page's detail starts with a **How to buy** card, a `section` labelled by its `h2`: "Listed bond. Buy it on the exchange through your broker."; the ISIN with a Copy ISIN button (only when `copyText` is passed; it reads "Copied" after a copy and "Copy failed: select the ISIN and copy it" after a refusal); "Minimum: 1 bond, about ₹X at its last trade on D." from `lastTrade` as sent, or "Minimum: 1 bond." without a price; since decision 0012 the price-age line under the minimum, always shown and emphasised (warning palette, `strong`) when the API's `priceStale` is true, the matured line, and the thin-trading line on the warning palette when `thinlyTraded` is true (section "Derived values: wording"); the advice to place a limit order; and, when `mayBeRestricted(bond)` (`domain/howToBuy.ts`: face value of ₹10 lakh or more, or `SUBORDINATED`), the note "Some bonds of this kind have a higher minimum or are restricted to certain investors. Check with your broker before you order." on the warning palette. `copyText` comes from `AppDeps.copyText` (the page's clipboard, rejecting when it is missing or refuses) through `ResultsTable`.

  The detail is built in W9a as `BondDetail` (`components/BondDetail.tsx`), presentational, with props `bond` and `id` (the element the row's `aria-controls` names): a description list of the AC-13 fields (ISIN, BSE scrip code, the lead rating, its agency, rating date and outlook, security, repayment priority, issuer type, last-day volume, last price date, price of one bond, face value, income per ₹1 lakh face value / yr, and "Not on record" for NSE symbol and BSE security name; on the bond page also "Outstanding face value" from `outstandingFaceValueText`, passed in by `BondPage` as the optional prop `outstandingFaceValue`, its basis line under the value; and the optional prop `howToBuyLines`, the How to buy card's `priceAgeLine`, `maturedLine` and `thinTradingLine` as `BondPage` fills them; decision 0012), "Default on record" with `defaultNotes`, then a table captioned "Every agency's current rating" (agency, rating, rated on, outlook), or "No agency rating on record" when `ratings` is empty. The table, group rows and cards that show it are W9.

  Built in W9 as `ResultsTable` (`components/ResultsTable.tsx`), presentational. It takes `page` (the lifecycle's list data: rows, or issuer groups when grouped, and `nextToken`), `columns`, `layout` (`'table'`, or `'cards'` at 700 px or less, which app decides from a media query in W16), `compact`, `sort` with `onSortChange`, `volumePeriod` with `onVolumePeriodChange`, `groups` (the lifecycle's expanded groups by `groupKey`, each `{ status, data }`) with `onExpandGroup` (also the group's Retry) and `onCollapseGroup`, `onLoadMore`, and an injected `createObserver` (the browser's `IntersectionObserver` by default):
  - a sortable header (`columnSortKey`) is a button that sends `toggleOrder(sort, key)`; only the sorted header carries `aria-sort`, `ascending` or `descending` from the effective order. The Traded volume header also holds the period select, labelled "Traded volume period", with the `VolumePeriod` labels;
  - the table keeps native table semantics: no role on the table and no ARIA state on a `tr` (W18 review round 1, R2, plan owner's decision; axe `aria-conditional-attr` fails `aria-expanded` on a plain table's row). Each bond and group row's first cell holds a disclosure button (`.row-toggle`), the row's only Tab stop and the holder of its state, as the card layout's buttons are. The button has no click handler of its own: its click, from a pointer or from Enter or Space, bubbles to the row, whose handler toggles once, as a click anywhere on the row does. An expanded row has the class `expanded`, which the stylesheet highlights;
  - a bond row is a `tr` whose first-cell button carries `aria-expanded` and, while open, `aria-controls` naming its `BondDetail` in the next row; the button holds the issuer, the ISIN and the "Default on record" tag, which are its accessible name. A click on the row, or Enter or Space on the button, opens or closes the detail. Several details may be open; each bond's state is held by ISIN in the component;
  - a group row is a `tr` whose first-cell button carries `aria-expanded` and holds the issuer, "N bonds" and "N with a default on record" (as the group card's button, it has no `aria-controls`: the group's bonds are rows after it, not one element); the other cells hold `groupCellText`. A click on the row, or Enter or Space on the button, expands it (`onExpandGroup`) or collapses an expanded one. An expanded group shows "Loading bonds…", its bonds as bond rows, or "Could not load this issuer's bonds." with Retry. A group whose `bond` is set (one bond) is shown as a plain bond row;
  - paging inside an expanded group (W16c; a button, chosen by the plan owner, not a second scroll sentinel): after a loaded group's bonds, while the group's page has a `nextToken` or its next page failed, one native `button` (in a full-width row in the table, in an item of the card's bond list in cards, so it is reachable by Tab and operated by Enter or Space in both layouts) asks for the group's next page through `onLoadMoreInGroup(groupKey)`. Its label shows no number (plan owner, W16c review R1; the group row above shows the API's `bondCount`): "Show more bonds in <issuer>", or "this group" for the unnamed group. It is the same element in every state and only its label and attributes change, so focus never leaves it (W16c review R2): while the page loads it has `aria-disabled="true"` (styled as a disabled button) and ignores clicks, and "Busy, retrying" (`role="status"`) follows it while the call is retried after a busy answer; after a failure it reads "Retry loading more bonds in <issuer>", with "Could not load more bonds in <issuer>." (`role="alert"`) next to it. Without a `nextToken` nothing follows the rows. When a page the button asked for is the group's last, the button goes away; if focus was lost with it (on the document's body), focus moves to the first appended row's button, or that card's button (W16c review R3); focus that moved elsewhere meanwhile is left alone. `ResultsTable` takes `onLoadMoreInGroup`, and each `ExpandedGroup` carries `paging` (`{ status, retrying }`);
  - cards: a list with one item per row; the item's button (issuer, ISIN, default tag) carries `aria-expanded` and opens the detail, which its `aria-controls` names while open, and a description list gives each shown column's card label and text (a group card lists only its non-empty fields). The period select sits above the cards, in a label whose visible text is "Traded volume" (its accessible name stays "Traded volume period");
  - below the rows (W10a), from the `paging` prop (the lifecycle's paging `{ status, retrying }`): "Could not load more." with Retry (`onLoadMore`, the lifecycle's `loadMore`) after a page failed, and "Busy, retrying" while a page call is retried after a busy answer; nothing for a network retry or otherwise;
  - every header and cell carries its column's class (`col-<id>`, such as `col-price`), so the stylesheet keeps the numeric columns from wrapping (W16b);
  - wired by app in W16 (section 3.4). W10b adds the site stylesheet (palettes, layout, drawer, footer); W16b styles the table, cards, detail and states.
- **Infinite scroll.** An `IntersectionObserver` sentinel 400 px below the last row requests the next page (AC-3). Built in W9: while the page has a `nextToken`, a sentinel after the rows is observed with `rootMargin` `0px 0px 400px 0px`, so `onLoadMore` is called when it comes within 400 px below the viewport; the observer is recreated after the rows change, whether a page is appended or a new query replaces them with as many rows (so a sentinel still in view asks again, W9 review R1) and disconnected when no page is left. The lifecycle's `loadMore` ignores a call while a page call runs. App (W16) must pass the lifecycle's `list.data` reference as `page` and a stable `createObserver` reference (W10a review R3): a new `page` object or factory on another state change, such as a paging error, would recreate the observer, which fires at once on a visible sentinel and asks again in a loop. W16 tests that a paging error with the sentinel visible creates no new observer. The sentinel is 1 px high (`.scroll-sentinel` in `styles.css`, W16 review R1): in WebKit, a zero-height target inside the results column, which scrolls horizontally (`overflow-x: auto`), gets one non-intersecting callback and is never reported again, so page 2 was never asked for.
- **Stale banner.** When stale: "Prices as of D MMM YYYY, the latest trade on record (N days ago)." (AC-14; wording and dismissal, decision 0010; age and stale flag from the API, decision 0012). `StaleBanner` (`components/ResultStates.tsx`), with props `latestTradeDate`, `latestTradeAgeDays`, `stale`, `dismissedFor` and `onDismiss` (the clock prop `now` is gone), renders a `Notice` named "Data age" when `staleBannerText` returns a sentence (the API's `stale` is `true`) and the date is not `dismissedFor`, otherwise nothing; N is `latestTradeAgeDays` as sent. Its close button passes the date to `onDismiss`; App stores it as the preference `staleDismissedFor`, so a later stale date shows the banner again.
- **Empty state.** "No bonds match all of these", suggestions from `emptyStateSuggestions` as "Remove ‘X’ → N bonds", and "Clear all filters" (AC-15). Built in W10a as `EmptyState` (`components/ResultStates.tsx`), with props `filters`, `facets` (null before the first response: no suggestions) and `onChange(filters)`: a heading, one button per suggestion ("Remove ‘Rating AA’ → 1,234 bonds", "1 bond" in the singular) sending `removeTag`, and "Clear all filters" sending `clearAll`. App shows it when the loaded list has no rows (W16). App passes `facets` only while the facets slice's status is `loaded`, and `null` otherwise, so the suggestions never mix the counts of two queries (LLD 4.1; W10a review R2).
- **List area states** (AC-16, LLD 4.1). Built in W10a as `ListStatus` (`components/ResultStates.tsx`), with props `status`, `retrying` and `error` (the lifecycle's list slice; app may pass the facets slice's too), `onRetry` and `onClearFilters`:
  - while loading with `retrying: 'busy'`, a `role="status"` paragraph "Busy, retrying"; a network retry shows nothing more than loading;
  - after a failure, a `role="alert"` area: "Could not load the bonds." with Retry (`onRetry`); for a `400`, "The screener cannot apply this combination of filters." with "Clear filters" (`onClearFilters`) instead of Retry. A `403` is the generic error with Retry;
  - otherwise nothing.
- **Footer.** "Not investment advice." with a risk and data note (no yield wording) (AC-20). Built in W10b as `Footer` (`components/ScreenerLayout.tsx`): a `footer` whose paragraph reads "Not investment advice." then `FOOTER_NOTE`. Since decision 0003 the note reads "Ratings are the opinions of rating agencies. Prices and volumes are shown as recorded and may be incomplete or out of date. Bonds carry risk, including the loss of some or all of your money. Check current prices and the offer documents, and speak to a SEBI-registered adviser if you are unsure." It names no data source: ratings come from the NSDL depository dataset, not from the agencies directly (W10b review R1).
- **Start note (decision 0003, 0010).** `StartNote` (`components/ScreenerLayout.tsx`), placed by App under the stale banner until it is dismissed: a `Notice` named "Tip", "**Start with 1 bond.** Most bonds listed here can be bought one at a time on the exchange." Its close button sets the preference `startNoteDismissed`.
- **Notice (decision 0010).** `Notice` (`components/Notice.tsx`) with `tone` (`info` or `warn`), `label`, `onDismiss` and its text: a `role="note"` box named by `label`, one 14 px paragraph and a 28 px close button named "Dismiss <label>" with a hidden × icon. Closing moves focus to the next notice's close button, else to the page's search box.
- **Results header rows (decision 0010).** `ResultsHeader` renders `.results-find` (the search box, growing to 26 rem, beside the presets) and `.results-bar` (the match summary beside its `options`, the toolbar App passes), both wrapping flex rows; the active tags follow. `ScreenerLayout`'s `toolbar` slot is optional and App leaves it empty.
- **Filter rail density (decision 0011).** In the rail only section headings are 14 px (semibold); chips (at least 28 px tall), inputs (28 px), the checkbox, legends, notes and summaries are 12 px, notes and summaries muted. Issuers are a column of left-aligned rows with the count at the right. Range boxes are 4.5 rem and the price boxes 6.25 rem wide; info buttons are 20 px. Under `pointer: coarse` rail chips are 14 px and rail inputs 16 px in 36 px boxes.
- **Glossary (decision 0003).** `ScreenerLayout` renders the `h1` "Bond Screener" in a `site-title` row at the top of `main`, beside a link-styled button, "New to bonds? Learn the terms" (`GLOSSARY_BUTTON_LABEL`), with `aria-haspopup="dialog"` and `aria-expanded`. It opens `GlossaryDialog` (`components/Glossary.tsx`), rendered outside the page like the drawer, with the page inert while it is open: a modal `role="dialog"` labelled "Bond terms in plain words" over a backdrop, listing `GLOSSARY` (`domain/glossary.ts`) as a description list: twelve terms (Bond or NCD, Listed, Face value, Price, Coupon, Maturity, Credit rating, Secured and senior, Credit enhancement (CE), Traded volume, Limit order, ISIN), each with its meaning and an optional muted note. The terms list scrolls on its own and is a Tab stop (`tabIndex=0`, labelled "Terms"), so keyboard users can scroll it; the header with Close stays in view. Opening focuses Close; Tab and Shift+Tab wrap between Close and the list (`keepFocusInside`, `components/focusTrap.ts`, shared with the filter drawer); Esc not already handled inside, Close and a click on the backdrop close it, and focus returns to the button once the page is no longer inert. No term mentions yield or principal.
- **Type scale (decision 0009).** `styles.css` sets every font size from five `:root` tokens: `--text-xs` 12 px, `--text-sm` 14 px, `--text-md` 16 px (body), `--text-lg` 18 px and `--text-xl` 22 px, with line heights `--leading-tight` 1.25, `--leading-snug` 1.4 and `--leading-normal` 1.5. Headings are semibold with size-matched negative tracking; text fields are never under 16 px (no iOS focus zoom); the font stack is Inter, then a metric-matched local Arial face (`Inter Fallback`), then the system UI fonts; weights are 400 and 600 only.
- **Rating pill (decision 0003).** The rating cell of bond rows and cards renders `RatingPill` (`components/RatingPill.tsx`): the notch, or "Unrated", in a `rating-pill rating-pill-<tone>` span, then the agency on a muted second line (`cell-sub`) after a visually hidden " · ", so its text equals `bondCellText('rating')`. Every other two-part bond cell shows its second line the same way (decision 0005: 14 px cells, 12 px muted second lines and headers, right-aligned numbers, `--line` rules, the rail as a `--surface` panel). `ratingTone(grade)` (`domain/ratingTone.ts`) maps the API's grade to `aaa`, `aa`, `a`, `bbb`, `low` (BELOW_BBB and DEFAULT) or `none` (UNRATED, or no rating); each tone has a background token (`--grade-aaa` … `--grade-low`, and `--surface` for `none`) that meets 4.5:1 with `--text` in both palettes. Group rows keep their text range.
- **Bond page (decision 0006).** `/?bond=<ISIN>` renders `BondPage` (`components/BondPage.tsx`) from `GET /v1/screener/bonds/{isin}`:
  - A sticky bar (`header`, `.bond-bar`, `position: sticky`): "← All bonds" (a link to `/`), the issuer name as `h1` (the ISIN until the answer, "Not on record" without a name), the ISIN, rating pill, coupon, maturity and price, and the section links (`nav` "Sections") to Overview, Security, Trading, Cash flows and Issuer's bonds. Each section is a `section` region labelled by its `h2`. Every line of the bar is one line at any width: the name is cut with an ellipsis, and the figures and section links scroll sideways (the figures row is a Tab stop labelled "Key figures" so keyboard users can scroll it). The Overview repeats the full name, the coupon and every other figure of the bar. The bar's height therefore never depends on the bond, and the sections' `scroll-margin-top` (10rem, 8rem at 40rem or narrower, where the bar also hides the figures) keeps a jumped-to heading below it.
  - Overview: issuer (the full name, or "Not on record"), coupon, issue date (`issueDate`) and maturity date, then `BondDetail` with How to buy (with the price-age, matured and thin-trading lines, decision 0012), every field and the outstanding face value, without the row's Cash flow section and "View full details →" link (decision 0008). The row detail elsewhere ends with that link (`bondHref`, `domain/bondPage.ts`).
  - Security and collateral: "Security cover" as `value` "of" `basis`, or "Not on record" when there is no cover or no value; each collateral asset as recorded (type, description, remarks), or "No collateral asset on record".
  - Trading: one row per period (1 week to 6 months) with this bond's units and "All N of the issuer's bonds" (`issuerBondCount`), as sent. Under it, the liquidity chart (`LiquidityChart`, `components/LiquidityChart.tsx`; decision 0007), from `GET /v1/screener/bonds/{isin}/volumes`. It is asked for once the details call has answered, starting with this bond's 3 months of daily bars. Three choices each send one call and abort the one they replace: "Whose trading" (this bond, or all N of the issuer's bonds, disabled without an issuer name), "Over" (1, 3, 6 or 12 months) and "Bars" (daily, weekly or monthly). The bars are an `ol` in a `figure` whose caption gives the total, the dates and the bar length as sent. They share the plot's width with no gap and may shrink below a pixel (12 months of days on a phone), separated above the phone breakpoint by an inset shadow that takes no width (on a phone a bar can be thinner than the shadow, so dense bars read as one area); nothing overflows. Nothing clips the plot either: it has a top margin, so a band line at 100%, drawn just above the bars, stays clear of the caption. Each bar is an `li` whose height is the API's `heightPercent` (`--bar-height`), named "D MMM YYYY to D MMM YYYY: N traded". The usual range is two dashed lines at the API's `lowPercent` and `highPercent` (`--band-at`), in `--text` on a `--bg` halo so they read over the bars, stated as "Dashed lines: the usual range, L to H per bar". There is no band without one. Under the figure, a paragraph gives the series' liquidity statistics as sent (`liquidityText`, decision 0012), for this bond or for the issuer's bonds; it is left out when the series has no bar. The states are "Loading the chart…", "The chart could not be loaded." with Try again (an answered series stays), and "No BSE market day in this window".
  - Cash flows: "Number of bonds", a `type="number"` input (1 to 10,000, step 1) whose text is sent as `quantity` once `parseQuantity` accepts it; otherwise it is `aria-invalid` with the hint "Enter a whole number of bonds from 1 to 10,000." The table lists `payments` (date, kind label, and `forQuantity`'s interest, principal and total), then "Total of these payments" (`totalForQuantity`; "Total you receive" before decision 0012) and "Per bond" (`totalPerBond`); `null` is "Not on record". Its caption names the as-of date and the number of bonds. "No future payment on record" without payments. After it (decision 0012), shown whether or not payments are listed: a description list labelled "For N bonds" with the rows You pay, Total you receive and You earn (`purchaseRows`), then a `section` labelled by its `h3` "In plain words" with one paragraph per sentence (`plainWords`). The row Cash flow section (decision 0008) shows the same list and summary under its table. The table sits in a box that scrolls sideways (`.bond-cash-flows`), a Tab stop labelled "Payments" so keyboard users can scroll it.
  - Bonds from this issuer: the first page of the list call with the issuer filter, matured included, by maturity, each a link to its page and this bond marked `aria-current="page"` with "(this bond)"; then "See all of <issuer>'s bonds in the screener" (`issuerHref`: the screener with that issuer filter and matured bonds included, so it lists what this section lists). A failed list call shows "The issuer's bonds could not be loaded." with Try again, which asks again.
  - States: "Loading the bond…" (`role="status"`), "No bond with ISIN … is in the screener. Back to all bonds" for a `404`, and "The bond could not be loaded." with Try again (`role="alert"`). A failure after an answer keeps it, with "The cash flows for this number of bonds could not be loaded." and Try again. A call's answer or failure is ignored once the call is replaced or the page closes (its signal is aborted), so the latest number of bonds always wins.
- **Derived values: wording (decision 0012; approved at G2 2026-12-19).** Braces hold API values, formatted by `format` (rupees with `₹`, `en-IN` grouping and every fraction digit sent; dates as `27 Nov 2026`; counts with `en-IN` grouping). Word forms are formatting (section 1): `{bonds}` is "1 bond" or "N bonds" and `{them}` "it" or "them" by `cashFlows.quantity`; `{age}` is `daysAgoText(lastTradeAgeDays)`: "today" for 0, "1 day ago", "N days ago". No sentence holds a number the API did not send, and each template is chosen by a `null`, a boolean or an enum the API sent, or whether a list the API sent is empty.

  *You pay, Total you receive, You earn* (`purchaseRows`; a description list labelled "For {bonds}"):

  | Row | Value | When the API sent `null` |
  |---|---|---|
  | You pay | "about ₹{youPay}" | "Not on record: no trade price" |
  | Total you receive | "₹{youReceive}" | "Not on record" |
  | You earn | `MORE`: "₹{youGetBack.by}"; `LESS`: "−₹{youGetBack.by}" (U+2212 in the template); `SAME`: "₹0" | "Not on record" (`youGetBack` is `null`) |

  *In plain words* (`plainWords`; one paragraph each, in this order):

  0. When `bond.matured` is `true`: "This bond matured on {bond.redemptionDate}; it may no longer trade." Otherwise no sentence. The values below are still shown as sent (owner, G2 answer Q1). The API gives the `FULL_REDEMPTION` basis only for a matured row (DPS guard, owner answer G2-R2), so a separate "fully redeemed" sentence could never be chosen and there is none.
  1. With `youPay`: "Today, you pay about ₹{youPay} for {bonds}, at the last traded price of ₹{bond.lastTrade.closePrice} on {bond.lastTrade.tradeDate} ({age})." Without: "There is no trade price on record for this bond, so what you would pay today is not known."
  2. With `youReceive`: "If you hold {them} until {bond.redemptionDate}, you receive ₹{youReceive} in all from the payments on record that are still due." (Without a redemption date, "until the last payment" replaces "until {date}".) When `totalForQuantity.interest` and `.principal` are both sent, it adds: "Of that, ₹{interest} is interest and ₹{principal} is face value paid back." Without `youReceive` and with no payment listed: "No future payment of this bond is on record, so what you would receive is not known." Without `youReceive` and with payments listed: "Some payments of this bond have no amount on record, so what you would receive in all is not known."
  3. With `youGetBack`: `MORE`: "You get back more than you paid, by about ₹{youGetBack.by}."; `LESS`: "You get back less than you paid, by about ₹{youGetBack.by}."; `SAME`: "You get back about what you paid." Without it, no sentence (1 or 2 already says what is missing).
  4. With `youPay`: "This uses the last traded price. The price you pay may differ, the seller may add interest built up since the last payment, and each payment goes to whoever holds the bond on its record date." Without, no sentence.

  *Price age* (How to buy, under "Minimum: 1 bond, about ₹X at its last trade on D." or "Minimum: 1 bond."; shown whenever `lastTradeAgeDays` is sent): "Its last trade was on {bond.lastTrade.tradeDate} ({age})." When `priceStale` is `true` the line is emphasised and adds: "The price may have changed since, so check the current price with your broker before you order."

  *Matured* (How to buy, on the warning palette): sentence 0 above, chosen the same way.

  *Thin trading* (How to buy, only when `thinlyTraded` is `true`, on the warning palette): "No units traded on BSE in the 3 months up to {latestTradeDate}. You may find few sellers when you buy, and few buyers when you sell."

  *Outstanding face value* (bond page detail; label "Outstanding face value"; main text "₹{value} per bond", second line by `basis`):

  | `basis` | Second line |
  |---|---|
  | `PARTIAL_REDEMPTION` | "After the part repayment due on {changedOn}" |
  | `FULL_REDEMPTION` | "Fully redeemed: due on {changedOn}" |
  | `ORIGINAL_FACE_VALUE` | "As issued; NSDL's payment schedule shows no part repayment due by {asOfDate}" |
  | `LAST_TRADE` | "From the exchange's record of the last trade on {bond.lastTrade.tradeDate}" |
  | `outstandingFaceValue` is `null` | the whole field reads "Not on record" |

  *Liquidity statistics* (`liquidityText`, under the chart; left out without bars). Counted from the first traded day in the window (owner, G2 answer Q2):
  - `BOND`, with `firstTradedDay`: "Since its first trade in this window on {firstTradedDay}, traded on {daysTraded} of {marketDays} BSE market days. Longest stretch without a trade: {longestNoTradeDays} market days. Last trade: {lastTradedDay}."
  - `ISSUER`, with `firstTradedDay`: "Since the first trade of any of the issuer's bonds in this window on {firstTradedDay}, one or more of them traded on {daysTraded} of {marketDays} BSE market days. Longest stretch without a trade: {longestNoTradeDays} market days. Last trade: {lastTradedDay}."
  - Without `firstTradedDay` (nothing traded): `BOND` "Not traded on any of the {marketDays} BSE market days in this window."; `ISSUER` "None of the issuer's bonds traded on any of the {marketDays} BSE market days in this window."
  - "market day" is singular for 1.

  *Stale banner* (decision 0010's text, now from the API): "Prices as of {latestTradeDate}, the latest trade on record ({latestTradeAgeDays} days ago).", shown only when `stale` is `true` and the date is not dismissed.
- **Responsive (AC-19).**
  - At ≤ 900 px the rail becomes a bottom drawer (modal dialog), opened by a Filters button and closed by Esc, its close button, or "Show N bonds" (N is `totals.matching`).
  - At ≤ 700 px rows render as cards with labelled fields.
  - Nothing overflows horizontally at 360 px.

  Built in W10b as `ScreenerLayout` (`components/ScreenerLayout.tsx`) and `FilterDrawer` (`components/FilterDrawer.tsx`), presentational. `ScreenerLayout` takes `narrow`, `filtersHidden` (the toolbar's Hide filters), `matching` (`totals.matching`, null before facets load) and the page's parts as elements: `header`, `toolbar`, `rail` and `results`. App (W16) sets `narrow` while `DRAWER_MEDIA_QUERY` (`(max-width: 900px)`) matches and passes `layout="cards"` to `ResultsTable` while `CARDS_MEDIA_QUERY` (`(max-width: 700px)`) matches; both constants are exported by `ScreenerLayout.tsx`, so the component reads no media query itself.
  - Wide: the rail in an `aside` labelled "Filters" (left out while `filtersHidden`) beside `main` (header, toolbar, results), then the footer.
  - Narrow: a "Filters" button (`aria-haspopup="dialog"`, `aria-expanded`) replaces the aside. It opens `FilterDrawer` outside the page, and the page is `inert` while it is open.
  - The drawer is a `role="dialog"` with `aria-modal="true"`, labelled by its "Filters" heading. It holds "Close filters", the rail and "Show N bonds" ("Show 1 bond", "Show 12,345 bonds", or "Show bonds" before facets load). Opening focuses its first control (the close button); Tab and Shift+Tab wrap inside. Esc (ignored when `defaultPrevented`, as an open info popover does; a handled Esc is default-prevented), the close button or "Show N bonds" closes it. Focus then returns to the Filters button, once the page is no longer inert. Mounting moves no focus, and a re-render (a new `matching`) leaves focus where it is. Widening the page closes the drawer; when focus was in it, focus moves to the rail's aside (`tabIndex=-1`), and is otherwise left alone.
  - The results column scrolls a wide table horizontally rather than the page.
- **Themes (AC-20).** Light and dark follow `prefers-color-scheme`. A `data-theme` attribute on the root can force either (used by tests). Both palettes meet WCAG 2.1 AA contrast. `prefers-reduced-motion` disables transitions.

  Built in W10b as `src/app/styles.css`, linked from `index.html`, so Vite emits it as a file and the build has no `<style>` element (section 6):
  - each colour token on `:root` is `light-dark(light, dark)` with `color-scheme: light dark`, so the system setting picks the palette; `:root[data-theme='light']` and `[data-theme='dark']` set `color-scheme` to force one. The production build lowers `light-dark()` to custom-property fallbacks for older browsers;
  - no rule names a colour outside the tokens. Text pairs meet 4.5:1 and borders and focus rings 3:1 in both palettes;
  - components (W16b): the results header is a grid; the match summary, presets, active tags and toolbar are wrapping, centred flex rows with a gap; active tags have the chip shape; the search box's input fills its box, which grows to 26 rem beside the presets (decision 0010), with its suggestions as a spaced list below it; info buttons are small round buttons. Chips are rounded toggles whose count is muted, inherits the pressed chip's `--accent-text` and is dashed and muted at zero (no opacity, so contrast holds). A chip group's or range's legend floats left, so its info button sits beside it rather than inside it, and the content after it clears the float. Each histogram bin is a flex bar `height: var(--bar-height)` in a 3 rem `ol` with its text visually hidden: bins outside the range are hollow (a 1 px `--border` outline) and bins inside it are filled with `--accent`, so fill versus outline, not colour alone, marks the range. The table is full width with tabular figures; the maturity, price, volume, income and rated-on cells (`td.col-<id>`) never wrap, while headers and the rating and coupon text may wrap, and the volume header stacks its sort button over its period select. Measured at 1280 px with the Essentials columns and the mocked fixtures (W16b review R3), the table fits the 936 px results column exactly in Chromium and WebKit; at 800 px (rail in the drawer) it is about 827 px (Chromium) or 821 px (WebKit) wide in a 768 px column, so it scrolls inside `.results-column`, and at 360 px cards are shown with no horizontal overflow; rows highlight in `--surface` when hovered or open; cards are bordered with a grid of labelled fields; the detail is a `--surface` panel; "Default on record" and the error states use `--danger` (on `--bg`, `--surface` or `--danger-bg`), the stale banner `--warn-text` on `--warn-bg`, and busy lines `--text-muted`. Each new pair is in the contrast check;
  - under `prefers-reduced-motion: reduce`, every transition and animation (the drawer's slide-in, control colour changes) is off.
- **Keyboard and semantics (AC-17, AC-20).**
  - Chips are toggle buttons with `aria-pressed`.
  - Sliders are native range inputs with paired number inputs.
  - Info buttons open a non-modal popover with the topic's title, text and example. Esc, an outside click or the button closes it and returns focus to the button. Opening moves focus into the popover. Esc closes it only when focus is on the button or in the popover, and the handled Esc stops there, so it never closes an enclosing drawer or dialog; Esc pressed in another control does nothing to the popover (W6 review). A handled Esc is also marked with `preventDefault()`: enclosing drawers and menus handle Esc in the bubble phase via React `onKeyDown` and ignore an event with `defaultPrevented`. An outside click that itself focused another control leaves focus there (W6). The button carries `aria-expanded` and is named "About <title>"; the popover is a `dialog` with `aria-modal="false"`, labelled by its title and described by its text and example. It is built from spans (phrasing content), so it may sit inside a paragraph, heading or table header. It sits next to a control's `<label>`, never inside it: a button is labelable, so inside a label it is invalid HTML and its text and the open dialog's title would join the control's accessible name. Topics are the `TopicId`s of `domain/explanations.ts`, and `InfoButton` in `components` renders one (W6).
  - The columns menu and drawer trap focus while open.
  - Bond and group rows are opened by a disclosure button with `aria-expanded` in their first cell; the rows themselves are not Tab stops (W18).
  - I-WEB-11 (W18) runs axe-core with its default rules, none disabled, in both themes, and walks the page with Tab (Option+Tab in WebKit on macOS, where Tab skips buttons unless Full Keyboard Access is on), asserting that every visible native control and `tabindex` element is reached, on the list and again with a group expanded (its button, its bonds' buttons and "Show more bonds"). It locates the open filter drawer without its accessible name before scanning: in Playwright's Firefox, reading an element's `ariaLabelledByElements` from Playwright's isolated world (as `getByRole` with a name does) and then from the page (as axe does) crashes the page (W18 review R1). The spec checks the drawer's name by attribute and text reads only (its `aria-labelledby` names the id of a visible element whose text is "Filters"), on every project, and axe's `aria-dialog-name` checks it too.
  - No spec queries by accessible name (`getByRole(role, { name })`) on a page it also scans with axe or evaluates heavily for styles: in Firefox the two together crash the page ("frame.evaluate: Page crashed"), whichever runs first, as CI showed for the glossary (PR #27), the bond page (PR #30) and the liquidity chart (PR #31). Such specs find elements by id or class (I-WEB-15's glossary scan, I-WEB-16's axe cases, I-WEB-17).

## 5. Contract consumption

- **OpenAPI copy** (W12b). `docs/specs/data-processing-service-read-openapi.yaml` is a byte-for-byte copy of data-processing-service's read OpenAPI at a recorded commit of its merged `origin/main` (1.1.0 or later). `docs/specs/data-processing-service-copies.md` records the source commit (full SHA) and the copy's SHA-256. `scripts/sync_dps_openapi.sh DPS_CHECKOUT` copies it with `git show origin/main:<path>` (never the working tree; the caller fetches first), rewrites both record lines and regenerates the types (harness §13). `--check` changes nothing and fails on drift. Without a checkout (CI, which cannot read the private data-processing-service repository) it fails when the copy's SHA-256 differs from the recorded one. With a checkout (`make check-contracts DPS_DIR=<checkout>`) it also fails when the recorded commit is not on the checkout's `origin/main` or the copy differs byte for byte from that commit's file, and it notes, without failing, a newer file on `origin/main` (re-sync in a `docs/` PR). Offline limit: without a checkout the check proves only that the copy, the recorded SHA-256 and the generated types agree with each other, not that they match data-processing-service, because a PR could change the copy and the record together. So any PR that changes the copy or `data-processing-service-copies.md` must include a `make check-contracts DPS_DIR=<checkout>` run as PR evidence. W12b added the copy after data-processing-service's routes PR (D17) merged and records it at `952e73b` (PR #114, still 1.1.0), which quotes two descriptions that had made YAML parse stray keys. Prettier ignores the copy. Later re-syncs followed each new DPS version (1.4.0 at `3e5b34e`, then 1.5.0 at `155ea8a` now). **Re-sync to 1.5.0 (decision 0012).** It was not part of the design PR: the implementation task W-1 ran `scripts/sync_dps_openapi.sh` against data-processing-service's `origin/main` once the PR that published read OpenAPI 1.5.0 (D-2, data-processing-service PR #127, merge commit `155ea8a`) had merged and deployed there and a live request through the site, `GET https://bonds.kagent.app/v1/screener/facets`, answered with `stale` and `latestTradeAgeDays` (on 2026-12-19 it answered `latestTradeAgeDays: 68` and `stale: true`; data-processing-service's smoke tests send no origin secret, so they cannot show the new properties). The site so never requires a property production does not send. W-1 also regenerated `src/api/generated`, added the new properties to the view types (`DataAgeView`, `OutstandingFaceValueView`, `YouGetBackView`, `LiquidityStatisticsView` and the new fields of `BondDetailView`) and to `api/shape.ts` (each required, `null` where the OpenAPI allows it) and to every fixture, so C-WEB-01 and C-WEB-02 pass, and records, as PR evidence, a `make check-contracts DPS_DIR=<checkout>` run and that live facets answer. The details fixtures `bond-detail-partial-redemption.json`, `bond-detail-matured.json`, `bond-detail-stale.json` and `bond-detail-no-face-value.json` join `bond-detail.json` and `bond-detail-quantity-4.json` so every `outstandingFaceValue.basis`, `null`, and every `youGetBack` (`MORE`, `LESS`, `SAME`, `null`) is validated; W-1 renders nothing new, and until W-3 and W-4 the mock serves only the first two. Before W-1 the deployed site ignored the new properties, since the shape checks allow properties they do not name.
- **Generated types** (W12b). `src/api/generated/readApi.ts` is generated from the copy by `openapi-typescript --immutable` (readonly types, like the view types). `make check-contracts` regenerates it in memory (`--check`) and fails on drift. Prettier ignores it; ESLint and `tsc` check it; coverage excludes it, and it is not counted as production lines.
- **View-type check** (W12b). `src/api/contract.test.ts` asserts with `expectTypeOf(...).toEqualTypeOf(...)` that the API enums, the W4 view types and the W12a client's return types equal the generated schemas and the 200 bodies of `listScreenerBonds` and `getScreenerFacets`; `tsc --noEmit` (`make lint`) fails on drift. W12b found none.
- **Fixtures** (W12b). `scripts/check_fixtures.mjs`, run by `make check-contracts`, validates every `*.json` under `tests/e2e/fixtures/` with Ajv (JSON Schema 2020-12, strict, `format` checked) against the copy's response schema for its operation and status. A fixture's name gives both: `bonds-`, `groups-` and `group-` are `listScreenerBonds` 200 bodies, `facets` `getScreenerFacets` 200 bodies; a fixture matching no prefix fails, and so does any entry in the directory that is not a lowercase `*.json` file (an uppercase `.JSON`, another extension, a directory), so nothing is skipped. A response schema Ajv cannot resolve is reported as "no schema", and a `$ref` to a missing schema fails with Ajv's error. The bodies specs derive from fixtures inline and the mock's problem bodies (`{}`) are not validated (tech debt). Ajv is strict for every unknown keyword: a stray key in a response schema (as an unquoted comma in a flow-style YAML description makes, the defect data-processing-service fixed in PR #114) fails the check.

## 6. Security and data

Response headers for the site, set by the CloudFront response-headers policy of the default behaviour (section 8). Their one source is `infra/application/site-headers.json` (W18), written as the headers are sent: Terraform reads it into `aws_cloudfront_response_headers_policy.site`, whose precondition fails the plan unless it holds exactly these five headers, with HSTS as `max-age=N[; includeSubDomains][; preload]`, and `vite.config.ts` serves the build with it (`preview.headers`, `preview.cors: false`), so every Playwright test runs under the production CSP. I-WEB-13 checks the headers arrive unchanged on the document, script, style and font, and that a page exercised through paging, a detail, a group, a popover and the drawer records no `securitypolicyviolation` event and logs no CSP error:

- `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`. `connect-src` is `'self'` only, because the API is same-origin.
- `Strict-Transport-Security: max-age=31536000; includeSubDomains`.
- `X-Content-Type-Options: nosniff`.
- `Referrer-Policy: no-referrer`.
- `X-Frame-Options: DENY`.

Other rules:

- The build emits no inline script or `<style>` element. Dynamic sizes (histogram bars, slider fill) are set through React's `style` property, which writes the CSSOM and is allowed under `style-src 'self'`.
- The Inter font files are served from this origin (`public/fonts/`, SIL Open Font License 1.1, licence file committed). W10b commits `Inter-Regular.woff2` (400) and `Inter-SemiBold.woff2` (600) with `font-display: swap`, byte-identical copies of the `web/` files of the `inter-ui` npm package 4.1.1 (the Inter 4.1 release's web fonts), and its `LICENSE.txt` as `public/fonts/OFL.txt`. `inter-ui` is an exact-pinned development dependency only, so a test can check the copies against it; nothing from it is bundled.
- No PII: nothing is collected, stored (preferences hold only UI choices) or sent beyond the query parameters.
- The origin secret (section 8) exists only in Terraform state and the CloudFront origin configuration. It is never in the repository, the build, or any browser request.

## 7. Performance

- **JS budget.** The gzipped total of all emitted `.js` and `.mjs` files under `dist/` is at most 200 KB, counted as 200,000 bytes (Vite's kB), each file gzipped at zlib's default level; `scripts/check_bundle.mjs` fails `make build` above it, when no JS file was emitted, or when `dist/` is missing (W18). At W18 the build's JS is 86,202 bytes gzipped. Runtime dependencies are React and React DOM only; no router, state or UI library.
- **Asset caching.** Static assets are content-hashed by Vite and uploaded with `Cache-Control: public, max-age=31536000, immutable`; `index.html` is uploaded with `Cache-Control: no-cache`.
- **FCP < 2 s at p75 on 4G**, checked in the lab only. A Playwright test on Chromium throttles the network (CDP emulation: 4 Mbit/s down, 1.5 Mbit/s up, 150 ms round trip) and fails if First Contentful Paint of the built site exceeds 2 s. Built in W18 as `tests/e2e/performance.spec.ts`: with the browser cache disabled, it reads the `first-contentful-paint` paint entry; at W18 it is about 0.6 s locally. The site has no analytics, so real-user p75 is not measured (tech debt).
- **Shared cache.** Screener responses are cached at the edge for 60 s per canonical query (section 8), so popular views, the default first page above all, are served without reaching the API.
- **Freshness.** data-processing-service serves the screener from an in-memory copy up to 60 minutes old (prices change once a day), and the edge may add up to 60 s more: a view can be up to about 61 minutes behind the database. The stale banner (AC-14) is about the data's latest trade date, not this delay.

## 8. Infrastructure

One Terraform root, `infra/application`, because every resource is disposable: the site bucket holds only build output, recreated from Git. Terraform state lives in the S3 bucket `bond-screener-web-terraform-state` (assumed name), key `application/terraform.tfstate`, region `var.aws_region`, with S3 lock files (`use_lockfile`). Bucket and key are in the backend block; a backend block cannot read variables, so the deploy workflow passes the region at init (`-backend-config=region=...`). The deploy workflow creates the bucket if absent, with versioning, SSE-S3 and public access blocked, as data-processing-service's workflow does.

| Resource | Settings |
|---|---|
| Providers | `aws` in `var.aws_region` (assumed `ap-south-1`, as data-processing-service), and `aws.us_east_1` for ACM, the alarm and its topic (CloudFront requires its certificate and publishes its metrics there) |
| `aws_s3_bucket.site` | Name `bond-screener-web-site-<account id>` (from `aws_caller_identity`); all public access blocked; `BucketOwnerEnforced`; SSE-S3; `force_destroy = true` |
| `aws_cloudfront_origin_access_control.site` | S3, `sigv4`, signing `always` |
| `aws_s3_bucket_policy.site` | `s3:GetObject` on the bucket's objects (`<bucket ARN>/*`, no prefix) and `s3:ListBucket` on the bucket, for principal `cloudfront.amazonaws.com`, only when `AWS:SourceArn` equals this distribution's ARN. With `ListBucket`, a missing key is S3's own `404`, so no distribution-wide error page is needed |
| `data.aws_ssm_parameter.screener_origin_secret` | `var.screener_origin_secret_parameter` (default `/data-processing-service/screener-origin-secret`), with decryption, read through the default provider (`var.aws_region`, the region of data-processing-service). Data-processing-service creates it (its LLD 20.10) and stores only the newest generation, so CloudFront sends the parameter's single value as it is; during a rotation the read function accepts both. The value lands in this root's state, marked sensitive (`local.screener_origin_secret` wraps it in `sensitive()` as well), so plans redact the distribution's origins; no output, name, tag or description is derived from it |
| `aws_acm_certificate.site` (us-east-1) | `bonds.kagent.app`, DNS validation; validation records in `var.hosted_zone_id` with `allow_overwrite = true` (validation records only) |
| `aws_cloudfront_cache_policy.site` | Min TTL 0 (so `no-cache` on `index.html` is honoured), default 86,400 s, max 31,536,000 s; no query string, header or cookie in the cache key; gzip and Brotli |
| `aws_cloudfront_cache_policy.screener` | Min TTL 0, default 60 s, max 60 s (the API sends `public, max-age=60`); **all query strings** in the cache key and forwarded; no header or cookie; gzip and Brotli |
| `aws_cloudfront_response_headers_policy.site` | The headers of section 6, read from `site-headers.json` |
| `aws_cloudfront_response_headers_policy.screener` | HSTS (`max-age=31536000; includeSubDomains`) and `nosniff` only, each with `override = false`, so the API's own headers (its `Content-Security-Policy: default-src 'none'`) are kept; no CSP, CORS or custom header |
| `aws_cloudfront_distribution.site` | See below |
| `aws_route53_record` A and AAAA | `bonds.kagent.app` alias to the distribution in `var.hosted_zone_id`; `allow_overwrite = false`, so an existing record of that name stops the apply instead of being replaced. The zone itself is never managed here |
| `aws_sns_topic.alarms` (us-east-1) | `bond-screener-web-alarms`, without a customer-managed key (CloudWatch cannot publish to a topic encrypted with the AWS-managed SNS key; messages carry only alarm state); `aws_sns_topic_subscription.alarm_email`, protocol `email`, only when `var.alert_email` is set (default `null`; it stays unset for the pilot, an accepted risk) |
| `aws_cloudwatch_metric_alarm.cloudfront_5xx` (us-east-1) | Name `bond-screener-web-cloudfront-5xx`, description naming the runbook (section 9.4); `AWS/CloudFront` `5xxErrorRate`, dimensions `DistributionId`, `Region = Global`; Average; period 60 s; 5 of 5 datapoints above 1 (percent); missing data not breaching; alarm and OK actions to the topic. This is the webapp's only alarm |

`aws_cloudfront_distribution.site` settings:

- **Viewer side.** Alias `bonds.kagent.app`; the certificate above, `TLSv1.2_2021`, SNI; HTTP/2 and HTTP/3; IPv6; `PriceClass_All`; default root object `index.html`; no access logging (it would record IP addresses); no web ACL (AWS WAF deferred, tech debt).
- **Origins.**
  - `site`: the bucket, through OAC.
  - `screener-api`: `var.api_domain_name` (default `processing.kagent.app`), HTTPS only on port 443, `TLSv1.2`, origin read timeout 30 s. It has one custom origin header, `X-Screener-Origin-Secret`, set to the SSM value.
- **Default behaviour.** Origin `site`, `GET`/`HEAD`, `redirect-to-https`, compression, the site cache policy and the site headers policy.
- **Ordered behaviour `/v1/screener/*`**, the only ordered behaviour. Origin `screener-api`, `GET`/`HEAD`, `redirect-to-https`, compression, the screener cache policy and the screener headers policy. No origin request policy, so CloudFront sends the origin's domain as `Host` and no viewer header or cookie.
- **Error caching.** Custom error responses with error caching minimum TTL 0 and no replacement page or response code for `403` and every cacheable `5xx`: `500`, `501`, `502`, `503` and `504`. They apply to the whole distribution, so a refused or failed screener call is never served from the cache, the API's problem bodies pass through unchanged, and a site error is not cached either.

Variables (each validated: DNS names, a hierarchical SSM parameter name, an email address or `null`):

| Variable | Default |
|---|---|
| `aws_region` | `ap-south-1` |
| `hosted_zone_id` | required; from the `HOSTED_ZONE_ID` secret |
| `domain_name` | `bonds.kagent.app` |
| `api_domain_name` | `processing.kagent.app` |
| `screener_origin_secret_parameter` | `/data-processing-service/screener-origin-secret` |
| `alert_email` | `null` |

Outputs: `site_bucket_name`, `distribution_id`, `distribution_domain_name`.

No output is derived from the origin secret: besides the I-INF-05 run that checks no output is sensitive, `make check-infra` runs `scripts/check_infra_outputs.sh`, which fails when an `output` block in a `*.tf` file, or a `*.tf.json` file declaring an output, names `screener_origin_secret` or `aws_ssm_parameter` (W15 review R1).

**Origin-secret rotation** (data-processing-service's runbook, LLD 20.10):

1. Data-processing-service adds a generation, so it accepts the old and the new value and the parameter holds the new one.
2. Here, run `deploy.yml` by `workflow_dispatch`. Terraform reads the new value and updates the origin header.
3. Data-processing-service removes the old generation.

**AWS WAF, deferred.** Adding it later is one change to this root: an `aws_wafv2_web_acl` in us-east-1 (scope `CLOUDFRONT`) with a rate-based rule per IP scoped to `/v1/screener/*`, associated through the distribution's `web_acl_id`, and the matching `wafv2:*` permissions for the deploy role. AWS list prices as known at design time give an estimate of about $6 a month plus about $0.60 per million requests.

Both providers set `default_tags` `Service = "bond-screener-web"` and `Root = "application"`, so every resource carries them. The mocked plans do not compute `tags_all` (it is `{}` under a mock provider), so no test asserts the tags; they are checked here and in review.

`make check-infra` runs `terraform fmt -check`, the zone guard, `terraform init -backend=false` (the provider comes from the lock file; no state is read), `validate` and `terraform test` with mocked providers, with no credentials (I-INF-01 to I-INF-05). The zone guard is a `grep` in the Makefile: it fails on an `aws_route53_zone` resource block in any `*.tf` and on any `aws_route53_zone` key in a `*.tf.json` (data sources included, since a text match cannot tell them apart) under `infra`, and on any `module` block in `infra/application`, whose resources it could not see; a missing directory or a `grep` error (exit 2) also fails. It is the "no hosted-zone resource" part of I-INF-04, which a mocked plan cannot show.

### 8.1 Deploy role (created by the user)

The deploy workflow assumes an IAM role through GitHub OIDC (`AWS_ROLE_TO_ASSUME`). The user creates it; its ARN is `pending` and is never written into this repository.

Trust: `token.actions.githubusercontent.com` with audience `sts.amazonaws.com` and subject `repo:maverickuser/bond-screener-web:environment:prod`.

Permissions, least privilege, scoped to this repository's resources where the service allows:

- **S3:** create and configure the state bucket and the site bucket (bucket, public access block, ownership, encryption, policy, tagging); `GetObject`, `PutObject`, `DeleteObject`, `ListBucket` on both.
- **SSM:** `ssm:GetParameter` on the parameter `/data-processing-service/screener-origin-secret` in `ap-south-1`. The parameter uses the AWS-managed `aws/ssm` key. Whether the role also needs `kms:Decrypt` on that key, through `kms:ViaService` for SSM, is checked when the role is created; the S-WEB-01 smoke fails if decryption is refused.
- **CloudFront:** distribution, origin access control, cache policies and response headers policies (create, get, update, delete, tag); `CreateInvalidation`, `GetInvalidation`.
- **ACM in us-east-1:** request, describe, delete, list and tag certificates.
- **Route 53:** `GetHostedZone`, `ListResourceRecordSets`, `ChangeResourceRecordSets` on the `kagent.app` zone only; `GetChange`.
- **CloudWatch in us-east-1:** `PutMetricAlarm`, `DescribeAlarms`, `DeleteAlarms`, `ListTagsForResource`, `TagResource`.
- **SNS in us-east-1:** create, get and set attributes of, tag and delete the alarm topic; `Subscribe`, `Unsubscribe`.
- **STS:** `GetCallerIdentity`.

## 9. CI, deploy and operations

### 9.1 Command contract (Makefile)

| Command | Purpose | Needs |
|---|---|---|
| `make fmt` | Prettier write; `terraform fmt` | Node, Terraform 1.16.4 |
| `make lint` | Prettier check, ESLint (module rules of section 2.1), `tsc --noEmit` | Node |
| `make test-unit` | Vitest unit tests with a unit-only V8 coverage report; no network, real timers or browser | Node |
| `make coverage-check` | Fails unless unit line coverage of authored code under `src/` (generated types excluded) is strictly greater than 95% | Node |
| `make test-integration` | Builds the site and runs Playwright against it, serving the build with the production headers of section 6 and the mocked `/v1/screener/*` from one local origin, on Chromium, WebKit and Firefox, and the responsive spec (I-WEB-10) also on WebKit with an iPhone 15 profile | Node, Playwright browsers |
| `make build` | Vite production build into `dist/`, then the 200 KB gzipped JS budget (`scripts/check_bundle.mjs`, section 7) | Node |
| `make check-contracts` | `scripts/sync_dps_openapi.sh --check` (the copy against its recorded SHA-256, and against the recorded commit's file when `DPS_DIR` names a data-processing-service checkout; the generated types against the copy), then `scripts/check_fixtures.mjs` (section 5) | Node; `DPS_DIR` optional |
| `make check-docs` | `scripts/test_check_docs.py` (U-WEB-19) then `scripts/check_docs.py`, both with `python3 -I` and the standard library only: relative links (resolved case-sensitively against the visible files; a leading `/` is the repository root and a link leaving it fails), backticked paths in AGENTS.md, the AGENTS.md repository map (every listed path exists; every top-level directory and `src/*` module is listed), `make` targets named in documents (completed plans skipped) and every Makefile target named in AGENTS.md, and the decision-record index (the harness §7.1 checks); fenced code blocks, code spans (for links) and footnotes are skipped, only code spans starting with `make ` are commands, and each finding says how to fix it | Python 3.9 or later (CI pins 3.9) |
| `make check-infra` | `terraform fmt -check`, the zone guard (no `aws_route53_zone` resource in HCL, no `aws_route53_zone` key at all in `*.tf.json`, and no module; section 8), the output guard (no output references the origin secret; section 8), `init -backend=false`, `validate`, mocked `terraform test` | Terraform 1.16.4, no credentials |
| `make check` | Every target above except `fmt` | All of the above |

No target is a placeholder that succeeds. The bootstrap PR (W2) defines every target. Those with nothing to check until a later PR were stubs that failed: each exited 1 with "arrives in <PR>". None remains: the bootstrap had four; `check-docs` became real in W3, `check-infra` in W14, `test-integration` in W16 and `check-contracts` in W12b. A stub target is left out of `make check` and has no CI stage until its PR replaces it with the real command. That PR adds the CI stage and moves the target into `make check`. AGENTS.md states this rule and lists the targets; `make check-docs` fails when a document names a target the Makefile lacks.

### 9.2 `ci.yml`

- Triggers: every pull request, whatever its base, and pushes to `main`.
- No AWS credentials; `permissions: contents: read`.
- Staged jobs. Each stage starts when the stages it depends on have passed, so stages without a dependency between them run in parallel (infrastructure needs no earlier stage); `ci passed` waits for all of them:
  1. install (`npm ci`, cached by lockfile);
  2. lint;
  3. unit tests and coverage;
  4. contracts and docs (`make check-contracts` from W12b, with `npm ci`, then `make check-docs` from W3);
  5. integration (Playwright, browsers installed by `npx playwright install --with-deps chromium webkit firefox` at the pinned version; from W16, after the unit tests, in parallel with stage 4);
  6. build (budget);
  7. infrastructure checks;
  8. `ci passed`, which succeeds only when every stage did and is the required check on `main`.
- It is also callable (`workflow_call`), so the deploy workflow reruns it on the exact commit. Its one input, `upload_dist` (boolean, default `false`), makes the build stage upload `dist/` as the artifact `site-dist` (kept one day); only `deploy.yml` sets it, so a pull request never uploads the site. A called run's concurrency group is named after the caller (`github.workflow` is the caller's name), so it never shares a group with `ci.yml`'s own runs, and deploy's group already keeps one deploy at a time (W19).

### 9.3 `deploy.yml`

```text
on: push to main, workflow_dispatch; concurrency group bond-screener-web-deploy-<github.ref>, never cancelled
gate (no environment):   active = github.ref == 'refs/heads/main' && secrets.AWS_ROLE_TO_ASSUME != '' && secrets.HOSTED_ZONE_ID != ''
                         on any other ref: writes a notice "Deploy inactive: deploys run only from refs/heads/main, not <ref>" and succeeds
                         without both secrets: writes a notice "Deploy inactive: AWS_ROLE_TO_ASSUME and HOSTED_ZONE_ID are not set" and succeeds
checks  (if active):     uses ci.yml on the same commit with upload_dist: true; its build stage uploads dist/ as site-dist
deploy  (if active, after checks, environment prod, id-token: write):
  1. assume the role by OIDC; verify the zone is the public kagent.app zone and record the account (masked)
  2. create the state bucket if absent; on every deploy, set its public access block, versioning and SSE-S3 (idempotent), all with --expected-bucket-owner
  3. terraform init and apply infra/application (TF_VAR_hosted_zone_id from the secret); this reads the origin secret from SSM
  4. upload dist/assets/ with immutable caching (no delete, so pages cached before the deploy keep their assets)
  5. upload fonts, then index.html last, with no-cache
  6. invalidate / and /index.html and wait
smoke   (if active, after deploy): scripts/smoke.sh (S-WEB-01) against https://bonds.kagent.app
```

- Only `main` deploys (W19, owner's decision): the gate compares `github.ref` with `refs/heads/main`, as data-processing-service's deploy workflow does, so a `workflow_dispatch` run on any other branch, tag or ref is inactive exactly like a run without the secrets (notice, success, no later job). The ref is compared in the gate step rather than in a job-level `if` so that it writes the notice. As defence in depth, the owner should also limit the `prod` environment's deployment branches to `main`, so that a changed workflow on another branch cannot reach the role either.
- Concurrency is per ref (`bond-screener-web-deploy-${{ github.ref }}`, W19 review R4), so a manual run on another ref, which the gate makes inactive, never waits behind or holds back a `main` deploy; deploys of `main` still run one at a time and are never cancelled.
- Every job after the gate has `needs: gate` and `if: needs.gate.outputs.active == 'true'`. The workflow's permission is `contents: read`; the gate has none, and only the deploy job has `id-token: write` and the `prod` environment. The gate reads repository secrets (it has no environment), so both secrets are repository secrets.
- One region: the workflow's `TF_VAR_aws_region` (`ap-south-1`) is `var.aws_region`, the region of the AWS credentials and the backend's `-backend-config=region=` at `terraform init`. It must equal data-processing-service's region, because the origin-secret parameter is read through the default provider (W14 review R7, W15 review R2).
- Fonts (`public/fonts`) are not content-hashed, so they are uploaded with `no-cache` like `index.html`; `dist/` holds nothing else (`public/` holds only `fonts/`, which I-INF-06 checks). The account ID is masked in the log, and `configure-aws-credentials` masks it too.

- Secrets are read into environment variables in the gate step and compared there, because `secrets` cannot be used in a job-level `if`.
- With either secret missing, or on a ref other than `main`, no job after the gate runs, nothing assumes a role, and no merge deploys (decision 0002).
- Once the user sets both secrets, the next push to `main` or a manual run deploys.
- The first active deploy needs data-processing-service's origin-secret parameter to exist; its plan creates it before this repository's infrastructure PR merges.
- Nothing is ever applied from a workstation.

### 9.4 Observability and runbook

- The site sends no telemetry. Server-side signals are CloudFront's default metrics and data-processing-service's screener metrics.
- **`cloudfront_5xx` alarm.** Edge 5xx come from either origin. Check them in order:
  1. For the site origin: the OAC settings and the bucket policy's `AWS:SourceArn` (a recreated distribution changes it; reapply Terraform through the workflow).
  2. For `/v1/screener/*`: data-processing-service's screener 5xx alarms and its `503` log lines.
- **A burst of `403` on `/v1/screener/*`** means the origin header no longer matches an accepted value, for example a rotation step missed. Rerun this repository's deploy, then check data-processing-service's `ScreenerRequest` with `Outcome=FORBIDDEN`.
- **Deploy runbook** (`deploy.yml`). Rerun a failed deploy with `workflow_dispatch` on `main` after fixing the cause; every step is safe to repeat.
  - A notice "Deploy inactive: AWS_ROLE_TO_ASSUME and HOSTED_ZONE_ID are not set" and no later job: expected until the owner sets both repository secrets (decision 0002).
  - A notice "Deploy inactive: deploys run only from refs/heads/main, not <ref>": a manual run was started on another branch or tag; rerun it on `main`. Only `main` deploys.
  - The zone check fails: `HOSTED_ZONE_ID` is not the public `kagent.app` zone; correct the secret.
  - The state bucket is "inaccessible or owned by another account": the step prints S3's answer below the error. A `403` means either the assumed name is taken by another account (section 10; choose a new name in `versions.tf` and the workflow together) or the role lacks an S3 permission on the bucket (section 8.1; add it). A failure in one of the bucket settings that follow (public access block, versioning, encryption) is a missing permission for that call, because each call is repeated on every deploy.
  - The apply fails reading SSM: the role lacks `ssm:GetParameter` (or `kms:Decrypt`) on the origin-secret parameter (section 8.1), or the parameter does not exist yet. It fails on the alias records: a `bonds.kagent.app` record already exists and is never overwritten; remove it deliberately or stop. A state lock left by a killed run (the workflow never cancels one, but a runner can die): the owner confirms no deploy is running, then deletes the lock file `application/terraform.tfstate.tflock` from the state bucket.
  - S-WEB-01 fails after a good apply: its `::error::` line names the check. A wrong CSP or `Cache-Control` points at the headers policy or an upload step; a facets `403` is the origin-secret entry above; a facets call that never hits the cache points at the screener cache policy.
- **No notifications for the pilot.** The alarm topic has no subscriber while `alert_email` is unset. This is an accepted risk and tech debt, and no rollout step depends on it.

## 10. Configuration

| Input | Status |
|---|---|
| Domain `bonds.kagent.app` | known (G1) |
| API origin domain `processing.kagent.app` | known (data-processing-service) |
| Origin-secret parameter `/data-processing-service/screener-origin-secret` | known design; created by data-processing-service before this repository's infrastructure PR merges |
| Hosted zone ID for `kagent.app` (`HOSTED_ZONE_ID` secret in this repository) | pending: the user sets it |
| OIDC deploy role (`AWS_ROLE_TO_ASSUME` secret), including `ssm:GetParameter` | pending: the user creates the role and sets it |
| AWS region for the bucket and state | assumed: `ap-south-1`, as data-processing-service |
| State bucket name `bond-screener-web-terraform-state` | assumed; a name collision fails the first deploy and needs a new name |
| Alert recipient `alert_email` | stays unset for the pilot (accepted risk) |
| Node.js, npm package and action versions | pinned by the bootstrap PR |

## 11. Tests

The catalogue with IDs is [testing-strategy.md](../engineering/testing-strategy.md):

| IDs | Sections |
|---|---|
| U-WEB-01 to U-WEB-27 | 3–4, 9.1 |
| U-WEB-28 to U-WEB-32 (decision 0012) | 3.1, 3.4, 4.2 |
| U-WEB-33 (the notice of decision 0010, renumbered from U-WEB-27 by W-2) | 4.2 |
| C-WEB-01, C-WEB-02 | 5 |
| I-WEB-01 to I-WEB-18 | 4, 6, 7 |
| I-WEB-19, I-WEB-20 (decision 0012) | 4.2 |
| I-INF-01 to I-INF-06 | 8, 9.3 |
| S-WEB-01 (release only) | 9.3 |
