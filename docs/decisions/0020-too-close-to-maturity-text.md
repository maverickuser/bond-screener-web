# 0020 — Text for "Too close to maturity"

Date: 2026-12-24
Status: accepted (G2 passed 2026-12-24; requirement G1 approved 2026-12-24; lead design: [yield-near-maturity HLD](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/yield-near-maturity-hld.md), data-processing-service decision 0032). Follows 0017 (yield wording) and 0019.

## Context

data-processing-service stops showing a yield whose price settles fewer than 91 days before the bond's final redemption: there, a tiny price difference swings the yearly yield widely. Each such figure gets the new reason `TOO_CLOSE_TO_MATURITY`, sent with `value` and `percent` `null`, in read OpenAPI 1.11.0. About 94 bonds show it after the service's recompute, replacing "Unusual price" on 25 and a number on 69.

## Decision

- Resync the OpenAPI copy to 1.11.0 with `scripts/sync_dps_openapi.sh` (regenerated `src/api/generated/readApi.ts`), and add `TOO_CLOSE_TO_MATURITY` to `YIELD_REASONS` in `src/domain/enums.ts`, after `OUT_OF_RANGE`.
- `YIELD_REASON_TEXT` (`src/domain/yield.ts`, LLD 4.2) gains short "Too close to maturity" and long "This bond matures within about 3 months of this price, so even a tiny price difference swings the yearly yield widely; no yield is shown." The text states no day count, and the site computes none (no browser arithmetic): which text shows is chosen by the reason alone.
- Nothing else changes: the cell, the YTM key figure, the details rows and the sort already render any reason by its text, and `api/shape.ts` checks `reason` as text.
- Order: this site ships the text before data-processing-service writes the value (its task N-2); the resync needs the service's 1.11.0 on its `main` (its task N-1) and comes after the yield-price-basis resync to 1.10.0.

## Consequences

- LLD 4.2 (the reason table) and 5 (read OpenAPI 1.11.0); tests U-WEB-49 and I-WEB-28; U-WEB-36, C-WEB-01 and C-WEB-02 extended (the copy at 1.11.0).
- Rollback: never revert this change while the service sends the value; the service reverts its N-2 first.
