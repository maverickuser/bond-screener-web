# 0019 — Render a bond's price basis

Date: 2026-12-22
Status: proposed (G2 pending; lead design: [yield-price-basis HLD](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/yield-price-basis-hld.md)). Follows `bond-page-data`'s 0018.

## Context

data-processing-service found that about one BSE close in ten already includes accrued interest, and that cumulative bonds always do. Its decisions 0027 to 0029 decide each bond's price basis, compute every yield on it (calculation version 2) and send `yieldToMaturity.priceBasis` (`CLEAN`, `DIRTY`, `ACCRETED`) and `priceBasisSource` (`SOURCE`, `INFERRED`, `DEFAULT`) in read OpenAPI 1.10.0, both nullable. The owner chose a short line on the bond page (2026-12-22). Decision 0017's `ytm` explanation says accrued interest is always added to the price.

## Decision

- `domain/yield.ts` gains `priceBasisText(yieldToMaturity)`: the fixed lines of LLD 4.2 ("Price basis"), chosen by the two enums; `null` for `CLEAN` or `null`. `ytmKeyFigure` returns it as `basis`; `BondPage` shows it under "Price of {date}". No arithmetic and no comparison of values (the module rules of decision 0017 apply).
- The `ytm` info topic's text covers every basis (LLD 4.2); its example is unchanged.
- The list, "You pay", the Bond details rows and their labels are unchanged; "Accrued interest" and "Price with accrued interest" show the API's values, which on a `DIRTY` basis make the price with accrued interest the BSE price.
- The resync to 1.10.0 (W-1) comes after `bond-page-data`'s 1.9.0 and after the lead plan's R-GATE; the line comes in W-2.

## Consequences

- LLD sections 1 (status), 3.1, 4.2, 5 and 11; tests U-WEB-47, U-WEB-48, I-WEB-27; C-WEB-02's fixtures gain the two fields.
- A bond decided `CLEAN` by default shows no line; the site never says the basis was guessed.
