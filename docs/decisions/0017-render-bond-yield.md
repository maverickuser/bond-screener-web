# 0017 — Render the bond yield the API sends

Date: 2026-12-20
Status: accepted (G2 approved 2026-12-21; lead design: [bond-yield HLD](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/bond-yield-hld.md)). Revised in part by [0020](0020-too-close-to-maturity-text.md) (the reason `TOO_CLOSE_TO_MATURITY` and its text)

## Context

The prototype's bond page leads with YTM, and its list has a yield column. Decision 0013 left YTM out because the API sent none, and the guards U-WEB-12 (`scripts/no_yield_labels.test.mjs`, which fails on "yield" or "XIRR" anywhere in `src/` and `index.html`) and U-WEB-15 (no info topic mentions yield or XIRR) kept it out. The owner approved the bond-yield requirement at G1 on 2026-12-20: data-processing-service stores a yield per BSE summary (its decisions 0020 and 0021) and sends it in read OpenAPI 1.8.0, as `ytm` on each list row (sortable with `sort=ytm`) and `yieldToMaturity` on a bond's details. The site still does no arithmetic.

## Decision

- Supersedes decision 0013's "left out: YTM" and the two guards' bans on the words.
- **Bond page.** YTM is the first key figure: the API's `yieldToMaturity.xirr.percent` with "%", and under it "Price of {priceDate}"; when `status` is `UNAVAILABLE`, the short text of `reason` instead, with its long text in the figure's info popover. Bond details add rows: street yield (with its compounding named from the API's `streetYieldCompounding`, through this site's own compounding labels), yield on the day's average price (VWAP), settlement date, accrued interest, and price with accrued interest; each `null` figure shows its reason's short text; a `null` in the rows without a reason of their own (settlement date, accrued interest, price with accrued interest) shows the short text of `yieldToMaturity.reason` when `status` is `UNAVAILABLE`, and "Not on record" otherwise. The key figure's age is `yieldToMaturity.priceAgeDays`, emphasised when the details' `priceStale` is `true`.
- **List.** A "YTM" column in Essentials, after "Price · face value", showing `ytm.percent` with "%" or the reason's short text; its header sorts by `ytm` (default highest first). Rows without a yield are last because the API puts them last.
- **Texts.** A fixed short and long text per API reason, `CALCULATION_ERROR` included (LLD 4.2, "Yield: wording"); an info topic `ytm` and a glossary term "Yield to maturity (YTM)". No text attributes the method to SEBI; it says "worked out as XIRR".
- **Thin client.** The percent is formatted with exactly two fraction digits, which the API already rounded to; templates are chosen by `status`, `reason` and `null`; nothing compares, rounds or computes a yield.
- **Guards replaced.** `scripts/no_yield_labels.test.mjs` is deleted by W-1, the OpenAPI resync, because it scans `src/` recursively and the regenerated types contain the word; U-WEB-12 and U-WEB-15 instead test that yield text appears only from API values and the fixed templates (U-WEB-36 to U-WEB-39).
- **Contract.** Resync the OpenAPI copy to 1.8.0 after data-processing-service's read-side PR is merged and deployed and its owner has run the yield recompute.

## Consequences

- LLD sections 1, 3.1, 4.2, 5 and 11 change; AGENTS.md's repository map loses `no_yield_labels.test.mjs` in the PR that deletes it (W-1). The replacement tests arrive with the text they test: W-2a (U-WEB-36 to U-WEB-38, U-WEB-15, U-WEB-16, U-WEB-22, I-WEB-15, I-WEB-22) and W-2b (U-WEB-13, U-WEB-09, U-WEB-39, I-WEB-23).
- New tests U-WEB-36 to U-WEB-39, I-WEB-22 and I-WEB-23; U-WEB-09, U-WEB-12, U-WEB-13, U-WEB-15, U-WEB-16, U-WEB-22 and I-WEB-15 (the glossary's thirteenth term), C-WEB-01 and C-WEB-02 change.
- The slider, the "Yield 10% or more" preset and the median stay out (follow-up). "You pay" stays at the close price without accrued interest (decision 0012).
