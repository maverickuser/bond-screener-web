# 0018 — Render the bond page data, the industry, tax treatment and listed-shares filters, the option flag, and Previous and Next

Date: 2026-12-20
Status: accepted (G2 approved 2026-12-22; lead design: [bond-page-data HLD](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/bond-page-data-hld.md); revised 2026-12-21 with the owner's answers of that day; rebased 2026-12-22 onto `main` at `abce7c9`, and again at `f2127d7` after #56, where decision 0017's W-1, W-2a and W-2b are merged)

## Context

The bond page lacks data the prototype shows, and the rail and row detail hold placeholders: four disabled "needs data" rail entries (industry, listing status, tax treatment, open for subscription) and "Not on record" for the NSE symbol and BSE security name (section 1). The prototype also steps from a bond to the previous or next bond of the list the reader came from. The owner approved the `bond-page-data` requirement at G1 on 2026-12-20 and answered four design questions on 2026-12-21. data-processing-service stores the fields (its decisions 0022 and 0023) and sends them in read OpenAPI 1.9.0 (its decisions 0024 and 0025):

- list rows gain `bseShortName`, `industry`, `taxTreatment` and `sharesListed`;
- the list and facets take `industry`, `industryNotKnown`, `taxTreatment` and `sharesListed`; the facets answer `industries`, `industryNotKnownCount` and the groups `taxTreatment` and `sharesListed`;
- `q` also matches the bond name, BSE short name and former issuer names;
- the details gain `names`, `issuer`, `issue`, `tax`, `guarantee` and `redemption`, whose options carry `firstDate` and `firstDatePassed`;
- `GET /v1/screener/bonds/{isin}/position` answers a bond's position, the list's total and its previous and next bonds for given filters and sort.

## Decision

- **Supersedes** decision 0006's "its URL module writes nothing" for the bond page and its list-free links, and decision 0013's "left out: Previous/Next through the result list". Everything else in both stands.
- **Industry filter.** The rail's "Industry needs data" entry becomes an Industry filter built like the issuer filter: the facets' `industries` as left-aligned rows with their counts, plus "Not known" with `industryNotKnownCount`, each a toggle sending `industry` or `industryNotKnown`, an active tag each, and the URL carrying them. At most 20 values of 1–256 characters, as the API allows. Rows and cards show the row's `industry` under the issuer, as the prototype does, and nothing when it is `null`.
- **Tax treatment and listed-shares filters** (owner, 2026-12-21). "Tax treatment" (under More filters: "Tax-free", "Taxable", "Not known") and "Issuer's shares" (under Issuer: "Shares listed", "Shares not listed", "Not known") are chip groups like issuer type, with facet counts, active tags and URL state. "Open for subscription" leaves the rail: subscription dates are on the bond page only. The new groups give no empty-state suggestion, because a suggestion sums facet counts in the browser.
- **Search.** The placeholder and label read "Search bond name, issuer, ISIN or BSE code" (decision 0003's "Bond name returns when the API stores one").
- **Row detail.** "NSE symbol" leaves the row detail (no source); "BSE security name" becomes "BSE short name" from the row's `bseShortName` (owner, 2026-12-21), and the row detail also shows the tax treatment and the issuer's shares.
- **Bond page fields.** Bond details gain: bond name, BSE short name, former issuer names, the four industry levels, CIN, "Shares listed", "Shares not listed" or "Not known" (from `issuer.sharesListed`), issuer nature, mode of issue, subscription open, scheduled close and actual close dates, tax (`tax.taxFree` true: "Tax-free" with its section; false: "Taxable"; `null`: "Not on record"), guarantee status and each guarantor (company and government names as sent; `PERSONAL` as "Personal guarantee"; `OTHER` as "Guarantee"; with its percent), redemption type, and the call and put options with their texts as sent. Every value is shown as sent; templates are chosen by `null`, booleans and enums.
- **Option flag beside the yield.** This feature owns the flag, not `bond-yield`. Its wording, chosen by the API's `null` and `firstDatePassed` alone:
  - "Callable on {date}" when the first date has not passed;
  - "First call date {date} has passed" when it has;
  - "Callable (see terms)" without a date;
  - likewise "Puttable on {date}", "First put date {date} has passed" and "Puttable (see terms)";
  - nothing for a `null` option.

  "Has passed" says only what the API knows: the first date is behind the as-of date. It does not claim that the option is still open or has lapsed. The flags are shown under the YTM key figure of decision 0017, after its price line, call first, because that yield is to maturity. They also lead each option's row in Bond details. This feature's W-2 therefore merges after `bond-yield`'s W-2.
- **Previous and Next.** A row's or card's link to its bond page, and "View full details →", carry the list's URL query (the filters and sort the list sent) and `from=list`: `/?bond={isin}&from=list&{list query}`. The bond page reads them with the URL module. With `from=list` it sends one position call with that query and the volume period from preferences, and shows "{position} of {total}" with Previous and Next links to the neighbours' pages with the same query. Without `from=list` (a bare `/?bond=ISIN`), or when `position` is `null`, it shows neither. "← All bonds" goes back to the list with the same query. Grouping is a stored preference, so the list comes back grouped when the reader left it grouped. The bond page still writes nothing to history: its links are plain links.
- **Contract.** Resync the OpenAPI copy to 1.9.0 after data-processing-service's read-side PR is merged and deployed and its owner has run the reprocess. The copy is at 1.8.0 since `bond-yield`'s W-1 here, merged, so that PR (its D-4b) is no longer held (the hold of 2026-12-21 existed because the sync copies data-processing-service's `origin/main`).

## Consequences

- LLD sections 1, 3.1, 3.2, 3.3, 3.4, 4.2, 5 and 11 change; decisions 0006 and 0013 record the supersession in their status.
- New tests U-WEB-40 to U-WEB-46 and I-WEB-24 to I-WEB-26; U-WEB-14, U-WEB-18, C-WEB-01 and C-WEB-02 change.
- The site does no arithmetic: "3 of 779" is the API's two numbers, Previous and Next are the API's ISINs, and whether a first option date has passed is the API's boolean.
