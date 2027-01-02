# Decision records

Every design decision gets a short record here and an update to the [LLD](../specs/bond-screener-web-lld.md) in the same PR.

File name: `NNNN-short-title.md`, numbered from `0001`. Each number is used once, and every record is listed below.

## Records

- [0001 — A static React thin client on S3 and CloudFront](0001-static-thin-client-on-s3-cloudfront.md)
- [0002 — Merge without deploying until the OIDC role and secrets exist](0002-deploy-inactive-until-oidc-role.md)
- [0003 — Add the reference prototype's UI that needs no new data](0003-prototype-ui-gaps-without-data.md)
- [0004 — Filter by price and by credit enhancement](0004-price-filter-and-credit-enhancement.md)
- [0005 — Match the reference prototype's typography and cell layout](0005-match-prototype-typography.md)
- [0006 — A bond's own page](0006-bond-details-page.md)
- [0007 — The bond page's liquidity chart](0007-liquidity-chart.md)
- [0008 — Make the row detail match the reference design's row expansion](0008-row-detail-like-prototype.md)
- [0009 — A five-step type scale with 16 px body text](0009-type-scale.md)
- [0010 — Compact, dismissible notices and a two-row results header](0010-compact-dismissible-notices.md)
- [0011 — A dense filter rail with one heading size](0011-dense-filter-rail.md)
- [0012 — Render the screener's derived values as the API sends them](0012-render-derived-values.md)
- [0013 — Lay the bond page out like the reference prototype](0013-bond-page-prototype-layout.md)
- [0014 — Show the time to maturity the API sends](0014-time-to-maturity-from-the-api.md)
- [0015 — The prototype’s remaining web-only controls](0015-prototype-list-and-bond-page-controls.md)
- [0016 — Custom chart dates and a volume range](0016-chart-dates-and-volume-range.md)
- [0017 — Render the bond yield the API sends](0017-render-bond-yield.md)
- [0018 — Render the bond page data, the industry, tax treatment and listed-shares filters, the option flag, and Previous and Next](0018-bond-page-data-and-previous-next.md)
- [0019 — Render a bond's price basis](0019-render-price-basis.md)
- [0020 — Text for "Too close to maturity"](0020-too-close-to-maturity-text.md)
- [0021 — Explain a repaired or mismatched payment schedule with an info mark](0021-explain-repaired-schedules.md)
- [0022 — "Not applicable" for a bond without a payment schedule](0022-not-applicable-yield.md)
- [0039 — "Not applicable" with the service's reason for every bond without a yield](0039-no-yield-reason-text.md)
- [0041 — Yield after the bond name, a few words under "Not applicable", type scale and info mark](0041-yield-first-short-reasons-type-and-info-mark.md)
- [0042 — Text for "price basis unknown"](0042-price-basis-unknown-text.md)
- [0043 — A compact top, compact phone rows, a one-sentence bond page and readable issuer names](0043-compact-top-phone-rows-and-readable-names.md)
- [0044 — Send access logs to HyperDX](0044-access-logs-to-hyperdx.md)
- [0045 — One price, yield and trading chart, drawn from the API's values](0045-price-yield-trading-chart.md)
- [0046 — No issuer list in the filter panel](0046-no-issuer-list-in-filters.md)
- [0047 — A dashed line across days without a value](0047-dashed-line-across-gaps.md)

## Template

```markdown
# NNNN — Title

Date:
Status: accepted | superseded by NNNN

## Context
What prompted the decision.

## Decision
What was decided, stated so it can be implemented.

## Consequences
What changes in the LLD, contracts, tests, or operations.
```
