# 0019 — Render a bond's price basis

Date: 2026-12-22
Status: accepted (G2 approved 2026-12-22; lead design: [yield-price-basis HLD](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/yield-price-basis-hld.md)). Follows `bond-page-data`'s 0018.

## Context

data-processing-service found that about one BSE close in ten already includes accrued interest, and that cumulative bonds always do. Its decisions 0027 to 0029 decide each bond's price basis, compute every yield on it (calculation version 2) and send `yieldToMaturity.priceBasis` (`CLEAN`, `DIRTY`, `ACCRETED`) and `priceBasisSource` (`SOURCE`, `INFERRED`, `DEFAULT`) in read OpenAPI 1.10.0, both nullable. The owner chose a short line on the bond page (2026-12-22). Decision 0017's `ytm` explanation says accrued interest is always added to the price.

## Decision

- `domain/yield.ts` gains `priceBasisText(basis, source)` (built by [0045](0045-price-yield-trading-chart.md)'s T9 for the chart's line, and reused here): the fixed lines of LLD 4.2 ("Price basis"), chosen by the two enums; `null` for `CLEAN` or `null`. `ytmKeyFigure` returns it as `basis`; `BondPage` shows it under "Price of {date}". No arithmetic and no comparison of values (the module rules of decision 0017 apply).
- The lines are plain words (design review, 2026-12-22): "BSE price includes interest earned since the last payment (checked against BSE's reported trades)", "… (worked out from its price history)", and for a cumulative bond "BSE price includes interest built up since issue (cumulative bond)". `DIRTY` never comes with `DEFAULT`; `CLEAN` shows nothing, whatever its source.
- The `ytm` info topic's text covers every basis and says "When we cannot tell, we assume it does not." (LLD 4.2); its example is unchanged.
- The shape check requires the two new properties from W-1; a rollback reverts W-2 and W-1 before data-processing-service's D-4.
- The list, "You pay", the Bond details rows and their labels are unchanged; "Accrued interest" and "Price with accrued interest" show the API's values, which on a `DIRTY` basis make the price with accrued interest the BSE price.
- The resync to 1.10.0 (W-1) comes after `bond-page-data`'s 1.9.0 and after the lead plan's R-GATE; the line comes in W-2.

## Consequences

- LLD sections 1 (status), 3.1, 4.2, 5 and 11; tests U-WEB-47, U-WEB-48, I-WEB-27; C-WEB-02's fixtures gain the two fields.
- A bond decided `CLEAN` by default shows no line; the `ytm` topic states the assumption in general. A neutral line for `DEFAULT` is an owner option recorded in the lead plan, not adopted.
