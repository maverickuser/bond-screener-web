# Bond trading chart (web part)

Status: complete with T13 (W-4). Design approved at G2 on 2027-01-02; task plan approved at G3 on 2027-01-02. Decision record: [0045](../../decisions/0045-price-yield-trading-chart.md).

Goal: replace the bond page's and list dialog's trading chart with "Price, yield and trading", drawn from the API's `chart`.

- Lead plan and cross-repository design (authoritative): data-processing-service's [plan](https://github.com/maverickuser/data-processing-service/blob/main/docs/plans/completed/bond-trading-chart.md) and [HLD](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/bond-trading-chart-hld.md); requirement in that repository's `docs/plans/active/bond-trading-chart/requirement.md`
- This repository's design: [LLD](../../specs/bond-screener-web-lld.md) sections 2.1, 3.1, 4.2 and 5; tests U-WEB-68 to U-WEB-75 and I-WEB-38 to I-WEB-40 in [testing-strategy.md](../../engineering/testing-strategy.md)
- Depends on: data-processing-service's T5 (read OpenAPI 1.18.0) merged, deployed and answering `chart` through the site (a public GET before T8 starts).
- Shared with the [yield price basis plan](../active/yield-price-basis.md): T9 builds `priceBasisText(basis, source)` in `domain/yield.ts`, for the chart's line only. The key figure's basis and the `ytm` topic text stay with that plan's W-2, which reuses the function and so merges after T9.

## Gates

Held in the lead plan: G1 approved 2027-01-01; G2 approved 2027-01-02; G3 approved 2027-01-02.

## Tasks, in merge order (each merge to `main` deploys)

1. **T7 (W-0) Design documents** (`docs/bond-trading-chart-web`). An ordinary merge that deploys unchanged code: no `[skip ci]` (owner's Q-B decision of 2026-12-22, confirmed at G2).
2. **T8 (W-1) Re-sync to 1.18.0**: `scripts/sync_dps_openapi.sh ../data-processing-service`, types, shape checks, fixtures (U-WEB-68, C-WEB-01, C-WEB-02); `make check-contracts DPS_DIR=<checkout>` as PR evidence.
3. **T9 (W-2a) Text and tiles**, not yet used: `domain/tradingChart.ts`, `priceBasisText(basis, source)` in `domain/yield.ts` with its function cases (U-WEB-47) and the chart's price-basis line, the lint rule, the tiles and the table (U-WEB-69, U-WEB-74). Adds its new modules to the AGENTS.md repository map.
4. **T10 (W-2b) Panes**, not yet used: the three panes, date labels and styles (U-WEB-20, U-WEB-70). Adds its new modules to the AGENTS.md repository map.
5. **T11 (W-2c) Container**, not yet used: day selection, readout, periods, issuer choice, More filters and states; `ChartFilters` stops importing its query type from `LiquidityChart`; the new chart has its own period list and the live chart is unchanged (U-WEB-71 to U-WEB-73). Adds its new modules to the AGENTS.md repository map.
6. **T12 (W-3) Switch** the bond page and dialog to the new chart and remove the period table (U-WEB-73 call and abort cases, U-WEB-75, I-WEB-38 to I-WEB-40; I-WEB-40 keeps the dialog checks of `liquidity.spec.ts`). The `ChartFilters` legend drops "instead of Over". Also here: the period table expectations of `tests/e2e/bond-page.spec.ts` (I-WEB-16) and `src/components/BondPage.test.tsx` (U-WEB-25), I-WEB-20's `.liquidity-statistics` expectation, the W-3 part of U-WEB-35, `tests/e2e/liquidity.spec.ts` (I-WEB-17, I-WEB-21) and its entry in `playwright.config.ts` (the WebKit iPhone list, replaced by the new spec), the `.liquidity-statistics` cases of I-WEB-19 (`tests/e2e/derived-values.spec.ts`), and the `BondScreen` call cases of U-WEB-26, which move to the new chart, and the two AGENTS.md lines that name the liquidity spec (the browser projects and the `make test-integration` row).
7. **T13 (W-4) Remove** the old chart, its statistics text, styles and unused code, and `CHART_PERIODS`, `BUCKET_LABELS` and `TRADING_PERIOD_LABELS`, and update AGENTS.md's repository map. With it go the old chart's parts of U-WEB-26, U-WEB-31 and U-WEB-35, the `liquidityText` cases of `src/domain/derivedValues.test.ts` (its list of domain modules names `tradingChart.ts` instead of `liquidity.ts`) and the liquidity chart block of `scripts/styles.test.mjs`. Close this plan and update the status file.

Rollback: revert T13 to T8, newest first, before the service's T5.

## PRs

| Task | Branch | PR | State |
|---|---|---|---|
| T7 | `docs/bond-trading-chart-web` | [#75](https://github.com/maverickuser/bond-screener-web/pull/75) | merged (ebcb56d) |
| T8 | `feat/bond-trading-chart-contract` | [#76](https://github.com/maverickuser/bond-screener-web/pull/76) | in review |
| T9 | `feat/bond-trading-chart-text` | [#77](https://github.com/maverickuser/bond-screener-web/pull/77) | in review |
| T10 | `feat/bond-trading-chart-panes` | [#78](https://github.com/maverickuser/bond-screener-web/pull/78) | in review |
| T11 | `feat/bond-trading-chart-interaction` | [#79](https://github.com/maverickuser/bond-screener-web/pull/79) | in review |
| T12 | `feat/bond-trading-chart-switch` | [#80](https://github.com/maverickuser/bond-screener-web/pull/80) | in review |
| T13 | `feat/bond-trading-chart-remove-old` | [#81](https://github.com/maverickuser/bond-screener-web/pull/81) | in review |

## Task DAG

In the lead plan.

## Progress log

- 2027-01-01: design written for G2.
- 2027-01-02: G2 approved; task plan written for G3 and revised after critique round 1; critique round 2 clean and G3 approved.
- 2027-01-02: T7 in review as [#75](https://github.com/maverickuser/bond-screener-web/pull/75); review gaps fixed (price-basis function moved into T9, empty and missing tile values, "outside your range" in names and table, status records).
- 2027-01-02: T8 first half committed on `feat/bond-trading-chart-contract`: view types, shape check (U-WEB-68) and fixtures, checked against the service's draft of 1.18.0, plus a note on I-WEB-11's timeout, raised in #75. C-WEB-01's `ScreenerVolumes` comparisons fail until the resync, so it does not merge before T5 is live.
- 2027-01-02: data-processing-service's T5 is live: a public GET of a bond's volumes answered 200 with `chart`. T8 second half built: the copy, types and view types are at 1.18.0.
- 2027-01-02: T9 built on `feat/bond-trading-chart-text`, on T8's first half: the chart's text, `priceBasisText`, the arithmetic lint rule, the tiles, the price-basis line and the table. No page uses them yet. Their classes (`chart-tiles`, `chart-tile`, `chart-basis`, `chart-table`) have no styles yet; they need them before T12.
- 2027-01-02: T10 built on `feat/bond-trading-chart-panes`: `LinePane`, `VolumePane` with its date labels, and their styles, not used by a page yet. The yield line has its own palette colour, `--chart-yield`, and each traded day a small mark under its bar, as in the approved mockup.
- 2027-01-02: T11 built on `feat/bond-trading-chart-interaction`: `TradingChart` with day selection over all three panes, tooltip, readout, periods, issuer choice, "More filters" and states, not used by a page yet. `ChartQuery` moved to `src/domain/chartQuery.ts`. It works with `useVolumeChart` as it is. For T12: the heading, the tile, basis and table styles, and the `ChartFilters` legend.
- 2027-01-02: T12 built on `feat/bond-trading-chart-switch`: the bond page and the dialog show `TradingChart`; the period table and `tests/e2e/liquidity.spec.ts` are gone; tiles, basis line and table are styled; I-WEB-38 to I-WEB-40. Measured at 701 px, two neighbouring dates of a row were about 3 px apart, so the phone's date row now holds up to 790 px (LLD 4.2), which keeps at least 4 px for every period. For T13: besides the old chart, delete the fixtures `volumes-12m-day.json` and `volumes-issuer-12m-month.json` if its tests were their last users.
- 2027-01-02: after the owner saw the chart, T12 also: tiles two in a row on a phone, lakh and crore, percentage points, whole rupees from ₹1 lakh, a plainer volume title.
- 2027-01-02: owner's changes after seeing the chart, in T12: tiles two in a row on a phone, lakh and crore, percentage points, whole rupees from ₹1 lakh and a plainer volume title.
- 2027-01-02: T13 built on `feat/bond-trading-chart-remove-old`: the old chart, its statistics text, styles, labels, tests and two unused fixtures are deleted. This plan closes with T13's merge; what is left is in the [tech debt register](../tech-debt.md).
